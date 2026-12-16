// Glimm – Sync zwischen deinen PCs über einen Ordner, den OneDrive, Dropbox & Co. abgleichen.
//
// Jeder PC schreibt nur seine eigene Datei (geraet-<id>.json) und liest die der anderen.
// Dadurch gibt es im Cloud-Ordner nie zwei PCs, die dieselbe Datei schreiben (keine
// Konfliktkopien). Zusammengeführt wird Stück für Stück:
//   - Blöcke (Aussehen, Startseite, Einstellungen): der zuletzt geänderte gewinnt.
//   - Lesezeichen (je Adresse) und Ordner (je ID): der zuletzt geänderte Eintrag gewinnt,
//     Gelöschtes hinterlässt einen Grabstein mit Zeit, damit es nicht wieder auftaucht.
// Wann sich lokal etwas geändert hat, merkt der Sync selbst: er vergleicht bei jedem
// Abgleich einen Fingerabdruck jedes Teils mit dem letzten Stand (sync.json in userData).
// Passwörter und Verlauf werden nie über den Ordner abgeglichen.
//
// Zweiter Weg (16.12.): das Glimm-Konto (konto.js). Dann liegt der Stand jedes Geräts
// Ende-zu-Ende verschlüsselt auf dem Glimm-Server statt im Ordner, und zusätzlich laufen
// „Listen“ mit (Passwörter, Passkeys, Verlauf), die nach demselben Prinzip zusammengeführt
// werden (je Schlüssel gewinnt der neueste Eintrag, Gelöschtes hinterlässt Grabsteine).
// Von den Listen landet nichts Lesbares in sync.json: dort stehen je Eintrag nur Zeiten.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const UNTERORDNER = 'Glimm Sync';
const GRABSTEIN_TAGE = 180;
const MAX_DATEI = 5 * 1024 * 1024;
// Verlauf fällt oft hinten heraus (nur die letzten 2000 Seiten), da reichen kurze Grabsteine
const LISTEN_TAGE = { vl: 30 };

function fingerabdruck(w) {
  return crypto.createHash('sha1').update(JSON.stringify(w === undefined ? null : w)).digest('hex').slice(0, 16);
}

