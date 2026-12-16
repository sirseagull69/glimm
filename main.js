// Glimm – Hauptprozess
// Verwaltet das Fenster, die Tabs (je ein WebContentsView), die Bereiche
// (getrennte Logins), den einfachen Werbeblocker und die Sitzung.
const passkeys = require('./passkeys');
const { app, BrowserWindow, WebContentsView, ipcMain, session, Menu, clipboard, shell, screen, safeStorage, dialog, webContents, nativeImage, net } = require('electron');
const path = require('path');
const fs = require('fs');
const BLOCKLISTE = require('./blockliste.js');
const update = require('./aktualisierung.js');
const erstelleKonnektor = require('./konnektor.js');
const erstelleFern = require('./fern.js');
const erstelleSync = require('./sync.js');
const erstelleKonto = require('./konto.js');
const erstelleErweiterungen = require('./erweiterungen.js');
const erstelleLogos = require('./logos.js');
const erstelleKi = require('./ki.js');
const wetter = require('./wetter.js');
const leseansicht = require('./leseansicht.js');
const schutz = require('./schutz.js');
const crypto = require('crypto');
const os = require('os');

// Mac: Ampelknöpfe statt eigener Fensterknöpfe, Cmd statt Strg, richtiges App-Menü
const MAC = process.platform === 'darwin';
// Kürzel-Texte wie „Strg+D“ für den Mac umschreiben (⌘D). Gleiche Regeln wie in ui/app.js.
function tastenText(t) {
  if (!MAC) return t;
  return String(t)
    .replace(/Strg\+Umschalt\+Entf/g, '⇧⌘⌫')
    .replace(/Strg\+H\b/g, '⌘Y')
    .replace(/Strg\+Tab/g, '⌃Tab')
    .replace(/Strg\+Umschalt\+(\S)/g, '⇧⌘$1')
    .replace(/Strg\+/g, '⌘')
    .replace(/Alt\+←/g, '⌘[').replace(/Alt\+→/g, '⌘]')
    .replace(/\bF5\b/g, '⌘R').replace(/\bF11\b/g, '⌃⌘F').replace(/\bF12\b/g, '⌥⌘I');
}

// Maße der Oberfläche in Pixeln. Müssen zu ui/app.css passen.
const OBEN = 100;  // Tableiste (46) + Adresszeile (54)
const LINKS = 64;  // App-Leiste
const RAND = 12;   // Abstand rechts und unten
const ECKE = 18;

// Bühnen: eigene Arbeitsbereiche (z. B. Arbeit, Freizeit) mit eigenem Design, eigenen Apps und Tabs.
// Intern heißen sie „Bereich“. Die erste Bühne hat die ID 'privat' (so hieß der einzige Bereich früher,
// ihre Logins liegen in persist:privat) und nimmt Design/Apps direkt aus einst. Weitere Bühnen liegen in
// einst.buehnen mit eigenen Feldern design, eigeneFarbe, apps. Jedes Fenster zeigt genau eine Bühne.
const ERSTE_BUEHNE = { id: 'privat', name: 'Alltag', farbe: '#E8603C' };
const MAX_BUEHNEN = 8;
function buehnen() { return [{ id: 'privat', name: einst.buehneName || ERSTE_BUEHNE.name }, ...einst.buehnen]; }
function gibtBuehne(id) { return id === 'privat' || einst.buehnen.some((b) => b.id === id); }
// Die Daten einer Bühne (design, eigeneFarbe, apps). Für die erste Bühne ist das einst selbst.
function B(id) { return (id !== 'privat' && einst.buehnen.find((b) => b.id === id)) || einst; }
// Sitzung (Logins) eines Tabs: alle Bühnen teilen sich die Logins, außer sie wollen eigene
function sitzungsName(bid) { const b = B(bid); return b !== einst && b.eigeneLogins ? 'buehne-' + b.id : 'privat'; }

// Google-Anmeldung: eigene Kennung auf accounts.google.*, siehe google-anmeldung.js
const googleAnmeldung = require('./google-anmeldung');
const istGoogleAnmeldung = googleAnmeldung.istGoogleAnmeldung;
const START = 'glimm://start';
// Eigene Seiten von Glimm, erreichbar unter glimm://name
const SEITEN = { start: 'Neuer Tab', einstellungen: 'Einstellungen', verlauf: 'Verlauf', downloads: 'Downloads', lesezeichen: 'Lesezeichen', anpassen: 'Anpassen', willkommen: 'Einrichten', erweiterungen: 'Erweiterungen' };
// Fertige Stil-Vorlagen für die Einrichtung (müssen zu VORLAGEN in ui/app.js passen)
const VORLAGEN = [
  { id: 'klassisch', name: 'Klassisch', text: 'Tabs oben, schmale Leiste. Wie du es kennst, nur schöner.', design: 'dunkel', farbe: '#E8603C', layout: { tabs: 'oben', seite: 'links', breite: 'kompakt' } },
  { id: 'shift', name: 'Wie Shift', text: 'Tabs seitlich als Liste, deine Apps oben drüber. Alles auf einen Blick.', design: 'dunkel', farbe: '#8EDDB0,#8FB8FF', layout: { tabs: 'seitlich', seite: 'links' } },
  { id: 'hell', name: 'Hell & klar', text: 'Helles Design, Leiste mit Namen. Gut fürs Büro und tagsüber.', design: 'hell', farbe: '#7C7CFF', layout: { tabs: 'oben', seite: 'links', breite: 'breit' } },
  { id: 'fokus', name: 'Fokus', text: 'Schwarz und reduziert: nur die nötigsten Knöpfe, nichts lenkt ab.', design: 'schwarz', farbe: '#C9A7FF', layout: { tabs: 'seitlich', vor: false, neuLaden: false, stern: false, blocker: false, hintergrund: false } },
  { id: 'wald', name: 'Waldlicht', text: 'Dunkles Grün mit Mint. Ruhig, warm und angenehm für lange Abende.', design: 'wald', farbe: '#8EDDB0', layout: { tabs: 'oben', breite: 'breit' } },
  { id: 'abend', name: 'Abendrot', text: 'Pflaume mit Sonnenuntergang-Verlauf, Leiste rechts.', design: 'pflaume', farbe: '#FF7557,#F5C451', layout: { tabs: 'seitlich', seite: 'rechts' } },
];

// Baukasten: wie Glimm aufgebaut ist (über glimm://anpassen einstellbar)
const LAYOUT_STANDARD = { tabs: 'oben', seite: 'links', breite: 'kompakt', hintergrund: true, vor: true, neuLaden: true, stern: true, blocker: true, alleTabs: true, seitenKnoepfe: true, teilen: true, lesen: true, pip: true };
const LAYOUT_WERTE = { tabs: ['oben', 'seitlich'], seite: ['links', 'rechts'], breite: ['kompakt', 'breit'] };
function layoutGueltig(k, w) {
  if (!(k in LAYOUT_STANDARD)) return false;
  return LAYOUT_WERTE[k] ? LAYOUT_WERTE[k].includes(w) : typeof w === 'boolean';
}
const SUCHMASCHINEN = {
  google: { name: 'Google', url: 'https://www.google.com/search?q=' },
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
  ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=' },
  startpage: { name: 'Startpage', url: 'https://www.startpage.com/do/search?q=' }
};
// Stand der Bau-Animation: erhöhen, wenn alle die Einrichtung mit neuem Aufbau noch einmal sehen sollen
const BAU_STAND = 10;  // 10: Nova (Supernova-Aufbau, Nova-Horizont, neues Zeichen); 9: geteilte Ansicht (Naht teilt die Bühne kurz in zwei Seiten); 8: lebendige Startseite (Uhr, Wetter, Tagesgruß, Funken); 7: Funken statt Glut-Tabs; 6: Glimm-Zeichen „Kohle“; 5: neues Design nach Nils' Vorlage (dunkel Standard, Inter); 4: neues Logo „Glutstein“ (zeichnet sich in der Bau-Animation ein); 3: KI-Seite kam dazu
const STANDARD_FAVORITEN = [
  { name: 'GitHub', url: 'https://github.com' },
  { name: 'YouTube', url: 'https://www.youtube.com' },
  { name: 'Notion', url: 'https://www.notion.so' },
  { name: 'Selbst gfaltet', url: 'https://selbstgfaltet.de' }
];
const einst = { buehnen: [], buehneName: '', funkenAn: true, funkenHalten: true, funkenOffen: false, suche: 'google', wiederherstellen: true, favoriten: STANDARD_FAVORITEN.slice(), lesezeichen: [], ordner: [], design: 'dunkel', animationen: 'immer', autoUpdate: true, layout: { ...LAYOUT_STANDARD }, apps: null, eigeneFarbe: '#2B3A4A', eingerichtet: false, passwoerter: true, passkeysGlimm: true, absturzberichte: false, installation: '', konnektor: false, konnektorFern: false, konnektorAus: [],
  paare: [],   // gemerkte Paare der geteilten Ansicht: [{ id, a: { name, url }, b: { name, url } }]
  ki: { standard: 'claude', zeigen: ['claude', 'chatgpt', 'gemini', 'lechat', 'perplexity', 'copilot'], breite: 'mittel', menue: true, offen: false, konnektorOk: false, hinweisWeg: false },
  // Startseite: Uhr, Wetter, Tagesgruß und zuletzt gesammelte Funken (alles einzeln abschaltbar), Name für den Gruß, Ort fürs Wetter (null = ungefähr)
  start: { uhr: true, wetter: true, gruss: true, funken: true, name: '', ort: null },
  // Schlafende Tabs: nach „nach“ Minuten im Hintergrund wird ein Tab entladen (Adresse, Verlauf und Scrollstelle bleiben); „wach“ = Seiten, die nie schlafen
  schlafen: { an: true, nach: 30, wach: [] },
  // Bild-in-Bild: läuft ein Video und du wechselst den Tab, schwebt es in einem kleinen Fenster weiter
  pip: { auto: true },
  // Leseansicht: Schriftgröße, Farben (auto = wie das Glimm-Design), Schriftart
  lesen: { groesse: 19, thema: 'auto', schrift: 'serif' },
  // Tipps: Glimm erkennt passende Momente und schlägt eine Funktion vor („Probier mal …“). gesehen: { id: { mal, zeit, erledigt } }
  tipps: { an: true, gesehen: {} } };
