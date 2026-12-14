// Glimm – Hauptprozess
// Verwaltet das Fenster, die Tabs (je ein WebContentsView), die Bereiche
// (getrennte Logins), den einfachen Werbeblocker und die Sitzung.
const { app, BrowserWindow, WebContentsView, ipcMain, session, Menu, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const BLOCKLISTE = require('./blockliste.js');

// Maße der Oberfläche in Pixeln. Müssen zu ui/app.css passen.
const OBEN = 98;   // Tableiste (46) + Adresszeile (52)
const LINKS = 60;  // App-Leiste
const RAND = 10;   // Abstand rechts und unten
const ECKE = 14;

// Bereiche (getrennte Logins) sind im Code vorbereitet, aktuell gibt es nur einen.
const BEREICHE = [
  { id: 'privat', name: 'Privat', farbe: '#FF7557' }
];
const HINWEIS = 44; // Höhe der Hinweisleiste für Erlaubnis-Fragen
const START = 'glimm://start';
const SUCHE = 'https://www.google.com/search?q=';

let fenster = null;
const tabs = new Map();      // id -> Tab
let reihenfolge = [];        // Tab-IDs in Anzeigereihenfolge
let aktiv = null;            // ID des sichtbaren Tabs
let naechsteId = 1;
let bereich = 'privat';
let uebersicht = false;      // Tab-Übersicht offen?
let geschlossen = [];        // zuletzt geschlossene Tabs
let vollbildTab = null;
let blockerAn = true;
const farben = {};
const zuletztAktiv = {};     // Bereich -> Tab-ID
let speicherTimer = null;
let sendeTimer = null;

BEREICHE.forEach((b) => { farben[b.id] = b.farbe; });

// Webseiten sollen Glimm wie ein normales Chrome sehen, sonst verweigern
// manche Dienste die Anmeldung.
app.userAgentFallback = app.userAgentFallback
  .replace(/\sElectron\/\S+/i, '')
  .replace(/\sglimm\/\S+/i, '');

/* ---------- Hilfen ---------- */

function sitzungsDatei() {
  return path.join(app.getPath('userData'), 'sitzung.json');
}

function hostVon(url) {
  try { return new URL(url).hostname; } catch (e) { return ''; }
}

// Aus der Eingabe in der Adresszeile eine Adresse machen.
function zuAdresse(text) {
  const t = String(text || '').trim();
  if (!t) return START;
  if (/^glimm:\/\//i.test(t)) return START;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) return t;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/.*)?$/i.test(t)) return 'http://' + t;
  if (!/\s/.test(t) && /^[^\s/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t)) return 'https://' + t;
  return SUCHE + encodeURIComponent(t);
}

function erlaubteAdresse(url) {
  return /^(https?|file|about|data|blob|view-source):/i.test(url);
}

function istGeblockt(host) {
  let h = host;
  while (h) {
    if (BLOCK_SET.has(h)) return true;
    const i = h.indexOf('.');
    if (i < 0) return false;
    h = h.slice(i + 1);
  }
  return false;
}
const BLOCK_SET = new Set(BLOCKLISTE);

function verlauf(wc) {
  const n = wc.navigationHistory;
  return {
    zurueck: n && n.canGoBack ? n.canGoBack() : false,
    vor: n && n.canGoForward ? n.canGoForward() : false
  };
}

/* ---------- Bereiche: eigene Sitzung je Bereich ---------- */

const eingerichtet = new Set();
function sitzungFuer(bereichId) {
  const ses = session.fromPartition('persist:' + bereichId);
  if (eingerichtet.has(bereichId)) return ses;
  eingerichtet.add(bereichId);

  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, weiter) => {
    if (!blockerAn || details.resourceType === 'mainFrame') return weiter({});
    if (!istGeblockt(hostVon(details.url))) return weiter({});
    const tab = tabVonInhalt(details.webContentsId);
    if (tab) { tab.geblockt += 1; meldeZustand(); }
    weiter({ cancel: true });
  });

  ses.setPermissionRequestHandler((wc, erlaubnis, antwort, details) => {
    const ohneFrage = ['fullscreen', 'pointerLock', 'clipboard-sanitized-write'];
    if (ohneFrage.includes(erlaubnis)) return antwort(true);
    const namen = {
      media: 'Kamera oder Mikrofon benutzen',
      geolocation: 'deinen Standort abfragen',
      notifications: 'Benachrichtigungen schicken',
      'clipboard-read': 'die Zwischenablage lesen'
    };
    const tab = tabVonInhalt(wc.id);
    if (!namen[erlaubnis] || !fenster || !tab) return antwort(false);
    if (tab.frage) tab.frage.antwort(false);
    const host = hostVon((details && details.requestingUrl) || wc.getURL()) || 'Diese Seite';
    tab.frage = { text: host + ' möchte ' + namen[erlaubnis] + '.', antwort: antwort };
    ordneAn();
    meldeZustand();
  });

  return ses;
}

