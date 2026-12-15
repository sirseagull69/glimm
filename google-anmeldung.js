// Google-Anmeldung in Glimm.
//
// Google sperrt die Anmeldung („Dieser Browser oder diese App ist unter Umständen nicht
// sicher“) in Browsern, die es als eingebettet (Electron) oder veraltet erkennt. Glimm gibt
// sich deshalb NUR auf den Google-Anmeldeseiten anders aus. Zwei Arten:
//
//   chrome  – ein echtes Google Chrome, und zwar durchgehend: Kennung, Client-Hints im Kopf
//             UND navigator.userAgentData im Inneren nennen „Google Chrome“ statt nur
//             „Chromium“. Das setzt Glimm über das DevTools-Protokoll (Emulation), also im
//             Browser selbst und ohne JavaScript der Seite anzufassen. Dazu bekommt
//             window.chrome die Teile, die echtes Chrome hat (app, csi, loadTimes).
//   firefox – aktueller Firefox: Kennung im Kopf und für JavaScript, Chrome-Merkmale
//             (Client-Hints, navigator.userAgentData, window.chrome) verschwinden.
//
// Landet eine Anmeldung trotzdem auf Googles Ablehnungsseite, probiert Glimm von allein die
// andere Art und startet die Anmeldung neu. Die Art, mit der es zuletzt geklappt hat, merkt
// sich Glimm (userData/google-anmeldung.json). Was passiert, steht in google-anmeldung.log
// (ohne Adressen-Parameter, also ohne Mail oder Schlüssel).
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const ARTEN = ['chrome', 'firefox'];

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

let art = 'chrome';

// Echte Chrome-Kennung in der verkürzten Form, die Chrome selbst schickt (156.0.0.0)
const CHROME_HAUPT = String(process.versions.chrome || '0').split('.')[0];
const CHROME_VOLL = String(process.versions.chrome || '0.0.0.0');
function chromeKennung() {
  const grund = process.platform === 'darwin'
    ? 'Macintosh; Intel Mac OS X 10_15_7'
    : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : 'X11; Linux x86_64';
  return 'Mozilla/5.0 (' + grund + ') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + CHROME_HAUPT + '.0.0.0 Safari/537.36';
}
const PLATTFORM = process.platform === 'darwin' ? 'macOS' : process.platform === 'win32' ? 'Windows' : 'Linux';
function chromeMarken(voll) {
  const v = voll ? CHROME_VOLL : CHROME_HAUPT;
  return [{ brand: 'Google Chrome', version: v }, { brand: 'Chromium', version: v }, { brand: 'Not_A Brand', version: voll ? '24.0.0.0' : '24' }];
}
function chromeMetadaten() {
  return {
    brands: chromeMarken(false), fullVersionList: chromeMarken(true), fullVersion: CHROME_VOLL,
    platform: PLATTFORM,
    platformVersion: process.platform === 'win32' ? '19.0.0' : process.platform === 'darwin' ? '15.0.0' : '',
    architecture: process.arch === 'arm64' ? 'arm' : 'x86', bitness: '64', model: '', mobile: false, wow64: false,
  };
}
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
    const zeile = new Date().toISOString() + ' [' + app.getVersion() + '] ' + text + '\n';
    fs.appendFileSync(path.join(app.getPath('userData'), 'google-anmeldung.log'), zeile);
  } catch (e) { /* egal */ }
}
const ohneParameter = (url) => String(url || '').split(/[?#]/)[0];

function aktuelleArt() { lade(); return art; }

// Kennung (User-Agent) für eine Adresse. normal = die übliche Chrome-Kennung von Glimm.
function kennungFuer(url, normal) {
  if (!istGoogleAnmeldung(url)) return normal;
  return aktuelleArt() === 'firefox' ? firefoxKennung() : chromeKennung();
}

// Für session.webRequest.onBeforeSendHeaders auf accounts.google.*
function kopfZeilen(kopf, normal) {
  if (aktuelleArt() !== 'firefox') {
    kopf['User-Agent'] = chromeKennung();
    const marken = chromeMarken(false).map((m) => '"' + m.brand + '";v="' + m.version + '"').join(', ');
    Object.keys(kopf).forEach((k) => {
      if (/^sec-ch-ua$/i.test(k)) kopf[k] = marken;
      else if (/^sec-ch-ua-platform$/i.test(k)) kopf[k] = '"' + PLATTFORM + '"';
      else if (/^sec-ch-ua-full-version-list$/i.test(k)) kopf[k] = chromeMarken(true).map((m) => '"' + m.brand + '";v="' + m.version + '"').join(', ');
    });
    if (!Object.keys(kopf).some((k) => /^sec-ch-ua$/i.test(k))) kopf['sec-ch-ua'] = marken;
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
  let emuliert = false;
  const dbg = wc.debugger;
  const emulation = (an) => {
    try {
      if (an) {
        if (!emuliert) {
          if (dbg.isAttached()) return;   // jemand anderes nutzt DevTools: nicht stören
          dbg.attach('1.3');
          emuliert = true;
        }
        dbg.sendCommand('Emulation.setUserAgentOverride', { userAgent: chromeKennung(), userAgentMetadata: chromeMetadaten() }).catch(() => {});
      } else if (emuliert) {
        emuliert = false;
        dbg.detach();   // hebt die Emulation wieder auf
      }
    } catch (e) { if (emuliert) { emuliert = false; try { dbg.detach(); } catch (x) { /* egal */ } } }
  };
  dbg.on('detach', () => { emuliert = false; });
  const setze = (url) => {
    const k = kennungFuer(url, normal());
    emulation(istGoogleAnmeldung(url) && aktuelleArt() === 'chrome');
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

module.exports = { chromeKennung, chromeMetadaten, istGoogleAnmeldung, istAbgelehnt, firefoxKennung, firefoxVersion, kennungFuer, kopfZeilen, beobachte, aktuelleArt };
