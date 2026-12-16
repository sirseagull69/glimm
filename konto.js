// Glimm – Glimm-Konto: Anmeldung und Ende-zu-Ende-Verschlüsselung für den Sync über den Glimm-Server
// (Server: bruecke/supabase/functions/glimm-konto, läuft als Supabase-Funktion).
//
// Was wo liegt:
// - Aus E-Mail + Passwort leitet Glimm hier auf dem Gerät mit scrypt 64 Byte ab:
//   die ersten 32 sind der Passwort-Schlüssel (verlässt das Gerät nie), die letzten 32 das
//   Login-Geheimnis (geht zum Server, der nur einen gesalzenen Hash davon kennt).
// - Der eigentliche Datenschlüssel ist zufällig. Zum Server geht er nur verschlüsselt:
//   einmal mit dem Passwort-Schlüssel, einmal mit dem Wiederherstellungsschlüssel.
// - Jeder Geräte-Stand wird gepackt (gzip) und mit AES-256-GCM verschlüsselt.
// - Auf dem Gerät liegen Sitzung und Datenschlüssel mit safeStorage verschlüsselt in konto.json.
//
// Passwort vergessen und Wiederherstellungsschlüssel weg = Daten auf dem Server weg (dafür kann
// auch niemand sonst sie lesen). Die Daten auf den Geräten bleiben natürlich.
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const zlib = require('zlib');

const SERVER = 'https://grklnnvkttzfdzqcuwvs.supabase.co/functions/v1/glimm-konto';
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne 0/O, 1/I

function scrypt(geheim, salz) {
  return new Promise((ok, fehl) => crypto.scrypt(Buffer.from(String(geheim).normalize('NFC'), 'utf8'), salz, 64, SCRYPT, (e, k) => (e ? fehl(e) : ok(k))));
}
function normEmail(e) { return String(e || '').trim().toLowerCase(); }

// Passwort → { schluessel (32 Byte), login (hex) }
async function ableiten(email, passwort, art) {
  const k = await scrypt(passwort, 'glimm-' + (art || 'konto') + '-v1:' + normEmail(email));
  return { schluessel: k.subarray(0, 32), login: k.subarray(32).toString('hex') };
}

function verschluesseln(schluessel, klar, zusatz) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', schluessel, iv);
  if (zusatz) c.setAAD(Buffer.from(zusatz));
  const daten = Buffer.concat([c.update(klar), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), daten]).toString('base64');
}
function entschluesseln(schluessel, text, zusatz) {
  const b = Buffer.from(String(text || ''), 'base64');
  if (b.length < 30 || b[0] !== 1) throw new Error('Unbekanntes Format.');
  const d = crypto.createDecipheriv('aes-256-gcm', schluessel, b.subarray(1, 13));
  if (zusatz) d.setAAD(Buffer.from(zusatz));
  d.setAuthTag(b.subarray(13, 29));
  return Buffer.concat([d.update(b.subarray(29)), d.final()]);
}

