// Glimm – Oberfläche. Zeichnet Tableiste, Adresszeile, Startseite,
// Tab-Übersicht und Fehlerseite aus dem Zustand, den main.js schickt.
'use strict';

const FLAMME = 'M50 9C62 27 79 40 79 61A29 29 0 0 1 21 61C21 49 29 40 36 30C38 40 44 45 46 38C48 28 46 18 50 9Z';
const SYMBOLE = {
  zurueck: 'M15 6l-6 6 6 6',
  vor: 'M9 6l6 6-6 6',
  neu: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4',
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  min: 'M6 12h12',
  max: 'M6 6h12v12H6z',
  klein: 'M8 8h10v10H8zM6 14V6h8',
  schloss: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  suche: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  schild: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z',
  raster: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  ton: 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6',
  mond: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z',
  netz: 'M2 9c6-6 14-6 20 0M5.5 12.5c4-4 9-4 13 0M9 16c2-2 4-2 6 0M3 3l18 18'
};
const PALETTE = ['#FF7557', '#8FB8FF', '#8EDDB0', '#F5C451', '#C9A7FF'];
const APPS = [
  { name: 'GitHub', url: 'https://github.com', b: 'G', farbe: '#8FB8FF' },
  { name: 'YouTube', url: 'https://www.youtube.com', b: 'Y', farbe: '#FF9C8A' },
  { name: 'Notion', url: 'https://www.notion.so', b: 'N', farbe: '#F5C451' },
  { name: 'Selbst gfaltet', url: 'https://selbstgfaltet.de', b: 'F', farbe: '#C9A7FF' }
];

let z = null;                       // letzter Zustand aus main.js
const vorschauen = new Map();       // Tab-ID -> Vorschaubild
let filter = 'alle';
let suchtext = '';
let gebaut = false;
const teile = {};

/* ---------- kleine Bauhelfer ---------- */

function el(tag, eigenschaften) {
  const e = document.createElement(tag);
  const p = eigenschaften || {};
  Object.keys(p).forEach((k) => {
    const v = p[k];
    if (v === undefined || v === null || v === false) return;
    if (k === 'klasse') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'klick') e.addEventListener('click', v);
    else if (k === 'stil') Object.keys(v).forEach((s) => { e.style.setProperty(s, v[s]); });
    else if (k === 'aus') e.disabled = true;
    else e.setAttribute(k, v === true ? '' : v);
  });
  for (let i = 2; i < arguments.length; i++) {
    const kind = arguments[i];
    if (kind === null || kind === undefined || kind === false) continue;
    e.append(kind);
  }
  return e;
}

function symbol(name, klasse) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'ic' + (klasse ? ' ' + klasse : ''));
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', SYMBOLE[name]);
  s.append(p);
  return s;
}

function logo(groesse) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 100 100');
  s.setAttribute('width', groesse);
  s.setAttribute('height', groesse);
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', 'Glimm');
  s.setAttribute('class', 'flamme');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', FLAMME);
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', '#FF7557');
  p.setAttribute('stroke-width', '8');
  p.setAttribute('stroke-linejoin', 'round');
  p.setAttribute('class', 'fl-a');
  const c = document.createElementNS(ns, 'circle');
  c.setAttribute('cx', '50'); c.setAttribute('cy', '68'); c.setAttribute('r', '9');
  c.setAttribute('fill', '#FFD2C6');
  c.setAttribute('class', 'fl-k');
  s.append(p, c);
  return s;
}

function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}