function tabVonInhalt(wcId) {
  for (const tab of tabs.values()) {
    if (tab.view.webContents.id === wcId) return tab;
  }
  return null;
}

/* ---------- Tabs ---------- */

function neuerTab(adresse, opt) {
  const o = Object.assign({ bereich: bereich, aktivieren: true, schlafend: false, titel: '' }, opt || {});
  const ziel = adresse && adresse !== START ? adresse : START;
  const view = new WebContentsView({
    webPreferences: {
      session: sitzungFuer(o.bereich),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  view.setBackgroundColor('#FFFFFF');
  if (typeof view.setBorderRadius === 'function') view.setBorderRadius(ECKE);
  view.setVisible(false);
  fenster.contentView.addChildView(view);

  const tab = {
    id: naechsteId++,
    view: view,
    bereich: o.bereich,
    titel: o.titel || (ziel === START ? 'Neuer Tab' : hostVon(ziel) || ziel),
    url: ziel,
    symbol: '',
    laedt: false,
    ton: false,
    geblockt: 0,
    intern: ziel === START,      // Startseite wird von der Oberfläche gezeichnet
    frage: null,                 // offene Erlaubnis-Frage dieser Seite
    schlafend: false,            // noch nicht geladen (nach Neustart)
    fehler: null
  };
  tabs.set(tab.id, tab);
  reihenfolge.push(tab.id);
  verdrahte(tab);

  if (ziel !== START) {
    if (o.schlafend) tab.schlafend = true;
    else lade(tab, ziel);
  }
  if (o.aktivieren) waehle(tab.id);
  else meldeZustand();
  merke();
  return tab;
}

function lade(tab, adresse) {
  if (!erlaubteAdresse(adresse)) return;
  tab.intern = false;
  tab.schlafend = false;
  tab.fehler = null;
  tab.url = adresse;
  tab.titel = hostVon(adresse) || adresse;
  tab.symbol = '';
  tab.geblockt = 0;
  tab.view.webContents.loadURL(adresse).catch(() => { /* Fehler kommt über did-fail-load */ });
}

function verdrahte(tab) {
  const wc = tab.view.webContents;

  wc.on('page-title-updated', (_e, titel) => { tab.titel = titel; meldeZustand(); merke(); });
  wc.on('page-favicon-updated', (_e, symbole) => {
    tab.symbol = (symbole || []).find((s) => /^https?:/i.test(s)) || '';
    meldeZustand();
  });
  wc.on('did-start-loading', () => { tab.laedt = true; meldeZustand(); });
  wc.on('did-stop-loading', () => {
    tab.laedt = false;
    meldeZustand();
    if (tab.id === aktiv) setTimeout(() => vorschau(tab), 400);
  });
  wc.on('did-start-navigation', (details) => {
    if (details && details.isMainFrame && !details.isSameDocument) { tab.geblockt = 0; tab.fehler = null; beantworte(tab, false); }
  });
  const neueAdresse = (_e, url) => {
    if (tab.intern || tab.schlafend) return;
    tab.url = url;
    meldeZustand();
    merke();
  };
  wc.on('did-navigate', neueAdresse);
  wc.on('did-navigate-in-page', (e, url, hauptrahmen) => { if (hauptrahmen) neueAdresse(e, url); });
  wc.on('did-fail-load', (_e, code, text, url, hauptrahmen) => {
    if (!hauptrahmen || code === -3) return;   // -3 = abgebrochen, kein echter Fehler
    tab.fehler = { text: text || 'Unbekannter Fehler', code: code, url: url };
    tab.laedt = false;
    ordneAn();
    meldeZustand();
  });
  wc.on('audio-state-changed', (e) => { tab.ton = !!(e && e.audible); meldeZustand(); });

  wc.setWindowOpenHandler(({ url }) => {
    if (erlaubteAdresse(url)) neuerTab(url, { bereich: tab.bereich });
    return { action: 'deny' };
  });

  wc.on('before-input-event', (ereignis, eingabe) => {
    if (kuerzel(eingabe)) ereignis.preventDefault();
  });

  wc.on('enter-html-full-screen', () => { vollbildTab = tab.id; fenster.setFullScreen(true); ordneAn(); });
  wc.on('leave-html-full-screen', () => { vollbildTab = null; fenster.setFullScreen(false); ordneAn(); });

  wc.on('context-menu', (_e, p) => zeigeMenue(tab, p));
}

function beantworte(tab, ja) {
  if (!tab || !tab.frage) return;
  const frage = tab.frage;
  tab.frage = null;
  try { frage.antwort(!!ja); } catch (e) { /* Seite ist schon weg */ }
  ordneAn();
  meldeZustand();
}

function zeigeMenue(tab, p) {
  const wc = tab.view.webContents;
  const v = verlauf(wc);
  const punkte = [];
  if (p.linkURL) {
    punkte.push({ label: 'Link in neuem Tab öffnen', click: () => neuerTab(p.linkURL, { bereich: tab.bereich, aktivieren: false }) });
    punkte.push({ label: 'Link-Adresse kopieren', click: () => clipboard.writeText(p.linkURL) });
    punkte.push({ type: 'separator' });
  }
  if (p.mediaType === 'image' && p.srcURL) {
    punkte.push({ label: 'Bild in neuem Tab öffnen', click: () => neuerTab(p.srcURL, { bereich: tab.bereich }) });
    punkte.push({ label: 'Bild speichern', click: () => wc.downloadURL(p.srcURL) });
    punkte.push({ type: 'separator' });
  }
  if (p.isEditable) {
    punkte.push({ label: 'Ausschneiden', role: 'cut', enabled: p.editFlags.canCut });
    punkte.push({ label: 'Kopieren', role: 'copy', enabled: p.editFlags.canCopy });
    punkte.push({ label: 'Einfügen', role: 'paste', enabled: p.editFlags.canPaste });
    punkte.push({ type: 'separator' });
  } else if (p.selectionText) {
    punkte.push({ label: 'Kopieren', role: 'copy' });
    const kurz = p.selectionText.trim().slice(0, 30);
    punkte.push({ label: 'Nach „' + kurz + '“ suchen', click: () => neuerTab(SUCHE + encodeURIComponent(p.selectionText.trim()), { bereich: tab.bereich }) });
    punkte.push({ type: 'separator' });
  }
  punkte.push({ label: 'Zurück', enabled: v.zurueck, click: () => wc.navigationHistory.goBack() });
  punkte.push({ label: 'Vorwärts', enabled: v.vor, click: () => wc.navigationHistory.goForward() });
  punkte.push({ label: 'Neu laden', click: () => wc.reload() });
  punkte.push({ type: 'separator' });
  punkte.push({ label: 'Untersuchen', click: () => wc.inspectElement(p.x, p.y) });
  Menu.buildFromTemplate(punkte).popup({ window: fenster });
}

function waehle(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  const alt = tabs.get(aktiv);
  if (alt && alt.id !== id) alt.view.setVisible(false);
  aktiv = id;
  bereich = tab.bereich;
  zuletztAktiv[bereich] = id;
  uebersicht = false;
  if (tab.schlafend) lade(tab, tab.url);
  ordneAn();
  meldeZustand();
  merke();
}

function schliesse(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  if (!tab.intern) {
    geschlossen.unshift({ titel: tab.titel, url: tab.url, bereich: tab.bereich });
    geschlossen = geschlossen.slice(0, 12);
  }
  const imBereich = reihenfolge.filter((t) => tabs.get(t).bereich === tab.bereich);
  const stelle = imBereich.indexOf(id);
  beantworte(tab, false);
  reihenfolge = reihenfolge.filter((t) => t !== id);
  tabs.delete(id);
  try {
    fenster.contentView.removeChildView(tab.view);
    tab.view.webContents.close();
  } catch (e) { /* schon weg */ }
  if (vollbildTab === id) vollbildTab = null;

  if (aktiv === id) {
    aktiv = null;
    const rest = imBereich.filter((t) => t !== id);
    if (rest.length) {
      const offen = uebersicht;
      waehle(rest[Math.min(stelle, rest.length - 1)]);
      if (offen) { uebersicht = true; ordneAn(); }
    } else {
      neuerTab(START, { bereich: tab.bereich });
    }
  }
  meldeZustand();
  merke();
}

function wechsleBereich(id) {
  if (!BEREICHE.some((b) => b.id === id) || id === bereich) return;
  const alt = tabs.get(aktiv);
  if (alt) alt.view.setVisible(false);
  bereich = id;
  const ziel = zuletztAktiv[id];
  const offen = uebersicht;
  if (ziel && tabs.has(ziel)) {
    waehle(ziel);
  } else {
    const erster = reihenfolge.find((t) => tabs.get(t).bereich === id);
    if (erster) waehle(erster);
    else neuerTab(START, { bereich: id });
  }
  if (offen) { uebersicht = true; ordneAn(); meldeZustand(); }
}

function nachbar(schritt) {
  const liste = reihenfolge.filter((t) => tabs.get(t).bereich === bereich);
  if (liste.length < 2) return;
  const i = liste.indexOf(aktiv);
  waehle(liste[(i + schritt + liste.length) % liste.length]);
}

/* ---------- Anordnung: wo liegt die Webseite im Fenster ---------- */

function ordneAn() {
  if (!fenster) return;
  const tab = tabs.get(aktiv);
  if (!tab) return;
  const [breite, hoehe] = fenster.getContentSize();
  const verdeckt = uebersicht || tab.intern || tab.fehler || tab.schlafend;
  if (verdeckt) { tab.view.setVisible(false); return; }
  if (vollbildTab === tab.id) {
    if (typeof tab.view.setBorderRadius === 'function') tab.view.setBorderRadius(0);
    tab.view.setBounds({ x: 0, y: 0, width: breite, height: hoehe });
  } else {
    if (typeof tab.view.setBorderRadius === 'function') tab.view.setBorderRadius(ECKE);
    const extra = tab.frage ? HINWEIS : 0;
    tab.view.setBounds({
      x: LINKS,
      y: OBEN + extra,
      width: Math.max(100, breite - LINKS - RAND),
      height: Math.max(100, hoehe - OBEN - extra - RAND)
    });
  }
  tab.view.setVisible(true);
}

/* ---------- Vorschaubilder für die Tab-Übersicht ---------- */

async function vorschau(tab) {
  if (!fenster || !tab || tab.id !== aktiv || uebersicht || tab.intern || tab.fehler) return;
  try {
    const bild = await tab.view.webContents.capturePage();
    if (bild.isEmpty()) return;
    const klein = bild.resize({ width: 440, quality: 'good' });
    const daten = 'data:image/jpeg;base64,' + klein.toJPEG(72).toString('base64');
    if (fenster && !fenster.isDestroyed()) fenster.webContents.send('vorschau', { id: tab.id, bild: daten });
  } catch (e) { /* Vorschau ist nicht wichtig genug für eine Fehlermeldung */ }
}

async function zeigeUebersicht(an) {
  if (an && !uebersicht) await vorschau(tabs.get(aktiv));
  uebersicht = !!an;
  ordneAn();
  meldeZustand();
  if (uebersicht) fenster.webContents.focus();
}

/* ---------- Zustand an die Oberfläche melden ---------- */

function zustand() {
  return {
    bereich: bereich,
    bereiche: BEREICHE.map((b) => ({ id: b.id, name: b.name, farbe: farben[b.id] })),
    aktiv: aktiv,
    uebersicht: uebersicht,
    vollbild: vollbildTab !== null,
    maximiert: fenster ? fenster.isMaximized() : false,
    blockerAn: blockerAn,
    geschlossen: geschlossen,
    tabs: reihenfolge.map((id) => {
      const t = tabs.get(id);
      const v = t.intern || t.schlafend ? { zurueck: false, vor: false } : verlauf(t.view.webContents);
      return {
        id: t.id, bereich: t.bereich, titel: t.titel, url: t.intern ? '' : t.url, symbol: t.symbol,
        laedt: t.laedt, ton: t.ton, geblockt: t.geblockt, intern: t.intern, schlafend: t.schlafend,
        fehler: t.fehler, frage: t.frage ? t.frage.text : '', zurueck: v.zurueck, vor: v.vor
      };
    })
  };
}

// Viele Ereignisse kommen kurz hintereinander, deshalb gebündelt senden.
function meldeZustand() {
  if (sendeTimer) return;
  sendeTimer = setTimeout(() => {
    sendeTimer = null;
    if (fenster && !fenster.isDestroyed()) fenster.webContents.send('zustand', zustand());
  }, 30);
}

/* ---------- Sitzung speichern und wiederherstellen ---------- */

function merke() {
  clearTimeout(speicherTimer);
  speicherTimer = setTimeout(speichere, 800);
}

function speichere() {
  const daten = {
    bereich: bereich,
    farben: farben,
    blockerAn: blockerAn,
    geschlossen: geschlossen,
    aktiv: reihenfolge.indexOf(aktiv),
    tabs: reihenfolge.map((id) => {
      const t = tabs.get(id);
      return { url: t.intern ? START : t.url, titel: t.titel, bereich: t.bereich };
    })
  };
  try {
    fs.writeFileSync(sitzungsDatei(), JSON.stringify(daten));
  } catch (e) { /* beim nächsten Mal wieder versuchen */ }
}

function stelleWiederHer() {
  let daten = null;
  try { daten = JSON.parse(fs.readFileSync(sitzungsDatei(), 'utf8')); } catch (e) { daten = null; }
  if (!daten || !Array.isArray(daten.tabs) || !daten.tabs.length) {
    neuerTab(START, { bereich: 'privat' });
    return;
  }
  if (daten.farben) BEREICHE.forEach((b) => { if (/^#[0-9a-f]{6}$/i.test(daten.farben[b.id] || '')) farben[b.id] = daten.farben[b.id]; });
  if (typeof daten.blockerAn === 'boolean') blockerAn = daten.blockerAn;
  if (Array.isArray(daten.geschlossen)) geschlossen = daten.geschlossen.filter((g) => g && typeof g.url === 'string').slice(0, 12);
  const ids = [];
  daten.tabs.forEach((t) => {
    if (!t || typeof t.url !== 'string') return;
    const b = BEREICHE.some((x) => x.id === t.bereich) ? t.bereich : 'privat';
    const ok = t.url === START || erlaubteAdresse(t.url);
    const tab = neuerTab(ok ? t.url : START, { bereich: b, aktivieren: false, schlafend: true, titel: String(t.titel || '') });
    ids.push(tab.id);
  });
  const ziel = ids[daten.aktiv] || ids[0];
  if (ziel) waehle(ziel);
  else neuerTab(START, { bereich: 'privat' });
}

/* ---------- Tastenkürzel ---------- */

function kuerzel(e) {
  if (!e || e.type !== 'keyDown') return false;
  const taste = String(e.key || '').toLowerCase();
  const strg = e.control || e.meta;
  const tab = tabs.get(aktiv);
  const wc = tab ? tab.view.webContents : null;

  if (taste === 'f5' || (strg && taste === 'r')) { if (tab && !tab.intern) (tab.fehler ? lade(tab, tab.fehler.url || tab.url) : wc.reload()); return true; }
  if (taste === 'f11') { fenster.setFullScreen(!fenster.isFullScreen()); return true; }
  if (taste === 'f12' || (strg && e.shift && taste === 'i')) { if (wc && !tab.intern) wc.toggleDevTools(); return true; }
  if (taste === 'escape' && uebersicht) { zeigeUebersicht(false); return true; }
  if (e.alt && taste === 'arrowleft') { if (wc && verlauf(wc).zurueck) wc.navigationHistory.goBack(); return true; }
  if (e.alt && taste === 'arrowright') { if (wc && verlauf(wc).vor) wc.navigationHistory.goForward(); return true; }
  if (!strg) return false;

  if (e.shift && taste === 'a') { zeigeUebersicht(!uebersicht); return true; }
  if (e.shift && taste === 't') { oeffneGeschlossen(0); return true; }
  if (taste === 't') { neuerTab(START); fokusAdresse(); return true; }
  if (taste === 'w') { if (aktiv) schliesse(aktiv); return true; }
  if (taste === 'l') { fokusAdresse(); return true; }
  if (taste === 'tab') { nachbar(e.shift ? -1 : 1); return true; }
  if (wc && !tab.intern && (taste === '+' || taste === '=')) { wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 4)); return true; }
  if (wc && !tab.intern && taste === '-') { wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3)); return true; }
  if (wc && !tab.intern && taste === '0') { wc.setZoomLevel(0); return true; }
  return false;
}

function fokusAdresse() {
  if (!fenster) return;
  fenster.webContents.focus();
  fenster.webContents.send('adresse-fokus', null);
}

function oeffneGeschlossen(i) {
  const g = geschlossen[i];
  if (!g) return;
  geschlossen.splice(i, 1);
  if (g.bereich && g.bereich !== bereich) wechsleBereich(g.bereich);
  neuerTab(g.url, { bereich: g.bereich || bereich });
}

/* ---------- Befehle von der Oberfläche ---------- */

function befehl(typ, d) {
  const tab = tabs.get(aktiv);
  const wc = tab ? tab.view.webContents : null;
  switch (typ) {
    case 'bereit': meldeZustand(); break;
    case 'neuerTab': neuerTab(d && d.url ? zuAdresse(d.url) : START); break;
    case 'schliesse': if (d && tabs.has(d.id)) schliesse(d.id); break;
    case 'waehle': if (d && tabs.has(d.id)) waehle(d.id); break;
    case 'gehe': {
      if (!tab || !d) break;
      const ziel = zuAdresse(d.text);
      if (ziel === START) break;
      lade(tab, ziel);
      uebersicht = false;
      ordneAn();
      meldeZustand();
      tab.view.webContents.focus();
      break;
    }
    case 'zurueck': if (wc && verlauf(wc).zurueck) wc.navigationHistory.goBack(); break;
    case 'vor': if (wc && verlauf(wc).vor) wc.navigationHistory.goForward(); break;
    case 'neuLaden':
      if (!tab || tab.intern) break;
      if (tab.fehler) lade(tab, tab.fehler.url || tab.url);
      else if (tab.laedt) wc.stop();
      else wc.reload();
      ordneAn();
      meldeZustand();
      break;
    case 'uebersicht': zeigeUebersicht(d && typeof d.an === 'boolean' ? d.an : !uebersicht); break;
    case 'bereich': if (d) wechsleBereich(String(d.id)); break;
    case 'farbe':
      if (d && farben[d.id] !== undefined && /^#[0-9a-f]{6}$/i.test(String(d.farbe))) { farben[d.id] = d.farbe; meldeZustand(); merke(); }
      break;
    case 'app': {
      if (!d || !d.url) break;
      const host = hostVon(d.url).replace(/^www\./, '');
      const da = reihenfolge.find((id) => {
        const t = tabs.get(id);
        return t.bereich === bereich && !t.intern && hostVon(t.url).replace(/^www\./, '').endsWith(host);
      });
      if (da) waehle(da);
      else if (tab && tab.intern) { lade(tab, d.url); uebersicht = false; ordneAn(); meldeZustand(); }
      else neuerTab(d.url);
      break;
    }
    case 'wiederOeffnen': if (d) oeffneGeschlossen(Number(d.index) || 0); break;
    case 'blocker': blockerAn = !blockerAn; meldeZustand(); merke(); break;
    case 'erlaubnis': if (d && tabs.has(d.id)) beantworte(tabs.get(d.id), !!d.ja); break;
    case 'fenster':
      if (!d) break;
      if (d.was === 'min') fenster.minimize();
      else if (d.was === 'max') (fenster.isMaximized() ? fenster.unmaximize() : fenster.maximize());
      else if (d.was === 'zu') fenster.close();
      break;
    default: break;
  }
}

/* ---------- Fenster ---------- */

function erstelleFenster() {
  fenster = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 940,
    minHeight: 620,
    frame: false,
    show: false,
    backgroundColor: '#151214',
    title: 'Glimm',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  Menu.setApplicationMenu(null);
  fenster.loadFile(path.join(__dirname, 'ui', 'index.html'));

  // Die Oberfläche selbst soll nirgendwohin navigieren und keine Fenster öffnen.
  fenster.webContents.on('will-navigate', (e) => e.preventDefault());
  fenster.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) neuerTab(url);
    return { action: 'deny' };
  });
  fenster.webContents.on('before-input-event', (ereignis, eingabe) => {
    if (kuerzel(eingabe)) ereignis.preventDefault();
  });

  fenster.once('ready-to-show', () => fenster.show());
  ['resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'].forEach((name) => {
    fenster.on(name, () => { ordneAn(); meldeZustand(); });
  });
  fenster.on('close', () => { clearTimeout(speicherTimer); speichere(); });
  fenster.on('closed', () => { fenster = null; });

  stelleWiederHer();

  // Nur für die Entwicklung, siehe test/rauchtest.js
  if (process.env.GLIMM_TEST) require('./test/rauchtest.js')({ fenster: () => fenster, befehl: befehl, zustand: zustand });
}

ipcMain.on('befehl', (ereignis, typ, daten) => {
  // Nur die eigene Oberfläche darf Befehle schicken, keine Webseite.
  if (!fenster || ereignis.sender !== fenster.webContents) return;
  try { befehl(typ, daten); } catch (e) { console.error('Befehl fehlgeschlagen:', typ, e); }
});

const einzige = app.requestSingleInstanceLock();
if (!einzige) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!fenster) return;
    if (fenster.isMinimized()) fenster.restore();
    fenster.focus();
  });
  app.whenReady().then(erstelleFenster);
  app.on('window-all-closed', () => app.quit());
}
