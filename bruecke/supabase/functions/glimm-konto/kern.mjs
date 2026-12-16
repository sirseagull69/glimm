// Glimm-Konto: der Server für den Sync zwischen deinen Geräten und für Absturzberichte.
//
// Ende-zu-Ende verschlüsselt: Glimm leitet aus E-Mail und Passwort zwei Dinge ab
// (scrypt, auf deinem Gerät): einen Schlüssel, den nur Glimm kennt, und ein Login-Geheimnis.
// Hierher kommt nur das Login-Geheimnis (gespeichert als gesalzener SHA-256), dazu der
// Datenschlüssel – aber nur verschlüsselt mit dem Passwort-Schlüssel. Die Ablage selbst ist
// AES-256-GCM mit dem Datenschlüssel. Der Server sieht also nie Passwort, Datenschlüssel
// oder Inhalt, nur E-Mail, Gerätenummern, Größen und Zeiten.
//
// Wiederherstellungsschlüssel: beim Anlegen zeigt Glimm einmal einen zweiten Schlüssel.
// Mit ihm (und nur mit ihm) lässt sich ein vergessenes Passwort ersetzen, ohne die Daten zu verlieren.
//
// Absturzberichte: nur wenn in Glimm eingeschaltet, ohne Konto, nur Fehlerart + Fehlertext.
//
// Dieser Kern hängt an keiner Plattform: speicher ist eine kleine Schnittstelle
// (Supabase-Postgres im Betrieb, Arbeitsspeicher im Test).

const HEX64 = /^[a-f0-9]{64}$/;
const GERAET = /^[a-z0-9-]{6,64}$/i;
const B64 = /^[A-Za-z0-9+/=_-]+$/;
const EMAIL = /^[^\s@]{1,80}@[^\s@]{1,120}\.[^\s@]{2,40}$/;
const MAX_ANFRAGE = 64 * 1024;
const MAX_ABLAGE = 8 * 1024 * 1024;       // base64 eines Geräte-Stands
const MAX_GERAETE = 20;
const FEHLVERSUCHE = 6;                   // danach 15 Minuten Pause für dieses Konto
const NEUE_KONTEN_TAG = 300;
const BERICHTE_TAG = 60;                  // je Installation
const BERICHTE_TAG_ALLE = 20000;