// Wiederherstellungsschlüssel: 25 Zeichen in 5er-Gruppen (125 Bit), gut abzuschreiben
function neuerNotfallSchluessel() {
  const b = crypto.randomBytes(25);
  const z = [...b].map((x) => ALPHABET[x % 32]).join('');
  return z.match(/.{5}/g).join('-');
}
function notfallNorm(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// o: { datei() -> Pfad konto.json, fetch, schuetze(text) -> text, oeffne(text) -> text, gemeldet(), server? }
module.exports = function erstelleKonto(o) {
  let stand = null;        // { email, geraet, token, schluessel(Buffer) } wenn angemeldet
  let festGeraet = '';     // Gerätenummer bleibt auch nach dem Abmelden (sonst stünde dieser PC doppelt im Konto)
  let fehler = '';
  let beschaeftigt = '';
  let offen = null;         // wartet auf den E-Mail-Code: { art, email, login, pwSchluessel, geraet, notfall?, an }
  let zuletzt = 0;          // letzte Antwort vom Server
  const zwischen = new Map();   // geraet -> { zeit, doc } (entschlüsselte Stände der anderen)
  const server = () => o.server || process.env.GLIMM_KONTO || SERVER;
  const melde = () => { try { o.gemeldet(); } catch (e) { /* egal */ } };

  function lade() {
    stand = null;
    try {
      const d = JSON.parse(fs.readFileSync(o.datei(), 'utf8'));
      if (d && /^[a-f0-9]{16}$/.test(String(d.geraet || ''))) festGeraet = d.geraet;
      if (d && d.email && d.token && d.schluessel && d.geraet) {
        stand = { email: d.email, geraet: d.geraet, token: o.oeffne(d.token), schluessel: Buffer.from(o.oeffne(d.schluessel), 'base64') };
        if (!/^[a-f0-9]{64}$/.test(stand.token) || stand.schluessel.length !== 32) stand = null;
      }
    } catch (e) { stand = null; }
  }
  function speichere() {
    try {
      if (!stand) { fs.writeFileSync(o.datei(), JSON.stringify({ geraet: festGeraet })); return; }
      festGeraet = stand.geraet;
      fs.writeFileSync(o.datei(), JSON.stringify({ email: stand.email, geraet: stand.geraet, token: o.schuetze(stand.token), schluessel: o.schuetze(stand.schluessel.toString('base64')) }));
    } catch (e) { fehler = 'Konnte das Konto nicht auf diesem Gerät speichern.'; }
  }
  function geraetId() {
    if (stand) return stand.geraet;
    if (!festGeraet) festGeraet = crypto.randomBytes(8).toString('hex');
    return festGeraet;
  }

  async function rufe(methode, weg, koerper, mitToken) {
    const kopf = { 'Content-Type': 'application/json' };
    if (mitToken && stand) kopf.Authorization = 'Bearer ' + stand.token;
    let r;
    try {
      r = await o.fetch(server() + weg, { method: methode, headers: kopf, body: koerper ? JSON.stringify(koerper) : undefined });
    } catch (e) { throw Object.assign(new Error('Glimm-Server nicht erreichbar. Bist du online?'), { netz: true }); }
    let d = {};
    try { d = await r.json(); } catch (e) { d = {}; }
    zuletzt = Date.now();
    if (!r.ok) {
      const f = new Error(d.fehler || ('Serverfehler ' + r.status));
      f.status = r.status;
      f.daten = d;
      // Sitzung ungültig (z. B. auf einem anderen Gerät Passwort zurückgesetzt): abmelden
      if (r.status === 401 && mitToken && d.fehler === 'Nicht angemeldet.') { stand = null; zwischen.clear(); speichere(); }
      throw f;
    }
    return d;
  }
  async function arbeite(was, fn) {
    if (beschaeftigt) throw new Error('Moment, Glimm ist noch dabei.');
    beschaeftigt = was; fehler = ''; melde();
    try { return await fn(); } catch (e) { fehler = String(e && e.message ? e.message : e).slice(0, 200); throw e; } finally { beschaeftigt = ''; melde(); }
  }
  function pruefeEingabe(email, passwort) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normEmail(email))) throw new Error('Diese E-Mail-Adresse sieht nicht richtig aus.');
    if (String(passwort || '').length < 10) throw new Error('Das Passwort braucht mindestens 10 Zeichen.');
  }

  // Anmeldung abschließen (Token + verpackter Datenschlüssel vom Server)
  function fertig(o, d) {
    let daten;
    try { daten = entschluesseln(o.pwSchluessel, d.schluessel, 'glimm-schluessel'); } catch (x) { throw new Error('Schlüssel ließ sich nicht öffnen.'); }
    stand = { email: o.email, geraet: o.geraet, token: d.token, schluessel: daten };
    offen = null;
    zwischen.clear();
    speichere();
    return { fertig: true, notfall: o.notfall || '' };
  }
  // Der Server will erst einen Code aus der E-Mail sehen
  function warteAufCode(o, e) {
    if (e && e.status === 403 && e.daten && e.daten.code_noetig) {
      offen = Object.assign({}, o, { an: e.daten.an || '' });
      return { code: true };
    }
    throw e;
  }
  async function anmeldenMit(o, code) {
    try {
      const d = await rufe('POST', '/anmelden', Object.assign({ email: o.email, login: o.login, geraet: o.geraet }, code ? { code: code } : {}));
      return fertig(o, d);
    } catch (e) {
      if (code && e.daten && e.daten.code_noetig) { offen = o; throw e; }   // falscher/abgelaufener Code: Eingabe bleibt offen
      return warteAufCode(o, e);
    }
  }

  // Neues Konto. Gibt { code: true } (Code per Mail unterwegs) oder { fertig, notfall } zurück.
  function registrieren(email, passwort) {
    return arbeite('registrieren', async () => {
      pruefeEingabe(email, passwort);
      const e = normEmail(email);
      const pw = await ableiten(e, passwort, 'konto');
      const notfall = neuerNotfallSchluessel();
      const nf = await ableiten(e, notfallNorm(notfall), 'notfall');
      const daten = crypto.randomBytes(32);
      const geraet = geraetId();
      const o = { art: 'registrieren', email: e, login: pw.login, pwSchluessel: pw.schluessel, geraet: geraet, notfall: notfall };
      try {
        const d = await rufe('POST', '/registrieren', {
          email: e, login: pw.login, notfall: nf.login, geraet: geraet,
          schluessel: verschluesseln(pw.schluessel, daten, 'glimm-schluessel'), notfall_schluessel: verschluesseln(nf.schluessel, daten, 'glimm-schluessel')
        });
        return fertig(o, d);
      } catch (x) { return warteAufCode(o, x); }
    });
  }

  // Code aus der E-Mail eingeben / neu schicken lassen / abbrechen
  function codeEingeben(code) {
    return arbeite('code', async () => {
      if (!offen) throw new Error('Es wartet gerade kein Code.');
      const c = String(code || '').replace(/\D/g, '');
      if (c.length !== 6) throw new Error('Der Code hat 6 Ziffern.');
      return await anmeldenMit(offen, c);
    });
  }
  function codeNeu() {
    return arbeite('codeNeu', async () => {
      if (!offen) throw new Error('Es wartet gerade kein Code.');
      return await anmeldenMit(offen, '');
    });
  }
  function codeAbbrechen() { offen = null; fehler = ''; melde(); }

  function anmelden(email, passwort) {
    return arbeite('anmelden', async () => {
      const e = normEmail(email);
      if (!e || !passwort) throw new Error('E-Mail und Passwort eingeben.');
      const pw = await ableiten(e, passwort, 'konto');
      return await anmeldenMit({ art: 'anmelden', email: e, login: pw.login, pwSchluessel: pw.schluessel, geraet: geraetId() }, '');
    });
  }

  // Passwort vergessen: mit dem Wiederherstellungsschlüssel ein neues setzen
  function wiederherstellen(email, notfall, neuesPasswort) {
    return arbeite('wiederherstellen', async () => {
      pruefeEingabe(email, neuesPasswort);
      const e = normEmail(email);
      const nf = await ableiten(e, notfallNorm(notfall), 'notfall');
      const h = await rufe('POST', '/notfall/holen', { email: e, notfall: nf.login });
      let daten;
      try { daten = entschluesseln(nf.schluessel, h.notfall_schluessel, 'glimm-schluessel'); } catch (x) { throw new Error('Schlüssel ließ sich nicht öffnen.'); }
      const pw = await ableiten(e, neuesPasswort, 'konto');
      const geraet = geraetId();
      const d = await rufe('POST', '/notfall/setzen', { email: e, notfall: nf.login, login: pw.login, geraet: geraet, schluessel: verschluesseln(pw.schluessel, daten, 'glimm-schluessel') });
      stand = { email: e, geraet: geraet, token: d.token, schluessel: daten };
      offen = null;
      zwischen.clear();
      speichere();
      return { fertig: true };
    });
  }

  async function abmelden() {
    if (stand) { try { await rufe('POST', '/abmelden', {}, true); } catch (e) { /* offline: trotzdem lokal abmelden */ } }
    stand = null; offen = null; zwischen.clear(); fehler = '';
    speichere();
    melde();
  }

  function loeschen(passwort) {
    return arbeite('loeschen', async () => {
      if (!stand) throw new Error('Nicht angemeldet.');
      const pw = await ableiten(stand.email, passwort, 'konto');
      await rufe('POST', '/loeschen', { login: pw.login }, true);
      stand = null; zwischen.clear();
      speichere();
      return true;
    });
  }

  async function geraetEntfernen(id) {
    if (!stand || !/^[a-z0-9-]{6,64}$/i.test(String(id || '')) || id === stand.geraet) return;
    await rufe('POST', '/geraet/weg', { geraet: id }, true);
    zwischen.delete(id);
  }

  // Für sync.js: Stände der anderen Geräte (entschlüsselt) und eigenen Stand senden
  async function holen() {
    if (!stand) throw new Error('Nicht beim Glimm-Konto angemeldet.');
    let seit = 0;
    zwischen.forEach((z) => { seit = Math.max(seit, z.zeit); });
    const d = await rufe('GET', '/ablage?seit=' + seit, null, true);
    const da = new Set();
    (d.geraete || []).forEach((g) => {
      if (!g || g.geraet === stand.geraet) return;
      da.add(g.geraet);
      if (!g.daten) return;
      try {
        const klar = zlib.gunzipSync(entschluesseln(stand.schluessel, g.daten, 'glimm-ablage:' + g.geraet));
        zwischen.set(g.geraet, { zeit: Number(g.zeit) || 0, doc: JSON.parse(klar.toString('utf8')) });
      } catch (e) { /* kaputt oder alter Schlüssel: überspringen */ }
    });
    [...zwischen.keys()].forEach((k) => { if (!da.has(k)) zwischen.delete(k); });
    return [...zwischen.values()].map((z) => z.doc);
  }
  async function senden(doc) {
    if (!stand) throw new Error('Nicht beim Glimm-Konto angemeldet.');
    const klar = zlib.gzipSync(Buffer.from(JSON.stringify(doc), 'utf8'));
    await rufe('PUT', '/ablage', { daten: verschluesseln(stand.schluessel, klar, 'glimm-ablage:' + stand.geraet) }, true);
  }

  // Absturzberichte (ohne Konto, nur wenn eingeschaltet)
  async function berichte(installation, version, liste) {
    await rufe('POST', '/absturz', { installation: installation, version: String(version || ''), plattform: process.platform + '-' + process.arch, berichte: liste });
  }

  lade();
  return {
    registrieren, anmelden, codeEingeben, codeNeu, codeAbbrechen, wiederherstellen, abmelden, loeschen, geraetEntfernen, holen, senden, berichte,
    bereit: () => !!stand,
    geraet: () => (stand ? stand.geraet : ''),
    stand: () => ({ angemeldet: !!stand, email: stand ? stand.email : '', geraet: stand ? stand.geraet : '', fehler: fehler, beschaeftigt: beschaeftigt, zuletzt: zuletzt, code: offen ? { an: offen.an, art: offen.art, email: offen.email } : null }),
    _intern: { ableiten, verschluesseln, entschluesseln, neuerNotfallSchluessel, notfallNorm, geraetId }
  };
};