function farbeFuer(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

// Seitensymbol: echtes Favicon, sonst Buchstabe auf Farbkachel.
function fav(tab) {
  const h = host(tab.url);
  const app = APPS.find((a) => h && host(a.url) === h);
  const buchstabe = (app ? app.b : (h || tab.titel || 'N').charAt(0)).toUpperCase();
  const kachel = el('span', { klasse: 'fav', text: buchstabe, stil: { background: app ? app.farbe : farbeFuer(h || 'neu') } });
  if (tab.symbol) {
    const bild = el('img', { src: tab.symbol, alt: '' });
    bild.addEventListener('load', () => { kachel.textContent = ''; kachel.style.background = 'transparent'; kachel.append(bild); });
  }
  return kachel;
}

// Echtes Symbol einer festen App nachladen. Solange es nicht da ist (oder der
// Dienst nur ein winziges Standardbild liefert), bleibt der Buchstabe stehen.
function ladeAppSymbol(app, ziel, groesse, beiErfolg) {
  const bild = el('img', { alt: '', width: groesse, height: groesse, draggable: 'false' });
  bild.addEventListener('load', () => {
    if (bild.naturalWidth < 32) return;
    ziel.textContent = '';
    ziel.append(bild);
    if (beiErfolg) beiErfolg();
  });
  bild.src = 'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(host(app.url));
}

function sende(typ, daten) { window.glimm.sende(typ, daten); }
function aktiverTab() { return z ? z.tabs.find((t) => t.id === z.aktiv) : null; }
function imBereich() { return z.tabs.filter((t) => t.bereich === z.bereich); }

/* ---------- Gerüst einmal aufbauen ---------- */

function baue() {
  gebaut = true;

  // Tableiste
  teile.tabs = el('div', { klasse: 'tabs', role: 'tablist' });
  teile.max = el('button', { klasse: 'fk', 'aria-label': 'Maximieren', klick: () => sende('fenster', { was: 'max' }) }, symbol('max'));
  document.getElementById('leiste').append(
    teile.tabs,
    el('button', { klasse: 'ib plus', 'aria-label': 'Neuer Tab', title: 'Neuer Tab (Strg+T)', klick: () => { sende('neuerTab'); fokusAdresse(); } }, symbol('plus')),
    el('div', { klasse: 'zieh' }),
    el('button', { klasse: 'fk', 'aria-label': 'Minimieren', klick: () => sende('fenster', { was: 'min' }) }, symbol('min')),
    teile.max,
    el('button', { klasse: 'fk rot', 'aria-label': 'Schließen', klick: () => sende('fenster', { was: 'zu' }) }, symbol('x'))
  );

  // Adresszeile
  teile.zurueck = el('button', { klasse: 'ib', 'aria-label': 'Zurück', title: 'Zurück (Alt+←)', klick: () => sende('zurueck') }, symbol('zurueck'));
  teile.vor = el('button', { klasse: 'ib', 'aria-label': 'Vorwärts', title: 'Vorwärts (Alt+→)', klick: () => sende('vor') }, symbol('vor'));
  teile.neu = el('button', { klasse: 'ib', 'aria-label': 'Neu laden', title: 'Neu laden (F5)', klick: () => sende('neuLaden') }, symbol('neu'));
  teile.adrSymbol = el('span', { stil: { display: 'flex' } }, symbol('suche'));
  teile.adresse = el('input', { type: 'text', 'aria-label': 'Adresse oder Suche', placeholder: 'Suchen oder Adresse eingeben', spellcheck: 'false', autocomplete: 'off' });
  teile.chip = el('button', { klasse: 'chip', title: 'Werbeblocker ein- oder ausschalten', klick: () => sende('blocker') });
  const formular = el('form', { klasse: 'adr' }, teile.adrSymbol, teile.adresse, teile.chip);
  formular.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = teile.adresse.value.trim();
    if (!text) return;
    sende('gehe', { text: text });
    teile.adresse.blur();
  });
  teile.adresse.addEventListener('focus', () => teile.adresse.select());
  teile.adresse.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { teile.adresse.blur(); zeichneZeile(); }
  });
  teile.alle = el('button', { klasse: 'pille', title: 'Alle Tabs (Strg+Umschalt+A)', klick: () => sende('uebersicht') });
  document.getElementById('zeile').append(teile.zurueck, teile.vor, teile.neu, formular, teile.alle);

  // App-Leiste
  const apps = document.getElementById('apps');
  apps.append(el('span', { stil: { display: 'flex', 'margin-bottom': '6px' } }, logo(30)));
  teile.apps = APPS.slice(0, 5).map((a) => {
    const k = el('button', { klasse: 'app', 'aria-label': a.name, title: a.name, text: a.b, stil: { color: a.farbe }, klick: () => sende('app', { url: a.url }) });
    apps.append(k);
    ladeAppSymbol(a, k, 22);
    return { knopf: k, app: a };
  });

  // Startseite
  const startSuche = el('input', { type: 'text', 'aria-label': 'Suchen oder Adresse eingeben', placeholder: 'Suchen oder Adresse eingeben', spellcheck: 'false', autocomplete: 'off' });
  const startForm = el('form', { klasse: 'such' }, symbol('suche'), startSuche);
  startForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = startSuche.value.trim();
    if (!text) return;
    sende('gehe', { text: text });
    startSuche.value = '';
  });
  teile.startSuche = startSuche;
  const favs = el('div', { klasse: 'favs' });
  APPS.forEach((a) => {
    const kachel = el('span', { klasse: 'kachel', text: a.b, stil: { background: a.farbe } });
    ladeAppSymbol(a, kachel, 36, () => { kachel.style.background = 'transparent'; });
    favs.append(el('button', { klasse: 'karte favk', klick: () => sende('app', { url: a.url }) },
      kachel,
      el('span', { text: a.name })));
  });
  const marke = el('div', { klasse: 'marke' }, logo(52), el('span', {}, 'gl', el('i', { text: 'i' }), 'mm'));
  document.getElementById('start').append(marke, el('h1', { text: 'Wohin heute?' }), startForm, favs);

  // Tab-Übersicht
  teile.seitenl = el('div', { klasse: 'seitenl scroll' });
  teile.titel = el('h1');
  teile.suche = el('input', { type: 'text', 'aria-label': 'Tabs durchsuchen', placeholder: 'Tabs durchsuchen', spellcheck: 'false' });
  teile.suche.addEventListener('input', () => { suchtext = teile.suche.value.trim().toLowerCase(); zeichneGruppen(); });
  teile.filter = el('div', { klasse: 'filter' });
  teile.gruppen = el('div', { stil: { display: 'flex', 'flex-direction': 'column', gap: '18px' } });
  document.getElementById('uebersicht').append(
    teile.seitenl,
    el('div', { klasse: 'haupt scroll' },
      el('div', { klasse: 'kopf' }, teile.titel, el('label', { klasse: 'suchk' }, symbol('suche'), teile.suche)),
      teile.filter,
      teile.gruppen)
  );

  // Fehlerseite
  teile.fehlerTitel = el('h1');
  teile.fehlerText = el('p');
  document.getElementById('fehler').append(
    el('span', { klasse: 'fz' }, symbol('netz')),
    teile.fehlerTitel,
    teile.fehlerText,
    el('button', { klasse: 'knopf', klick: () => sende('neuLaden') }, symbol('neu'), 'Nochmal versuchen')
  );
}