export async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function zufall(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function gleich(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
function json(code, koerper) {
  return new Response(JSON.stringify(koerper === undefined ? {} : koerper), {
    status: code,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
function fehler(code, text, extra) { return json(code, Object.assign({ fehler: text }, extra || {})); }
function bearer(req) {
  const m = /^Bearer\s+([a-f0-9]{64})$/.exec(req.headers.get('authorization') || '');
  return m ? m[1] : '';
}
async function lies(req, max) {
  const t = await req.text();
  if (t.length > max) { const f = new Error('Zu groß.'); f.status = 413; throw f; }
  try {
    const d = JSON.parse(t || 'null');
    if (!d || typeof d !== 'object') throw new Error();
    return d;
  } catch (e) { const f = new Error('Kein gültiges JSON.'); f.status = 400; throw f; }
}
const email = (x) => String(x || '').trim().toLowerCase();
const verpackt = (x) => typeof x === 'string' && x.length >= 40 && x.length <= 1024 && B64.test(x);

export function erstelleKonto(speicher) {
  let aufgeraeumt = 0;

  async function sitzungAnlegen(konto, geraet) {
    const token = zufall(32);
    await speicher.sitzungAnlegen(await sha256(token), konto, geraet);
    return token;
  }
  async function sitzung(req) {
    const t = bearer(req);
    if (!t) return null;
    return await speicher.sitzung(await sha256(t));   // { konto, geraet, email }
  }
  // Login-Geheimnis prüfen, mit Sperre nach zu vielen Fehlversuchen
  async function pruefe(k, feld, wert) {
    if (k.gesperrt_bis && new Date(k.gesperrt_bis).getTime() > Date.now()) return 'gesperrt';
    const ok = gleich(await sha256(k.salz + wert), feld === 'notfall' ? k.notfall_hash : k.login_hash);
    await speicher.versuch(k.id, ok, FEHLVERSUCHE);
    return ok ? 'ok' : 'falsch';
  }
  const gesperrt = () => fehler(429, 'Zu viele Versuche. Probier es in 15 Minuten nochmal.');

  const wege = {
    async 'POST /registrieren'(req) {
      const d = await lies(req, MAX_ANFRAGE);
      const e = email(d.email);
      if (!EMAIL.test(e)) return fehler(400, 'Diese E-Mail-Adresse sieht nicht richtig aus.');
      if (!HEX64.test(d.login || '') || !HEX64.test(d.notfall || '') || !verpackt(d.schluessel) || !verpackt(d.notfall_schluessel) || !GERAET.test(d.geraet || '')) return fehler(400, 'Unvollständige Anfrage.');
      if (await speicher.neueKontenHeute() >= NEUE_KONTEN_TAG) return fehler(429, 'Heute können keine neuen Konten mehr angelegt werden.');
      if (await speicher.kontoPerEmail(e)) return fehler(409, 'Für diese E-Mail gibt es schon ein Glimm-Konto. Melde dich an.');
      const salz = zufall(16);
      const id = await speicher.kontoAnlegen({
        email: e, salz: salz, login_hash: await sha256(salz + d.login), schluessel: d.schluessel,
        notfall_hash: await sha256(salz + d.notfall), notfall_schluessel: d.notfall_schluessel
      });
      return json(200, { token: await sitzungAnlegen(id, d.geraet) });
    },

    async 'POST /anmelden'(req) {
      const d = await lies(req, MAX_ANFRAGE);
      const k = await speicher.kontoPerEmail(email(d.email));
      if (!HEX64.test(d.login || '') || !GERAET.test(d.geraet || '')) return fehler(400, 'Unvollständige Anfrage.');
      if (!k) return fehler(401, 'E-Mail oder Passwort stimmt nicht.');
      const p = await pruefe(k, 'login', d.login);
      if (p === 'gesperrt') return gesperrt();
      if (p !== 'ok') return fehler(401, 'E-Mail oder Passwort stimmt nicht.');
      return json(200, { token: await sitzungAnlegen(k.id, d.geraet), schluessel: k.schluessel });
    },

    // Passwort vergessen, Schritt 1: mit dem Wiederherstellungsschlüssel den Datenschlüssel holen
    async 'POST /notfall/holen'(req) {
      const d = await lies(req, MAX_ANFRAGE);
      const k = await speicher.kontoPerEmail(email(d.email));
      if (!HEX64.test(d.notfall || '')) return fehler(400, 'Unvollständige Anfrage.');
      if (!k) return fehler(401, 'E-Mail oder Wiederherstellungsschlüssel stimmt nicht.');
      const p = await pruefe(k, 'notfall', d.notfall);
      if (p === 'gesperrt') return gesperrt();
      if (p !== 'ok') return fehler(401, 'E-Mail oder Wiederherstellungsschlüssel stimmt nicht.');
      return json(200, { notfall_schluessel: k.notfall_schluessel });
    },
    // Schritt 2: neues Passwort setzen. Alle anderen Geräte werden abgemeldet.
    async 'POST /notfall/setzen'(req) {
      const d = await lies(req, MAX_ANFRAGE);
      const k = await speicher.kontoPerEmail(email(d.email));
      if (!HEX64.test(d.notfall || '') || !HEX64.test(d.login || '') || !verpackt(d.schluessel) || !GERAET.test(d.geraet || '')) return fehler(400, 'Unvollständige Anfrage.');
      if (!k) return fehler(401, 'E-Mail oder Wiederherstellungsschlüssel stimmt nicht.');
      const p = await pruefe(k, 'notfall', d.notfall);
      if (p === 'gesperrt') return gesperrt();
      if (p !== 'ok') return fehler(401, 'E-Mail oder Wiederherstellungsschlüssel stimmt nicht.');
      await speicher.loginSetzen(k.id, await sha256(k.salz + d.login), d.schluessel);
      await speicher.sitzungenWeg(k.id);
      return json(200, { token: await sitzungAnlegen(k.id, d.geraet) });
    },
    // Passwort ändern (angemeldet, mit dem alten Login-Geheimnis)
    async 'POST /passwort'(req) {
      const s = await sitzung(req);
      if (!s) return fehler(401, 'Nicht angemeldet.');
      const d = await lies(req, MAX_ANFRAGE);
      if (!HEX64.test(d.alt || '') || !HEX64.test(d.login || '') || !verpackt(d.schluessel)) return fehler(400, 'Unvollständige Anfrage.');
      const k = await speicher.kontoPerEmail(s.email);
      const p = await pruefe(k, 'login', d.alt);
      if (p === 'gesperrt') return gesperrt();
      if (p !== 'ok') return fehler(401, 'Das bisherige Passwort stimmt nicht.');
      await speicher.loginSetzen(k.id, await sha256(k.salz + d.login), d.schluessel);
      return json(200, { ok: true });
    },

    async 'GET /ablage'(req) {
      const s = await sitzung(req);
      if (!s) return fehler(401, 'Nicht angemeldet.');
      // ?seit=<ms>: Inhalt nur von Geräten, die sich seitdem geändert haben (Glimm merkt sich den Rest)
      const seit = Number(new URL(req.url).searchParams.get('seit')) || 0;
      const liste = await speicher.ablageListe(s.konto, seit);
      return json(200, { geraet: s.geraet, geraete: liste.map((a) => {
        const zeit = new Date(a.zeit).getTime();
        return { geraet: a.geraet, zeit: zeit, daten: zeit > seit && a.daten ? a.daten : null };
      }) });
    },
    async 'PUT /ablage'(req) {
      const s = await sitzung(req);
      if (!s) return fehler(401, 'Nicht angemeldet.');
      const d = await lies(req, MAX_ABLAGE + 1024);
      if (typeof d.daten !== 'string' || !d.daten || d.daten.length > MAX_ABLAGE || !B64.test(d.daten)) return fehler(400, 'Ungültige Daten.');
      const andere = await speicher.ablageGeraete(s.konto);
      if (!andere.includes(s.geraet) && andere.length >= MAX_GERAETE) return fehler(409, 'Zu viele Geräte im Konto. Entferne eins in den Einstellungen.');
      await speicher.ablageSetzen(s.konto, s.geraet, d.daten);
      return json(200, { ok: true, zeit: Date.now() });
    },
    // Ein (altes) Gerät aus dem Konto nehmen
    async 'POST /geraet/weg'(req) {
      const s = await sitzung(req);
      if (!s) return fehler(401, 'Nicht angemeldet.');
      const d = await lies(req, MAX_ANFRAGE);
      if (!GERAET.test(d.geraet || '')) return fehler(400, 'Unvollständige Anfrage.');
      await speicher.geraetWeg(s.konto, d.geraet);
      return json(200, { ok: true });
    },
    async 'POST /abmelden'(req) {
      const t = bearer(req);
      if (t) await speicher.sitzungWeg(await sha256(t));
      return json(200, { ok: true });
    },
    // Konto mit allen Daten löschen (braucht das Passwort)
    async 'POST /loeschen'(req) {
      const s = await sitzung(req);
      if (!s) return fehler(401, 'Nicht angemeldet.');
      const d = await lies(req, MAX_ANFRAGE);
      const k = await speicher.kontoPerEmail(s.email);
      const p = await pruefe(k, 'login', d.login);
      if (p === 'gesperrt') return gesperrt();
      if (p !== 'ok') return fehler(401, 'Das Passwort stimmt nicht.');
      await speicher.kontoWeg(k.id);
      return json(200, { ok: true });
    },

    async 'POST /absturz'(req) {
      const d = await lies(req, MAX_ANFRAGE);
      if (!GERAET.test(d.installation || '') || !Array.isArray(d.berichte)) return fehler(400, 'Unvollständige Anfrage.');
      const schon = await speicher.berichteHeute(d.installation);
      if (schon.eigene >= BERICHTE_TAG || schon.alle >= BERICHTE_TAG_ALLE) return json(200, { ok: true, gedrosselt: true });
      const kurz = (x, n) => String(x || '').slice(0, n);
      const liste = d.berichte.slice(0, Math.max(0, Math.min(10, BERICHTE_TAG - schon.eigene))).map((b) => ({
        art: kurz(b && b.art, 80), text: kurz(b && b.text, 4000), anzahl: Math.max(1, Math.min(1000, Number(b && b.anzahl) || 1))
      }));
      await speicher.berichteAnlegen(d.installation, kurz(d.version, 30), kurz(d.plattform, 30), liste);
      return json(200, { ok: true });
    }
  };

  return async function anfrage(req) {
    try {
      const url = new URL(req.url);
      const pfad = url.pathname.replace(/^.*?\/glimm-konto(?=\/|$)/, '').replace(/\/+$/, '') || '/';
      if (pfad === '/' && req.method === 'GET') return json(200, { glimm: 'konto', version: 1 });
      const weg = wege[req.method + ' ' + pfad];
      if (!weg) return fehler(404, 'Unbekannter Weg.');
      if (Date.now() - aufgeraeumt > 3600000) { aufgeraeumt = Date.now(); speicher.aufraeumen().catch(() => {}); }
      return await weg(req);
    } catch (e) {
      return fehler(e && e.status ? e.status : 500, e && e.status ? e.message : 'Serverfehler.');
    }
  };
}