// lies():      { bloecke: { name: wert }, lesezeichen: [{ url, name, ordner, zeit }], ordner: [{ id, name }],
//                listen?: { name: [{ k, w }] } }   (listen nur im Konto-Modus, siehe art())
// uebernimm(): bekommt { bloecke: { name: wert }, lesezeichen?: [...], ordner?: [...], listen?: { name: [{ k, w }] } }
//              mit dem, was andere Geräte geändert haben
// gemeldet():  Stand hat sich geändert (Oberfläche neu zeichnen)
// konto:       { geraet(), name?, holen() -> [docs anderer Geräte], senden(doc), bereit() } (konto.js)
module.exports = function erstelleSync(o) {
  let meta = leer();
  let timer = null;
  let schleife = null;
  let laeuft = false;
  let nochmal = false;
  let fehler = '';
  let andere = [];        // [{ name, zeit }] zuletzt gesehene andere PCs
  let zuletzt = 0;
  let geschrieben = '';   // Fingerabdruck der zuletzt geschriebenen eigenen Datei
  const jetzt = o.jetzt || Date.now;

  function metaDatei() { return typeof o.datei === 'function' ? o.datei() : o.datei; }

  function leer() {
    return { an: false, art: 'ordner', pfad: '', id: '', bloecke: {}, lz: {}, lzWeg: {}, ord: {}, ordWeg: {}, listen: {} };
  }

  function ladeMeta() {
    try {
      const d = JSON.parse(fs.readFileSync(metaDatei(), 'utf8'));
      if (d && typeof d === 'object') {
        meta = Object.assign(leer(), d);
        ['bloecke', 'lz', 'lzWeg', 'ord', 'ordWeg', 'listen'].forEach((k) => { if (!meta[k] || typeof meta[k] !== 'object') meta[k] = {}; });
        if (meta.art !== 'konto') meta.art = 'ordner';
      }
    } catch (e) { meta = leer(); }
  }
  function speichereMeta() {
    // Listen (Passwörter …) nur mit Zeiten speichern, nie mit Inhalt oder Fingerabdruck
    const listen = {};
    Object.keys(meta.listen).forEach((n) => {
      const l = meta.listen[n];
      const e = {};
      Object.keys(l.e).forEach((k) => { e[k] = { t: l.e[k].t }; });
      listen[n] = { e: e, weg: l.weg };
    });
    try { fs.writeFileSync(metaDatei(), JSON.stringify(Object.assign({}, meta, { listen: listen }))); } catch (e) { /* nächstes Mal */ }
  }
  function listeVon(n) {
    if (!meta.listen[n] || typeof meta.listen[n] !== 'object') meta.listen[n] = { e: {}, weg: {} };
    const l = meta.listen[n];
    if (!l.e || typeof l.e !== 'object') l.e = {};
    if (!l.weg || typeof l.weg !== 'object') l.weg = {};
    return l;
  }

  function ordnerPfad() { return path.join(meta.pfad, UNTERORDNER); }
  function eigeneDatei() { return path.join(ordnerPfad(), 'geraet-' + meta.id + '.json'); }
  function geraetName() { return String(o.name || os.hostname() || 'PC').slice(0, 60); }
  function imKonto() { return meta.art === 'konto'; }

  // Stände der anderen Geräte: aus dem Ordner oder vom Glimm-Konto
  async function holeAndere() {
    if (!imKonto()) return liesAndere();
    const docs = await o.konto.holen();
    return docs.filter((d) => d && typeof d === 'object' && d.version === 1 && !(d.geraet && d.geraet.id === meta.id));
  }

  // Dateien der anderen PCs lesen
  function liesAndere() {
    let namen = [];
    try { namen = fs.readdirSync(ordnerPfad()); } catch (e) { return []; }
    const docs = [];
    // iCloud Drive (Mac) lagert selten benutzte Dateien aus: dann liegt nur „.geraet-….json.icloud“ da.
    // Glimm bittet macOS, sie zurückzuholen; beim nächsten Abgleich sind sie dann da.
    if (process.platform === 'darwin') {
      namen.filter((n) => /^\.geraet-[a-z0-9-]{6,64}\.json\.icloud$/i.test(n)).slice(0, 20).forEach((n) => {
        try { require('child_process').execFile('/usr/bin/brctl', ['download', path.join(ordnerPfad(), n.slice(1, -7))], () => {}); } catch (e) { /* egal */ }
      });
    }
    namen.filter((n) => /^geraet-[a-z0-9-]{6,64}\.json$/i.test(n) && n !== 'geraet-' + meta.id + '.json').slice(0, 20).forEach((n) => {
      try {
        const p = path.join(ordnerPfad(), n);
        if (fs.statSync(p).size > MAX_DATEI) return;
        const d = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (d && typeof d === 'object' && d.version === 1) docs.push(d);
      } catch (e) { /* halb synchronisierte Datei: beim nächsten Mal */ }
    });
    return docs;
  }

  // Lokale Änderungen erkennen: neuer Fingerabdruck = neue Zeit
  function erfasse(lokal, startZeit) {
    const t = jetzt();
    const neu = (alt, w) => {
      const h = fingerabdruck(w);
      if (!alt) return { h: h, t: startZeit === undefined ? t : startZeit, w: w };
      if (alt.h !== h) return { h: h, t: Math.max(t, alt.t + 1), w: w };
      alt.w = w;
      return alt;
    };
    Object.keys(lokal.bloecke).forEach((k) => { meta.bloecke[k] = neu(meta.bloecke[k], lokal.bloecke[k]); });

    const liste = (eintraege, schluessel, wert, sammlung, weg) => {
      const da = new Set();
      eintraege.forEach((e, i) => {
        const k = e[schluessel];
        if (!k || da.has(k)) return;
        da.add(k);
        const e2 = neu(sammlung[k], wert(e, i));
        sammlung[k] = e2;
        // wieder angelegt, nachdem es gelöscht war
        if (weg[k] && e2.t <= weg[k]) e2.t = weg[k] + 1;
        delete weg[k];
      });
      Object.keys(sammlung).forEach((k) => {
        if (da.has(k)) return;
        weg[k] = Math.max(t, sammlung[k].t + 1);
        delete sammlung[k];
      });
    };
    liste(lokal.lesezeichen, 'url', (l, i) => ({ name: l.name, ordner: l.ordner || '', zeit: l.zeit || 0, pos: i }), meta.lz, meta.lzWeg);
    liste(lokal.ordner, 'id', (x, i) => ({ name: x.name, pos: i }), meta.ord, meta.ordWeg);
    // Listen: nur die, die lies() gerade liefert (im Ordner-Modus keine)
    if (lokal.listen && typeof lokal.listen === 'object') {
      Object.keys(lokal.listen).forEach((n) => {
        if (!Array.isArray(lokal.listen[n])) return;
        const l = listeVon(n);
        // Nach dem Start fehlen die Fingerabdrücke (nicht gespeichert): einfach übernehmen, Zeit bleibt
        lokal.listen[n].forEach((x) => { const a = x && l.e[x.k]; if (a && !a.h) a.h = fingerabdruck(x.w); });
        liste(lokal.listen[n], 'k', (x) => x.w, l.e, l.weg);
      });
    }
  }

  // Stand der anderen PCs einarbeiten. Gibt zurück, was lokal übernommen werden muss.
  function fuehreZusammen(docsAnfang) {
    let docs = docsAnfang;
    const raus = { bloecke: {} };
    docs.forEach((d) => {
      if (d.bloecke && typeof d.bloecke === 'object') {
        Object.keys(meta.bloecke).forEach((k) => {
          const r = d.bloecke[k];
          if (!r || typeof r.t !== 'number' || !('w' in r)) return;
          if (r.t > meta.bloecke[k].t) {
            meta.bloecke[k] = { h: fingerabdruck(r.w), t: r.t, w: r.w };
            raus.bloecke[k] = r.w;
          }
        });
      }
    });

    const sammle = (feld, wegFeld, sammlung, weg) => {
      let geaendert = false;
      docs.forEach((d) => {
        const rw = d[wegFeld] && typeof d[wegFeld] === 'object' ? d[wegFeld] : {};
        Object.keys(rw).forEach((k) => { if (typeof rw[k] === 'number' && rw[k] > (weg[k] || 0)) weg[k] = rw[k]; });
      });
      docs.forEach((d) => {
        const re = d[feld] && typeof d[feld] === 'object' ? d[feld] : {};
        Object.keys(re).forEach((k) => {
          const r = re[k];
          if (!r || typeof r.t !== 'number' || !r.w || typeof r.w !== 'object') return;
          if (weg[k] && weg[k] >= r.t) return;
          const lokal = sammlung[k];
          if (!lokal || r.t > lokal.t) {
            sammlung[k] = { h: fingerabdruck(r.w), t: r.t, w: r.w };
            geaendert = true;
          }
        });
      });
      // Grabsteine, die neuer sind als der Eintrag, löschen ihn
      Object.keys(sammlung).forEach((k) => {
        if (weg[k] && weg[k] >= sammlung[k].t) { delete sammlung[k]; geaendert = true; } else delete weg[k];
      });
      return geaendert;
    };
    const sortiert = (sammlung, fn) => Object.keys(sammlung)
      .sort((a, b) => (sammlung[a].w.pos - sammlung[b].w.pos) || (a < b ? -1 : a > b ? 1 : 0))
      .map((k) => fn(k, sammlung[k].w));
    if (sammle('ord', 'ordWeg', meta.ord, meta.ordWeg)) raus.ordner = sortiert(meta.ord, (k, w) => ({ id: k, name: w.name }));
    if (sammle('lz', 'lzWeg', meta.lz, meta.lzWeg)) raus.lesezeichen = sortiert(meta.lz, (k, w) => ({ url: k, name: w.name, ordner: w.ordner || '', zeit: w.zeit || 0 }));
    if (imKonto()) {
      // Listen kommen im Dokument als listen.<name>.e / .weg an; sammle() erwartet sie flach
      const namen = new Set(Object.keys(meta.listen));
      docs.forEach((d) => { if (d.listen && typeof d.listen === 'object') Object.keys(d.listen).forEach((n) => { if (/^[a-z]{1,12}$/.test(n)) namen.add(n); }); });
      namen.forEach((n) => {
        const l = listeVon(n);
        const flach = docs.map((d) => { const x = d.listen && d.listen[n]; return { e: (x && x.e) || {}, weg: (x && x.weg) || {} }; });
        const vorher = docs;
        docs = flach;
        const geaendert = sammle('e', 'weg', l.e, l.weg);
        docs = vorher;
        if (geaendert) {
          if (!raus.listen) raus.listen = {};
          raus.listen[n] = Object.keys(l.e).map((k) => ({ k: k, w: l.e[k].w }));
        }
      });
    }
    return raus;
  }

  function aufraeumen() {
    const grenze = jetzt() - GRABSTEIN_TAGE * 86400000;
    [meta.lzWeg, meta.ordWeg].forEach((weg) => Object.keys(weg).forEach((k) => { if (weg[k] < grenze) delete weg[k]; }));
    Object.keys(meta.listen).forEach((n) => {
      const g = jetzt() - (LISTEN_TAGE[n] || GRABSTEIN_TAGE) * 86400000;
      const weg = listeVon(n).weg;
      Object.keys(weg).forEach((k) => { if (weg[k] < g) delete weg[k]; });
    });
  }

  function eigenesDokument() {
    const nurWT = (s) => { const r = {}; Object.keys(s).forEach((k) => { r[k] = { t: s[k].t, w: s[k].w }; }); return r; };
    const doc = { version: 1, geraet: { id: meta.id, name: geraetName() }, bloecke: nurWT(meta.bloecke), lz: nurWT(meta.lz), lzWeg: meta.lzWeg, ord: nurWT(meta.ord), ordWeg: meta.ordWeg };
    if (imKonto()) {
      doc.listen = {};
      Object.keys(meta.listen).forEach((n) => { const l = listeVon(n); doc.listen[n] = { e: nurWT(l.e), weg: l.weg }; });
    }
    return doc;
  }

  async function schreibeEigene() {
    const doc = eigenesDokument();
    const fp = fingerabdruck(doc);
    if (imKonto()) {
      if (fp === geschrieben) return;
      doc.zeit = jetzt();
      await o.konto.senden(doc);
      geschrieben = fp;
      return;
    }
    if (fp === geschrieben && fs.existsSync(eigeneDatei())) return;
    doc.zeit = jetzt();
    fs.mkdirSync(ordnerPfad(), { recursive: true });
    const tmp = path.join(ordnerPfad(), '.geraet-' + meta.id + '.tmp');
    fs.writeFileSync(tmp, JSON.stringify(doc));
    fs.renameSync(tmp, eigeneDatei());
    geschrieben = fp;
  }

  // Ein kompletter Durchgang: lokal erfassen, andere lesen, zusammenführen, eigene Datei schreiben
  async function abgleich() {
    if (!meta.an) return;
    if (laeuft) { nochmal = true; return; }
    laeuft = true;
    try {
      if (imKonto()) { if (!o.konto || !o.konto.bereit()) throw new Error('Nicht beim Glimm-Konto angemeldet.'); }
      else if (!fs.existsSync(meta.pfad)) throw new Error('Sync-Ordner nicht gefunden: ' + meta.pfad);
      erfasse(o.lies());
      const docs = await holeAndere();
      const raus = fuehreZusammen(docs);
      if (Object.keys(raus.bloecke).length || raus.lesezeichen || raus.ordner || raus.listen) {
        o.uebernimm(raus);
        // Was lokal angekommen ist, gleich wieder erfassen (Positionen, aufgeräumte Werte)
        erfasse(o.lies());
      }
      aufraeumen();
      await schreibeEigene();
      andere = docs.map((d) => ({ id: String((d.geraet && d.geraet.id) || ''), name: String((d.geraet && d.geraet.name) || 'PC').slice(0, 60), zeit: Number(d.zeit) || 0 }));
      zuletzt = jetzt();
      fehler = '';
      speichereMeta();
    } catch (e) {
      fehler = String(e && e.message ? e.message : e).slice(0, 200);
    }
    laeuft = false;
    o.gemeldet();
    if (nochmal) { nochmal = false; anstossen(); }
  }

  function anstossen() {
    if (!meta.an) return;
    clearTimeout(timer);
    timer = setTimeout(abgleich, o.verzoegerung === undefined ? 3000 : o.verzoegerung);
  }

  function starteSchleife() {
    clearInterval(schleife);
    schleife = meta.an ? setInterval(abgleich, o.takt || (imKonto() ? 60000 : 30000)) : null;
    if (schleife && schleife.unref) schleife.unref();
  }

  // Einschalten mit einem Ordner. Gibt es dort schon andere PCs, gewinnt deren Stand bei
  // Aussehen und Einstellungen; Lesezeichen werden zusammengelegt.
  async function einschalten(pfad) {
    const p = String(pfad || '');
    if (!p || !fs.existsSync(p) || !fs.statSync(p).isDirectory()) { fehler = 'Ordner nicht gefunden.'; o.gemeldet(); return false; }
    const id = meta.id || crypto.randomBytes(8).toString('hex');
    meta = leer();
    meta.id = id;
    meta.pfad = p;
    meta.an = true;
    geschrieben = '';
    const schonDa = liesAndere().length > 0;
    erfasse(o.lies(), schonDa ? 0 : 1);
    speichereMeta();
    starteSchleife();
    await abgleich();
    return true;
  }

  // Einschalten mit dem Glimm-Konto (angemeldet sein muss konto.js schon).
  // Gibt es im Konto schon andere Geräte, gewinnt deren Stand bei Aussehen und Einstellungen.
  async function einschaltenKonto() {
    if (!o.konto || !o.konto.bereit()) return false;
    meta = leer();
    meta.id = o.konto.geraet();
    meta.art = 'konto';
    meta.an = true;
    geschrieben = '';
    let schonDa = false;
    try { schonDa = (await holeAndere()).length > 0; } catch (e) { fehler = String(e && e.message ? e.message : e).slice(0, 200); }
    erfasse(o.lies(), schonDa ? 0 : 1);
    speichereMeta();
    starteSchleife();
    await abgleich();
    return true;
  }

  function ausschalten() {
    meta.an = false;
    meta.art = 'ordner';
    clearTimeout(timer);
    starteSchleife();
    speichereMeta();
    fehler = '';
    andere = [];
    o.gemeldet();
  }

  // Vorschlag: Windows → OneDrive (Windows setzt die Umgebungsvariable),
  // Mac → OneDrive (wie auf den Windows-PCs), sonst Dropbox/Google Drive, sonst iCloud Drive
  function vorschlaege() {
    const liste = [];
    if (process.platform === 'darwin') {
      const home = os.homedir();
      let wolken = [];
      try { wolken = fs.readdirSync(path.join(home, 'Library', 'CloudStorage')); } catch (e) { /* keiner */ }
      wolken.forEach((n) => {
        const name = /^OneDrive/i.test(n) ? 'OneDrive' : /^Dropbox/i.test(n) ? 'Dropbox' : /^GoogleDrive/i.test(n) ? 'Google Drive' : '';
        if (name) liste.push({ pfad: path.join(home, 'Library', 'CloudStorage', n), name: name });
      });
      // OneDrive zuerst: dann treffen sich Mac und Windows-PCs im selben Ordner
      liste.sort((x, y) => (y.name === 'OneDrive') - (x.name === 'OneDrive'));
      liste.push({ pfad: path.join(home, 'Library', 'Mobile Documents', 'com~apple~CloudDocs'), name: 'iCloud Drive' });
    } else {
      [process.env.OneDrive, process.env.OneDriveConsumer, process.env.OneDriveCommercial].filter(Boolean).forEach((k) => liste.push({ pfad: k, name: 'OneDrive' }));
    }
    return liste;
  }
  function vorschlag() {
    for (const k of vorschlaege()) { try { if (fs.statSync(k.pfad).isDirectory()) return k; } catch (e) { /* weiter */ } }
    return null;
  }

  function stand() {
    const v = vorschlag();
    return { an: !!meta.an, art: meta.an ? meta.art : '', pfad: meta.an && !imKonto() ? ordnerPfad() : '', geraet: geraetName(), andere: andere, zuletzt: zuletzt, fehler: fehler, vorschlag: v ? v.pfad : '', vorschlagName: v ? v.name : '' };
  }

  function starte() {
    ladeMeta();
    starteSchleife();
    if (meta.an) setTimeout(abgleich, o.startVerzoegerung === undefined ? 2500 : o.startVerzoegerung);
  }

  function stoppe() { clearTimeout(timer); clearInterval(schleife); }

  return { starte, stoppe, einschalten, einschaltenKonto, ausschalten, abgleich, anstossen, stand, art: () => (meta.an ? meta.art : '') };
};