function fokusAdresse() {
  setTimeout(() => {
    const tab = aktiverTab();
    if (tab && tab.intern && z && !z.uebersicht) teile.startSuche.focus();
    else { teile.adresse.focus(); teile.adresse.select(); }
  }, 60);
}

/* ---------- Zeichnen ---------- */

function zeichne() {
  if (!gebaut) baue();
  const b = z.bereiche.find((x) => x.id === z.bereich);
  document.documentElement.style.setProperty('--a', b.farbe);
  document.body.classList.toggle('vollbild', z.vollbild);
  zeichneLeiste();
  zeichneZeile();
  zeichneHinweis();
  zeichneApps();
  zeichneInhalt();
}

function zeichneLeiste() {
  const liste = imBereich();
  teile.tabs.replaceChildren();
  liste.forEach((t) => {
    const an = t.id === z.aktiv && !z.uebersicht;
    const zu = el('span', { klasse: 'zu', role: 'button', 'aria-label': 'Tab schließen', title: 'Tab schließen (Strg+W)' }, symbol('x'));
    zu.addEventListener('click', (e) => { e.stopPropagation(); sende('schliesse', { id: t.id }); });
    const tab = el('button', { klasse: 'tab' + (an ? ' an' : ''), role: 'tab', 'aria-selected': an ? 'true' : 'false', title: t.titel, klick: () => sende('waehle', { id: t.id }) },
      t.laedt ? el('span', { klasse: 'dreh' }) : fav(t),
      el('span', { klasse: 'el', text: t.titel || 'Neuer Tab', stil: { flex: '1' } }),
      t.ton ? symbol('ton') : null,
      zu);
    tab.addEventListener('auxclick', (e) => { if (e.button === 1) sende('schliesse', { id: t.id }); });
    teile.tabs.append(tab);
  });
  teile.max.replaceChildren(symbol(z.maximiert ? 'klein' : 'max'));
  teile.max.setAttribute('aria-label', z.maximiert ? 'Verkleinern' : 'Maximieren');
}