const START_TEILE = ['uhr', 'wetter', 'gruss', 'funken'];
function startEinstLesen(s) {
  if (!s || typeof s !== 'object') return;
  START_TEILE.forEach((k) => { if (typeof s[k] === 'boolean') einst.start[k] = s[k]; });
  if (typeof s.name === 'string') einst.start.name = s.name.trim().slice(0, 30);
  if ('ort' in s) einst.start.ort = wetter.pruefeOrt(s.ort);
}
// Wetter für die Startseite (wetter.js): holt höchstens alle 30 Minuten, nur wenn eine Startseite zu sehen ist
let wetterStand = null;
const wetterDienst = wetter.erstelle(async (url) => {
  const r = await net.fetch(url, { signal: AbortSignal.timeout(9000), headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
});
function wetterAuffrischen(erzwingen) {
  if (!einst.start.wetter) return;
  if (process.env.GLIMM_WETTER_TEST) {
    try { wetterStand = Object.assign(JSON.parse(process.env.GLIMM_WETTER_TEST), { zeit: Date.now() }); } catch (e) { wetterStand = null; }
    meldeZustand(); return;
  }
  const vorher = wetterStand;
  wetterDienst.auffrischen(wetterStand, einst.start.ort, erzwingen).then((neu) => {
    if (neu === vorher) return;
    wetterStand = neu;
    meldeZustand(); merke();
  });
}
const DESIGN_FARBE = { hell: '#FFF7F6', sand: '#F1E8DA', nebel: '#EEF1F6', daemmerung: '#363034', dunkel: '#1B171E', schwarz: '#0E0E10', ozean: '#172234', wald: '#17241D', pflaume: '#24192C' };
const FARBMUSTER = /^#[0-9a-f]{6}(,#[0-9a-f]{6})?$/i;
Object.assign(DESIGN_FARBE, { rose: '#FBEFF2', graphit: '#242528', mokka: '#261D18', mitternacht: '#191936', eigen: '#2B3A4A' });
function designHintergrund() { const b = B(bereich); return b.design === 'eigen' ? b.eigeneFarbe : DESIGN_FARBE[b.design] || DESIGN_FARBE.daemmerung; }
let verlaufListe = [];       // [{ url, titel, zeit }], neueste zuerst
let verlaufTimer = null;
const downloads = [];        // [{ id, name, pfad, url, empfangen, gesamt, zustand, zeit }]
const dlItems = new Map();   // Download-ID -> DownloadItem von Electron
let naechsteDl = 1;

let fenster = null;
const tabs = new Map();      // id -> Tab
let reihenfolge = [];        // Tab-IDs in Anzeigereihenfolge
let aktiv = null;            // ID des sichtbaren Tabs
let naechsteId = 1;
let bereich = 'privat';
let uebersicht = false;      // Tab-Übersicht offen?
let ueberlagert = false;     // Vorschläge der Adresszeile liegen über der Seite
let ueberlagertWunsch = false;
let geschlossen = [];        // zuletzt geschlossene Tabs
let vollbildTab = null;
let blockerAn = true;
const farben = {};
const zuletztAktiv = {};     // Bereich -> Tab-ID
let speicherTimer = null;
let sendeTimer = null;
let beendet = false;          // letztes Fenster wird gerade geschlossen: nichts mehr speichern

/* ---------- Mehrere Fenster ----------
   Jedes Fenster hat seine eigene Tab-Reihenfolge, seinen aktiven Tab, seine Übersicht usw.
   Die Funktionen in dieser Datei arbeiten mit den Namen fenster, reihenfolge, aktiv ...;
   nimm(f) legt vorher die Werte von Fenster f in diese Namen (und sichert die alten).
   Jeder Einstieg von außen (Befehl der Oberfläche, Ereignis einer Seite, Fensterereignis)
   ruft deshalb zuerst nimm() für das passende Fenster auf. */
const fensterListe = new Map();   // Fenster-ID -> { id, win, reihenfolge, aktiv, ... }
let naechstesFenster = 1;
let aktuellesF = null;
function sichere() {
  if (!aktuellesF) return;
  Object.assign(aktuellesF, { win: fenster, bereich: bereich, reihenfolge: reihenfolge, aktiv: aktiv, uebersicht: uebersicht, ueberlagert: ueberlagert, ueberlagertWunsch: ueberlagertWunsch, vollbildTab: vollbildTab });
}
function nimm(f) {
  if (!f || f === aktuellesF) return f;
  sichere();
  aktuellesF = f;
  fenster = f.win; reihenfolge = f.reihenfolge; aktiv = f.aktiv; uebersicht = f.uebersicht; bereich = gibtBuehne(f.bereich) ? f.bereich : 'privat';
  ueberlagert = f.ueberlagert; ueberlagertWunsch = f.ueberlagertWunsch; vollbildTab = f.vollbildTab;
  return f;
}
function fensterVon(tab) { return tab ? fensterListe.get(tab.fenster) || null : null; }
function imFensterVon(tab) { return nimm(fensterVon(tab)); }
function fensterZu(wc) {
  for (const f of fensterListe.values()) {
    if (!f.win || f.win.isDestroyed()) continue;
    if (f.win.webContents === wc || (f.schwebe && f.schwebe.view.webContents === wc)) return f;
  }
  return null;
}
function ersteF() { return fensterListe.values().next().value || null; }
function alleFenster(fn) {
  const vorher = aktuellesF;
  for (const f of [...fensterListe.values()]) { if (f.win && !f.win.isDestroyed()) { nimm(f); fn(f); } }
  if (vorher && fensterListe.has(vorher.id)) nimm(vorher);
}

farben.privat = ERSTE_BUEHNE.farbe;

// Webseiten sollen Glimm wie ein normales Chrome sehen, sonst verweigern
// manche Dienste die Anmeldung.
app.userAgentFallback = app.userAgentFallback
  .replace(/\sElectron\/\S+/i, '')
  .replace(/\sglimm\/\S+/i, '');

/* ---------- Hilfen ---------- */

function sitzungsDatei() {
  return path.join(app.getPath('userData'), 'sitzung.json');
}

function verlaufDatei() {
  return path.join(app.getPath('userData'), 'verlauf.json');
}

function suchAdresse(text) {
  const m = SUCHMASCHINEN[einst.suche] || SUCHMASCHINEN.google;
  return m.url + encodeURIComponent(String(text || '').trim());
}

// Eingabe für einen Favoriten prüfen und aufräumen. Gibt null zurück, wenn unbrauchbar.
function favorit(name, url) {
  let u = String(url || '').trim();
  if (!u) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = 'https://' + u;
  if (!/^https?:\/\//i.test(u) || !hostVon(u)) return null;
  const n = String(name || '').trim().slice(0, 40) || hostVon(u).replace(/^www\./, '');
  return { name: n, url: u };
}

function seiteVon(url) {
  const m = /^glimm:\/\/([a-z]*)/i.exec(String(url || ''));
  if (!m) return null;
  const name = m[1].toLowerCase();
  return SEITEN[name] ? name : 'start';
}

function hostVon(url) {
  try { return new URL(url).hostname; } catch (e) { return ''; }
}

// Aus der Eingabe in der Adresszeile eine Adresse machen.
// Favicons lädt Glimm mit den Cookies des Tabs (manche Seiten wie claude.ai liefern
// sie sonst nicht aus) und gibt sie als Daten-URL an die Oberfläche weiter.
const symbolCache = new Map();
// Echte Logos je Seite (logos.js), an alle Fenster als eigene Nachricht, nicht mit jedem Zustand
const logos = erstelleLogos({
  datei: () => path.join(app.getPath('userData'), 'logos.json'),
  sitzung: () => sitzungFuer('privat'),
  gemeldet: () => { clearTimeout(logoTimer); logoTimer = setTimeout(sendeLogos, 150); }
});
let logoTimer = null;
function sendeLogos() {
  const alle = logos.alle();
  alleFenster((f) => f.win.webContents.send('logos', alle));
}
async function holeSymbol(ses, kandidaten, seite) {
  for (const url of kandidaten) {
    if (url.startsWith('data:')) return url.length < 300000 ? url : '';
    if (symbolCache.has(url)) return symbolCache.get(url);
    try {
      const antwort = await ses.fetch(url, { cache: 'force-cache' });
      if (!antwort.ok) continue;
      const art = (antwort.headers.get('content-type') || '').split(';')[0].trim() || 'image/x-icon';
      if (!/^image\//i.test(art)) continue;
      const puffer = Buffer.from(await antwort.arrayBuffer());
      if (!puffer.length || puffer.length > 200000) continue;
      const daten = 'data:' + art + ';base64,' + puffer.toString('base64');
      if (symbolCache.size > 300) symbolCache.clear();
      symbolCache.set(url, daten);
      return daten;
    } catch (e) { /* nächster Kandidat */ }
  }
  // Notlösung: Favicon-Dienst von Google
  try {
    const h = new URL(seite).hostname;
    if (h) return 'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(h);
  } catch (e) { /* egal */ }
  return '';
}

function zuAdresse(text) {
  const t = String(text || '').trim();
  if (!t) return START;
  if (/^glimm:\/\//i.test(t)) return 'glimm://' + seiteVon(t);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) return t;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/.*)?$/i.test(t)) return 'http://' + t;
  if (!/\s/.test(t) && /^[^\s/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t)) return 'https://' + t;
  return suchAdresse(t);
}

function erlaubteAdresse(url) {
  if (/^chrome-extension:/i.test(url)) return erw.erlaubt(url);   // nur geladene Erweiterungen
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
// Sitzung (Cookies, Cache ...) für einen Bereich. Private Fenster bekommen eine eigene
// Sitzung "inkognito-<Fenster>", die nur im Arbeitsspeicher liegt und beim Schließen weg ist.
function sitzungFuer(bereichId) {
  const ses = session.fromPartition(String(bereichId).startsWith('inkognito-') ? bereichId : 'persist:' + bereichId);
  if (eingerichtet.has(bereichId)) return ses;
  eingerichtet.add(bereichId);

  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, weiter) => {
    if (!blockerAn || details.resourceType === 'mainFrame') return weiter({});
    if (!istGeblockt(hostVon(details.url))) return weiter({});
    const tab = tabVonInhalt(details.webContentsId);
    if (tab) { tab.geblockt += 1; meldeZustand(); }
    weiter({ cancel: true });
  });

  ses.webRequest.onBeforeSendHeaders({ urls: ['https://accounts.google.com/*', 'https://accounts.google.de/*'] }, (details, weiter) => {
    weiter({ requestHeaders: googleAnmeldung.kopfZeilen(details.requestHeaders, app.userAgentFallback) });
  });

  // Passkey ohne Namen (z. B. „Mit Passkey anmelden“): Electron fragt uns, welches Konto.
  // Ohne Antwort bricht die Anmeldung sofort ab. Ein Konto -> direkt nehmen, mehrere ->
  // der Reihe nach über der Seite fragen.
  ses.on('select-webauthn-account', (_e, details, waehle) => {
    const konten = (details && details.accounts) || [];
    if (konten.length <= 1) return waehle(konten[0] ? konten[0].credentialId : undefined);
    let wc = null;
    try { wc = details.frame ? webContents.fromFrame(details.frame) : null; } catch (x) { wc = null; }
    const tab = wc ? tabVonInhalt(wc.id) : null;
    if (!tab || !imFensterVon(tab)) return waehle(konten[0].credentialId);
    let erledigt = false;
    const fertig = (id) => { if (!erledigt) { erledigt = true; waehle(id); } };
    const frag = (i) => {
      if (i >= konten.length) return fertig();
      const k = konten[i];
      if (tab.frage) beantworte(tab, false);
      tab.frage = {
        art: 'schluessel',
        text: 'Mit dem Passkey von ' + (k.name || k.displayName || 'Konto ' + (i + 1)) + ' bei ' + (details.relyingPartyId || 'dieser Seite') + ' anmelden?' + (i < konten.length - 1 ? ' (' + (konten.length - i - 1) + ' weitere)' : ''),
        ja: 'Anmelden',
        nein: i < konten.length - 1 ? 'Anderes Konto' : 'Abbrechen',
        antwort: (ja) => { if (ja) fertig(k.credentialId); else setTimeout(() => frag(i + 1), 0); }
      };
      ordneAn();
      meldeZustand();
    };
    frag(0);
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
    if (!namen[erlaubnis] || !tab || !imFensterVon(tab)) return antwort(false);
    if (tab.frage) tab.frage.antwort(false);
    const host = hostVon((details && details.requestingUrl) || wc.getURL()) || 'Diese Seite';
    const art = { media: 'kamera', geolocation: 'standort', notifications: 'glocke', 'clipboard-read': 'kopie' }[erlaubnis] || 'frage';
    tab.frage = { art: art, text: host + ' möchte ' + namen[erlaubnis] + '.', antwort: antwort };
    ordneAn();
    meldeZustand();
  });

  ses.on('will-download', (_e, item, quellWc) => {
    const name = item.getFilename() || 'download';
    const pfad = freierPfad(name);
    item.setSavePath(pfad);
    const dl = { id: naechsteDl++, name: path.basename(pfad), pfad: pfad, url: item.getURL(), empfangen: 0, gesamt: item.getTotalBytes(), zustand: 'laeuft', zeit: Date.now() };
    dl.popup = true;
    downloads.unshift(dl);
    if (downloads.length > 60) downloads.splice(60).forEach((alt) => dlItems.delete(alt.id));
    // Feld im Fenster zeigen, aus dem der Download kam
    const quelle = tabVonInhalt(quellWc ? quellWc.id : -1);
    const f = (quelle && fensterVon(quelle)) || aktuellesF;
    if (f) { f.dlPop = true; clearTimeout(f.dlTimer); }
    dlItems.set(dl.id, item);
    item.on('updated', (_ev, stand) => {
      dl.empfangen = item.getReceivedBytes();
      dl.gesamt = item.getTotalBytes();
      dl.zustand = stand === 'interrupted' ? 'haengt' : (item.isPaused() ? 'pause' : 'laeuft');
      meldeZustand();
    });
    item.once('done', (_ev, stand) => {
      dl.empfangen = item.getReceivedBytes();
      dl.zustand = stand === 'completed' ? 'fertig' : (stand === 'cancelled' ? 'abgebrochen' : 'fehler');
      dlItems.delete(dl.id);
      // Nach dem Fertigwerden noch 8 Sekunden stehen lassen, dann ausblenden
      setTimeout(() => {
        dl.popup = false;
        if (!downloads.some((x) => x.popup)) fensterListe.forEach((f) => { f.dlPop = false; });
        meldeZustand();
      }, 8000);
      meldeZustand();
    });
    meldeZustand();
  });

  return ses;
}

// Dateiname im Download-Ordner, der noch nicht belegt ist: bild.png, bild (1).png ...
function freierPfad(name) {
  const ordner = app.getPath('downloads');
  const sauber = String(name).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 180) || 'download';
  const endung = path.extname(sauber);
  const stamm = sauber.slice(0, sauber.length - endung.length);
  let ziel = path.join(ordner, sauber);
  let n = 1;
  while (fs.existsSync(ziel) || downloads.some((d) => d.pfad === ziel && d.zustand === 'laeuft')) {
    ziel = path.join(ordner, stamm + ' (' + n + ')' + endung);
    n += 1;
  }
  return ziel;
}

/* ---------- Lesezeichen und Ordner ---------- */

// Liste aus Datei oder Sync prüfen und aufräumen
function pruefeOrdner(liste) {
  const ids = new Set();
  return (Array.isArray(liste) ? liste : [])
    .filter((o) => o && typeof o.id === 'string' && /^[a-z0-9]{4,32}$/i.test(o.id) && !ids.has(o.id) && ids.add(o.id))
    .map((o) => ({ id: o.id, name: String(o.name || 'Ordner').trim().slice(0, 60) || 'Ordner' }))
    .slice(0, 100);
}
function pruefeLesezeichen(liste) {
  const urls = new Set();
  const ordner = new Set(einst.ordner.map((o) => o.id));
  return (Array.isArray(liste) ? liste : [])
    .filter((l) => l && typeof l.url === 'string' && /^https?:/i.test(l.url) && l.url.length < 4000 && !urls.has(l.url) && urls.add(l.url))
    .map((l) => ({ name: String(l.name || hostVon(l.url)).slice(0, 120), url: l.url, zeit: Number(l.zeit) || 0, ordner: ordner.has(l.ordner) ? l.ordner : '' }))
    .slice(0, 5000);
}
function lzGeaendert() { meldeZustand(); merke(); }

/* ---------- Verlauf ---------- */

function merkeVerlauf(tab, url) {
  if (!/^https?:/i.test(url) || tab.privat) return;
  const jetzt = Date.now();
  const letzter = verlaufListe[0];
  if (letzter && letzter.url === url && jetzt - letzter.zeit < 60000) { letzter.zeit = jetzt; return; }
  verlaufListe.unshift({ url: url, titel: hostVon(url), zeit: jetzt });
  if (verlaufListe.length > 2000) verlaufListe.length = 2000;
  speichereVerlauf();
  meldeZustand();
}

function verlaufTitel(url, titel) {
  for (let i = 0; i < Math.min(5, verlaufListe.length); i++) {
    if (verlaufListe[i].url === url) { verlaufListe[i].titel = titel; speichereVerlauf(); return; }
  }
}

function speichereVerlauf() {
  clearTimeout(verlaufTimer);
  verlaufTimer = setTimeout(() => {
    try { schutz.schreibe(verlaufDatei(), JSON.stringify(verlaufListe)); } catch (e) { /* nächstes Mal */ }
    kontoAnstossen();
  }, 1500);
}

function ladeVerlauf() {
  try {
    const d = schutz.liesJson(verlaufDatei());
    if (Array.isArray(d)) verlaufListe = d.filter((v) => v && typeof v.url === 'string' && typeof v.zeit === 'number').slice(0, 2000);
  } catch (e) { verlaufListe = []; }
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
  const ziel = adresse || START;
  const seite = seiteVon(ziel);
  const privat = !!(aktuellesF && aktuellesF.privat);
  const view = baueSeitenView(privat ? 'inkognito-' + aktuellesF.id : sitzungsName(o.bereich));

  const tab = {
    id: naechsteId++,
    view: view,
    bereich: o.bereich,
    titel: o.titel || (seite ? SEITEN[seite] : hostVon(ziel) || ziel),
    url: seite ? 'glimm://' + seite : ziel,
    symbol: '',
    laedt: false,
    ton: false,
    geblockt: 0,
    fenster: aktuellesF ? aktuellesF.id : 0,
    privat: privat,
    intern: seite || false,      // eigene Seite (start, einstellungen ...), von der Oberfläche gezeichnet
    frage: null,                 // offene Erlaubnis-Frage dieser Seite
    suche: null,                 // Suche auf der Seite (Strg+F)
    schlafend: false,            // noch nicht geladen (nach Neustart) oder schlafen gelegt (dann liegt der Verlauf in .geschlafen)
    zuletzt: Date.now(),         // zuletzt sichtbar – danach richtet sich das Schlafenlegen
    sichtbarSeit: Date.now(),    // seit wann im Bild (für Tipps)
    medien: { video: false, spielt: false, pip: false },
    lesbar: false,               // lohnt die Leseansicht?
    lesen: false,                // Leseansicht gerade offen
    getippt: false,              // jemand hat in ein Formular geschrieben (dann nicht schlafen legen)
    fehler: null
  };
  tabs.set(tab.id, tab);
  reihenfolge.push(tab.id);
  verdrahte(tab);
  if (!privat && sitzungsName(o.bereich) === 'privat') erw.tabDazu(view.webContents, fenster);

  if (!seite) {
    if (o.schlafend) tab.schlafend = true;
    else lade(tab, ziel);
  }
  if (o.aktivieren) waehle(tab.id);
  else meldeZustand();
  merke();
  return tab;
}

// Leere Ansicht für eine Webseite (lädt noch nichts; der Renderer-Prozess startet erst beim ersten Laden)
function baueSeitenView(sitzung) {
  const view = new WebContentsView({
    webPreferences: {
      session: sitzungFuer(sitzung),
      preload: path.join(__dirname, 'seite-preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  view.setBackgroundColor('#FFFFFF');
  if (typeof view.setBorderRadius === 'function') view.setBorderRadius(ECKE);
  view.setVisible(false);
  fenster.contentView.addChildView(view);
  schwebeNachOben(aktuellesF);
  return view;
}

function lade(tab, adresse) {
  const seite = seiteVon(adresse);
  if (seite) {
    // In der geteilten Ansicht gibt es nur „Was kommt daneben?“ (die Startseite); alles andere bekommt den ganzen Platz
    const p = partnerVon(tab);
    if (p && (seite !== 'start' || p.intern)) entkoppeln(tab);
    beantworte(tab, false);
    tab.intern = seite;
    tab.url = 'glimm://' + seite;
    tab.titel = SEITEN[seite];
    tab.symbol = '';
    tab.fehler = null;
    tab.schlafend = false;
    tab.laedt = false;
    ordneAn();
    meldeZustand();
    merke();
    return;
  }
  if (!erlaubteAdresse(adresse)) return;
  // Aufwachen: Verlauf (Zurück/Vor) samt Scrollstelle so zurückholen, wie er beim Einschlafen war
  const g = tab.geschlafen;
  tab.geschlafen = null;
  if (tab.erwFehlt) { tab.erwFehlt = false; erw.tabDazu(tab.view.webContents, fenster); }
  tab.intern = false;
  tab.schlafend = false;
  tab.fehler = null;
  if (g && gleicheUrl(adresse, tab.url) && g.eintraege.length) {
    tab.wecken = true;
    tab.view.webContents.navigationHistory.restore({ entries: g.eintraege, index: g.index })
      .catch(() => { tab.wecken = false; tab.view.webContents.loadURL(adresse).catch(() => {}); });
    return;
  }
  tab.url = adresse;
  tab.titel = hostVon(adresse) || adresse;
  tab.symbol = '';
  tab.geblockt = 0;
  tab.view.webContents.loadURL(adresse).catch(() => { /* Fehler kommt über did-fail-load */ });
}

function verdrahte(tab) {
  const wc = tab.view.webContents;
  // Wie wc.on, aber vorher ins Fenster dieses Tabs wechseln
  // Ereignisse einer alten, schon ersetzten Ansicht (Tab wurde schlafen gelegt) zählen nicht mehr
  const an = (name, fn) => wc.on(name, (...a) => { if (tab.view.webContents !== wc || !imFensterVon(tab)) return undefined; return fn(...a); });

  an('page-title-updated', (_e, titel) => { tab.titel = titel; verlaufTitel(tab.url, titel); meldeZustand(); merke(); });
  an('page-favicon-updated', (_e, symbole) => {
    const kandidaten = (symbole || []).filter((s) => /^(https?|data):/i.test(s));
    holeSymbol(wc.session, kandidaten, tab.url).then((daten) => {
      if (!tabs.has(tab.id)) return;
      imFensterVon(tab);
      tab.symbol = daten;
      // Echtes Logo der Seite für Leiste, Startseite, Lesezeichen und Verlauf merken (nie aus privaten Fenstern)
      if (!String(tab.bereich).startsWith('inkognito-')) logos.lerne(tab.url, daten);
      meldeZustand();
    });
  });
  an('did-start-loading', () => { tab.laedt = true; meldeZustand(); });
  an('did-stop-loading', () => {
    tab.laedt = false;
    meldeZustand();
    pruefeLesbar(tab);
    // Vorschaubild für die Tab-Übersicht erst holen, wenn der Tab eine Weile ruhig aktiv ist
    if (tab.id === aktiv) setTimeout(() => { if (tab.id === aktiv && !tab.laedt) vorschau(tab); }, 2500);
  });
  an('did-start-navigation', (details) => {
    if (details && details.isMainFrame && !details.isSameDocument) {
      tab.geblockt = 0; tab.fehler = null; beantworte(tab, false);
      tab.lesbar = false; tab.lesen = false; tab.getippt = false; tab.medien = { video: false, spielt: false, pip: false };
    }
  });
  const neueAdresse = (_e, url) => {
    if (tab.intern || tab.schlafend) return;
    tab.url = url;
    meldeZustand();
    merke();
  };
  an('did-navigate', (e, url) => {
    neueAdresse(e, url);
    tab.sichtbarSeit = Date.now();
    // Beim Aufwachen lädt die Seite nur neu, das ist kein neuer Besuch
    if (tab.wecken) tab.wecken = false;
    else if (!tab.intern) merkeVerlauf(tab, url);
  });
  an('did-navigate-in-page', (e, url, hauptrahmen) => { if (hauptrahmen) neueAdresse(e, url); });
  an('did-fail-load', (_e, code, text, url, hauptrahmen) => {
    if (!hauptrahmen || code === -3) return;   // -3 = abgebrochen, kein echter Fehler
    tab.fehler = { text: text || 'Unbekannter Fehler', code: code, url: url };
    tab.laedt = false;
    ordneAn();
    meldeZustand();
  });
  // Seite abgestürzt (zu wenig Speicher, Fehler in Chromium …): nur dieser Tab ist betroffen.
  // Statt einer weißen Fläche zeigt Glimm die Fehlerseite mit „Neu anzünden“.
  an('render-process-gone', (_e, d) => {
    const grund = (d && d.reason) || 'unbekannt';
    // Nur der aktuelle Seitenprozess zählt (beim Schlafenlegen wird der alte absichtlich geschlossen)
    if (grund === 'clean-exit' || !tabs.has(tab.id) || tab.view.webContents !== wc || tab.schlafend) return;
    schutz.bericht('Tab abgestürzt', grund + ' (Code ' + (d && d.exitCode) + ') auf ' + hostVon(tab.url));
    tab.fehler = { text: grund, code: 'absturz', url: tab.url };
    tab.laedt = false;
    tab.ton = false;
    if (tab.suche) tab.suche = null;
    ordneAn();
    meldeZustand();
  });
  an('unresponsive', () => { if (tab.view.webContents === wc) schutz.bericht('Tab hängt', hostVon(tab.url)); });
  an('found-in-page', (_e, r) => {
    if (!tab.suche || !r) return;
    tab.suche.treffer = r.matches || 0;
    tab.suche.aktiv = r.activeMatchOrdinal || 0;
    meldeZustand();
  });
  // Kennung auch für JavaScript auf der Seite umstellen (navigator.userAgent); bei
  // Ablehnung durch Google probiert das Modul selbst die andere Art.
  googleAnmeldung.beobachte(wc, () => app.userAgentFallback);
  an('did-start-navigation', (details) => {
    if (tab.suche && details && details.isMainFrame && !details.isSameDocument) { tab.suche.treffer = 0; tab.suche.aktiv = 0; }
  });
  an('audio-state-changed', (e) => { tab.ton = !!(e && e.audible); tab.zuletzt = Math.max(tab.zuletzt, Date.now()); meldeZustand(); });

  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (!imFensterVon(tab)) return { action: 'deny' };
    // Echte Popups (z. B. „Mit Google anmelden“) brauchen ein eigenes Fenster,
    // weil sie über window.opener mit der Seite reden. Alles andere wird ein Tab.
    if (disposition === 'new-window' && erlaubteAdresse(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          parent: fenster, width: 520, height: 680, autoHideMenuBar: true,
          backgroundColor: '#FFFFFF', title: 'Glimm',
          icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
        },
      };
    }
    if (erlaubteAdresse(url)) neuerTab(url, { bereich: tab.bereich });
    return { action: 'deny' };
  });
  an('did-create-window', (popup) => {
    const pw = popup.webContents;
    googleAnmeldung.beobachte(pw, () => app.userAgentFallback);
    pw.setWindowOpenHandler(({ url }) => {
      if (imFensterVon(tab) && erlaubteAdresse(url)) neuerTab(url, { bereich: tab.bereich });
      return { action: 'deny' };
    });
  });

  an('before-input-event', (ereignis, eingabe) => {
    if (kuerzel(eingabe)) ereignis.preventDefault();
  });

  an('enter-html-full-screen', () => { vollbildTab = tab.id; fenster.setFullScreen(true); ordneAn(); });
  an('leave-html-full-screen', () => { vollbildTab = null; fenster.setFullScreen(false); ordneAn(); });

  an('context-menu', (_e, p) => zeigeMenue(tab, p));
  // Geteilte Ansicht: Klick in die andere Seite gibt ihr den Fokus (Adresszeile zeigt dann sie)
  an('focus', () => {
    const p = partnerVon(tab);
    if (!p || aktiv !== p.id || tabs.get(aktiv) !== p) return;
    aktiv = tab.id;
    zuletztAktiv[bereich] = tab.id;
    meldeZustand(); merke();
  });
}

function beantworte(tab, ja, d) {
  if (!tab || !tab.frage) return;
  const frage = tab.frage;
  tab.frage = null;
  try { frage.antwort(!!ja, d || {}); } catch (e) { /* Seite ist schon weg */ }
  // Wartet noch eine Passwort-Frage? Dann jetzt die zeigen
  if (tab.pwWartet) { const p = tab.pwWartet; tab.pwWartet = null; fragePasswort(tab, p); }
  ordneAn();
  meldeZustand();
}

// Menü im aktuellen Fenster öffnen. punkte: [{ text, sym, aus, gefahr, tu }] oder '-'
function oeffneMenue(x, y, punkte) {
  if (MAC) punkte = punkte.map((p) => (p && p !== '-' && p.kuerzel ? Object.assign({}, p, { kuerzel: tastenText(p.kuerzel) }) : p));
  const aktionen = new Map();
  let n = 0;
  const liste = [];
  punkte.forEach((p) => {
    if (p === '-') { if (liste.length && liste[liste.length - 1] !== '-') liste.push('-'); return; }
    if (!p) return;
    const id = ++n;
    aktionen.set(id, p.tu);
    liste.push({ id: id, text: p.text, sym: p.sym || '', aus: !!p.aus, gefahr: !!p.gefahr, kuerzel: p.kuerzel || '' });
  });
  while (liste.length && liste[liste.length - 1] === '-') liste.pop();
  aktuellesF.menue = { x: Math.round(x), y: Math.round(y), punkte: liste, aktionen: aktionen };
  meldeZustand();
  const s = schwebeVon(aktuellesF);
  setTimeout(() => { try { s.view.webContents.focus(); } catch (e) { /* egal */ } }, 40);
}

function kiImMenue(tab) { return !!(einst.ki.menue && aktuellesF && aktuellesF.ki && !aktuellesF.privat && !tab.privat); }
function zeigeMenue(tab, p) {
  const wc = tab.view.webContents;
  const v = verlauf(wc);
  const r = seitenRahmen(tab);
  const punkte = [];
  const kurz = (t) => { const s = String(t || '').trim().replace(/\s+/g, ' '); return s.length > 28 ? s.slice(0, 27) + '…' : s; };
  const funkeOk = !tab.privat && !tab.intern && einst.funkenAn;
  const f0 = aktuellesF;
  const funke = (d) => () => { nimm(f0); funkeSammeln(tab, d); };
  if (p.linkURL && /^https?:/i.test(p.linkURL)) {
    punkte.push({ text: 'Link in neuem Tab öffnen', sym: 'tabneu', tu: () => neuerTab(p.linkURL, { bereich: tab.bereich, aktivieren: false }) });
    if (darfTeilen(tab)) punkte.push({ text: partnerVon(tab) ? 'Link in der anderen Seite öffnen' : 'Link daneben öffnen', sym: 'teilen', tu: () => { nimm(f0); teileMit(tab, p.linkURL, true); } });
    punkte.push({ text: 'Link in neuem Fenster öffnen', sym: 'fenster2', tu: () => (aktuellesF.privat ? privatesFenster(p.linkURL) : neuesFenster(p.linkURL)) });
    if (!aktuellesF.privat) punkte.push({ text: 'Link im privaten Fenster öffnen', sym: 'maske', tu: () => privatesFenster(p.linkURL) });
    punkte.push({ text: 'Link-Adresse kopieren', sym: 'kopie', tu: () => clipboard.writeText(p.linkURL) });
    if (funkeOk && !(p.mediaType === 'image' && p.srcURL)) punkte.push({ text: 'Link als Funken sammeln', sym: 'funke', kuerzel: process.platform === 'darwin' ? '⌥-Klick' : 'Alt+Klick', tu: funke({ art: 'link', ziel: p.linkURL, text: p.linkText }) });
    punkte.push('-');
  }
  if (p.mediaType === 'image' && p.srcURL) {
    punkte.push({ text: 'Bild in neuem Tab öffnen', sym: 'bild', tu: () => neuerTab(p.srcURL, { bereich: tab.bereich }) });
    punkte.push({ text: 'Bild speichern', sym: 'runter', tu: () => wc.downloadURL(p.srcURL) });
    punkte.push({ text: 'Bild kopieren', sym: 'kopie', tu: () => wc.copyImageAt(p.x, p.y) });
    punkte.push({ text: 'Bildadresse kopieren', sym: 'kette', tu: () => clipboard.writeText(p.srcURL) });
    if (funkeOk) punkte.push({ text: 'Bild als Funken sammeln', sym: 'funke', kuerzel: process.platform === 'darwin' ? '⌥-Klick' : 'Alt+Klick', tu: funke({ art: 'bild', ziel: p.srcURL, text: p.titleText || '' }) });
    punkte.push('-');
  }
  if (p.mediaType === 'video') {
    punkte.push({ text: tab.medien.pip ? 'Bild-in-Bild beenden' : 'Bild-in-Bild', sym: 'pip', kuerzel: MAC ? '⌥⌘P' : 'Strg+Umschalt+P', tu: () => pip(tab, 'schalten') });
    punkte.push('-');
  }
  if (p.isEditable) {
    const e = p.editFlags || {};
    punkte.push({ text: 'Rückgängig', sym: 'zurueck', aus: !e.canUndo, kuerzel: 'Strg+Z', tu: () => wc.undo() });
    punkte.push('-');
    punkte.push({ text: 'Ausschneiden', sym: 'schere', aus: !e.canCut, kuerzel: 'Strg+X', tu: () => wc.cut() });
    punkte.push({ text: 'Kopieren', sym: 'kopie', aus: !e.canCopy, kuerzel: 'Strg+C', tu: () => wc.copy() });
    punkte.push({ text: 'Einfügen', sym: 'einfuegen', aus: !e.canPaste, kuerzel: 'Strg+V', tu: () => wc.paste() });
    punkte.push({ text: 'Alles markieren', sym: 'markieren', kuerzel: 'Strg+A', tu: () => wc.selectAll() });
    punkte.push('-');
  } else if (p.selectionText && p.selectionText.trim()) {
    punkte.push({ text: 'Kopieren', sym: 'kopie', kuerzel: 'Strg+C', tu: () => wc.copy() });
    punkte.push({ text: 'Nach „' + kurz(p.selectionText) + '“ suchen', sym: 'lupe', tu: () => neuerTab(suchAdresse(p.selectionText), { bereich: tab.bereich }) });
    if (funkeOk) punkte.push({ text: 'Als Funken sammeln', sym: 'funke', tu: funke({ art: 'text', text: p.selectionText }) });
    punkte.push('-');
    if (kiImMenue(tab)) {
      const name = ki.kiVon(aktuellesF.ki.wahl).name;
      const f = aktuellesF;
      const auswahl = p.selectionText;
      const tu = (was) => () => { nimm(f); kiAuftrag(was, auswahl, tab); };
      punkte.push({ text: 'Frag ' + name + ' dazu', sym: 'ki', kuerzel: '', tu: tu('fragen') });
      punkte.push({ text: 'Mit ' + name + ' erklären', sym: 'ki', tu: tu('erklaeren') });
      punkte.push({ text: 'Mit ' + name + ' übersetzen', sym: 'ki', tu: tu('uebersetzen') });
      punkte.push('-');
    }
  }
  if (!p.linkURL && !(p.mediaType === 'image') && !p.isEditable && !(p.selectionText && p.selectionText.trim())) {
    punkte.push({ text: 'Zurück', sym: 'zurueck', aus: !v.zurueck, kuerzel: 'Alt+←', tu: () => wc.navigationHistory.goBack() });
    punkte.push({ text: 'Vorwärts', sym: 'vor', aus: !v.vor, kuerzel: 'Alt+→', tu: () => wc.navigationHistory.goForward() });
    punkte.push({ text: 'Neu laden', sym: 'neu', kuerzel: 'F5', tu: () => wc.reload() });
    punkte.push('-');
    punkte.push({ text: 'Auf der Seite suchen', sym: 'lupe', kuerzel: 'Strg+F', tu: () => oeffneSuche() });
    punkte.push({ text: 'Drucken …', sym: 'drucker', kuerzel: 'Strg+P', tu: () => wc.print() });
    if (tab.lesbar || tab.lesen) punkte.push({ text: tab.lesen ? 'Leseansicht schließen' : 'Leseansicht', sym: 'buch', kuerzel: MAC ? '⇧⌘R' : 'F9', tu: () => leseansichtSchalten(tab) });
    if (tab.medien.video) punkte.push({ text: tab.medien.pip ? 'Bild-in-Bild beenden' : 'Video als Bild-in-Bild', sym: 'pip', kuerzel: MAC ? '⌥⌘P' : 'Strg+Umschalt+P', tu: () => pip(tab, 'schalten') });
    punkte.push('-');
    if (kiImMenue(tab)) {
      const name = ki.kiVon(aktuellesF.ki.wahl).name;
      const f = aktuellesF;
      punkte.push({ text: 'Seite mit ' + name + ' zusammenfassen', sym: 'ki', tu: () => { nimm(f); kiAuftrag('zusammenfassen', '', tab); } });
      punkte.push({ text: 'Frag ' + name + ' zu dieser Seite', sym: 'ki', tu: () => { nimm(f); kiAuftrag('seite', '', tab); } });
      punkte.push('-');
    }
  }
  const vonErweiterungen = tab.privat ? [] : erw.menuePunkte(wc, p);
  if (vonErweiterungen.length) { vonErweiterungen.forEach((x) => punkte.push(Object.assign({ sym: 'puzzle' }, x))); punkte.push('-'); }
  punkte.push({ text: 'Untersuchen', sym: 'code', kuerzel: 'F12', tu: () => wc.inspectElement(p.x, p.y) });
  oeffneMenue(r.x + p.x, r.y + p.y, punkte);
}

/* ---------- Passwörter ----------
   Gespeichert in passwoerter.json im Glimm-Ordner, jedes Passwort mit safeStorage
   verschlüsselt (unter Windows an dein Windows-Konto gebunden). Ohne Verschlüsselung
   bietet Glimm das Speichern gar nicht erst an. Private Fenster speichern und füllen nie. */
let pwListe = null;
function pwDatei() { return path.join(app.getPath('userData'), 'passwoerter.json'); }
function pwLaden() {
  if (pwListe) return pwListe;
  pwListe = schutz.liesJson(pwDatei());
  if (Array.isArray(pwListe)) schutz.sichere(pwDatei());
  else pwListe = [];
  return pwListe;
}
function pwSichern() { try { schutz.schreibe(pwDatei(), JSON.stringify(pwListe)); schutz.sichere(pwDatei()); } catch (e) { /* egal */ } kontoAnstossen(); }
// Mac: der Schlüssel liegt im Schlüsselbund. isEncryptionAvailable() würde ihn schon beim Start
// anfassen (und macOS nach jedem Update fragen lassen), deshalb dort erst beim echten Ver-/Entschlüsseln.
function pwMoeglich() { if (MAC) return true; try { return safeStorage.isEncryptionAvailable(); } catch (e) { return false; } }
function pwKlar(eintrag) { try { return safeStorage.decryptString(Buffer.from(eintrag.geheim, 'base64')); } catch (e) { return null; } }
function herkunft(url) { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.origin : ''; } catch (e) { return ''; } }

function fragePasswort(tab, p) {
  if (tab.frage) { if (tab.frage.art !== 'schluessel') tab.pwWartet = p; return; }
  const h = hostVon(p.origin) || p.origin;
  tab.frage = {
    art: 'schluessel',
    text: p.update ? 'Neues Passwort für ' + (p.user || h) + ' auf ' + h + ' übernehmen?' : 'Passwort für ' + (p.user || h) + ' auf ' + h + ' speichern?',
    ja: p.update ? 'Übernehmen' : 'Speichern',
    nein: 'Nicht jetzt',
    antwort: (ja) => {
      if (!ja || !pwMoeglich()) return;
      const liste = pwLaden();
      let geheim;
      try { geheim = safeStorage.encryptString(p.pass).toString('base64'); } catch (e) { return; }
      const alt = liste.find((x) => x.origin === p.origin && x.user === p.user);
      if (alt) { alt.geheim = geheim; alt.zeit = Date.now(); } else liste.push({ origin: p.origin, user: p.user, geheim: geheim, zeit: Date.now() });
      pwSichern();
      meldeZustand();
    }
  };
  ordneAn();
  meldeZustand();
}

// seite-preload.js fragt auf Google-Anmeldeseiten, ob es Chrome-Merkmale verstecken soll
ipcMain.on('google-art', (ereignis) => {
  let url = '';
  try { url = ereignis.senderFrame ? ereignis.senderFrame.url : ereignis.sender.getURL(); } catch (e) { url = ''; }
  ereignis.returnValue = istGoogleAnmeldung(url) ? googleAnmeldung.aktuelleArt() : '';
});

ipcMain.on('pw-gesehen', (ereignis, d) => {
  const tab = tabVonInhalt(ereignis.sender.id);
  if (!tab || tab.privat || !einst.passwoerter || !pwMoeglich() || !d || !ereignis.senderFrame || ereignis.senderFrame.parent) return;
  const origin = herkunft(ereignis.senderFrame.url);
  const user = String(d.user || '').slice(0, 200);
  const pass = String(d.pass || '');
  if (!origin || !pass || pass.length > 500) return;
  const alt = pwLaden().find((x) => x.origin === origin && x.user === user);
  if (alt && pwKlar(alt) === pass) return;
  if (!imFensterVon(tab)) return;
  fragePasswort(tab, { origin: origin, user: user, pass: pass, update: !!alt });
});
ipcMain.handle('pw-hole', (ereignis) => {
  const tab = tabVonInhalt(ereignis.sender.id);
  if (!tab || tab.privat || !einst.passwoerter || !ereignis.senderFrame || ereignis.senderFrame.parent) return null;
  // Nur für die Adresse, auf der die Seite wirklich ist (nicht, was sie behauptet)
  const origin = herkunft(ereignis.senderFrame.url);
  const e = origin && pwLaden().find((x) => x.origin === origin);
  if (!e) return null;
  const pass = pwKlar(e);
  return pass === null ? null : { user: e.user, pass: pass };
});

/* ---------- Passkeys ----------
   Glimm reicht Passkey-Abfragen an das System weiter (Windows Hello, Sicherheitsschlüssel).
   Scheitert eine, schreiben wir den Fehler in userData/passkey.log (zum Nachsehen) und zeigen
   eine kurze Hilfe über der Seite. */
const PASSKEY_FEHLER = ['NotAllowedError', 'NotSupportedError', 'UnknownError', 'SecurityError', 'NotReadableError'];
function passkeyLog(zeile) {
  try {
    const datei = path.join(app.getPath('userData'), 'passkey.log');
    let alt = '';
    try { alt = fs.readFileSync(datei, 'utf8'); } catch (e) { /* neu */ }
    const zeilen = (alt + zeile + '\n').split('\n').filter(Boolean).slice(-50);
    fs.writeFileSync(datei, zeilen.join('\n') + '\n');
  } catch (e) { /* Log ist nur eine Hilfe */ }
}
function passkeyHilfeText(host, art) {
  if (MAC) return 'Der Passkey für ' + host + ' hat nicht geklappt. Glimm kommt auf dem Mac noch nicht an die iCloud-Passkeys. Nimm einen Sicherheitsschlüssel oder „Andere Optionen“ auf der Seite.';
  if (art === 'create') return 'Windows Hello konnte für ' + host + ' keinen Passkey anlegen. Ist Windows Hello (PIN oder Gesicht) eingerichtet? Sonst geht auch ein Sicherheitsschlüssel.';
  return 'Der Passkey für ' + host + ' hat nicht geklappt. Liegt er in Chrome (Google-Passwortmanager) oder auf dem Handy ohne Bluetooth am PC, kommt Windows Hello nicht ran. Tipp: anders anmelden („More options“) und danach in Glimm einen neuen Passkey anlegen.';
}
ipcMain.on('passkey-ergebnis', (ereignis, d) => {
  const tab = tabVonInhalt(ereignis.sender.id);
  if (!tab || !d || !ereignis.senderFrame || ereignis.senderFrame.parent) return;
  const host = hostVon(ereignis.senderFrame.url) || 'diese Seite';
  const art = d.art === 'create' ? 'create' : 'get';
  passkeyLog(new Date().toISOString() + ' ' + host + ' ' + art + ' ' + (d.ok ? 'ok' : (String(d.name).slice(0, 40) + ' nach ' + (Number(d.ms) || 0) + ' ms: ' + String(d.msg).slice(0, 300).replace(/\s+/g, ' '))));
  if (d.ok || !PASSKEY_FEHLER.includes(d.name) || !imFensterVon(tab)) return;
  if (tab.frage) return;   // eine andere Frage ist wichtiger
  const url = ereignis.senderFrame.url;
  tab.frage = {
    art: 'schluessel',
    text: passkeyHilfeText(host, art),
    ja: 'Im Standardbrowser öffnen',
    nein: 'Okay',
    antwort: (ja) => { if (ja && /^https:/i.test(url)) shell.openExternal(url).catch(() => {}); }
  };
  ordneAn();
  meldeZustand();
});

/* ---------- Passkeys in Glimm ----------
   Glimm legt Passkeys selbst an und meldet damit an, wie ein Passwortmanager (passkeys.js).
   Der geheime Schlüssel liegt mit safeStorage verschlüsselt in passkeys.json, wie die Passwörter.
   Statt dem Windows-Fenster fragt ein Glimm-Dialog über der Seite. „Handy oder Schlüssel“
   gibt die Abfrage an Windows weiter (Handy per QR-Code, Sicherheitsschlüssel, Windows Hello).
   Seiten-Seite: seite-preload.js (fängt navigator.credentials ab, nur im Hauptrahmen). */
let pkListe = null;
function pkDatei() { return path.join(app.getPath('userData'), 'passkeys.json'); }
function pkLaden() {
  if (pkListe) return pkListe;
  pkListe = schutz.liesJson(pkDatei());
  if (Array.isArray(pkListe)) schutz.sichere(pkDatei());
  else pkListe = [];
  return pkListe;
}
function pkSichern() { try { schutz.schreibe(pkDatei(), JSON.stringify(pkListe)); schutz.sichere(pkDatei()); } catch (e) { schutz.bericht('Passkeys sichern', e); } kontoAnstossen(); }
function pkName(e) { return e.name || e.anzeige || 'Konto'; }
const pkOffen = new Map();   // laufende Abfragen: „<webContents>:<nr>“ -> { tab, frage, fertig }

// Glimm-Dialog über der Seite; löst auf mit { ja, extra, wahl }
function pkFrage(tab, schluessel, frage, ms) {
  return new Promise((fertig) => {
    let erledigt = false;
    const ende = (x) => { if (erledigt) return; erledigt = true; pkOffen.delete(schluessel); clearTimeout(uhr); fertig(x); };
    if (tab.frage) beantworte(tab, false);
    tab.frage = { art: 'schluessel', ...frage, antwort: (ja, d) => ende({ ja: !!ja, extra: !!(d && d.extra), wahl: (d && d.wahl) || 0 }) };
    const f = tab.frage;
    pkOffen.set(schluessel, { tab: tab, frage: f, fertig: ende });
    const uhr = setTimeout(() => { if (tab.frage === f) beantworte(tab, false); else ende({ ja: false }); }, Math.min(Math.max(Number(ms) || 300000, 30000), 600000));
    ordneAn();
    meldeZustand();
  });
}

ipcMain.on('passkey-glimm-an', (ereignis) => {
  ereignis.returnValue = !!(einst.passkeysGlimm && pwMoeglich());
});
ipcMain.on('passkey-abbruch', (ereignis, nr) => {
  const o = pkOffen.get(ereignis.sender.id + ':' + nr);
  if (!o) return;
  if (o.tab.frage === o.frage) { o.tab.frage = null; if (imFensterVon(o.tab)) { ordneAn(); meldeZustand(); } }
  o.fertig({ ja: false });
});
ipcMain.handle('passkey-glimm', async (ereignis, d) => {
  const tab = tabVonInhalt(ereignis.sender.id);
  const frame = ereignis.senderFrame;
  if (!tab || !frame || frame.parent || !d || typeof d !== 'object' || !d.opts || typeof d.opts !== 'object') return { weiter: true };
  const origin = herkunft(frame.url);
  const art = d.art === 'create' ? 'create' : 'get';
  const leise = d.mediation === 'conditional';
  const o = d.opts;
  if (!einst.passkeysGlimm || !pwMoeglich() || !origin) return { weiter: true };
  const host = hostVon(origin);
  const rpId = String((art === 'create' ? o.rp && o.rp.id : o.rpId) || host).toLowerCase();
  if (!passkeys.rpIdErlaubt(origin, rpId)) return { weiter: true };   // dann meldet sich Chromium selbst mit dem richtigen Fehler
  const schluessel = ereignis.sender.id + ':' + d.nr;
  const log = (was) => passkeyLog(new Date().toISOString() + ' ' + host + ' glimm-' + art + ' ' + was);

  if (art === 'create') {
    if (leise) return { weiter: true };
    const sel = o.authenticatorSelection || {};
    if (sel.authenticatorAttachment === 'cross-platform' || !passkeys.kannAnlegen(o) || !o.user || !o.challenge) return { weiter: true };
    if (!imFensterVon(tab)) return { fehler: 'NotAllowedError' };
    const ausschluss = new Set((Array.isArray(o.excludeCredentials) ? o.excludeCredentials : []).map((c) => c && c.id));
    const wer = String(o.user.name || o.user.displayName || '').slice(0, 80);
    if (pkLaden().some((e) => e.rpId === rpId && ausschluss.has(e.id))) {
      await pkFrage(tab, schluessel, { titel: 'Passkey schon da', text: 'Für ' + (wer || 'dieses Konto') + ' auf ' + rpId + ' liegt schon ein Passkey in Glimm.', ja: 'Okay', nein: '' }, o.timeout);
      log('schon da');
      return { fehler: 'InvalidStateError', msg: 'The authenticator was previously registered.' };
    }
    const a = await pkFrage(tab, schluessel, {
      titel: 'Passkey in Glimm speichern?',
      text: (wer ? wer + ' auf ' : '') + rpId + '. Du meldest dich danach mit einem Klick an, ohne Passwort.' + (tab.privat ? ' Er bleibt auch nach dem privaten Fenster gespeichert.' : ''),
      ja: 'Speichern', nein: 'Abbrechen', extra: MAC ? 'Sicherheitsschlüssel' : 'Handy oder Schlüssel'
    }, o.timeout);
    if (a.extra) { log('an Windows weiter'); return { weiter: true }; }
    if (!a.ja) { log('abgebrochen'); return { fehler: 'NotAllowedError' }; }
    let neu;
    try {
      neu = passkeys.anlegen(o, origin, rpId, false);
      neu.eintrag.geheim = safeStorage.encryptString(neu.eintrag.schluessel).toString('base64');
      delete neu.eintrag.schluessel;
    } catch (e) { schutz.bericht('Passkey anlegen', e); log('Fehler ' + e.message); return { fehler: 'UnknownError' }; }
    // Gleiches Konto auf derselben Seite: der neue ersetzt den alten (wie bei Chrome)
    pkListe = pkLaden().filter((x) => !(x.rpId === rpId && x.userId === neu.eintrag.userId));
    pkListe.push(neu.eintrag);
    pkSichern();
    log('ok');
    meldeZustand();
    return { ok: true, cred: neu.antwort, credProps: !!(o.extensions && o.extensions.credProps) };
  }

  // Anmelden
  if (!o.challenge) return { weiter: true };
  const erlaubt = (Array.isArray(o.allowCredentials) ? o.allowCredentials : []).map((c) => c && c.id).filter(Boolean);
  let passend = pkLaden().filter((e) => e.rpId === rpId);
  if (erlaubt.length) passend = passend.filter((e) => erlaubt.includes(e.id));
  if (!passend.length) return leise ? { warte: true } : { weiter: true };
  if (!imFensterVon(tab)) return leise ? { warte: true } : { fehler: 'NotAllowedError' };
  // Autofill-Abfrage beim Laden: höchstens einmal pro Seite anbieten
  if (leise) {
    if (tab.pkAngeboten === frame.url) return { warte: true };
    tab.pkAngeboten = frame.url;
    if (tab.frage) return { warte: true };   // eine andere Frage ist gerade wichtiger
  }
  passend.sort((x, y) => (y.zuletzt || y.zeit || 0) - (x.zuletzt || x.zeit || 0));
  const a = await pkFrage(tab, schluessel, {
    titel: leise ? 'Mit Passkey anmelden?' : 'Mit Passkey anmelden',
    text: passend.length > 1 ? 'Welches Konto auf ' + rpId + '?' : pkName(passend[0]) + ' auf ' + rpId,
    konten: passend.length > 1 ? passend.slice(0, 6).map((e) => ({ name: pkName(e), sub: e.anzeige && e.anzeige !== e.name ? e.anzeige : 'Passkey in Glimm' })) : null,
    ja: 'Anmelden', nein: leise ? 'Nicht jetzt' : 'Abbrechen', extra: leise ? '' : (MAC ? 'Sicherheitsschlüssel' : 'Handy oder Schlüssel')
  }, o.timeout);
  if (a.extra) { log('an Windows weiter'); return { weiter: true }; }
  if (!a.ja) { log(leise ? 'nicht jetzt' : 'abgebrochen'); return leise ? { warte: true } : { fehler: 'NotAllowedError' }; }
  const e = passend[Math.min(Math.max(a.wahl, 0), passend.length - 1)];
  let pem = null;
  try { pem = safeStorage.decryptString(Buffer.from(e.geheim, 'base64')); } catch (x) { pem = null; }
  if (!pem) { log('Schlüssel nicht lesbar'); return { fehler: 'NotAllowedError' }; }
  let antwort;
  try { antwort = passkeys.anmelden(e, pem, o.challenge, origin, false); } catch (x) { schutz.bericht('Passkey anmelden', x); return { fehler: 'UnknownError' }; }
  e.zuletzt = Date.now();
  pkSichern();
  log('ok');
  return { ok: true, cred: antwort };
});

function waehle(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  const alt = tabs.get(aktiv);
  const neuPartner = partnerVon(tab);
  // Alter Tab (und sein Partner aus der geteilten Ansicht) geht aus dem Bild, außer er gehört zum neuen Paar
  if (alt && alt.id !== id) [alt, partnerVon(alt)].forEach((t) => {
    if (!t || t === tab || t === neuPartner) return;
    t.zuletzt = Date.now();
    if (t.intern) t.view.setVisible(false); else { parke(t); pipBeimVerlassen(t); }
  });
  [tab, neuPartner].forEach((t) => { if (t) { t.zuletzt = Date.now(); t.sichtbarSeit = Date.now(); pipBeimZurueckkommen(t); } });
  if (alt && alt.id !== id && !alt.intern && !tab.intern) wechsel = wechsel.filter((w) => Date.now() - w.zeit < 120000).concat({ von: alt.id, nach: id, zeit: Date.now() });
  // Ein offener Tipp gehört zu seinem Tab
  if (aktuellesF && aktuellesF.tipp && aktuellesF.tipp.tab !== id) tippZu(aktuellesF, false);
  aktiv = id;
  bereich = tab.bereich;
  zuletztAktiv[bereich] = id;
  if (tab.erwFehlt) { tab.erwFehlt = false; erw.tabDazu(tab.view.webContents, fenster); }
  if (!tab.privat) erw.tabGewaehlt(tab.view.webContents);
  uebersicht = false;
  ueberlagert = false;
  ueberlagertWunsch = false;
  if (tab.schlafend) lade(tab, tab.url);
  if (neuPartner && neuPartner.schlafend) lade(neuPartner, neuPartner.url);
  ordneAn();
  meldeZustand();
  merke();
}

function schliesse(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  if (!tab.intern && !tab.privat) {
    geschlossen.unshift({ titel: tab.titel, url: tab.url, bereich: tab.bereich });
    geschlossen = geschlossen.slice(0, 12);
  }
  const imBereich = reihenfolge.filter((t) => tabs.get(t).bereich === tab.bereich);
  const stelle = imBereich.indexOf(id);
  // Geteilte Ansicht: die andere Seite bleibt und füllt wieder den ganzen Platz
  const partner = partnerVon(tab);
  if (partner) { partner.partner = null; tab.partner = null; }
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
    if (partner && tabs.has(partner.id)) waehle(partner.id);
    else if (rest.length) {
      const offen = uebersicht;
      waehle(rest[Math.min(stelle, rest.length - 1)]);
      if (offen) { uebersicht = true; ordneAn(); }
    } else if (fensterListe.size > 1 && fenster) {
      fenster.close();
    } else {
      neuerTab(START, { bereich: tab.bereich });
    }
  }
  meldeZustand();
  merke();
}

/* ---------- Schlafende Tabs ----------
   Tabs, die länger nicht zu sehen waren, werden entladen: Glimm merkt sich ihren Verlauf (mit
   Scrollstelle und Formularinhalten, so weit die Seite das zulässt), schließt den Seitenprozess
   und setzt eine leere Ansicht ein. Beim Anklicken holt lade() den Verlauf zurück. Nie schlafen:
   sichtbare Tabs, Tabs mit Ton, Video, Bild-in-Bild, offener Abfrage, angefangener Eingabe,
   offenen Entwicklerwerkzeugen, eigene Glimm-Seiten und Seiten auf der „Immer wach“-Liste. */
const SCHLAF_ZEITEN = [5, 15, 30, 60, 120, 240];
let schlafGespart = 0;        // ungefähr freigegebener Speicher in KB (seit dem Start)
let schlafGelegt = 0;         // so oft schon schlafen gelegt (seit dem Start)

function sichtbar(t) {
  const f = fensterVon(t);
  if (!f) return false;
  const a = f === aktuellesF ? aktiv : f.aktiv;
  return t.id === a || (!!t.partner && t.partner === a);
}
function hostWach(url) { const h = hostVon(url); return !!h && einst.schlafen.wach.includes(h); }
function darfSchlafen(t) {
  return !!t && !t.intern && !t.schlafend && !t.laedt && !t.ton && !t.frage && !t.getippt && !t.medien.spielt && !t.medien.pip
    && /^https?:/i.test(t.url) && !sichtbar(t) && !hostWach(t.url) && !(t.view && t.view.webContents.isDevToolsOpened());
}
function speicherVon(wc) {
  try {
    const pid = wc.getOSProcessId();
    // Teilt sich der Tab den Prozess mit einem anderen, wird beim Schlafen nichts frei
    if (!pid || [...tabs.values()].some((x) => x.view.webContents !== wc && !x.schlafend && !x.intern && x.view.webContents.getOSProcessId() === pid)) return 0;
    const m = app.getAppMetrics().find((x) => x.pid === pid);
    return m && m.memory ? m.memory.workingSetSize || 0 : 0;
  } catch (e) { return 0; }
}
function schlafenLegen(t) {
  if (!darfSchlafen(t)) return false;
  const f = fensterVon(t);
  if (!f || !f.win || f.win.isDestroyed()) return false;
  const vorher = aktuellesF;
  nimm(f);
  const alt = t.view;
  const wc = alt.webContents;
  let eintraege = [], index = 0;
  try { eintraege = wc.navigationHistory.getAllEntries(); index = wc.navigationHistory.getActiveIndex(); } catch (e) { eintraege = []; }
  schlafGespart += speicherVon(wc);
  schlafGelegt += 1;
  t.view = baueSeitenView(t.privat ? 'inkognito-' + f.id : sitzungsName(t.bereich));
  t.view.setBounds(alt.getBounds());
  verdrahte(t);
  // Bei den Erweiterungen erst beim Aufwachen anmelden (sonst machen sie den schlafenden Tab zum aktiven)
  t.erwFehlt = !t.privat && sitzungsName(t.bereich) === 'privat';
  clearTimeout(t.parkTimer);
  try { fenster.contentView.removeChildView(alt); wc.close(); } catch (e) { /* schon weg */ }
  t.geschlafen = eintraege.length ? { eintraege: eintraege.slice(-50), index: Math.max(0, Math.min(index - Math.max(0, eintraege.length - 50), 49)) } : null;
  t.schlafend = true;
  t.laedt = false;
  t.lesen = false;
  t.medien = { video: false, spielt: false, pip: false };
  if (vorher && fensterListe.has(vorher.id)) nimm(vorher);
  meldeZustand();
  return true;
}
function schlafTakt(jetzt) {
  if (!einst.schlafen.an) return;
  const grenze = (jetzt || Date.now()) - einst.schlafen.nach * 60000;
  sichere();
  [...tabs.values()].forEach((t) => { if (t.zuletzt < grenze) schlafenLegen(t); });
}
setInterval(() => schlafTakt(), 60000).unref();
function schlafStand() {
  return { schlafend: [...tabs.values()].filter((t) => t.schlafend && !t.intern).length, gespartMB: Math.round(schlafGespart / 1024), gelegt: schlafGelegt };
}

/* ---------- Bild-in-Bild ----------
   Das Video selbst entscheidet Chromium; Glimm sucht nur das passende Video (läuft gerade, sonst
   das größte) in allen Rahmen der Seite und bittet es mit einer „Nutzergeste“ ins kleine Fenster. */
const PIP_JS = `(async () => {
  if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return 'aus'; }
  const v = [...document.querySelectorAll('video')].filter((x) => x.readyState > 0 && !x.disablePictureInPicture)
    .sort((a, b) => (Number(!b.paused) - Number(!a.paused)) || (b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight))[0];
  if (!v) return '';
  if (!PNUR || !v.paused) { await v.requestPictureInPicture(); return 'an'; }
  return '';
})()`;
async function pip(t, art) {
  // art: 'schalten' (Knopf), 'auto' (beim Tab-Wechsel, nur laufende Videos), 'aus'
  if (!t || t.intern || t.schlafend) return '';
  const wc = t.view.webContents;
  const code = art === 'aus' ? 'document.pictureInPictureElement ? document.exitPictureInPicture().then(() => "aus") : ""' : PIP_JS.replace('PNUR', art === 'auto' ? 'true' : 'false');
  let rahmen = [];
  try { rahmen = wc.mainFrame.framesInSubtree; } catch (e) { rahmen = []; }
  for (const r of rahmen) {
    try {
      const erg = await r.executeJavaScript(code, true);
      if (erg) return erg;
    } catch (e) { /* Rahmen weg oder kein Video */ }
  }
  return '';
}
function pipBeimVerlassen(t) {
  if (!einst.pip.auto || !t.medien.spielt || t.medien.pip) return;
  pip(t, 'auto').then((erg) => { if (erg === 'an') t.autoPip = true; });
}
function pipBeimZurueckkommen(t) {
  if (!t.autoPip) return;
  t.autoPip = false;
  if (t.medien.pip) pip(t, 'aus');
}
ipcMain.on('seite-medien', (ereignis, d) => {
  const t = tabVonInhalt(ereignis.sender.id);
  if (!t || !ereignis.senderFrame || ereignis.senderFrame.parent || !d) return;
  if (d.spielt && !t.medien.spielt) t.spieltSeit = Date.now();
  if (!d.spielt) t.spieltSeit = 0;
  t.medien = { video: !!d.video, spielt: !!d.spielt, pip: !!d.pip };
  if (!t.medien.pip) t.autoPip = false;
  t.zuletzt = Math.max(t.zuletzt, Date.now());
  imFensterVon(t);
  meldeZustand();
});
ipcMain.on('seite-eingabe', (ereignis) => {
  const t = tabVonInhalt(ereignis.sender.id);
  if (t && ereignis.senderFrame && !ereignis.senderFrame.parent) t.getippt = true;
});

/* ---------- Leseansicht (leseansicht.js + seite-preload.js) ---------- */
async function pruefeLesbar(t) {
  if (!t || t.intern || !/^https?:/i.test(t.url)) return;
  const url = t.url;
  const ja = await leseansicht.lesbar(t.view.webContents);
  if (!tabs.has(t.id) || t.url !== url || t.lesbar === ja) return;
  t.lesbar = ja;
  imFensterVon(t);
  meldeZustand();
}
function leseFarben() {
  const e = einst.lesen;
  let thema = e.thema;
  if (thema === 'auto') { const d = B(bereich).design; thema = ['hell', 'nebel'].includes(d) ? 'hell' : d === 'sand' ? 'sepia' : d === 'eigen' ? 'dunkel' : 'dunkel'; }
  return { groesse: e.groesse, thema: thema, schrift: e.schrift, akzent: String(farben[bereich] || ERSTE_BUEHNE.farbe).split(',')[0] };
}
async function leseansichtSchalten(t) {
  if (!t || t.intern || t.schlafend || !/^https?:/i.test(t.url)) return;
  const wc = t.view.webContents;
  if (t.lesen) { wc.send('lesen-aus'); return; }
  const a = await leseansicht.artikel(wc);
  if (!tabs.has(t.id)) return;
  if (!a || a.worte < 40) { t.lesbar = false; imFensterVon(t); meldeZustand(); return; }
  wc.send('lesen-zeigen', { artikel: a, einst: leseFarben() });
  wc.focus();
}
ipcMain.on('lesen-stand', (ereignis, d) => {
  const t = tabVonInhalt(ereignis.sender.id);
  if (!t || !ereignis.senderFrame || ereignis.senderFrame.parent) return;
  t.lesen = !!(d && d.an);
  imFensterVon(t);
  meldeZustand();
});
ipcMain.on('lesen-einst', (ereignis, d) => {
  const t = tabVonInhalt(ereignis.sender.id);
  if (!t || !d || ereignis.senderFrame.parent) return;
  leseEinstLesen(d);
  merke();
});
function leseEinstLesen(d) {
  if (!d || typeof d !== 'object') return;
  if (Number.isInteger(d.groesse) && d.groesse >= 14 && d.groesse <= 28) einst.lesen.groesse = d.groesse;
  if (['auto', 'hell', 'sepia', 'dunkel'].includes(d.thema)) einst.lesen.thema = d.thema;
  if (['serif', 'ohne'].includes(d.schrift)) einst.lesen.schrift = d.schrift;
}
function tippEinstLesen(d) {
  if (!d || typeof d !== 'object') return;
  if (typeof d.an === 'boolean') einst.tipps.an = d.an;
  if (d.gesehen && typeof d.gesehen === 'object') {
    einst.tipps.gesehen = {};
    TIPPS.forEach((x) => { const g = d.gesehen[x.id]; if (g && Number.isFinite(g.zeit)) einst.tipps.gesehen[x.id] = { mal: Math.min(9, Number(g.mal) || 1), zeit: g.zeit, erledigt: !!g.erledigt }; });
  }
}
function schlafEinstLesen(d) {
  if (!d || typeof d !== 'object') return;
  if (typeof d.an === 'boolean') einst.schlafen.an = d.an;
  if (SCHLAF_ZEITEN.includes(d.nach)) einst.schlafen.nach = d.nach;
  if (Array.isArray(d.wach)) einst.schlafen.wach = [...new Set(d.wach.filter((h) => typeof h === 'string' && /^[a-z0-9.-]{1,253}$/i.test(h)).map((h) => h.toLowerCase()))].slice(0, 100);
}

/* ---------- Tipps („Probier mal …“) ----------
   Glimm schaut, was du gerade tust, und schlägt im passenden Moment eine Funktion vor: kleine Karte
   unten rechts über der Seite (Schwebe), mit „Zeig mal“ (macht es gleich) und „Später“. Jeder Tipp
   kommt höchstens zweimal (nach „Später“ frühestens 7 Tage danach), nie zwei kurz nacheinander,
   nicht in den ersten Minuten, nicht in privaten Fenstern. Abschaltbar unter Einstellungen › Allgemein. */
const TIPP_PAUSE = 15 * 60000;       // mindestens so lange zwischen zwei Tipps
const TIPP_START = 2 * 60000;        // nach dem Start erst mal in Ruhe lassen
const TIPP_ZEIGEN = 16000;           // so lange bleibt die Karte, wenn man nichts tut
const glimmStart = Date.now();
let tippZuletzt = 0;
let wechsel = [];                    // [{ von, nach, zeit }] – Hin und Her zwischen zwei Tabs erkennen
let kopiert = [];                    // Zeitpunkte von Strg+C auf Webseiten
const TIPPS = [
  { id: 'lesen', sym: 'buch', titel: 'Viel Text? Probier mal die Leseansicht', text: 'Nur der Artikel, ohne Werbung und Menüs, in Ruhe zu lesen. Geht auch mit ' + (MAC ? '⇧⌘R' : 'F9') + '.', knopf: 'Zeig mal',
    passt: (t, j) => t.lesbar && !t.lesen && j - t.sichtbarSeit > 25000, tu: (t) => leseansichtSchalten(t) },
  { id: 'pip', sym: 'pip', titel: 'Weiterschauen, während du surfst', text: 'Bild-in-Bild lässt das Video in einem kleinen Fenster schweben. Beim Tab-Wechsel passiert das sogar von selbst.', knopf: 'Video schweben lassen',
    passt: (t, j) => t.medien.spielt && !t.medien.pip && t.spieltSeit && j - t.spieltSeit > 30000, tu: (t) => pip(t, 'schalten') },
  { id: 'teilen', sym: 'teilen', titel: 'Immer hin und her? Zeig beide nebeneinander', text: 'Die geteilte Ansicht legt zwei Seiten in einen Tab, z. B. Rezept und Einkaufsliste. Oder Strg+Umschalt+S.', knopf: 'Nebeneinander',
    passt: (t, j) => !t.partner && !!hinUndHer(t, j), tu: (t) => { const b = hinUndHer(t, Date.now()); if (b && tabs.has(b)) koppeln(t, tabs.get(b), t); } },
  { id: 'funken', sym: 'funke', titel: 'Sammelst du was? Probier mal Funken', text: 'Text markieren und kurz still halten, schon liegt er in deiner Sammlung. Daraus macht die KI auf Wunsch eine Liste oder Zusammenfassung.', knopf: 'Funken zeigen',
    passt: (t, j) => einst.funkenAn && kopiert.filter((z) => j - z < 5 * 60000).length >= 3, tu: () => funkenSchalten(true) },
  { id: 'favorit', sym: 'stern', titel: 'Oft hier? Leg die Seite zu den Favoriten', text: 'Dann ist sie auf jeder neuen Startseite und in der Leiste nur einen Klick weit weg.', knopf: 'Zu den Favoriten',
    passt: (t, j) => oftBesucht(t, j), tu: (t) => { const f = favorit(t.titel, t.url.replace(/^(https?:\/\/[^/]+).*$/, '$1/')); if (f) { favoritDazu(f, B(bereich)); meldeZustand(); merke(); } } },
  { id: 'uebersicht', sym: 'raster', titel: 'Viele Tabs offen? Alle auf einen Blick', text: 'Die Tab-Übersicht zeigt Vorschaubilder, sortiert nach Seiten, mit Suche. Oder Strg+Umschalt+A.', knopf: 'Übersicht zeigen',
    passt: () => reihenfolge.filter((id) => tabs.get(id).bereich === bereich).length >= 15, tu: () => zeigeUebersicht(true) },
  { id: 'ki', sym: 'ki', titel: 'Lange Seite? Lass sie dir zusammenfassen', text: 'Die KI-Seite liest die Seite und fasst sie in ein paar Sätzen zusammen. Oder Strg+Umschalt+K.', knopf: 'Zusammenfassen',
    passt: (t, j) => t.lesbar && !t.lesen && j - t.sichtbarSeit > 70000 && !!aktuellesF.ki && !aktuellesF.ki.offen && !!einst.tipps.gesehen.lesen, tu: (t) => kiAuftrag('zusammenfassen', '', t) },
];
function hinUndHer(t, j) {
  // die letzten Wechsel in 2 Minuten, mindestens 4-mal zwischen t und demselben anderen Tab
  const z = {};
  wechsel.filter((w) => j - w.zeit < 120000 && (w.von === t.id || w.nach === t.id)).forEach((w) => { const b = w.von === t.id ? w.nach : w.von; z[b] = (z[b] || 0) + 1; });
  const b = Object.keys(z).map(Number).find((id) => z[id] >= 4 && tabs.has(id) && darfTeilen(tabs.get(id)) && !tabs.get(id).intern && tabs.get(id).bereich === t.bereich && !tabs.get(id).partner);
  return b || 0;
}
function oftBesucht(t, j) {
  const h = hostVon(t.url);
  if (!h || [...B(bereich).favoriten, ...(B(bereich).apps || [])].some((f) => hostVon(f.url) === h)) return false;
  const tage = new Set(verlaufListe.filter((v) => j - v.zeit < 14 * 86400000 && hostVon(v.url) === h).map((v) => new Date(v.zeit).toDateString()));
  return tage.size >= 4;
}
function tippDarf(id, j) {
  const g = einst.tipps.gesehen[id];
  return !g || (!g.erledigt && g.mal < 2 && j - g.zeit > 7 * 86400000);
}
function tippTakt(jetzt, sofort) {
  const j = jetzt || Date.now();
  if (!einst.tipps.an || !einst.eingerichtet || (!sofort && j - glimmStart < TIPP_START) || j - tippZuletzt < TIPP_PAUSE) return;
  for (const f of [...fensterListe.values()]) {
    if (!f.win || f.win.isDestroyed() || f.privat || f.tipp || !f.win.isFocused() && !process.env.GLIMM_TEST) continue;
    nimm(f);
    const t = tabs.get(aktiv);
    if (!t || t.intern || t.schlafend || t.fehler || t.frage || t.suche || uebersicht || vollbildTab !== null || aktuellesF.menue) continue;
    const tipp = TIPPS.find((x) => tippDarf(x.id, j) && x.passt(t, j));
    if (!tipp) continue;
    zeigeTipp(f, tipp, t, j);
    return;
  }
}
setInterval(() => { try { tippTakt(); } catch (e) { /* Tipps sind nicht wichtig genug für einen Fehler */ } }, 5000).unref();
function zeigeTipp(f, tipp, t, j) {
  tippZuletzt = j;
  const g = einst.tipps.gesehen[tipp.id] || { mal: 0 };
  einst.tipps.gesehen[tipp.id] = { mal: g.mal + 1, zeit: j, erledigt: false };
  f.tipp = { id: tipp.id, tab: t.id };
  clearTimeout(f.tippUhr);
  f.tippUhr = setTimeout(() => tippZu(f, false), TIPP_ZEIGEN);
  merke();
  meldeZustand();
}
function tippZu(f, erledigt, nie) {
  if (!f || !f.tipp) return;
  const id = f.tipp.id;
  clearTimeout(f.tippUhr);
  f.tipp = null;
  if (einst.tipps.gesehen[id] && erledigt) einst.tipps.gesehen[id].erledigt = true;
  if (nie) einst.tipps.an = false;
  merke();
  meldeZustand();
}
function tippStand(f, webseite) {
  if (!f.tipp || !webseite) return null;
  const tipp = TIPPS.find((x) => x.id === f.tipp.id);
  return tipp ? { id: tipp.id, sym: tipp.sym, titel: tipp.titel, text: tastenText(tipp.text), knopf: tipp.knopf } : null;
}
ipcMain.on('seite-kopiert', (ereignis) => {
  const t = tabVonInhalt(ereignis.sender.id);
  if (!t || t.privat || !ereignis.senderFrame || ereignis.senderFrame.parent) return;
  kopiert = kopiert.filter((z) => Date.now() - z < 10 * 60000).concat(Date.now());
});

function wechsleBereich(id) {
  if (!gibtBuehne(id) || id === bereich || (aktuellesF && aktuellesF.privat)) return;
  const alt = tabs.get(aktiv);
  if (alt) alt.view.setVisible(false);
  bereich = id;
  const ziel = zuletztAktiv[id];
  const offen = uebersicht;
  if (fenster) fenster.setBackgroundColor(designHintergrund());
  if (ziel && tabs.has(ziel) && reihenfolge.includes(ziel)) {
    waehle(ziel);
  } else {
    const erster = reihenfolge.find((t) => tabs.get(t).bereich === id);
    if (erster) waehle(erster);
    else neuerTab(START, { bereich: id });
  }
  if (fenster) fenster.setBackgroundColor(designHintergrund());
  if (offen) { uebersicht = true; ordneAn(); meldeZustand(); }
  merke();
}

/* ---------- Funken ----------
   Text, Bilder und Links von jeder Seite sammeln: Text mit gedrückter Alt-Taste markieren oder
   markieren und die Maus kurz halten, Alt+Klick auf Bild oder Link (seite-preload.js) oder
   Rechtsklick. Die Sammlung gehört zur Bühne und liegt als Seitenleiste rechts neben der Webseite,
   sortiert nach Themen. Die KI macht daraus (ganz oder je Thema) eine Zusammenfassung, eine
   Einkaufsliste oder einen Vergleich. Private Fenster und Glimm-Seiten sammeln nie. */
const FUNKEN_BREITE = 340;
let funkenThemen = [];       // [{ id, name, bereich }] in Anzeige-Reihenfolge
let funkenZiel = {};         // { bereich: themaId } – dorthin fallen neue Funken ('' = ohne Thema)
function themaGibt(id, b) { return !!funkenThemen.find((t) => t.id === id && t.bereich === b); }
function pruefeThemen(liste) {
  const ids = new Set();
  return (Array.isArray(liste) ? liste : []).filter((t) => t && /^t[0-9a-z]{1,14}$/.test(String(t.id)) && !ids.has(t.id) && ids.add(t.id))
    .slice(0, 60).map((t) => ({ id: t.id, name: String(t.name || 'Thema').trim().slice(0, 40) || 'Thema', bereich: String(t.bereich || 'privat') }));
}
function funkenSichtbar() {
  const f = aktuellesF;
  if (!f || f.privat || !einst.funkenAn || !einst.funkenOffen || vollbildTab !== null || !fenster) return false;
  const t = tabs.get(aktiv);
  return !(t && t.intern === 'willkommen' && !uebersicht);
}
function funkenSchalten(an) {
  einst.funkenOffen = typeof an === 'boolean' ? an : !einst.funkenOffen;
  alleFenster(() => ordneAn());
  meldeZustand(); merke();
}
function funkenPaket(b) {
  return { liste: funkenDerBuehne(b), themen: funkenThemen.filter((t) => t.bereich === b), ziel: themaGibt(funkenZiel[b], b) ? funkenZiel[b] : '' };
}
const FUNKEN_MAX = 200;
const FUNKEN_ARTEN = ['text', 'bild', 'link'];
let funkenListe = [];        // [{ id, art, text, ziel, url, titel, symbol, bild, bereich, zeit }], neueste zuerst
let naechsterFunke = 1;
let funkenStand = 1;         // zählt hoch, sobald sich die Sammlung ändert (Oberfläche holt sie dann neu)
function funkenGeaendert() { funkenStand++; meldeZustand(); merke(); }
function datenBild(x) { return typeof x === 'string' && x.length < 60000 && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(x) ? x : ''; }
function pruefeFunken(liste) {
  return liste.filter((f) => f && FUNKEN_ARTEN.includes(f.art)).slice(0, FUNKEN_MAX).map((f) => ({
    id: naechsterFunke++, art: f.art,
    text: String(f.text || '').slice(0, 4000),
    ziel: typeof f.ziel === 'string' && /^https?:/i.test(f.ziel) ? f.ziel.slice(0, 2000) : '',
    url: typeof f.url === 'string' && erlaubteAdresse(f.url) ? f.url : '',
    titel: String(f.titel || '').slice(0, 300),
    symbol: datenBild(f.symbol), bild: datenBild(f.bild),
    bereich: String(f.bereich || 'privat'), zeit: Number(f.zeit) || Date.now(),
    thema: typeof f.thema === 'string' && /^t[0-9a-z]{1,14}$/.test(f.thema) ? f.thema : ''
  })).filter((f) => f.text || f.ziel || f.bild);
}
function funkenDerBuehne(b) { return funkenListe.filter((f) => f.bereich === b); }
// Kleine Vorschau für Bild-Funken (lädt über die Sitzung des Tabs, also mit dessen Anmeldung)
async function funkenVorschau(f, quelle, ses) {
  try {
    let img;
    if (/^data:image\//.test(quelle)) img = nativeImage.createFromDataURL(quelle);
    else {
      const r = await ses.fetch(quelle);
      if (!r.ok) return;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 25 * 1024 * 1024) return;
      img = nativeImage.createFromBuffer(buf);
    }
    if (!img || img.isEmpty()) return;
    const g = img.getSize();
    const k = Math.min(1, 240 / Math.max(g.width, g.height));
    const klein = k < 1 ? img.resize({ width: Math.max(1, Math.round(g.width * k)), height: Math.max(1, Math.round(g.height * k)), quality: 'good' }) : img;
    f.bild = 'data:image/jpeg;base64,' + klein.toJPEG(78).toString('base64');
    if (f.bild.length > 60000) f.bild = '';
    funkenGeaendert();
  } catch (e) { /* ohne Vorschau, nicht schlimm */ }
}
// Einen Funken in die Sammlung legen. d = { art, text, ziel }
function funkeSammeln(tab, d) {
  if (!tab || tab.privat || tab.intern || !einst.funkenAn || !d) return false;
  const art = FUNKEN_ARTEN.includes(d.art) ? d.art : 'text';
  const text = String(d.text || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000);
  const roh = String(d.ziel || '');
  const ziel = /^https?:/i.test(roh) ? roh.slice(0, 2000) : '';
  const datenQuelle = art === 'bild' && /^data:image\//.test(roh) && roh.length < 3000000 ? roh : '';
  if (art === 'text' && !text) return false;
  if (art !== 'text' && !ziel && !datenQuelle) return false;
  // Schon gesammelt? Dann nur nach oben holen
  const gleich = funkenListe.find((f) => f.bereich === tab.bereich && f.art === art && (art === 'text' ? f.text === text : f.ziel === ziel && ziel));
  if (gleich) {
    funkenListe = [gleich, ...funkenListe.filter((f) => f !== gleich)];
    gleich.zeit = Date.now();
    funkenGeaendert();
    return true;
  }
  const f = {
    id: naechsterFunke++, art: art, text: text, ziel: ziel, url: tab.url, titel: tab.titel,
    symbol: tab.symbol && tab.symbol.length < 30000 ? tab.symbol : '', bild: '', bereich: tab.bereich, zeit: Date.now(),
    thema: themaGibt(funkenZiel[tab.bereich], tab.bereich) ? funkenZiel[tab.bereich] : ''
  };
  funkenListe.unshift(f);
  funkenListe = funkenListe.slice(0, FUNKEN_MAX);
  funkenGeaendert();
  if (art === 'bild') funkenVorschau(f, ziel || datenQuelle, tab.view.webContents.session);
  return true;
}
// Die Sammlung als Text für die KI (älteste zuerst, damit die Reihenfolge stimmt)
function funkenText(liste) {
  let n = 0;
  return liste.slice().reverse().map((f) => {
    n++;
    const quelle = (f.titel ? f.titel + ' – ' : '') + (hostVon(f.url) || f.url || '');
    if (f.art === 'bild') return n + '. Bild' + (f.text ? ': ' + f.text : '') + (f.ziel ? '\n   ' + f.ziel : '') + '\n   (von ' + quelle + ')';
    if (f.art === 'link') return n + '. Link: ' + (f.text || f.ziel) + '\n   ' + f.ziel + '\n   (von ' + quelle + ')';
    return n + '. „' + f.text + '“\n   (von ' + quelle + ')';
  }).join('\n\n').slice(0, 14000);
}
const FUNKEN_AUFTRAEGE = {
  zusammenfassen: 'Hier sind Funken, die ich beim Surfen gesammelt habe (Ausschnitte aus verschiedenen Webseiten). Fasse sie kurz auf Deutsch zusammen: erst ein Satz, worum es insgesamt geht, dann die wichtigsten Punkte als Liste. Sag dazu, was sich widerspricht.',
  einkaufsliste: 'Hier sind Funken, die ich beim Surfen gesammelt habe (Rezepte, Produkte, Ausschnitte). Mach daraus eine Einkaufsliste auf Deutsch: als Checkliste, nach Bereichen im Laden geordnet, gleiche Zutaten zusammengezählt, mit Mengen, wo sie drinstehen.',
  vergleich: 'Hier sind Funken, die ich beim Surfen gesammelt habe (Produkte, Angebote oder Optionen). Vergleiche sie auf Deutsch in einer übersichtlichen Tabelle mit den wichtigsten Merkmalen (z. B. Preis, Vor- und Nachteile) und gib am Ende eine klare Empfehlung mit kurzer Begründung.',
  fragen: 'Hier sind Funken, die ich beim Surfen gesammelt habe. Ich habe eine Frage dazu.'
};
async function funkenKi(was, thema) {
  const f = aktuellesF;
  if (!f || f.privat || !f.ki || !FUNKEN_AUFTRAEGE[was]) return;
  const liste = funkenDerBuehne(bereich).filter((x) => typeof thema !== 'string' || x.thema === thema);
  if (!liste.length) return;
  if (!f.ki.offen) kiSchalten(true);
  const senden = was !== 'fragen';
  const themaName = typeof thema === 'string' && thema ? ((funkenThemen.find((t) => t.id === thema) || {}).name || '') : '';
  // Mit Glimm-Konnektor holt Claude sich die Funken selbst (funken_liste), sonst kommt die Liste mit
  const text = kiKonnektorBereit(f)
    ? FUNKEN_AUFTRAEGE[was].replace(/^Hier sind Funken, die ich beim Surfen gesammelt habe/, 'Hol dir meine Funken aus Glimm (funken_liste' + (themaName ? ', nur Thema „' + themaName + '“' : '') + '). Das sind Dinge, die ich beim Surfen gesammelt habe') + (senden ? '' : ' ')
    : FUNKEN_AUFTRAEGE[was] + '\n\n' + funkenText(liste) + (senden ? '' : '\n\n');
  nimm(f);
  await ki.gib(f, text, senden);
}
ipcMain.on('funke', (ereignis, d) => {
  const tab = tabVonInhalt(ereignis.sender.id);
  if (!tab || !ereignis.senderFrame || ereignis.senderFrame.parent) return;
  const f = fensterVon(tab);
  if (!f) return;
  nimm(f);
  funkeSammeln(tab, d);
});
ipcMain.handle('funke-info', (ereignis) => {
  const tab = tabVonInhalt(ereignis.sender.id);
  return { an: !!(tab && !tab.privat && !tab.intern && einst.funkenAn), halten: einst.funkenHalten !== false };
});

/* ---------- Bühnen anlegen, ändern, löschen ---------- */
function pruefeBuehnen(liste) {
  const ids = new Set(['privat']);
  return liste.filter((b) => b && typeof b.id === 'string' && /^b[0-9a-z]{1,12}$/.test(b.id) && !ids.has(b.id) && ids.add(b.id)).slice(0, MAX_BUEHNEN - 1).map((b) => ({
    id: b.id,
    name: String(b.name || 'Bühne').trim().slice(0, 30) || 'Bühne',
    design: DESIGN_FARBE[b.design] ? b.design : 'daemmerung',
    eigeneFarbe: /^#[0-9a-f]{6}$/i.test(String(b.eigeneFarbe || '')) ? b.eigeneFarbe : '#2B3A4A',
    apps: Array.isArray(b.apps) ? b.apps.map((f) => f && favorit(f.name, f.url)).filter(Boolean).slice(0, 16) : [],
    favoriten: Array.isArray(b.favoriten) ? b.favoriten.map((f) => f && favorit(f.name, f.url)).filter(Boolean).slice(0, 24) : [],
    eigeneLogins: b.eigeneLogins === true,
    zeit: Number(b.zeit) || 0
  }));
}
function buehneNeu(d) {
  if (einst.buehnen.length >= MAX_BUEHNEN - 1 || aktuellesF.privat) return;
  const id = 'b' + Date.now().toString(36).slice(-7) + Math.floor(Math.random() * 36).toString(36);
  const quelle = B(bereich);
  const b = {
    id: id,
    name: String(d.name || '').trim().slice(0, 30) || 'Neue Bühne',
    design: DESIGN_FARBE[d.design] ? d.design : quelle.design,
    eigeneFarbe: quelle.eigeneFarbe,
    // Apps: die der aktuellen Bühne als Anfang, oder gar keine
    apps: d.leer ? [] : (quelle.apps || []).map((a) => ({ name: a.name, url: a.url })),
    favoriten: d.leer ? [] : (quelle.favoriten || []).map((a) => ({ name: a.name, url: a.url })),
    eigeneLogins: d.eigeneLogins === true,
    zeit: Date.now()
  };
  einst.buehnen.push(b);
  farben[id] = FARBMUSTER.test(String(d.farbe || '')) ? d.farbe : '#8FB8FF';
  wechsleBereich(id);
  meldeZustand(); merke();
}
function buehneWeg(id) {
  if (id === 'privat' || !gibtBuehne(id)) return;
  // Fenster, die gerade diese Bühne zeigen, gehen zurück auf die erste
  alleFenster(() => { if (bereich === id) wechsleBereich('privat'); });
  alleFenster(() => { reihenfolge.filter((t) => tabs.get(t).bereich === id).forEach((t) => schliesse(t)); });
  einst.buehnen = einst.buehnen.filter((b) => b.id !== id);
  funkenListe = funkenListe.filter((g) => g.bereich !== id);
  funkenThemen = funkenThemen.filter((t) => t.bereich !== id);
  delete funkenZiel[id];
  delete farben[id];
  delete zuletztAktiv[id];
  meldeZustand(); merke();
}

function nachbar(schritt) {
  const liste = reihenfolge.filter((t) => tabs.get(t).bereich === bereich);
  if (liste.length < 2) return;
  const i = liste.indexOf(aktiv);
  waehle(liste[(i + schritt + liste.length) % liste.length]);
}

/* ---------- Geteilte Ansicht: zwei Tabs nebeneinander ----------
   tab.partner zeigt auf den anderen Tab (in beide Richtungen), tab.anteil (bei beiden gleich) ist der
   Anteil der linken Seite an der Breite. Links ist, wer in der Reihenfolge vorne steht; die beiden stehen
   in der Tableiste immer nebeneinander. aktiv ist die Seite mit dem Fokus, die Adresszeile zeigt sie.
   Eine Seite darf die Startseite sein: dort zeichnet die Oberfläche „Was kommt daneben?“. */
const TEIL_MIN = 0.2;
const TEIL_MAX = 0.8;
const MAX_PAARE = 12;
function partnerVon(tab) {
  if (!tab || !tab.partner) return null;
  const p = tabs.get(tab.partner);
  if (!p || p.partner !== tab.id || p.fenster !== tab.fenster || p.bereich !== tab.bereich) return null;
  return p;
}
// { links, rechts } oder null
function paarVon(tab) {
  const p = partnerVon(tab);
  if (!p) return null;
  const f = fensterVon(tab);
  const r = f === aktuellesF ? reihenfolge : (f ? f.reihenfolge : []);
  return r.indexOf(tab.id) < r.indexOf(p.id) ? { links: tab, rechts: p } : { links: p, rechts: tab };
}
// Paare stehen in der Tableiste immer direkt nebeneinander (nach dem Ziehen wieder zusammenrücken)
function paareZusammen() {
  const gesehen = new Set();
  reihenfolge.slice().forEach((id) => {
    const t = tabs.get(id);
    const p = partnerVon(t);
    if (!p || gesehen.has(id)) return;
    gesehen.add(id); gesehen.add(p.id);
    reihenfolge = reihenfolge.filter((x) => x !== p.id);
    reihenfolge.splice(reihenfolge.indexOf(id) + 1, 0, p.id);
  });
}
// Teilung lösen. Die andere Seite verschwindet aus dem Bild, bleibt aber als Tab offen.
function entkoppeln(tab) {
  const p = partnerVon(tab);
  if (tab) tab.partner = null;
  if (!p) return null;
  p.partner = null;
  if (p.id !== aktiv) { if (p.intern) p.view.setVisible(false); else parke(p); }
  return p;
}
function darfTeilen(t) { return !!t && (!t.intern || t.intern === 'start'); }
// a links, b rechts. fokus: welche Seite danach aktiv ist
function koppeln(a, b, fokus) {
  if (!a || !b || a === b || a.fenster !== b.fenster || a.bereich !== b.bereich || a.privat !== b.privat) return false;
  if (!darfTeilen(a) || !darfTeilen(b) || (a.intern && b.intern)) return false;
  const leer = [];
  [a, b].forEach((t) => {
    const alt = partnerVon(t);
    if (alt && alt !== a && alt !== b) { entkoppeln(t); if (alt.intern === 'start') leer.push(alt); }
  });
  a.partner = b.id; b.partner = a.id;
  a.anteil = b.anteil = 0.5;
  reihenfolge = reihenfolge.filter((x) => x !== b.id);
  reihenfolge.splice(reihenfolge.indexOf(a.id) + 1, 0, b.id);
  waehle((fokus || b).id);
  // Leere „Was kommt daneben?“-Seiten, die dabei übrig bleiben, braucht niemand mehr
  leer.forEach((t) => { if (tabs.has(t.id) && t.id !== aktiv && !partnerVon(t)) schliesse(t.id); });
  return true;
}
// Neben dem Tab eine neue Seite aufmachen: mit Adresse direkt, sonst „Was kommt daneben?“
function teileMit(tab, adresse, fokusBleibt) {
  if (!darfTeilen(tab) || (tab.intern && !adresse)) return false;
  const p = partnerVon(tab);
  if (p) {
    // Schon geteilt: die andere Seite zeigt die neue Adresse
    if (adresse) { lade(p, adresse); if (!fokusBleibt) waehle(p.id); ordneAn(); meldeZustand(); merke(); }
    return true;
  }
  const neu = neuerTab(adresse || START, { bereich: tab.bereich, aktivieren: false });
  return koppeln(tab, neu, fokusBleibt ? tab : neu);
}
function teilungAufheben(tabArg) {
  const tab = tabArg || tabs.get(aktiv);
  const p = partnerVon(tab);
  if (!p) return;
  entkoppeln(tab);
  // Eine noch leere „Was kommt daneben?“-Seite fällt weg
  const leer = p.intern === 'start' ? p : (tab.intern === 'start' ? tab : null);
  const bleibt = leer === tab ? p : tab;
  if (aktiv !== bleibt.id && (aktiv === tab.id || aktiv === p.id)) waehle(bleibt.id);
  if (leer) schliesse(leer.id);
  ordneAn(); meldeZustand(); merke();
}
// Eine Seite des Paars durch einen anderen offenen Tab ersetzen (Wahl in „Was kommt daneben?“)
function seiteErsetzen(alt, neu) {
  const p = partnerVon(alt);
  if (!p || !neu || neu === p || neu === alt) return;
  const links = paarVon(alt).links === p;
  entkoppeln(alt);
  if (links) koppeln(p, neu, neu); else koppeln(neu, p, neu);
  if (alt.intern === 'start' && tabs.has(alt.id) && !partnerVon(alt)) schliesse(alt.id);
}
function teilRahmen(paar, s) {
  const a = Math.min(TEIL_MAX, Math.max(TEIL_MIN, paar.links.anteil || 0.5));
  const lb = Math.round((s.b - RAND) * a);
  return {
    links: { x: s.x, y: s.y, width: lb, height: s.h },
    rechts: { x: s.x + lb + RAND, y: s.y, width: Math.max(100, s.b - RAND - lb), height: s.h }
  };
}
function ordnePaar(paar) {
  const r = teilRahmen(paar, seitenRahmen());
  const verdeckt = uebersicht || ueberlagert;
  [['links', paar.links], ['rechts', paar.rechts]].forEach(([seite, t]) => {
    if (verdeckt || t.intern || t.fehler || t.schlafend) { if (t.intern || t.schlafend) t.view.setVisible(false); else parke(t); return; }
    clearTimeout(t.parkTimer);
    if (typeof t.view.setBorderRadius === 'function') t.view.setBorderRadius(ECKE);
    t.view.setBounds(r[seite]);
    t.view.setVisible(true);
  });
}
// Für die Oberfläche: das sichtbare Paar mit den Rahmen beider Seiten (Fensterkoordinaten)
function teilungStand() {
  const t = tabs.get(aktiv);
  const paar = t && vollbildTab === null && fenster ? paarVon(t) : null;
  if (!paar) return null;
  return { links: paar.links.id, rechts: paar.rechts.id, anteil: paar.links.anteil || 0.5, rahmen: teilRahmen(paar, seitenRahmen()) };
}
// Gemerkte Paare: zwei Adressen, die man mit einem Klick wieder nebeneinander öffnet (wird mit Sync abgeglichen)
function pruefePaare(liste) {
  if (!Array.isArray(liste)) return [];
  const seite = (x) => (x && typeof x === 'object' ? favorit(x.name, x.url) : null);
  return liste.map((p) => {
    const a = seite(p && p.a), b = seite(p && p.b);
    return a && b ? { id: /^[a-z0-9]{4,16}$/i.test(String(p.id || '')) ? p.id : crypto.randomBytes(4).toString('hex'), a: a, b: b } : null;
  }).filter(Boolean).slice(0, MAX_PAARE);
}
function paarMerken() {
  const paar = paarVon(tabs.get(aktiv));
  if (!paar || ![paar.links, paar.rechts].every((t) => !t.intern && !t.fehler && /^https?:/i.test(t.url))) return false;
  // Kurzer Name: Titel bis zum ersten „ – “ oder „ | “ (meist steht dahinter nur der Seitenname)
  const kurz = (t) => { const k = String(t.titel || '').split(/\s[–—|·-]\s/)[0].trim(); return k.length > 24 ? k.slice(0, 23) + '…' : k || hostVon(t.url).replace(/^www\./, ''); };
  const neu = { a: favorit(kurz(paar.links), paar.links.url), b: favorit(kurz(paar.rechts), paar.rechts.url) };
  if (!neu.a || !neu.b) return false;
  einst.paare = einst.paare.filter((x) => !(gleicheUrl(x.a.url, neu.a.url) && gleicheUrl(x.b.url, neu.b.url)));
  einst.paare.unshift({ id: crypto.randomBytes(4).toString('hex'), a: neu.a, b: neu.b });
  einst.paare = einst.paare.slice(0, MAX_PAARE);
  meldeZustand(); merke();
  return true;
}
function paarOeffnen(id) {
  const g = einst.paare.find((x) => x.id === id);
  if (!g) return;
  const a = neuerTab(g.a.url, { bereich: bereich, aktivieren: false });
  const b = neuerTab(g.b.url, { bereich: bereich, aktivieren: false });
  koppeln(a, b, a);
}

/* ---------- Anordnung: wo liegt die Webseite im Fenster ---------- */

// Muss zu den Maßen in app.css passen (#apps-Breite, Höhe von #leiste und #zeile)
function rahmen() {
  const l = einst.layout;
  const seitlich = l.tabs === 'seitlich';
  const leiste = seitlich ? 252 : (l.breite === 'breit' ? 196 : LINKS);
  const y = seitlich ? 54 : OBEN;
  return { leiste: leiste, y: y, x: l.seite === 'rechts' ? RAND : leiste, ki: (kiSichtbar() ? ki.breite() + RAND : 0) + (funkenSichtbar() ? FUNKEN_BREITE + RAND : 0) };
}

/* ---------- KI-Seite (ki.js) ----------
   Liegt rechts neben der Webseite (bei Leiste rechts zwischen Webseite und Leiste).
   Nicht in privaten Fenstern, nicht in der Einrichtung, nicht im Vollbild. */
function kiSichtbar() {
  const f = aktuellesF;
  if (!f || !f.ki || f.privat || !f.ki.offen || vollbildTab !== null || !fenster) return false;
  const t = tabs.get(aktiv);
  return !(t && t.intern === 'willkommen' && !uebersicht);
}
function kiRahmen() {
  const [breite, hoehe] = fenster.getContentSize();
  const r = rahmen();
  const seiteB = Math.max(100, breite - r.leiste - RAND - r.ki);
  return { x: r.x + seiteB + RAND, y: r.y, width: ki.breite(), height: Math.max(100, hoehe - r.y - RAND) };
}
function ordneKi() {
  const f = aktuellesF;
  if (!f || !f.ki) return;
  ki.ordne(f, kiSichtbar() && !ueberlagert ? kiRahmen() : null);
}
function kiSchalten(an) {
  const f = aktuellesF;
  if (!f || f.privat || !f.ki) return;
  f.ki.offen = typeof an === 'boolean' ? an : !f.ki.offen;
  einst.ki.offen = f.ki.offen;
  ordneAn(); meldeZustand(); merke();
}
// Inhalt des aktiven Tabs lesen (nur normale Webseiten, nie private Fenster)
const SEITE_JS = `(() => {
  const auswahl = String(getSelection() || '').trim();
  const wurzel = document.querySelector('article, main, [role="main"]') || document.body;
  let text = (wurzel ? wurzel.innerText : '').replace(/\\n{3,}/g, '\\n\\n').trim();
  if (text.length < 400 && document.body) text = document.body.innerText.replace(/\\n{3,}/g, '\\n\\n').trim();
  return { titel: document.title, url: location.href, auswahl: auswahl.slice(0, 8000), text: text.slice(0, 30000) };
})()`;
async function seiteFuerKi(tab) {
  if (!tab || tab.privat || tab.intern || tab.schlafend || tab.fehler) return null;
  try { return await tab.view.webContents.executeJavaScript(SEITE_JS); } catch (e) { return null; }
}
// Auftrag an die KI: was = zusammenfassen | seite | erklaeren | fragen | uebersetzen | frage (Text direkt senden)
async function kiAuftrag(was, auswahlText, tabArg) {
  const f = aktuellesF;
  if (!f || f.privat || !f.ki) return;
  const tab = tabArg || tabs.get(aktiv);
  const k = ki.kiVon(f.ki.wahl);
  if (!f.ki.offen) kiSchalten(true);
  let text = '';
  let senden = true;
  // Claude mit Glimm-Konnektor: nur ein kurzer Auftrag, den Inhalt holt sich Claude selbst
  const kurz = kiKonnektorBereit(f) ? kiKurzAuftrag(f, was, auswahlText, tab) : null;
  if (kurz) { nimm(f); await ki.gib(f, kurz.text, kurz.senden); return; }
  if (was === 'vergleichen') {
    // Geteilte Ansicht: beide Seiten lesen und vergleichen lassen
    const paar = paarVon(tab);
    const [s1, s2] = paar ? await Promise.all([seiteFuerKi(paar.links), seiteFuerKi(paar.rechts)]) : [null, null];
    if (!s1 || !s2 || !s1.text || !s2.text) { nimm(f); ki.melde(f, 'Zum Vergleichen müssen beide Seiten normale Webseiten sein.', 6000); return; }
    const teil = (n, x) => 'Seite ' + n + ' – Titel: ' + x.titel + '\nAdresse: ' + x.url + '\n---\n' + x.text.slice(0, 14000) + '\n---';
    text = 'Vergleiche diese zwei Webseiten auf Deutsch: erst je ein Satz, worum es geht, dann Gemeinsamkeiten und Unterschiede als kurze Liste und zum Schluss, was wofür besser passt.\n\n' + teil(1, s1) + '\n\n' + teil(2, s2);
  } else if (was === 'zusammenfassen' || was === 'seite') {
    const s = await seiteFuerKi(tab);
    if (!s || !s.text) { nimm(f); ki.melde(f, 'Diese Seite kann ' + k.name + ' nicht lesen. Öffne eine normale Webseite.', 6000); return; }
    const kopf = 'Titel: ' + s.titel + '\nAdresse: ' + s.url + '\n\n---\n' + s.text + '\n---';
    if (was === 'zusammenfassen') text = 'Fasse diese Webseite kurz auf Deutsch zusammen: erst ein Satz, worum es geht, dann die wichtigsten Punkte als Liste.\n\n' + kopf;
    else { text = 'Das ist die Webseite, die ich gerade offen habe. Ich habe eine Frage dazu.\n\n' + kopf + '\n\n'; senden = false; }
  } else {
    const a = String(auswahlText || '').trim().slice(0, 8000);
    if (!a) return;
    const herkunft = tab && !tab.intern ? ' (von ' + (hostVon(tab.url) || 'einer Webseite') + ')' : '';
    if (was === 'erklaeren') text = 'Erkläre mir diesen Text' + herkunft + ' einfach und kurz auf Deutsch:\n\n„' + a + '“';
    else if (was === 'frage') text = a;
    else if (was === 'uebersetzen') text = 'Übersetze diesen Text ins Deutsche. Ist er schon Deutsch, dann ins Englische. Nur die Übersetzung:\n\n' + a;
    else { text = 'Zu diesem Text' + herkunft + ':\n\n„' + a + '“\n\n'; senden = false; }
  }
  nimm(f);
  await ki.gib(f, text, senden);
}
/* ---------- KI-Seite + Glimm-Konnektor ----------
   Ist der Glimm-Konnektor in claude.ai eingetragen (über die Glimm-Brücke, fern.js), liest Claude
   die offene Seite und die Funken selbst. Dann schickt Glimm nur kurze Aufträge statt eingefügter Texte.
   „Eingerichtet“ merkt sich Glimm, sobald zum ersten Mal ein Werkzeug-Aufruf über die Brücke kam. */
function kiKonnektorAn() { return !!(einst.konnektor && einst.konnektorFern); }
function kiKonnektorBereit(f) {
  if (!f || f.privat || !f.ki || f.ki.wahl !== 'claude' || !kiKonnektorAn() || !einst.ki.konnektorOk) return false;
  const s = fern.stand().status;
  return s === 'verbunden' || s === 'verbindet';
}
function kiKonnektorStand(f) {
  const claude = !!(f && f.ki && f.ki.wahl === 'claude' && !f.privat);
  const fs2 = fern.stand();
  return {
    an: kiKonnektorAn(), ok: !!einst.ki.konnektorOk, bereit: kiKonnektorBereit(f), status: fs2.status, fehler: fs2.fehler || '',
    einrichtung: !!(claude && f.ki.einrichtung),
    hinweis: !!(claude && !f.ki.einrichtung && !einst.ki.hinweisWeg && !(einst.ki.konnektorOk && kiKonnektorAn())),
    meldung: (f && f.ki && f.ki.einrichtMeldung) || ''
  };
}
// Zusätzlicher Platz unter dem Kopf der KI-Seite (Anleitung bzw. Hinweis), muss zu app.css passen
function kiZusatz(f) {
  const s = kiKonnektorStand(f);
  return s.einrichtung ? KI_ANLEITUNG_H : (s.hinweis ? KI_HINWEIS_H : 0);
}
const KI_ANLEITUNG_H = 184;
const KI_HINWEIS_H = 44;
function kiKurzAuftrag(f, was, auswahlText, tab) {
  const a = String(auswahlText || '').trim().slice(0, 8000);
  const webseite = !!(tab && !tab.intern && !tab.fehler);
  if (was === 'zusammenfassen') return { text: 'Fass die Seite zusammen, die ich gerade in Glimm offen habe (aktuelle_seite): erst ein Satz, worum es geht, dann die wichtigsten Punkte als Liste.', senden: true };
  if (was === 'seite') return { text: 'Schau dir die Seite an, die ich gerade in Glimm offen habe (aktuelle_seite). Meine Frage: ', senden: false };
  if (was === 'vergleichen') {
    const paar = paarVon(tab);
    if (!paar) return null;
    return { text: 'Ich habe in Glimm zwei Seiten nebeneinander offen: Tab ' + paar.links.id + ' und Tab ' + paar.rechts.id + '. Lies beide mit seite_lesen und vergleiche sie: erst je ein Satz, worum es geht, dann Gemeinsamkeiten und Unterschiede als kurze Liste und zum Schluss, was wofür besser passt.', senden: true };
  }
  if (was === 'frage' && a) return { text: a + (webseite && tab.titel ? '\n\n(Gerade offen in Glimm: „' + tab.titel.slice(0, 120) + '“)' : ''), senden: true };
  return null;   // Erklären, Übersetzen, Fragen zu markiertem Text: der kurze Text geht wie bisher direkt mit
}
function kiEinrichten(was) {
  const f = aktuellesF;
  if (!f || f.privat || !f.ki) return;
  if (was === 'start') {
    if (!einst.konnektorFern) einst.konnektorFern = true;
    if (!einst.konnektor) konnektorSchalten(true); else fernSchalten();
    f.ki.wahl = 'claude';
    f.ki.einrichtung = true;
    f.ki.einrichtMeldung = 'Adresse ist kopiert.';
    clipboard.writeText(fern.stand().adresse);
    if (!f.ki.offen) kiSchalten(true);
    ki.view(f, 'claude').webContents.loadURL(process.env.GLIMM_TEST && process.env.GLIMM_KI_URL ? process.env.GLIMM_KI_URL + '?ki=claude&einrichten=1' : 'https://claude.ai/settings/connectors').catch(() => {});
    merke();
  } else if (was === 'adresse') {
    clipboard.writeText(fern.stand().adresse);
    f.ki.einrichtMeldung = 'Adresse ist kopiert.';
  } else if (was === 'schluessel') {
    clipboard.writeText(konnektorDaten().fern.claude);
    f.ki.einrichtMeldung = 'Schlüssel ist kopiert. Nicht weitergeben.';
  } else if (was === 'testen') {
    f.ki.einrichtMeldung = 'Test läuft: Claude soll deine Seite nennen …';
    ki.zeigeStart(f, 'claude');
    setTimeout(() => { if (!fensterListe.has(f.id)) return; nimm(f); ki.gib(f, 'Kurzer Test für den Glimm-Konnektor: Welche Seite habe ich gerade in Glimm offen? Nutz dafür aktuelle_seite und antworte in einem Satz.', true); }, 600);
  } else if (was === 'zu') {
    f.ki.einrichtung = false;
    f.ki.einrichtMeldung = '';
  } else if (was === 'hinweisWeg') {
    einst.ki.hinweisWeg = true;
    merke();
  }
  ordneAn(); meldeZustand();
}
// Erster Werkzeug-Aufruf über die Brücke: Konnektor gilt als eingerichtet
function kiKonnektorGesehen() {
  const z = konnektor.stand().zuletztFern;
  if (!z || einst.ki.konnektorOk) return;
  einst.ki.konnektorOk = true;
  alleFenster((f) => { if (f.ki && f.ki.einrichtung) { f.ki.einrichtung = false; f.ki.einrichtMeldung = ''; ki.melde(f, 'Verbunden: Claude sieht jetzt, was du in Glimm liest.', 7000); } });
  alleFenster(() => ordneAn());
  merke();
}
function kiMenue(x, y) {
  const f = aktuellesF;
  if (!f || !f.ki) return;
  const k = ki.kiVon(f.ki.wahl);
  oeffneMenue(x, y, [
    { text: 'Neuer Chat', sym: 'plus', tu: () => { nimm(f); ki.zeigeStart(f, f.ki.wahl); ordneAn(); meldeZustand(); } },
    { text: k.name + ' in neuem Tab öffnen', sym: 'tabneu', tu: () => { nimm(f); neuerTab(ki.adresse(k)); } },
    { text: 'Neu laden', sym: 'neu', tu: () => { const v = f.ki.views[f.ki.wahl]; if (v) v.webContents.reload(); } },
    '-',
    ...Object.keys(ki.BREITEN).map((b) => ({ text: 'Breite: ' + { schmal: 'Schmal', mittel: 'Mittel', breit: 'Breit' }[b], sym: einst.ki.breite === b ? 'haken' : 'leiste', tu: () => { einst.ki.breite = b; alleFenster(() => ordneAn()); meldeZustand(); merke(); } })),
    '-',
    { text: 'KI-Einstellungen', sym: 'zahnrad', tu: () => { nimm(f); f.win.webContents.send('springe', 'ki'); oeffneSeite('einstellungen'); } },
    { text: 'KI-Seite schließen', sym: 'x', kuerzel: 'Strg+Umschalt+K', tu: () => { nimm(f); kiSchalten(false); } }
  ]);
}
function popupOptionen(f) {
  return {
    parent: f.win, width: 520, height: 680, autoHideMenuBar: true,
    backgroundColor: '#FFFFFF', title: 'Glimm',
    icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
  };
}
let kiOrdnenTimer = null;
const ki = erstelleKi({
  einst: () => einst.ki,
  sitzung: () => sitzungFuer(sitzungsName(bereich)),
  hintergrund: () => designHintergrund(),
  nachOben: (f) => schwebeNachOben(f),
  kennung: (wc, url) => { try { wc.setUserAgent(googleAnmeldung.kennungFuer(url, app.userAgentFallback)); } catch (e) { /* egal */ } },
  kuerzel: (f, eingabe) => { nimm(f); return kuerzel(eingabe); },
  neuerTab: (f, url) => { if (!fensterListe.has(f.id)) return; nimm(f); if (erlaubteAdresse(url)) neuerTab(url); },
  popup: (f) => popupOptionen(f),
  menue: (f, x, y, punkte) => { nimm(f); oeffneMenue(x, y, punkte); },
  taste: (t) => tastenText(t),
  gemeldet: (neuOrdnen) => {
    if (neuOrdnen && !kiOrdnenTimer) kiOrdnenTimer = setTimeout(() => { kiOrdnenTimer = null; alleFenster(() => ordneAn()); }, 0);
    meldeZustand();
  },
  testUrl: () => (process.env.GLIMM_TEST ? process.env.GLIMM_KI_URL || '' : ''),
  zusatz: (f) => kiZusatz(f)
});

// Ein Tab, der gerade nicht zu sehen sein soll, wird erst ein paar Sekunden aus dem Bild
// geschoben statt versteckt. So zeichnet Chromium ihn weiter und beim schnellen Hin- und
// Herwechseln ist er sofort da. Erst danach wird er wirklich versteckt (spart Leistung).
function parke(tab) {
  if (!tab || !tab.view) return;
  const b = tab.view.getBounds();
  if (b.x > -10000) tab.view.setBounds({ x: -20000, y: b.y, width: Math.max(100, b.width), height: Math.max(100, b.height) });
  clearTimeout(tab.parkTimer);
  tab.parkTimer = setTimeout(() => {
    const f = fensterVon(tab);
    if (!f || !tabs.has(tab.id)) return;
    // Noch (oder wieder) im Bild, z. B. als zweite Seite der geteilten Ansicht: stehen lassen
    if (tab.view.getBounds().x <= -10000) tab.view.setVisible(false);
  }, 6000);
}

function ordneAn() {
  if (!fenster) return;
  stelleAmpel(fenster);
  ordneKi();
  const tab = tabs.get(aktiv);
  if (!tab) return;
  const paar = vollbildTab === null ? paarVon(tab) : null;
  if (paar) { ordnePaar(paar); return; }
  // Vollbild-Video aus einer geteilten Ansicht: die andere Seite aus dem Weg nehmen
  const p = partnerVon(tab);
  if (p) { if (p.intern) p.view.setVisible(false); else parke(p); }
  const [breite, hoehe] = fenster.getContentSize();
  const verdeckt = uebersicht || ueberlagert || tab.intern || tab.fehler || tab.schlafend;
  if (verdeckt) { if (tab.intern || tab.schlafend) tab.view.setVisible(false); else parke(tab); return; }
  clearTimeout(tab.parkTimer);
  if (vollbildTab === tab.id) {
    if (typeof tab.view.setBorderRadius === 'function') tab.view.setBorderRadius(0);
    tab.view.setBounds({ x: 0, y: 0, width: breite, height: hoehe });
  } else {
    if (typeof tab.view.setBorderRadius === 'function') tab.view.setBorderRadius(ECKE);
    const extra = 0;   // Abfragen und Suche liegen jetzt schwebend über der Seite
    const r = rahmen();
    tab.view.setBounds({
      x: r.x,
      y: r.y + extra,
      width: Math.max(100, breite - r.leiste - RAND - r.ki),
      height: Math.max(100, hoehe - r.y - extra - RAND)
    });
  }
  tab.view.setVisible(true);
}

/* ---------- Vorschaubilder für die Tab-Übersicht ---------- */

async function vorschau(tab, frisch) {
  const f = fensterVon(tab);
  if (!f) return;
  // Bild ist noch aktuell: nicht nochmal holen (Bildschirmfoto kostet Zeit)
  if (!frisch && tab.vorschauZeit && Date.now() - tab.vorschauZeit < 8000 && tab.vorschauUrl === tab.url) return;
  nimm(f);
  if (!fenster || !tab || tab.id !== aktiv || uebersicht || tab.intern || tab.fehler) return;
  const win = fenster;
  try {
    const bild = await tab.view.webContents.capturePage();
    if (bild.isEmpty()) return;
    const klein = bild.resize({ width: 440, quality: 'good' });
    const daten = 'data:image/jpeg;base64,' + klein.toJPEG(72).toString('base64');
    tab.vorschauZeit = Date.now();
    tab.vorschauUrl = tab.url;
    if (win && !win.isDestroyed()) win.webContents.send('vorschau', { id: tab.id, bild: daten });
  } catch (e) { /* Vorschau ist nicht wichtig genug für eine Fehlermeldung */ }
}

async function zeigeUebersicht(an) {
  const f = aktuellesF;
  if (an && !uebersicht) await vorschau(tabs.get(aktiv));
  if (!f || !fensterListe.has(f.id)) return;
  nimm(f);
  uebersicht = !!an;
  ordneAn();
  meldeZustand();
  if (uebersicht) fenster.webContents.focus();
}

/* ---------- Zustand an die Oberfläche melden ---------- */

function zustand() {
  return {
    bereich: bereich,
    bereiche: buehnen().map((b) => ({ id: b.id, name: b.name, farbe: farben[b.id] || ERSTE_BUEHNE.farbe, design: B(b.id).design, eigeneFarbe: B(b.id).eigeneFarbe, eigeneLogins: !!b.eigeneLogins, tabs: [...tabs.values()].filter((t) => t.bereich === b.id && !t.privat).length })),
    funken: aktuellesF && aktuellesF.privat ? 0 : funkenDerBuehne(bereich).length,
    funkenStand: funkenStand + ':' + bereich,
    funkenLeiste: { offen: funkenSichtbar(), breite: FUNKEN_BREITE },
    aktiv: aktiv,
    uebersicht: uebersicht,
    ueberlagert: ueberlagert,
    vollbild: vollbildTab !== null,
    maximiert: fenster ? fenster.isMaximized() : false,
    mac: MAC,
    fensterVoll: fenster ? fenster.isFullScreen() : false,
    privat: !!(aktuellesF && aktuellesF.privat),
    laden: (() => { const t = tabs.get(aktiv); return !!(t && t.laedt && !t.intern); })(),
    blockerAn: blockerAn,
    geschlossen: geschlossen,
    einst: { suche: einst.suche, wiederherstellen: einst.wiederherstellen, favoriten: B(bereich).favoriten, lesezeichen: einst.lesezeichen, ordner: einst.ordner, design: B(bereich).design, animationen: einst.animationen, autoUpdate: einst.autoUpdate, layout: einst.layout, apps: B(bereich).apps || [], eigeneFarbe: B(bereich).eigeneFarbe, eingerichtet: einst.eingerichtet, passwoerter: einst.passwoerter, passkeysGlimm: einst.passkeysGlimm, absturzberichte: einst.absturzberichte, konnektor: einst.konnektor, konnektorFern: einst.konnektorFern, konnektorAus: einst.konnektorAus, paare: einst.paare, funkenAn: einst.funkenAn, funkenHalten: einst.funkenHalten, funkenOffen: einst.funkenOffen, buehneName: einst.buehneName || ERSTE_BUEHNE.name, ki: einst.ki, start: einst.start, schlafen: einst.schlafen, pip: einst.pip, lesen: einst.lesen, tipps: { an: einst.tipps.an } },
    schlaf: schlafStand(),
    wetter: einst.start.wetter ? wetterStand : null,
    teilung: uebersicht ? null : teilungStand(),
    konnektor: konnektorStand(),
    ki: Object.assign(ki.stand(aktuellesF, kiSichtbar()), { konnektor: kiKonnektorStand(aktuellesF) }),
    sync: sync.stand(),
    konto: kontoStand(),
    erw: erwStand(),
    claudeAktiv: !!(einst.konnektor && aktuellesF && !aktuellesF.privat && Date.now() - (aktuellesF.claudeZeit || 0) < CLAUDE_ANZEIGE),
    pw: { moeglich: pwMoeglich(), liste: pwLaden().map((x) => ({ host: hostVon(x.origin), user: x.user })) },
    pk: pkLaden().map((x) => ({ id: x.id, rp: x.rpId, name: x.name || x.anzeige || '', zeit: x.zeit, zuletzt: x.zuletzt || 0 })),
    update: update.stand(),
    suchmaschinen: Object.keys(SUCHMASCHINEN).map((k) => ({ id: k, name: SUCHMASCHINEN[k].name })),
    downloads: downloads.slice(0, 60),
    downloadOrdner: app.getPath('downloads'),
    verlauf: reihenfolge.some((id) => tabs.get(id).intern === 'verlauf') ? verlaufListe.slice(0, 500) : null,
    info: { version: app.getVersion(), chrome: process.versions.chrome, electron: process.versions.electron },
    schutz: schutz.stand(),
    tabs: reihenfolge.map((id) => {
      const t = tabs.get(id);
      const v = t.intern || t.schlafend ? { zurueck: false, vor: false } : verlauf(t.view.webContents);
      return {
        id: t.id, bereich: t.bereich, titel: t.titel, url: t.intern === 'start' ? '' : t.url, symbol: t.symbol, partner: (partnerVon(t) || {}).id || 0,
        laedt: t.laedt, ton: t.ton, geblockt: t.geblockt, intern: t.intern, schlafend: t.schlafend,
        fehler: t.fehler, frage: t.frage ? t.frage.text : '', suche: t.suche, zurueck: v.zurueck, vor: v.vor,
        lesbar: t.lesbar, lesen: t.lesen, video: t.medien.video, pip: t.medien.pip, wach: !t.intern && hostWach(t.url)
      };
    })
  };
}

// Viele Ereignisse kommen kurz hintereinander, deshalb gebündelt senden.
function meldeZustand() {
  if (sendeTimer) return;
  sendeTimer = setTimeout(() => {
    sendeTimer = null;
    alleFenster((f) => { f.win.webContents.send('zustand', zustand()); meldeSchwebe(f); });
    logos.brauche([...einst.favoriten, ...(einst.apps || []), ...einst.buehnen.flatMap((b) => [...(b.apps || []), ...(b.favoriten || [])]), ...einst.lesezeichen].map((x) => x.url).concat(ki.KIS.map((k) => k.url)));
  }, 30);
}

/* ---------- Windows: Verknüpfungen zeigen nach einem Logo-Wechsel das neue Symbol ----------
   Windows merkt sich Symbole von Verknüpfungen in seinem Symbol-Speicher und zeigt nach einem Update oft
   weiter das alte. Einmal je Symbol-Stand: Desktop-, Startmenü- und Taskleisten-Verknüpfung auf die
   aktuelle Glimm.exe neu schreiben und den Symbol-Speicher auffrischen lassen (ie4uinit, ohne Adminrechte). */
const SYMBOL_STAND = 3;   // 3: Zeichen „Nova Flare“ (15.12. abends); 2: Glimm-Zeichen „Kohle“ (15.12.)
function windowsSymboleAuffrischen() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const merker = path.join(app.getPath('userData'), 'symbol-stand.txt');
  let stand = 0;
  try { stand = Number(fs.readFileSync(merker, 'utf8')) || 0; } catch (e) { stand = 0; }
  if (stand >= SYMBOL_STAND) return;
  const exe = process.execPath;
  const roaming = app.getPath('appData');
  const orte = [
    path.join(app.getPath('desktop'), 'Glimm.lnk'),
    path.join(roaming, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Glimm.lnk'),
    path.join(roaming, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar', 'Glimm.lnk')
  ];
  orte.forEach((lnk) => {
    try {
      if (!fs.existsSync(lnk)) return;
      const alt = shell.readShortcutLink(lnk);
      // Nur unsere eigenen Verknüpfungen anfassen (zeigen auf Glimm.exe)
      if (!/glimm\.exe$/i.test(String(alt.target || ''))) return;
      shell.writeShortcutLink(lnk, 'update', { target: exe, icon: exe, iconIndex: 0 });
    } catch (e) { /* egal, nächster Ort */ }
  });
  try { require('child_process').execFile('ie4uinit.exe', ['-show'], { windowsHide: true }, () => {}); } catch (e) { /* egal */ }
  try { fs.writeFileSync(merker, String(SYMBOL_STAND)); } catch (e) { /* nächstes Mal wieder */ }
}

/* ---------- Sitzung speichern und wiederherstellen ---------- */

function merke() {
  if (beendet) return;
  clearTimeout(speicherTimer);
  speicherTimer = setTimeout(speichere, 800);
  sync.anstossen();
}

function speichere() {
  sichere();
  const daten = {
    bereich: bereich,
    farben: farben,
    blockerAn: blockerAn,
    einst: einst,
    geschlossen: geschlossen,
    funken: funkenListe,
    funkenThemen: funkenThemen,
    funkenZiel: funkenZiel,
    wetter: wetterStand,
    fenster: [...fensterListe.values()].filter((f) => f.win && !f.win.isDestroyed() && !f.privat).map((f) => ({
      bounds: f.win.getNormalBounds(),
      max: f.win.isMaximized(),
      bereich: f.bereich,
      aktiv: f.reihenfolge.indexOf(f.aktiv),
      tabs: f.reihenfolge.filter((id) => tabs.has(id)).map((id, i, liste) => {
        const t = tabs.get(id);
        const p = partnerVon(t);
        // Geteilte Ansicht: Stelle des Partners in dieser Liste und Breite der linken Seite
        const paar = p ? { paar: liste.indexOf(p.id), anteil: t.anteil || 0.5 } : {};
        return Object.assign({ url: t.url, titel: t.titel, bereich: t.bereich }, paar);
      })
    }))
  };
  if (!daten.fenster.length) return;
  try {
    schutz.schreibe(sitzungsDatei(), JSON.stringify(daten));
  } catch (e) { /* beim nächsten Mal wieder versuchen */ }
}

function appsVorbereiten() {
  // beim ersten Start: die ersten acht Favoriten
  if (!Array.isArray(einst.apps)) einst.apps = einst.favoriten.slice(0, 8).map((f) => ({ name: f.name, url: f.url }));
  // Einmalig: Apps aus der Leiste fehlten auf der Startseite. Leiste und Startseite zeigen
  // jetzt dieselben Seiten, also fehlende Apps als Favoriten ergänzen.
  if (!einst.vereint) {
    einst.apps.forEach((a) => favoritDazu(a));
    einst.vereint = true;
  }
}
// Hinzufügen gilt für beide Orte: neue App kommt auch auf die Startseite und umgekehrt
function gleicheUrl(a, b) { return String(a).replace(/\/+$/, '').toLowerCase() === String(b).replace(/\/+$/, '').toLowerCase(); }
function favoritDazu(f, ziel) {
  const z = ziel || einst;
  if (f && z.favoriten.length < 24 && !z.favoriten.some((x) => gleicheUrl(x.url, f.url))) z.favoriten.push({ name: f.name, url: f.url });
}
function appDazu(f, ziel) {
  const z = ziel || einst;
  if (f && Array.isArray(z.apps) && z.apps.length < 16 && !z.apps.some((x) => gleicheUrl(x.url, f.url))) z.apps.push({ name: f.name, url: f.url });
}

function kiEinstLesen(k, mitOffen) {
  if (ki.kiVon(k.standard)) einst.ki.standard = k.standard;
  if (Array.isArray(k.zeigen)) einst.ki.zeigen = ki.KIS.map((x) => x.id).filter((id) => k.zeigen.includes(id));
  if (!einst.ki.zeigen.includes(einst.ki.standard)) einst.ki.zeigen.unshift(einst.ki.standard);
  if (ki.BREITEN[k.breite]) einst.ki.breite = k.breite;
  if (typeof k.menue === 'boolean') einst.ki.menue = k.menue;
  if (mitOffen && typeof k.offen === 'boolean') einst.ki.offen = k.offen;
  // Nur auf diesem PC: ob der Glimm-Konnektor in claude.ai schon einmal geantwortet hat
  if (mitOffen && typeof k.konnektorOk === 'boolean') einst.ki.konnektorOk = k.konnektorOk;
  if (mitOffen && typeof k.hinweisWeg === 'boolean') einst.ki.hinweisWeg = k.hinweisWeg;
}
function ladeSitzung() {
  ladeVerlauf();
  let daten = null;
  // Kaputte Datei (z. B. Absturz mitten im Schreiben): Sicherung vom letzten Start nehmen
  daten = schutz.liesJson(sitzungsDatei());
  if (daten && typeof daten === 'object') schutz.sichere(sitzungsDatei());
  else daten = null;
  if (daten && daten.einst) {
    if (Array.isArray(daten.einst.buehnen)) einst.buehnen = pruefeBuehnen(daten.einst.buehnen);
    if (typeof daten.einst.buehneName === 'string') einst.buehneName = daten.einst.buehneName.trim().slice(0, 30);
    if (typeof daten.einst.funkenAn === 'boolean') einst.funkenAn = daten.einst.funkenAn;
    if (typeof daten.einst.funkenHalten === 'boolean') einst.funkenHalten = daten.einst.funkenHalten;
    if (typeof daten.einst.funkenOffen === 'boolean') einst.funkenOffen = daten.einst.funkenOffen;
  }
  einst.buehnen.forEach((b) => { farben[b.id] = farben[b.id] || '#8FB8FF'; });
  if (daten && daten.farben) buehnen().forEach((b) => { if (FARBMUSTER.test(daten.farben[b.id] || '')) farben[b.id] = daten.farben[b.id]; });
  if (daten && Array.isArray(daten.funken)) funkenListe = pruefeFunken(daten.funken);
  if (daten && Array.isArray(daten.funkenThemen)) funkenThemen = pruefeThemen(daten.funkenThemen);
  if (daten && daten.funkenZiel && typeof daten.funkenZiel === 'object') Object.keys(daten.funkenZiel).forEach((b) => { if (themaGibt(daten.funkenZiel[b], b)) funkenZiel[b] = daten.funkenZiel[b]; });
  funkenListe.forEach((f) => { if (f.thema && !themaGibt(f.thema, f.bereich)) f.thema = ''; });
  if (daten && typeof daten.blockerAn === 'boolean') blockerAn = daten.blockerAn;
  if (daten && daten.wetter && typeof daten.wetter === 'object' && Number.isFinite(daten.wetter.temp)) wetterStand = daten.wetter;
  if (daten && daten.einst) {
    if (SUCHMASCHINEN[daten.einst.suche]) einst.suche = daten.einst.suche;
    if (typeof daten.einst.wiederherstellen === 'boolean') einst.wiederherstellen = daten.einst.wiederherstellen;
    if (typeof daten.einst.autoUpdate === 'boolean') einst.autoUpdate = daten.einst.autoUpdate;
    if (typeof daten.einst.eingerichtet === 'boolean') einst.eingerichtet = daten.einst.eingerichtet;
    // Neue Bau-Animation: wer schon eingerichtet war, sieht die Einrichtung einmal neu (Daten bleiben alle)
    einst.bauStand = Number(daten.einst.bauStand) || 0;
    if (einst.eingerichtet && einst.bauStand < BAU_STAND) einst.eingerichtet = false;
    einst.designStand = Number(daten.einst.designStand) || 0;
    if (typeof daten.einst.passwoerter === 'boolean') einst.passwoerter = daten.einst.passwoerter;
    if (typeof daten.einst.passkeysGlimm === 'boolean') einst.passkeysGlimm = daten.einst.passkeysGlimm;
    if (typeof daten.einst.absturzberichte === 'boolean') einst.absturzberichte = daten.einst.absturzberichte;
    if (/^[a-f0-9]{16,64}$/.test(String(daten.einst.installation || ''))) einst.installation = daten.einst.installation;
    if (typeof daten.einst.konnektor === 'boolean') einst.konnektor = daten.einst.konnektor;
    if (typeof daten.einst.konnektorFern === 'boolean') einst.konnektorFern = daten.einst.konnektorFern;
    if (Array.isArray(daten.einst.konnektorAus)) einst.konnektorAus = daten.einst.konnektorAus.filter((n) => typeof n === 'string').slice(0, 50);
    if (daten.einst.ki && typeof daten.einst.ki === 'object') kiEinstLesen(daten.einst.ki, true);
    startEinstLesen(daten.einst.start);
    schlafEinstLesen(daten.einst.schlafen);
    leseEinstLesen(daten.einst.lesen);
    tippEinstLesen(daten.einst.tipps);
    if (daten.einst.pip && typeof daten.einst.pip.auto === 'boolean') einst.pip.auto = daten.einst.pip.auto;
    if (daten.einst.vereint === true) einst.vereint = true;
    if (Array.isArray(daten.einst.paare)) einst.paare = pruefePaare(daten.einst.paare);
    if (/^#[0-9a-f]{6}$/i.test(String(daten.einst.eigeneFarbe || ''))) einst.eigeneFarbe = daten.einst.eigeneFarbe;
    if (DESIGN_FARBE[daten.einst.design]) einst.design = daten.einst.design;
    if (['immer', 'system', 'aus'].includes(daten.einst.animationen)) einst.animationen = daten.einst.animationen;
    if (Array.isArray(daten.einst.ordner)) einst.ordner = pruefeOrdner(daten.einst.ordner);
    if (Array.isArray(daten.einst.lesezeichen)) einst.lesezeichen = pruefeLesezeichen(daten.einst.lesezeichen);
    if (Array.isArray(daten.einst.favoriten)) {
      einst.favoriten = daten.einst.favoriten.map((f) => f && favorit(f.name, f.url)).filter(Boolean).slice(0, 24);
    }
    if (daten.einst.layout && typeof daten.einst.layout === 'object') {
      Object.keys(LAYOUT_STANDARD).forEach((k) => { if (layoutGueltig(k, daten.einst.layout[k])) einst.layout[k] = daten.einst.layout[k]; });
    }
    if (Array.isArray(daten.einst.apps)) {
      einst.apps = daten.einst.apps.map((f) => f && favorit(f.name, f.url)).filter(Boolean).slice(0, 16);
    }
  }
  // Einmalig (Design 15.12.): bisheriges Standarddesign Dämmerung und Koralle werden zum neuen Dunkel mit Glut-Akzent
  if (daten && daten.einst && einst.designStand < 1) {
    [einst, ...einst.buehnen].forEach((b) => { if (b.design === 'daemmerung') b.design = 'dunkel'; });
    Object.keys(farben).forEach((id) => { if (farben[id] === '#FF7557') farben[id] = '#E8603C'; });
  }
  einst.designStand = 1;
  if (daten && Array.isArray(daten.geschlossen)) geschlossen = daten.geschlossen.filter((g) => g && typeof g.url === 'string').slice(0, 12);
  return daten;
}

// Liegt ein gespeicherter Fensterrahmen noch auf einem angeschlossenen Bildschirm?
function rahmenSichtbar(b) {
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return false;
  return screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return b.x + 100 < a.x + a.width && b.x + b.width - 100 > a.x && b.y >= a.y - 20 && b.y + 40 < a.y + a.height;
  });
}

function stelleWiederHer(daten) {
  let gespeichert = [];
  // Nach einem Absturz kommen die Tabs immer zurück, auch wenn „Letzte Tabs wieder öffnen“ aus ist
  if (daten && (einst.wiederherstellen || schutz.letzterLaufAbgestuerzt())) {
    if (Array.isArray(daten.fenster)) gespeichert = daten.fenster;
    else if (Array.isArray(daten.tabs)) gespeichert = [{ tabs: daten.tabs, aktiv: daten.aktiv }];
  }
  let irgendwas = false;
  gespeichert.forEach((g) => {
    if (!g || !Array.isArray(g.tabs) || !g.tabs.length) return;
    erstelleFenster({ bounds: rahmenSichtbar(g.bounds) ? g.bounds : null, max: !!g.max, bereich: gibtBuehne(g.bereich) ? g.bereich : 'privat' });
    const ids = [];
    const nachStelle = new Map();   // Stelle in der gespeicherten Liste -> neuer Tab
    g.tabs.forEach((t, i) => {
      if (!t || typeof t.url !== 'string') return;
      const b = gibtBuehne(t.bereich) ? t.bereich : 'privat';
      const ok = seiteVon(t.url) || erlaubteAdresse(t.url);
      const neu = neuerTab(ok ? t.url : START, { bereich: b, aktivieren: false, schlafend: true, titel: String(t.titel || '') });
      nachStelle.set(i, neu);
      ids.push(neu.id);
    });
    // Geteilte Ansichten wieder zusammenstecken (nur wenn beide Seiten aufeinander zeigen)
    g.tabs.forEach((t, i) => {
      const a = nachStelle.get(i), b = t && Number.isInteger(t.paar) ? nachStelle.get(t.paar) : null;
      const zurueck = b && g.tabs[t.paar] && g.tabs[t.paar].paar === i;
      if (!a || !b || !zurueck || a.partner || b.partner || !darfTeilen(a) || !darfTeilen(b) || (a.intern && b.intern) || a.bereich !== b.bereich) return;
      a.partner = b.id; b.partner = a.id;
      a.anteil = b.anteil = Math.min(TEIL_MAX, Math.max(TEIL_MIN, Number(t.anteil) || 0.5));
    });
    paareZusammen();
    if (!ids.length) neuerTab(START, { bereich: bereich });
    else waehle(ids[g.aktiv] || ids[0]);
    irgendwas = true;
  });
  if (!irgendwas) {
    erstelleFenster();
    neuerTab(START, { bereich: 'privat' });
  }
  // Erster Start: Einrichtung zeigen
  if (!einst.eingerichtet) { nimm(ersteF()); oeffneSeite('willkommen'); }
}

// Eigene Seite öffnen: vorhandenen Tab nehmen, sonst neuen aufmachen.
function oeffneSeite(name) {
  if (!SEITEN[name]) return;
  const da = reihenfolge.find((id) => tabs.get(id).bereich === bereich && tabs.get(id).intern === name);
  if (da) { waehle(da); return; }
  const tab = tabs.get(aktiv);
  if (tab && tab.intern === 'start') { lade(tab, 'glimm://' + name); uebersicht = false; ordneAn(); meldeZustand(); }
  else neuerTab('glimm://' + name);
}

/* ---------- Suche auf der Seite (Strg+F) ---------- */

function oeffneSuche() {
  const tab = tabs.get(aktiv);
  if (!tab || tab.intern || tab.fehler || uebersicht) return;
  if (!tab.suche) tab.suche = { text: '', treffer: 0, aktiv: 0, nr: 0 };
  tab.suche.nr = (tab.suche.nr || 0) + 1;   // neue Nummer: Feld bekommt den Fokus
  ordneAn();
  meldeZustand();
  const s = schwebeVon(aktuellesF);
  setTimeout(() => { try { s.view.webContents.focus(); } catch (e) { /* egal */ } }, 60);
}

function schliesseSuche(tab) {
  if (!tab || !tab.suche) return;
  tab.suche = null;
  try { tab.view.webContents.stopFindInPage('clearSelection'); } catch (e) { /* Seite ist weg */ }
  ordneAn();
  meldeZustand();
  if (tab.id === aktiv && !tab.intern) tab.view.webContents.focus();
}

/* ---------- Vorschläge für die Adresszeile aus dem Verlauf ---------- */

function vorschlaegeAusVerlauf(text) {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return [];
  const woerter = t.split(/\s+/);
  const nachUrl = new Map();
  verlaufListe.forEach((v) => {
    const e = nachUrl.get(v.url);
    if (e) { e.anzahl += 1; return; }
    nachUrl.set(v.url, { url: v.url, titel: v.titel || hostVon(v.url), zeit: v.zeit, anzahl: 1 });
  });
  const jetzt = Date.now();
  const treffer = [];
  nachUrl.forEach((v) => {
    const heu = (v.titel + ' ' + v.url).toLowerCase();
    if (!woerter.every((w) => heu.includes(w))) return;
    const h = hostVon(v.url).replace(/^www\./, '');
    let punkte = Math.min(v.anzahl, 20) * 3 + Math.max(0, 30 - (jetzt - v.zeit) / 86400000);
    if (h.startsWith(t)) punkte += 100;
    else if (v.url.replace(/^https?:\/\/(www\.)?/, '').startsWith(t)) punkte += 60;
    treffer.push({ url: v.url, titel: v.titel, punkte: punkte });
  });
  treffer.sort((a, b) => b.punkte - a.punkte);
  return treffer.slice(0, 6).map((v) => ({ url: v.url, titel: v.titel }));
}

function loescheDaten(was) {
  if (was === 'verlauf' || was === 'alles') {
    verlaufListe = [];
    clearTimeout(verlaufTimer);
    try { fs.writeFileSync(verlaufDatei(), '[]'); } catch (e) { /* egal */ }
    geschlossen = [];
    logos.vergiss();
  }
  const aufgaben = [];
  // Jede Sitzung einmal: die gemeinsame der Bühnen und die von Bühnen mit eigenen Logins
  [...new Set(buehnen().map((b) => sitzungsName(b.id)))].map((id) => ({ id: id })).forEach((b) => {
    const ses = sitzungFuer(b.id);
    // Speicher der Erweiterungen (z. B. Bitwarden-Tresor, Einstellungen) bleibt dabei stehen
    const erwHerkunft = b.id === 'privat' ? erw.stand().liste.map((e) => 'chrome-extension://' + e.id) : [];
    if (was === 'cookies' || was === 'alles') {
      aufgaben.push(erwHerkunft.length
        ? ses.clearData({ dataTypes: ['cookies', 'localStorage', 'indexedDB', 'serviceWorkers', 'fileSystems', 'webSQL'], excludeOrigins: erwHerkunft })
        : ses.clearStorageData());
    }
    if (was === 'cache' || was === 'alles') aufgaben.push(ses.clearCache());
  });
  Promise.all(aufgaben).catch(() => {}).then(() => { meldeZustand(); merke(); });
}

/* ---------- Tastenkürzel ---------- */

function kuerzel(e) {
  if (!e || e.type !== 'keyDown') return false;
  const taste = String(e.key || '').toLowerCase();
  // Mac: Cmd ist „Strg“; Ctrl+Tab bleibt Tab-Wechsel wie überall
  const strg = MAC ? e.meta : (e.control || e.meta);
  const tab = tabs.get(aktiv);
  const wc = tab ? tab.view.webContents : null;
  if (MAC && e.control && !e.meta && taste === 'tab') { nachbar(e.shift ? -1 : 1); return true; }
  // Bühnen wechseln: Strg+Umschalt+1 … 9 (Mac: ⌘⌥1 … 9)
  const ziffer = /^Digit[1-9]$/.test(e.code || '') ? Number(e.code.slice(5)) : 0;
  if (ziffer && strg && (MAC ? e.alt && !e.shift : e.shift && !e.alt)) {
    const l = buehnen();
    if (l[ziffer - 1] && aktuellesF && !aktuellesF.privat) wechsleBereich(l[ziffer - 1].id);
    return true;
  }
  if (MAC && strg) {
    // Mac-Kürzel wie in Safari/Chrome. Cmd+H (Ausblenden), Cmd+M, Cmd+Q, Cmd+C/V … erledigt das App-Menü.
    if (taste === 'h' || taste === 'm' || taste === 'q') return false;
    if (taste === 'y') { oeffneSeite('verlauf'); return true; }
    if (!e.shift && !e.alt && taste === '[') { if (wc && verlauf(wc).zurueck) wc.navigationHistory.goBack(); return true; }
    if (!e.shift && !e.alt && taste === ']') { if (wc && verlauf(wc).vor) wc.navigationHistory.goForward(); return true; }
    if (e.shift && (taste === '[' || taste === '{')) { nachbar(-1); return true; }
    if (e.shift && (taste === ']' || taste === '}')) { nachbar(1); return true; }
    if (e.alt && taste === 'arrowleft') { nachbar(-1); return true; }
    if (e.alt && taste === 'arrowright') { nachbar(1); return true; }
    if (e.alt && (taste === 'i' || e.code === 'KeyI')) { if (wc && !tab.intern) wc.toggleDevTools(); return true; }
    if (e.control && taste === 'f') { fenster.setFullScreen(!fenster.isFullScreen()); return true; }
    if (/^[1-9]$/.test(taste)) {
      const liste = reihenfolge.filter((t) => tabs.get(t).bereich === bereich);
      const ziel = taste === '9' ? liste[liste.length - 1] : liste[Number(taste) - 1];
      if (ziel) waehle(ziel);
      return true;
    }
  }

  // Leseansicht: F9 (wie Firefox) bzw. ⇧⌘R (wie Safari); Bild-in-Bild: Strg+Umschalt+P bzw. ⌥⌘P
  if ((!MAC && taste === 'f9') || (MAC && strg && e.shift && taste === 'r')) { leseansichtSchalten(tab); return true; }
  if (strg && (MAC ? e.alt && !e.shift && (taste === 'p' || e.code === 'KeyP') : e.shift && taste === 'p')) { pip(tab, 'schalten'); return true; }
  if (taste === 'f5' || (strg && taste === 'r')) { if (tab && !tab.intern) (tab.fehler ? lade(tab, tab.fehler.url || tab.url) : wc.reload()); return true; }
  if (taste === 'f11') { fenster.setFullScreen(!fenster.isFullScreen()); return true; }
  if (taste === 'f12' || (strg && e.shift && taste === 'i')) { if (wc && !tab.intern) wc.toggleDevTools(); return true; }
  if (taste === 'escape' && uebersicht) { zeigeUebersicht(false); return true; }
  if (taste === 'escape' && tab && tab.suche) { schliesseSuche(tab); return true; }
  // Mac: Wahl+Pfeil springt in Textfeldern wortweise, also nicht abfangen
  if (!MAC && e.alt && taste === 'arrowleft') { if (wc && verlauf(wc).zurueck) wc.navigationHistory.goBack(); return true; }
  if (!MAC && e.alt && taste === 'arrowright') { if (wc && verlauf(wc).vor) wc.navigationHistory.goForward(); return true; }
  if (!strg) return false;

  if (e.shift && taste === 'a') { zeigeUebersicht(!uebersicht); return true; }
  if (e.shift && taste === 'k') { kiSchalten(); return true; }
  if (e.shift && taste === 's') { if (partnerVon(tab)) teilungAufheben(tab); else teileMit(tab); return true; }
  if (e.shift && taste === 't') { oeffneGeschlossen(0); return true; }
  if (taste === 't') { neuerTab(START); fokusAdresse(); return true; }
  if (taste === 'n' && e.shift) { privatesFenster(); return true; }
  if (taste === 'n') { neuesFenster(); return true; }
  if (taste === 'h') { oeffneSeite('verlauf'); return true; }
  if (taste === 'j') { oeffneSeite('downloads'); return true; }
  if (taste === ',') { oeffneSeite('einstellungen'); return true; }
  if (taste === 'f') { oeffneSuche(); return true; }
  if (taste === 'd') { befehl('lesezeichen', null); return true; }
  if (e.shift && taste === 'o') { oeffneSeite('lesezeichen'); return true; }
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
  const b = g.bereich && gibtBuehne(g.bereich) && !aktuellesF.privat ? g.bereich : bereich;
  if (b !== bereich) wechsleBereich(b);
  neuerTab(g.url, { bereich: b });
}

/* ---------- Befehle von der Oberfläche ---------- */

function befehl(typ, d) {
  const tab = tabs.get(aktiv);
  const wc = tab ? tab.view.webContents : null;
  switch (typ) {
    case 'bereit': meldeZustand(); sendeLogos(); break;
    case 'neuerTab': neuerTab(d && d.url ? zuAdresse(d.url) : START); break;
    case 'schliesse': if (d && tabs.has(d.id)) schliesse(d.id); break;
    case 'waehle': if (d && tabs.has(d.id)) waehle(d.id); break;
    case 'gehe': {
      if (!tab || !d) break;
      lade(tab, zuAdresse(d.text));
      uebersicht = false;
      ueberlagert = false;
      ueberlagertWunsch = false;
      ordneAn();
      meldeZustand();
      if (!tab.intern) tab.view.webContents.focus();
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
    case 'buehneNeu': if (d) buehneNeu(d); break;
    case 'buehneName': {
      const n = d && String(d.name || '').trim().slice(0, 30);
      if (!n || !gibtBuehne(d.id)) break;
      if (d.id === 'privat') einst.buehneName = n; else B(d.id).name = n;
      meldeZustand(); merke();
      break;
    }
    case 'buehneWeg': if (d) buehneWeg(String(d.id)); break;
    case 'buehneSchieben': {
      const i = d ? einst.buehnen.findIndex((b) => b.id === d.id) : -1;
      const j = i + (d && d.richtung < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= einst.buehnen.length) break;
      [einst.buehnen[i], einst.buehnen[j]] = [einst.buehnen[j], einst.buehnen[i]];
      meldeZustand(); merke();
      break;
    }
    case 'funkenHolen': if (aktuellesF) aktuellesF.win.webContents.send('funken', aktuellesF.privat ? { liste: [], themen: [], ziel: '' } : funkenPaket(bereich)); break;
    case 'funkenLeiste': funkenSchalten(d && typeof d.an === 'boolean' ? d.an : undefined); break;
    case 'funkeThema': {
      // Funken in ein Thema ziehen, optional vor einen anderen Funken (Reihenfolge = Liste, neueste oben)
      const f = d && funkenListe.find((x) => x.id === d.id && x.bereich === bereich);
      if (!f) break;
      const thema = typeof d.thema === 'string' && (d.thema === '' || themaGibt(d.thema, bereich)) ? d.thema : f.thema;
      f.thema = thema;
      const vor = d.vor ? funkenListe.find((x) => x.id === d.vor && x !== f) : null;
      if (vor) { funkenListe = funkenListe.filter((x) => x !== f); funkenListe.splice(funkenListe.indexOf(vor), 0, f); }
      funkenGeaendert();
      break;
    }
    case 'themaNeu': {
      const name = String((d && d.name) || '').trim().slice(0, 40) || 'Neues Thema';
      const wunsch = d && typeof d.id === 'string' && /^t[0-9a-z]{1,14}$/.test(d.id) && !funkenThemen.some((x) => x.id === d.id) ? d.id : '';
      const t = { id: wunsch || 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name, bereich: bereich };
      funkenThemen.push(t);
      funkenZiel[bereich] = t.id;
      if (d && d.funke) { const f = funkenListe.find((x) => x.id === d.funke); if (f) f.thema = t.id; }
      funkenGeaendert();
      break;
    }
    case 'themaName': { const t = d && funkenThemen.find((x) => x.id === d.id); if (t && String(d.name || '').trim()) { t.name = String(d.name).trim().slice(0, 40); funkenGeaendert(); } break; }
    case 'themaWeg': {
      if (!d) break;
      funkenListe.forEach((f) => { if (f.thema === d.id) f.thema = ''; });
      funkenThemen = funkenThemen.filter((t) => t.id !== d.id);
      if (funkenZiel[bereich] === d.id) delete funkenZiel[bereich];
      funkenGeaendert();
      break;
    }
    case 'themaSchieben': {
      const i = d ? funkenThemen.findIndex((t) => t.id === d.id) : -1;
      const j = d && d.vor ? funkenThemen.findIndex((t) => t.id === d.vor) : -1;
      if (i < 0) break;
      const [t] = funkenThemen.splice(i, 1);
      if (j < 0) funkenThemen.push(t); else funkenThemen.splice(funkenThemen.findIndex((x) => x.id === d.vor), 0, t);
      funkenGeaendert();
      break;
    }
    case 'funkenZiel': if (d && (d.thema === '' || themaGibt(d.thema, bereich))) { funkenZiel[bereich] = d.thema; funkenGeaendert(); } break;
    case 'funkeWeg': if (d) { funkenListe = funkenListe.filter((g) => g.id !== d.id); funkenGeaendert(); } break;
    case 'funkenLeeren': funkenListe = funkenListe.filter((g) => g.bereich !== bereich); funkenGeaendert(); break;
    case 'funkenKi': if (d) funkenKi(d.was, d.thema); break;
    case 'funkenAn': einst.funkenAn = !einst.funkenAn; alleFenster(() => ordneAn()); meldeZustand(); merke(); break;
    case 'funkenHalten': einst.funkenHalten = !einst.funkenHalten; meldeZustand(); merke(); break;
    // Startseite: Teile an/aus, Name für den Gruß, Ort fürs Wetter
    case 'startTeil':
      if (d && START_TEILE.includes(d.teil)) {
        einst.start[d.teil] = !einst.start[d.teil];
        if (d.teil === 'wetter' && einst.start.wetter) wetterAuffrischen(false);
        meldeZustand(); merke();
      }
      break;
    case 'startName': if (d && typeof d.name === 'string') { einst.start.name = d.name.trim().slice(0, 30); meldeZustand(); merke(); } break;
    case 'wetterHolen': wetterAuffrischen(false); break;
    case 'ortSuchen': {
      const f = aktuellesF;
      wetterDienst.orteSuchen(d && d.text).then((l) => l, () => null).then((l) => { if (f && f.win && !f.win.isDestroyed()) f.win.webContents.send('orte', { text: d && d.text, liste: l }); });
      break;
    }
    case 'ortSetzen':
      einst.start.ort = d && d.auto ? null : wetter.pruefeOrt(d && d.ort);
      wetterStand = null;
      meldeZustand(); merke();
      wetterAuffrischen(true);
      break;
    case 'farbe':
      if (d && farben[d.id] !== undefined && FARBMUSTER.test(String(d.farbe))) { farben[d.id] = d.farbe; meldeZustand(); merke(); }
      break;
    case 'app': {
      if (!d || !d.url) break;
      const host = hostVon(d.url).replace(/^www\./, '');
      const da = reihenfolge.find((id) => {
        const t = tabs.get(id);
        return t.bereich === bereich && !t.intern && hostVon(t.url).replace(/^www\./, '').endsWith(host);
      });
      if (da) waehle(da);
      else if (tab && tab.intern === 'start') { lade(tab, d.url); uebersicht = false; ordneAn(); meldeZustand(); }
      else neuerTab(d.url);
      break;
    }
    case 'wiederOeffnen': if (d) oeffneGeschlossen(Number(d.index) || 0); break;
    case 'blocker': blockerAn = !blockerAn; meldeZustand(); merke(); break;
    case 'seite': if (d) { uebersicht = false; oeffneSeite(String(d.name)); } break;
    case 'link': if (d && /^https?:/i.test(String(d.url))) neuerTab(String(d.url)); break;
    case 'suche': if (d && SUCHMASCHINEN[d.id]) { einst.suche = d.id; meldeZustand(); merke(); } break;
    case 'design':
      if (d && DESIGN_FARBE[d.wert]) { B(bereich).design = d.wert; alleFenster((f) => f.win.setBackgroundColor(designHintergrund())); meldeZustand(); merke(); }
      break;
    case 'eigeneFarbe':
      if (d && /^#[0-9a-f]{6}$/i.test(String(d.farbe))) { B(bereich).eigeneFarbe = d.farbe; B(bereich).design = 'eigen'; alleFenster((f) => f.win.setBackgroundColor(designHintergrund())); meldeZustand(); merke(); }
      break;
    case 'animationen':
      if (d && ['immer', 'system', 'aus'].includes(d.wert)) { einst.animationen = d.wert; meldeZustand(); merke(); }
      break;
    case 'layout':
      if (d && layoutGueltig(d.schluessel, d.wert)) { einst.layout[d.schluessel] = d.wert; alleFenster(() => ordneAn()); meldeZustand(); merke(); }
      break;
    case 'layoutZurueck':
      einst.layout = { ...LAYOUT_STANDARD }; alleFenster(() => ordneAn()); meldeZustand(); merke();
      break;
    case 'appHinzu': {
      const f = d && favorit(d.name, d.url);
      if (f) { appDazu(f, B(bereich)); favoritDazu(f, B(bereich)); meldeZustand(); merke(); }
      break;
    }
    case 'appWeg': {
      const apps = B(bereich).apps || [];
      if (d && Number.isInteger(d.index) && apps[d.index]) { apps.splice(d.index, 1); meldeZustand(); merke(); }
      break;
    }
    case 'appVerschieben': {
      const apps = B(bereich).apps || [];
      if (!d || !Number.isInteger(d.von) || !Number.isInteger(d.nach) || !apps[d.von]) break;
      const nach = Math.max(0, Math.min(d.nach, apps.length));
      const [f] = apps.splice(d.von, 1);
      apps.splice(nach > d.von ? nach - 1 : nach, 0, f);
      meldeZustand(); merke();
      break;
    }
    case 'sucheOeffnen': oeffneSuche(); break;
    case 'sucheZu': if (tab) schliesseSuche(tab); break;
    case 'finden': {
      if (!tab || !tab.suche || tab.intern) break;
      const text = String((d && d.text) || '');
      tab.suche.text = text;
      if (!text) {
        wc.stopFindInPage('clearSelection');
        tab.suche.treffer = 0;
        tab.suche.aktiv = 0;
        meldeZustand();
        break;
      }
      // findNext: true heißt bei Electron "neue Suche", false "weiter zum nächsten Treffer"
      wc.findInPage(text, { forward: !(d && d.richtung === -1), findNext: !(d && d.weiter) });
      break;
    }
    case 'ueberlagerung': {
      const an = !!(d && d.an);
      ueberlagertWunsch = an;
      if (an && !ueberlagert) {
        // Erst ein Bild der Seite holen, damit die Oberfläche es verschwommen dahinter zeigen kann
        const f = aktuellesF;
        vorschau(tab).then(() => { if (!fensterListe.has(f.id)) return; nimm(f); ueberlagert = ueberlagertWunsch; ordneAn(); meldeZustand(); });
      } else if (!an && ueberlagert) {
        ueberlagert = false;
        ordneAn();
        meldeZustand();
      }
      break;
    }
    case 'vorschlaege':
      if (d && fenster) fenster.webContents.send('vorschlaege', { text: String(d.text || ''), liste: vorschlaegeAusVerlauf(d.text) });
      break;
    case 'lesezeichen': {
      const url = d && d.url ? String(d.url) : (tab && !tab.intern ? tab.url : '');
      if (!/^https?:/i.test(url)) break;
      const i = einst.lesezeichen.findIndex((l) => l.url === url);
      if (i >= 0) einst.lesezeichen.splice(i, 1);
      else {
        const offen = reihenfolge.map((x) => tabs.get(x)).find((x) => x.url === url);
        const ordner = d && einst.ordner.some((o) => o.id === d.ordner) ? d.ordner : '';
        einst.lesezeichen.unshift({ name: String((d && d.name) || (offen && offen.titel) || hostVon(url)).slice(0, 120), url: url, zeit: Date.now(), ordner: ordner });
        if (einst.lesezeichen.length > 5000) einst.lesezeichen.length = 5000;
      }
      meldeZustand();
      merke();
      break;
    }
    case 'privatesFenster': privatesFenster(d && d.url && erlaubteAdresse(String(d.url)) ? String(d.url) : null); break;
    case 'menue': {
      // Menü der Oberfläche (Tab, App ...) über der Webseite zeigen; Auswahl geht zurück
      if (!d || !Array.isArray(d.punkte)) break;
      const ui = fenster.webContents;
      oeffneMenue(Number(d.x) || 0, Number(d.y) || 0, d.punkte.map((p) => (p === '-' ? '-' : p && {
        text: String(p.text || ''), sym: String(p.sym || ''), gefahr: !!p.gefahr, aus: !!p.aus,
        tu: () => ui.send('menue-wahl', { id: p.id })
      })));
      break;
    }
    case 'menueWahl': {
      const m = aktuellesF.menue;
      aktuellesF.menue = null;
      meldeZustand();
      const tu = m && d && m.aktionen.get(d.id);
      if (tu) { try { tu(); } catch (e) { /* egal */ } }
      break;
    }
    case 'menueZu': aktuellesF.menue = null; meldeZustand(); break;
    case 'schwebeRahmen': setzeSchwebe(aktuellesF, d); break;
    case 'dlPopZu': aktuellesF.dlPop = false; downloads.forEach((x) => { x.popup = false; }); meldeZustand(); break;
    case 'frage': if (tab && tab.frage) beantworte(tab, !!(d && d.ja), { extra: !!(d && d.extra), wahl: d && Number.isInteger(d.wahl) ? d.wahl : 0 }); break;
    case 'pwWeg':
      if (d && Number.isInteger(d.index) && pwLaden()[d.index]) { pwListe.splice(d.index, 1); pwSichern(); meldeZustand(); }
      break;
    case 'tipp': {
      // Antwort auf die Tipp-Karte: ja (gleich machen), spaeter, nie (keine Tipps mehr)
      const f = aktuellesF;
      if (!f || !f.tipp || !d) break;
      const tipp = TIPPS.find((x) => x.id === f.tipp.id);
      const t = tabs.get(f.tipp.tab);
      tippZu(f, d.was === 'ja', d.was === 'nie');
      if (d.was === 'ja' && tipp && t && tabs.has(t.id)) tipp.tu(t);
      break;
    }
    case 'tippsAn': einst.tipps.an = !einst.tipps.an; if (einst.tipps.an) einst.tipps.gesehen = {}; meldeZustand(); merke(); break;
    case 'lesen': leseansichtSchalten(d && tabs.has(d.id) ? tabs.get(d.id) : tab); break;
    case 'pip': pip(d && tabs.has(d.id) ? tabs.get(d.id) : tab, 'schalten'); break;
    case 'pipAuto': einst.pip.auto = !einst.pip.auto; meldeZustand(); merke(); break;
    case 'schlafen':
      schlafEinstLesen(d);
      meldeZustand(); merke();
      break;
    case 'tabSchlafen': {
      const t = d && tabs.get(d.id);
      if (t) { t.zuletzt = 0; schlafenLegen(t); }
      break;
    }
    case 'wach': {
      // Seite eines Tabs (oder ein Host aus den Einstellungen) auf die „Immer wach“-Liste oder herunter
      const h = d && (d.host || (tabs.get(d.id) && hostVon(tabs.get(d.id).url)));
      if (!h) break;
      const l = einst.schlafen.wach;
      einst.schlafen.wach = l.includes(h) ? l.filter((x) => x !== h) : l.concat(h).slice(-100);
      meldeZustand(); merke();
      break;
    }
    case 'passwoerter': einst.passwoerter = !einst.passwoerter; meldeZustand(); merke(); break;
    case 'passkeysGlimm': einst.passkeysGlimm = !einst.passkeysGlimm; meldeZustand(); merke(); break;
    case 'pkWeg':
      if (d && typeof d.id === 'string') { const vorher = pkLaden().length; pkListe = pkListe.filter((x) => x.id !== d.id); if (pkListe.length !== vorher) { pkSichern(); meldeZustand(); } }
      break;
    case 'erwKlick': { if (d && tab && !aktuellesF.privat) erw.klick(String(d.id), tab.view.webContents, d.rahmen); break; }
    case 'erwMenue': if (d) erwMenue(String(d.id), Number(d.x) || 0, Number(d.y) || 0); break;
    case 'erwInstallieren': if (d) erw.installiere(String(d.text || '').slice(0, 500)); break;
    case 'erwOrdner': erw.ordnerLaden(fenster); break;
    case 'erwSchalten': if (d) erw.schalte(String(d.id), !!d.an); break;
    case 'erwEntfernen': if (d) erw.entferne(String(d.id)); break;
    case 'erwOptionen': if (d) { const u = erw.optionenAdresse(String(d.id)); if (u) imNormalenFenster(u); } break;
    case 'erwStore': imNormalenFenster('https://chromewebstore.google.com/category/extensions?hl=de'); break;
    case 'konnektor': konnektorSchalten(!einst.konnektor); meldeZustand(); merke(); break;
    case 'konnektorNeu': konnektorDaten(true); konnektorSchreiben(); konnektor.setzeSchluessel(konnektorDaten().schluessel); fern.neuAnmelden(); konnektorMeldung = 'Neue Schlüssel. Trag Glimm in Claude neu ein.'; meldeZustand(); break;
    case 'konnektorFern': einst.konnektorFern = !einst.konnektorFern; konnektorMeldung = ''; fernSchalten(); meldeZustand(); merke(); break;
    case 'konnektorWerkzeug': {
      const n = d && String(d.name || '');
      if (!konnektor.werkzeuge.some((w) => w.name === n)) break;
      einst.konnektorAus = einst.konnektorAus.includes(n) ? einst.konnektorAus.filter((x) => x !== n) : einst.konnektorAus.concat(n);
      fern.neuAnmelden(); meldeZustand(); merke(); break;
    }
    case 'konnektorKopieren':
      if (d && d.was === 'code') { clipboard.writeText(claudeCodeBefehl()); konnektorMeldung = 'Befehl für Claude Code kopiert.'; }
      else if (d && d.was === 'fernAdresse') { clipboard.writeText(fern.stand().adresse); konnektorMeldung = 'Adresse kopiert. In claude.ai bei „Remote MCP server URL“ einfügen.'; }
      else if (d && d.was === 'fernSchluessel') { clipboard.writeText(konnektorDaten().fern.claude); konnektorMeldung = 'Schlüssel kopiert. In claude.ai als API key einfügen, nicht weitergeben.'; }
      else { clipboard.writeText(JSON.stringify({ mcpServers: { glimm: claudeDesktopEintrag() } }, null, 2)); konnektorMeldung = 'Eintrag für Claude Desktop kopiert.'; }
      meldeZustand();
      break;
    case 'konnektorEintragen': konnektorMeldung = inClaudeDesktopEintragen(); meldeZustand(); break;
    case 'ki': kiSchalten(d && typeof d.an === 'boolean' ? d.an : undefined); break;
    case 'kiWahl':
      if (d && ki.kiVon(d.id) && aktuellesF.ki) {
        aktuellesF.ki.wahl = String(d.id);
        aktuellesF.ki.meldung = '';
        if (!aktuellesF.ki.offen) kiSchalten(true); else { ordneAn(); meldeZustand(); }
      }
      break;
    case 'kiAuftrag': if (d && ['zusammenfassen', 'seite', 'erklaeren', 'fragen', 'uebersetzen', 'frage', 'vergleichen'].includes(d.was)) kiAuftrag(d.was, d.text); break;
    // Geteilte Ansicht
    case 'teilen': {
      // id auf mit gezogen (oder „Neben aktuellem Tab zeigen“): mit links, id rechts. Ohne alles: umschalten
      const a = d && tabs.get(d.mit), b = d && tabs.get(d.id);
      if (a && b) { if (partnerVon(a) === b) break; koppeln(a, b, b); }
      else if (b && b.id !== aktiv) koppeln(tab, b, b);
      else if (partnerVon(tab)) teilungAufheben(tab);
      else teileMit(tab);
      break;
    }
    case 'teilenAuf': teilungAufheben(d && tabs.get(d.id)); break;
    case 'teilung': {
      const p = partnerVon(tab);
      const a = d && Number(d.anteil);
      if (!p || !Number.isFinite(a)) break;
      tab.anteil = p.anteil = Math.min(TEIL_MAX, Math.max(TEIL_MIN, a));
      ordneAn(); meldeZustand();
      if (d.fertig) merke();
      break;
    }
    case 'teilenTauschen': {
      const paar = paarVon(tab);
      if (!paar) break;
      reihenfolge = reihenfolge.filter((x) => x !== paar.links.id);
      reihenfolge.splice(reihenfolge.indexOf(paar.rechts.id) + 1, 0, paar.links.id);
      paar.links.anteil = paar.rechts.anteil = 1 - (paar.links.anteil || 0.5);
      ordneAn(); meldeZustand(); merke();
      break;
    }
    case 'teilenWahl': {
      // In „Was kommt daneben?“ einen offenen Tab gewählt
      const leer = d && tabs.get(d.seite), neu = d && tabs.get(d.id);
      if (leer && neu && leer.intern === 'start' && neu.bereich === leer.bereich && neu.fenster === leer.fenster) seiteErsetzen(leer, neu);
      break;
    }
    case 'teilenGehe': {
      const leer = d && tabs.get(d.seite);
      if (!leer || !partnerVon(leer) || !String(d.text || '').trim()) break;
      const ziel = zuAdresse(String(d.text).slice(0, 4000));
      if (seiteVon(ziel)) break;
      lade(leer, ziel);
      waehle(leer.id);
      leer.view.webContents.focus();
      break;
    }
    case 'paarMerken': paarMerken(); break;
    case 'paarOeffnen': if (d) paarOeffnen(String(d.id)); break;
    case 'paarWeg': if (d) { einst.paare = einst.paare.filter((x) => x.id !== d.id); meldeZustand(); merke(); } break;
    case 'kiMenue': if (d) kiMenue(Number(d.x) || 0, Number(d.y) || 0); break;
    case 'kiNeuLaden': if (aktuellesF.ki) { ki.zeigeStart(aktuellesF, aktuellesF.ki.wahl); meldeZustand(); } break;
    case 'kiEinrichten': if (d && ['start', 'adresse', 'schluessel', 'testen', 'zu', 'hinweisWeg'].includes(d.was)) kiEinrichten(d.was); break;
    case 'kiBau': if (aktuellesF.ki) { aktuellesF.ki.bau = !!(d && d.an); ordneAn(); } break;
    case 'kiEinst': {
      if (!d) break;
      const neu = Object.assign({}, einst.ki);
      if (d.schluessel === 'standard' && ki.kiVon(d.wert)) neu.standard = d.wert;
      if (d.schluessel === 'breite' && ki.BREITEN[d.wert]) neu.breite = d.wert;
      if (d.schluessel === 'menue') neu.menue = !einst.ki.menue;
      if (d.schluessel === 'zeigen' && ki.kiVon(d.wert)) {
        neu.zeigen = einst.ki.zeigen.includes(d.wert) ? einst.ki.zeigen.filter((x) => x !== d.wert) : einst.ki.zeigen.concat(d.wert);
        if (!neu.zeigen.length) break;
        if (!neu.zeigen.includes(neu.standard)) neu.standard = ki.KIS.map((x) => x.id).find((id) => neu.zeigen.includes(id));
      }
      kiEinstLesen(neu, false);
      // Neue Standard-KI: in allen Fenstern gleich umschalten
      if (d.schluessel === 'standard' || d.schluessel === 'zeigen') alleFenster((f) => { if (f.ki && !einst.ki.zeigen.includes(f.ki.wahl)) f.ki.wahl = einst.ki.standard; if (d.schluessel === 'standard' && f.ki) f.ki.wahl = einst.ki.standard; });
      alleFenster(() => ordneAn());
      meldeZustand(); merke();
      break;
    }
    case 'neuesFenster': neuesFenster(d && d.url && erlaubteAdresse(String(d.url)) ? String(d.url) : null); break;
    case 'favAendern': {
      const f = d && Number.isInteger(d.index) && B(bereich).favoriten[d.index] && favorit(d.name, d.url || B(bereich).favoriten[d.index].url);
      if (f) { B(bereich).favoriten[d.index] = f; meldeZustand(); merke(); }
      break;
    }
    case 'appAendern': {
      const apps = B(bereich).apps || [];
      const f = d && Number.isInteger(d.index) && apps[d.index] && favorit(d.name, d.url || apps[d.index].url);
      if (f) { apps[d.index] = f; meldeZustand(); merke(); }
      break;
    }
    // Rechtsklick auf einen Tab
    case 'tabNeuLaden': { const t = d && tabs.get(d.id); if (t && !t.intern) t.view.webContents.reload(); break; }
    case 'tabDuplizieren': {
      const t = d && tabs.get(d.id);
      if (!t) break;
      const neu = neuerTab(t.intern ? 'glimm://' + t.intern : t.url);
      // direkt hinter das Original setzen
      reihenfolge = reihenfolge.filter((x) => x !== neu.id);
      reihenfolge.splice(reihenfolge.indexOf(t.id) + 1, 0, neu.id);
      meldeZustand(); merke();
      break;
    }
    case 'tabInFenster': {
      const t = d && tabs.get(d.id);
      if (!t || reihenfolge.length < 2) break;
      const g = fenster.isMaximized() ? fenster.getNormalBounds() : fenster.getBounds();
      verschiebeTab(t.id, erstelleFenster({ bounds: { x: g.x + 40, y: g.y + 40, width: g.width, height: g.height }, privat: aktuellesF.privat }), null);
      break;
    }
    case 'andereSchliessen':
      if (d && tabs.has(d.id)) reihenfolge.filter((x) => x !== d.id && tabs.get(x).bereich === tabs.get(d.id).bereich).forEach((x) => schliesse(x));
      break;
    case 'vorlage': {
      const v = d && VORLAGEN.find((x) => x.id === d.id);
      if (!v) break;
      B(bereich).design = v.design;
      farben[bereich] = v.farbe;
      einst.layout = { ...LAYOUT_STANDARD, ...v.layout };
      alleFenster((f) => { f.win.setBackgroundColor(designHintergrund()); ordneAn(); });
      meldeZustand(); merke();
      break;
    }
    case 'eingerichtet':
      einst.eingerichtet = true;
      einst.bauStand = BAU_STAND;
      if (tab && tab.intern === 'willkommen') lade(tab, START);
      meldeZustand(); merke();
      break;
    case 'tabLoesen': if (d && tabs.has(d.id)) loeseTab(d.id); break;
    case 'tabSchieben': {
      if (!d || !tabs.has(d.id) || d.id === d.vor) break;
      // Tab kommt aus einem anderen Fenster: herüberholen
      if (tabs.get(d.id).fenster !== aktuellesF.id) { verschiebeTab(d.id, aktuellesF, d.vor); break; }
      reihenfolge = reihenfolge.filter((x) => x !== d.id);
      const stelle = tabs.has(d.vor) ? reihenfolge.indexOf(d.vor) : reihenfolge.length;
      reihenfolge.splice(stelle, 0, d.id);
      paareZusammen();
      ordneAn();
      meldeZustand();
      merke();
      break;
    }
    case 'favHinzu': {
      const f = d && favorit(d.name, d.url);
      if (f) { favoritDazu(f, B(bereich)); appDazu(f, B(bereich)); meldeZustand(); merke(); }
      break;
    }
    case 'favWeg':
      if (d && Number.isInteger(d.index) && B(bereich).favoriten[d.index]) { B(bereich).favoriten.splice(d.index, 1); meldeZustand(); merke(); }
      break;
    case 'favVerschieben': {
      // von: alte Stelle, nach: Stelle, vor der die Kachel landen soll (Länge = ans Ende)
      if (!d || !Number.isInteger(d.von) || !Number.isInteger(d.nach) || !B(bereich).favoriten[d.von]) break;
      const nach = Math.max(0, Math.min(d.nach, B(bereich).favoriten.length));
      const [f] = B(bereich).favoriten.splice(d.von, 1);
      B(bereich).favoriten.splice(nach > d.von ? nach - 1 : nach, 0, f);
      meldeZustand();
      merke();
      break;
    }
    case 'wiederherstellen': einst.wiederherstellen = !einst.wiederherstellen; meldeZustand(); merke(); break;
    case 'autoUpdate': einst.autoUpdate = !einst.autoUpdate; update.stelle(einst.autoUpdate); meldeZustand(); merke(); break;
    case 'updateSuchen': update.pruefe(true); break;
    case 'updateStarten':
      update.neuStarten(() => {
        clearTimeout(speicherTimer);
        speichere();
        try { schutz.schreibe(verlaufDatei(), JSON.stringify(verlaufListe)); } catch (e) { /* egal */ }
        schutz.sauberBeendet();
      });
      break;
    // Fehler in der Oberfläche (ui/app.js) landen im Fehlerbericht
    case 'fehlerbericht':
      if (d && typeof d.text === 'string') schutz.bericht('Oberfläche', d.text.slice(0, 2000));
      break;
    case 'fehlerOrdner':
      try { fs.mkdirSync(schutz.ordner(), { recursive: true }); } catch (e) { /* egal */ }
      shell.openPath(schutz.ordner());
      break;
    case 'lzAendern': {
      // Name, Adresse oder Ordner eines Lesezeichens ändern
      const l = d && einst.lesezeichen.find((x) => x.url === String(d.url));
      if (!l) break;
      if (typeof d.name === 'string' && d.name.trim()) l.name = d.name.trim().slice(0, 120);
      if (typeof d.ordner === 'string') l.ordner = einst.ordner.some((o) => o.id === d.ordner) ? d.ordner : '';
      if (typeof d.neueUrl === 'string' && d.neueUrl.trim() && d.neueUrl.trim() !== l.url) {
        const f = favorit(l.name, d.neueUrl);
        if (f && !einst.lesezeichen.some((x) => x.url === f.url)) l.url = f.url;
      }
      lzGeaendert();
      break;
    }
    case 'lzVerschieben': {
      // url vor das Lesezeichen „vor“ schieben (leer = ans Ende), optional in einen anderen Ordner
      if (!d) break;
      const i = einst.lesezeichen.findIndex((x) => x.url === String(d.url));
      if (i < 0 || d.vor === d.url) break;
      const [l] = einst.lesezeichen.splice(i, 1);
      if (typeof d.ordner === 'string') l.ordner = einst.ordner.some((o) => o.id === d.ordner) ? d.ordner : '';
      const j = d.vor ? einst.lesezeichen.findIndex((x) => x.url === String(d.vor)) : -1;
      einst.lesezeichen.splice(j < 0 ? einst.lesezeichen.length : j, 0, l);
      lzGeaendert();
      break;
    }
    case 'ordnerNeu': {
      if (!d || einst.ordner.length >= 100) break;
      const o = { id: crypto.randomBytes(6).toString('hex'), name: String(d.name || '').trim().slice(0, 60) || 'Neuer Ordner' };
      einst.ordner.push(o);
      if (d.url) { const l = einst.lesezeichen.find((x) => x.url === String(d.url)); if (l) l.ordner = o.id; }
      lzGeaendert();
      break;
    }
    case 'ordnerAendern': {
      const o = d && einst.ordner.find((x) => x.id === d.id);
      if (o && typeof d.name === 'string' && d.name.trim()) { o.name = d.name.trim().slice(0, 60); lzGeaendert(); }
      break;
    }
    case 'ordnerWeg': {
      // Ordner weg, seine Lesezeichen bleiben (ohne Ordner)
      if (!d || !einst.ordner.some((x) => x.id === d.id)) break;
      einst.ordner = einst.ordner.filter((x) => x.id !== d.id);
      einst.lesezeichen.forEach((l) => { if (l.ordner === d.id) l.ordner = ''; });
      lzGeaendert();
      break;
    }
    case 'ordnerVerschieben': {
      if (!d) break;
      const i = einst.ordner.findIndex((x) => x.id === d.id);
      const ziel = i + (d.richtung < 0 ? -1 : 1);
      if (i < 0 || ziel < 0 || ziel >= einst.ordner.length) break;
      const [o] = einst.ordner.splice(i, 1);
      einst.ordner.splice(ziel, 0, o);
      lzGeaendert();
      break;
    }
    case 'kopiere': if (d && typeof d.text === 'string') clipboard.writeText(d.text.slice(0, 4000)); break;
    case 'verlaufTag': {
      // alle Einträge zwischen von und bis (ein Tag) löschen
      if (!d || !Number.isFinite(d.von) || !Number.isFinite(d.bis)) break;
      verlaufListe = verlaufListe.filter((v) => v.zeit < d.von || v.zeit >= d.bis);
      speichereVerlauf();
      meldeZustand();
      break;
    }
    case 'verlaufSeite': {
      // alles von einer Seite (Host) löschen
      const h = d && String(d.host || '');
      if (!h) break;
      verlaufListe = verlaufListe.filter((v) => hostVon(v.url) !== h);
      speichereVerlauf();
      meldeZustand();
      break;
    }
    case 'syncOrdner': {
      // Ordner wählen (OneDrive-Vorschlag direkt oder Auswahl-Fenster)
      if (d && d.was === 'vorschlag') { const v = sync.stand().vorschlag; if (v) sync.einschalten(v); break; }
      const f = aktuellesF;
      dialog.showOpenDialog(fenster, { title: 'Ordner für den Sync wählen', properties: ['openDirectory', 'createDirectory'], defaultPath: sync.stand().vorschlag || app.getPath('home') })
        .then((r) => { if (!r.canceled && r.filePaths[0]) { if (f && fensterListe.has(f.id)) nimm(f); sync.einschalten(r.filePaths[0]); } })
        .catch(() => {});
      break;
    }
    case 'syncAus': sync.ausschalten(); break;
    case 'kontoAnlegen': case 'kontoAnmelden': case 'kontoCode': case 'kontoCodeNeu': case 'kontoCodeAbbrechen': case 'kontoWiederherstellen': case 'kontoAbmelden': case 'kontoLoeschen': case 'kontoGeraetWeg':
      kontoBefehl(typ, d && typeof d === 'object' ? d : {});
      break;
    case 'kontoNotfallGesehen': kontoNotfall = ''; meldeZustand(); break;
    case 'kontoSync': if (konto.bereit() && sync.art() !== 'konto') kontoVerbinden(); break;
    case 'absturzberichte':
      einst.absturzberichte = !einst.absturzberichte;
      // Beim Einschalten: der Absturz vom letzten Mal zählt mit
      if (einst.absturzberichte && schutz.letzterLaufAbgestuerzt()) absturzMerken('Start', 'Glimm wurde beim letzten Mal nicht sauber beendet');
      meldeZustand(); merke();
      break;
    case 'syncJetzt': sync.abgleich(); break;
    case 'verlaufWeg': {
      if (!d) break;
      verlaufListe = verlaufListe.filter((v) => !(v.zeit === d.zeit && v.url === d.url));
      speichereVerlauf();
      meldeZustand();
      break;
    }
    case 'datenLoeschen': if (d && ['verlauf', 'cookies', 'cache', 'alles'].includes(d.was)) loescheDaten(d.was); break;
    case 'dl': {
      if (!d) break;
      if (d.was === 'ordnerAuf') { shell.openPath(app.getPath('downloads')); break; }
      const dl = downloads.find((x) => x.id === d.id);
      if (!dl) break;
      const item = dlItems.get(dl.id);
      if (d.was === 'oeffnen' && dl.zustand === 'fertig') shell.openPath(dl.pfad);
      else if (d.was === 'zeigen' && dl.zustand === 'fertig') shell.showItemInFolder(dl.pfad);
      else if (d.was === 'abbrechen' && item) item.cancel();
      else if (d.was === 'pause' && item) { if (item.isPaused()) item.resume(); else item.pause(); dl.zustand = item.isPaused() ? 'pause' : 'laeuft'; meldeZustand(); }
      break;
    }
    case 'dlLeeren':
      for (let i = downloads.length - 1; i >= 0; i--) if (!dlItems.has(downloads[i].id)) downloads.splice(i, 1);
      meldeZustand();
      break;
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

function erstelleFenster(opt) {
  const o = opt || {};
  const b = o.bounds || {};
  const win = new BrowserWindow({
    width: b.width || 1440,
    height: b.height || 900,
    x: Number.isFinite(b.x) ? b.x : undefined,
    y: Number.isFinite(b.y) ? b.y : undefined,
    minWidth: 940,
    minHeight: 620,
    // Mac: Fenster ohne Titelzeile, aber mit den echten Ampelknöpfen oben links
    ...(MAC ? { titleBarStyle: 'hidden', trafficLightPosition: ampelPunkt() } : { frame: false }),
    show: false,
    backgroundColor: designHintergrund(),
    title: o.privat ? 'Glimm – Privat' : 'Glimm',
    icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  const f = { id: naechstesFenster++, fokusZeit: Date.now(), claudeZeit: 0, win: win, privat: !!o.privat, bereich: o.privat ? 'privat' : (o.bereich || bereich || 'privat'), reihenfolge: [], aktiv: null, uebersicht: false, ueberlagert: false, ueberlagertWunsch: false, vollbildTab: null, menue: null, dlPop: false };
  if (f.privat) win.setTitle('Glimm – Privat');
  ki.neu(f);
  fensterListe.set(f.id, f);
  nimm(f);
  win.setBackgroundColor(designHintergrund());
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));

  // Die Oberfläche selbst soll nirgendwohin navigieren und keine Fenster öffnen.
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    nimm(f);
    if (/^https?:/i.test(url)) neuerTab(url);
    return { action: 'deny' };
  });
  win.webContents.on('before-input-event', (ereignis, eingabe) => {
    nimm(f);
    if (kuerzel(eingabe)) ereignis.preventDefault();
  });
  // Die Oberfläche selbst abgestürzt: neu laden, sie holt sich den Zustand mit 'bereit' zurück.
  // Tabs und Webseiten laufen in eigenen Prozessen weiter.
  let uiNeu = 0;
  win.webContents.on('render-process-gone', (_e, d) => {
    if (win.isDestroyed() || (d && d.reason === 'clean-exit')) return;
    schutz.bericht('Oberfläche abgestürzt', (d && d.reason) + ' (Code ' + (d && d.exitCode) + ')');
    // Nicht endlos neu laden, falls sie sofort wieder abstürzt
    if (Date.now() - uiNeu < 5000) return;
    uiNeu = Date.now();
    setTimeout(() => { if (!win.isDestroyed()) win.webContents.reload(); }, 300);
  });
  win.webContents.on('preload-error', (_e, datei, fehler) => schutz.bericht('Oberfläche', path.basename(datei) + ': ' + (fehler && fehler.message)));

  win.once('ready-to-show', () => { if (o.max) win.maximize(); win.show(); });
  ['resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'].forEach((name) => {
    win.on(name, () => { nimm(f); ordneAn(); meldeZustand(); });
  });
  win.on('move', () => merke());
  win.on('focus', () => { f.fokusZeit = Date.now(); });
  win.on('close', () => {
    // Letztes Fenster: jetzt alles speichern, danach nicht mehr
    if ([...fensterListe.values()].filter((x) => !x.privat).length > 1 || f.privat) return;
    clearTimeout(speicherTimer);
    speichere();
    beendet = true;
    clearTimeout(verlaufTimer);
    try { schutz.schreibe(verlaufDatei(), JSON.stringify(verlaufListe)); } catch (e) { /* egal */ }
  });
  win.on('closed', () => {
    ki.schliesse(f);
    for (const tab of [...tabs.values()]) {
      if (tab.fenster !== f.id) continue;
      tabs.delete(tab.id);
      try { tab.view.webContents.close(); } catch (e) { /* schon weg */ }
    }
    fensterListe.delete(f.id);
    if (f.privat) { try { session.fromPartition('inkognito-' + f.id).clearStorageData(); } catch (e) { /* egal */ } }
    if (aktuellesF === f) { aktuellesF = null; fenster = null; reihenfolge = []; aktiv = null; uebersicht = false; ueberlagert = false; vollbildTab = null; }
    if (fensterListe.size) merke();
  });
  return f;
}

// Ampelknöpfe mittig in der obersten Zeile (Tableiste 46 px, bei seitlichen Tabs Adresszeile 54 px)
function ampelPunkt() { return { x: 16, y: einst.layout && einst.layout.tabs === 'seitlich' ? 20 : 16 }; }
function stelleAmpel(win) {
  if (!MAC || !win || win.isDestroyed()) return;
  const p = ampelPunkt();
  if (win.glimmAmpel === p.y) return;
  win.glimmAmpel = p.y;
  try { win.setWindowButtonPosition(p); } catch (e) { /* egal */ }
}

function privatesFenster(adresse) {
  const f = erstelleFenster({ privat: true });
  neuerTab(adresse || START, { bereich: 'privat' });
  return f;
}

/* ---------- Schwebe: durchsichtige Ebene über der Webseite ----------
   Rechtsklick-Menü, Download-Feld, Erlaubnis-Abfragen und die Suche in der Seite liegen
   über der Webseite. Eine Webseite ist eine eigene Ebene über der Oberfläche, deshalb
   bekommt jedes Fenster eine zweite, durchsichtige Ebene ganz oben. Sie ist nur so groß
   wie das, was sie gerade zeigt (sonst würde sie Klicks auf die Seite abfangen); nur ein
   offenes Menü bekommt das ganze Fenster, damit ein Klick daneben es schließt. */
function schwebeVon(f) {
  if (f.schwebe) return f.schwebe;
  const view = new WebContentsView({
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  view.setBackgroundColor('#00000000');
  view.setVisible(false);
  view.webContents.loadFile(path.join(__dirname, 'ui', 'schwebe.html'));
  view.webContents.on('will-navigate', (e) => e.preventDefault());
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  view.webContents.on('before-input-event', (ereignis, eingabe) => { nimm(f); if (kuerzel(eingabe)) ereignis.preventDefault(); });
  f.schwebe = { view: view, sig: '', sichtbar: false };
  f.win.contentView.addChildView(view);
  view.webContents.on('did-finish-load', () => { if (!fensterListe.has(f.id)) return; nimm(f); f.schwebe.sig = ''; meldeZustand(); });
  view.webContents.on('render-process-gone', (_e, d) => {
    if (d && d.reason === 'clean-exit') return;
    schutz.bericht('Schwebe-Ebene abgestürzt', d && d.reason);
    setTimeout(() => { if (!view.webContents.isDestroyed()) view.webContents.reload(); }, 300);
  });
  return f.schwebe;
}
function schwebeNachOben(f) {
  if (f && f.schwebe && f.win && !f.win.isDestroyed()) f.win.contentView.addChildView(f.schwebe.view);
}
// Bereich der Webseite im Fenster (wie in ordneAn). Mit Tab: in der geteilten Ansicht nur seine Hälfte
function seitenRahmen(tab) {
  const [breite, hoehe] = fenster.getContentSize();
  const r = rahmen();
  const s = { x: r.x, y: r.y, b: Math.max(100, breite - r.leiste - RAND - r.ki), h: Math.max(100, hoehe - r.y - RAND), fb: breite, fh: hoehe };
  const paar = tab && vollbildTab === null ? paarVon(tab) : null;
  if (!paar) return s;
  const h = teilRahmen(paar, s)[paar.links === tab ? 'links' : 'rechts'];
  return { x: h.x, y: h.y, b: h.width, h: h.height, fb: breite, fh: hoehe };
}
// Was die Schwebe im aktuellen Fenster zeigen soll
function schwebeStand() {
  const tab = tabs.get(aktiv);
  const s = seitenRahmen(tab);
  const webseite = !!(tab && !tab.intern && !tab.fehler && !tab.schlafend && !uebersicht && !ueberlagert && vollbildTab === null);
  const frage = webseite && tab.frage ? { art: tab.frage.art || 'frage', text: tab.frage.text, ja: tab.frage.ja || 'Erlauben', nein: tab.frage.nein || 'Ablehnen', extra: tab.frage.extra || '', titel: tab.frage.titel || '', konten: tab.frage.konten || null } : null;
  const dl = aktuellesF.dlPop ? downloads.filter((x) => x.popup).slice(0, 3).map((x) => ({ id: x.id, name: x.name, empfangen: x.empfangen, gesamt: x.gesamt, zustand: x.zustand })) : [];
  return {
    thema: { design: B(bereich).design, farbe: farben[bereich], eigeneFarbe: B(bereich).eigeneFarbe, privat: !!aktuellesF.privat, animationen: einst.animationen },
    seite: s,
    menue: aktuellesF.menue ? { x: aktuellesF.menue.x, y: aktuellesF.menue.y, punkte: aktuellesF.menue.punkte } : null,
    frage: frage,
    suche: webseite && tab.suche ? { text: tab.suche.text, treffer: tab.suche.treffer, aktiv: tab.suche.aktiv, nr: tab.suche.nr || 0 } : null,
    downloads: dl,
    tipp: tippStand(aktuellesF, webseite && !frage && !aktuellesF.menue)
  };
}
function meldeSchwebe(f) {
  const s = schwebeVon(f);
  const stand = schwebeStand();
  const sig = JSON.stringify(stand);
  if (sig === s.sig) return;
  s.sig = sig;
  const leer = !stand.menue && !stand.frage && !stand.suche && !stand.downloads.length && !stand.tipp;
  // Ging gerade ein Menü zu, blendet die Schwebe es selbst aus und meldet danach leere Rahmen.
  // Zur Sicherheit wird sie trotzdem kurz danach versteckt.
  clearTimeout(s.weg);
  if (leer && s.hatteMenue && einst.animationen !== 'aus') s.weg = setTimeout(() => { if (s.leer && !s.view.webContents.isDestroyed()) { s.view.setVisible(false); s.sichtbar = false; } }, 400);
  else if (leer) { s.view.setVisible(false); s.sichtbar = false; }
  s.hatteMenue = !!stand.menue;
  s.leer = leer;
  s.view.webContents.send('schwebe', stand);
}
// Die Schwebe meldet, wo ihre Teile liegen (Fensterkoordinaten): Ebene genau darüber legen
function setzeSchwebe(f, d) {
  const s = f.schwebe;
  if (!s || !d) return;
  const [breite, hoehe] = f.win.getContentSize();
  const rects = Array.isArray(d.rects) ? d.rects.filter((r) => r && r.w > 0 && r.h > 0) : [];
  if (!rects.length) { s.view.setVisible(false); s.sichtbar = false; return; }
  let b;
  if (d.modal) b = { x: 0, y: 0, width: breite, height: hoehe };
  else {
    const rand = 48;   // Platz für den Schatten (sonst wird er hart abgeschnitten)
    const x1 = Math.max(0, Math.min(...rects.map((r) => r.x)) - rand);
    const y1 = Math.max(0, Math.min(...rects.map((r) => r.y)) - 6);
    const x2 = Math.min(breite, Math.max(...rects.map((r) => r.x + r.w)) + rand);
    const y2 = Math.min(hoehe, Math.max(...rects.map((r) => r.y + r.h)) + rand + 8);
    b = { x: Math.round(x1), y: Math.round(y1), width: Math.max(1, Math.round(x2 - x1)), height: Math.max(1, Math.round(y2 - y1)) };
  }
  s.view.setBounds(b);
  s.view.webContents.send('schwebe-versatz', { x: b.x, y: b.y });
  if (!s.sichtbar) { schwebeNachOben(f); s.view.setVisible(true); s.sichtbar = true; }
}

function neuesFenster(adresse, bounds) {
  const f = erstelleFenster({ bounds: bounds });
  neuerTab(adresse || START, { bereich: bereich });
  if (!adresse) setTimeout(() => { if (fensterListe.has(f.id)) { nimm(f); fokusAdresse(); } }, 600);
  return f;
}

// Tab in ein anderes Fenster umziehen. vor: Tab-ID, vor der er landen soll (sonst ans Ende)
function verschiebeTab(id, ziel, vor) {
  const tab = tabs.get(id);
  const quelle = fensterVon(tab);
  if (!tab || !quelle || !ziel || quelle === ziel || !!quelle.privat !== !!ziel.privat) return;
  nimm(quelle);
  // Geteilte Ansicht: nur dieser Tab zieht um, die andere Seite bleibt hier
  if (partnerVon(tab)) { const p = entkoppeln(tab); if (p && aktiv === id) waehle(p.id); }
  try { fenster.contentView.removeChildView(tab.view); } catch (e) { /* egal */ }
  tab.view.setVisible(false);
  const stelle = reihenfolge.indexOf(id);
  reihenfolge = reihenfolge.filter((x) => x !== id);
  if (vollbildTab === id) vollbildTab = null;
  if (aktiv === id) {
    aktiv = null;
    if (reihenfolge.length) waehle(reihenfolge[Math.min(stelle, reihenfolge.length - 1)]);
  }
  const leer = reihenfolge.length === 0;
  nimm(ziel);
  fenster.contentView.addChildView(tab.view);
  schwebeNachOben(ziel);
  tab.fenster = ziel.id;
  if (!tab.privat) erw.tabUmgezogen(tab.view.webContents, fenster);
  const s = vor && reihenfolge.includes(vor) ? reihenfolge.indexOf(vor) : reihenfolge.length;
  reihenfolge.splice(s, 0, id);
  waehle(id);
  ziel.win.focus();
  if (leer && quelle.win && !quelle.win.isDestroyed()) quelle.win.close();
  meldeZustand();
  merke();
}

// Tab wurde aus der Leiste gezogen und irgendwo losgelassen
function loeseTab(id) {
  const tab = tabs.get(id);
  const quelle = fensterVon(tab);
  if (!tab || !quelle) return;
  const punkt = screen.getCursorScreenPoint();
  const drin = (b) => punkt.x >= b.x && punkt.x < b.x + b.width && punkt.y >= b.y && punkt.y < b.y + b.height;
  // Über einem anderen Glimm-Fenster losgelassen: dorthin
  for (const f of fensterListe.values()) {
    if (f !== quelle && f.win && !f.win.isDestroyed() && f.win.isVisible() && drin(f.win.getBounds())) { verschiebeTab(id, f, null); return; }
  }
  // Im eigenen Fenster losgelassen: nichts tun
  if (drin(quelle.win.getBounds())) return;
  // Einziger Tab: einfach das Fenster dorthin schieben
  if (quelle.reihenfolge.length <= 1) {
    const g = quelle.win.getBounds();
    quelle.win.setBounds({ x: punkt.x - 160, y: punkt.y - 20, width: g.width, height: g.height });
    return;
  }
  const g = quelle.win.isMaximized() ? quelle.win.getNormalBounds() : quelle.win.getBounds();
  const neu = erstelleFenster({ bounds: { x: punkt.x - 160, y: punkt.y - 20, width: g.width, height: g.height }, privat: quelle.privat });
  verschiebeTab(id, neu, null);
}

/* ---------- Glimm-Konnektor für Claude ----------
   Lokaler MCP-Server (siehe konnektor.js), über den Claude Desktop oder Claude Code
   Glimm bedienen kann. Aus, bis man ihn in den Einstellungen einschaltet. Private Fenster
   sieht Claude nie. Port und Schlüssel liegen in konnektor.json im Glimm-Ordner, daneben
   die Brücke für Claude Desktop (konnektor-bruecke.js). */
const KONNEKTOR_PORT = 47917;
const CLAUDE_ANZEIGE = 12000;   // so lange zeigt die Adresszeile „Claude“ nach einer Aktion
let konnektorMeldung = '';
let claudeTimer = null;

function konnektorDatei() { return path.join(app.getPath('userData'), 'konnektor.json'); }
function brueckenDatei() { return path.join(app.getPath('userData'), 'konnektor-bruecke.js'); }
let konnektorCache = null;
function konnektorDaten(neu) {
  if (!konnektorCache) {
    try { konnektorCache = JSON.parse(fs.readFileSync(konnektorDatei(), 'utf8')); } catch (e) { konnektorCache = {}; }
  }
  if (neu || !/^[a-f0-9]{64}$/.test(String(konnektorCache.schluessel || ''))) konnektorCache.schluessel = crypto.randomBytes(32).toString('hex');
  // Fürs Internet (fern.js): Kanal bleibt, die beiden Geheimnisse werden bei „Neue Schlüssel“ neu gewürfelt
  const f = konnektorCache.fern && typeof konnektorCache.fern === 'object' ? konnektorCache.fern : {};
  if (!/^[a-f0-9]{32}$/.test(String(f.kanal || ''))) f.kanal = crypto.randomBytes(16).toString('hex');
  if (!/^[a-f0-9]{64}$/.test(String(f.glimm || ''))) f.glimm = crypto.randomBytes(32).toString('hex');
  if (neu || !/^[a-f0-9]{64}$/.test(String(f.claude || ''))) f.claude = crypto.randomBytes(32).toString('hex');
  konnektorCache.fern = f;
  return konnektorCache;
}
function konnektorSchreiben() {
  const d = konnektorDaten();
  try {
    fs.writeFileSync(konnektorDatei(), JSON.stringify({ an: !!einst.konnektor, port: einst.konnektor ? KONNEKTOR_PORT : 0, schluessel: d.schluessel, fern: d.fern }), { mode: 0o600 });
    fs.writeFileSync(brueckenDatei(), fs.readFileSync(path.join(__dirname, 'konnektor-bruecke.js')));
  } catch (e) { konnektorMeldung = 'Konnte den Glimm-Ordner nicht beschreiben.'; }
}

// Das Programm, das Claude Desktop für die Brücke startet: die installierte Glimm.exe
function glimmProgramm() {
  // Mac: solange Glimm nicht in „Programme“ liegt, startet macOS es aus einem wechselnden Zufallsordner
  if (MAC) return /\/AppTranslocation\//.test(process.execPath) ? '' : process.execPath;
  if (!process.env.PORTABLE_EXECUTABLE_FILE) return process.execPath;
  const installiert = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Glimm', 'Glimm.exe');
  return fs.existsSync(installiert) ? installiert : '';
}
function claudeDesktopEintrag() {
  return { command: glimmProgramm() || process.execPath, args: [brueckenDatei()], env: { ELECTRON_RUN_AS_NODE: '1' } };
}
function claudeCodeBefehl() {
  return 'claude mcp add --transport http --scope user glimm http://127.0.0.1:' + KONNEKTOR_PORT + '/mcp --header "Authorization: Bearer ' + konnektorDaten().schluessel + '"';
}
// Orte, an denen Claude Desktop seine Einstellungen sucht (normal und Store-Version)
function claudeDesktopDateien() {
  const orte = [path.join(app.getPath('appData'), 'Claude')];
  const pakete = path.join(process.env.LOCALAPPDATA || '', 'Packages');
  try {
    fs.readdirSync(pakete).filter((n) => /^Claude_/i.test(n)).forEach((n) => orte.push(path.join(pakete, n, 'LocalCache', 'Roaming', 'Claude')));
  } catch (e) { /* keine Store-Version */ }
  return orte.filter((o) => fs.existsSync(o)).map((o) => path.join(o, 'claude_desktop_config.json'));
}
function inClaudeDesktopEintragen() {
  const dateien = claudeDesktopDateien();
  if (!dateien.length) return 'Claude Desktop ist hier nicht installiert. Kopier den Eintrag und füg ihn von Hand ein.';
  if (!glimmProgramm()) return MAC ? 'Zieh Glimm zuerst in den Ordner „Programme“ und starte es von dort.' : 'Bitte zuerst Glimm installieren (Glimm-Setup.exe), die portable Version taugt dafür nicht.';
  let ok = 0;
  for (const datei of dateien) {
    let cfg = {};
    if (fs.existsSync(datei)) {
      const roh = fs.readFileSync(datei, 'utf8');
      try { cfg = roh.trim() ? JSON.parse(roh) : {}; } catch (e) { return 'Die Einstellungsdatei von Claude Desktop ist kaputt, Glimm fasst sie lieber nicht an. Kopier den Eintrag und füg ihn von Hand ein.'; }
      try { fs.writeFileSync(datei + '.vor-glimm', roh); } catch (e) { /* Sicherung ist nett, aber kein Muss */ }
    }
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) cfg = {};
    if (!cfg.mcpServers || typeof cfg.mcpServers !== 'object') cfg.mcpServers = {};
    cfg.mcpServers.glimm = claudeDesktopEintrag();
    try { fs.writeFileSync(datei, JSON.stringify(cfg, null, 2)); ok += 1; } catch (e) { /* nächste Datei */ }
  }
  return ok ? 'In Claude Desktop eingetragen. Claude Desktop jetzt einmal ganz beenden und neu starten.' : 'Konnte die Einstellungen von Claude Desktop nicht schreiben.';
}

function konnektorSchalten(an) {
  einst.konnektor = !!an;
  konnektorMeldung = '';
  konnektorSchreiben();
  if (an) konnektor.starte(KONNEKTOR_PORT, konnektorDaten().schluessel);
  else konnektor.stoppe();
  fernSchalten();
}
// Übers Internet nur, wenn beides an ist: „Claude darf Glimm bedienen“ und „Auch über claude.ai“
function fernSchalten() {
  if (einst.konnektor && einst.konnektorFern) fern.starte();
  else fern.stoppe();
}
function konnektorStand() {
  const s = konnektor.stand();
  return {
    an: !!einst.konnektor, laeuft: s.laeuft, fehler: s.fehler, zuletzt: s.zuletzt, meldung: konnektorMeldung,
    fern: Object.assign({ an: !!einst.konnektorFern }, fern.stand()),
    werkzeuge: konnektor.werkzeuge.map((w) => ({ name: w.name, titel: w.title, an: !einst.konnektorAus.includes(w.name) })),
    adresse: 'http://127.0.0.1:' + KONNEKTOR_PORT + '/mcp', portabel: !glimmProgramm(),
    desktopDa: (() => { try { return claudeDesktopDateien().length > 0; } catch (e) { return false; } })()
  };
}

/* ---------- Sync zwischen PCs (siehe sync.js) ----------
   Abgeglichen werden Lesezeichen mit Ordnern, Aussehen (Design, Akzent, Baukasten),
   Startseite (Favoriten, Apps) und Suchmaschine/Werbeblocker. Passwörter, Verlauf,
   Sitzung und der Claude-Konnektor bleiben auf jedem PC für sich. */
function syncLies() {
  return {
    bloecke: {
      aussehen: { design: einst.design, eigeneFarbe: einst.eigeneFarbe, farbe: farben.privat, animationen: einst.animationen, layout: einst.layout },
      start: { favoriten: einst.favoriten, apps: einst.apps || [] },
      einstellungen: { suche: einst.suche, blockerAn: blockerAn },
      ki: { standard: einst.ki.standard, zeigen: einst.ki.zeigen, breite: einst.ki.breite, menue: einst.ki.menue },
      startseite: einst.start,
      paare: einst.paare,
      leistung: { schlafen: einst.schlafen, pip: einst.pip, lesen: einst.lesen },
      // Bühnen mit Design, Apps und Favoriten (Tabs bleiben auf jedem PC für sich)
      buehnen: { name: einst.buehneName, liste: einst.buehnen, funkenAn: einst.funkenAn, funkenHalten: einst.funkenHalten, farben: Object.fromEntries(einst.buehnen.map((b) => [b.id, farben[b.id]])) }
    },
    lesezeichen: einst.lesezeichen,
    ordner: einst.ordner,
    // Nur mit dem Glimm-Konto (Ende-zu-Ende verschlüsselt), nie über den Ordner
    listen: sync.art() === 'konto' ? kontoListen() : undefined
  };
}
function syncUebernimm(r) {
  if (r.listen) kontoListenUebernehmen(r.listen);
  const a = r.bloecke.aussehen;
  if (a && typeof a === 'object') {
    if (DESIGN_FARBE[a.design]) einst.design = a.design;
    if (/^#[0-9a-f]{6}$/i.test(String(a.eigeneFarbe || ''))) einst.eigeneFarbe = a.eigeneFarbe;
    if (FARBMUSTER.test(String(a.farbe || ''))) farben.privat = a.farbe;
    if (['immer', 'system', 'aus'].includes(a.animationen)) einst.animationen = a.animationen;
    if (a.layout && typeof a.layout === 'object') Object.keys(LAYOUT_STANDARD).forEach((k) => { if (layoutGueltig(k, a.layout[k])) einst.layout[k] = a.layout[k]; });
  }
  const s = r.bloecke.start;
  if (s && typeof s === 'object') {
    if (Array.isArray(s.favoriten)) einst.favoriten = s.favoriten.map((f) => f && favorit(f.name, f.url)).filter(Boolean).slice(0, 24);
    if (Array.isArray(s.apps)) einst.apps = s.apps.map((f) => f && favorit(f.name, f.url)).filter(Boolean).slice(0, 16);
  }
  const e = r.bloecke.einstellungen;
  if (e && typeof e === 'object') {
    if (SUCHMASCHINEN[e.suche]) einst.suche = e.suche;
    if (typeof e.blockerAn === 'boolean') blockerAn = e.blockerAn;
  }
  if (r.bloecke.ki && typeof r.bloecke.ki === 'object') kiEinstLesen(r.bloecke.ki, false);
  if (Array.isArray(r.bloecke.paare)) einst.paare = pruefePaare(r.bloecke.paare);
  const l = r.bloecke.leistung;
  if (l && typeof l === 'object') {
    schlafEinstLesen(l.schlafen);
    leseEinstLesen(l.lesen);
    if (l.pip && typeof l.pip.auto === 'boolean') einst.pip.auto = l.pip.auto;
  }
  if (r.bloecke.startseite && typeof r.bloecke.startseite === 'object') {
    const ortVorher = JSON.stringify(einst.start.ort);
    startEinstLesen(r.bloecke.startseite);
    if (JSON.stringify(einst.start.ort) !== ortVorher) { wetterStand = null; wetterAuffrischen(true); }
  }
  const bu = r.bloecke.buehnen;
  if (bu && typeof bu === 'object' && Array.isArray(bu.liste)) {
    einst.buehnen = pruefeBuehnen(bu.liste);
    if (typeof bu.name === 'string') einst.buehneName = bu.name.trim().slice(0, 30);
    if (typeof bu.funkenAn === 'boolean') einst.funkenAn = bu.funkenAn;
    if (typeof bu.funkenHalten === 'boolean') einst.funkenHalten = bu.funkenHalten;
    einst.buehnen.forEach((b) => { const f = bu.farben && bu.farben[b.id]; farben[b.id] = FARBMUSTER.test(String(f || '')) ? f : (farben[b.id] || '#8FB8FF'); });
    // Auf einem anderen PC gelöschte Bühne: ihre Tabs ziehen auf die erste Bühne um
    tabs.forEach((t) => { if (!t.privat && !gibtBuehne(t.bereich)) t.bereich = 'privat'; });
    alleFenster(() => { if (!gibtBuehne(bereich)) { bereich = 'weg'; wechsleBereich('privat'); } });
  }
  if (r.ordner) einst.ordner = pruefeOrdner(r.ordner);
  if (r.lesezeichen || r.ordner) einst.lesezeichen = pruefeLesezeichen(r.lesezeichen || einst.lesezeichen);
  alleFenster((f) => { f.win.setBackgroundColor(designHintergrund()); ordneAn(); });
  meldeZustand();
  merke();
}
/* ---------- Glimm-Konto (siehe konto.js, Server bruecke/supabase/functions/glimm-konto) ----------
   Sync über den Glimm-Server statt über einen Ordner, Ende-zu-Ende verschlüsselt. Zusätzlich zum
   Ordner-Sync laufen Passwörter, Passkeys und Verlauf mit. Dazu Absturzberichte (nur eingeschaltet). */
const konto = erstelleKonto({
  datei: () => path.join(app.getPath('userData'), 'konto.json'),
  fetch: (url, o) => net.fetch(url, o),
  schuetze: (t) => safeStorage.encryptString(t).toString('base64'),
  oeffne: (t) => safeStorage.decryptString(Buffer.from(t, 'base64')),
  gemeldet: () => meldeZustand()
});
let kontoNotfall = '';     // Wiederherstellungsschlüssel direkt nach dem Anlegen, bis „Aufgeschrieben“
const klarCache = new Map();   // verschlüsselter Wert -> Klartext (spart safeStorage-Aufrufe beim Abgleich)
function klar(geheim) {
  if (klarCache.has(geheim)) return klarCache.get(geheim);
  let t = null;
  try { t = safeStorage.decryptString(Buffer.from(geheim, 'base64')); } catch (e) { t = null; }
  if (klarCache.size > 5000) klarCache.clear();
  klarCache.set(geheim, t);
  return t;
}
function kontoAnstossen() { if (sync.art() === 'konto') sync.anstossen(); }
function kontoListen() {
  const pw = [];
  pwLaden().forEach((x) => { const p = klar(x.geheim); if (p !== null) pw.push({ k: x.origin + '\n' + x.user, w: { origin: x.origin, user: x.user, pass: p, zeit: x.zeit || 0 } }); });
  const pk = [];
  pkLaden().forEach((x) => {
    const pem = klar(x.geheim);
    if (pem === null) return;
    const w = Object.assign({}, x, { schluessel: pem });
    delete w.geheim;
    pk.push({ k: x.id, w: w });
  });
  const vl = verlaufListe.slice(0, 2000).map((v) => ({ k: v.zeit + ' ' + v.url, w: { url: v.url, titel: v.titel || '', zeit: v.zeit } }));
  return { pw: pw, pk: pk, vl: vl };
}
function kontoListenUebernehmen(l) {
  const gueltigUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u) && u.length < 4000;
  if (Array.isArray(l.pw) && pwMoeglich()) {
    const alt = new Map(pwLaden().map((x) => [x.origin + '\n' + x.user, x]));
    const neu = [];
    l.pw.forEach(({ w }) => {
      if (!w || !herkunft(w.origin) || typeof w.user !== 'string' || typeof w.pass !== 'string') return;
      const a = alt.get(w.origin + '\n' + w.user);
      let geheim = a && klar(a.geheim) === w.pass ? a.geheim : null;
      if (!geheim) { try { geheim = safeStorage.encryptString(w.pass).toString('base64'); klarCache.set(geheim, w.pass); } catch (e) { return; } }
      neu.push({ origin: w.origin, user: w.user, geheim: geheim, zeit: Number(w.zeit) || Date.now() });
    });
    pwListe = neu;
    try { schutz.schreibe(pwDatei(), JSON.stringify(pwListe)); schutz.sichere(pwDatei()); } catch (e) { /* egal */ }
  }
  if (Array.isArray(l.pk) && pwMoeglich()) {
    const alt = new Map(pkLaden().map((x) => [x.id, x]));
    const neu = [];
    l.pk.forEach(({ w }) => {
      if (!w || typeof w.id !== 'string' || typeof w.rpId !== 'string' || typeof w.schluessel !== 'string' || !/BEGIN PRIVATE KEY/.test(w.schluessel)) return;
      const a = alt.get(w.id);
      let geheim = a && klar(a.geheim) === w.schluessel ? a.geheim : null;
      if (!geheim) { try { geheim = safeStorage.encryptString(w.schluessel).toString('base64'); klarCache.set(geheim, w.schluessel); } catch (e) { return; } }
      const e = Object.assign({}, w, { geheim: geheim });
      delete e.schluessel;
      neu.push(e);
    });
    pkListe = neu;
    try { schutz.schreibe(pkDatei(), JSON.stringify(pkListe)); schutz.sichere(pkDatei()); } catch (e) { schutz.bericht('Passkeys sichern', e); }
  }
  if (Array.isArray(l.vl)) {
    verlaufListe = l.vl.map((x) => x.w).filter((v) => v && gueltigUrl(v.url) && typeof v.zeit === 'number')
      .map((v) => ({ url: v.url, titel: String(v.titel || '').slice(0, 300), zeit: v.zeit }))
      .sort((a, b) => b.zeit - a.zeit).slice(0, 2000);
    try { schutz.schreibe(verlaufDatei(), JSON.stringify(verlaufListe)); } catch (e) { /* nächstes Mal */ }
  }
}
function kontoStand() {
  const k = konto.stand();
  return Object.assign(k, { notfall: kontoNotfall, moeglich: pwMoeglich(), sync: sync.art() === 'konto', absturz: { an: !!einst.absturzberichte, gesendet: absturzGesendet } });
}
// Nach Anmelden/Anlegen: Sync aufs Konto umstellen (ein Ordner-Sync endet damit)
async function kontoVerbinden() {
  if (sync.art() === 'ordner') sync.ausschalten();
  await sync.einschaltenKonto();
  meldeZustand();
}
async function kontoBefehl(typ, d) {
  // Ergebnis von konto.js: { code: true } = Code per Mail unterwegs, { fertig, notfall } = angemeldet
  const nachher = async (r) => {
    if (!r || !r.fertig) return;
    if (r.notfall) kontoNotfall = r.notfall;
    await kontoVerbinden();
  };
  try {
    if (typ === 'kontoAnlegen') await nachher(await konto.registrieren(d.email, d.passwort));
    else if (typ === 'kontoAnmelden') await nachher(await konto.anmelden(d.email, d.passwort));
    else if (typ === 'kontoCode') await nachher(await konto.codeEingeben(d.code));
    else if (typ === 'kontoCodeNeu') await nachher(await konto.codeNeu());
    else if (typ === 'kontoCodeAbbrechen') konto.codeAbbrechen();
    else if (typ === 'kontoWiederherstellen') await nachher(await konto.wiederherstellen(d.email, d.notfall, d.passwort));
    else if (typ === 'kontoAbmelden') { if (sync.art() === 'konto') sync.ausschalten(); kontoNotfall = ''; await konto.abmelden(); }
    else if (typ === 'kontoLoeschen') { await konto.loeschen(d.passwort); if (sync.art() === 'konto') sync.ausschalten(); kontoNotfall = ''; }
    else if (typ === 'kontoGeraetWeg') { await konto.geraetEntfernen(d.id); await sync.abgleich(); }
  } catch (e) { /* Fehler steht in konto.stand().fehler */ }
  meldeZustand();
}

// Absturzberichte: gesammelt, höchstens jede Minute ein Paket, ohne Adressen und Pfade
let absturzWarte = [];
let absturzGesendet = 0;
let absturzUhr = null;
function absturzSauber(t) {
  return String(t || '')
    .split(os.homedir()).join('~')
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s'")]+/gi, (u) => (/^file:|^glimm:|^chrome/i.test(u) ? u.replace(/[^/]+$/, '') : '<adresse>'))
    .replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, '<e-mail>')
    .slice(0, 4000);
}
function absturzMerken(art, text) {
  if (!einst.absturzberichte) return;
  const t = absturzSauber(text);
  const gleich = absturzWarte.find((b) => b.art === art && b.text === t);
  if (gleich) gleich.anzahl += 1; else if (absturzWarte.length < 30) absturzWarte.push({ art: String(art).slice(0, 80), text: t, anzahl: 1 });
  if (!absturzUhr) absturzUhr = setTimeout(absturzSenden, process.env.GLIMM_TEST ? 500 : 60000);
}
async function absturzSenden() {
  absturzUhr = null;
  if (!einst.absturzberichte || !absturzWarte.length) return;
  if (!einst.installation) { einst.installation = crypto.randomBytes(12).toString('hex'); merke(); }
  const paket = absturzWarte.splice(0, 10);
  try { await konto.berichte(einst.installation, app.getVersion(), paket); absturzGesendet += paket.length; }
  catch (e) { if (absturzWarte.length < 30) absturzWarte.unshift(...paket); }
  if (absturzWarte.length && !absturzUhr) absturzUhr = setTimeout(absturzSenden, 5 * 60000);
  meldeZustand();
}
schutz.beiBericht(absturzMerken);

const sync = erstelleSync({
  datei: () => path.join(app.getPath('userData'), 'sync.json'),
  name: process.env.GLIMM_TEST ? process.env.GLIMM_GERAET : undefined,
  lies: syncLies,
  uebernimm: syncUebernimm,
  gemeldet: meldeZustand,
  konto: konto
});

// Normale Fenster, zuletzt benutztes zuerst (private Fenster gibt es für Claude nicht)
function claudeFenster() {
  sichere();
  return [...fensterListe.values()].filter((f) => f.win && !f.win.isDestroyed() && !f.privat).sort((a, b) => b.fokusZeit - a.fokusZeit);
}
function claudeTab(t) {
  if (!t || t.privat || !tabs.has(t.id)) return null;
  const f = fensterVon(t);
  if (!f || f.privat) return null;
  return { id: t.id, wc: t.view.webContents, intern: t.intern, schlafend: t.schlafend, url: t.url, titel: t.titel };
}
/* ---------- Chrome-Erweiterungen ----------
   Laufen nur in der normalen Sitzung (siehe erweiterungen.js). Private Fenster haben
   eine eigene Sitzung ohne Erweiterungen und zeigen keine Erweiterungsknöpfe. */
function normalesFenster(winId) {
  const liste = [...fensterListe.values()].filter((f) => f.win && !f.win.isDestroyed() && !f.privat);
  if (winId) { const f = liste.find((x) => x.win.id === winId); if (f) return f; }
  if (aktuellesF && !aktuellesF.privat && liste.includes(aktuellesF)) return aktuellesF;
  return liste.sort((a, b) => b.fokusZeit - a.fokusZeit)[0] || null;
}
// Adresse in einem normalen Fenster öffnen (aus privaten Fenstern heraus im zuletzt benutzten)
function imNormalenFenster(url) {
  const f = normalesFenster();
  if (!f) { neuesFenster(url); return; }
  nimm(f);
  neuerTab(url);
  f.win.focus();
}
function erwStand() {
  const privat = !!(aktuellesF && aktuellesF.privat);
  const t = tabs.get(aktiv);
  const raus = { knoepfe: privat || !t ? [] : erw.knoepfe(t.view.webContents) };
  if (reihenfolge.some((id) => tabs.get(id).intern === 'erweiterungen')) Object.assign(raus, erw.stand());
  return raus;
}
function erwMenue(id, x, y) {
  const k = erw.stand().liste.find((e) => e.id === id);
  if (!k) return;
  oeffneMenue(x, y, [
    { text: k.name, sym: 'puzzle', aus: true },
    '-',
    k.optionen ? { text: 'Optionen', sym: 'zahnrad', tu: () => { const u = erw.optionenAdresse(id); if (u) imNormalenFenster(u); } } : null,
    { text: 'Erweiterungen verwalten', sym: 'regler', tu: () => oeffneSeite('erweiterungen') },
    '-',
    { text: 'Ausschalten', sym: 'pause', tu: () => erw.schalte(id, false) },
    { text: 'Entfernen', sym: 'muell', gefahr: true, tu: () => erw.entferne(id) },
  ]);
}
const erw = erstelleErweiterungen({
  sitzung: () => sitzungFuer('privat'),
  neuerTab(url, aktivieren, winId) {
    const f = normalesFenster(winId) || erstelleFenster();
    nimm(f);
    const ziel = url ? String(url) : START;
    const t = neuerTab(seiteVon(ziel) || erlaubteAdresse(ziel) ? ziel : START, { aktivieren: aktivieren });
    if (aktivieren) f.win.focus();
    return [t.view.webContents, f.win];
  },
  waehleInhalt(wc) {
    const t = tabVonInhalt(wc.id);
    const f = t && fensterVon(t);
    if (!t || !f) return;
    nimm(f);
    if (aktiv !== t.id) waehle(t.id);
  },
  schliesseInhalt(wc) {
    const t = tabVonInhalt(wc.id);
    if (t && imFensterVon(t)) schliesse(t.id);
  },
  neuesFenster(url) {
    const u = url && (erlaubteAdresse(String(url)) || seiteVon(String(url))) ? String(url) : null;
    return neuesFenster(u).win;
  },
  frage(text, ja, wc) {
    return new Promise((fertig) => {
      const t = wc ? tabVonInhalt(wc.id) : tabs.get(aktiv);
      if (!t || t.privat || !imFensterVon(t)) return fertig(false);
      if (t.frage) beantworte(t, false);
      t.frage = { art: 'puzzle', text: text, ja: ja, nein: 'Abbrechen', antwort: (x) => fertig(!!x) };
      ordneAn();
      meldeZustand();
    });
  },
  gemeldet() { meldeZustand(); }
});

const konnektor = erstelleKonnektor({
  tabs() {
    const reihe = [...fensterListe.values()].filter((f) => f.win && !f.win.isDestroyed() && !f.privat);
    sichere();
    const liste = [];
    reihe.forEach((f, i) => f.reihenfolge.forEach((id) => {
      const t = tabs.get(id);
      if (t && !t.privat) liste.push({ id: t.id, titel: t.titel, url: t.url, aktiv: f.aktiv === id, fensterNr: i + 1 });
    }));
    return liste;
  },
  tab(id) {
    if (id) return claudeTab(tabs.get(Number(id)));
    const f = claudeFenster()[0];
    return f ? claudeTab(tabs.get(f.aktiv)) : null;
  },
  adresse(text) {
    const u = zuAdresse(String(text || '').slice(0, 4000));
    return /^https?:\/\//i.test(u) ? u : null;
  },
  oeffne(url, aktivieren) {
    const f = claudeFenster()[0];
    if (!f) return neuesFenster(url) && aktiv;
    nimm(f);
    return neuerTab(url, { aktivieren: aktivieren }).id;
  },
  gehe(id, url) {
    const t = tabs.get(id);
    if (!t || !imFensterVon(t)) return;
    lade(t, url);
    if (t.id === aktiv) { uebersicht = false; ordneAn(); }
    meldeZustand();
  },
  waehle(id) { const t = tabs.get(id); if (t && imFensterVon(t)) waehle(id); },
  schliesse(id) { const t = tabs.get(id); if (t && imFensterVon(t)) schliesse(id); },
  wecke(id) { const t = tabs.get(id); if (t && t.schlafend && imFensterVon(t)) { lade(t, t.url); ordneAn(); meldeZustand(); } },
  markiere(id) {
    const f = fensterVon(tabs.get(id));
    if (!f) return;
    f.claudeZeit = Date.now();
    meldeZustand();
    clearTimeout(claudeTimer);
    claudeTimer = setTimeout(meldeZustand, CLAUDE_ANZEIGE + 100);
  },
  funken(n, thema) {
    const f = claudeFenster()[0];
    if (!f) return '';
    let liste = funkenDerBuehne(f.bereich);
    // Themen kommen aus dem Funken-Umbau (funkenThemen); gibt es sie noch nicht, gilt der Filter nicht
    if (thema && typeof funkenThemen !== 'undefined') {
      const t = funkenThemen.find((x) => x.bereich === f.bereich && x.name.toLowerCase() === thema.toLowerCase());
      if (t) liste = liste.filter((x) => x.thema === t.id);
    }
    liste = liste.slice(0, n);
    return liste.length ? funkenText(liste) : '';
  },
  gemeldet() { kiKonnektorGesehen(); meldeZustand(); },
  erlaubt(name) { return !einst.konnektorAus.includes(name); }
});

// Glimm-Brücke im Internet (bruecke/, läuft als Supabase-Funktion). Siehe fern.js.
const BRUECKE = process.env.GLIMM_BRUECKE || 'https://grklnnvkttzfdzqcuwvs.supabase.co/functions/v1/glimm-bruecke';
const fern = erstelleFern({
  basis: BRUECKE,
  holen: (u, o) => net.fetch(u, o),
  daten: () => konnektorDaten().fern,
  werkzeuge: () => konnektor.erlaubteWerkzeuge(),
  verarbeite: (n) => konnektor.verarbeite(n),
  gemeldet: () => meldeZustand()
});

/* ---------- Mac: App-Menü oben in der Menüleiste ----------
   Unter Windows gibt es kein Menü (Glimm zeichnet alles selbst). Auf dem Mac gehört eins dazu,
   und ohne „Bearbeiten“ gingen Cmd+C/V/X/A in Textfeldern nicht. Die Glimm-Kürzel selbst
   erledigt kuerzel(); im Menü stehen sie nur zum Nachsehen (registerAccelerator: false). */
function imFenster(fn) {
  return () => {
    const win = BrowserWindow.getFocusedWindow();
    const f = [...fensterListe.values()].find((x) => x.win === win) || ersteF();
    if (!f) { neuesFenster(); return; }
    nimm(f);
    fn(f);
  };
}
function stelleMenue() {
  if (!MAC) { Menu.setApplicationMenu(null); return; }
  const p = (label, accelerator, fn) => ({ label: label, accelerator: accelerator, registerAccelerator: false, click: imFenster(fn) });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Glimm', submenu: [
      { role: 'about', label: 'Über Glimm' },
      { type: 'separator' },
      p('Einstellungen …', 'Cmd+,', () => oeffneSeite('einstellungen')),
      { type: 'separator' },
      { role: 'services', label: 'Dienste' },
      { type: 'separator' },
      { role: 'hide', label: 'Glimm ausblenden' },
      { role: 'hideOthers', label: 'Andere ausblenden' },
      { role: 'unhide', label: 'Alle einblenden' },
      { type: 'separator' },
      { role: 'quit', label: 'Glimm beenden' }
    ] },
    { label: 'Ablage', submenu: [
      p('Neuer Tab', 'Cmd+T', () => { neuerTab(START); fokusAdresse(); }),
      p('Neues Fenster', 'Cmd+N', () => neuesFenster()),
      p('Neues privates Fenster', 'Shift+Cmd+N', () => privatesFenster()),
      p('Adresse öffnen …', 'Cmd+L', () => fokusAdresse()),
      { type: 'separator' },
      p('Geschlossenen Tab öffnen', 'Shift+Cmd+T', () => oeffneGeschlossen(0)),
      p('Tab schließen', 'Cmd+W', () => { if (aktiv) schliesse(aktiv); }),
      { role: 'close', label: 'Fenster schließen', accelerator: 'Shift+Cmd+W' },
      { type: 'separator' },
      p('Drucken …', 'Cmd+P', () => { const t = tabs.get(aktiv); if (t && !t.intern) t.view.webContents.print(); })
    ] },
    { label: 'Bearbeiten', submenu: [
      { role: 'undo', label: 'Widerrufen' },
      { role: 'redo', label: 'Wiederholen' },
      { type: 'separator' },
      { role: 'cut', label: 'Ausschneiden' },
      { role: 'copy', label: 'Kopieren' },
      { role: 'paste', label: 'Einsetzen' },
      { role: 'pasteAndMatchStyle', label: 'Einsetzen und Stil anpassen' },
      { role: 'selectAll', label: 'Alles auswählen' },
      { type: 'separator' },
      p('Auf der Seite suchen …', 'Cmd+F', () => oeffneSuche())
    ] },
    { label: 'Darstellung', submenu: [
      p('Neu laden', 'Cmd+R', () => { const t = tabs.get(aktiv); if (t && !t.intern) t.view.webContents.reload(); }),
      p('Alle Tabs', 'Shift+Cmd+A', () => zeigeUebersicht(!uebersicht)),
      p('KI-Seite', 'Shift+Cmd+K', () => kiSchalten()),
      p('Geteilte Ansicht', 'Shift+Cmd+S', () => { const t = tabs.get(aktiv); if (partnerVon(t)) teilungAufheben(t); else teileMit(t); }),
      p('Leseansicht', 'Shift+Cmd+R', () => leseansichtSchalten(tabs.get(aktiv))),
      p('Bild-in-Bild', 'Alt+Cmd+P', () => pip(tabs.get(aktiv), 'schalten')),
      { type: 'separator' },
      p('Vergrößern', 'Cmd+Plus', () => { const t = tabs.get(aktiv); if (t && !t.intern) t.view.webContents.setZoomLevel(Math.min(t.view.webContents.getZoomLevel() + 0.5, 4)); }),
      p('Verkleinern', 'Cmd+-', () => { const t = tabs.get(aktiv); if (t && !t.intern) t.view.webContents.setZoomLevel(Math.max(t.view.webContents.getZoomLevel() - 0.5, -3)); }),
      p('Originalgröße', 'Cmd+0', () => { const t = tabs.get(aktiv); if (t && !t.intern) t.view.webContents.setZoomLevel(0); }),
      { type: 'separator' },
      p('Vollbild', 'Ctrl+Cmd+F', (f) => f.win.setFullScreen(!f.win.isFullScreen())),
      p('Entwicklerwerkzeuge', 'Alt+Cmd+I', () => { const t = tabs.get(aktiv); if (t && !t.intern) t.view.webContents.toggleDevTools(); })
    ] },
    { label: 'Verlauf', submenu: [
      p('Zurück', 'Cmd+[', () => { const t = tabs.get(aktiv); if (t && verlauf(t.view.webContents).zurueck) t.view.webContents.navigationHistory.goBack(); }),
      p('Vorwärts', 'Cmd+]', () => { const t = tabs.get(aktiv); if (t && verlauf(t.view.webContents).vor) t.view.webContents.navigationHistory.goForward(); }),
      { type: 'separator' },
      p('Ganzen Verlauf zeigen', 'Cmd+Y', () => oeffneSeite('verlauf')),
      p('Downloads', 'Cmd+J', () => oeffneSeite('downloads'))
    ] },
    { label: 'Lesezeichen', submenu: [
      p('Lesezeichen setzen', 'Cmd+D', () => befehl('lesezeichen', null)),
      p('Alle Lesezeichen', 'Shift+Cmd+O', () => oeffneSeite('lesezeichen'))
    ] },
    { label: 'Fenster', role: 'windowMenu', submenu: [
      { role: 'minimize', label: 'Im Dock ablegen' },
      { role: 'zoom', label: 'Zoomen' },
      { type: 'separator' },
      p('Nächster Tab', 'Ctrl+Tab', () => nachbar(1)),
      p('Vorheriger Tab', 'Ctrl+Shift+Tab', () => nachbar(-1)),
      { type: 'separator' },
      { role: 'front', label: 'Alle nach vorne bringen' }
    ] }
  ]));
}

