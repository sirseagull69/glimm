// Google-Anmeldung in Glimm.
//
// Google sperrt die Anmeldung („Dieser Browser oder diese App ist unter Umständen nicht
// sicher“) in Browsern, die es als eingebettet (Electron) oder veraltet erkennt. Glimm gibt
// sich deshalb NUR auf den Google-Anmeldeseiten anders aus. Zwei Arten:
//
//   firefox – aktueller Firefox: Kennung im Kopf und für JavaScript, Chrome-Merkmale
//             (Client-Hints, navigator.userAgentData, navigator.vendor) verschwinden.
//   chrome  – ganz normales, aktuelles Chrome ohne „Electron“.
//
// Landet eine Anmeldung trotzdem auf Googles Ablehnungsseite, probiert Glimm von allein die
// andere Art und startet die Anmeldung neu. Die Art, mit der es zuletzt geklappt hat, merkt
// sich Glimm (userData/google-anmeldung.json). Was passiert, steht in google-anmeldung.log
// (ohne Adressen-Parameter, also ohne Mail oder Schlüssel).
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const ARTEN = ['firefox', 'chrome'];

function istGoogleAnmeldung(url) {
  return /^https:\/\/accounts\.google\.[a-z.]+\//i.test(String(url || ''));
}
function istAbgelehnt(url) {
  if (!istGoogleAnmeldung(url)) return false;
  const u = String(url);
  return /\/signin\/rejected/i.test(u) || /disallowed_useragent/i.test(u);
}

// Firefox erscheint etwa alle 4 Wochen neu (146 am 9.12.2025). Wir rechnen lieber etwas
// vorsichtig, damit Glimm nie eine Version vorgibt, die es noch gar nicht gibt – eine
// uralte Version würde Google aber auch ablehnen, deshalb nicht fest eintragen.
function firefoxVersion(jetzt) {
  const tage = ((jetzt || Date.now()) - Date.UTC(2025, 11, 9)) / 86400000;
  return Math.max(146, 146 + Math.floor(tage / 30.5));
}
function firefoxKennung(jetzt) {
  const v = firefoxVersion(jetzt);
  const grund = process.platform === 'darwin'
    ? 'Macintosh; Intel Mac OS X 10.15'
    : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : 'X11; Linux x86_64';
  return 'Mozilla/5.0 (' + grund + '; rv:' + v + '.0) Gecko/20100101 Firefox/' + v + '.0';
}

let art = 'firefox';
let geladen = false;
const datei = () => path.join(app.getPath('userData'), 'google-anmeldung.json');

function lade() {
  if (geladen) return;
  geladen = true;
  try {
    const d = JSON.parse(fs.readFileSync(datei(), 'utf8'));
    if (ARTEN.includes(d.art)) art = d.art;
  } catch (e) { /* noch nichts gemerkt */ }
}
function merke() {
  try { fs.writeFileSync(datei(), JSON.stringify({ art: art })); } catch (e) { /* egal */ }
}
function log(text) {
  try {
    const zeile = new Date().toISOString() + ' ' + text + '\n';
    fs.appendFileSync(path.join(app.getPath('userData'), 'google-anmeldung.log'), zeile);
  } catch (e) { /* egal */ }
}
const ohneParameter = (url) => String(url || '').split(/[?#]/)[0];

function aktuelleArt() { lade(); return art; }

// Kennung (User-Agent) für eine Adresse. normal = die übliche Chrome-Kennung von Glimm.
function kennungFuer(url, normal) {
  if (!istGoogleAnmeldung(url)) return normal;
  return aktuelleArt() === 'firefox' ? firefoxKennung() : normal;
}

// Für session.webRequest.onBeforeSendHeaders auf accounts.google.*
function kopfZeilen(kopf, normal) {
  if (aktuelleArt() !== 'firefox') {
    kopf['User-Agent'] = normal;
    return kopf;
  }
  kopf['User-Agent'] = firefoxKennung();
  // Firefox schickt keine Client-Hints; Chrome-Hints neben Firefox-Kennung fallen auf.
  Object.keys(kopf).forEach((k) => { if (/^sec-ch-ua/i.test(k)) delete kopf[k]; });
  return kopf;
}

// Ein Inhalt (Tab, Popup, KI-Seite) wird beobachtet: Kennung passend setzen und bei
// Ablehnung einmal mit der anderen Art neu starten.
function beobachte(wc, normal) {
  let start = null;       // erste Google-Adresse dieser Anmeldung
  let versucht = [];      // Arten, die in dieser Anmeldung schon abgelehnt wurden
  let gesetzt = null;
  let neuStart = false;   // Neustart läuft schon (did-navigate kommt manchmal doppelt)
  const setze = (url) => {
    const k = kennungFuer(url, normal());
    if (k === gesetzt) return;
    gesetzt = k;
    try { wc.setUserAgent(k); } catch (e) { /* egal */ }
  };
  wc.on('did-start-navigation', (d) => {
    if (!d || !d.isMainFrame || d.isSameDocument) return;
    if (istGoogleAnmeldung(d.url)) {
      if (!start) { start = d.url; versucht = []; }
      if (neuStart && d.url === start) neuStart = false;
    } else if (start) {
      // Google verlassen, ohne abgelehnt zu werden: diese Art hat geklappt.
      if (!versucht.includes(aktuelleArt())) { log('geklappt mit ' + aktuelleArt() + ' -> ' + ohneParameter(d.url)); merke(); }
      start = null; versucht = [];
    }
    setze(d.url);
  });
  wc.on('did-navigate', (_e, url) => {
    if (!istAbgelehnt(url) || neuStart) return;
    const alt = aktuelleArt();
    if (!versucht.includes(alt)) versucht.push(alt);
    const naechste = ARTEN.find((a) => !versucht.includes(a));
    log('abgelehnt mit ' + alt + ' (' + ohneParameter(url) + ')' + (naechste ? ', neuer Versuch mit ' + naechste : ', keine Art mehr übrig'));
    if (!naechste || !start) return;
    art = naechste;
    neuStart = true;
    const neu = start;
    gesetzt = null;
    setze(neu);
    setTimeout(() => { if (!wc.isDestroyed()) wc.loadURL(neu).catch(() => {}); }, 50);
  });
  // Auch die allererste Seite (Tabs, die direkt mit Google starten)
  try { setze(wc.getURL()); } catch (e) { /* egal */ }
  return setze;
}

module.exports = { istGoogleAnmeldung, istAbgelehnt, firefoxKennung, firefoxVersion, kennungFuer, kopfZeilen, beobachte, aktuelleArt };