function zeichneZeile() {
  const tab = aktiverTab();
  const b = z.bereiche.find((x) => x.id === z.bereich);
  teile.zurueck.disabled = !tab || !tab.zurueck;
  teile.vor.disabled = !tab || !tab.vor;
  teile.neu.disabled = !tab || tab.intern;
  teile.neu.replaceChildren(symbol(tab && tab.laedt ? 'x' : 'neu'));
  teile.neu.setAttribute('aria-label', tab && tab.laedt ? 'Laden abbrechen' : 'Neu laden');

  if (document.activeElement !== teile.adresse) {
    teile.adresse.value = z.uebersicht ? 'glimm://alle-tabs' : (tab ? tab.url : '');
  }
  const sicher = tab && /^https:/i.test(tab.url) && !z.uebersicht;
  teile.adrSymbol.replaceChildren(symbol(sicher ? 'schloss' : 'suche'));

  const n = tab ? tab.geblockt : 0;
  teile.chip.className = 'chip' + (z.blockerAn ? '' : ' aus');
  teile.chip.replaceChildren(symbol('schild'), z.blockerAn ? (n > 0 ? n + ' blockiert' : 'Blocker an') : 'Blocker aus');

  teile.alle.className = 'pille' + (z.uebersicht ? ' an' : '');
  teile.alle.replaceChildren(symbol('raster'), 'Alle Tabs', el('small', { text: String(imBereich().length) }));
}

// Leiste für Erlaubnis-Fragen (Standort, Kamera ...) unter der Adresszeile.
function zeichneHinweis() {
  const tab = aktiverTab();
  const leiste = document.getElementById('hinweis');
  const zeigen = !!(tab && tab.frage && !z.uebersicht && !z.vollbild);
  leiste.hidden = !zeigen;
  leiste.replaceChildren();
  if (!zeigen) return;
  const id = tab.id;
  leiste.append(
    el('span', { klasse: 'hw' },
      symbol('schild'),
      el('span', { klasse: 'el', text: tab.frage, stil: { flex: '1' } }),
      el('button', { klasse: 'hk', text: 'Ablehnen', klick: () => sende('erlaubnis', { id: id, ja: false }) }),
      el('button', { klasse: 'hk ja', text: 'Erlauben', klick: () => sende('erlaubnis', { id: id, ja: true }) })));
}

function zeichneApps() {
  const tab = aktiverTab();
  const h = tab ? host(tab.url) : '';
  teile.apps.forEach((x) => {
    x.knopf.classList.toggle('an', !!h && !z.uebersicht && h.endsWith(host(x.app.url)));
  });
}

function zeichneInhalt() {
  const tab = aktiverTab();
  const start = document.getElementById('start');
  const ueb = document.getElementById('uebersicht');
  const fehler = document.getElementById('fehler');
  const zeigeUeb = z.uebersicht;
  const zeigeFehler = !zeigeUeb && tab && tab.fehler;
  const zeigeStart = !zeigeUeb && !zeigeFehler && tab && tab.intern;
  ueb.hidden = !zeigeUeb;
  fehler.hidden = !zeigeFehler;
  start.hidden = !zeigeStart;
  if (zeigeUeb) zeichneUebersicht();
  if (zeigeFehler) {
    const h = host(tab.fehler.url || tab.url) || 'Die Seite';
    teile.fehlerTitel.textContent = 'Keine Verbindung';
    teile.fehlerText.textContent = h + ' ist gerade nicht erreichbar. Meistens liegt es am WLAN oder am Kabel. (' + tab.fehler.text + ')';
  }
}

