// Glimm – Chrome-Erweiterungen
// Baut auf electron-chrome-extensions (chrome.tabs, chrome.action, Popups …) und
// electron-chrome-web-store (Herunterladen aus dem Chrome Web Store, Updates) auf.
// Erweiterungen laufen nur in der normalen Sitzung, private Fenster bekommen keine.
//
// Ablage: <userData>/Erweiterungen/<id>/<version>_0/ (aus dem Web Store),
// dazu erweiterungen.json mit ausgeschalteten IDs und selbst geladenen Ordnern.
const { app, session, dialog, webContents } = require('electron');
const path = require('path');
const fs = require('fs');
const { ElectronChromeExtensions } = require('electron-chrome-extensions');
const webStore = require('electron-chrome-web-store');

const ID_MUSTER = /^[a-p]{32}$/;

module.exports = function erstelleErweiterungen(h) {
  // h: Hilfen aus main.js
  //   sitzung()                    -> Session der normalen Tabs
  //   neuerTab(url, aktiv, winId)  -> [webContents, BrowserWindow]
  //   waehleInhalt(wc)             -> Tab mit diesem Inhalt nach vorne holen
  //   schliesseInhalt(wc)          -> Tab schließen
  //   neuesFenster(url)            -> BrowserWindow
  //   frage(text, ja, wc)          -> Promise<boolean> (Abfrage über dem Tab mit wc)
  //   gemeldet()                   -> Oberfläche neu zeichnen
  const ordner = path.join(app.getPath('userData'), 'Erweiterungen');
  const datei = path.join(app.getPath('userData'), 'erweiterungen.json');
  let daten = { aus: [], ordner: [] };
  let ext = null;
  let ses = null;
  let meldung = '';
  let meldungTimer = null;
  let laeuft = new Set();       // IDs, die gerade installiert werden

  function lies() {
    try {
      const d = JSON.parse(fs.readFileSync(datei, 'utf8'));
      daten.aus = Array.isArray(d.aus) ? d.aus.filter((x) => ID_MUSTER.test(x)) : [];
      daten.ordner = Array.isArray(d.ordner) ? d.ordner.filter((x) => typeof x === 'string') : [];
      if (d.ordnerAus && typeof d.ordnerAus === 'object') daten.ordnerAus = d.ordnerAus;
      if (d.ordnerIds && typeof d.ordnerIds === 'object') daten.ordnerIds = d.ordnerIds;
    } catch (e) { /* erster Start */ }
  }
  function schreib() {
    try { fs.writeFileSync(datei, JSON.stringify(daten)); } catch (e) { /* egal */ }
  }
  function melde(text) {
    meldung = text;
    clearTimeout(meldungTimer);
    if (text) meldungTimer = setTimeout(() => { meldung = ''; h.gemeldet(); }, 9000);
    h.gemeldet();
  }

  /* ---------- Dateien lesen ---------- */

  function vergleiche(a, b) {
    const x = String(a).split('.').map(Number);
    const y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const d = (x[i] || 0) - (y[i] || 0);
      if (d) return d;
    }
    return 0;
  }
  function manifestVon(dir) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8').replace(/^﻿/, '')); } catch (e) { return null; }
  }
  // Neueste Version einer Web-Store-Erweiterung: <ordner>/<id>/<version>_0
  function storeOrdner(id) {
    const basis = path.join(ordner, id);
    let best = null;
    try {
      fs.readdirSync(basis, { withFileTypes: true }).forEach((e) => {
        if (!e.isDirectory()) return;
        const dir = path.join(basis, e.name);
        const m = manifestVon(dir);
        if (m && (!best || vergleiche(m.version, best.m.version) > 0)) best = { dir: dir, m: m };
      });
    } catch (e) { /* nicht da */ }
    return best;
  }
  function storeIds() {
    try {
      return fs.readdirSync(ordner, { withFileTypes: true }).filter((e) => e.isDirectory() && ID_MUSTER.test(e.name)).map((e) => e.name);
    } catch (e) { return []; }
  }
  // __MSG_name__ aus _locales auflösen (Deutsch, sonst Standardsprache, sonst Englisch)
  const texte = new Map();
  function uebersetze(dir, m, wert) {
    const s = String(wert || '');
    const t = /^__MSG_(.+)__$/.exec(s);
    if (!t) return s;
    for (const sprache of ['de', m.default_locale, 'en', 'en_US']) {
      if (!sprache) continue;
      const k = dir + '|' + sprache;
      if (!texte.has(k)) {
        try { texte.set(k, JSON.parse(fs.readFileSync(path.join(dir, '_locales', sprache, 'messages.json'), 'utf8').replace(/^﻿/, ''))); } catch (e) { texte.set(k, null); }
      }
      const tab = texte.get(k);
      if (!tab) continue;
      const eintrag = Object.keys(tab).find((x) => x.toLowerCase() === t[1].toLowerCase());
      if (eintrag && tab[eintrag] && tab[eintrag].message) return String(tab[eintrag].message);
    }
    return s;
  }
  const bilder = new Map();
  function bildVon(dir, m) {
    if (bilder.has(dir)) return bilder.get(dir);
    let daten2 = '';
    const icons = m.icons || (m.action && m.action.default_icon) || {};
    const groessen = typeof icons === 'string' ? [[128, icons]] : Object.keys(icons).map((k) => [Number(k), icons[k]]).sort((a, b) => b[0] - a[0]);
    const wahl = groessen.find((g) => g[0] <= 128) || groessen[0];
    if (wahl) {
      try {
        const p = path.join(dir, String(wahl[1]).replace(/^\//, ''));
        if (p.startsWith(dir)) {
          const b = fs.readFileSync(p);
          const art = /\.svg$/i.test(p) ? 'image/svg+xml' : (/\.jpe?g$/i.test(p) ? 'image/jpeg' : 'image/png');
          if (b.length < 400000) daten2 = 'data:' + art + ';base64,' + b.toString('base64');
        }
      } catch (e) { /* ohne Bild */ }
    }
    bilder.set(dir, daten2);
    return daten2;
  }

  /* ---------- Laden ---------- */

  async function lade(dir) {
    const e = await ses.extensions.loadExtension(dir);
    // Manifest V3: Hintergrund (Service Worker) gleich starten, sonst reagiert die
    // Erweiterung erst, wenn eine Seite sie anstößt
    if (e && e.manifest && e.manifest.manifest_version === 3 && e.manifest.background && e.manifest.background.service_worker) {
      await ses.serviceWorkers.startWorkerForScope('chrome-extension://' + e.id).catch(() => {});
    }
    return e;
  }
  function geladen(id) { return !!(ses && ses.extensions.getExtension(id)); }
  // Herkunft einer geladenen oder ausgeschalteten Erweiterung: Web Store oder eigener Ordner
  function quelleVon(id) {
    const s = storeOrdner(id);
    if (s) return { dir: s.dir, m: s.m, quelle: 'store' };
    for (const dir of daten.ordner) {
      const g = ses.extensions.getAllExtensions().find((x) => x.path === dir);
      if (g && g.id === id) return { dir: dir, m: g.manifest, quelle: 'ordner' };
    }
    const o = (daten.ordnerIds || {})[id];
    if (o) { const m = manifestVon(o); if (m) return { dir: o, m: m, quelle: 'ordner' }; }
    return null;
  }

  async function ladeAlle() {
    for (const id of storeIds()) {
      if (daten.aus.includes(id) || geladen(id)) continue;
      const s = storeOrdner(id);
      if (!s) continue;
      try { await lade(s.dir); } catch (e) { console.error('Erweiterung nicht geladen:', id, e.message); }
    }
    daten.ordnerIds = {};
    for (const dir of daten.ordner.slice()) {
      try {
        if (!fs.existsSync(path.join(dir, 'manifest.json'))) continue;
        const vorhanden = ses.extensions.getAllExtensions().find((x) => x.path === dir);
        if (vorhanden) { daten.ordnerIds[vorhanden.id] = dir; continue; }
        // Ausgeschaltet? Dann nur die ID merken (laden, ID lesen, wieder entladen wäre zu viel)
        const kennung = daten.ordnerAus && daten.ordnerAus[dir];
        if (kennung && daten.aus.includes(kennung)) { daten.ordnerIds[kennung] = dir; continue; }
        const e = await lade(dir);
        daten.ordnerIds[e.id] = dir;
      } catch (e) { console.error('Ordner nicht geladen:', dir, e.message); }
    }
    h.gemeldet();
  }

  /* ---------- Start ---------- */

  function starte() {
    lies();
    ses = h.sitzung();
    ext = new ElectronChromeExtensions({
      session: ses,
      createTab: async (d) => h.neuerTab(d.url, d.active !== false, d.windowId),
      selectTab: (wc) => h.waehleInhalt(wc),
      removeTab: (wc) => h.schliesseInhalt(wc),
      createWindow: async (d) => h.neuesFenster(Array.isArray(d.url) ? d.url[0] : d.url),
      removeWindow: async (win) => { if (win && !win.isDestroyed()) win.close(); },
    });
    // Symbole der Erweiterungsknöpfe kommen in der Oberfläche über crx://
    ElectronChromeExtensions.handleCRXProtocol(session.defaultSession);
    // Änderungen an Knöpfen (Zähler, Symbol, Titel) an die Oberfläche weitergeben
    ext.api.browserAction.observers.add({ isDestroyed: () => false, send: () => h.gemeldet(), once: () => {} });
    ses.extensions.on('extension-loaded', () => h.gemeldet());
    ses.extensions.on('extension-unloaded', () => h.gemeldet());

    // Web Store: „Hinzufügen“ direkt auf chromewebstore.google.com, Updates alle paar Stunden
    webStore.installChromeWebStore({
      session: ses,
      extensionsPath: ordner,
      loadExtensions: false,
      autoUpdate: true,
      beforeInstall: async (d) => {
        const name = d.localizedName || (d.manifest && d.manifest.name) || 'Erweiterung';
        let wc = null;
        try { wc = d.frame ? webContents.fromFrame(d.frame) : null; } catch (e) { wc = null; }
        const warnung = ohneFilter(d.manifest) ? ' Achtung: Sie blockt in Glimm nichts.' : '';
        const ok = await h.frage('„' + name + '“ zu Glimm hinzufügen?' + rechteText(d.manifest) + warnung, 'Hinzufügen', wc);
        if (ok) { laeuft.add(d.id); melde('„' + name + '“ wird installiert …'); }
        return { action: ok ? 'allow' : 'deny' };
      },
    }).then(ladeAlle).catch((e) => console.error('Erweiterungen:', e));

    // Nach einer Installation über die Store-Seite: Service Worker starten, melden
    ses.extensions.on('extension-ready', (_e, x) => {
      if (laeuft.has(x.id)) { laeuft.delete(x.id); melde('„' + x.name + '“ ist installiert. Ihr Knopf sitzt oben rechts.'); }
      if (x.manifest && x.manifest.manifest_version === 3 && x.manifest.background && x.manifest.background.service_worker) {
        ses.serviceWorkers.startWorkerForScope('chrome-extension://' + x.id).catch(() => {});
      }
    });
  }

  // Werbeblocker nach Manifest V3 (uBlock Origin Lite, AdGuard …) filtern über
  // declarativeNetRequest. Das kann Electron nicht, sie laufen also, blocken aber nichts.
  function ohneFilter(m) {
    const r = ((m && m.permissions) || []).concat((m && m.optional_permissions) || []);
    return r.includes('declarativeNetRequest') && !r.includes('webRequestBlocking');
  }

  function rechteText(m) {
    const r = [].concat((m && m.permissions) || [], (m && m.host_permissions) || []);
    const alle = r.some((x) => x === '<all_urls>' || /^\*:\/\/\*\/?\*?$/.test(x) || /^https?:\/\/\*\/\*$/.test(x));
    const inhalt = ((m && m.content_scripts) || []).some((c) => (c.matches || []).some((x) => x === '<all_urls>' || /^\*:\/\/\*\//.test(x)));
    return alle || inhalt ? ' Sie kann alle Seiten lesen und ändern.' : '';
  }

  /* ---------- Tabs bekannt machen ---------- */

  function tabDazu(wc, win) {
    if (!ext || wc.session !== ses) return;
    try { ext.addTab(wc, win); } catch (e) { /* egal */ }
  }
  function tabGewaehlt(wc) {
    if (!ext || wc.session !== ses) return;
    try { ext.selectTab(wc); } catch (e) { /* egal */ }
  }
  // Tab in ein anderes Fenster gezogen: nur die Zuordnung ändern (removeTab würde ihn schließen)
  function tabUmgezogen(wc, win) {
    if (!ext || wc.session !== ses) return;
    const store = ext.ctx.store;
    store.tabToWindow.set(wc, win);
    store.addWindow(win);
    try { ext.selectTab(wc); } catch (e) { /* egal */ }
  }

  /* ---------- Für die Oberfläche ---------- */

  // Knöpfe in der Adresszeile (nur eingeschaltete Erweiterungen mit Aktion)
  function knoepfe(wc) {
    if (!ext) return [];
    let st;
    try { st = ext.api.browserAction.getState(); } catch (e) { return []; }
    const tabId = wc ? wc.id : -1;
    return st.actions.filter((a) => geladen(a.id)).sort((a, b) => a.id.localeCompare(b.id)).map((a) => {
      const t = (a.tabs && a.tabs[tabId]) || {};
      const info = Object.assign({}, a, t);
      const e = ses.extensions.getExtension(a.id);
      const q = new URLSearchParams({ tabId: String(tabId), partition: 'persist:privat' });
      if (info.iconModified) q.append('t', String(info.iconModified));
      return {
        id: a.id,
        name: (e && uebersetze(e.path, e.manifest, e.manifest.name)) || a.title || '',
        titel: typeof info.title === 'string' && info.title ? info.title : (e ? uebersetze(e.path, e.manifest, e.manifest.name) : ''),
        text: info.text ? String(info.text).slice(0, 4) : '',
        farbe: info.color || '',
        symbol: 'crx://extension-icon/' + a.id + '/32/2?' + q.toString(),
      };
    });
  }

  // Liste für glimm://erweiterungen
  function liste() {
    if (!ses) return [];
    const ids = new Set([...storeIds(), ...Object.keys(daten.ordnerIds || {})]);
    ses.extensions.getAllExtensions().forEach((e) => ids.add(e.id));
    const raus = [];
    ids.forEach((id) => {
      const g = ses.extensions.getExtension(id);
      const q = quelleVon(id);
      const dir = g ? g.path : q && q.dir;
      const m = g ? g.manifest : q && q.m;
      if (!dir || !m) return;
      const optionen = m.options_ui && m.options_ui.page ? m.options_ui.page : m.options_page;
      raus.push({
        id: id,
        name: uebersetze(dir, m, m.name) || id,
        text: uebersetze(dir, m, m.description).slice(0, 220),
        version: String(m.version || ''),
        an: !!g,
        bild: bildVon(dir, m),
        optionen: !!optionen,
        quelle: q ? q.quelle : 'ordner',
        hinweis: ohneFilter(m) ? 'Blockt in Glimm nichts: Chromes Filter-Schnittstelle (declarativeNetRequest) gibt es in Glimm nicht.' : '',
      });
    });
    return raus.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  function stand() {
    return { liste: liste(), meldung: meldung, laeuft: laeuft.size > 0 };
  }

  /* ---------- Befehle ---------- */

  // Klick auf einen Erweiterungsknopf: Popup öffnen oder chrome.action.onClicked
  function klick(id, wc, r) {
    if (!ext || !wc || !geladen(id)) return;
    const rahmen = { x: Math.round(Number(r && r.x) || 0), y: Math.round(Number(r && r.y) || 0), width: Math.round(Number(r && r.w) || 30), height: Math.round(Number(r && r.h) || 30) };
    try { ext.api.browserAction.activateClick({ extensionId: id, tabId: wc.id, anchorRect: rahmen, alignment: 'bottom left' }); } catch (e) { console.error('Erweiterungsknopf:', e.message); }
  }

  function idAus(text) {
    const t = String(text || '').trim();
    if (ID_MUSTER.test(t)) return t;
    const m = /(?:^|[/?=])([a-p]{32})(?:$|[/?#&])/.exec(t);
    return m ? m[1] : '';
  }

  async function installiere(text) {
    const id = idAus(text);
    if (!id) { melde('Das ist kein Web-Store-Link. Kopier die Adresse der Erweiterung aus dem Chrome Web Store.'); return; }
    if (geladen(id)) { melde('Die ist schon drin.'); return; }
    laeuft.add(id);
    melde('Lade Erweiterung aus dem Chrome Web Store …');
    try {
      daten.aus = daten.aus.filter((x) => x !== id);
      schreib();
      const s = storeOrdner(id);
      const e = s ? await lade(s.dir) : await webStore.installExtension(id, { session: ses, extensionsPath: ordner });
      if (e && e.manifest && e.manifest.manifest_version === 3) await ses.serviceWorkers.startWorkerForScope('chrome-extension://' + e.id).catch(() => {});
      laeuft.delete(id);
      melde('„' + (e ? uebersetze(e.path, e.manifest, e.manifest.name) : id) + '“ ist installiert.');
    } catch (e) {
      laeuft.delete(id);
      const t = String(e && e.message || e);
      if (/Invalid CRX|404|HTTP|fetch/i.test(t)) melde('Nicht gefunden. Stimmt der Link, und bist du online?');
      else if (/manifest/i.test(t)) melde('Diese Erweiterung ist zu alt (Manifest V2) und läuft nicht mehr.');
      else melde('Hat nicht geklappt: ' + t.slice(0, 120));
    }
  }

  async function ordnerLaden(win) {
    const r = await dialog.showOpenDialog(win, { title: 'Entpackte Erweiterung laden', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return;
    await ordnerHinzu(r.filePaths[0]);
  }
  async function ordnerHinzu(dir) {
    if (!fs.existsSync(path.join(dir, 'manifest.json'))) { melde('In dem Ordner liegt keine manifest.json.'); return; }
    try {
      const e = await lade(dir);
      if (!daten.ordner.includes(dir)) daten.ordner.push(dir);
      daten.ordnerIds = daten.ordnerIds || {};
      daten.ordnerIds[e.id] = dir;
      schreib();
      melde('„' + uebersetze(dir, e.manifest, e.manifest.name) + '“ ist geladen.');
    } catch (e) { melde('Konnte den Ordner nicht laden: ' + String(e.message || e).slice(0, 120)); }
  }

  async function schalte(id, an) {
    if (!ID_MUSTER.test(String(id))) return;
    if (!an) {
      if (!daten.aus.includes(id)) daten.aus.push(id);
      const dir = (daten.ordnerIds || {})[id];
      if (dir) { daten.ordnerAus = daten.ordnerAus || {}; daten.ordnerAus[dir] = id; }
      schreib();
      if (geladen(id)) ses.extensions.removeExtension(id);
    } else {
      daten.aus = daten.aus.filter((x) => x !== id);
      schreib();
      const q = quelleVon(id);
      if (q && !geladen(id)) { try { await lade(q.dir); } catch (e) { melde('Konnte sie nicht einschalten.'); } }
    }
    h.gemeldet();
  }

  async function entferne(id) {
    if (!ID_MUSTER.test(String(id))) return;
    const q = quelleVon(id);
    const name = (liste().find((x) => x.id === id) || {}).name || 'Erweiterung';
    daten.aus = daten.aus.filter((x) => x !== id);
    if (q && q.quelle === 'ordner') {
      daten.ordner = daten.ordner.filter((d) => d !== q.dir);
      if (daten.ordnerIds) delete daten.ordnerIds[id];
      if (geladen(id)) ses.extensions.removeExtension(id);
    } else {
      try { await webStore.uninstallExtension(id, { session: ses, extensionsPath: ordner }); } catch (e) { /* egal */ }
    }
    schreib();
    melde('„' + name + '“ ist entfernt.');
  }

  // Einstellungsseite einer Erweiterung
  function optionenAdresse(id) {
    const e = ses && ses.extensions.getExtension(id);
    if (!e) return '';
    const m = e.manifest;
    const seite = m.options_ui && m.options_ui.page ? m.options_ui.page : m.options_page;
    return seite ? 'chrome-extension://' + id + '/' + String(seite).replace(/^\//, '') : '';
  }

  // Darf ein Tab diese chrome-extension://-Adresse öffnen? Nur geladene Erweiterungen.
  function erlaubt(url) {
    const m = /^chrome-extension:\/\/([a-p]{32})\//i.exec(String(url || ''));
    return !!(m && geladen(m[1]));
  }

  // Einträge von Erweiterungen fürs Rechtsklick-Menü der Seite
  function menuePunkte(wc, p) {
    if (!ext || wc.session !== ses) return [];
    let items = [];
    try { items = ext.getContextMenuItems(wc, p) || []; } catch (e) { return []; }
    const raus = [];
    const flach = (liste2, vor) => liste2.forEach((it) => {
      if (!it || it.type === 'separator' || it.visible === false) return;
      const text = (vor ? vor + ' › ' : '') + String(it.label || '').replace(/&&/g, '&');
      if (it.submenu && it.submenu.items) { flach(it.submenu.items, text); return; }
      raus.push({ text: text.length > 46 ? text.slice(0, 45) + '…' : text, aus: it.enabled === false, tu: () => { try { it.click(it, undefined, {}); } catch (e) { /* egal */ } } });
    });
    flach(items, '');
    return raus.slice(0, 12);
  }

  return { starte, tabDazu, tabGewaehlt, tabUmgezogen, knoepfe, stand, klick, installiere, ordnerLaden, ordnerHinzu, schalte, entferne, optionenAdresse, erlaubt, menuePunkte, idAus };
};