function starteGlimm() {
  stelleMenue();
  if (MAC) app.setAboutPanelOptions({ applicationName: 'Glimm', applicationVersion: app.getVersion(), copyright: 'Glimm – dein eigener Browser' });
  if (MAC && !app.isPackaged && app.dock) { try { app.dock.setIcon(path.join(__dirname, 'build', 'icon.png')); } catch (e) { /* egal */ } }
  const daten = ladeSitzung();
  appsVorbereiten();
  try { erw.starte(); } catch (e) { console.error('Erweiterungen nicht gestartet:', e); }
  stelleWiederHer(daten);
  update.starte(meldeZustand, einst.autoUpdate);
  windowsSymboleAuffrischen();
  if (einst.konnektor) konnektorSchalten(true);
  sync.starte();
  if (einst.absturzberichte && schutz.letzterLaufAbgestuerzt()) absturzMerken('Start', 'Glimm wurde beim letzten Mal nicht sauber beendet');

  // Nur für die Entwicklung, siehe test/rauchtest.js
  if (process.env.GLIMM_TEST) {
    require(process.env.GLIMM_TEST_DATEI || './test/rauchtest.js')({
      fenster: () => (ersteF() ? ersteF().win : null),
      befehl: (t, d) => { nimm(ersteF()); befehl(t, d); },
      befehlIn: (f, t, d) => { nimm(f); befehl(t, d); },
      fensterListe: () => [...fensterListe.values()],
      zustand: () => { sichere(); return zustand(); },
      verschiebeTab: verschiebeTab,
      erw: erw,
      lade: (u) => tabs.get(aktiv).view.webContents.downloadURL(u),
      sync: sync,
      konto: konto,
      pwTest: (origin, user, pass) => { pwLaden().push({ origin: origin, user: user, geheim: safeStorage.encryptString(pass).toString('base64'), zeit: Date.now() }); pwSichern(); },
      pwKlar: () => pwLaden().map((x) => ({ origin: x.origin, user: x.user, pass: klar(x.geheim) })),
      verlaufListe: () => verlaufListe,
      bericht: (a, t) => schutz.bericht(a, t),
      update: update,
      funkeSammeln: (d) => { const t = tabs.get(aktiv); return funkeSammeln(t, d); },
      funken: () => funkenListe,
      schlafTakt: (ms) => schlafTakt(Date.now() + (ms || 0)),
      tippTakt: (ms) => { tippZuletzt = 0; tippTakt(Date.now() + (ms || 0), true); },
      tippReset: () => { wechsel = []; kopiert = []; },
      schwebeWc: () => { const f = ersteF(); return f && f.schwebe ? f.schwebe.view.webContents : null; },
      tabIntern: (id) => tabs.get(id),
      tabWc: (f) => { if (f) nimm(f); sichere(); const t = tabs.get(aktiv); return t ? t.view.webContents : null; }
    });
  }
}


ipcMain.on('befehl', (ereignis, typ, daten) => {
  // Nur die eigene Oberfläche eines Glimm-Fensters darf Befehle schicken, keine Webseite.
  const f = fensterZu(ereignis.sender);
  if (!f) return;
  nimm(f);
  try { befehl(typ, daten); } catch (e) { console.error('Befehl fehlgeschlagen:', typ, e); }
});

// Eigene App-Kennung: Windows ordnet Fenster und angeheftetes Taskleisten-Symbol darüber zu
if (process.platform === 'win32') app.setAppUserModelId('de.sirseagull69.glimm');

const einzige = app.requestSingleInstanceLock();
if (!einzige) {
  app.quit();
} else {
  schutz.starte(app);
  app.on('second-instance', () => {
    const win = BrowserWindow.getFocusedWindow() || (ersteF() && ersteF().win);
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(starteGlimm);
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => {
    for (const fn of [() => konnektor.stoppe(), () => fern.stoppe(), () => sync.abgleich(), () => sync.stoppe()]) {
      try { fn(); } catch (e) { schutz.bericht('Beenden', e); }
    }
    schutz.sauberBeendet();
  });
}