function zeichneUebersicht() {
  // linke Spalte
  const s = teile.seitenl;
  s.replaceChildren();
  if (z.bereiche.length > 1) {
    s.append(el('div', { klasse: 'lbl', text: 'Bereiche' }));
    z.bereiche.forEach((b) => {
      const n = z.tabs.filter((t) => t.bereich === b.id).length;
      s.append(el('button', { klasse: 'ber' + (b.id === z.bereich ? ' an' : ''), klick: () => sende('bereich', { id: b.id }) },
        el('span', { klasse: 'punkt', stil: { background: b.farbe } }),
        el('span', { text: b.name }),
        el('span', { text: n + (n === 1 ? ' Tab' : ' Tabs') })));
    });
  }
  const aktuell = z.bereiche.find((b) => b.id === z.bereich);
  s.append(el('div', { klasse: 'lbl', text: 'Akzentfarbe' }));
  const farben = el('div', { klasse: 'farben' });
  PALETTE.forEach((f) => {
    farben.append(el('button', { klasse: 'sw' + (f.toLowerCase() === aktuell.farbe.toLowerCase() ? ' an' : ''), 'aria-label': 'Farbe ' + f, stil: { background: f }, klick: () => sende('farbe', { id: z.bereich, farbe: f }) }));
  });
  s.append(farben);
  s.append(el('div', { klasse: 'lbl', text: 'Schutz', stil: { 'margin-top': '10px' } }));
  s.append(el('div', { klasse: 'schalterz' },
    el('span', { text: 'Werbung blockieren' }),
    el('button', { klasse: 'tg' + (z.blockerAn ? ' an' : ''), 'aria-label': 'Werbeblocker', 'aria-pressed': z.blockerAn ? 'true' : 'false', klick: () => sende('blocker') })));
  if (z.geschlossen.length) {
    s.append(el('div', { klasse: 'lbl', text: 'Kürzlich geschlossen', stil: { 'margin-top': '10px' } }));
    z.geschlossen.slice(0, 8).forEach((g, i) => {
      s.append(el('button', { klasse: 'zuletzt', title: g.url, klick: () => sende('wiederOeffnen', { index: i }) },
        symbol('neu'), el('span', { klasse: 'el', text: g.titel || g.url, stil: { flex: '1' } })));
    });
  }
  zeichneGruppen();
}

function zeichneGruppen() {
  if (!z) return;
  const liste = imBereich();
  const zaehlung = {};
  liste.forEach((t) => { if (!t.intern) zaehlung[t.url] = (zaehlung[t.url] || 0) + 1; });
  const doppelt = (t) => !t.intern && zaehlung[t.url] > 1;

  const FILTER = [
    ['alle', 'Alle', liste.length],
    ['ton', 'Mit Ton', liste.filter((t) => t.ton).length],
    ['schlaf', 'Schlafend', liste.filter((t) => t.schlafend).length],
    ['dup', 'Doppelt', liste.filter(doppelt).length]
  ];
  teile.filter.replaceChildren();
  FILTER.forEach((f) => {
    teile.filter.append(el('button', { klasse: 'fch' + (filter === f[0] ? ' an' : ''), klick: () => { filter = f[0]; zeichneGruppen(); } },
      f[1], el('span', { text: String(f[2]) })));
  });
  teile.filter.append(el('span', { stil: { flex: '1' } }), el('span', { klasse: 'leise', text: 'Klick öffnet den Tab' }));

  const passt = (t) => {
    if (filter === 'ton' && !t.ton) return false;
    if (filter === 'schlaf' && !t.schlafend) return false;
    if (filter === 'dup' && !doppelt(t)) return false;
    if (suchtext && !((t.titel || '').toLowerCase().includes(suchtext) || (t.url || '').toLowerCase().includes(suchtext))) return false;
    return true;
  };

  const gruppen = new Map();
  liste.filter(passt).forEach((t) => {
    const name = t.intern ? 'Neue Tabs' : (host(t.url) || 'Sonstiges');
    if (!gruppen.has(name)) gruppen.set(name, []);
    gruppen.get(name).push(t);
  });

  const n = liste.length;
  teile.titel.textContent = n + (n === 1 ? ' Tab' : ' Tabs') + ' in ' + gruppen.size + (gruppen.size === 1 ? ' Gruppe' : ' Gruppen');

  teile.gruppen.replaceChildren();
  if (!gruppen.size) {
    teile.gruppen.append(el('div', { klasse: 'leer', text: 'Kein Tab passt zu diesem Filter.' }));
    return;
  }
  let nr = 0;
  gruppen.forEach((tabs, name) => {
    const farbe = (APPS.find((a) => host(a.url) === name) || {}).farbe || farbeFuer(name);
    const raster = el('div', { klasse: 'raster' });
    tabs.forEach((t) => {
      const bild = el('span', { klasse: 'bild' });
      const vorschau = vorschauen.get(t.id);
      if (vorschau) bild.append(el('img', { src: vorschau, alt: '' }));
      else bild.append(el('span', { klasse: 's1' }), el('span', { klasse: 's2' }), el('span', { klasse: 's3' }), el('span', { klasse: 's4' }));
      const marken = el('span', { klasse: 'marken' });
      if (t.ton) marken.append(el('span', { klasse: 'mk', role: 'img', 'aria-label': 'spielt Ton' }, symbol('ton')));
      if (t.schlafend) marken.append(el('span', { klasse: 'mk', role: 'img', 'aria-label': 'schläft' }, symbol('mond')));
      if (doppelt(t)) marken.append(el('span', { klasse: 'mk akz', text: zaehlung[t.url] + '×' }));
      bild.append(marken);
      const zu = el('span', { klasse: 'tkzu', role: 'button', tabindex: '0', 'aria-label': 'Tab schließen' }, symbol('x'));
      zu.addEventListener('click', (e) => { e.stopPropagation(); sende('schliesse', { id: t.id }); });
      const karte = el('button', { klasse: 'tk' + (t.id === z.aktiv ? ' an' : ''), title: t.url || 'Neuer Tab', stil: { 'animation-delay': Math.min(nr * 0.03, 0.5) + 's' }, klick: () => sende('waehle', { id: t.id }) },
        bild,
        el('span', { klasse: 'fuss' }, fav(t), el('span', { klasse: 'el', text: t.titel || 'Neuer Tab' })),
        zu);
      nr += 1;
      raster.append(karte);
    });
    teile.gruppen.append(el('div', { klasse: 'gruppe' },
      el('div', { klasse: 'gkopf' },
        el('span', { klasse: 'punkt', stil: { background: farbe } }),
        el('b', { text: name }),
        el('span', { klasse: 'leise', text: tabs.length + (tabs.length === 1 ? ' Tab' : ' Tabs') })),
      raster));
  });
}

/* ---------- Nachrichten aus dem Hauptprozess ---------- */

window.glimm.bei('zustand', (neu) => {
  const vorher = z;
  z = neu;
  // Vorschauen geschlossener Tabs wegwerfen
  const ids = new Set(z.tabs.map((t) => t.id));
  Array.from(vorschauen.keys()).forEach((id) => { if (!ids.has(id)) vorschauen.delete(id); });
  zeichne();
  if (z.uebersicht && !(vorher && vorher.uebersicht)) {
    teile.suche.value = ''; suchtext = ''; filter = 'alle';
    teile.gruppen.classList.add('frisch');
    setTimeout(() => teile.gruppen.classList.remove('frisch'), 900);
    zeichneGruppen();
  }
});

window.glimm.bei('vorschau', (d) => {
  if (!d || typeof d.bild !== 'string') return;
  vorschauen.set(d.id, d.bild);
  if (z && z.uebersicht) zeichneGruppen();
});

window.glimm.bei('adresse-fokus', () => fokusAdresse());

sende('bereit');
