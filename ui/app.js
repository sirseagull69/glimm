// Glimm – Oberfläche. Zeichnet Tableiste, Adresszeile, Startseite,
// Tab-Übersicht und Fehlerseite aus dem Zustand, den main.js schickt.
'use strict';

// Fehler in der Oberfläche nicht verschlucken: in den lokalen Fehlerbericht (Einstellungen › Über Glimm)
(() => {
  let anzahl = 0;
  const melde = (text) => { if (++anzahl <= 20 && window.glimm) window.glimm.sende('fehlerbericht', { text: 'app.js: ' + String(text).slice(0, 2000) }); };
  window.addEventListener('error', (e) => melde(e.error && e.error.stack ? e.error.stack : (e.message + ' (' + e.filename + ':' + e.lineno + ')')));
  window.addEventListener('unhandledrejection', (e) => melde(e.reason && e.reason.stack ? e.reason.stack : e.reason));
})();

// Glimm-Zeichen „Kohle“ (Nils' Wahl 15.12.): ein Kreis, der von unten glüht. Der Name FLAMME bleibt, weil ihn
// Leiste, Tab-Lader und Bau-Animation nutzen. KERN ist der Glutschein unten, der leise atmet.
const FLAMME = 'M32 8A24 24 0 1 1 32 56A24 24 0 1 1 32 8Z';
const KERN = 'M32 42A13 7 0 1 1 32 56A13 7 0 1 1 32 42Z';
const KERN_KLEIN = 'M32 40A15 8.5 0 1 1 32 57A15 8.5 0 1 1 32 40Z';
const SYMBOLE = {
  // Wetter (Startseite)
  sonne: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  mond: 'M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z',
  sonnewolke: 'M8.5 3.5v1.3M3.5 8.5h1.3M5 5l.9.9M12 5l-.9.9M5.9 11a3 3 0 0 1 5.3-3.6M9 19.5h8a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8 12.7a3.4 3.4 0 0 0 1 6.8z',
  mondwolke: 'M11 3.5a4.5 4.5 0 0 0 .9 6.5 4.5 4.5 0 0 1-6.5-1.6A4.5 4.5 0 0 1 11 3.5zM9 19.5h8a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8 12.7a3.4 3.4 0 0 0 1 6.8z',
  regen: 'M7 14.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 6.1 4.2 4.2 0 0 0 7 14.5zM8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5',
  schnee: 'M7 14.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 6.1 4.2 4.2 0 0 0 7 14.5zM8 18.5h.01M12 18.5h.01M16 18.5h.01M10 21.5h.01M14 21.5h.01',
  gewitter: 'M7 14.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 6.1 4.2 4.2 0 0 0 7 14.5zM13 14.5l-2.5 3.5h3.5l-2.5 3.5',
  nebel: 'M7 11.5h10a4 4 0 0 0 .6-7.95M4 15h16M6 18.5h12M8 22h8',
  ki: 'M12 3c.7 4.8 2.6 7 7.5 7.6-4.9.6-6.8 2.8-7.5 7.6-.7-4.8-2.6-7-7.5-7.6C9.4 10 11.3 7.8 12 3zM19 15.5c.3 1.6.9 2.3 2.4 2.5-1.5.2-2.1.9-2.4 2.5-.3-1.6-.9-2.3-2.4-2.5 1.5-.2 2.1-.9 2.4-2.5z',
  zettel: 'M6 3h9l4 4v14H6zM9 11h7M9 14.5h7M9 18h4',
  mehr: 'M6 12h.01M12 12h.01M18 12h.01',
  lupe: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4',
  bild: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9.5h.01',
  kette: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  drucker: 'M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v6H7z',
  code: 'M9 8l-4 4 4 4M15 8l4 4-4 4',
  schere: 'M6 7a2 2 0 1 0 0 .01M6 17a2 2 0 1 0 0 .01M7.7 8.2L19 18M7.7 15.8L19 6',
  einfuegen: 'M9 4h6v3H9zM7 5.5H5v15h14v-15h-2',
  markieren: 'M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M9 9h6v6H9z',
  maske: 'M3 10c2-2 5-2 9-2s7 0 9 2c0 4-2 6-5 6-2 0-3-2-4-2s-2 2-4 2c-3 0-5-2-5-6zM8 11.5h.01M16 11.5h.01',
  kamera: 'M4 7h11v10H4zM15 10l5-3v10l-5-3',
  standort: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  glocke: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  schluessel: 'M14.5 9.5a4 4 0 1 0-1.4 3L20 19.5M17 16.5l2-2M15 14.5l1.5-1.5',
  puzzle: 'M10 4.5a2 2 0 0 1 4 0V6h4v4h-1.5a2 2 0 0 0 0 4H18v4h-4v-1.5a2 2 0 0 0-4 0V18H6v-4h1.5a2 2 0 0 0 0-4H6V6h4z',
  frage: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01',
  zurueck: 'M15 6l-6 6 6 6',
  pinsel: 'M18.5 3.5a2 2 0 0 1 2.8 2.8L12 15.6 8.4 12zM8.4 12c-2.4 0-4 1.6-4 4 0 1.6-.8 2.8-1.9 3.5 1.2.6 2.5 1 4 1 3 0 5.5-2 5.5-4.9',
  tastatur: 'M3.5 6.5h17v11h-17zM7 10h.01M10.5 10h.01M14 10h.01M17.5 10h.01M8 14h8',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.8h.01',
  vor: 'M9 6l6 6-6 6',
  neu: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4',
  x: 'M6 6l12 12M18 6L6 18',
  stift: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  fenster2: 'M4 6h16v12H4zM4 9h16',
  tabneu: 'M4 7h7l2-2h7v14H4zM12 10v6M9 13h6',
  kopie: 'M8 8h11v11H8zM5 16V5h11',
  muell: 'M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3',
  leiste: 'M4 5h16v14H4zM9 5v14',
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
  netz: 'M2 9c6-6 14-6 20 0M5.5 12.5c4-4 9-4 13 0M9 16c2-2 4-2 6 0M3 3l18 18',
  uhr: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  runter: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  zahnrad: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  ordner: 'M3 7h6l2 2h10v10H3z',
  wolke: 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.6 4.2 4.2 0 0 0 7 18z',
  konto: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  post: 'M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7',
  datei: 'M6 3h9l4 4v14H6zM15 3v4h4',
  pause: 'M8 5v14M16 5v14',
  play: 'M8 5l11 7-11 7z',
  muell: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  pfeil: 'M5 12h14M13 6l6 6-6 6',
  haken: 'M5 12.5l4.5 4.5L19 7.5',
  stern: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.5-.8z',
  regler: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  funke: 'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4',
  griff: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  hoch: 'M6 15l6-6 6 6',
  funken: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  buehne: 'M3 5h18M3 19h18M5 5v14M19 5v14M5 5c1.5 4 3.8 6 7 6s5.5-2 7-6',
  ab: 'M6 9l6 6 6-6',
  teilen: 'M3.5 5.5h7.5v13H3.5zM13 5.5h7.5v13H13z',
  buch: 'M4 5.5c2.7-1 5.3-.8 8 1 2.7-1.8 5.3-2 8-1v13c-2.7-1-5.3-.8-8 1-2.7-1.8-5.3-2-8-1zM12 6.5v13',
  pip: 'M3.5 5.5h17v13h-17zM12.5 12h6v4.5h-6z',
};
const PALETTE = ['#E8603C', '#8FB8FF', '#8EDDB0', '#F5C451', '#C9A7FF'];
const AKZENTE = [
  ['#E8603C', 'Glut'], ['#FF7557', 'Koralle'], ['#FF5E7A', 'Himbeere'], ['#FFA24C', 'Orange'], ['#F5C451', 'Gold'], ['#4CC38A', 'Grün'],
  ['#8EDDB0', 'Mint'], ['#5BC8E8', 'Türkis'], ['#8FB8FF', 'Himmel'], ['#7C7CFF', 'Indigo'], ['#C9A7FF', 'Lavendel'],
];
const VERLAEUFE = [
  ['#FF7557,#F5C451', 'Sonnenuntergang'], ['#FF5E5E,#FFB648', 'Glut'], ['#FF8FB8,#C9A7FF', 'Bonbon'],
  ['#8EDDB0,#8FB8FF', 'Aurora'], ['#5BC8E8,#7C7CFF', 'Ozean'], ['#5FE3C0,#C6F36E', 'Limette'],
];
const DESIGNS = [['hell', 'Hell', '#F4F0ED', '#FFFFFF', '#1F1A1C'], ['sand', 'Sand', '#F1E8DA', '#FBF6EE', '#2A2118'], ['nebel', 'Nebel', '#EEF1F6', '#FFFFFF', '#171B24'], ['daemmerung', 'Dämmerung', '#363034', '#2B2629', '#FAF7F8'], ['dunkel', 'Dunkel', '#1E1A1D', '#151214', '#F6F2F4'], ['schwarz', 'Schwarz', '#0E0E10', '#000000', '#F7F7F9'], ['ozean', 'Ozean', '#172234', '#0F1724', '#F0F5FC'], ['wald', 'Wald', '#17241D', '#101A15', '#F0F7F2'], ['pflaume', 'Pflaume', '#24192C', '#1A1220', '#F8F0FB'], ['rose', 'Rosé', '#FBEFF2', '#FFF9FA', '#2A1A20'], ['graphit', 'Graphit', '#242528', '#1B1C1E', '#F4F5F7'], ['mokka', 'Mokka', '#261D18', '#1C1511', '#F8F1EC'], ['mitternacht', 'Mitternacht', '#191936', '#11112A', '#F1F1FD']];
function helligkeit(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const k = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2] > 0.18 ? 1 : 0;
}
function teileFarbe(f) { const t = String(f || '#E8603C').split(','); return [t[0], t[1] || t[0]]; }
function farbFlaeche(f) { const t = teileFarbe(f); return t[0] === t[1] ? t[0] : 'linear-gradient(135deg, ' + t[0] + ', ' + t[1] + ')'; }
function farbWahl(aktuell, beschriftet) {
  const knopf = (f, name) => el('button', { klasse: 'sw' + (f.includes(',') ? ' zwei' : '') + (f.toLowerCase() === String(aktuell).toLowerCase() ? ' an' : ''), 'aria-label': name, title: name, stil: { background: farbFlaeche(f) }, klick: () => sende('farbe', { id: z.bereich, farbe: f }) });
  const eins = el('div', { klasse: 'farben' }, ...AKZENTE.map((a) => knopf(a[0], a[1])));
  const zwei = el('div', { klasse: 'farben' }, ...VERLAEUFE.map((a) => knopf(a[0], a[1])));
  if (!beschriftet) return el('div', { klasse: 'farbwahl' }, eins, zwei);
  return el('div', { klasse: 'farbwahl' }, el('small', { text: 'Einfarbig' }), eins, el('small', { text: 'Zweifarbig' }), zwei);
}

// Favoriten kommen aus den Einstellungen (main.js). Farbe und Buchstabe
// werden aus Name und Adresse abgeleitet.
function favoriten() {
  return (z && z.einst && z.einst.favoriten ? z.einst.favoriten : []).map((f, i) => ({
    index: i, name: f.name, url: f.url, b: (f.name || host(f.url) || '?').charAt(0).toUpperCase(), farbe: farbeFuer(host(f.url))
  }));
}
function leistenApps() {
  return (z && z.einst && z.einst.apps ? z.einst.apps : []).map((f, i) => ({
    index: i, name: f.name, url: f.url, b: (f.name || host(f.url) || '?').charAt(0).toUpperCase(), farbe: farbeFuer(host(f.url))
  }));
}
function appFuer(h) {
  return h ? (leistenApps().find((a) => host(a.url) === h) || favoriten().find((a) => host(a.url) === h)) : null;
}
function layout() { return (z && z.einst && z.einst.layout) || {}; }

let z = null;                       // letzter Zustand aus main.js
const vorschauen = new Map();       // Tab-ID -> Vorschaubild
let filter = 'alle';
let suchtext = '';
let gebaut = false;
const teile = {};

/* ---------- kleine Bauhelfer ---------- */

// Mac: Ampelknöpfe statt eigener Fensterknöpfe, Kürzel mit ⌘ statt Strg
const MAC = window.glimm && window.glimm.plattform === 'darwin';
if (MAC) document.documentElement.classList.add('mac');
// Gleiche Regeln wie tastenText() in main.js
function tastenText(t) {
  if (!MAC || typeof t !== 'string') return t;
  return t
    .replace(/Strg\+Umschalt\+Entf/g, '⇧⌘⌫')
    .replace(/Strg\+H\b/g, '⌘Y')
    .replace(/Strg\+Tab/g, '⌃Tab')
    .replace(/Strg\+Umschalt\+(\S)/g, '⇧⌘$1')
    .replace(/Strg\+/g, '⌘')
    .replace(/Alt\+←/g, '⌘[').replace(/Alt\+→/g, '⌘]')
    .replace(/\bF5\b/g, '⌘R').replace(/\bF11\b/g, '⌃⌘F').replace(/\bF12\b/g, '⌥⌘I');
}

function el(tag, eigenschaften) {
  const e = document.createElement(tag);
  const p = eigenschaften || {};
  Object.keys(p).forEach((k) => {
    const v = p[k];
    if (v === undefined || v === null || v === false) return;
    if (k === 'klasse') e.className = v;
    else if (k === 'text') e.textContent = tastenText(v);
    else if (k === 'klick') e.addEventListener('click', v);
    else if (k === 'stil') Object.keys(v).forEach((s) => { e.style.setProperty(s, v[s]); });
    else if (k === 'aus') e.disabled = true;
    else e.setAttribute(k, v === true ? '' : (k === 'title' || k === 'aria-label' ? tastenText(v) : v));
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

// Graue Kohle ohne Glut: für Fehlerseiten und leere Listen
function leerZustand(satz) {
  return el('div', { klasse: 'leerzustand' }, graueFlamme(56), el('span', { text: satz }));
}
function graueFlamme(groesse) {
  const f = logo(groesse, true);
  f.classList.add('grau');
  return f;
}

let logoNr = 0;
// Glimm-Zeichen „Nova“ (Nils' Wahl 15.12. abends): eine Nova geht hinter Glutwellen am Horizont auf,
// mit Lichtstreifen, Strahlen und Linsenreflexen. Rundes Abzeichen wie ein App-Symbol. Klein (≤ 20 px)
// ohne Sterne und Reflexe, damit es im Tab nicht matscht. Nur Präsentations-Attribute (CSP erlaubt keine style-Attribute).
const NOVA_WELLEN = ['M0 37C10 33 18 35 26 37S44 41 64 34', 'M0 42C14 36 26 46 40 41S56 37 64 40', 'M0 48C16 43 30 52 46 47S58 45 64 47', 'M0 55C18 51 34 58 64 53'];
function novaSvg(id, klein) {
  const r = (L, w, a, f, o) => '<path d="M32 ' + (36.5 - L) + 'L' + (32 + w) + ' 36.5L32 ' + (36.5 + L) + 'L' + (32 - w) + ' 36.5Z" fill="' + f + '" opacity="' + o + '" transform="rotate(' + a + ' 32 36.5)"/>';
  const d = '<defs>'
    + '<linearGradient id="' + id + 'h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="nv-h0"/><stop offset=".45" class="nv-h1"/><stop offset=".62" class="nv-h2"/><stop offset="1" class="nv-h3"/></linearGradient>'
    + '<radialGradient id="' + id + 'b" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".12" stop-color="#FFF1DC" stop-opacity=".95"/><stop offset=".3" stop-color="#FFC27A" stop-opacity=".55"/><stop offset=".6" stop-color="#FF8A4C" stop-opacity=".18"/><stop offset="1" stop-color="#FF8A4C" stop-opacity="0"/></radialGradient>'
    + '<linearGradient id="' + id + 's" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFB07A" stop-opacity="0"/><stop offset=".3" stop-color="#FFC99A" stop-opacity=".55"/><stop offset=".5" stop-color="#FFFFFF"/><stop offset=".7" stop-color="#FFC99A" stop-opacity=".55"/><stop offset="1" stop-color="#FFB07A" stop-opacity="0"/></linearGradient>'
    + '<linearGradient id="' + id + 'p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9D2" stop-opacity="0"/><stop offset=".5" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFE9D2" stop-opacity="0"/></linearGradient>'
    + [['#F07040', '#A8341A'], ['#C24A26', '#6E1E10'], ['#86301A', '#3A0F08'], ['#4E160C', '#1C0605']].map((c, i) => '<linearGradient id="' + id + 'w' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="nv-w' + i + 'a" stop-color="' + c[0] + '"/><stop offset="1" class="nv-w' + i + 'b" stop-color="' + c[1] + '"/></linearGradient>').join('')
    + '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".26"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>'
    + '<clipPath id="' + id + 'c"><circle cx="32" cy="32" r="30"/></clipPath></defs>';
  let innen = '<rect width="64" height="64" fill="url(#' + id + 'h)"/>';
  if (!klein) innen += '<g class="nv-sterne" fill="#FFE9D2"><circle cx="15" cy="15" r=".9"/><circle cx="47" cy="10" r="1.1"/><circle cx="53" cy="22" r=".7" opacity=".7"/></g>';
  innen += '<circle cx="32" cy="36.5" r="22" fill="url(#' + id + 'b)" opacity=".8"/>';
  innen += NOVA_WELLEN.map((w, i) => '<path d="' + w + 'V64H0Z" fill="url(#' + id + 'w' + i + ')"/>').join('');
  innen += '<ellipse cx="32" cy="47" rx="3.2" ry="11" fill="url(#' + id + 'b)" opacity=".55"/>';
  let licht = '<g class="nv-licht"><circle cx="32" cy="36.5" r="13" fill="url(#' + id + 'b)"/>';
  licht += r(klein ? 18 : 22, klein ? 1.5 : 1.1, 0, 'url(#' + id + 'p)', 1);
  if (!klein) licht += r(9, .9, 45, '#FFE3C2', .8) + r(9, .9, -45, '#FFE3C2', .8)
    + '<circle cx="23" cy="25" r="3.4" fill="none" stroke="#FFB98A" stroke-width=".7" opacity=".55"/><circle cx="17.5" cy="18" r="1.6" fill="#FFC99A" opacity=".45"/><circle cx="12" cy="11" r="4.5" fill="#FF9A55" opacity=".12"/><circle cx="41" cy="44" r="2" fill="#9FD3FF" opacity=".22"/>';
  licht += '<g class="nv-streif"><ellipse cx="32" cy="36.5" rx="30" ry="' + (klein ? 2 : 1.5) + '" fill="url(#' + id + 's)"/><ellipse cx="32" cy="36.5" rx="26" ry="4.5" fill="url(#' + id + 's)" opacity=".3"/></g>';
  licht += '<circle class="nv-kern" cx="32" cy="36.5" r="' + (klein ? 4 : 3.2) + '" fill="#FFFFFF"/></g>';
  return d + '<g clip-path="url(#' + id + 'c)">' + innen + licht + (klein ? '' : '<ellipse cx="32" cy="10" rx="22" ry="9" fill="url(#' + id + 'g)"/>') + '</g>'
    + '<circle cx="32" cy="32" r="29.4" fill="none" stroke="#FFFFFF" stroke-opacity=".14" stroke-width="1.2"/>';
}
function logo(groesse, still, einzeichnen) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 64 64');
  s.setAttribute('width', groesse);
  s.setAttribute('height', groesse);
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', 'Glimm');
  s.setAttribute('class', 'flamme nova' + (still ? ' still' : '') + (einzeichnen ? ' zeichnen' : ''));
  s.innerHTML = novaSvg('nv' + (++logoNr), groesse <= 20);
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
function orbit() {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 16 16');
  s.setAttribute('class', 'orbit');
  s.setAttribute('aria-label', 'Lädt');
  const ring = document.createElementNS(ns, 'circle');
  ring.setAttribute('cx', '8'); ring.setAttribute('cy', '8'); ring.setAttribute('r', '6.6'); ring.setAttribute('class', 'o-ring');
  const bogen = document.createElementNS(ns, 'circle');
  bogen.setAttribute('cx', '8'); bogen.setAttribute('cy', '8'); bogen.setAttribute('r', '6.6'); bogen.setAttribute('class', 'o-bogen');
  bogen.setAttribute('pathLength', '43');
  const f = document.createElementNS(ns, 'path');
  f.setAttribute('d', FLAMME);
  f.setAttribute('class', 'o-flamme');
  f.setAttribute('transform', 'translate(4.8 4.8) scale(.1)');
  s.append(ring, bogen, f);
  return s;
}

function fav(tab) {
  if (tab.intern) {
    // Glimm-Seiten: kleine Kachel im Akzent-Verlauf mit passendem Symbol
    const sym = { einstellungen: 'zahnrad', verlauf: 'uhr', downloads: 'runter', lesezeichen: 'stern', anpassen: 'regler', erweiterungen: 'puzzle' }[tab.intern];
    if (sym) return el('span', { klasse: 'fav gk' }, symbol(sym));
    return el('span', { klasse: 'fav gk' }, logo(16, true));
  }
  const h = host(tab.url);
  const app = appFuer(h);
  const buchstabe = (app ? app.b : (h || tab.titel || 'N').charAt(0)).toUpperCase();
  const kachel = el('span', { klasse: 'fav', text: buchstabe, stil: { background: app ? app.farbe : farbeFuer(h || 'neu') } });
  const symbolDaten = tab.symbol || logoFuer(tab.url);
  if (!tab.symbol && symbolDaten) {
    kachel.textContent = ''; kachel.style.background = 'transparent';
    kachel.append(el('img', { src: symbolDaten, alt: '', draggable: 'false' }));
  } else if (tab.symbol && tab.symbol.startsWith('data:')) {
    kachel.textContent = ''; kachel.style.background = 'transparent';
    kachel.append(el('img', { src: tab.symbol, alt: '', draggable: 'false' }));
  } else if (tab.symbol) {
    const bild = el('img', { src: tab.symbol, alt: '' });
    bild.addEventListener('load', () => { kachel.textContent = ''; kachel.style.background = 'transparent'; kachel.append(bild); });
  }
  return kachel;
}

// Echtes Symbol einer festen App nachladen. Solange es nicht da ist (oder der
// Dienst nur ein winziges Standardbild liefert), bleibt der Buchstabe stehen.
function ladeAppSymbol(app, ziel, groesse, beiErfolg) {
  const logo = logoFuer(app.url);
  if (!logo) return;
  ziel.textContent = '';
  ziel.append(el('img', { src: logo, alt: '', width: groesse, height: groesse, draggable: 'false' }));
  if (beiErfolg) beiErfolg();
}
// Echte Logos je Seite, gesammelt vom Hauptprozess (logos.js): host -> Daten-URL
let logoKarte = {};
let logoStand = 0;
// Mitgelieferte Logos (ui/logos, aus den freien Icon-Sets „logos“ CC0 und „vscode-icons“ MIT):
// sofort und offline da, auch beim allerersten Start
const EINGEBAUT = {
  'web.whatsapp.com': 'whatsapp', 'whatsapp.com': 'whatsapp', 'outlook.office.com': 'outlook', 'outlook.live.com': 'outlook', 'outlook.office365.com': 'outlook',
  'teams.microsoft.com': 'teams', 'teams.live.com': 'teams', 'mail.google.com': 'gmail', 'gmail.com': 'gmail', 'drive.google.com': 'drive',
  'calendar.google.com': 'kalender', 'youtube.com': 'youtube', 'm.youtube.com': 'youtube', 'music.youtube.com': 'youtube',
  'open.spotify.com': 'spotify', 'spotify.com': 'spotify', 'netflix.com': 'netflix', 'notion.so': 'notion', 'notion.com': 'notion',
  'github.com': 'github', 'claude.ai': 'claude', 'claude.com': 'claude',
  // KIs der KI-Seite (Copilot hat kein freies Logo, dort bleibt das Favicon)
  'chatgpt.com': 'chatgpt', 'chat.openai.com': 'chatgpt', 'gemini.google.com': 'gemini', 'chat.mistral.ai': 'lechat',
  'perplexity.ai': 'perplexity', 'grok.com': 'grok', 'chat.deepseek.com': 'deepseek',
};
function logoFuer(url) {
  let h = '';
  try { h = new URL(url).hostname.toLowerCase(); } catch (e) { return ''; }
  if (!h) return '';
  const ohne = h.replace(/^www\./, '');
  if (EINGEBAUT[ohne]) return 'logos/' + EINGEBAUT[ohne] + '.svg';
  return logoKarte[h] || logoKarte[ohne] || logoKarte['www.' + ohne] || '';
}
window.glimm.bei('logos', (d) => {
  logoKarte = d && typeof d === 'object' ? d : {};
  logoStand += 1;
  // Alles, was Symbole zwischenspeichert, neu zeichnen lassen
  teile.appSig = ''; teile.favSig = ''; teile.lSig = ''; teile.vSig = '';
  if (z) zeichne();
});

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
  teile.chip = el('button', { type: 'button', klasse: 'chip', title: 'Werbeblocker ein- oder ausschalten', klick: () => sende('blocker') });
  teile.stern = el('button', { type: 'button', klasse: 'stern', 'aria-label': 'Lesezeichen', title: 'Lesezeichen setzen (Strg+D)', klick: (e) => sternFeld(e) }, symbol('stern'));
  teile.vbox = el('div', { klasse: 'vorschl', role: 'listbox', hidden: true });
  // KI-Knopf im Adressfeld: mit Text fragt er Claude, leer schaltet er das Feld auf „Frag Claude …“
  teile.adrKi = el('button', { type: 'button', klasse: 'adrki', 'aria-label': 'KI fragen', klick: () => {
    const text = teile.adresse.value.trim();
    if (text && !kiFrageModus && !istAdresseText(text)) { frageKi(text); return; }
    if (text && kiFrageModus) { frageKi(text); return; }
    kiFrageModus = true;
    teile.adresse.value = '';
    zeichneAdrKi();
    teile.adresse.focus();
  } });
  // Leseansicht und Bild-in-Bild: erscheinen nur, wo es sich lohnt (Artikel bzw. Video auf der Seite)
  teile.lesenK = el('button', { type: 'button', klasse: 'stern lesenk', hidden: true, 'aria-label': 'Leseansicht', klick: () => sende('lesen') }, symbol('buch'));
  teile.pipK = el('button', { type: 'button', klasse: 'stern pipk', hidden: true, 'aria-label': 'Bild-in-Bild', klick: () => sende('pip') }, symbol('pip'));
  const formular = el('form', { klasse: 'adr' }, teile.adrSymbol, teile.adresse, teile.adrKi, teile.pipK, teile.lesenK, teile.stern, teile.chip, teile.vbox);
  teile.erw = el('div', { klasse: 'erwleiste', role: 'toolbar', 'aria-label': 'Erweiterungen' });
  formular.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = teile.adresse.value.trim();
    if (!text) return;
    if (kiFrageModus) { frageKi(text); return; }
    sende('gehe', { text: text });
    teile.adresse.blur();
  });
  teile.adresse.addEventListener('focus', () => teile.adresse.select());
  teile.adresse.addEventListener('input', () => {
    vs.text = teile.adresse.value;
    vs.auswahl = -1;
    if (!vs.text.trim()) { vs.verlauf = []; schliesseVorschlaege(); return; }
    vs.offen = true;
    if (!vs.ueber) { vs.ueber = true; sende('ueberlagerung', { an: true }); }
    baueVorschlaege();
    sende('vorschlaege', { text: vs.text });
  });
  teile.adresse.addEventListener('blur', () => { schliesseVorschlaege(); if (kiFrageModus) { kiFrageModus = false; zeichneAdrKi(); } });
  teile.adresse.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!vs.offen || !vs.liste.length) return;
      e.preventDefault();
      const n = vs.liste.length;
      vs.auswahl = e.key === 'ArrowDown' ? (vs.auswahl + 1) % n : (vs.auswahl <= 0 ? n - 1 : vs.auswahl - 1);
      zeichneVorschlaege();
    } else if (e.key === 'Enter' && e.shiftKey && teile.adresse.value.trim() && !z.privat) {
      // Umschalt+Enter: Claude fragen statt suchen
      e.preventDefault();
      frageKi(teile.adresse.value.trim());
    } else if (e.key === 'Enter' && vs.offen && vs.auswahl >= 0) {
      e.preventDefault();
      waehleVorschlag(vs.liste[vs.auswahl]);
    } else if (e.key === 'Escape') {
      if (vs.offen) schliesseVorschlaege();
      else { teile.adresse.blur(); zeichneZeile(); }
    }
  });
  teile.alle = el('button', { klasse: 'ib alle', 'aria-label': 'Alle Tabs', title: 'Alle Tabs (Strg+Umschalt+A)', klick: () => sende('uebersicht') });
  teile.max2 = el('button', { klasse: 'fk', 'aria-label': 'Maximieren', klick: () => sende('fenster', { was: 'max' }) }, symbol('max'));
  teile.fensterZeile = el('div', { klasse: 'fzeile' },
    el('div', { klasse: 'zieh2' }),
    el('button', { klasse: 'fk', 'aria-label': 'Minimieren', klick: () => sende('fenster', { was: 'min' }) }, symbol('min')),
    teile.max2,
    el('button', { klasse: 'fk rot', 'aria-label': 'Schließen', klick: () => sende('fenster', { was: 'zu' }) }, symbol('x')));
  teile.update = el('button', { klasse: 'pille an update', hidden: true, title: 'Neue Glimm-Version ist geladen. Klicken zum Neustarten, deine Tabs bleiben.', klick: () => sende('updateStarten') });
  teile.ladebalken = el('div', { klasse: 'ladebalken', 'aria-hidden': 'true' }, el('i'));
  teile.privatHinweis = el('span', { klasse: 'pille privatpille', title: 'Privates Fenster: kein Verlauf, keine Cookies nach dem Schließen' }, symbol('maske'), 'Privat');
  teile.kiKnopf = el('button', { klasse: 'pille kiknopf', klick: () => sende('ki') });
  teile.teilenK = el('button', { klasse: 'ib teilenk', 'aria-label': 'Geteilte Ansicht', 'aria-haspopup': 'dialog', title: 'Geteilte Ansicht: zwei Seiten nebeneinander (Strg+Umschalt+S)', klick: (e) => teilenMenue(e) }, el('span', { klasse: 'teilbild' }, el('i'), el('i')));
  teile.funkenZahl = el('span', { klasse: 'funkenzahl' });
  teile.funkenK = el('button', { klasse: 'ib funkenk fkleer', 'aria-label': 'Funken', 'aria-haspopup': 'dialog', klick: (e) => funkenMenue(e) }, el('span', { klasse: 'funkenbild' }, symbol('funken')), teile.funkenZahl);
  teile.claude = el('span', { klasse: 'pille claudepille', hidden: true, title: 'Claude bedient Glimm gerade über den Konnektor (Einstellungen › KI und Claude)' }, symbol('funke'), 'Claude');
  teile.buehne = el('button', { klasse: 'pille buehnepille', title: 'Bühne wechseln (' + (MAC ? '⌘⌥1 … 9' : 'Strg+Umschalt+1 … 9') + ')', klick: (e) => buehnenMenue(e) });
  document.getElementById('zeile').append(teile.zurueck, teile.vor, teile.neu, formular, teile.erw, teile.claude, teile.privatHinweis, teile.update, teile.teilenK, teile.funkenK, teile.kiKnopf, teile.buehne, teile.alle, teile.fensterZeile, teile.ladebalken);

  // App-Leiste
  const apps = document.getElementById('apps');
  teile.kopf = el('div', { klasse: 'akopf' },
    el('button', { klasse: 'heim', 'aria-label': 'Startseite', title: 'Startseite', klick: () => sende('gehe', { text: 'glimm://start' }) }, logo(30), el('span', { klasse: 'heimwort' }, 'gl', el('i', { text: 'i' }), 'mm')),
    el('button', { klasse: 'neutab', title: 'Neuer Tab (Strg+T)', klick: () => { sende('neuerTab'); fokusAdresse(); } }, symbol('plus'), el('span', { text: 'Neuer Tab' })));
  apps.append(teile.kopf);
  teile.appLeiste = el('div', { klasse: 'appleiste' });
  teile.apps = [];
  // Überschrift nur in der Leiste mit Namen sichtbar
  apps.append(el('div', { klasse: 'lbl aueber', text: 'Apps' }), teile.appLeiste);
  teile.luecke = el('span', { klasse: 'luecke' });
  apps.append(teile.luecke);
  teile.unten = el('div', { klasse: 'unten' });
  apps.append(teile.unten);
  teile.seitenKnoepfe = {};
  [['lesezeichen', 'stern', 'Lesezeichen', 'Strg+Umschalt+O'], ['verlauf', 'uhr', 'Verlauf', 'Strg+H'], ['downloads', 'runter', 'Downloads', 'Strg+J'], ['anpassen', 'regler', 'Anpassen', ''], ['einstellungen', 'zahnrad', 'Einstellungen', 'Strg+,']].forEach((x) => {
    const titel = x[2] + (x[3] ? ' (' + x[3] + ')' : '');
    const k = el('button', { klasse: 'app sk', 'aria-label': titel, title: titel, klick: () => sende('seite', { name: x[0] }) }, symbol(x[1]), el('span', { klasse: 'aname', text: x[2] }));
    teile.seitenKnoepfe[x[0]] = k;
    teile.unten.append(k);
  });
  // Glimm-Konto: nur angemeldet sichtbar, Punkt zeigt den Sync (grün = abgeglichen, Koralle = Problem)
  teile.kontoKnopf = el('button', { klasse: 'app sk kontoknopf', 'aria-label': 'Glimm-Konto', title: 'Glimm-Konto', hidden: true, klick: () => { springeZu = 'sync'; sende('seite', { name: 'einstellungen' }); } },
    symbol('konto'), el('span', { klasse: 'aname', text: 'Konto' }), el('i', { klasse: 'kpunkt' }));
  teile.unten.insertBefore(teile.kontoKnopf, teile.seitenKnoepfe.anpassen);
  teile.dlZahl = el('span', { klasse: 'zahl', hidden: true });
  teile.seitenKnoepfe.downloads.append(teile.dlZahl);

  // Startseite
  const startSuche = el('input', { type: 'text', 'aria-label': 'Suchen oder Adresse eingeben', placeholder: 'Suchen oder Adresse eingeben', spellcheck: 'false', autocomplete: 'off' });
  // Kleiner KI-Knopf rechts im Suchfeld: mit Text fragt er die KI direkt, sonst öffnet er die KI-Seite
  teile.startKi = el('button', { type: 'button', klasse: 'startki', 'aria-label': 'KI fragen', title: 'KI fragen', klick: () => {
    const text = startSuche.value.trim();
    if (text) { sende('kiAuftrag', { was: 'frage', text: text }); startSuche.value = ''; } else sende('ki', { an: true });
  } });
  const startForm = el('form', { klasse: 'such' }, symbol('suche'), startSuche, teile.startKi);
  startForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = startSuche.value.trim();
    if (!text) return;
    sende('gehe', { text: text });
    startSuche.value = '';
  });
  teile.startSuche = startSuche;
  const favs = el('div', { klasse: 'favs' });
  teile.favs = favs;
  const marke = el('div', { klasse: 'marke' }, logo(48, false, true), el('span', { klasse: 'wort' }, ...['g', 'l', 'i', 'm', 'm'].map((b, n) => el(b === 'i' ? 'i' : 'b', { text: b, stil: { 'animation-delay': (2.15 + n * 0.07).toFixed(2) + 's' } }))));
  teile.nochmal = el('button', { type: 'button', klasse: 'nochmal', title: 'Die Bau-Animation nochmal ansehen', klick: () => spieleAufbau() }, symbol('neu'), 'Nochmal aufbauen');
  // Lebendige Startseite: Uhr und Datum oben links, Wetter oben rechts, Gruß als Überschrift mit Tagesspruch darunter,
  // zuletzt gesammelte Funken unter den Favoriten (alles in Einstellungen › Startseite abschaltbar)
  teile.uhrZeit = el('b', { klasse: 'uzeit' });
  teile.uhrDatum = el('span', { klasse: 'udatum' });
  teile.uhr = el('div', { klasse: 'tuhr' }, teile.uhrZeit, teile.uhrDatum);
  teile.wetter = el('button', { type: 'button', klasse: 'twetter', hidden: true, 'aria-haspopup': 'dialog', klick: (e) => wetterMenue(e) });
  teile.startH1 = el('h1', { text: 'Wohin heute?' });
  teile.gruss = el('p', { klasse: 'tagesgruss' });
  teile.startFunken = el('div', { klasse: 'startfunken', hidden: true });
  // Nova-Horizont (15.12. abends): unten liegen Glutwellen, dahinter geht die Nova mit Lensflare auf.
  // Die Uhr steht groß in der Mitte, das Zeichen über der Überschrift ist weg (es sitzt im Tab und in der Leiste).
  teile.horizont = novaHorizont();
  document.getElementById('start').append(teile.horizont, el('div', { klasse: 'tageskopf' }, teile.wetter), marke, teile.uhr, teile.startH1, teile.gruss, startForm, favs, teile.startFunken, teile.nochmal);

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
    graueFlamme(64),
    teile.fehlerTitel,
    teile.fehlerText,
    el('button', { klasse: 'knopf', klick: () => sende('neuLaden') }, symbol('neu'), 'Neu anzünden')
  );

  // Verlauf: Suchfeld bleibt stehen, nur die Liste wird neu gezeichnet
  teile.vSuche = el('input', { type: 'text', 'aria-label': 'Verlauf durchsuchen', placeholder: 'Verlauf durchsuchen', spellcheck: 'false' });
  teile.vSuche.addEventListener('input', () => { teile.vSig = ''; zeichneVerlauf(); });
  teile.vZahl = el('div', { klasse: 'leise unter' });
  teile.vLoeschen = el('button', { klasse: 'knopf2', klick: () => bestaetige('verlauf') });
  teile.vListe = el('div', { klasse: 'vliste' });
  document.getElementById('verlauf').append(el('div', { klasse: 'blatt' },
    el('div', { klasse: 'seitenkopf' },
      el('div', {}, el('h1', { text: 'Verlauf' }), teile.vZahl),
      el('div', { klasse: 'kopfknoepfe' }, umschalter('verlauf'), teile.vLoeschen)),
    el('label', { klasse: 'suchk breit' }, symbol('suche'), teile.vSuche),
    teile.vListe));

  // Lesezeichen: wie der Verlauf aufgebaut, dazu Ordner als Filter-Chips
  teile.lSuche = el('input', { type: 'text', 'aria-label': 'Lesezeichen durchsuchen', placeholder: 'Lesezeichen durchsuchen', spellcheck: 'false' });
  teile.lSuche.addEventListener('input', () => { teile.lSig = ''; zeichneLesezeichen(); });
  teile.lZahl = el('div', { klasse: 'leise unter' });
  teile.lOrdner = el('div', { klasse: 'filter lordner' });
  teile.lListe = el('div', { klasse: 'vliste' });
  teile.lWahl = '';
  document.getElementById('lesezeichen').append(el('div', { klasse: 'blatt' },
    el('div', { klasse: 'seitenkopf' }, el('div', {}, el('h1', { text: 'Lesezeichen' }), teile.lZahl),
      el('div', { klasse: 'kopfknoepfe' }, umschalter('lesezeichen'),
        el('button', { klasse: 'knopf2', klick: (e) => frageName(e, 'Neuer Ordner', '', 'Anlegen', (n) => sende('ordnerNeu', { name: n })) }, symbol('ordner'), 'Neuer Ordner'))),
    el('label', { klasse: 'suchk breit' }, symbol('suche'), teile.lSuche),
    teile.lOrdner,
    teile.lListe));

  // Suchleiste für Strg+F
  teile.fInput = el('input', { id: 'finden', type: 'text', 'aria-label': 'Auf der Seite suchen', placeholder: 'Auf der Seite suchen', spellcheck: 'false', autocomplete: 'off' });
  teile.fZahl = el('span', { klasse: 'leise fzahl' });
  const weiter = (richtung) => { if (teile.fInput.value) sende('finden', { text: teile.fInput.value, weiter: true, richtung: richtung }); };
  teile.fInput.addEventListener('input', () => sende('finden', { text: teile.fInput.value }));
  teile.fInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); weiter(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') sende('sucheZu');
  });
  document.getElementById('findleiste').append(el('span', { klasse: 'hw fl' },
    symbol('suche'), teile.fInput, teile.fZahl,
    el('button', { klasse: 'ib klein', 'aria-label': 'Vorheriger Treffer', title: 'Vorheriger Treffer (Umschalt+Enter)', klick: () => weiter(-1) }, symbol('hoch')),
    el('button', { klasse: 'ib klein', 'aria-label': 'Nächster Treffer', title: 'Nächster Treffer (Enter)', klick: () => weiter(1) }, symbol('ab')),
    el('button', { klasse: 'ib klein', 'aria-label': 'Suche schließen', title: 'Schließen (Esc)', klick: () => sende('sucheZu') }, symbol('x'))));

  teile.dInhalt = el('div', { klasse: 'blatt' });
  document.getElementById('downloads').append(teile.dInhalt);
  teile.eInhalt = el('div', { klasse: 'blatt' });
  document.getElementById('einstellungen').append(teile.eInhalt);
  teile.aInhalt = el('div', { klasse: 'blatt' });
  document.getElementById('anpassen').append(teile.aInhalt);
  teile.xInhalt = el('div', { klasse: 'blatt' });
  document.getElementById('erweiterungen').append(teile.xInhalt);
  teile.kiReihe = el('div', { klasse: 'ki-reihe', role: 'tablist', 'aria-label': 'KI wählen' });
  teile.kiKnoepfe = el('div', { klasse: 'ki-knoepfe' });
  teile.kiMeldung = el('div', { klasse: 'ki-meldung', hidden: true });
  teile.kiKoerper = el('div', { klasse: 'ki-koerper' });
  teile.kiAnleitung = el('div', { klasse: 'ki-anleitung', hidden: true });
  document.getElementById('ki').append(el('div', { klasse: 'ki-kopf' }, teile.kiReihe, teile.kiKnoepfe), teile.kiMeldung, teile.kiAnleitung, teile.kiKoerper);
  // Geteilte Ansicht: Trenner in der Fuge zwischen den Seiten, leiser Rahmen um die Seite mit dem Fokus
  teile.teilFokus = el('div', { klasse: 'teilfokus', hidden: true });
  teile.teiler = el('div', { id: 'teiler', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Trenner: ziehen ändert die Breite, Doppelklick macht beide gleich breit', title: 'Ziehen: Breite ändern · Doppelklick: gleich breit · Rechtsklick: mehr', hidden: true }, el('i'));
  document.getElementById('inhalt').append(teile.teilFokus, teile.teiler);
  baueTeiler();
  teile.wInhalt = el('div', { klasse: 'wk' });
  document.getElementById('willkommen').append(teile.wInhalt);
}

/* ---------- Bestätigen für Löschknöpfe: erster Klick fragt, zweiter löscht ---------- */

let bestaetigung = null;
let bestaetigungTimer = null;
function bestaetige(was) {
  if (bestaetigung === was) {
    bestaetigung = null;
    clearTimeout(bestaetigungTimer);
    sende('datenLoeschen', { was: was });
  } else {
    bestaetigung = was;
    clearTimeout(bestaetigungTimer);
    bestaetigungTimer = setTimeout(() => { bestaetigung = null; zeichneSeiten(); }, 4000);
  }
  zeichneSeiten();
}
function loeschKnopfText(was, normal) {
  return bestaetigung === was ? 'Sicher? Nochmal klicken' : normal;
}

/* ---------- Favoriten: App-Leiste und Startseite ---------- */

let favForm = false;   // Formular zum Hinzufügen offen?

// App-Leiste: eigene Liste, per Ziehen sortierbar
function zeichneAppLeiste() {
  const liste = leistenApps();
  const sig = JSON.stringify(liste.map((f) => [f.name, f.url]));
  if (sig === teile.appSig) return;
  teile.appSig = sig;
  teile.appLeiste.replaceChildren();
  teile.apps = liste.map((a) => {
    const bild = el('span', { klasse: 'abild', text: a.b, stil: { '--fc': a.farbe } });
    const k = el('button', { klasse: 'app', 'aria-label': a.name, title: a.name, klick: () => sende('app', { url: a.url }) }, bild, el('span', { klasse: 'aname', text: a.name }));
    k.addEventListener('contextmenu', (e) => {
      const fi = favoriten().findIndex((x) => x.url === a.url);
      zeigeMenue(e, [
        ['Öffnen', 'pfeil', () => sende('app', { url: a.url })],
        ['In neuem Tab öffnen', 'tabneu', () => sende('link', { url: a.url })],
        ['In neuem Fenster öffnen', 'fenster2', () => sende('neuesFenster', { url: a.url })],
        '-',
        ['Umbenennen …', 'stift', () => bearbeite(e, a.name, a.url, (name, url) => sende('appAendern', { index: a.index, name: name, url: url }))],
        fi >= 0 ? ['Aus den Favoriten nehmen', 'stern', () => sende('favWeg', { index: fi })]
          : ['Zu den Favoriten', 'stern', () => sende('favHinzu', { name: a.name, url: a.url })],
        '-',
        ['Aus der Leiste nehmen', 'muell', () => sende('appWeg', { index: a.index }), true],
      ]);
    });
    ladeAppSymbol(a, bild, 22);
    k.draggable = true;
    k.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/glimm-app', String(a.index)); e.dataTransfer.effectAllowed = 'move'; k.classList.add('zieht'); });
    k.addEventListener('dragend', () => k.classList.remove('zieht'));
    k.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/glimm-app')) { e.preventDefault(); k.classList.add('ziel'); } });
    k.addEventListener('dragleave', () => k.classList.remove('ziel'));
    k.addEventListener('drop', (e) => {
      e.preventDefault(); k.classList.remove('ziel');
      const von = Number(e.dataTransfer.getData('text/glimm-app'));
      if (Number.isInteger(von) && von !== a.index) sende('appVerschieben', { von: von, nach: von < a.index ? a.index + 1 : a.index });
    });
    teile.appLeiste.append(k);
    return { knopf: k, app: a };
  });
  if (!liste.length) teile.appLeiste.append(el('button', { klasse: 'app leer', title: 'Apps hinzufügen', 'aria-label': 'Apps hinzufügen', klick: () => sende('seite', { name: 'anpassen' }) }, symbol('plus'), el('span', { klasse: 'aname', text: 'Apps hinzufügen' })));
}

// Baukasten anwenden: Klassen am body, Tabs wandern bei „seitlich“ in die Leiste
function wendeLayoutAn() {
  const l = layout();
  const seitlich = l.tabs === 'seitlich';
  document.body.classList.toggle('t-seitlich', seitlich);
  document.body.classList.toggle('l-rechts', l.seite === 'rechts');
  document.body.classList.toggle('l-breit', l.breite === 'breit' && !seitlich);
  document.body.classList.toggle('bg-an', l.hintergrund !== false);
  const ziel = seitlich ? document.getElementById('apps') : document.getElementById('leiste');
  if (teile.tabs.parentNode !== ziel) {
    if (seitlich) ziel.insertBefore(teile.tabs, teile.luecke);
    else ziel.insertBefore(teile.tabs, ziel.firstChild);
  }
  teile.fensterZeile.hidden = !seitlich;
  teile.vor.hidden = l.vor === false;
  teile.neu.hidden = l.neuLaden === false;
  teile.alle.hidden = l.alleTabs === false;
  teile.teilenK.hidden = l.teilen === false;
  ['lesezeichen', 'verlauf', 'downloads'].forEach((n) => { teile.seitenKnoepfe[n].hidden = l.seitenKnoepfe === false; });
}

function zeichneFavoriten() {
  const liste = favoriten();
  const sig = JSON.stringify(liste.map((f) => [f.name, f.url])) + favForm;
  if (sig === teile.favSig) return;
  teile.favSig = sig;



  // Startseite: Kacheln mit Entfernen und Verschieben, dazu Hinzufügen
  teile.favs.replaceChildren();
  liste.forEach((a, i) => {
    const kachel = el('span', { klasse: 'kachel', text: a.b, stil: { background: a.farbe } });
    ladeAppSymbol(a, kachel, 36, () => { kachel.style.background = 'transparent'; });
    const werkzeug = (sym, label, fn) => {
      const w = el('span', { klasse: 'fw', role: 'button', tabindex: '0', 'aria-label': label, title: label }, symbol(sym));
      w.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      return w;
    };
    const leiste = el('span', { klasse: 'fwz' }, werkzeug('x', 'Entfernen', () => sende('favWeg', { index: i })));
    const karte = el('button', { klasse: 'karte favk', title: a.name + ' – Rechtsklick für mehr', klick: () => sende('app', { url: a.url }) },
      kachel, el('span', { klasse: 'el', text: a.name, stil: { 'max-width': '100%', padding: '0 10px' } }), leiste);
    karte.addEventListener('contextmenu', (e) => {
      const inLeiste = leistenApps().find((x) => x.url === a.url);
      zeigeMenue(e, [
        ['Öffnen', 'pfeil', () => sende('app', { url: a.url })],
        ['In neuem Tab öffnen', 'tabneu', () => sende('link', { url: a.url })],
        ['In neuem Fenster öffnen', 'fenster2', () => sende('neuesFenster', { url: a.url })],
        '-',
        ['Umbenennen …', 'stift', () => bearbeite(e, a.name, a.url, (name, url) => sende('favAendern', { index: i, name: name, url: url }))],
        inLeiste ? ['Aus der Leiste nehmen', 'leiste', () => sende('appWeg', { index: inLeiste.index })]
          : ['In die Leiste', 'leiste', () => sende('appHinzu', { name: a.name, url: a.url })],
        '-',
        ['Entfernen', 'muell', () => sende('favWeg', { index: i }), true],
      ]);
    });

    // Kacheln per Ziehen verschieben
    karte.draggable = true;
    const rechts = (e) => { const r = karte.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
    karte.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/glimm-fav', String(i));
      e.dataTransfer.effectAllowed = 'move';
      requestAnimationFrame(() => karte.classList.add('zieht'));
      teile.favs.classList.add('ordnen');
    });
    karte.addEventListener('dragend', () => {
      karte.classList.remove('zieht');
      teile.favs.classList.remove('ordnen');
      teile.favs.querySelectorAll('.ziel-l, .ziel-r').forEach((k) => k.classList.remove('ziel-l', 'ziel-r'));
    });
    karte.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes('text/glimm-fav')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = rechts(e);
      karte.classList.toggle('ziel-l', !r);
      karte.classList.toggle('ziel-r', r);
    });
    karte.addEventListener('dragleave', () => karte.classList.remove('ziel-l', 'ziel-r'));
    karte.addEventListener('drop', (e) => {
      e.preventDefault();
      karte.classList.remove('ziel-l', 'ziel-r');
      const von = Number(e.dataTransfer.getData('text/glimm-fav'));
      if (!Number.isInteger(von)) return;
      const nach = rechts(e) ? i + 1 : i;
      if (nach === von || nach === von + 1) return;
      sende('favVerschieben', { von: von, nach: nach });
    });
    teile.favs.append(karte);
  });
  if (favForm) {
    const name = el('input', { type: 'text', placeholder: 'Name', 'aria-label': 'Name', spellcheck: 'false' });
    const adr = el('input', { type: 'text', placeholder: 'Adresse, z. B. kickbase.com', 'aria-label': 'Adresse', spellcheck: 'false' });
    const form = el('form', { klasse: 'karte favform' }, name, adr,
      el('span', { klasse: 'favknoepfe' },
        el('button', { type: 'button', klasse: 'knopf2', text: 'Abbrechen', klick: () => { favForm = false; zeichneFavoriten(); } }),
        el('button', { type: 'submit', klasse: 'knopf2 voll', text: 'Hinzufügen' })));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!adr.value.trim()) { adr.focus(); return; }
      favForm = false;
      sende('favHinzu', { name: name.value, url: adr.value });
    });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { favForm = false; zeichneFavoriten(); } });
    teile.favs.append(form);
    setTimeout(() => adr.focus(), 30);
  } else if (liste.length < 24) {
    teile.favs.append(el('button', { klasse: 'karte favk neu', title: 'Favorit hinzufügen', klick: () => { favForm = true; zeichneFavoriten(); } },
      el('span', { klasse: 'kachel plusk' }, symbol('plus')), el('span', { text: 'Hinzufügen' })));
  }
}

// Horizont der Startseite: dieselben vier Wellen wie im Zeichen, erst dunkle Umrisse, die von der Nova angeleuchtet werden.
// Alles Bewegte (Sonne, Streifen, Schein) sind eigene Ebenen, damit die Bau-Animation sie einzeln steuern kann.
// Die Wellen selbst malt ein Canvas in voller Bildschirmauflösung (16.12., Nils: „sehr pixelig“ + „nicht animiert?“):
// das SVG wurde beim Wiegen per transform als Bitmap gestreckt und bekam Treppenkanten. Jetzt wogen die Wellen
// wirklich (Sinus-Überlagerung, je Welle eigenes Tempo), mit feinem Rauschen gegen Farbstufen.
// Die leeren .hz-d/.hz-l-Ebenen bleiben als Taktgeber: die Bau-Animation blendet sie per CSS ein, das Canvas liest ihre Deckkraft.
const HORIZONT_WELLEN = ['M0 130C200 105 380 120 560 132S900 150 1100 125S1300 115 1346 120', 'M0 160C220 140 420 175 640 158S1000 140 1346 158', 'M0 190C260 172 480 205 720 188S1100 172 1346 186', 'M0 225C300 210 600 238 900 222S1250 212 1346 220'];
const HZ_FARBEN = [['#F07040', '#A8341A', '#1E0807'], ['#C24A26', '#6E1E10', '#170605'], ['#86301A', '#3A0F08', '#110404'], ['#4E160C', '#1C0605', '#0B0303']];
// Wogen je Welle: [Höhe in viewBox-Einheiten, Wellenlänge-Faktor, Tempo, Phase]; hintere Wellen ruhiger und langsamer
const HZ_WOGEN = [[5.5, 1.0, 0.28, 0], [4.5, 1.3, 0.22, 1.7], [3.8, 1.6, 0.18, 3.1], [3.0, 2.0, 0.15, 4.4]];
function novaHorizont() {
  const teil = (k) => el('i', { klasse: k });
  const tafel = el('canvas', { klasse: 'hz-wellen' });
  const takt = el('div', { klasse: 'hz-takt' }, ...[0, 1, 2, 3].flatMap((i) => [teil('hz-d hz-' + i), teil('hz-l hz-' + i)]));
  const hz = el('div', { klasse: 'horizont', 'aria-hidden': 'true' },
    teil('hz-himmel'), teil('hz-glanz'), ...[1, 2, 3, 4, 5, 6].map((n) => teil('hz-stern s' + n)), teil('hz-schein'), teil('hz-sonne'), tafel, takt,
    el('div', { klasse: 'hz-flare' }, teil('hz-bloom'), teil('hz-bloom2'), teil('hz-weich'), teil('hz-streif'), teil('hz-spitze'),
      teil('hz-diag d1'), teil('hz-diag d2'), teil('hz-spiegel'), teil('hz-geist g1'), teil('hz-geist g2'), teil('hz-geist g3'), teil('hz-geist g4')));
  wellenMalen(tafel, takt);
  return hz;
}

// Pfad „M x y C … S … S …“ in Höhenwerte über die Breite 0…1346 umrechnen (einmal, 1 Wert je viewBox-Einheit)
function wellenHoehen(d) {
  const z = d.match(/-?[\d.]+/g).map(Number);
  let p = [z[0], z[1]], c2 = null, i = 2, erst = true;
  const punkte = [p];
  while (i < z.length) {
    let c1, c2n, ende;
    if (erst) { c1 = [z[i], z[i + 1]]; c2n = [z[i + 2], z[i + 3]]; ende = [z[i + 4], z[i + 5]]; i += 6; erst = false; }
    else { c1 = [2 * p[0] - c2[0], 2 * p[1] - c2[1]]; c2n = [z[i], z[i + 1]]; ende = [z[i + 2], z[i + 3]]; i += 4; }
    for (let s = 1; s <= 40; s++) {
      const t = s / 40, u = 1 - t;
      punkte.push([u * u * u * p[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2n[0] + t * t * t * ende[0],
        u * u * u * p[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2n[1] + t * t * t * ende[1]]);
    }
    p = ende; c2 = c2n;
  }
  const h = new Float32Array(1347);
  let k = 0;
  for (let x = 0; x <= 1346; x++) {
    while (k < punkte.length - 2 && punkte[k + 1][0] < x) k++;
    const [a, b] = [punkte[k], punkte[k + 1]];
    const f = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
    h[x] = a[1] + (b[1] - a[1]) * f;
  }
  return h;
}

function wellenMalen(tafel, takt) {
  const hoehen = HORIZONT_WELLEN.map(wellenHoehen);
  const ebenen = [...takt.children];
  const ctx = tafel.getContext('2d');
  // Feines Rauschen (einmal erzeugt) gegen sichtbare Farbstufen in den dunklen Verläufen
  const rausch = document.createElement('canvas');
  rausch.width = rausch.height = 128;
  const rc = rausch.getContext('2d'), bild = rc.createImageData(128, 128);
  for (let j = 0; j < bild.data.length; j += 4) { const v = Math.random() * 255; bild.data[j] = bild.data[j + 1] = bild.data[j + 2] = v; bild.data[j + 3] = 255; }
  rc.putImageData(bild, 0, 0);
  const muster = ctx.createPattern(rausch, 'repeat');
  let b = 0, h = 0, dpr = 1, zuletzt = 0, wartet = false;
  const groesse = () => {
    const r = tafel.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    b = Math.round(r.width * dpr); h = Math.round(r.height * dpr);
    if (b && h && (tafel.width !== b || tafel.height !== h)) { tafel.width = b; tafel.height = h; }
  };
  new ResizeObserver(() => { groesse(); male(performance.now()); }).observe(tafel);
  const deck = (e) => { const o = parseFloat(getComputedStyle(e).opacity); return isNaN(o) ? 1 : o; };
  function male(jetzt) {
    if (!b || !h) return;
    const t = jetzt / 1000, sx = b / 1346, sy = h / 260;
    ctx.clearRect(0, 0, b, h);
    const schritt = Math.max(2, Math.round(6 * dpr));
    for (let i = 0; i < 4; i++) {
      const dunkel = deck(ebenen[2 * i]), licht = deck(ebenen[2 * i + 1]);
      if (dunkel < 0.005 && licht < 0.005) continue;
      const [hoehe, lang, tempo, phase] = HZ_WOGEN[i], hw = hoehen[i];
      let oben = h;
      ctx.beginPath();
      for (let px = 0; px <= b + schritt; px += schritt) {
        const x = Math.min(px, b), vx = x / sx, ix = Math.min(1346, Math.max(0, Math.round(vx)));
        const w = vx / 1346 * Math.PI * 2;
        const y = (hw[ix] + hoehe * (0.62 * Math.sin(w * 1.5 * lang + t * tempo + phase) + 0.38 * Math.sin(w * 2.7 * lang - t * tempo * 1.4 + phase * 1.9))) * sy;
        if (px === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        if (y < oben) oben = y;
        if (x === b) break;
      }
      ctx.lineTo(b, h); ctx.lineTo(0, h); ctx.closePath();
      // Dunkle Silhouette nur, solange die Welle noch nicht ganz angeleuchtet ist (sonst dunkle Säume an den Kanten)
      if (dunkel > 0.005 && licht < 0.995) { ctx.globalAlpha = dunkel; ctx.fillStyle = HZ_FARBEN[i][2]; ctx.fill(); }
      if (licht > 0.005) {
        const v = ctx.createLinearGradient(0, oben, 0, h);
        v.addColorStop(0, HZ_FARBEN[i][0]); v.addColorStop(1, HZ_FARBEN[i][1]);
        ctx.globalAlpha = licht; ctx.fillStyle = v; ctx.fill();
      }
    }
    ctx.globalAlpha = 0.025;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = muster; ctx.fillRect(0, 0, b, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  // ~30 Bilder/s, solange die Startseite sichtbar ist; still bei „ruhig“, pausiert ohne Fokus (body.pause)
  function lauf(jetzt) {
    wartet = false;
    const sichtbar = tafel.isConnected && tafel.offsetParent !== null;
    const still = document.body.classList.contains('ruhig') || document.body.classList.contains('pause');
    if (!sichtbar || (still && !document.body.classList.contains('aufbau'))) {
      if (sichtbar && still) male(zuletzt || jetzt);
      setTimeout(() => { if (!wartet) { wartet = true; requestAnimationFrame(lauf); } }, 400);
      return;
    }
    if (jetzt - (zuletzt || 0) >= 32 || document.body.classList.contains('aufbau')) {
      if (!still) zuletzt = jetzt;
      male(still ? zuletzt || jetzt : jetzt);
    }
    wartet = true;
    requestAnimationFrame(lauf);
  }
  wartet = true;
  requestAnimationFrame(lauf);
}

// Lichtschein, der der Maus folgt (wie auf der Webseite): auf Milchglas-Flächen ein weicher Glanz unter dem Zeiger,
// auf der Startseite wandern die Linsenreflexe der Nova leicht mit. Nur ein Frame pro Bewegung, nichts bei „ruhig“.
(() => {
  const GLAS = '.karte, .such, .adr, .favk, .nochmal, .kmenue, .esuch, .knopf2';
  let warte = false, letztes = null;
  window.addEventListener('pointermove', (e) => {
    if (warte || e.pointerType !== 'mouse' || document.body.classList.contains('ruhig')) return;
    warte = true;
    requestAnimationFrame(() => {
      warte = false;
      const ziel = e.target && e.target.closest ? e.target.closest(GLAS) : null;
      if (letztes && letztes !== ziel) letztes.classList.remove('schein');
      if (ziel) {
        const r = ziel.getBoundingClientRect();
        ziel.style.setProperty('--gx', Math.round(e.clientX - r.left) + 'px');
        ziel.style.setProperty('--gy', Math.round(e.clientY - r.top) + 'px');
        ziel.classList.add('schein');
      }
      letztes = ziel;
      const hz = document.querySelector('#start .horizont');
      if (hz && hz.offsetParent) {
        const r = hz.getBoundingClientRect();
        hz.style.setProperty('--mx', ((e.clientX - (r.left + r.width / 2)) / 6).toFixed(1));
        const fl = hz.querySelector('.hz-flare').getBoundingClientRect();
        hz.style.setProperty('--my', ((e.clientY - fl.top) / 6).toFixed(1));
        const st = hz.parentElement;
        st.style.setProperty('--lx', Math.round(e.clientX - st.getBoundingClientRect().left) + 'px');
        st.style.setProperty('--ly', Math.round(e.clientY - st.getBoundingClientRect().top) + 'px');
      }
    });
  }, { passive: true });
  window.addEventListener('pointerout', (e) => { if (!e.relatedTarget && letztes) { letztes.classList.remove('schein'); letztes = null; } });
})();

function fokusAdresse() {
  setTimeout(() => {
    const tab = aktiverTab();
    if (tab && tab.intern === 'start' && z && !z.uebersicht) teile.startSuche.focus();
    else { teile.adresse.focus(); teile.adresse.select(); }
  }, 60);
}

/* ---------- Zeichnen ---------- */

// Liegt der Fokus in der Webseite (oder einem anderen Programm), pausieren die Deko-Animationen
// der Oberfläche. Dann rechnet Glimm beim Surfen nichts im Hintergrund.
window.addEventListener('blur', () => document.body.classList.add('pause'));
window.addEventListener('focus', () => document.body.classList.remove('pause'));

function zeichne() {
  if (!gebaut) baue();
  const b = z.bereiche.find((x) => x.id === z.bereich);
  const [fa, fb] = z.privat ? ['#8EA3BC', '#B4C3D4'] : teileFarbe(b.farbe);
  document.documentElement.style.setProperty('--a', fa);
  document.documentElement.style.setProperty('--a2', fb);
  const design = z.einst.design || 'daemmerung';
  DESIGNS.forEach((d) => document.body.classList.toggle('d-' + d[0], d[0] === design));
  document.body.classList.toggle('d-eigen', design === 'eigen');
  const eg = z.einst.eigeneFarbe || '#2B3A4A';
  const hellEg = helligkeit(eg) > 0.55;
  document.body.classList.toggle('eg-hell', hellEg);
  document.documentElement.style.setProperty('--eg', eg);
  document.documentElement.style.setProperty('--egt', hellEg ? '#1C1719' : '#F7F3F5');
  const anim = z.einst.animationen || 'immer';
  document.body.classList.toggle('ruhig', anim === 'aus' || (anim === 'system' && window.matchMedia('(prefers-reduced-motion: reduce)').matches));
  document.body.classList.toggle('vollbild', z.vollbild);
  // Mac im Vollbild: keine Ampelknöpfe, also auch kein Platz dafür
  document.body.classList.toggle('mac-voll', !!z.fensterVoll);
  // Privates Fenster: kühles Grau-Blau statt Koralle, Hinweis neben der Adresszeile
  document.body.classList.toggle('privat', !!z.privat);
  teile.privatHinweis.hidden = !z.privat;
  // Liest Claude aus der offenen KI-Seite heraus mit, glimmt dort das Logo statt einer zweiten „Claude“-Pille
  const kiLiest = !!(z.claudeAktiv && z.ki && z.ki.an && z.ki.wahl === 'claude');
  teile.claude.hidden = !z.claudeAktiv || kiLiest;
  document.body.classList.toggle('ki-liest', kiLiest);
  // Ladebalken: läuft beim Laden durch, springt am Ende auf voll und blendet aus
  const lb = teile.ladebalken;
  if (z.laden && !lb.classList.contains('laeuft')) { lb.classList.remove('fertig'); void lb.offsetWidth; lb.classList.add('laeuft'); }
  else if (!z.laden && lb.classList.contains('laeuft')) { lb.classList.remove('laeuft'); lb.classList.add('fertig'); }
  // Einrichtung: nur der Baukasten, der Browser drumherum entsteht erst danach
  const aktTab = z.tabs.find((t) => t.id === z.aktiv);
  const einrichtung = !!(aktTab && aktTab.intern === 'willkommen') && !z.uebersicht;
  document.body.classList.toggle('einrichtung', einrichtung);
  // Webseite sichtbar: Hintergrund-Animation darunter ist unsichtbar, also anhalten
  document.body.classList.toggle('webseite', !!(aktTab && !aktTab.intern && !aktTab.fehler && !aktTab.schlafend) && !z.uebersicht);
  zeichneLeiste();
  zeichneFunken();
  zeichneBuehne();
  zeichneZeile();
  zeichneHinweis();
  zeichneFind();
  wendeLayoutAn();
  zeichneFavoriten();
  zeichneTag();
  zeichneStartFunken();
  zeichneAppLeiste();
  zeichneApps();
  zeichneInhalt();
  zeichneTeilung();
  zeichneKi();
  if (warEinrichtung && !einrichtung && bauGewuenscht) { bauGewuenscht = false; spieleAufbau(); }
  // Andere Bühne: Glimm baut sich in ihrem Design kurz neu auf
  if (letzteBuehne && letzteBuehne !== z.bereich && !einrichtung && !z.privat) spieleUmbau(b);
  letzteBuehne = z.bereich;
  // Neues Design gewählt: Glimm baut sich darin einmal neu auf
  const designJetzt = design + '|' + (design === 'eigen' ? eg : '');
  if (bauNachDesign && Date.now() - bauNachDesign < 3000 && letztesDesign && designJetzt !== letztesDesign && !einrichtung) { bauNachDesign = 0; spieleAufbau(); }
  letztesDesign = designJetzt;
  warEinrichtung = einrichtung;
}

const tabKnoten = new Map();   // Tab-ID -> { el, sig }
const gehendeTabs = new Set();
let ersteLeiste = true;
const WEICH = 'cubic-bezier(.22, 1, .36, 1)';
function animiert() { return !document.body.classList.contains('ruhig'); }

// Lage aller Tabs merken, dann nach der Änderung jeden Tab von alter zu neuer Lage gleiten lassen
function merkeLagen() {
  const m = new Map();
  tabKnoten.forEach((k, id) => { if (k.el.isConnected) m.set(id, k.el.getBoundingClientRect()); });
  return m;
}
function gleite(lagen) {
  if (!lagen || !animiert()) return;
  tabKnoten.forEach((k, id) => {
    const alt = lagen.get(id);
    if (!alt || !k.el.isConnected) return;
    const neu = k.el.getBoundingClientRect();
    const dx = alt.left - neu.left;
    const dy = alt.top - neu.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    k.el.animate([{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'none' }], { duration: 300, easing: WEICH });
  });
}
// Geschlossener Tab: ein Abbild blendet an seiner Stelle aus, der echte ist sofort weg
function geist(knoten) {
  if (!animiert() || !knoten.isConnected) return;
  const r = knoten.getBoundingClientRect();
  if (!r.width) return;
  const g = knoten.cloneNode(true);
  g.classList.remove('zieht', 'ziel-l', 'ziel-r', 'ziel-paar');
  Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', pointerEvents: 'none', zIndex: '40', maxWidth: 'none' });
  document.body.append(g);
  g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(4px) scale(.94)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' }).onfinish = () => g.remove();
}
function taucheAuf(knoten) {
  if (!animiert()) return;
  knoten.animate([{ opacity: 0, transform: 'translateY(6px) scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: WEICH });
}

function schliesseTab(id) {
  if (gehendeTabs.has(id)) return;
  gehendeTabs.add(id);
  const lagen = merkeLagen();
  const k = tabKnoten.get(id);
  if (k) { geist(k.el); k.el.remove(); tabKnoten.delete(id); }
  gleite(lagen);
  sende('schliesse', { id: id });
}

function baueTab(id) {
  const tab = el('button', { klasse: 'tab', role: 'tab', klick: () => { if (!gehendeTabs.has(id)) sende('waehle', { id: id }); } });
  const zu = el('span', { klasse: 'zu', role: 'button', 'aria-label': 'Tab schließen', title: 'Tab schließen (Strg+W)' }, symbol('x'));
  zu.addEventListener('click', (e) => { e.stopPropagation(); schliesseTab(id); });
  tab.addEventListener('auxclick', (e) => { if (e.button === 1) schliesseTab(id); });
  tab.addEventListener('contextmenu', (e) => {
    const t = z.tabs.find((x) => x.id === id);
    const mehrere = imBereich().length > 1;
    zeigeMenue(e, [
      t && !t.intern ? ['Neu laden', 'neu', () => sende('tabNeuLaden', { id: id })] : null,
      ['Duplizieren', 'kopie', () => sende('tabDuplizieren', { id: id })],
      mehrere ? ['In neues Fenster', 'fenster2', () => sende('tabInFenster', { id: id })] : null,
      t && t.partner ? ['Teilung aufheben', 'teilen', () => sende('teilenAuf', { id: id })]
        : t && t.intern ? null
          : id !== z.aktiv ? (aktiverTab() && (!aktiverTab().intern || aktiverTab().intern === 'start') ? ['Neben aktuellem Tab zeigen', 'teilen', () => sende('teilen', { id: id, mit: z.aktiv })] : null)
            : ['Ansicht teilen', 'teilen', () => sende('teilen'), false, 'Strg+Umschalt+S'],
      t && /^https?:/i.test(t.url) ? ['Zu den Favoriten', 'stern', () => sende('favHinzu', { name: t.titel, url: t.url })] : null,
      t && !t.intern && !t.schlafend && id !== z.aktiv && t.id !== (aktiverTab() || {}).partner && /^https?:/i.test(t.url) && !t.wach ? ['Schlafen legen', 'mond', () => sende('tabSchlafen', { id: id })] : null,
      t && !t.intern && /^https?:/i.test(t.url) ? [t.wach ? 'Darf wieder schlafen' : 'Immer wach lassen', t.wach ? 'mond' : 'sonne', () => sende('wach', { id: id })] : null,
      '-',
      mehrere ? ['Andere Tabs schließen', 'x', () => sende('andereSchliessen', { id: id })] : null,
      ['Tab schließen', 'x', () => schliesseTab(id), true],
    ]);
  });
  // Tabs per Ziehen sortieren
  tab.draggable = true;
  const rechtsVon = (e) => {
    const r = tab.getBoundingClientRect();
    return document.body.classList.contains('t-seitlich') ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
  };
  // Mittleres Drittel: nicht verschieben, sondern beide Tabs nebeneinander zeigen (geteilte Ansicht)
  const mitte = (e) => {
    const r = tab.getBoundingClientRect();
    const p = document.body.classList.contains('t-seitlich') ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    const t = z.tabs.find((x) => x.id === id);
    return p > 0.3 && p < 0.7 && !!t && (!t.intern || t.intern === 'start');
  };
  tab.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/glimm-tab', String(id));
    e.dataTransfer.effectAllowed = 'move';
    tab.classList.add('zieht');
  });
  tab.addEventListener('dragend', (e) => {
    tab.classList.remove('zieht');
    // Nirgends angenommen: vielleicht außerhalb des Fensters losgelassen -> eigenes Fenster
    if (e.dataTransfer.dropEffect === 'none') sende('tabLoesen', { id: id });
  });
  tab.addEventListener('dragover', (e) => {
    if (!e.dataTransfer.types.includes('text/glimm-tab')) return;
    e.preventDefault();
    const m = mitte(e);
    const r = rechtsVon(e);
    tab.classList.toggle('ziel-paar', m);
    tab.classList.toggle('ziel-l', !m && !r);
    tab.classList.toggle('ziel-r', !m && r);
  });
  tab.addEventListener('dragleave', () => tab.classList.remove('ziel-l', 'ziel-r', 'ziel-paar'));
  tab.addEventListener('drop', (e) => {
    e.preventDefault();
    tab.classList.remove('ziel-l', 'ziel-r', 'ziel-paar');
    const von = Number(e.dataTransfer.getData('text/glimm-tab'));
    if (!von || von === id) return;
    if (mitte(e)) { sende('teilen', { id: von, mit: id }); return; }
    const liste = imBereich();
    const i = liste.findIndex((x) => x.id === id);
    const vor = rechtsVon(e) ? (liste[i + 1] ? liste[i + 1].id : null) : id;
    sende('tabSchieben', { id: von, vor: vor });
  });
  return { el: tab, zu: zu, sig: '' };
}

function zeichneLeiste() {
  [...gehendeTabs].forEach((id) => { if (!z.tabs.some((t) => t.id === id)) gehendeTabs.delete(id); });
  const liste = imBereich().filter((t) => !gehendeTabs.has(t.id));
  const ids = new Set(liste.map((t) => t.id));
  const lagen = ersteLeiste ? null : merkeLagen();
  const neue = [];
  // Weg (z. B. per Strg+W geschlossen): Abbild ausblenden, echten Tab entfernen
  for (const [id, k] of tabKnoten) {
    if (ids.has(id)) continue;
    tabKnoten.delete(id);
    geist(k.el);
    k.el.remove();
  }
  liste.forEach((t) => {
    let k = tabKnoten.get(t.id);
    if (!k) {
      k = baueTab(t.id);
      tabKnoten.set(t.id, k);
      if (!ersteLeiste) neue.push(k.el);
    }
    const an = t.id === z.aktiv && !z.uebersicht;
    const tl = teilung();
    const mit = !!(tl && !an && (t.id === tl.links || t.id === tl.rechts));
    const paarSeite = t.partner ? (liste.findIndex((x) => x.id === t.partner) > liste.indexOf(t) ? 'paar-l' : 'paar-r') : '';
    k.el.classList.toggle('mit', mit);
    k.el.classList.toggle('paar-l', paarSeite === 'paar-l');
    k.el.classList.toggle('paar-r', paarSeite === 'paar-r');
    k.el.classList.toggle('schlaeft', !!t.schlafend && !an);
    const sig = [an, t.laedt, t.titel, t.symbol, t.url, t.ton, t.intern, z.bereiche[0] && z.bereiche[0].farbe, t.symbol ? '' : logoStand].join('|');
    if (k.sig !== sig) {
      k.lud = k.warLaden && !t.laedt;
      k.warLaden = !!t.laedt;
      k.sig = sig;
      k.el.classList.toggle('an', an);
      k.el.setAttribute('aria-selected', an ? 'true' : 'false');
      k.el.title = t.titel || '';
      k.el.replaceChildren(...[
        t.laedt ? orbit() : (() => { const f = fav(t); if (k.lud) f.classList.add('ueber'); return f; })(),
        el('span', { klasse: 'el', text: t.titel || 'Neuer Tab', stil: { flex: '1' } }),
        t.ton ? symbol('ton') : null,
        k.zu].filter(Boolean));
    }
  });
  // Reihenfolge nur anfassen, wenn sie sich geändert hat
  const jetzt = [...teile.tabs.children];
  const soll = liste.map((t) => tabKnoten.get(t.id).el);
  if (jetzt.length !== soll.length || jetzt.some((x, i) => x !== soll[i])) soll.forEach((x) => teile.tabs.append(x));
  gleite(lagen);
  neue.forEach(taucheAuf);
  ersteLeiste = false;
  teile.max.replaceChildren(symbol(z.maximiert ? 'klein' : 'max'));
  teile.max.setAttribute('aria-label', z.maximiert ? 'Verkleinern' : 'Maximieren');
  if (teile.max2) teile.max2.replaceChildren(symbol(z.maximiert ? 'klein' : 'max'));
}

// Knopf taucht sanft auf (statt einfach dazustehen)
function erscheine(k) {
  if (!animiert()) return;
  requestAnimationFrame(() => k.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: WEICH }));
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

  const istLz = !!(tab && !tab.intern && (z.einst.lesezeichen || []).some((l) => l.url === tab.url));
  teile.stern.hidden = layout().stern === false || !tab || !!tab.intern || z.uebersicht || !/^https?:/i.test(tab.url);
  teile.chip.hidden = layout().blocker === false;
  teile.stern.classList.toggle('voll', istLz);
  teile.stern.setAttribute('aria-pressed', istLz ? 'true' : 'false');
  teile.stern.title = tastenText(istLz ? 'Lesezeichen entfernen (Strg+D)' : 'Lesezeichen setzen (Strg+D)');
  const webTab = !!(tab && !tab.intern && !tab.schlafend && !z.uebersicht && /^https?:/i.test(tab.url));
  const lesenDa = webTab && layout().lesen !== false && (tab.lesbar || tab.lesen);
  if (lesenDa && teile.lesenK.hidden) erscheine(teile.lesenK);
  teile.lesenK.hidden = !lesenDa;
  teile.lesenK.classList.toggle('voll', !!(tab && tab.lesen));
  teile.lesenK.setAttribute('aria-pressed', tab && tab.lesen ? 'true' : 'false');
  teile.lesenK.title = tastenText(tab && tab.lesen ? 'Leseansicht schließen (' + (MAC ? '⇧⌘R' : 'F9') + ')' : 'Leseansicht: nur der Text, ohne Werbung (' + (MAC ? '⇧⌘R' : 'F9') + ')');
  const pipDa = webTab && layout().pip !== false && (tab.video || tab.pip);
  if (pipDa && teile.pipK.hidden) erscheine(teile.pipK);
  teile.pipK.hidden = !pipDa;
  teile.pipK.classList.toggle('voll', !!(tab && tab.pip));
  teile.pipK.setAttribute('aria-pressed', tab && tab.pip ? 'true' : 'false');
  teile.pipK.title = tastenText(tab && tab.pip ? 'Bild-in-Bild beenden' : 'Video in kleinem Fenster schweben lassen (Strg+Umschalt+P)');

  teile.alle.className = 'ib alle' + (z.uebersicht ? ' an' : '');
  const u = z.update || {};
  teile.update.hidden = u.zustand !== 'bereit';
  if (u.zustand === 'bereit') teile.update.replaceChildren(symbol('neu'), 'Neu starten', el('small', { text: 'v' + u.neu }));
  const tabZahl = imBereich().length;
  teile.alle.setAttribute('aria-label', 'Alle Tabs, ' + tabZahl + ' offen');
  teile.alle.replaceChildren(symbol('raster'), el('span', { klasse: 'tabzahl', text: tabZahl > 99 ? '99+' : String(tabZahl) }));
  zeichneErwKnoepfe();
}

// Leiste für Erlaubnis-Fragen (Standort, Kamera ...) unter der Adresszeile.
function zeichneHinweis() {
  const tab = aktiverTab();
  const leiste = document.getElementById('hinweis');
  const zeigen = false;   // Abfragen zeigt jetzt die Schwebe über der Seite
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

let findFokus = false;
function zeichneFind() {
  const tab = aktiverTab();
  const leiste = document.getElementById('findleiste');
  const zeigen = false;   // die Suche zeigt jetzt die Schwebe über der Seite
  leiste.hidden = !zeigen;
  if (!zeigen) return;
  const s = tab.suche;
  if (document.activeElement !== teile.fInput) teile.fInput.value = s.text || '';
  teile.fZahl.textContent = s.text ? (s.treffer ? s.aktiv + ' von ' + s.treffer : 'Keine Treffer') : '';
  teile.fZahl.classList.toggle('nix', !!s.text && !s.treffer);
  if (findFokus) { findFokus = false; teile.fInput.focus(); teile.fInput.select(); }
}

/* ---------- Vorschläge beim Tippen in der Adresszeile ---------- */

const vs = { offen: false, ueber: false, liste: [], auswahl: -1, text: '', verlauf: [] };

function baueVorschlaege() {
  if (!z) return;
  const t = vs.text.trim();
  const kl = t.toLowerCase();
  const woerter = kl.split(/\s+/);
  const passt = (titel, url) => woerter.every((w) => ((titel || '') + ' ' + (url || '')).toLowerCase().includes(w));
  const liste = [];
  const gesehen = new Set();
  const dazu = (x) => {
    if (x.url && gesehen.has(x.url)) return;
    if (x.url) gesehen.add(x.url);
    liste.push(x);
  };
  const istAdresse = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) || (!/\s/.test(t) && /^[^\s/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t));
  const m = z.suchmaschinen.find((x) => x.id === z.einst.suche) || { name: 'Google' };
  dazu({ art: istAdresse ? 'adresse' : 'suche', titel: t, text: t, info: istAdresse ? 'Öffnen' : m.name + '-Suche' });
  z.tabs.filter((x) => !x.intern && x.id !== z.aktiv && passt(x.titel, x.url)).slice(0, 2)
    .forEach((x) => dazu({ art: 'tab', titel: x.titel, url: x.url, tabId: x.id, info: 'Zu Tab wechseln' }));
  (z.einst.lesezeichen || []).filter((l) => passt(l.name, l.url)).slice(0, 3)
    .forEach((l) => dazu({ art: 'lz', titel: l.name, url: l.url, info: 'Lesezeichen' }));
  favoriten().filter((f) => passt(f.name, f.url)).slice(0, 2)
    .forEach((f) => dazu({ art: 'fav', titel: f.name, url: f.url, info: 'Favorit' }));
  vs.verlauf.forEach((v) => dazu({ art: 'verlauf', titel: v.titel, url: v.url, info: '' }));
  vs.liste = liste.slice(0, 7);
  // Frage an die KI: steht ganz oben, wenn der Text wie eine Frage aussieht (Fragezeichen am Ende), sonst unten
  if (!istAdresse && z.ki && !z.privat) {
    const k = { art: 'ki', titel: t, text: t, info: kiGewaehlt().name + ' fragen' + (MAC ? ' ⇧↩' : ' ⇧Enter') };
    if (/\?\s*$/.test(t) || kiFrageModus) { vs.liste.unshift(k); if (vs.auswahl < 0 && vs.liste.length) vs.auswahl = 0; } else vs.liste.push(k);
  }
  if (vs.auswahl >= vs.liste.length) vs.auswahl = vs.liste.length - 1;
  zeichneVorschlaege();
}

function zeichneVorschlaege() {
  const box = teile.vbox;
  box.hidden = !vs.offen || !vs.liste.length;
  box.replaceChildren();
  if (box.hidden) return;
  vs.liste.forEach((v, i) => {
    let sym;
    if (v.art === 'suche') sym = el('span', { klasse: 'vsym' }, symbol('suche'));
    else if (v.art === 'adresse') sym = el('span', { klasse: 'vsym' }, symbol('pfeil'));
    else if (v.art === 'tab') sym = el('span', { klasse: 'vsym' }, symbol('raster'));
    else if (v.art === 'ki') sym = el('span', { klasse: 'vsym' }, kiLogo(kiGewaehlt(), 16));
    else sym = fav({ url: v.url, titel: v.titel, symbol: '' });
    const zeile = el('div', { klasse: 'vpunkt' + (i === vs.auswahl ? ' an' : '') + (v.art === 'ki' ? ' vki' : ''), role: 'option', 'aria-selected': i === vs.auswahl ? 'true' : 'false' },
      sym,
      el('span', { klasse: 'el vt', text: v.titel || v.url }),
      v.url ? el('span', { klasse: 'el leise vu', text: v.url.replace(/^https?:\/\/(www\.)?/, '') }) : el('span', { klasse: 'vu' }),
      v.info ? el('span', { klasse: 'vinfo', text: v.info }) : null);
    // mousedown statt click, damit die Adresszeile den Fokus nicht vorher verliert
    zeile.addEventListener('mousedown', (e) => { e.preventDefault(); waehleVorschlag(v); });
    box.append(zeile);
  });
}

function schliesseVorschlaege() {
  vs.offen = false;
  vs.auswahl = -1;
  zeichneVorschlaege();
  if (vs.ueber) { vs.ueber = false; sende('ueberlagerung', { an: false }); }
}

function waehleVorschlag(v) {
  if (v.art === 'ki') { frageKi(v.text); return; }
  if (v.art === 'tab') sende('waehle', { id: v.tabId });
  else sende('gehe', { text: v.url || v.text });
  schliesseVorschlaege();
  teile.adresse.blur();
}

// Frage aus der Adresszeile an die KI (landet in der KI-Seite, die dafür aufgeht)
let kiFrageModus = false;
function istAdresseText(t) { return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) || (!/\s/.test(t) && /^[^\s/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t)); }
function frageKi(text) {
  if (!text || z.privat) return;
  sende('kiAuftrag', { was: 'frage', text: text });
  kiFrageModus = false;
  teile.adresse.value = '';
  schliesseVorschlaege();
  teile.adresse.blur();
  zeichneAdrKi();
}
function zeichneAdrKi() {
  if (!z || !z.ki || !teile.adrKi) return;
  const k = kiGewaehlt();
  teile.adrKi.hidden = !!z.privat;
  const sig = [k.id, logoStand, kiFrageModus].join('|');
  if (teile.adrKiSig !== sig) {
    teile.adrKiSig = sig;
    teile.adrKi.replaceChildren(kiLogo(k, 16));
    teile.adrKi.title = k.name + ' fragen (Text tippen, dann ' + (MAC ? '⇧↩' : 'Umschalt+Enter') + ')';
  }
  teile.adrKi.classList.toggle('an', kiFrageModus);
  document.querySelector('.adr').classList.toggle('kimodus', kiFrageModus);
  teile.adresse.placeholder = kiFrageModus ? 'Frag ' + k.name + ' etwas …' : 'Suchen oder Adresse eingeben';
}

function zeichneApps() {
  const tab = aktiverTab();
  if (teile.kontoKnopf) {
    const ko = z.konto || {};
    teile.kontoKnopf.hidden = !ko.angemeldet;
    const fehlt = ko.angemeldet && (ko.fehler || (z.sync && z.sync.fehler));
    teile.kontoKnopf.classList.toggle('fehl', !!fehlt);
    teile.kontoKnopf.title = ko.angemeldet ? 'Glimm-Konto: ' + ko.email + (fehlt ? ' · ' + (ko.fehler || z.sync.fehler) : (z.sync && z.sync.zuletzt ? ' · abgeglichen ' + vorWann(z.sync.zuletzt) : '')) : 'Glimm-Konto';
  }
  Object.keys(teile.seitenKnoepfe).forEach((name) => {
    teile.seitenKnoepfe[name].classList.toggle('an', !!tab && !z.uebersicht && tab.intern === name);
  });
  const laufen = z.downloads.filter((d) => d.zustand === 'laeuft' || d.zustand === 'pause' || d.zustand === 'haengt').length;
  teile.dlZahl.hidden = laufen === 0;
  teile.dlZahl.textContent = String(laufen);
  const neuester = z.downloads.length ? z.downloads[0].id : 0;
  if (teile.letzterDl !== undefined && neuester > teile.letzterDl) {
    const k = teile.seitenKnoepfe.downloads;
    k.classList.remove('puls');
    void k.offsetWidth;
    k.classList.add('puls');
  }
  teile.letzterDl = neuester;
  const h = tab && !tab.intern ? host(tab.url) : '';
  teile.apps.forEach((x) => {
    x.knopf.classList.toggle('an', !!h && !z.uebersicht && h.endsWith(host(x.app.url)));
  });
}

function zeichneInhalt() {
  let tab = aktiverTab();
  const aktTab = tab;
  // Geteilte Ansicht: die Oberfläche zeichnet nur die Seite, die keine Webseite ist („Was kommt daneben?“ oder Fehler)
  const tl = teilung();
  let teilR = null;
  if (tl) {
    const ui = [tl.links, tl.rechts].map((id) => z.tabs.find((t) => t.id === id)).find((t) => t && (t.intern || t.fehler));
    tab = ui || null;
    teilR = ui ? tl.rahmen[ui.id === tl.links ? 'links' : 'rechts'] : null;
  }
  const start = document.getElementById('start');
  const ueb = document.getElementById('uebersicht');
  const fehler = document.getElementById('fehler');
  const zeigeUeb = z.uebersicht;
  const zeigeFehler = !zeigeUeb && tab && tab.fehler;
  const seite = !zeigeUeb && !zeigeFehler && tab && tab.intern ? tab.intern : '';
  ueb.hidden = !zeigeUeb;
  fehler.hidden = !zeigeFehler;
  if (zeigeFehler && teilR) lege(fehler, teilR); else legeVoll(fehler);
  start.hidden = seite !== 'start' || !!tl;
  const daneben = document.getElementById('daneben');
  daneben.hidden = !(tl && seite === 'start');
  if (!daneben.hidden) { lege(daneben, teilR); zeichneDaneben(tab); }
  else daneben.dataset.sig = '';
  ['einstellungen', 'verlauf', 'downloads', 'lesezeichen', 'anpassen', 'willkommen', 'erweiterungen'].forEach((n) => {
    const abschnitt = document.getElementById(n);
    const war = !abschnitt.hidden;
    abschnitt.hidden = seite !== n || !!tl;
    if (!war && seite === n && n === 'verlauf') { teile.vSig = ''; }
    if (!war && seite === n && n === 'lesezeichen') { teile.lSig = ''; }
  });
  // Verschwommenes Bild der Seite, solange die Vorschläge darüber liegen
  const schleier = document.getElementById('schleier');
  const zeigeSchleier = !!(z.ueberlagert && aktTab && !aktTab.intern && !aktTab.fehler && !zeigeUeb);
  schleier.hidden = !zeigeSchleier;
  if (zeigeSchleier && tl) lege(schleier, tl.rahmen[aktTab.id === tl.links ? 'links' : 'rechts']); else legeVoll(schleier);
  if (zeigeSchleier) {
    const b = vorschauen.get(aktTab.id);
    schleier.style.backgroundImage = b ? 'url("' + b + '")' : 'none';
  }
  zeichneSeiten();
  if (zeigeUeb) zeichneUebersicht();
  if (zeigeFehler) {
    const h = host(tab.fehler.url || tab.url) || 'Die Seite';
    const code = tab.fehler.code;
    let titel = 'Keine Verbindung';
    let satz = h + ' ist gerade nicht erreichbar. Meistens liegt es am WLAN oder am Kabel.';
    if (code === 'absturz') { titel = 'Diese Seite ist abgestürzt'; satz = h + ' ist abgestürzt, vielleicht war der Speicher knapp. Glimm und deine anderen Tabs laufen weiter.'; }
    else if (code === -105 || code === -137) { titel = 'Seite nicht gefunden'; satz = 'Die Adresse ' + h + ' gibt es nicht. Vielleicht ein Tippfehler?'; }
    else if (code <= -200 && code > -300) { titel = 'Verbindung nicht sicher'; satz = 'Das Zertifikat von ' + h + ' stimmt nicht. Jemand könnte mitlesen, deshalb hat Glimm die Seite nicht geöffnet.'; }
    else if (code === -106) { titel = 'Kein Internet'; satz = 'Dein Gerät ist gerade offline. Sobald es wieder verbunden ist, lädt die Seite.'; }
    else if (code === -7 || code === -118) { titel = 'Seite antwortet nicht'; satz = h + ' hat zu lange gebraucht. Versuch es gleich noch einmal.'; }
    teile.fehlerTitel.textContent = titel;
    teile.fehlerText.textContent = satz;
    teile.fehlerText.title = tab.fehler.text;
  }
}

function zeichneUebersicht() {
  // linke Spalte
  const s = teile.seitenl;
  s.replaceChildren();
  if (z.bereiche.length > 1 && !z.privat) {
    s.append(el('div', { klasse: 'lbl', text: 'Bühnen' }));
    z.bereiche.forEach((b) => {
      const n = z.tabs.filter((t) => t.bereich === b.id).length;
      s.append(el('button', { klasse: 'ber' + (b.id === z.bereich ? ' an' : ''), klick: () => sende('bereich', { id: b.id }) },
        el('span', { klasse: 'punkt', stil: { background: farbFlaeche(b.farbe) } }),
        el('span', { text: b.name }),
        el('span', { text: n + (n === 1 ? ' Tab' : ' Tabs') })));
    });
  }
  const aktuell = z.bereiche.find((b) => b.id === z.bereich);
  s.append(el('div', { klasse: 'lbl', text: 'Akzentfarbe' }));
  s.append(farbWahl(aktuell.farbe, false));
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
    const name = t.intern ? (t.intern === 'start' ? 'Neue Tabs' : 'Glimm') : (host(t.url) || 'Sonstiges');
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
    const farbe = farbeFuer(name);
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

/* ---------- Eigene Seiten: Einstellungen, Verlauf, Downloads ---------- */

function zeichneSeiten() {
  if (!z) return;
  const tab = aktiverTab();
  const seite = tab && !z.uebersicht && !tab.fehler ? tab.intern : '';
  if (seite === 'einstellungen') zeichneEinstellungen();
  if (seite === 'verlauf') zeichneVerlauf();
  if (seite === 'downloads') zeichneDownloads();
  if (seite === 'lesezeichen') zeichneLesezeichen();
  if (seite === 'anpassen') zeichneAnpassen();
  if (seite === 'willkommen') zeichneWillkommen();
  if (seite === 'erweiterungen') zeichneErweiterungen();
}

function zeile(titel, text, steuerung) {
  return el('div', { klasse: 'ezeile' },
    el('div', { klasse: 'etext' }, el('b', { text: titel }), text ? el('span', { klasse: 'leise', text: text }) : null),
    steuerung);
}

// Zeile mit großer Auswahl (Designs, Farben): Text oben, Auswahl darunter in voller Breite
function zeileUnten(titel, text, steuerung) {
  const z0 = zeile(titel, text, steuerung);
  z0.classList.add('unten');
  return z0;
}

function karte(titel, ...zeilen) {
  return el('section', { klasse: 'ekarte' }, el('div', { klasse: 'lbl', text: titel }), el('div', { klasse: 'ezeilen' }, ...zeilen));
}

function zeichneEinstellungen() {
  const b = z.bereiche.find((x) => x.id === z.bereich);
  const farben = farbWahl(b.farbe, true);
  const designs = el('div', { klasse: 'designs' });
  DESIGNS.forEach((d) => {
    const vorschau = el('i', { 'aria-hidden': 'true', stil: { background: d[2] } }, el('b', { stil: { background: d[3] } }), el('em', { stil: { background: d[4] } }));
    designs.append(el('button', { klasse: 'dk' + ((z.einst.design || 'daemmerung') === d[0] ? ' an' : ''), klick: () => { bauNachDesign = Date.now(); sende('design', { wert: d[0] }); } }, vorschau, el('span', { text: d[1] })));
  });
  // Eigenes Design: eine Grundfarbe wählen, Glimm baut den Rest
  const eg = z.einst.eigeneFarbe || '#2B3A4A';
  const egText = helligkeit(eg) ? '#1C1719' : '#F7F3F5';
  const egVorschau = el('i', { 'aria-hidden': 'true', stil: { background: 'color-mix(in srgb, ' + eg + ' 92%, ' + egText + ')' } },
    el('b', { stil: { background: eg } }), el('em', { stil: { background: egText } }));
  const egWahl = el('input', { type: 'color', klasse: 'egwahl', value: eg, title: 'Eigene Grundfarbe wählen', 'aria-label': 'Eigene Grundfarbe' });
  egWahl.addEventListener('change', () => { bauNachDesign = Date.now(); sende('eigeneFarbe', { farbe: egWahl.value }); });
  egWahl.addEventListener('click', (e) => e.stopPropagation());
  designs.append(el('label', { klasse: 'dk eigen' + (z.einst.design === 'eigen' ? ' an' : ''), title: 'Eigenes Design: Grundfarbe wählen' }, egVorschau, el('span', { text: 'Eigenes' }), egWahl));
  const animationen = el('div', { klasse: 'filter' });
  [['immer', 'Immer'], ['system', MAC ? 'Wie macOS' : 'Wie Windows'], ['aus', 'Aus']].forEach((a) => {
    animationen.append(el('button', { klasse: 'fch' + ((z.einst.animationen || 'immer') === a[0] ? ' an' : ''), text: a[1], klick: () => sende('animationen', { wert: a[0] }) }));
  });
  const suche = el('div', { klasse: 'filter' });
  z.suchmaschinen.forEach((m) => {
    suche.append(el('button', { klasse: 'fch' + (z.einst.suche === m.id ? ' an' : ''), text: m.name, klick: () => sende('suche', { id: m.id }) }));
  });
  const updateKnopf = () => {
    const u = z.update || {};
    const texte = {
      suche: 'Suche nach Updates …',
      aktuell: 'Du hast die neueste Version',
      laedt: 'Lade Version ' + u.neu + ' … ' + (u.prozent || 0) + ' %',
      fehler: u.fehler || 'Update fehlgeschlagen',
      aus: 'Updates nur in der installierten Version',
    };
    if (u.zustand === 'bereit') return el('button', { klasse: 'knopf', klick: () => sende('updateStarten') }, 'Auf ' + u.neu + ' neu starten', symbol('neu'));
    const knopf = el('button', { klasse: 'knopf2', klick: () => sende('updateSuchen') }, 'Jetzt suchen', symbol('neu'));
    if (u.zustand === 'suche' || u.zustand === 'laedt' || u.zustand === 'aus') knopf.disabled = true;
    return el('div', { klasse: 'upd' }, texte[u.zustand] ? el('span', { klasse: 'upd-t' + (u.zustand === 'fehler' ? ' fehl' : ''), text: texte[u.zustand] }) : null, knopf);
  };
  const schalter = (an, typ, name, daten) => el('button', { klasse: 'tg' + (an ? ' an' : ''), 'aria-label': name, 'aria-pressed': an ? 'true' : 'false', klick: () => sende(typ, daten) });
  const loesch = (was, text) => el('button', { klasse: 'knopf2' + (bestaetigung === was ? ' warn' : ''), text: loeschKnopfText(was, text), klick: () => bestaetige(was) });
  const kuerzel = [['Strg+T', 'Neuer Tab'], ['Strg+W', 'Tab schließen'], ['Strg+N', 'Neues Fenster'], ['Strg+Umschalt+N', 'Privates Fenster'], ['Tab rausziehen', 'Eigenes Fenster'], ['Strg+Umschalt+T', 'Tab wieder öffnen'], ['Strg+L', 'Adresszeile'], ['Strg+F', 'Auf der Seite suchen'], ['Strg+D', 'Lesezeichen setzen'], ['Strg+Umschalt+O', 'Lesezeichen'], ['Strg+Umschalt+A', 'Alle Tabs'], ['Strg+Umschalt+1 … 9', 'Bühne wechseln'], ['Strg+Umschalt+K', 'KI-Seite'], [MAC ? '⇧⌘R' : 'F9', 'Leseansicht'], [MAC ? '⌥⌘P' : 'Strg+Umschalt+P', 'Bild-in-Bild'], ['Strg+Tab', 'Nächster Tab'], ['Strg+H', 'Verlauf'], ['Strg+J', 'Downloads'], ['Strg+,', 'Einstellungen'], ['F5', 'Neu laden'], ['F11', 'Vollbild'], ['F12', 'Entwicklerwerkzeuge']];
  const tasten = el('div', { klasse: 'tasten' });
  kuerzel.forEach((k) => tasten.append(el('span', { klasse: 'taste', text: k[0] }), el('span', { klasse: 'leise', text: k[1] })));

  const k = {
    allgemein: () => [
      karte('Beim Start', zeile('Letzte Tabs wieder öffnen', 'Beim Start sind deine Tabs wieder da. Sie laden erst, wenn du sie anklickst.', schalter(z.einst.wiederherstellen, 'wiederherstellen', 'Letzte Tabs wieder öffnen'))),
      karteLeistung(schalter),
      karte('Tipps', zeile('„Probier mal …“', 'Glimm merkt, wenn eine Funktion gerade passen würde (z. B. Leseansicht bei langen Artikeln, geteilte Ansicht beim Hin und Her) und schlägt sie unten rechts kurz vor. Jeder Tipp kommt höchstens zweimal. Einschalten setzt alle Tipps zurück.', schalter(!z.einst.tipps || z.einst.tipps.an !== false, 'tippsAn', 'Tipps zeigen'))),
      karte('Suche', zeile('Suchmaschine', 'Wird benutzt, wenn du in die Adresszeile etwas anderes als eine Adresse tippst.', suche)),
      karte('Downloads', zeile('Speicherort', z.downloadOrdner, el('button', { klasse: 'knopf2', klick: () => sende('dl', { was: 'ordnerAuf' }) }, symbol('ordner'), 'Ordner öffnen')))],
    aussehen: () => [
      karte('Farben',
        zeileUnten('Design', 'Fertige Designs oder „Eigenes“: Grundfarbe wählen, Glimm baut daraus das ganze Design.' + (z.bereiche.length > 1 ? ' Gilt für die Bühne „' + b.name + '“.' : ''), designs),
        zeileUnten('Akzentfarbe', 'Färbt Knöpfe, Markierungen und das Logo. Zweifarbige Akzente laufen als Verlauf.', farben)),
      karte('Bewegung', zeile('Animationen', (MAC ? '„Wie macOS“ schaltet sie ab, wenn in den Systemeinstellungen „Bewegung reduzieren“ an ist.' : '„Wie Windows“ schaltet sie ab, wenn Windows-Animationen aus sind, wie oft auf Firmenrechnern.'), animationen)),
      karte('Aufbau', zeile('Glimm zusammenbauen', 'Tabs oben oder seitlich, Leiste links oder rechts, eigene Apps, Knöpfe ein- und ausblenden.', el('button', { klasse: 'knopf2', klick: () => sende('seite', { name: 'anpassen' }) }, 'Anpassen', symbol('pfeil'))))],
    startseite: () => [karteStartseite(schalter)],
    ki: () => [karteKi(), karteClaude(schalter)],
    funken: () => [karteFunken(schalter), karteBuehnen()],
    datenschutz: () => [
      karte('Passwörter',
        zeile('Passwörter speichern', z.pw && z.pw.moeglich ? 'Glimm fragt nach dem Anmelden, ob es das Passwort speichern soll, und füllt es beim nächsten Mal ein. ' + (MAC ? 'Verschlüsselt, der Schlüssel liegt im Mac-Schlüsselbund.' : 'Verschlüsselt mit deinem Windows-Konto.') : 'Auf diesem Gerät ist keine Verschlüsselung verfügbar, deshalb speichert Glimm keine Passwörter.', schalter(z.einst.passwoerter !== false, 'passwoerter', 'Passwörter speichern')),
        ...((z.pw && z.pw.liste) || []).map((p, i) => zeile(p.host, p.user || 'ohne Benutzername', el('button', { klasse: 'knopf2', klick: () => sende('pwWeg', { index: i }) }, symbol('muell'), 'Löschen')))),
      karte('Passkeys',
        zeile('Passkeys in Glimm speichern', z.pw && z.pw.moeglich ? 'Legt eine Seite einen Passkey an, speichert Glimm ihn selbst und meldet dich danach mit einem Klick an. Ohne Windows Hello, PIN oder Handy. ' + (MAC ? 'Verschlüsselt, der Schlüssel liegt im Mac-Schlüsselbund.' : 'Verschlüsselt mit deinem Windows-Konto.') + ' „Handy oder Schlüssel“ im Dialog nimmt weiter den Weg über ' + (MAC ? 'den Sicherheitsschlüssel.' : 'Windows.') : 'Auf diesem Gerät ist keine Verschlüsselung verfügbar, deshalb speichert Glimm keine Passkeys.', schalter(z.einst.passkeysGlimm !== false, 'passkeysGlimm', 'Passkeys in Glimm speichern')),
        ...(z.pk || []).map((p) => zeile(p.rp, (p.name || 'ohne Namen') + ' · ' + (p.zuletzt ? 'zuletzt benutzt ' + new Date(p.zuletzt).toLocaleDateString('de-DE') : 'angelegt ' + new Date(p.zeit).toLocaleDateString('de-DE')), el('button', { klasse: 'knopf2', klick: () => sende('pkWeg', { id: p.id }) }, symbol('muell'), 'Löschen')))),
      karte('Schutz', zeile('Werbung und Tracker blockieren', 'Einfache eingebaute Liste mit bekannten Werbe- und Tracking-Servern.', schalter(z.blockerAn, 'blocker', 'Werbeblocker'))),
      karte('Daten löschen',
        zeile('Verlauf löschen', 'Entfernt alle besuchten Seiten aus dem Verlauf.', loesch('verlauf', 'Verlauf löschen')),
        zeile('Cookies und Logins löschen', 'Du wirst danach auf allen Seiten abgemeldet.', loesch('cookies', 'Cookies löschen')),
        zeile('Cache leeren', 'Gespeicherte Bilder und Dateien von Webseiten. Seiten laden danach einmal langsamer.', loesch('cache', 'Cache leeren')))],
    sync: () => [karteKonto(), karteSync()],
    erweiterungen: () => [karte('Erweiterungen', zeile('Chrome-Erweiterungen', 'Dark Reader, Bitwarden und Co. aus dem Chrome Web Store. Installieren, an- und ausschalten, entfernen.', el('button', { klasse: 'knopf2', klick: () => sende('seite', { name: 'erweiterungen' }) }, 'Verwalten', symbol('pfeil'))))],
    kuerzel: () => [karte('Tastenkürzel', tasten)],
    ueber: () => [karte('Über Glimm',
      el('div', { klasse: 'uebermarke' }, logo(46, true), el('span', { klasse: 'marke' }, el('span', { klasse: 'wort' }, 'gl', el('i', { text: 'i' }), 'mm'))),
      zeile('Glimm ' + z.info.version, 'Chromium ' + z.info.chrome + ' · Electron ' + z.info.electron, updateKnopf()),
      zeile('Automatisch aktualisieren', 'Sucht beim Start und alle zwei Stunden nach einer neuen Version und lädt sie im Hintergrund.', schalter(z.einst.autoUpdate !== false, 'autoUpdate', 'Automatisch aktualisieren')),
      zeileFehlerberichte(),
      zeileAbsturzberichte(schalter))]
  };
  zeichneEinstellungsSeite(k);
}

/* Einstellungen in Kategorien: links die Liste mit Suche, rechts immer nur eine Kategorie
   (oder beim Suchen alle passenden Zeilen, nach Kategorie sortiert). Suchfeld und Liste
   bleiben stehen, damit der Fokus beim Neuzeichnen nicht verloren geht. */
const E_KATEGORIEN = [
  ['allgemein', 'zahnrad', 'Allgemein', 'Start, Suche und Downloads.'],
  ['aussehen', 'pinsel', 'Aussehen', 'Design, Farben, Animationen und Aufbau.'],
  ['startseite', 'sonne', 'Startseite', 'Was ein neuer Tab zeigt.'],
  ['ki', 'ki', 'KI und Claude', 'Die KI neben der Webseite und was Claude in Glimm darf.'],
  ['funken', 'funken', 'Funken und Bühnen', 'Sammeln und Arbeitsbereiche.'],
  ['datenschutz', 'schild', 'Datenschutz', 'Passwörter, Passkeys, Werbeblocker und Daten löschen.'],
  ['sync', 'wolke', 'Sync', 'Glimm auf all deinen PCs gleich halten.'],
  ['erweiterungen', 'puzzle', 'Erweiterungen', 'Chrome-Erweiterungen in Glimm.'],
  ['kuerzel', 'tastatur', 'Tastenkürzel', 'Schneller mit der Tastatur.'],
  ['ueber', 'info', 'Über Glimm', 'Version, Updates und Fehlerberichte.']
];
let eKategorie = 'allgemein';
let eSuche = '';
let eKategorieVorher = '';
// von außen (Startseite, Funken, Bühnen-Menü, KI-Menü, Tests): Einstellungen mit dieser Kategorie zeigen
function einstellungenZeigen(kat) {
  if (E_KATEGORIEN.some((x) => x[0] === kat)) eKategorie = kat;
  eSuche = '';
  if (teile.eSuchfeld) teile.eSuchfeld.value = '';
  if (z && aktiverTab() && aktiverTab().intern === 'einstellungen') zeichneEinstellungen();
}
window.glimm.bei('springe', (kat) => { springeZu = String(kat || ''); });

function einstellungsGeruest() {
  if (teile.eNav) return;
  teile.eSuchfeld = el('input', { type: 'text', 'aria-label': 'Einstellungen durchsuchen', placeholder: 'Suchen', spellcheck: 'false' });
  teile.eSuchfeld.addEventListener('input', () => { eSuche = teile.eSuchfeld.value; zeichneEinstellungen(); });
  teile.eSuchfeld.addEventListener('keydown', (e) => { if (e.key === 'Escape' && teile.eSuchfeld.value) { e.stopPropagation(); teile.eSuchfeld.value = ''; eSuche = ''; zeichneEinstellungen(); } });
  teile.eListe = el('nav', { klasse: 'ekats', 'aria-label': 'Kategorien' });
  teile.eNav = el('aside', { klasse: 'enav' },
    el('h1', { text: 'Einstellungen' }),
    el('label', { klasse: 'esuch' }, symbol('lupe'), teile.eSuchfeld),
    teile.eListe);
  teile.eRechts = el('div', { klasse: 'erechts' });
  teile.eInhalt.className = 'eseite';
  teile.eInhalt.replaceChildren(teile.eNav, teile.eRechts);
}

function zeichneEinstellungsSeite(k) {
  einstellungsGeruest();
  if (springeZu && E_KATEGORIEN.some((x) => x[0] === springeZu)) { eKategorie = springeZu; eSuche = ''; teile.eSuchfeld.value = ''; }
  const such = eSuche.trim().toLowerCase();
  const kat = E_KATEGORIEN.find((x) => x[0] === eKategorie) || E_KATEGORIEN[0];
  // Liste links: beim Suchen sind Kategorien ohne Treffer leiser
  const treffer = {};
  const bloecke = E_KATEGORIEN.map((x) => {
    const karten = k[x[0]]().filter(Boolean);
    if (such) treffer[x[0]] = filtereKarten(karten, such, x[2]);
    return [x, karten];
  });
  teile.eListe.replaceChildren(...E_KATEGORIEN.map((x) => {
    const an = !such && x[0] === kat[0];
    return el('button', {
      klasse: 'ekat' + (an ? ' an' : '') + (such && !treffer[x[0]] ? ' leer' : ''), 'aria-current': an ? 'page' : null,
      klick: () => { eKategorie = x[0]; eSuche = ''; teile.eSuchfeld.value = ''; zeichneEinstellungen(); document.getElementById('einstellungen').scrollTop = 0; }
    }, symbol(x[1]), el('span', { text: x[2] }), such && treffer[x[0]] ? el('small', { text: String(treffer[x[0]]) }) : null);
  }));
  const neu = such ? 'suche' : kat[0];
  const frisch = neu !== eKategorieVorher;
  eKategorieVorher = neu;
  if (such) {
    const gefunden = bloecke.filter((x) => treffer[x[0][0]]);
    teile.eRechts.replaceChildren(
      el('div', { klasse: 'ekopf' }, el('h2', { text: gefunden.length ? 'Gefunden' : 'Nichts gefunden' }),
        el('span', { klasse: 'leise', text: gefunden.length ? 'Für „' + eSuche.trim() + '“' : 'Versuch es mit einem anderen Wort, z. B. „Passwort“ oder „Farbe“.' })),
      ...gefunden.map((x) => el('div', { klasse: 'etreffer' },
        el('button', { klasse: 'ewohin', klick: () => { eKategorie = x[0][0]; eSuche = ''; teile.eSuchfeld.value = ''; zeichneEinstellungen(); document.getElementById('einstellungen').scrollTop = 0; } }, symbol(x[0][1]), x[0][2], symbol('pfeil')),
        ...x[1])));
  } else {
    const karten = bloecke.find((x) => x[0][0] === kat[0])[1];
    // Heißt die einzige Gruppe wie die Kategorie, steht der Name schon groß darüber
    karten.forEach((kk) => { const l = kk.querySelector(':scope > .lbl'); if (l && l.textContent === kat[2]) l.classList.add('doppelt'); });
    teile.eRechts.replaceChildren(
      el('div', { klasse: 'ekopf' }, el('h2', { text: kat[2] }), el('span', { klasse: 'leise', text: kat[3] })),
      ...karten);
  }
  teile.eRechts.classList.toggle('frisch', frisch && animiert());
  if (springeZu) {
    const ziel = document.getElementById('karte-' + springeZu);
    springeZu = '';
    document.getElementById('einstellungen').scrollTop = 0;
    if (ziel) requestAnimationFrame(() => ziel.scrollIntoView({ block: 'start', behavior: 'auto' }));
  }
}

// Suche in den Einstellungen: Zeilen, deren Titel oder Text passt, bleiben stehen. Passt der Name
// einer Gruppe oder Kategorie, bleibt die ganze Gruppe. Gibt die Zahl der Treffer zurück.
function filtereKarten(karten, such, katName) {
  const passt = (t) => (t || '').toLowerCase().includes(such);
  const ganz = passt(katName);
  let n = 0;
  karten.forEach((kk) => {
    const lbl = kk.querySelector('.lbl');
    if (ganz || (lbl && passt(lbl.textContent))) { n += Math.max(1, kk.querySelectorAll('.ezeile').length); return; }
    const reihen = kk.querySelectorAll('.ezeile');
    if (!reihen.length) { if (passt(kk.textContent)) n++; else kk.hidden = true; return; }
    let sichtbar = 0;
    reihen.forEach((r) => { if (passt(r.textContent)) sichtbar++; else r.hidden = true; });
    if (!sichtbar) kk.hidden = true;
    n += sichtbar;
  });
  return n;
}

// Karte „Tabs & Videos“: schlafende Tabs und Bild-in-Bild
function karteLeistung(schalter) {
  const sl = z.einst.schlafen || { an: true, nach: 30, wach: [] };
  const st = z.schlaf || {};
  const zeiten = el('div', { klasse: 'filter' });
  [[5, '5 Min.'], [15, '15 Min.'], [30, '30 Min.'], [60, '1 Std.'], [120, '2 Std.'], [240, '4 Std.']].forEach((x) => {
    zeiten.append(el('button', { klasse: 'fch' + (sl.nach === x[0] ? ' an' : ''), text: x[1], klick: () => sende('schlafen', { nach: x[0] }) }));
  });
  const stand = st.schlafend ? st.schlafend + (st.schlafend === 1 ? ' Tab schläft' : ' Tabs schlafen') + ' gerade' + (st.gespartMB ? ', bisher rund ' + (st.gespartMB >= 1024 ? (st.gespartMB / 1024).toFixed(1).replace('.', ',') + ' GB' : st.gespartMB + ' MB') + ' Arbeitsspeicher frei geworden.' : '.') : '';
  const wach = (sl.wach || []).map((h) => el('button', { klasse: 'fch an', title: h + ' darf wieder schlafen', klick: () => sende('wach', { host: h }) }, h, symbol('x')));
  return karte('Tabs & Videos',
    zeile('Tabs schlafen legen', 'Tabs, die du eine Weile nicht angesehen hast, geben ihren Arbeitsspeicher frei. Beim Anklicken laden sie neu, Zurück-Verlauf und Scrollstelle bleiben. Tabs mit Ton, Video oder angefangener Eingabe schlafen nie.' + (stand ? ' ' + stand : ''), schalter(sl.an, 'schlafen', 'Tabs schlafen legen', { an: !sl.an })),
    sl.an ? zeile('Schlafen nach', 'So lange muss ein Tab im Hintergrund liegen.', zeiten) : null,
    wach.length ? zeile('Immer wach', 'Diese Seiten schlafen nie (Rechtsklick auf einen Tab › „Immer wach lassen“). Klick entfernt sie.', el('div', { klasse: 'filter' }, ...wach)) : null,
    zeile('Video beim Tab-Wechsel schweben lassen', 'Läuft ein Video und du wechselst den Tab, spielt es in einem kleinen Fenster weiter. Zurück im Tab landet es wieder auf der Seite.', schalter(z.einst.pip && z.einst.pip.auto !== false, 'pipAuto', 'Video schweben lassen')));
}

// Fehlerberichte: Glimm schreibt Abstürze und Fehler in eine Datei auf diesem Gerät (schutz.js)
function zeileFehlerberichte() {
  const s = z.schutz || {};
  const l = (s.letzte || [])[0];
  const text = s.anzahl ? (s.anzahl === 1 ? 'Ein Eintrag' : s.anzahl + ' Einträge') + ' seit dem Start, zuletzt ' + vorWann(l.zeit) + ': ' + l.art + '.'
    : 'Seit dem Start lief alles rund.';
  return zeile('Fehlerberichte', text + ' Glimm schreibt Abstürze in eine Datei auf diesem Gerät' + (z.konto && z.konto.absturz && z.konto.absturz.an ? ' und schickt sie gekürzt an den Glimm-Server (siehe unten).' : ', nichts wird verschickt.'),
    el('button', { klasse: 'knopf2', klick: () => sende('fehlerOrdner') }, symbol('ordner'), 'Ordner öffnen'));
}

function vorWann(zeit) {
  const s = Math.round((Date.now() - zeit) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return 'vor ' + Math.round(s / 60) + ' Min.';
  if (s < 86400) return 'vor ' + Math.round(s / 3600) + ' Std.';
  return 'am ' + new Date(zeit).toLocaleDateString('de-DE');
}

/* ---------- Glimm-Konto ----------
   Anmelden, Anlegen, Passwort vergessen (mit Wiederherstellungsschlüssel). Die Einstellungen zeichnen
   sich bei jeder Änderung neu, deshalb liegen die Eingaben hier und der Fokus wird mitgenommen. */
const kontoEingabe = { art: 'anlegen', email: '', passwort: '', notfall: '', code: '', loeschen: false, loeschPw: '' };
function kontoFeld(name, attr) {
  const alt = document.activeElement;
  const hatteFokus = !!(alt && alt.dataset && alt.dataset.kfeld === name);
  const f = el('input', Object.assign({ klasse: 'kfeld', 'data-kfeld': name, spellcheck: 'false', value: kontoEingabe[name] || '' }, attr));
  f.addEventListener('input', () => { kontoEingabe[name] = f.value; });
  if (hatteFokus) requestAnimationFrame(() => { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) { /* type=password */ } });
  return f;
}
function kontoAbschicken() {
  const k = kontoEingabe;
  const typ = k.art === 'anmelden' ? 'kontoAnmelden' : k.art === 'vergessen' ? 'kontoWiederherstellen' : 'kontoAnlegen';
  sende(typ, { email: k.email, passwort: k.passwort, notfall: k.notfall });
  k.passwort = ''; k.notfall = '';
}
// Code aus der E-Mail (beim Anlegen und auf neuen Geräten)
function kontoCodeFormular() {
  const ko = z.konto || {};
  const k = kontoEingabe;
  const arbeitet = !!ko.beschaeftigt;
  const feld = kontoFeld('code', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', placeholder: '––––––', 'aria-label': 'Code aus der E-Mail', maxlength: '7' });
  feld.classList.add('kcode');
  const schicken = () => { if (arbeitet) return; const c = k.code.replace(/\D/g, ''); if (c.length === 6) { sende('kontoCode', { code: c }); k.code = ''; } };
  // Sechs Ziffern eingetippt oder eingefügt: gleich abschicken
  feld.addEventListener('input', () => { if (k.code.replace(/\D/g, '').length === 6) schicken(); });
  if (!arbeitet && !document.activeElement?.dataset?.kfeld) requestAnimationFrame(() => { if (feld.isConnected) feld.focus(); });
  const form = el('form', { klasse: 'kform' + (arbeitet ? ' arbeitet' : '') }, feld,
    el('div', { klasse: 'kfuss' },
      el('button', { type: 'submit', klasse: 'knopf', disabled: arbeitet ? 'true' : null }, arbeitet ? el('span', { klasse: 'kdreh' }) : symbol('haken'), arbeitet ? 'Prüfe …' : 'Bestätigen'),
      el('button', { type: 'button', klasse: 'klink', text: 'Neuen Code schicken', klick: () => sende('kontoCodeNeu') }),
      el('button', { type: 'button', klasse: 'klink', text: 'Abbrechen', klick: () => sende('kontoCodeAbbrechen') })));
  form.addEventListener('submit', (e) => { e.preventDefault(); schicken(); });
  return el('div', { klasse: 'kbox' },
    el('div', { klasse: 'kpost' }, symbol('post'), el('div', {}, el('b', { text: 'Schau in dein Postfach' }),
      el('span', { klasse: 'leise', text: 'Wir haben dir einen 6-stelligen Code an ' + (ko.code.an || ko.code.email) + ' geschickt' + (ko.code.art === 'registrieren' ? '. Damit ist dein Konto bestätigt.' : '. Weil das ein neues Gerät ist, fragt Glimm einmal nach.') }))),
    form,
    ko.fehler ? el('span', { klasse: 'kstatus fehl' }, el('i'), ko.fehler) : el('span', { klasse: 'leise ktext', text: 'Nichts angekommen? Schau auch im Spam-Ordner. Der Code gilt 10 Minuten.' }));
}
// Formular (Einstellungen und Einrichtung)
function kontoFormular() {
  const ko = z.konto || {};
  if (ko.code) return kontoCodeFormular();
  const k = kontoEingabe;
  const arbeitet = !!ko.beschaeftigt;
  const reiter = el('div', { klasse: 'filter kreiter' }, ...[['anlegen', 'Neues Konto'], ['anmelden', 'Anmelden']].map((o) =>
    el('button', { type: 'button', klasse: 'fch' + (k.art === o[0] || (o[0] === 'anmelden' && k.art === 'vergessen') ? ' an' : ''), text: o[1], klick: () => { k.art = o[0]; neuZeichnen(); } })));
  const felder = [kontoFeld('email', { type: 'email', placeholder: 'E-Mail', 'aria-label': 'E-Mail', autocomplete: 'email', maxlength: '200' })];
  if (k.art === 'vergessen') felder.push(kontoFeld('notfall', { type: 'text', placeholder: 'Wiederherstellungsschlüssel (XXXXX-XXXXX-…)', 'aria-label': 'Wiederherstellungsschlüssel', autocomplete: 'off', maxlength: '60' }));
  felder.push(kontoFeld('passwort', { type: 'password', placeholder: k.art === 'anmelden' ? 'Passwort' : (k.art === 'vergessen' ? 'Neues Passwort' : 'Passwort (mindestens 10 Zeichen)'), 'aria-label': 'Passwort', autocomplete: k.art === 'anmelden' ? 'current-password' : 'new-password', maxlength: '200' }));
  const knopfText = arbeitet ? (ko.beschaeftigt === 'anmelden' ? 'Melde an …' : ko.beschaeftigt === 'registrieren' ? 'Lege an …' : 'Einen Moment …')
    : k.art === 'anmelden' ? 'Anmelden' : k.art === 'vergessen' ? 'Neues Passwort setzen' : 'Konto anlegen';
  const form = el('form', { klasse: 'kform' + (arbeitet ? ' arbeitet' : '') }, ...felder,
    el('div', { klasse: 'kfuss' },
      el('button', { type: 'submit', klasse: 'knopf', disabled: arbeitet || !ko.moeglich ? 'true' : null }, arbeitet ? el('span', { klasse: 'kdreh' }) : symbol('konto'), knopfText),
      k.art === 'anmelden' ? el('button', { type: 'button', klasse: 'klink', text: 'Passwort vergessen?', klick: () => { k.art = 'vergessen'; neuZeichnen(); } })
        : k.art === 'vergessen' ? el('button', { type: 'button', klasse: 'klink', text: 'Zurück zum Anmelden', klick: () => { k.art = 'anmelden'; neuZeichnen(); } }) : null));
  form.addEventListener('submit', (e) => { e.preventDefault(); if (!arbeitet) kontoAbschicken(); });
  const hinweis = !ko.moeglich ? el('span', { klasse: 'kstatus fehl' }, el('i'), 'Auf diesem Gerät gibt es keine Verschlüsselung, deshalb geht das Konto hier nicht.')
    : ko.fehler ? el('span', { klasse: 'kstatus fehl' }, el('i'), ko.fehler)
    : el('span', { klasse: 'leise ktext', text: k.art === 'vergessen' ? 'Mit dem Wiederherstellungsschlüssel, den Glimm beim Anlegen gezeigt hat. Deine Daten bleiben erhalten, alle anderen Geräte werden abgemeldet.'
      : k.art === 'anmelden' ? 'Auf jedem weiteren Gerät einfach anmelden. Glimm holt dann alles dazu.'
      : 'Ende-zu-Ende verschlüsselt: Dein Passwort verlässt nie dieses Gerät, der Server sieht nur verschlüsselte Daten.' });
  return el('div', { klasse: 'kbox' }, reiter, form, hinweis);
}
function neuZeichnen() {
  teile.wSig = '';
  if (z && aktiverTab() && aktiverTab().intern === 'einstellungen') zeichneEinstellungen();
  if (z && !z.einst.eingerichtet && typeof zeichneWillkommen === 'function') zeichneWillkommen();
}
// Wiederherstellungsschlüssel nach dem Anlegen: groß, zum Abschreiben
function kontoNotfallKarte(alsKarte) {
  const ko = z.konto || {};
  return el('div', { klasse: alsKarte ? 'wk-karte knotfall' : 'knotfall' },
    el('div', { klasse: 'kn-kopf' }, symbol('schloss'), el('b', { text: 'Dein Wiederherstellungsschlüssel' })),
    el('div', { klasse: 'kn-schluessel', text: ko.notfall }),
    el('span', { klasse: 'leise', text: 'Schreib ihn auf oder leg ihn in deinen Passwort-Safe. Vergisst du dein Passwort, ist das der einzige Weg zurück an deine Daten. Glimm zeigt ihn nur dieses eine Mal.' }),
    el('div', { klasse: 'upd' },
      el('button', { klasse: 'knopf2', klick: (e) => { navigator.clipboard.writeText(ko.notfall).catch(() => {}); e.currentTarget.lastChild.textContent = 'Kopiert'; } }, symbol('kopie'), el('span', { text: 'Kopieren' })),
      el('button', { klasse: 'knopf', klick: () => sende('kontoNotfallGesehen') }, symbol('haken'), 'Hab ich aufgeschrieben')));
}
function karteKonto() {
  const ko = z.konto || {};
  const y = z.sync || {};
  const was = 'Lesezeichen mit Ordnern, Passwörter, Passkeys, Verlauf, Favoriten, Apps, Bühnen, Design, Aufbau und Einstellungen.';
  if (!ko.angemeldet) {
    return el('section', { klasse: 'ekarte', id: 'karte-konto' }, el('div', { klasse: 'lbl', text: 'Glimm-Konto' }), el('div', { klasse: 'ezeilen' },
      zeile('Alles auf all deinen Geräten', 'Mit einem Glimm-Konto gleicht Glimm über den Glimm-Server ab, auch Passwörter, Passkeys und Verlauf. Kein OneDrive nötig.', null),
      el('div', { klasse: 'ezeile kzeile' }, kontoFormular()),
      zeile('Was abgeglichen wird', was, null)));
  }
  const geraete = (y.art === 'konto' ? y.andere : []) || [];
  const status = !ko.sync ? 'Sync ist aus'
    : y.fehler ? y.fehler
    : (y.zuletzt ? 'Abgeglichen ' + vorWann(y.zuletzt) : 'Gleicht ab …') + ' · ' + (geraete.length ? 'mit ' + geraete.length + (geraete.length === 1 ? ' anderen Gerät' : ' anderen Geräten') : 'noch kein anderes Gerät');
  const loeschen = kontoEingabe.loeschen
    ? el('form', { klasse: 'kform klein', submit: null },
      kontoFeld('loeschPw', { type: 'password', placeholder: 'Passwort zum Bestätigen', 'aria-label': 'Passwort zum Löschen', autocomplete: 'current-password' }),
      el('div', { klasse: 'kfuss' },
        el('button', { type: 'submit', klasse: 'knopf2 warn' }, symbol('muell'), 'Endgültig löschen'),
        el('button', { type: 'button', klasse: 'klink', text: 'Doch nicht', klick: () => { kontoEingabe.loeschen = false; kontoEingabe.loeschPw = ''; neuZeichnen(); } })))
    : null;
  if (loeschen) loeschen.addEventListener('submit', (e) => { e.preventDefault(); sende('kontoLoeschen', { passwort: kontoEingabe.loeschPw }); kontoEingabe.loeschPw = ''; kontoEingabe.loeschen = false; });
  return el('section', { klasse: 'ekarte', id: 'karte-konto' }, el('div', { klasse: 'lbl', text: 'Glimm-Konto' }), el('div', { klasse: 'ezeilen' },
    ko.notfall ? el('div', { klasse: 'ezeile kzeile' }, kontoNotfallKarte()) : null,
    el('div', { klasse: 'ezeile' }, el('div', { klasse: 'etext' },
      el('span', { klasse: 'kstatus' + (y.fehler || ko.fehler ? ' fehl' : ko.sync ? ' an' : '') }, el('i'), ko.fehler || status),
      el('span', { klasse: 'upd-t', text: 'Ende-zu-Ende verschlüsselt. Auf dem anderen Gerät: Einstellungen › Sync › Anmelden.' }))),
    zeile(ko.email, 'Dieses Gerät: ' + (y.geraet || 'PC'), el('div', { klasse: 'upd' },
      ko.sync ? el('button', { klasse: 'knopf2', klick: () => sende('syncJetzt') }, symbol('neu'), 'Jetzt abgleichen')
        : el('button', { klasse: 'knopf2 voll', klick: () => sende('kontoSync') }, symbol('wolke'), 'Sync einschalten'),
      el('button', { klasse: 'knopf2', klick: () => sende('kontoAbmelden') }, 'Abmelden'))),
    ...geraete.map((g) => zeile(g.name, g.zeit ? 'Zuletzt ' + vorWann(g.zeit) : 'Noch nie', el('button', { klasse: 'knopf2', title: 'Gerät aus dem Konto nehmen (es wird abgemeldet)', klick: () => sende('kontoGeraetWeg', { id: g.id }) }, symbol('muell'), 'Entfernen'))),
    zeile('Was abgeglichen wird', was, null),
    zeile('Konto löschen', 'Löscht das Konto und alles auf dem Glimm-Server. Auf deinen Geräten bleibt alles.', loeschen ? null : el('button', { klasse: 'knopf2', klick: () => { kontoEingabe.loeschen = true; neuZeichnen(); } }, 'Löschen …')),
    loeschen ? el('div', { klasse: 'ezeile kzeile' }, loeschen) : null));
}
function zeileAbsturzberichte(schalter) {
  const a = (z.konto && z.konto.absturz) || {};
  return zeile('Absturzberichte senden', 'Stürzt etwas ab, schickt Glimm Fehlerart und Fehlermeldung an den Glimm-Server, damit es repariert werden kann. Ohne Konto, ohne Adressen, ohne Namen und Dateipfade.' + (a.an && a.gesendet ? ' Seit dem Start gesendet: ' + a.gesendet + '.' : ''),
    schalter(!!a.an, 'absturzberichte', 'Absturzberichte senden'));
}

// Karte „Sync“: Abgleich zwischen PCs über einen Cloud-Ordner (OneDrive, Dropbox …)
function karteSync() {
  const y = z.sync || {};
  // Mit dem Glimm-Konto läuft der Sync dort (Karte darüber), der Ordner-Weg ist dann aus
  if (y.art === 'konto' || (z.konto && z.konto.angemeldet)) return null;
  const was = 'Lesezeichen mit Ordnern, Favoriten, Apps, Design, Akzentfarbe, Aufbau und Suchmaschine. Passwörter und Verlauf bleiben auf jedem PC.';
  if (!y.an) {
    return karte('Ohne Konto: über einen Ordner',
      zeile('Zwischen deinen PCs abgleichen', MAC ? 'Glimm legt seine Daten in einen Ordner, den OneDrive, iCloud Drive oder Dropbox zwischen deinen Geräten abgleicht. Zusammen mit Windows-PCs am besten OneDrive nehmen. Auf jedem Gerät einmal einschalten, kein Konto nötig.' : 'Glimm legt seine Daten in einen Ordner, den OneDrive (oder Dropbox, Google Drive …) zwischen deinen PCs abgleicht. Auf jedem PC einmal einschalten, fertig. Kein Konto nötig.', el('div', { klasse: 'upd' },
        y.vorschlag ? el('button', { klasse: 'knopf2 voll', klick: () => sende('syncOrdner', { was: 'vorschlag' }) }, symbol('wolke'), (y.vorschlagName || 'OneDrive') + ' nehmen') : null,
        el('button', { klasse: 'knopf2', klick: () => sende('syncOrdner') }, symbol('ordner'), y.vorschlag ? 'Anderer Ordner …' : 'Ordner wählen …'))),
      y.fehler ? el('div', { klasse: 'ezeile' }, el('div', { klasse: 'etext' }, el('span', { klasse: 'kstatus fehl' }, el('i'), y.fehler))) : null,
      zeile('Was abgeglichen wird', was, null));
  }
  const pcs = (y.andere || []).map((a) => a.name);
  const status = y.fehler ? y.fehler
    : (y.zuletzt ? 'Abgeglichen ' + vorWann(y.zuletzt) : 'Gleicht ab …') + ' · ' + (pcs.length ? 'mit ' + pcs.join(', ') : 'noch kein anderer PC');
  return karte('Sync',
    el('div', { klasse: 'ezeile' }, el('div', { klasse: 'etext' }, el('span', { klasse: 'kstatus' + (y.fehler ? ' fehl' : ' an') }, el('i'), status),
      pcs.length ? null : el('span', { klasse: 'upd-t', text: 'Auf dem anderen PC: Einstellungen › Sync › denselben Ordner wählen.' }))),
    zeile('Dieser PC', y.geraet + ' · ' + y.pfad, el('div', { klasse: 'upd' },
      el('button', { klasse: 'knopf2', klick: () => sende('syncJetzt') }, symbol('neu'), 'Jetzt abgleichen'),
      el('button', { klasse: 'knopf2', klick: () => sende('syncAus') }, 'Ausschalten'))),
    zeile('Was abgeglichen wird', was, null));
}

/* ---------- KI-Seite ----------
   Kopf mit den Logos der KIs (die gewählte zeigt ihren Namen), Knöpfe zum Zusammenfassen
   und Seite-Geben, darunter liegt die Webseite der KI als eigene Ebene (main.js, ki.js). */
function kiLogo(k, groesse) {
  const s = el('span', { klasse: 'kilogo', text: k.name.charAt(0), stil: { '--kf': k.farbe } });
  const bild = logoFuer(k.url);
  if (bild) { s.textContent = ''; s.classList.add('echt'); s.append(el('img', { src: bild, alt: '', width: groesse, height: groesse, draggable: 'false' })); }
  return s;
}
function kiGewaehlt() {
  const k = z.ki;
  return k.liste.find((x) => x.id === k.wahl) || k.liste[0];
}
function zeichneKi() {
  const k = z.ki;
  if (!k) return;
  const an = !!k.an && !z.privat;
  document.body.classList.toggle('ki-an', an);
  document.documentElement.style.setProperty('--ki-b', k.breite + 'px');
  const wahl = kiGewaehlt();
  // Knopf in der Adresszeile: Logo und Name der gewählten KI
  teile.kiKnopf.hidden = !!z.privat;
  teile.startKi.hidden = !!z.privat;
  zeichneAdrKi();
  const kSig = [wahl.id, an, logoStand].join('|');
  if (kSig !== teile.kiKnopfSig) {
    teile.kiKnopfSig = kSig;
    teile.kiKnopf.className = 'pille kiknopf' + (an ? ' an' : '');
    teile.kiKnopf.setAttribute('aria-pressed', an ? 'true' : 'false');
    teile.kiKnopf.title = tastenText((an ? 'KI-Seite schließen' : wahl.name + ' öffnen') + ' (Strg+Umschalt+K)');
    teile.kiKnopf.replaceChildren(kiLogo(wahl, 16), el('span', { klasse: 'kiwort', text: wahl.name }));
    teile.startKi.replaceChildren(kiLogo(wahl, 18));
    teile.startKi.title = wahl.name + ' fragen';
    teile.startKi.setAttribute('aria-label', wahl.name + ' fragen');
  }
  if (!an) { teile.kiSig = ''; return; }
  const tab = aktiverTab();
  const webseite = !!(tab && !tab.intern && !tab.fehler && !tab.schlafend && !z.uebersicht);
  const gezeigt = k.liste.filter((x) => k.einst.zeigen.includes(x.id));
  if (!gezeigt.some((x) => x.id === wahl.id)) gezeigt.unshift(wahl);
  const tl = teilung();
  const vergleich = !!(tl && [tl.links, tl.rechts].every((id) => { const t = z.tabs.find((x) => x.id === id); return t && !t.intern && !t.fehler; }));
  const ks = k.konnektor || {};
  const sig = JSON.stringify([wahl.id, k.einst.zeigen, k.laedt, k.fehler, k.meldung, webseite, logoStand, vergleich, ks]);
  if (sig === teile.kiSig) return;
  const ersteMal = !teile.kiSig;
  teile.kiSig = sig;
  teile.kiReihe.replaceChildren(...gezeigt.map((x, i) => el('button', {
    klasse: 'ki-wahl' + (x.id === wahl.id ? ' an' : ''), role: 'tab', 'aria-selected': x.id === wahl.id ? 'true' : 'false',
    title: x.name, stil: { '--i': i }, klick: () => sende('kiWahl', { id: x.id })
  }, el('span', { klasse: 'kilogo-hut' + (x.id === 'claude' && ks.bereit ? ' verbunden' : ''), title: x.id === 'claude' && ks.bereit ? 'Mit Glimm verbunden: Claude sieht, was du liest' : null }, kiLogo(x, 18)), el('span', { klasse: 'ki-name', text: x.name }))));
  zeichneKiAnleitung(ks, wahl);
  teile.kiReihe.classList.toggle('frisch', ersteMal);
  teile.kiKnoepfe.replaceChildren(...[
    el('button', { klasse: 'ib klein', 'aria-label': 'Seite zusammenfassen', title: webseite ? 'Seite von ' + wahl.name + ' zusammenfassen lassen' : 'Öffne eine Webseite, dann fasst ' + wahl.name + ' sie zusammen', aus: !webseite, klick: () => sende('kiAuftrag', { was: 'zusammenfassen' }) }, symbol('zettel')),
    vergleich ? el('button', { klasse: 'ib klein', 'aria-label': 'Beide Seiten vergleichen', title: 'Beide Seiten der geteilten Ansicht von ' + wahl.name + ' vergleichen lassen', klick: () => sende('kiAuftrag', { was: 'vergleichen' }) }, symbol('teilen')) : null,
    el('button', { klasse: 'ib klein', 'aria-label': 'Seite geben', title: webseite ? 'Seite an ' + wahl.name + ' geben und selbst fragen' : 'Öffne eine Webseite, dann kannst du ' + wahl.name + ' dazu fragen', aus: !webseite, klick: () => sende('kiAuftrag', { was: 'seite' }) }, symbol('einfuegen')),
    el('button', { klasse: 'ib klein', 'aria-label': 'Mehr', title: 'Neuer Chat, Breite, Einstellungen', klick: (e) => { const r = e.currentTarget.getBoundingClientRect(); sende('kiMenue', { x: Math.round(r.right - 230), y: Math.round(r.bottom + 6) }); } }, symbol('mehr')),
    el('button', { klasse: 'ib klein', 'aria-label': 'KI-Seite schließen', title: 'Schließen (Strg+Umschalt+K)', klick: () => sende('ki', { an: false }) }, symbol('x'))].filter(Boolean));
  teile.kiMeldung.hidden = !k.meldung;
  if (k.meldung) teile.kiMeldung.replaceChildren(el('span', { klasse: 'kifunke' }, symbol('ki')), el('span', { text: k.meldung }));
  if (k.fehler) {
    teile.kiKoerper.replaceChildren(graueFlamme(48), el('b', { text: wahl.name + ' ist gerade nicht erreichbar' }), el('span', { klasse: 'leise', text: k.fehler }),
      el('button', { klasse: 'knopf2', klick: () => sende('kiNeuLaden') }, symbol('neu'), 'Nochmal versuchen'));
  } else {
    teile.kiKoerper.replaceChildren(el('span', { klasse: 'ki-lader' }, kiLogo(wahl, 30), orbit()), el('span', { klasse: 'leise', text: wahl.name + ' wird geöffnet …' }));
  }
}

// Glimm-Konnektor in claude.ai: Hinweis-Streifen bzw. Anleitung zum Einrichten unter dem Kopf der KI-Seite.
// Die Höhen müssen zu KI_HINWEIS_H / KI_ANLEITUNG_H in main.js passen (die Webseite der KI liegt darunter).
function zeichneKiAnleitung(ks, wahl) {
  const a = teile.kiAnleitung;
  a.hidden = !ks.einrichtung && !ks.hinweis;
  a.className = 'ki-anleitung' + (ks.einrichtung ? ' voll' : '');
  if (a.hidden) { a.replaceChildren(); return; }
  if (ks.hinweis) {
    a.replaceChildren(
      el('span', { klasse: 'kifaden' }, el('i'), symbol('ki')),
      el('span', { klasse: 'kah-text', text: wahl.name + ' kann deine Seite und Funken selbst lesen.' }),
      el('button', { klasse: 'knopf2 voll klein', klick: () => sende('kiEinrichten', { was: 'start' }) }, 'Verbinden'),
      el('button', { klasse: 'ib klein', 'aria-label': 'Hinweis ausblenden', title: 'Ausblenden (geht später in Einstellungen › KI)', klick: () => sende('kiEinrichten', { was: 'hinweisWeg' }) }, symbol('x')));
    return;
  }
  const schritt = (n, text, knopf) => el('li', {}, el('b', { klasse: 'kan', text: String(n) }), el('span', { text: text }), knopf || null);
  a.replaceChildren(
    el('div', { klasse: 'kakopf' }, el('span', { klasse: 'kifaden' }, el('i'), symbol('ki')), el('b', { text: 'Glimm mit Claude verbinden' }),
      el('button', { klasse: 'ib klein', 'aria-label': 'Anleitung schließen', title: 'Schließen', klick: () => sende('kiEinrichten', { was: 'zu' }) }, symbol('x'))),
    el('ol', {},
      schritt(1, 'Bei claude.ai „Eigenen Konnektor hinzufügen“.'),
      schritt(2, 'Adresse einfügen.', el('button', { klasse: 'knopf2 klein', klick: () => sende('kiEinrichten', { was: 'adresse' }) }, symbol('kopie'), 'Adresse')),
      schritt(3, 'Anmeldung „API key“, Schlüssel einfügen.', el('button', { klasse: 'knopf2 klein', klick: () => sende('kiEinrichten', { was: 'schluessel' }) }, symbol('kopie'), 'Schlüssel'))),
    el('div', { klasse: 'kafuss' },
      el('span', { klasse: 'leise', text: ks.status === 'fehler' ? (ks.fehler || 'Glimm-Brücke nicht erreichbar') : (ks.meldung || '') }),
      el('button', { klasse: 'knopf2 voll klein', klick: () => sende('kiEinrichten', { was: 'testen' }) }, symbol('haken'), 'Fertig, testen')));
}

// Einstellungen › KI
function karteKi() {
  const k = z.ki;
  if (!k) return null;
  const e = k.einst;
  const standard = el('div', { klasse: 'filter kifilter' }, ...k.liste.filter((x) => e.zeigen.includes(x.id)).map((x) =>
    el('button', { klasse: 'fch' + (e.standard === x.id ? ' an' : ''), klick: () => sende('kiEinst', { schluessel: 'standard', wert: x.id }) }, kiLogo(x, 16), x.name)));
  const auswahl = el('div', { klasse: 'filter kifilter' }, ...k.liste.map((x) =>
    el('button', { klasse: 'fch' + (e.zeigen.includes(x.id) ? ' an' : ''), title: x.text, klick: () => sende('kiEinst', { schluessel: 'zeigen', wert: x.id }) }, kiLogo(x, 16), x.name)));
  const breite = el('div', { klasse: 'filter' }, ...[['schmal', 'Schmal'], ['mittel', 'Mittel'], ['breit', 'Breit']].map((b) =>
    el('button', { klasse: 'fch' + (e.breite === b[0] ? ' an' : ''), text: b[1], klick: () => sende('kiEinst', { schluessel: 'breite', wert: b[0] }) })));
  const name = (k.liste.find((x) => x.id === e.standard) || k.liste[0]).name;
  return karte('KI-Seite',
    zeile('KI-Seite', 'Deine KI sitzt rechts neben der Webseite. Du meldest dich dort mit deinem normalen Konto an, kein API-Schlüssel nötig.',
      el('button', { klasse: 'knopf2' + (k.an ? '' : ' voll'), klick: () => sende('ki') }, symbol('ki'), k.an ? 'Schließen' : 'Öffnen', el('span', { klasse: 'taste', text: 'Strg+Umschalt+K' }))),
    zeileKiKonnektor(k),
    zeile('Standard', 'Diese KI ist da, wenn du die KI-Seite öffnest. Umschalten geht oben in der KI-Seite mit einem Klick.', standard),
    zeile('Zur Auswahl', 'Welche KIs oben in der KI-Seite stehen.', auswahl),
    zeile('Breite', 'Wie viel Platz die KI-Seite neben der Webseite bekommt.', breite),
    zeile('Im Rechtsklick-Menü', 'Text markieren: „Frag ' + name + ' dazu“, Erklären, Übersetzen. Auf der Seite: Zusammenfassen oder dazu fragen.',
      el('button', { klasse: 'tg' + (e.menue ? ' an' : ''), 'aria-label': 'KI im Rechtsklick-Menü', 'aria-pressed': e.menue ? 'true' : 'false', klick: () => sende('kiEinst', { schluessel: 'menue' }) })),
    zeile('Was die KI sieht', 'Ohne Konnektor nur, was du ihr selbst gibst: per Knopf, Rechtsklick oder Tippen. Mit Konnektor liest Claude die offene Seite und deine Funken, wenn du danach fragst. Private Fenster sieht keine KI.', null));
}
function zeileKiKonnektor(k) {
  const ks = k.konnektor || {};
  const status = ks.bereit ? 'Verbunden: Claude sieht, was du in Glimm liest.' : (ks.ok && !ks.an ? 'Eingerichtet, aber gerade aus (Einstellungen › KI und Claude › Claude-Konnektor).' : (ks.status === 'fehler' ? (ks.fehler || 'Glimm-Brücke nicht erreichbar') : 'Noch nicht verbunden.'));
  return zeile('Claude sieht mit', 'Über den Glimm-Konnektor liest Claude in claude.ai selbst die Seite, die du offen hast, und deine Funken. Dann reicht ein Klick, statt Text einzufügen. Einmal einrichten, dauert eine halbe Minute.',
    el('div', { klasse: 'upd' },
      el('span', { klasse: 'kstatus' + (ks.bereit ? ' an' : (ks.status === 'fehler' ? ' fehl' : '')) }, el('i'), status),
      ks.bereit ? null : el('button', { klasse: 'knopf2 voll', klick: () => sende('kiEinrichten', { was: 'start' }) }, symbol('ki'), ks.ok ? 'Wieder verbinden' : 'Verbinden')));
}

// Glimm über claude.ai (Web, Handy, Projekte): läuft über die Glimm-Brücke, siehe fern.js
function zeilenFern(k, schalter) {
  const f = k.fern || {};
  const zeilen = [zeile('Auch über claude.ai', 'Dann geht es auch im Browser, am Handy und in Claude-Projekten. Glimm verbindet sich dafür selbst mit der Glimm-Brücke, an deinem PC wird nichts geöffnet. Claude kommt nur mit deinem Schlüssel rein, und nur solange Glimm offen ist.',
    schalter(!!f.an, 'konnektorFern', 'Auch über claude.ai'))];
  if (!f.an) return zeilen;
  const text = { verbunden: 'Verbunden mit der Glimm-Brücke', verbindet: 'Verbindet …', fehler: f.fehler || 'Keine Verbindung', aus: 'Aus' }[f.status] || '';
  zeilen.push(
    el('div', { klasse: 'ezeile' }, el('div', { klasse: 'etext' }, el('span', { klasse: 'kstatus' + (f.status === 'fehler' ? ' fehl' : (f.status === 'verbunden' ? ' an' : '')) }, el('i'), text))),
    zeile('In claude.ai eintragen', 'claude.ai › Einstellungen › Konnektoren › Eigenen Konnektor hinzufügen. Adresse einfügen, als Anmeldung „API key“ wählen und den Schlüssel einfügen. Der Schlüssel gehört nur dir, nicht weitergeben.',
      el('div', { klasse: 'upd' },
        el('button', { klasse: 'knopf2 voll', klick: () => sende('konnektorKopieren', { was: 'fernAdresse' }) }, symbol('kopie'), 'Adresse kopieren'),
        el('button', { klasse: 'knopf2', klick: () => sende('konnektorKopieren', { was: 'fernSchluessel' }) }, symbol('kopie'), 'Schlüssel kopieren'))));
  return zeilen;
}

// Karte „Claude“ in den Einstellungen: Glimm-Konnektor
function karteClaude(schalter) {
  const k = z.konnektor || {};
  const zeilen = [zeile('Claude darf Glimm bedienen', 'Claude kann dann Tabs sehen und öffnen, Seiten lesen, klicken und tippen. Immer nur mit geheimem Schlüssel. Private Fenster, Passwörter und Verlauf sieht Claude nie.', schalter(!!k.an, 'konnektor', 'Claude darf Glimm bedienen'))];
  if (k.an) {
    const status = k.fehler ? k.fehler : (k.laeuft ? 'Bereit unter ' + k.adresse + (k.zuletzt ? ' · zuletzt benutzt ' + vorWann(k.zuletzt) : ' · noch nicht benutzt') : 'Startet …');
    zeilen.push(
      el('div', { klasse: 'ezeile' }, el('div', { klasse: 'etext' }, el('span', { klasse: 'kstatus' + (k.fehler ? ' fehl' : (k.laeuft ? ' an' : '')) }, el('i'), status), k.meldung ? el('span', { klasse: 'upd-t', text: k.meldung }) : null)),
      zeile('Claude Desktop', k.portabel ? (MAC ? 'Dafür muss Glimm im Ordner „Programme“ liegen. Zieh es dorthin und starte es neu.' : 'Dafür muss Glimm installiert sein (Glimm-Setup.exe). Die portable Version taugt nicht.') : (k.desktopDa ? 'Glimm trägt sich selbst ein. Danach Claude Desktop einmal ganz beenden und neu starten.' : 'Claude Desktop nicht gefunden. Eintrag kopieren und in claude_desktop_config.json einfügen.'),
        el('div', { klasse: 'upd' },
          k.desktopDa && !k.portabel ? el('button', { klasse: 'knopf2 voll', klick: () => sende('konnektorEintragen') }, symbol('haken'), 'Eintragen') : null,
          el('button', { klasse: 'knopf2', klick: () => sende('konnektorKopieren', { was: 'desktop' }) }, symbol('kopie'), 'Eintrag kopieren'))),
      zeile('Claude Code', 'Befehl kopieren und einmal im Terminal ausführen. Er enthält deinen Schlüssel, also nicht weitergeben.',
        el('button', { klasse: 'knopf2', klick: () => sende('konnektorKopieren', { was: 'code' }) }, symbol('code'), 'Befehl kopieren')),
      ...zeilenFern(k, schalter),
      zeile('Was Claude darf', 'Abgeschaltete Werkzeuge sieht Claude gar nicht, weder auf diesem PC noch über claude.ai.',
        el('div', { klasse: 'filter kifilter' }, ...(k.werkzeuge || []).map((w) =>
          el('button', { klasse: 'fch' + (w.an ? ' an' : ''), 'aria-pressed': w.an ? 'true' : 'false', text: w.titel, klick: () => sende('konnektorWerkzeug', { name: w.name }) })))),
      zeile('Neue Schlüssel', 'Sperrt alle bisherigen Verbindungen sofort aus, auch die über claude.ai. Danach Glimm in Claude neu eintragen.',
        el('button', { klasse: 'knopf2', klick: () => sende('konnektorNeu') }, symbol('neu'), 'Neu erzeugen')));
  }
  return karte('Claude-Konnektor', ...zeilen);
}

function tagName(zeit) {
  const d = new Date(zeit);
  const heute = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(heute) - start(d)) / 86400000);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Gestern';
  return d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

function zeichneVerlauf() {
  const liste = z.verlauf || [];
  const such = teile.vSuche.value.trim().toLowerCase();
  const sig = liste.length + '|' + (liste[0] ? liste[0].zeit + liste[0].titel : '') + '|' + such + '|' + bestaetigung;
  teile.vLoeschen.className = 'knopf2' + (bestaetigung === 'verlauf' ? ' warn' : '');
  teile.vLoeschen.replaceChildren(symbol('muell'), loeschKnopfText('verlauf', 'Verlauf löschen'));
  if (sig === teile.vSig) return;
  teile.vSig = sig;
  const treffer = such ? liste.filter((v) => (v.titel || '').toLowerCase().includes(such) || v.url.toLowerCase().includes(such)) : liste;
  teile.vZahl.textContent = liste.length ? (treffer.length + (treffer.length === 1 ? ' Eintrag' : ' Einträge')) : '';
  teile.vListe.replaceChildren();
  if (!treffer.length) {
    teile.vListe.append(liste.length ? el('div', { klasse: 'leer', text: 'Nichts gefunden.' }) : leerZustand('Noch nichts besucht'));
    return;
  }
  let tag = '';
  let gruppe = null;
  treffer.slice(0, 400).forEach((v) => {
    const name = tagName(v.zeit);
    if (name !== tag) {
      tag = name;
      gruppe = el('div', { klasse: 'vgruppe' });
      const d = new Date(v.zeit);
      const von = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const bis = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const was = 'tag' + von;
      const tagWeg = el('button', { klasse: 'vknopf sichtbar' + (bestaetigung === was ? ' warn' : ''), title: 'Alle Einträge von diesem Tag löschen',
        text: bestaetigung === was ? 'Wirklich löschen?' : 'Tag löschen', klick: () => bestaetigeDann(was, () => sende('verlaufTag', { von: von, bis: bis })) });
      teile.vListe.append(el('div', { klasse: 'vtagkopf' }, el('div', { klasse: 'lbl vtag', text: name }), such ? null : tagWeg), gruppe);
    }
    const zeitText = new Date(v.zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const weg = el('span', { klasse: 'vweg', role: 'button', tabindex: '0', 'aria-label': 'Eintrag entfernen', title: 'Eintrag entfernen' }, symbol('x'));
    weg.addEventListener('click', (e) => { e.stopPropagation(); sende('verlaufWeg', { zeit: v.zeit, url: v.url }); });
    const reihe = el('button', { klasse: 'vzeile', title: v.url, klick: () => sende('gehe', { text: v.url }) },
      el('span', { klasse: 'leise vzeit', text: zeitText }),
      fav({ url: v.url, titel: v.titel, symbol: '' }),
      el('span', { klasse: 'el vtitel', text: v.titel || v.url }),
      el('span', { klasse: 'el leise vhost', text: host(v.url) }),
      weg);
    reihe.addEventListener('auxclick', (e) => { if (e.button === 1) sende('link', { url: v.url }); });
    reihe.addEventListener('contextmenu', (e) => {
      const istLz = (z.einst.lesezeichen || []).some((l) => l.url === v.url);
      zeigeMenue(e, [
        ['Öffnen', 'pfeil', () => sende('gehe', { text: v.url })],
        ['In neuem Tab öffnen', 'tabneu', () => sende('link', { url: v.url })],
        ['In neuem Fenster öffnen', 'fenster2', () => sende('neuesFenster', { url: v.url })],
        ['Adresse kopieren', 'kopie', () => sende('kopiere', { text: v.url })],
        '-',
        [istLz ? 'Lesezeichen entfernen' : 'Lesezeichen setzen', 'stern', () => sende('lesezeichen', { url: v.url, name: v.titel })],
        '-',
        ['Eintrag entfernen', 'x', () => sende('verlaufWeg', { zeit: v.zeit, url: v.url })],
        ['Alles von ' + host(v.url) + ' löschen', 'muell', () => sende('verlaufSeite', { host: hostRoh(v.url) }), true],
      ]);
    });
    gruppe.append(reihe);
  });
}

function zeichneLesezeichen() {
  const liste = z.einst.lesezeichen || [];
  const ordner = z.einst.ordner || [];
  const such = teile.lSuche.value.trim().toLowerCase();
  const favUrls = new Set(favoriten().map((f) => f.url));
  if (teile.lWahl && teile.lWahl !== '-' && !ordner.some((o) => o.id === teile.lWahl)) teile.lWahl = '';
  const sig = JSON.stringify([liste.map((l) => [l.url, l.name, l.ordner]), ordner]) + '|' + such + '|' + teile.lWahl + '|' + Array.from(favUrls).join(',') + '|' + bestaetigung;
  if (sig === teile.lSig) return;
  teile.lSig = sig;
  const ordnerName = (id) => { const o = ordner.find((x) => x.id === id); return o ? o.name : ''; };
  const treffer = such ? liste.filter((l) => ((l.name || '') + ' ' + l.url + ' ' + ordnerName(l.ordner)).toLowerCase().includes(such)) : liste;
  teile.lZahl.textContent = liste.length ? (such ? treffer.length + ' von ' + liste.length : liste.length) + ' Lesezeichen' + (ordner.length ? ' · ' + ordner.length + (ordner.length === 1 ? ' Ordner' : ' Ordner') : '') : '';

  // Ordner-Chips: Filter und Ablage beim Ziehen
  const chip = (wahl, text, zahl, sym) => {
    const c = el('button', { klasse: 'fch' + (teile.lWahl === wahl ? ' an' : ''), klick: () => { teile.lWahl = wahl; teile.lSig = ''; zeichneLesezeichen(); } },
      sym ? symbol(sym) : null, text, el('span', { text: String(zahl) }));
    if (wahl) lzAblage(c, wahl === '-' ? '' : wahl);
    if (wahl && wahl !== '-') c.addEventListener('contextmenu', (e) => ordnerMenue(e, ordner.find((o) => o.id === wahl)));
    return c;
  };
  teile.lOrdner.replaceChildren();
  teile.lOrdner.hidden = !ordner.length;
  if (ordner.length) {
    teile.lOrdner.append(chip('', 'Alle', liste.length), chip('-', 'Ohne Ordner', liste.filter((l) => !l.ordner).length));
    ordner.forEach((o) => teile.lOrdner.append(chip(o.id, o.name, liste.filter((l) => l.ordner === o.id).length, 'ordner')));
  }

  teile.lListe.replaceChildren();
  if (!liste.length && !ordner.length) { teile.lListe.append(leerZustand('Noch keine Lesezeichen')); return; }
  if (such && !treffer.length) { teile.lListe.append(el('div', { klasse: 'leer', text: 'Nichts gefunden.' })); return; }

  const reihe = (l) => {
    const istFav = favUrls.has(l.url);
    const favK = el('span', { klasse: 'vknopf' + (istFav ? ' aus' : ''), role: 'button', tabindex: '0', title: istFav ? 'Ist schon ein Favorit' : 'Zu den Favoriten auf der Startseite', text: istFav ? 'Favorit' : '+ Favorit' });
    favK.addEventListener('click', (e) => { e.stopPropagation(); if (!istFav) sende('favHinzu', { name: l.name, url: l.url }); });
    const stift = el('span', { klasse: 'vweg vstift', role: 'button', tabindex: '0', 'aria-label': 'Bearbeiten', title: 'Bearbeiten' }, symbol('stift'));
    stift.addEventListener('click', (e) => { e.stopPropagation(); lzBearbeiten(e, l); });
    const weg = el('span', { klasse: 'vweg', role: 'button', tabindex: '0', 'aria-label': 'Lesezeichen entfernen', title: 'Entfernen' }, symbol('x'));
    weg.addEventListener('click', (e) => { e.stopPropagation(); sende('lesezeichen', { url: l.url }); });
    const unter = such && l.ordner ? ordnerName(l.ordner) + ' · ' + host(l.url) : host(l.url);
    const r = el('button', { klasse: 'vzeile', title: l.url, draggable: 'true', klick: () => sende('gehe', { text: l.url }) },
      fav({ url: l.url, titel: l.name, symbol: '' }),
      el('span', { klasse: 'el vtitel', text: l.name || l.url }),
      el('span', { klasse: 'el leise vhost', text: unter }),
      favK, stift, weg);
    r.addEventListener('auxclick', (e) => { if (e.button === 1) sende('link', { url: l.url }); });
    r.addEventListener('contextmenu', (e) => lzMenue(e, l));
    // Ziehen: sortieren und in Ordner legen
    r.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/glimm-lz', l.url); e.dataTransfer.effectAllowed = 'move'; requestAnimationFrame(() => r.classList.add('zieht')); teile.lListe.classList.add('ordnen'); });
    r.addEventListener('dragend', () => { r.classList.remove('zieht'); teile.lListe.classList.remove('ordnen'); document.querySelectorAll('.ziel-o, .ziel-u, .ziel').forEach((x) => x.classList.remove('ziel-o', 'ziel-u', 'ziel')); });
    const unten = (e) => { const b = r.getBoundingClientRect(); return e.clientY > b.top + b.height / 2; };
    r.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes('text/glimm-lz')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const u = unten(e);
      r.classList.toggle('ziel-o', !u);
      r.classList.toggle('ziel-u', u);
    });
    r.addEventListener('dragleave', () => r.classList.remove('ziel-o', 'ziel-u'));
    r.addEventListener('drop', (e) => {
      e.preventDefault();
      r.classList.remove('ziel-o', 'ziel-u');
      const url = e.dataTransfer.getData('text/glimm-lz');
      if (!url || url === l.url) return;
      let vor = l.url;
      if (unten(e)) {
        // hinter l: vor das nächste Lesezeichen in der Gesamtliste (das gezogene übersprungen)
        const rest = liste.filter((x) => x.url !== url);
        const i = rest.findIndex((x) => x.url === l.url);
        vor = rest[i + 1] ? rest[i + 1].url : '';
      }
      sende('lzVerschieben', { url: url, vor: vor, ordner: l.ordner || '' });
    });
    return r;
  };

  if (such) {
    const g = el('div', { klasse: 'vgruppe' });
    treffer.forEach((l) => g.append(reihe(l)));
    teile.lListe.append(g);
    return;
  }
  // Abschnitte: ohne Ordner, dann jeder Ordner
  const abschnitte = [];
  if (teile.lWahl === '' || teile.lWahl === '-') abschnitte.push({ id: '', name: ordner.length ? 'Ohne Ordner' : '' });
  ordner.forEach((o) => { if (teile.lWahl === '' || teile.lWahl === o.id) abschnitte.push(o); });
  abschnitte.forEach((a) => {
    const drin = liste.filter((l) => (l.ordner || '') === a.id);
    if (!a.id && !drin.length && ordner.length && teile.lWahl === '') return;
    if (a.name) {
      const kopf = el('div', { klasse: 'vtagkopf' }, el('div', { klasse: 'lbl vtag' }, a.id ? symbol('ordner') : null, a.name, el('span', { klasse: 'leise', text: drin.length ? ' · ' + drin.length : '' })));
      if (a.id) {
        const mehr = el('button', { klasse: 'vknopf sichtbar', title: 'Ordner bearbeiten', text: 'Ordner …', klick: (e) => ordnerMenue(e, a) });
        kopf.append(mehr);
        kopf.addEventListener('contextmenu', (e) => ordnerMenue(e, a));
      }
      lzAblage(kopf, a.id);
      teile.lListe.append(kopf);
    }
    const g = el('div', { klasse: 'vgruppe' });
    drin.forEach((l) => g.append(reihe(l)));
    if (!drin.length) {
      const leer = el('div', { klasse: 'vleer leise', text: a.id ? 'Leer. Zieh Lesezeichen hierher.' : 'Keine Lesezeichen ohne Ordner.' });
      lzAblage(leer, a.id);
      g.append(leer);
    }
    teile.lListe.append(g);
  });
}

// Ablage für gezogene Lesezeichen (Ordner-Chip, Ordner-Kopf, leerer Ordner)
function lzAblage(knoten, ordnerId) {
  knoten.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/glimm-lz')) { e.preventDefault(); knoten.classList.add('ziel'); } });
  knoten.addEventListener('dragleave', () => knoten.classList.remove('ziel'));
  knoten.addEventListener('drop', (e) => {
    e.preventDefault();
    knoten.classList.remove('ziel');
    const url = e.dataTransfer.getData('text/glimm-lz');
    if (url) sende('lzAendern', { url: url, ordner: ordnerId });
  });
}

function lzBearbeiten(e, l) {
  bearbeite(e, l.name, l.url, (name, url) => sende('lzAendern', { url: l.url, name: name, neueUrl: url }));
}

function lzMenue(e, l) {
  const ordner = z.einst.ordner || [];
  const istFav = favoriten().some((f) => f.url === l.url);
  zeigeMenue(e, [
    ['Öffnen', 'pfeil', () => sende('gehe', { text: l.url })],
    ['In neuem Tab öffnen', 'tabneu', () => sende('link', { url: l.url })],
    ['In neuem Fenster öffnen', 'fenster2', () => sende('neuesFenster', { url: l.url })],
    ['Adresse kopieren', 'kopie', () => sende('kopiere', { text: l.url })],
    '-',
    ['Bearbeiten …', 'stift', () => lzBearbeiten(e, l)],
    istFav ? null : ['Zu den Favoriten', 'stern', () => sende('favHinzu', { name: l.name, url: l.url })],
    '-',
    l.ordner ? ['Aus dem Ordner nehmen', 'ordner', () => sende('lzAendern', { url: l.url, ordner: '' })] : null,
    ...ordner.filter((o) => o.id !== l.ordner).map((o) => ['Nach „' + o.name + '“', 'ordner', () => sende('lzAendern', { url: l.url, ordner: o.id })]),
    ['In neuen Ordner …', 'plus', () => frageName(e, 'Neuer Ordner', '', 'Anlegen', (n) => sende('ordnerNeu', { name: n, url: l.url }))],
    '-',
    ['Entfernen', 'muell', () => sende('lesezeichen', { url: l.url }), true],
  ]);
}

function ordnerMenue(e, o) {
  if (!o) return;
  const ordner = z.einst.ordner || [];
  const i = ordner.findIndex((x) => x.id === o.id);
  zeigeMenue(e, [
    ['Alle in neuen Tabs öffnen', 'tabneu', () => (z.einst.lesezeichen || []).filter((l) => l.ordner === o.id).slice(0, 20).forEach((l) => sende('link', { url: l.url }))],
    '-',
    ['Umbenennen …', 'stift', () => frageName(e, 'Ordner umbenennen', o.name, 'Speichern', (n) => sende('ordnerAendern', { id: o.id, name: n }))],
    i > 0 ? ['Nach vorne', 'zurueck', () => sende('ordnerVerschieben', { id: o.id, richtung: -1 })] : null,
    i < ordner.length - 1 ? ['Nach hinten', 'vor', () => sende('ordnerVerschieben', { id: o.id, richtung: 1 })] : null,
    '-',
    ['Ordner löschen', 'muell', () => sende('ordnerWeg', { id: o.id }), true],
  ]);
}

// Kleines Feld für einen Namen (Ordner anlegen, umbenennen), wie „Bearbeiten“
function frageName(e, titel, wert, knopfText, fertig) {
  const n = el('input', { type: 'text', value: wert, spellcheck: 'false', 'aria-label': 'Name', placeholder: 'Name', maxlength: '60' });
  const form = el('form', { klasse: 'kmenue kbearb' },
    el('div', { klasse: 'lbl', text: titel }),
    el('label', {}, el('span', { text: 'Name' }), n),
    el('div', { klasse: 'kknoepfe' },
      el('button', { type: 'button', klasse: 'knopf2', text: 'Abbrechen', klick: () => schliesseMenue() }),
      el('button', { type: 'submit', klasse: 'knopf2 voll', text: knopfText })));
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!n.value.trim()) { n.focus(); return; }
    schliesseMenue();
    fertig(n.value.trim());
  });
  oeffneSchwebend(e, form);
  n.focus();
  n.select();
}

// Stern in der Adresszeile: setzt das Lesezeichen und zeigt gleich Name und Ordner zum Anpassen
function sternFeld(e) {
  const tab = aktiverTab();
  if (!tab || tab.intern || !/^https?:/i.test(tab.url || '')) return;
  const url = tab.url;
  const vorhanden = (z.einst.lesezeichen || []).find((l) => l.url === url);
  if (!vorhanden) sende('lesezeichen', { url: url, name: tab.titel });
  let wahl = vorhanden ? vorhanden.ordner || '' : '';
  const n = el('input', { type: 'text', value: vorhanden ? vorhanden.name : (tab.titel || host(url)), spellcheck: 'false', 'aria-label': 'Name', maxlength: '120' });
  const neu = el('input', { type: 'text', spellcheck: 'false', placeholder: 'Name des neuen Ordners', 'aria-label': 'Neuer Ordner', maxlength: '60', hidden: true });
  const chips = el('div', { klasse: 'filter' });
  const malen = () => {
    chips.replaceChildren(
      ...[{ id: '', name: 'Ohne Ordner' }].concat(z.einst.ordner || []).map((o) => el('button', { type: 'button', klasse: 'fch' + (!neu.hidden ? '' : (wahl === o.id ? ' an' : '')), klick: () => { wahl = o.id; neu.hidden = true; malen(); } }, o.id ? symbol('ordner') : null, o.name)),
      el('button', { type: 'button', klasse: 'fch' + (neu.hidden ? '' : ' an'), klick: () => { neu.hidden = false; malen(); neu.focus(); } }, symbol('plus'), 'Neu'));
  };
  malen();
  const form = el('form', { klasse: 'kmenue kbearb sternfeld' },
    el('div', { klasse: 'lbl', text: vorhanden ? 'Lesezeichen bearbeiten' : 'Lesezeichen gespeichert' }),
    el('label', {}, el('span', { text: 'Name' }), n),
    el('div', { klasse: 'sf-ordner' }, el('span', { text: 'Ordner' }), chips, neu),
    el('div', { klasse: 'kknoepfe' },
      el('button', { type: 'button', klasse: 'knopf2', klick: () => { schliesseMenue(); sende('lesezeichen', { url: url }); } }, symbol('muell'), 'Entfernen'),
      el('button', { type: 'submit', klasse: 'knopf2 voll', text: 'Fertig' })));
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    schliesseMenue();
    if (!neu.hidden && neu.value.trim()) {
      sende('lzAendern', { url: url, name: n.value.trim() });
      sende('ordnerNeu', { name: neu.value.trim(), url: url });
    } else sende('lzAendern', { url: url, name: n.value.trim(), ordner: wahl });
  });
  const r = teile.stern.getBoundingClientRect();
  oeffneSchwebend({ clientX: r.right - 340, clientY: r.bottom + 10, preventDefault() {}, stopPropagation() { if (e) e.stopPropagation(); } }, form);
  n.focus();
  n.select();
}

// Umschalter oben auf Lesezeichen- und Verlaufsseite
function umschalter(hier) {
  return el('div', { klasse: 'filter' },
    ...[['lesezeichen', 'Lesezeichen', 'stern'], ['verlauf', 'Verlauf', 'uhr']].map((x) =>
      el('button', { klasse: 'fch' + (x[0] === hier ? ' an' : ''), klick: () => { if (x[0] !== hier) sende('seite', { name: x[0] }); } }, symbol(x[2]), x[1])));
}

// Zwei Klicks zum Löschen, wie bei den großen Löschknöpfen
function bestaetigeDann(was, tu) {
  if (bestaetigung === was) {
    bestaetigung = null;
    clearTimeout(bestaetigungTimer);
    tu();
  } else {
    bestaetigung = was;
    clearTimeout(bestaetigungTimer);
    bestaetigungTimer = setTimeout(() => { bestaetigung = null; teile.vSig = ''; zeichneSeiten(); }, 4000);
  }
  teile.vSig = '';
  zeichneSeiten();
}

function hostRoh(url) { try { return new URL(url).hostname; } catch (e) { return ''; } }

function groesse(bytes) {
  if (!bytes || bytes < 0) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(0) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1).replace('.', ',') + ' MB';
  return (bytes / 1073741824).toFixed(2).replace('.', ',') + ' GB';
}

function zeichneDownloads() {
  const liste = z.downloads;
  const rows = el('div', { klasse: 'ekarte dliste' });
  if (!liste.length) {
    rows.append(leerZustand('Noch nichts heruntergeladen'));
  }
  liste.forEach((d) => {
    const laeuft = d.zustand === 'laeuft' || d.zustand === 'pause' || d.zustand === 'haengt';
    const prozent = d.gesamt > 0 ? Math.min(100, Math.round(d.empfangen / d.gesamt * 100)) : 0;
    let status = '';
    if (d.zustand === 'fertig') status = 'Fertig · ' + groesse(d.gesamt || d.empfangen);
    else if (d.zustand === 'abgebrochen') status = 'Abgebrochen';
    else if (d.zustand === 'fehler') status = 'Fehlgeschlagen';
    else if (d.zustand === 'pause') status = 'Pausiert · ' + groesse(d.empfangen) + (d.gesamt ? ' von ' + groesse(d.gesamt) : '');
    else if (d.zustand === 'haengt') status = 'Unterbrochen';
    else status = (d.gesamt ? prozent + ' % · ' + groesse(d.empfangen) + ' von ' + groesse(d.gesamt) : groesse(d.empfangen) + ' geladen');
    const knoepfe = el('div', { klasse: 'dknoepfe' });
    if (d.zustand === 'fertig') {
      knoepfe.append(el('button', { klasse: 'knopf2', text: 'Öffnen', klick: () => sende('dl', { was: 'oeffnen', id: d.id }) }),
        el('button', { klasse: 'knopf2', klick: () => sende('dl', { was: 'zeigen', id: d.id }) }, symbol('ordner'), 'Im Ordner zeigen'));
    } else if (laeuft) {
      knoepfe.append(el('button', { klasse: 'knopf2', klick: () => sende('dl', { was: 'pause', id: d.id }) }, symbol(d.zustand === 'pause' ? 'play' : 'pause'), d.zustand === 'pause' ? 'Fortsetzen' : 'Pause'),
        el('button', { klasse: 'knopf2', text: 'Abbrechen', klick: () => sende('dl', { was: 'abbrechen', id: d.id }) }));
    }
    rows.append(el('div', { klasse: 'dzeile' + (d.zustand === 'abgebrochen' || d.zustand === 'fehler' ? ' matt' : '') },
      el('span', { klasse: 'dsymbol' }, symbol('datei')),
      el('div', { klasse: 'dtext' },
        el('b', { klasse: 'el', text: d.name, title: d.url }),
        laeuft ? el('div', { klasse: 'balken' }, el('span', { stil: { '--anteil': (d.gesamt ? prozent : 35) / 100 } })) : null,
        el('span', { klasse: 'leise', text: status })),
      knoepfe));
  });
  teile.dInhalt.replaceChildren(
    el('div', { klasse: 'seitenkopf' },
      el('div', {}, el('h1', { text: 'Downloads' }), el('div', { klasse: 'leise unter', text: 'Gespeichert in ' + z.downloadOrdner })),
      el('div', { klasse: 'dknoepfe' },
        el('button', { klasse: 'knopf2', klick: () => sende('dl', { was: 'ordnerAuf' }) }, symbol('ordner'), 'Ordner öffnen'),
        liste.some((d) => d.zustand !== 'laeuft' && d.zustand !== 'pause' && d.zustand !== 'haengt') ? el('button', { klasse: 'knopf2', text: 'Liste leeren', klick: () => sende('dlLeeren') }) : null)),
    rows);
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

// Klick auf die verschwommene Seite oder Fensterwechsel schließt die Vorschläge
document.getElementById('schleier').addEventListener('mousedown', () => { teile.adresse.blur(); schliesseVorschlaege(); });
window.addEventListener('blur', () => { if (vs.offen) schliesseVorschlaege(); });

window.glimm.bei('suche-fokus', () => {
  findFokus = true;
  if (!document.getElementById('findleiste').hidden) zeichneFind();
});

window.glimm.bei('vorschlaege', (d) => {
  if (!d || !vs.offen || d.text !== vs.text) return;
  vs.verlauf = Array.isArray(d.liste) ? d.liste : [];
  baueVorschlaege();
});

sende('bereit');


/* ---------- Anpassen: der Baukasten ---------- */

let appForm = { name: '', url: '' };

function zeichneAnpassen() {
  const l = layout();
  const apps = leistenApps();
  const sig = JSON.stringify([l, apps.map((x) => [x.name, x.url]), (z.einst.favoriten || []).map((f) => f.url)]);
  if (sig === teile.aSig) return;
  teile.aSig = sig;

  const wahl = (schluessel, optionen) => el('div', { klasse: 'filter' }, ...optionen.map((o) =>
    el('button', { klasse: 'fch' + (l[schluessel] === o[0] ? ' an' : ''), text: o[1], klick: () => sende('layout', { schluessel: schluessel, wert: o[0] }) })));
  const schalter = (schluessel, name) => el('button', { klasse: 'tg' + (l[schluessel] !== false ? ' an' : ''), 'aria-label': name, 'aria-pressed': l[schluessel] !== false ? 'true' : 'false', klick: () => sende('layout', { schluessel: schluessel, wert: l[schluessel] === false }) });

  // Kleine Skizze des aktuellen Aufbaus
  const seitlich = l.tabs === 'seitlich';
  const skizze = el('div', { klasse: 'skizze' + (seitlich ? ' s-seitlich' : '') + (l.seite === 'rechts' ? ' s-rechts' : '') + (l.breite === 'breit' && !seitlich ? ' s-breit' : '') },
    seitlich ? null : el('div', { klasse: 'sk-tabs' }, el('i'), el('i'), el('i')),
    el('div', { klasse: 'sk-zeile' }),
    el('div', { klasse: 'sk-rumpf' },
      el('div', { klasse: 'sk-leiste' }, ...(seitlich ? [el('b'), el('i'), el('i'), el('i'), el('i')] : [el('b'), el('b'), el('b')])),
      el('div', { klasse: 'sk-inhalt' })));

  // Apps-Liste: sortieren per Ziehen, entfernen, hinzufügen
  const liste = el('div', { klasse: 'aliste' });
  apps.forEach((x) => {
    const bild = el('span', { klasse: 'abild', text: x.b, stil: { '--fc': x.farbe } });
    ladeAppSymbol(x, bild, 20);
    const reihe = el('div', { klasse: 'areihe', draggable: 'true' },
      el('span', { klasse: 'agriff' }, symbol('griff')), bild,
      el('div', { klasse: 'atext' }, el('b', { text: x.name }), el('span', { klasse: 'leise', text: host(x.url) })),
      el('button', { klasse: 'ib klein', 'aria-label': x.name + ' entfernen', title: 'Aus der Leiste entfernen', klick: () => sende('appWeg', { index: x.index }) }, symbol('x')));
    reihe.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/glimm-app', String(x.index)); reihe.classList.add('zieht'); });
    reihe.addEventListener('dragend', () => reihe.classList.remove('zieht'));
    reihe.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/glimm-app')) { e.preventDefault(); reihe.classList.add('ziel'); } });
    reihe.addEventListener('dragleave', () => reihe.classList.remove('ziel'));
    reihe.addEventListener('drop', (e) => {
      e.preventDefault(); reihe.classList.remove('ziel');
      const von = Number(e.dataTransfer.getData('text/glimm-app'));
      if (Number.isInteger(von) && von !== x.index) sende('appVerschieben', { von: von, nach: von < x.index ? x.index + 1 : x.index });
    });
    liste.append(reihe);
  });
  if (!apps.length) liste.append(el('div', { klasse: 'leise', text: 'Noch keine Apps in der Leiste.' }));

  const name = el('input', { type: 'text', placeholder: 'Name, z. B. Outlook', spellcheck: 'false', value: appForm.name });
  const adresse = el('input', { type: 'text', placeholder: 'Adresse, z. B. outlook.office.com', spellcheck: 'false', value: appForm.url });
  name.addEventListener('input', () => { appForm.name = name.value; });
  adresse.addEventListener('input', () => { appForm.url = adresse.value; });
  const form = el('form', { klasse: 'aform' }, name, adresse, el('button', { type: 'submit', klasse: 'knopf2 voll', text: 'Hinzufügen' }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!adresse.value.trim()) { adresse.focus(); return; }
    sende('appHinzu', { name: name.value, url: adresse.value });
    appForm = { name: '', url: '' };
  });
  const drin = new Set(apps.map((x) => x.url));
  const vorschlaege = (z.einst.favoriten || []).filter((f) => !drin.has(f.url));
  const schnell = vorschlaege.length ? el('div', { klasse: 'filter' }, el('span', { klasse: 'leise', text: 'Aus deinen Favoriten:' }),
    ...vorschlaege.map((f) => el('button', { klasse: 'fch', klick: () => sende('appHinzu', { name: f.name, url: f.url }) }, symbol('plus'), f.name))) : null;

  teile.aInhalt.replaceChildren(
    el('div', { klasse: 'seitenkopf' }, el('div', {}, el('h1', { text: 'Anpassen' }), el('div', { klasse: 'leise unter', text: 'Bau dir Glimm so zusammen, wie du arbeitest. Alles wirkt sofort.' })),
      el('div', { klasse: 'filter' }, el('button', { klasse: 'knopf2', klick: () => sende('seite', { name: 'willkommen' }) }, 'Einrichtung neu starten'), el('button', { klasse: 'knopf2', klick: () => sende('layoutZurueck') }, 'Aufbau zurücksetzen'))),
    el('div', { klasse: 'abau' },
      karte('Aufbau',
        zeile('Tabs', 'Oben wie in Chrome oder seitlich als Liste wie in Shift und Arc.', wahl('tabs', [['oben', 'Oben'], ['seitlich', 'Seitlich']])),
        zeile('Leiste', 'Auf welcher Seite die Leiste mit deinen Apps sitzt.', wahl('seite', [['links', 'Links'], ['rechts', 'Rechts']])),
        seitlich ? null : zeile('Leistenbreite', 'Nur Symbole oder mit Namen daneben.', wahl('breite', [['kompakt', 'Nur Symbole'], ['breit', 'Mit Namen']]))),
      el('div', { klasse: 'skrahmen' }, skizze, el('span', { klasse: 'leise', text: 'So sieht dein Glimm gerade aus' }))),
    karte('Apps in der Leiste',
      el('div', { klasse: 'leise', text: 'Ein Klick auf eine App springt zu ihrem offenen Tab oder öffnet sie. Ziehen zum Sortieren, das geht auch direkt in der Leiste.' }),
      liste, form, schnell),
    karte('Knöpfe',
      zeile('Vorwärts', 'Pfeil nach rechts in der Adresszeile (Alt+→ geht immer).', schalter('vor', 'Vorwärts')),
      zeile('Neu laden', 'Kreispfeil in der Adresszeile (F5 geht immer).', schalter('neuLaden', 'Neu laden')),
      zeile('Lesezeichen-Stern', 'Stern in der Adresszeile (Strg+D geht immer).', schalter('stern', 'Lesezeichen-Stern')),
      zeile('Blocker-Anzeige', 'Zeigt, wie viel Werbung auf der Seite blockiert wurde.', schalter('blocker', 'Blocker-Anzeige')),
      zeile('„Alle Tabs“', 'Knopf für die Tab-Übersicht (Strg+Umschalt+A geht immer).', schalter('alleTabs', 'Alle Tabs')),
      zeile('Geteilte Ansicht', 'Knopf für zwei Seiten nebeneinander (Strg+Umschalt+S und Tab auf Tab ziehen gehen immer).', schalter('teilen', 'Geteilte Ansicht')),
      zeile('Leseansicht', 'Buch im Adressfeld, erscheint nur bei Artikeln (' + (MAC ? '⇧⌘R' : 'F9') + ' geht immer).', schalter('lesen', 'Leseansicht')),
      zeile('Bild-in-Bild', 'Knopf im Adressfeld, erscheint nur bei Videos (' + (MAC ? '⌥⌘P' : 'Strg+Umschalt+P') + ' geht immer).', schalter('pip', 'Bild-in-Bild')),
      zeile('Lesezeichen, Verlauf, Downloads', 'Die Knöpfe unten in der Leiste. Anpassen und Einstellungen bleiben immer.', schalter('seitenKnoepfe', 'Seitenknöpfe'))),
    karte('Hintergrund',
      zeile('Bewegter Hintergrund', 'Sanft wandernde Farbflächen in deiner Akzentfarbe auf der Startseite und den Glimm-Seiten. Webseiten bleiben unberührt.', schalter('hintergrund', 'Bewegter Hintergrund'))));
}

/* ---------- Erweiterungen ---------- */

// Knöpfe der Erweiterungen rechts neben der Adresszeile (wie in Chrome).
// Klick öffnet das Popup der Erweiterung, Rechtsklick das Glimm-Menü dazu.
const erwKnoten = new Map();   // ID -> { knopf, bild, zahl, sig }
function zeichneErwKnoepfe() {
  const liste = (z.erw && z.erw.knoepfe) || [];
  const da = new Set(liste.map((k) => k.id));
  erwKnoten.forEach((k, id) => { if (!da.has(id)) { k.knopf.remove(); erwKnoten.delete(id); } });
  liste.forEach((k, i) => {
    let n = erwKnoten.get(k.id);
    if (!n) {
      const bild = el('img', { alt: '', draggable: 'false' });
      const buchstabe = el('span', { klasse: 'erwb' });
      const zahl = el('span', { klasse: 'erwzahl', hidden: true });
      const knopf = el('button', { type: 'button', klasse: 'ib erwk' }, bild, buchstabe, zahl);
      bild.addEventListener('error', () => { bild.hidden = true; buchstabe.hidden = false; });
      bild.addEventListener('load', () => { bild.hidden = false; buchstabe.hidden = true; });
      const rahmen = () => { const r = knopf.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
      knopf.addEventListener('click', () => sende('erwKlick', { id: k.id, rahmen: rahmen() }));
      knopf.addEventListener('contextmenu', (e) => { e.preventDefault(); const r = rahmen(); sende('erwMenue', { id: k.id, x: r.x, y: r.y + r.h + 6 }); });
      n = { knopf: knopf, bild: bild, buchstabe: buchstabe, zahl: zahl, sig: '' };
      erwKnoten.set(k.id, n);
    }
    if (teile.erw.children[i] !== n.knopf) teile.erw.insertBefore(n.knopf, teile.erw.children[i] || null);
    const sig = JSON.stringify(k);
    if (sig === n.sig) return;
    n.sig = sig;
    n.knopf.title = k.titel || k.name;
    n.knopf.setAttribute('aria-label', k.titel || k.name);
    n.buchstabe.textContent = (k.name || '?').trim().charAt(0).toUpperCase();
    if (n.bild.getAttribute('src') !== k.symbol) n.bild.src = k.symbol;
    n.zahl.hidden = !k.text;
    n.zahl.textContent = k.text;
  });
  teile.erw.hidden = !liste.length;
}

// Beliebte Erweiterungen, die in Glimm laufen (zum schnellen Installieren)
const ERW_TIPPS = [
  { id: 'eimadpbcbfnmbkopoojfekhnkhdbieeh', name: 'Dark Reader' },
  { id: 'nngceckbapebfimnlniiiahkandclblb', name: 'Bitwarden' },
];
let erwEingabe = '';
function zeichneErweiterungen() {
  const e = z.erw || {};
  const liste = e.liste || [];
  const sig = JSON.stringify([liste, e.meldung, e.laeuft, z.privat]);
  if (sig === teile.xSig) return;
  teile.xSig = sig;

  const feld = el('input', { type: 'text', placeholder: 'Link aus dem Chrome Web Store oder ID der Erweiterung', spellcheck: 'false', value: erwEingabe, 'aria-label': 'Link oder ID' });
  feld.addEventListener('input', () => { erwEingabe = feld.value; });
  const form = el('form', { klasse: 'aform erwform' }, feld, el('button', { type: 'submit', klasse: 'knopf2 voll', disabled: e.laeuft ? true : null }, symbol('plus'), 'Hinzufügen'));
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!feld.value.trim()) { feld.focus(); return; }
    sende('erwInstallieren', { text: feld.value });
    erwEingabe = '';
  });
  const drin = new Set(liste.map((x) => x.id));
  const tipps = ERW_TIPPS.filter((t) => !drin.has(t.id));

  const reihen = el('div', { klasse: 'aliste' });
  liste.forEach((x) => {
    const bild = el('span', { klasse: 'abild' }, x.bild ? el('img', { src: x.bild, alt: '', width: '22', height: '22' }) : symbol('puzzle'));
    reihen.append(el('div', { klasse: 'areihe erwreihe' + (x.an ? '' : ' aus') },
      bild,
      el('div', { klasse: 'atext' }, el('b', { text: x.name }),
        el('span', { klasse: 'leise', text: 'Version ' + x.version + (x.quelle === 'ordner' ? ' · aus Ordner' : '') + (x.text ? ' · ' + x.text : ''), title: x.text || null }),
        x.hinweis ? el('span', { klasse: 'erwhinweis', text: x.hinweis }) : null),
      x.optionen && x.an ? el('button', { klasse: 'ib klein', 'aria-label': 'Optionen von ' + x.name, title: 'Optionen', klick: () => sende('erwOptionen', { id: x.id }) }, symbol('zahnrad')) : null,
      el('button', { klasse: 'ib klein', 'aria-label': x.name + ' entfernen', title: 'Entfernen', klick: () => sende('erwEntfernen', { id: x.id }) }, symbol('muell')),
      el('button', { klasse: 'tg' + (x.an ? ' an' : ''), 'aria-label': x.name + ' eingeschaltet', 'aria-pressed': x.an ? 'true' : 'false', title: x.an ? 'Ausschalten' : 'Einschalten', klick: () => sende('erwSchalten', { id: x.id, an: !x.an }) })));
  });
  if (!liste.length) reihen.append(leerZustand('Noch keine Erweiterungen. Such dir eine im Chrome Web Store aus.'));

  teile.xInhalt.replaceChildren(
    el('div', { klasse: 'seitenkopf' },
      el('div', {}, el('h1', { text: 'Erweiterungen' }), el('div', { klasse: 'leise unter', text: z.privat ? 'In privaten Fenstern sind sie aus, verwalten geht trotzdem.' : 'Aus dem Chrome Web Store. In privaten Fenstern sind sie aus.' })),
      el('div', { klasse: 'filter' },
        el('button', { klasse: 'knopf2', klick: () => sende('erwOrdner') }, symbol('ordner'), 'Ordner laden'),
        el('button', { klasse: 'knopf', klick: () => sende('erwStore') }, 'Chrome Web Store', symbol('pfeil')))),
    karte('Hinzufügen',
      el('div', { klasse: 'leise', text: 'Im Chrome Web Store auf „Hinzufügen“ klicken, oder den Link der Erweiterung hier einfügen.' }),
      form,
      e.meldung ? el('div', { klasse: 'upd-t erwmeldung', text: e.meldung }) : null,
      tipps.length ? el('div', { klasse: 'filter' }, el('span', { klasse: 'leise', text: 'Läuft gut in Glimm:' }),
        ...tipps.map((t) => el('button', { klasse: 'fch', disabled: e.laeuft ? true : null, klick: () => sende('erwInstallieren', { text: t.id }) }, symbol('plus'), t.name))) : null),
    karte('Installiert' + (liste.length ? ' · ' + liste.length : ''), reihen));
}

/* ---------- Einrichtung beim ersten Start ---------- */

const VORLAGEN = [
  { id: 'klassisch', name: 'Klassisch', text: 'Tabs oben, schmale Leiste. Wie du es kennst, nur schöner.', design: 'daemmerung', farbe: '#FF7557', layout: { tabs: 'oben', seite: 'links', breite: 'kompakt' } },
  { id: 'shift', name: 'Wie Shift', text: 'Tabs seitlich als Liste, deine Apps oben drüber. Alles auf einen Blick.', design: 'dunkel', farbe: '#8EDDB0,#8FB8FF', layout: { tabs: 'seitlich', seite: 'links' } },
  { id: 'hell', name: 'Hell & klar', text: 'Helles Design, Leiste mit Namen. Gut fürs Büro und tagsüber.', design: 'hell', farbe: '#7C7CFF', layout: { tabs: 'oben', seite: 'links', breite: 'breit' } },
  { id: 'fokus', name: 'Fokus', text: 'Schwarz und reduziert: nur die nötigsten Knöpfe, nichts lenkt ab.', design: 'schwarz', farbe: '#C9A7FF', layout: { tabs: 'seitlich', vor: false, neuLaden: false, stern: false, blocker: false, hintergrund: false } },
  { id: 'wald', name: 'Waldlicht', text: 'Dunkles Grün mit Mint. Ruhig, warm und angenehm für lange Abende.', design: 'wald', farbe: '#8EDDB0', layout: { tabs: 'oben', breite: 'breit' } },
  { id: 'abend', name: 'Abendrot', text: 'Pflaume mit Sonnenuntergang-Verlauf, Leiste rechts.', design: 'pflaume', farbe: '#FF7557,#F5C451', layout: { tabs: 'seitlich', seite: 'rechts' } },
];

const APP_VORSCHLAEGE = [
  ['WhatsApp', 'https://web.whatsapp.com'], ['Outlook', 'https://outlook.office.com'], ['Teams', 'https://teams.microsoft.com'],
  ['Gmail', 'https://mail.google.com'], ['Google Drive', 'https://drive.google.com'], ['Kalender', 'https://calendar.google.com'],
  ['YouTube', 'https://www.youtube.com'], ['Spotify', 'https://open.spotify.com'], ['Netflix', 'https://www.netflix.com'],
  ['Notion', 'https://www.notion.so'], ['GitHub', 'https://github.com'], ['Claude', 'https://claude.ai'],
];
const SCHRITTE = ['Stil', 'Farben', 'Aufbau', 'Apps', 'KI', 'Du', 'Konto', 'Fertig'];
let wSchritt = 0;

// Kleine Vorschau eines Aufbaus in bestimmten Farben
function miniVorschau(design, farbe, layout, klein) {
  const d = DESIGNS.find((x) => x[0] === design) || DESIGNS[0];
  const fl = d[2], gr = d[3], tx = d[4];
  const l = layout || {};
  const seitlich = l.tabs === 'seitlich';
  const akzent = farbFlaeche(farbe);
  const blass = 'color-mix(in srgb, ' + tx + ' 18%, ' + fl + ')';
  return el('div', { klasse: 'mini' + (seitlich ? ' seitlich' : '') + (l.seite === 'rechts' ? ' rechts' : '') + (l.breite === 'breit' && !seitlich ? ' breit' : ''), stil: { background: fl } },
    seitlich ? null : el('div', { klasse: 'm-tabs' }, el('i', { stil: { background: akzent } }), el('i', { stil: { background: blass } }), el('i', { stil: { background: blass } })),
    el('div', { klasse: 'm-zeile', stil: { background: blass } }),
    el('div', { klasse: 'm-rumpf' },
      el('div', { klasse: 'm-leiste' }, ...[0, 1, 2, 3].slice(0, seitlich ? 4 : 3).map((n) => el('i', { stil: { background: n === 0 ? akzent : blass } }))),
      el('div', { klasse: 'm-inhalt', stil: { background: gr } })));
}

function zeichneWillkommen() {
  const l = layout();
  const b = z.bereiche[0];
  const apps = leistenApps();
  const sig = JSON.stringify([wSchritt, l, z.einst.design, z.einst.eigeneFarbe, b.farbe, apps.map((x) => x.url), z.ki && z.ki.einst.standard, logoStand, wSchritt === 5 ? [z.einst.start && z.einst.start.ort, z.wetter && z.wetter.ort, z.einst.start && z.einst.start.wetter] : 0,
    wSchritt === 6 ? [z.konto, z.sync && z.sync.andere && z.sync.andere.length] : 0]);
  if (sig === teile.wSig) return;
  teile.wSig = sig;
  const gehe = (n) => { wSchritt = Math.max(0, Math.min(SCHRITTE.length - 1, n)); teile.wSig = ''; zeichneWillkommen(); document.getElementById('willkommen').scrollTop = 0; };

  const punkte = el('div', { klasse: 'wk-punkte' }, ...SCHRITTE.map((s, i) =>
    el('button', { klasse: (i === wSchritt ? 'an' : '') + (i < wSchritt ? ' fertig' : ''), klick: () => gehe(i) }, (i + 1) + ' · ' + s)));
  const kopf = el('div', { klasse: 'wk-kopf' }, el('div', { klasse: 'wk-marke' }, logo(30), el('span', {}, 'gl', el('i', { text: 'i' }), 'mm')), punkte);

  let titel = '', unter = '', inhalt = [];
  if (wSchritt === 0) {
    titel = 'Willkommen bei Glimm.';
    unter = 'Such dir einen Stil aus. Glimm ändert sich sofort mit, und in den nächsten Schritten kannst du alles feinjustieren.';
    const aktuell = VORLAGEN.find((v) => v.design === z.einst.design && v.farbe === b.farbe && Object.keys(v.layout).every((k) => l[k] === v.layout[k]));
    inhalt = [el('div', { klasse: 'vorlagen' }, ...VORLAGEN.map((v) =>
      el('button', { klasse: 'vorlage' + (aktuell && aktuell.id === v.id ? ' an' : ''), klick: () => sende('vorlage', { id: v.id }) },
        miniVorschau(v.design, v.farbe, Object.assign({}, v.layout)),
        el('div', { klasse: 'vtext' }, el('b', { text: v.name }), el('span', { klasse: 'leise', text: v.text })))))];
  } else if (wSchritt === 1) {
    titel = 'Deine Farben.';
    unter = 'Ein Design für den Hintergrund und eine Akzentfarbe für Knöpfe, Markierungen und die Flamme. Zweifarbige Akzente laufen als Verlauf.';
    const designs = el('div', { klasse: 'designs' });
    DESIGNS.forEach((d) => {
      const vorschau = el('i', { 'aria-hidden': 'true', stil: { background: d[2] } }, el('b', { stil: { background: d[3] } }), el('em', { stil: { background: d[4] } }));
      designs.append(el('button', { klasse: 'dk' + (z.einst.design === d[0] ? ' an' : ''), klick: () => sende('design', { wert: d[0] }) }, vorschau, el('span', { text: d[1] })));
    });
    inhalt = [el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Design' }), designs),
      el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Akzentfarbe' }), farbWahl(b.farbe, true))];
  } else if (wSchritt === 2) {
    titel = 'Wie soll Glimm aufgebaut sein?';
    unter = 'Tabs oben wie in Chrome oder seitlich wie in Shift. Die Leiste mit deinen Apps kann links oder rechts sitzen.';
    const gross = (schluessel, optionen) => el('div', { klasse: 'wahlgross' }, ...optionen.map((o) => {
      const probe = Object.assign({}, l, { [schluessel]: o[0] });
      return el('button', { klasse: l[schluessel] === o[0] ? 'an' : '', klick: () => sende('layout', { schluessel: schluessel, wert: o[0] }) }, miniVorschau(z.einst.design, b.farbe, probe), o[1]);
    }));
    inhalt = [
      el('div', { klasse: 'wk-zwei' },
        el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Tabs' }), gross('tabs', [['oben', 'Oben'], ['seitlich', 'Seitlich']])),
        el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Leiste' }), gross('seite', [['links', 'Links'], ['rechts', 'Rechts']]))),
      l.tabs === 'seitlich' ? null : el('div', { klasse: 'wk-zwei' },
        el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Leistenbreite' }), gross('breite', [['kompakt', 'Nur Symbole'], ['breit', 'Mit Namen']])),
        el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Bewegter Hintergrund' }),
          el('div', { klasse: 'leise', text: 'Sanft wandernde Farbflächen auf der Startseite und den Glimm-Seiten.' }),
          el('div', { klasse: 'filter' }, ...[[true, 'An'], [false, 'Aus']].map((o) =>
            el('button', { klasse: 'fch' + ((l.hintergrund !== false) === o[0] ? ' an' : ''), text: o[1], klick: () => sende('layout', { schluessel: 'hintergrund', wert: o[0] }) })))))];
  } else if (wSchritt === 3) {
    titel = 'Deine Apps.';
    unter = 'Was du oft offen hast, kommt in die Leiste. Ein Klick springt dann zum offenen Tab oder öffnet die App. Mehr hinzufügen geht später unter Anpassen.';
    const drin = new Map(apps.map((x) => [x.url, x.index]));
    inhalt = [el('div', { klasse: 'appwahl' }, ...APP_VORSCHLAEGE.map((v) => {
      const url = v[1];
      const an = drin.has(url);
      const app = { name: v[0], url: url, b: v[0].charAt(0), farbe: farbeFuer(host(url)) };
      const bild = el('span', { klasse: 'abild', text: app.b, stil: { '--fc': app.farbe } });
      ladeAppSymbol(app, bild, 22);
      return el('button', { klasse: an ? 'an' : '', klick: () => (an ? sende('appWeg', { index: drin.get(url) }) : sende('appHinzu', { name: v[0], url: url })) },
        el('span', { klasse: 'haken' }, symbol('haken')), bild, v[0]);
    }))];
  } else if (wSchritt === 4 && z.ki) {
    titel = 'Deine KI.';
    unter = 'Glimm hat eine KI eingebaut. Sie sitzt neben der Webseite (Strg+Umschalt+K), fasst Seiten zusammen und erklärt markierten Text. Wähl, wer standardmäßig drin sitzt. Die anderen sind einen Klick entfernt, angemeldet wird mit deinem normalen Konto.';
    inhalt = [el('div', { klasse: 'appwahl kiwahl' }, ...z.ki.liste.map((x) => {
      const an = z.ki.einst.standard === x.id;
      return el('button', { klasse: an ? 'an' : '', 'aria-pressed': an ? 'true' : 'false', klick: () => sende('kiEinst', { schluessel: 'standard', wert: x.id }) },
        el('span', { klasse: 'haken' }, symbol('haken')), el('span', { klasse: 'abild' }, kiLogo(x, 22)),
        el('span', { klasse: 'kitext' }, el('b', { text: x.name }), el('small', { klasse: 'leise', text: x.text })));
    }))];
  } else if (wSchritt === 5) {
    // Name für den Gruß und Ort fürs Wetter auf der Startseite
    titel = 'Und wer bist du?';
    unter = 'Die Startseite begrüßt dich mit Namen und zeigt das Wetter bei dir. Beides ist freiwillig und lässt sich später unter Einstellungen › Startseite ändern.';
    const s = z.einst.start || {};
    const w = z.wetter;
    if (s.wetter !== false && !w) sende('wetterHolen');
    const probe = el('div', { klasse: 'wk-gruss' });
    const zeigeProbe = (name) => probe.replaceChildren(el('b', { text: begruessung(new Date(), name) }), el('span', { klasse: 'leise', text: tagesspruch(new Date(), w && s.wetter !== false ? w : null) }));
    const name = el('input', { type: 'text', klasse: 'wk-name', placeholder: 'Dein Vorname', 'aria-label': 'Dein Name', spellcheck: 'false', autocomplete: 'given-name', maxlength: '30', value: s.name || '' });
    let nameUhr = 0;
    name.addEventListener('input', () => {
      zeigeProbe(name.value.trim());
      clearTimeout(nameUhr);
      nameUhr = setTimeout(() => sende('startName', { name: name.value }), 350);
    });
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sende('startName', { name: name.value }); gehe(wSchritt + 1); } });
    zeigeProbe(s.name || '');
    const wo = s.ort ? s.ort.name : (w && w.ort ? w.ort : '');
    const wetterZeile = s.wetter === false ? el('div', { klasse: 'leise', text: 'Das Wetter ist ausgeschaltet.' })
      : el('div', { klasse: 'wk-wetter' },
        w && Number.isFinite(w.temp) ? wetterBild(wetterArt(w)[0], 'wsym') : symbol('standort'),
        el('div', {}, el('b', { text: wo ? wo + (w && Number.isFinite(w.temp) ? ' · ' + w.temp + '° ' + wetterArt(w)[1] : '') : (w && w.fehler ? 'Wetter gerade nicht erreichbar' : 'Ort wird gesucht …') }),
          el('span', { klasse: 'leise', text: s.ort ? 'Selbst gewählt.' : 'Ungefähr über deine Internetverbindung bestimmt. Stimmt nicht? Such einfach deine Stadt.' })));
    inhalt = [
      el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Wie soll Glimm dich nennen?' }), name, probe),
      el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Wetter' }), wetterZeile,
        s.wetter === false ? null : ortSucher(s),
        el('div', { klasse: 'filter' }, ...[[true, 'Wetter zeigen'], [false, 'Kein Wetter']].map((o) =>
          el('button', { klasse: 'fch' + ((s.wetter !== false) === o[0] ? ' an' : ''), text: o[1], klick: () => { if ((s.wetter !== false) !== o[0]) sende('startTeil', { teil: 'wetter' }); } }))))];
    if (!document.activeElement || !document.activeElement.classList.contains('ortfeld')) requestAnimationFrame(() => { if (name.isConnected && !s.name) name.focus(); });
  } else if (wSchritt === 6) {
    // Glimm-Konto (freiwillig): Sync über den Glimm-Server, dazu die Frage nach Absturzberichten
    const ko = z.konto || {};
    titel = ko.angemeldet ? 'Du bist drin.' : ko.code ? 'Fast geschafft.' : 'Deine Sachen überall.';
    unter = ko.angemeldet ? 'Glimm gleicht ab jetzt mit deinen anderen Geräten ab. Alles Ende-zu-Ende verschlüsselt.'
      : ko.code ? 'Noch der Code aus deinem Postfach, dann ist dein Glimm-Konto fertig.'
      : 'Mit einem Glimm-Konto sind Lesezeichen, Passwörter, Passkeys, Verlauf und dein Glimm-Look auf jedem Gerät gleich. Freiwillig, geht auch später unter Einstellungen › Sync.';
    const andere = (z.sync && z.sync.art === 'konto' && z.sync.andere) || [];
    inhalt = [
      ko.notfall ? kontoNotfallKarte(true)
        : el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Glimm-Konto' }),
          ko.angemeldet ? el('div', { klasse: 'wk-wetter' }, symbol('konto'), el('div', {}, el('b', { text: ko.email }),
            el('span', { klasse: 'leise', text: andere.length ? 'Gefunden: ' + andere.map((a) => a.name).join(', ') + '. Deine Sachen kommen gleich dazu.' : (z.sync && z.sync.zuletzt ? 'Abgeglichen. Auf dem nächsten Gerät einfach anmelden.' : 'Gleicht ab …') })))
            : kontoFormular()),
      el('div', { klasse: 'wk-karte' }, el('div', { klasse: 'lbl', text: 'Absturzberichte' }),
        el('div', { klasse: 'leise', text: 'Wenn Glimm abstürzt, eine kurze Fehlermeldung an den Glimm-Server schicken, damit es repariert werden kann. Ohne Konto, ohne Adressen, ohne Namen.' }),
        el('div', { klasse: 'filter' }, ...[[true, 'Ja, schicken'], [false, 'Lieber nicht']].map((o) =>
          el('button', { klasse: 'fch' + (!!(ko.absturz && ko.absturz.an) === o[0] ? ' an' : ''), text: o[1], klick: () => { if (!!(ko.absturz && ko.absturz.an) !== o[0]) sende('absturzberichte'); } }))))];
  } else {
    titel = '';
    inhalt = [el('div', { klasse: 'wk-karte wk-ende' }, logo(72, false, true),
      el('h1', { text: 'Fertig. Viel Spaß mit Glimm!' }),
      el('div', { klasse: 'leise unter', text: 'Alles lässt sich jederzeit ändern: Farben unter Einstellungen, Aufbau und Apps unter Anpassen. Glimm hält sich selbst aktuell.' }))];
  }

  const letzter = wSchritt === SCHRITTE.length - 1;
  const fuss = el('div', { klasse: 'wk-fuss' },
    wSchritt === 0 ? el('button', { klasse: 'knopf2', klick: () => { bauGewuenscht = true; sende('eingerichtet'); } }, 'Überspringen')
      : el('button', { klasse: 'knopf2', klick: () => gehe(wSchritt - 1) }, symbol('zurueck'), 'Zurück'),
    letzter ? el('button', { klasse: 'knopf', klick: () => { wSchritt = 0; bauGewuenscht = true; sende('eingerichtet'); } }, 'Los geht’s', symbol('pfeil'))
      : el('button', { klasse: 'knopf', klick: () => gehe(wSchritt + 1) }, 'Weiter', symbol('pfeil')));

  teile.wInhalt.replaceChildren(kopf,
    el('div', { klasse: 'wk-inhalt' }, titel ? el('div', {}, el('h1', { text: titel }), el('div', { klasse: 'leise unter', text: unter })) : null, ...inhalt.filter(Boolean)),
    fuss);
}


/* ---------- Bau-Animation nach der Einrichtung ----------
   Erst zeichnet sich die Flamme groß in die Mitte, dann setzt sich der Browser Teil für
   Teil zusammen: Leiste fährt herein, Apps ploppen nacheinander auf, Adresszeile zieht
   sich auf, die Startseite setzt sich ein und ein Lichtschein läuft einmal darüber. */
let warEinrichtung = false;
let bauGewuenscht = false;
let bauNachDesign = 0;   // Zeitpunkt, zu dem der Nutzer selbst ein Design gewählt hat
let letztesDesign = '';
let laufenderBau = null;
// Aus einem Guss (15.12.): ein Takt für alles, in echten Millisekunden. Die Zeiten in app.css
// (Block „Bau-Animation aus einem Guss“) gehören dazu – wer hier etwas verschiebt, verschiebt es dort mit.
// Vier ruhige Abschnitte ohne Pausen dazwischen:
//   Kohle   0 – 2,8 s   Logo zeichnet sich, glimmt auf
//   Rahmen  2,7 – 5,5 s Kohle fliegt in die Leiste, Leiste, Apps, Adresszeile und Tabs setzen sich
//   Bühne   5,4 – 8,8 s Funken sammeln sich, Naht öffnet die Bühne, sie teilt sich kurz und wird wieder eins
//   Start   8,3 – 12,3 sMarke, Überschrift, Gruß, Suche, Favoriten, Uhr, Wetter, Funken-Karten
function funkenSpruehen(x, y, anzahl, weite) { funken(x, y, anzahl, weite); }
// Nova baut auf (15.12. abends, Nils: „Die Nova soll unser Zeug aufbauen“): die Nova zündet in der Mitte,
// zieht mit einem Lichtstrahl den Rahmen der Bühne, schießt Strahlen in Leiste, Adresszeile und Tabs (jedes Teil
// erscheint, wenn sein Strahl ankommt), sinkt dann an den Horizont, leuchtet die Wellen an, und ihr Licht steigt
// über die Startseite nach oben. Die CSS-Zeiten stehen im Block „Nova baut auf“ am Ende von app.css.
const BAU = {
  status: 3640, apps: 5720, zeile: 7540, tabs: 9100, ki: 10140, sinken: 10400, horizont: 12740, kiLesen: 12480,
  start: 13780, suche: 14430, kiAus: 10920, fertig: 17940, ende: 19500
};
// Eine Kurve für alles, was sich bewegt (Flug, Naht, Teilung), eine für alles, was sich einblendet
const BAU_FAHRT = 'cubic-bezier(.65, 0, .35, 1)';
const BAU_WEICH = 'cubic-bezier(.22, 1, .36, 1)';
function spieleAufbau() {
  if (document.body.classList.contains('ruhig')) return;
  if (laufenderBau) laufenderBau.beende();
  // Platzhalter merken, bevor sie sich während des Aufbaus selbst tippen
  const platzhalter = [...document.querySelectorAll('.adr input, #start .such input')].map((x) => [x, x.placeholder]);
  const nummeriere = (auswahl) => [...document.querySelectorAll(auswahl)].forEach((e, i) => e.style.setProperty('--i', i));
  nummeriere('#apps .heim, #apps .neutab, #apps .appleiste .app, #apps .unten .app');
  nummeriere('.tabs .tab');
  nummeriere('#zeile > *');
  nummeriere('#start .favk');
  nummeriere('#start .sfkarte');
  nummeriere('.ki-knoepfe > *');
  // KI-Seite offen: ihre Ebene verstecken, bis die Karte hereingefahren ist
  const mitKi = document.body.classList.contains('ki-an');
  if (mitKi) sende('kiBau', { an: true });
  // Ziel der Kohle merken, solange die Leiste noch an ihrem Platz steht
  const heimFlamme = document.querySelector('#apps .heim .flamme');
  const heimZiel = heimFlamme ? heimFlamme.getBoundingClientRect() : null;
  // Der große Bereich: Lage merken, Überschrift in einzelne Buchstaben zerlegen
  const inhaltZiel = document.getElementById('inhalt').getBoundingClientRect();
  const ueberschrift = document.querySelector('#start h1');
  const ueberText = ueberschrift ? ueberschrift.textContent : '';
  if (ueberschrift) ueberschrift.replaceChildren(...[...ueberText].map((c, j) => el('span', { klasse: 'bauzeichen', text: c, stil: { '--j': j } })));
  // Supernova: ein Funke zieht sich zusammen und zündet (Bloom, Strahlen, Druckwellen, Splitter). Das Licht liegt
  // in einer eigenen Ebene über allem, damit die Nova bleiben kann, wenn der dunkle Vorhang schon weg ist.
  const t = (k) => el('i', { klasse: k });
  const splitter = el('div', { klasse: 'bn-splitter' }, ...Array.from({ length: 14 }, (_, n) => {
    const w = (n / 14) * Math.PI * 2 + 0.12, r = 260 + (n % 3) * 90;
    const i = el('i');
    i.style.setProperty('--x', Math.round(Math.cos(w) * r) + 'px');
    i.style.setProperty('--y', Math.round(Math.sin(w) * r * 0.8) + 'px');
    i.style.setProperty('--n', n % 4);
    return i;
  }));
  const strahlen = el('div', { klasse: 'bn-strahlen' }, ...Array.from({ length: 8 }, (_, n) => { const i = el('i'); i.style.setProperty('--n', n); return i; }));
  const vorhang = el('div', { id: 'bau' });
  const stern = el('div', { klasse: 'bl-stern' }, t('bl-bloom'), t('bl-streif'), t('bl-spitze'), t('bl-kern'));
  const licht = el('div', { id: 'baulicht', 'aria-hidden': 'true' },
    el('div', { klasse: 'bau-nova' }, t('bn-licht'), t('bn-bloom'), t('bn-welle bn-w1'), t('bn-welle bn-w2'), t('bn-welle bn-w3'),
      splitter, strahlen, t('bn-spitze'), t('bn-weich'), t('bn-streif'), t('bn-geist bn-g1'), t('bn-geist bn-g4'), t('bn-kern')),
    stern);
  const status = el('div', { id: 'baustatus' }, el('i'), el('span', { text: 'Die Nova zündet' }), el('small', { text: 'Klick überspringt' }));
  document.body.append(vorhang, licht, status);
  document.body.classList.add('aufbau');
  const uhren = [];
  const spaeter = (ms, fn) => uhren.push(setTimeout(fn, ms));
  // Funken nur, wenn ein großes Teil aufsetzt – leise und wenige
  const funken = (x, y, anzahl, weite) => funkenSpruehen(x, y, Math.max(2, Math.round(anzahl * 0.4)), weite * 0.7);
  const mitte = (e) => { const r = e && e.getBoundingClientRect(); return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; };

  // Statuszeile: ein Satz je Abschnitt, nie schneller als die Teile selbst
  [[BAU.status, 'Die Nova zieht den Rahmen'], [5000, 'Ihr Licht baut Leiste, Adresszeile und Tabs'],
    [BAU.sinken, 'Die Nova geht am Horizont auf'], [BAU.start, 'Ihr Licht baut die Startseite'], [BAU.fertig, 'Fertig ✦']]
    .forEach(([ms, t]) => spaeter(ms, () => status.children[1].replaceWith(el('span', { text: t }))));

  // Wo die Nova steht: erst in der Mitte des Fensters, später auf der Kimm des Horizonts (128 px über dem Boden der Bühne)
  const nx = innerWidth / 2, ny = innerHeight / 2;
  const kimm = document.querySelector('#start .hz-flare');
  const hx = inhaltZiel.left + inhaltZiel.width / 2, hy = kimm && kimm.getBoundingClientRect().height === 0 && kimm.getBoundingClientRect().top > 0 ? kimm.getBoundingClientRect().top : inhaltZiel.bottom - 128;
  Object.assign(stern.style, { left: nx + 'px', top: ny + 'px' });
  spaeter(BAU.sinken, () => {
    stern.animate([{ transform: 'none' }, { transform: 'translate(' + (hx - nx) + 'px, ' + (hy - ny) + 'px) scale(.9)' }],
      { duration: BAU.horizont - BAU.sinken, easing: BAU_FAHRT, fill: 'forwards' });
  });

  // Lichtwelle statt Strahlen (Nils: „Strahlen aus der Mitte passen nicht ganz“): von der Nova breitet sich ein weicher
  // Lichtring langsam aus. Jedes Teil der Oberfläche entsteht genau dann, wenn der Ring es erreicht – nah an der Nova
  // zuerst, die Ecken zuletzt. Dazu wird die Startzeit seiner Einblendung (app.css) nach dem Abstand neu gesetzt.
  const WELLE_AB = 5000, WELLE_TEMPO = 0.24; // ms, px pro ms
  const abstand = (e, nah) => {
    const r = e.getBoundingClientRect();
    if (!r.width) return null;
    const x = nah ? Math.max(r.left, Math.min(nx, r.right)) : r.left + r.width / 2;
    const y = nah ? Math.max(r.top, Math.min(ny, r.bottom)) : r.top + r.height / 2;
    return Math.hypot(x - nx, y - ny);
  };
  const einsatz = new Map();
  [['#leiste, #apps, #zeile, #ki', true],
    ['.tabs .tab, #apps .heim, #apps .neutab, #apps .app, #apps .heimwort, .aueber, #zeile > *, .adr .adrki, .adr .stern, .erwleiste > *, .funkenk, .teilenk, .ki-wahl, .ki-knoepfe > *, .ki-anleitung', false]]
    .forEach(([auswahl, nah]) => document.querySelectorAll(auswahl).forEach((e) => {
      const d = abstand(e, nah);
      const anis = e.getAnimations().filter((a) => a.animationName && a.effect && a.effect.getTiming().iterations !== Infinity);
      if (d == null || !anis.length) return;
      const alt = Math.min(...anis.map((a) => a.effect.getTiming().delay));
      const neuAb = WELLE_AB + d / WELLE_TEMPO + (nah ? 0 : 120);
      anis.forEach((a) => a.effect.updateTiming({ delay: neuAb + (a.effect.getTiming().delay - alt) }));
      einsatz.set(e, neuAb);
    }));
  const weit = Math.max(...[[0, 0], [innerWidth, 0], [0, innerHeight], [innerWidth, innerHeight]].map(([x, y]) => Math.hypot(x - nx, y - ny)));
  [0, 1].forEach((n) => {
    const ring = el('i', { klasse: 'bl-ring' + (n ? ' zwei' : '') });
    Object.assign(ring.style, { left: nx - weit + 'px', top: ny - weit + 'px', width: weit * 2 + 'px', height: weit * 2 + 'px' });
    licht.append(ring);
    ring.animate([{ transform: 'scale(0)', opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 0.8, offset: 0.7 }, { transform: 'scale(1)', opacity: 0 }],
      { duration: weit / WELLE_TEMPO, delay: WELLE_AB + n * 260, easing: 'linear', fill: 'both' });
  });
  // Die Nova atmet einmal auf, wenn sie die Welle losschickt
  spaeter(WELLE_AB - 200, () => stern.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 900, easing: 'ease-in-out' }));

  // Der Rahmen: der Lichtstreifen der Nova trifft links und rechts auf den Rand, von dort wachsen die Linien nach oben
  // und unten und schließen sich in der Mitte
  if (inhaltZiel.width) {
    const ns = 'http://www.w3.org/2000/svg';
    const { left: l, top: o, right: r, bottom: u } = inhaltZiel;
    const k = 18, mx = l + inhaltZiel.width / 2, my = Math.max(o + k, Math.min(ny, u - k));
    const rahmen = document.createElementNS(ns, 'svg');
    rahmen.setAttribute('class', 'bl-rahmen');
    rahmen.setAttribute('width', innerWidth); rahmen.setAttribute('height', innerHeight);
    rahmen.innerHTML = [
      'M' + r + ' ' + my + 'V' + (o + k) + 'Q' + r + ' ' + o + ' ' + (r - k) + ' ' + o + 'H' + mx,
      'M' + r + ' ' + my + 'V' + (u - k) + 'Q' + r + ' ' + u + ' ' + (r - k) + ' ' + u + 'H' + mx,
      'M' + l + ' ' + my + 'V' + (o + k) + 'Q' + l + ' ' + o + ' ' + (l + k) + ' ' + o + 'H' + mx,
      'M' + l + ' ' + my + 'V' + (u - k) + 'Q' + l + ' ' + u + ' ' + (l + k) + ' ' + u + 'H' + mx]
      .map((d) => '<path d="' + d + '" pathLength="1"/>').join('');
    licht.append(rahmen);
    // Wenn die Nova auf der Kimm sitzt, steigt ihr Licht als weiches Band über die Bühne nach oben
    spaeter(BAU.horizont + 300, () => {
      const band = el('i', { klasse: 'bl-band' });
      Object.assign(band.style, { left: l + 'px', width: inhaltZiel.width + 'px', top: hy - 90 + 'px' });
      licht.append(band);
      band.animate([{ transform: 'none', opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: 'translateY(' + (o - hy + 40) + 'px)', opacity: 0 }],
        { duration: 3200, easing: 'cubic-bezier(.35, .1, .3, 1)', fill: 'forwards' });
    });
  }

  // Adresszeile: ihr Platzhalter tippt sich, sobald die Welle sie erreicht hat
  const eingabe = document.querySelector('.adr input');
  if (eingabe) {
    const satz = eingabe.placeholder;
    const ab = (einsatz.get(document.querySelector('#zeile > .adr')) || BAU.zeile) + 400;
    eingabe.placeholder = '';
    [...satz].forEach((_, i) => spaeter(ab + i * 30, () => { eingabe.placeholder = satz.slice(0, i + 1); }));
  }

  // KI-Seite offen: sie fährt nach der Bühne herein, an ihrer Kante glimmt es kurz
  if (mitKi) {
    spaeter(BAU.ki + 1100, () => {
      const r = document.getElementById('ki').getBoundingClientRect();
      if (!r.width) return;
      const kante = document.body.classList.contains('l-rechts') ? r.right : r.left;
      [0.3, 0.7].forEach((t, k) => setTimeout(() => funken(kante, r.top + r.height * t, 5, 26), k * 120));
    });
    // Lesefaden: ein Glutkorn wandert von der Bühne hinüber zu Claude – die KI sieht, was du liest
    spaeter(BAU.kiLesen, () => {
      const von = document.getElementById('inhalt').getBoundingClientRect();
      const ziel = document.querySelector('#ki .ki-wahl.an .kilogo-hut') || document.querySelector('#ki .kilogo-hut');
      if (!von.width || !ziel) return;
      const r = ziel.getBoundingClientRect();
      const x0 = von.left + von.width * 0.62, y0 = von.top + von.height * 0.34;
      const x1 = r.left + r.width / 2, y1 = r.top + r.height / 2;
      const korn = el('i', { klasse: 'baulese' });
      Object.assign(korn.style, { left: x0 + 'px', top: y0 + 'px' });
      document.body.append(korn);
      const dx = x1 - x0, dy = y1 - y0;
      korn.animate([
        { transform: 'translate(0, 0) scale(.4)', opacity: 0 },
        { transform: 'translate(' + dx * 0.5 + 'px, ' + (dy * 0.5 - 40) + 'px) scale(1)', opacity: 1, offset: 0.5 },
        { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.6)', opacity: 0.9 }
      ], { duration: 1100, easing: BAU_FAHRT, fill: 'forwards' }).onfinish = () => {
        korn.remove();
        ziel.classList.add('blitz');
        setTimeout(() => ziel.classList.remove('blitz'), 900);
      };
    });
    spaeter(BAU.kiAus + 600, () => sende('kiBau', { an: false }));
  }

  // Startseite: Marke und Schriftzug zeichnen sich, wenn die Bühne frei ist
  spaeter(BAU.start, () => {
    // Kohle zeichnet sich etwas zügiger als im Vorhang, die Buchstaben folgen gleich danach
    document.querySelectorAll('#start .marke .wort > *').forEach((x, n) => { x.style.animationDelay = (0.8 + n * 0.06).toFixed(2) + 's'; });
    document.querySelectorAll('#start .marke, #start .marke *').forEach((x) => x.getAnimations().filter((a) => a.animationName !== 'bauheim').forEach((a) => { a.cancel(); if (!x.closest('.wort') && a.effect && a.effect.getTiming().iterations !== Infinity) a.playbackRate = 1.5; a.play(); }));
  });
  // Nur die Startsuche tippt ihren Platzhalter; Gruß, Uhr und Wetter blenden ruhig ein (app.css)
  const startEingabe = document.querySelector('#start .such input');
  if (startEingabe) {
    const satz2 = startEingabe.placeholder;
    startEingabe.placeholder = '';
    [...satz2].forEach((_, i) => spaeter(BAU.suche + 300 + i * 30, () => { startEingabe.placeholder = satz2.slice(0, i + 1); }));
  }

  const beende = () => {
    if (laufenderBau !== bau) return;
    laufenderBau = null;
    uhren.forEach(clearTimeout);
    document.removeEventListener('mousedown', ueberspringe, true);
    document.removeEventListener('keydown', ueberspringe, true);
    document.body.classList.remove('aufbau');
    vorhang.remove(); licht.remove(); status.remove();
    document.querySelectorAll('.funke, .baunaht, .bauteilung, .flamme.flieger, .kiorbit, .funkenkorn').forEach((x) => x.remove());
    if (mitKi) sende('kiBau', { an: false });
    if (ueberschrift) ueberschrift.textContent = ueberText;
    platzhalter.forEach(([x, satz]) => { x.placeholder = satz; });
    uhrRollt = false;
    teile.wetter.classList.remove('baut');
    teile.wetter.dataset.sig = '';
    zeichneTag();
  };
  // Klick oder Taste: sofort fertig bauen
  const ueberspringe = (e) => { if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; beende(); };
  const bau = { beende: beende };
  laufenderBau = bau;
  setTimeout(() => {
    document.addEventListener('mousedown', ueberspringe, true);
    document.addEventListener('keydown', ueberspringe, true);
  }, 300);
  spaeter(BAU.ende, beende);
}

// Kleine Funken, die von einem Punkt wegspringen und verglühen. Jedes Design hat seine eigene Sorte:
// Ozean Blasen, Wald Glühwürmchen, Mitternacht und Pflaume Sterne, Rosé Blütenblätter, Sand Körner, sonst Funken.
function funkenArt() {
  const b = document.body.classList;
  if (b.contains('privat')) return 'funke';
  if (b.contains('d-ozean')) return 'blase';
  if (b.contains('d-wald')) return 'gluehwurm';
  if (b.contains('d-mitternacht') || b.contains('d-pflaume')) return 'sternchen';
  if (b.contains('d-rose')) return 'bluete';
  if (b.contains('d-sand')) return 'korn';
  return 'funke';
}
function funken(x, y, anzahl, weite) {
  if (!animiert()) return;
  const art = funkenArt();
  for (let i = 0; i < anzahl; i++) {
    const w = (Math.PI * 2 * i) / anzahl + Math.random() * 0.6;
    const d = weite * (0.6 + Math.random() * 0.6);
    const dx = Math.cos(w) * d, dy = Math.sin(w) * d;
    const f = el('i', { klasse: 'funke ' + art });
    let g = 3 + Math.random() * 3;
    let bahn, dauer = 520 + Math.random() * 260;
    if (art === 'blase') {
      // steigen langsam auf und wackeln dabei
      g += 5; dauer += 500;
      bahn = [{ transform: 'translate(0, 0) scale(.4)', opacity: 0 }, { transform: 'translate(' + dx * 0.5 + 'px, ' + (-d * 0.4) + 'px) scale(1)', opacity: 1, offset: 0.3 },
        { transform: 'translate(' + (dx * 0.5 + 6) + 'px, ' + (-d * 1.1) + 'px) scale(1.1)', opacity: 0.8, offset: 0.7 }, { transform: 'translate(' + (dx * 0.5 - 4) + 'px, ' + (-d * 1.6) + 'px) scale(1.3)', opacity: 0 }];
    } else if (art === 'gluehwurm') {
      // schweben weich, glühen auf und verlöschen
      g += 2; dauer += 700;
      bahn = [{ transform: 'translate(0, 0) scale(.3)', opacity: 0 }, { transform: 'translate(' + dx * 0.6 + 'px, ' + dy * 0.6 + 'px) scale(1.2)', opacity: 1, offset: 0.35 },
        { transform: 'translate(' + (dx * 0.8 + 5) + 'px, ' + (dy * 0.8 - 8) + 'px) scale(.8)', opacity: 0.4, offset: 0.65 }, { transform: 'translate(' + dx + 'px, ' + (dy - 14) + 'px) scale(1)', opacity: 0 }];
    } else if (art === 'sternchen') {
      g += 4; dauer += 300;
      bahn = [{ transform: 'translate(0, 0) scale(0) rotate(0)', opacity: 1 }, { transform: 'translate(' + dx * 0.7 + 'px, ' + dy * 0.7 + 'px) scale(1.2) rotate(90deg)', opacity: 1, offset: 0.5 },
        { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(0) rotate(180deg)', opacity: 0 }];
    } else if (art === 'bluete') {
      // Blütenblätter trudeln nach unten
      g += 6; dauer += 700;
      bahn = [{ transform: 'translate(0, 0) rotate(0) scale(.5)', opacity: 0 }, { transform: 'translate(' + dx * 0.6 + 'px, ' + (dy * 0.4 - 6) + 'px) rotate(120deg) scale(1)', opacity: 1, offset: 0.3 },
        { transform: 'translate(' + (dx + 8) + 'px, ' + (Math.abs(dy) + 30) + 'px) rotate(320deg) scale(.9)', opacity: 0 }];
    } else if (art === 'korn') {
      // Sandkörner springen hoch und rieseln herunter
      bahn = [{ transform: 'translate(0, 0)', opacity: 1 }, { transform: 'translate(' + dx * 0.6 + 'px, ' + (-Math.abs(dy) * 0.6 - 6) + 'px)', opacity: 1, offset: 0.35 },
        { transform: 'translate(' + dx + 'px, ' + (Math.abs(dy) + 24) + 'px)', opacity: 0 }];
      dauer += 200;
    } else {
      bahn = [{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { transform: 'translate(' + dx + 'px, ' + (dy + 14) + 'px) scale(.2)', opacity: 0 }];
    }
    Object.assign(f.style, { left: x - g / 2 + 'px', top: y - g / 2 + 'px', width: g + 'px', height: (art === 'bluete' ? g * 0.6 : g) + 'px' });
    document.body.append(f);
    f.animate(bahn, { duration: dauer, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'forwards' }).onfinish = () => f.remove();
  }
}


/* ---------- Funken ----------
   Gesammelte Ausschnitte (Text, Bilder, Links) der aktuellen Bühne. Der Knopf in der Adresszeile
   zeigt die Zahl und klappt rechts die Funken-Leiste auf (main.js macht ihr Platz neben der Webseite).
   In der Leiste liegen die Funken nach Themen sortiert: Themen anlegen, umbenennen, ziehen, Funken
   zwischen Themen ziehen. Die KI macht aus allen oder aus einem Thema eine Zusammenfassung, eine
   Einkaufsliste oder einen Vergleich. Die Liste (mit Bildvorschauen) kommt über einen eigenen Kanal. */
let funkenSammlung = [];
let funkenStandVorher = '';
let funkenZahlVorher = -1;
let funkenBuehneVorher = '';
const FUNKEN_AKTIONEN = [['zusammenfassen', 'zettel', 'Zusammenfassen'], ['einkaufsliste', 'haken', 'Einkaufsliste'], ['vergleich', 'raster', 'Vergleichen'], ['fragen', 'ki', 'Eigene Frage']];
let funkenThemen = [];
let funkenZielThema = '';
window.glimm.bei('funken', (d) => {
  const paket = Array.isArray(d) ? { liste: d, themen: [], ziel: '' } : (d || {});
  funkenSammlung = Array.isArray(paket.liste) ? paket.liste : [];
  funkenThemen = Array.isArray(paket.themen) ? paket.themen : [];
  funkenZielThema = paket.ziel || '';
  zeichneStartFunken();
  zeichneFunkenLeiste(true);
});
function zeichneFunken() {
  const k = teile.funkenK;
  k.hidden = !!z.privat || z.einst.funkenAn === false;
  const n = z.funken || 0;
  k.classList.toggle('fkleer', !n);
  teile.funkenZahl.textContent = n ? (n > 99 ? '99+' : String(n)) : '';
  const offen = !!(z.funkenLeiste && z.funkenLeiste.offen);
  k.classList.toggle('an', offen);
  k.setAttribute('aria-pressed', offen ? 'true' : 'false');
  k.title = offen ? 'Funken-Leiste schließen' : n ? n + (n === 1 ? ' Funke' : ' Funken') + ' gesammelt – Klick öffnet die Leiste'
    : 'Funken: Text mit ' + (MAC ? '⌥' : 'Alt') + ' markieren oder markieren und kurz halten, Bilder und Links mit ' + (MAC ? '⌥-Klick' : 'Alt+Klick');
  zeichneFunkenLeiste(false);
  // Neuer Funke auf derselben Bühne: kurz auflodern
  if (funkenZahlVorher >= 0 && n > funkenZahlVorher && funkenBuehneVorher === z.bereich) funkenLodern();
  funkenZahlVorher = n;
  funkenBuehneVorher = z.bereich;
  if (z.funkenStand !== funkenStandVorher) { funkenStandVorher = z.funkenStand; sende('funkenHolen'); }
}
function funkenLodern() {
  const k = teile.funkenK;
  k.classList.remove('lodert');
  void k.offsetWidth;
  k.classList.add('lodert');
  const r = k.querySelector('.funkenbild').getBoundingClientRect();
  if (r.width) funken(r.left + r.width / 2, r.top + r.height / 2, 8, 22);
}
const ALT = MAC ? '⌥' : 'Alt';
const funkenZu = new Set();          // eingeklappte Themen
let funkenBekannt = null;            // ids, die schon gezeichnet wurden (neue poppen auf)
let funkenUmbenennen = '';           // Thema, dessen Name gerade bearbeitet wird
let funkenLeisteSig = '';
let funkenZieht = null;              // { art: 'funke'|'thema', id }
function funkenLeisteKnoten() { return document.getElementById('funkenleiste'); }
function funkenMenue(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  const offen = !!(z.funkenLeiste && z.funkenLeiste.offen);
  sende('funkenLeiste', { an: !offen });
  if (!offen) sende('funkenHolen');
}
function funkeZiel(f) { return f.art === 'link' ? f.ziel : (f.url || f.ziel); }
function funkenKarte(f) {
  const ziel = funkeZiel(f);
  const weg = el('span', { klasse: 'fkweg', role: 'button', 'aria-label': 'Funken löschen', title: 'Löschen' }, symbol('x'));
  const fuss = el('span', { klasse: 'fkfuss' }, fav({ url: f.url, titel: f.titel, symbol: f.symbol }), el('span', { text: (host(f.url) || 'Webseite') + ' · ' + vorWann(f.zeit) }));
  let inhalt;
  if (f.art === 'bild') inhalt = [f.bild ? el('img', { klasse: 'fkbild', src: f.bild, alt: '', draggable: 'false' }) : el('span', { klasse: 'fkbild leer' }, symbol('bild')), f.text ? el('b', { klasse: 'fktitel', text: f.text }) : null, fuss];
  else if (f.art === 'link') inhalt = [el('span', { klasse: 'fklink' }, el('span', { klasse: 'fksym' }, symbol('kette')), el('b', { klasse: 'fktitel', text: f.text || host(f.ziel) })), el('span', { klasse: 'fkfuss' }, el('span', { text: host(f.ziel) + ' · ' + vorWann(f.zeit) }))];
  else inhalt = [el('span', { klasse: 'fkzitat', text: f.text }), fuss];
  const karte = el('div', { klasse: 'fkarte art-' + f.art, role: 'button', tabindex: '0', draggable: 'true', title: ziel ? 'Öffnen: ' + ziel : '', 'data-id': String(f.id) }, ...inhalt.filter(Boolean), weg);
  karte.addEventListener('click', () => { if (ziel) sende('neuerTab', { url: ziel }); });
  karte.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ziel) sende('neuerTab', { url: ziel }); if (e.key === 'Delete') weg.click(); });
  weg.addEventListener('click', (ev) => {
    ev.stopPropagation();
    sende('funkeWeg', { id: f.id });
    karte.classList.add('geht');
    setTimeout(() => karte.remove(), animiert() ? 220 : 0);
  });
  karte.addEventListener('dragstart', (e) => {
    funkenZieht = { art: 'funke', id: f.id };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', ziel || f.text || '');
    requestAnimationFrame(() => karte.classList.add('zieht'));
  });
  karte.addEventListener('dragend', () => { funkenZieht = null; karte.classList.remove('zieht'); document.querySelectorAll('.fthema.drueber, .fkarte.davor').forEach((x) => x.classList.remove('drueber', 'davor')); });
  if (funkenBekannt && !funkenBekannt.has(f.id)) karte.classList.add('neu');
  return karte;
}
function themaKiMenue(e, thema, name) {
  const kiName = z.ki ? kiGewaehlt().name : 'KI';
  zeigeMenue(e, [
    ...FUNKEN_AKTIONEN.map(([was, sym, text]) => [text + (thema === null ? '' : ' (' + name + ')') + ' mit ' + kiName, sym, () => sende('funkenKi', { was: was, thema: thema === null ? undefined : thema })]),
  ]);
}
function themaBlock(thema, name, liste) {
  const id = thema === null ? '' : thema;
  const zu = funkenZu.has(id);
  const ziel = funkenZielThema === id;
  const echt = thema !== null && thema !== '';
  const kopf = el('div', { klasse: 'fthkopf', draggable: echt ? 'true' : 'false' });
  let titel;
  if (echt && funkenUmbenennen === id) {
    titel = el('input', { klasse: 'fthname', value: name, 'aria-label': 'Name des Themas', maxlength: '40', spellcheck: 'false' });
    const fertig = (speichern) => { if (funkenUmbenennen !== id) return; funkenUmbenennen = ''; if (speichern && titel.value.trim() && titel.value.trim() !== name) sende('themaName', { id: id, name: titel.value.trim() }); zeichneFunkenLeiste(true); };
    titel.addEventListener('keydown', (e) => { if (e.key === 'Enter') fertig(true); if (e.key === 'Escape') fertig(false); e.stopPropagation(); });
    titel.addEventListener('blur', () => fertig(true));
    titel.addEventListener('mousedown', (e) => e.stopPropagation());
    setTimeout(() => { titel.focus(); titel.select(); }, 30);
  } else {
    titel = el('button', { type: 'button', klasse: 'fthname', title: zu ? 'Aufklappen' : 'Zuklappen', klick: () => { if (zu) funkenZu.delete(id); else funkenZu.add(id); zeichneFunkenLeiste(true); } },
      el('span', { klasse: 'fthpfeil' + (zu ? ' zu' : '') }, symbol('ab')), el('b', { text: name }), el('small', { text: String(liste.length) }));
    if (echt) titel.addEventListener('dblclick', () => { funkenUmbenennen = id; zeichneFunkenLeiste(true); });
  }
  kopf.append(...[titel,
    el('button', { type: 'button', klasse: 'fthziel' + (ziel ? ' an' : ''), 'aria-pressed': ziel ? 'true' : 'false', title: ziel ? 'Neue Funken landen hier' : 'Neue Funken hier sammeln', klick: () => sende('funkenZiel', { thema: id }) }, el('i')),
    liste.length ? el('button', { type: 'button', klasse: 'ib klein fthki', 'aria-label': 'KI für dieses Thema', title: 'Mit der KI: Zusammenfassen, Einkaufsliste, Vergleich', klick: (e) => themaKiMenue(e, id, name) }, symbol('ki')) : null,
    echt ? el('button', { type: 'button', klasse: 'ib klein', 'aria-label': 'Thema bearbeiten', title: 'Umbenennen oder löschen', klick: (e) => zeigeMenue(e, [
      ['Umbenennen', 'stift', () => { funkenUmbenennen = id; zeichneFunkenLeiste(true); }],
      ['Thema löschen (Funken bleiben)', 'muell', () => sende('themaWeg', { id: id }), true]]) }, symbol('mehr')) : null].filter(Boolean));
  const karten = el('div', { klasse: 'fthliste' }, ...(zu ? [] : liste.map(funkenKarte)));
  if (!zu && !liste.length) karten.append(el('div', { klasse: 'fthleer', text: echt ? 'Funken hierher ziehen' : 'Leer' }));
  const block = el('section', { klasse: 'fthema' + (zu ? ' zu' : '') + (ziel ? ' ziel' : ''), 'data-thema': id }, kopf, karten);
  // Thema verschieben
  kopf.addEventListener('dragstart', (e) => { if (!echt || e.target !== kopf) return; funkenZieht = { art: 'thema', id: id }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); block.classList.add('zieht'); });
  kopf.addEventListener('dragend', () => { funkenZieht = null; block.classList.remove('zieht'); });
  // Ablegen: Funken in dieses Thema (vor die Karte unter der Maus), Thema vor dieses Thema
  block.addEventListener('dragover', (e) => {
    if (!funkenZieht) return;
    if (funkenZieht.art === 'thema' && (!echt || funkenZieht.id === id)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    block.classList.add('drueber');
    if (funkenZieht.art === 'funke') {
      block.querySelectorAll('.fkarte.davor').forEach((x) => x.classList.remove('davor'));
      const vor = karteVor(karten, e.clientY);
      if (vor) vor.classList.add('davor');
    }
  });
  block.addEventListener('dragleave', (e) => { if (!block.contains(e.relatedTarget)) { block.classList.remove('drueber'); block.querySelectorAll('.fkarte.davor').forEach((x) => x.classList.remove('davor')); } });
  block.addEventListener('drop', (e) => {
    if (!funkenZieht) return;
    e.preventDefault();
    block.classList.remove('drueber');
    if (funkenZieht.art === 'funke') {
      const vor = karteVor(karten, e.clientY);
      const karte = document.querySelector('#funkenleiste .fkarte[data-id="' + funkenZieht.id + '"]');
      if (karte && vor !== karte) { karten.querySelector('.fthleer') && karten.querySelector('.fthleer').remove(); karten.insertBefore(karte, vor); karte.classList.add('gelandet'); }
      sende('funkeThema', { id: funkenZieht.id, thema: id, vor: vor ? Number(vor.dataset.id) : 0 });
      if (zu) { funkenZu.delete(id); }
    } else if (funkenZieht.art === 'thema') {
      sende('themaSchieben', { id: funkenZieht.id, vor: id });
    }
    funkenZieht = null;
  });
  return block;
}
function karteVor(karten, y) {
  return [...karten.querySelectorAll('.fkarte:not(.zieht)')].find((k) => { const r = k.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null;
}
function zeichneFunkenLeiste(frisch) {
  const k = funkenLeisteKnoten();
  if (!k || !z) return;
  const offen = !!(z.funkenLeiste && z.funkenLeiste.offen) && !z.privat;
  document.body.classList.toggle('fl-an', offen);
  document.documentElement.style.setProperty('--fl-b', ((z.funkenLeiste && z.funkenLeiste.breite) || 340) + 'px');
  if (!offen) { funkenLeisteSig = ''; return; }
  const kiName = z.ki ? kiGewaehlt().name : 'die KI';
  const sig = JSON.stringify([funkenSammlung.map((f) => [f.id, f.thema, !!f.bild]), funkenThemen, funkenZielThema, [...funkenZu], funkenUmbenennen, kiName, z.bereich]);
  if (!frisch && sig === funkenLeisteSig && k.childElementCount) return;
  funkenLeisteSig = sig;
  const scroll = k.querySelector('.flinhalt');
  const oben = scroll ? scroll.scrollTop : 0;
  const n = funkenSammlung.length;
  const b = z.bereiche.find((x) => x.id === z.bereich) || z.bereiche[0];
  const neuesThema = (funke) => {
    const id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    funkenUmbenennen = id;
    sende('themaNeu', { id: id, name: 'Neues Thema', funke: funke || undefined });
  };
  const plus = el('button', { type: 'button', klasse: 'flneu', title: 'Neues Thema (Funken hierher ziehen legt sie gleich hinein)', klick: () => neuesThema() }, symbol('plus'), el('span', { text: 'Thema' }));
  plus.addEventListener('dragover', (e) => { if (funkenZieht && funkenZieht.art === 'funke') { e.preventDefault(); plus.classList.add('drueber'); } });
  plus.addEventListener('dragleave', () => plus.classList.remove('drueber'));
  plus.addEventListener('drop', (e) => { if (!funkenZieht || funkenZieht.art !== 'funke') return; e.preventDefault(); plus.classList.remove('drueber'); neuesThema(funkenZieht.id); funkenZieht = null; });
  const kopf = el('div', { klasse: 'flkopf' },
    el('span', { klasse: 'funkenbild gross' }, symbol('funken')),
    el('div', { klasse: 'fltitel' }, el('b', { text: 'Funken' }), el('small', { text: n ? n + (n === 1 ? ' Funke' : ' Funken') + (z.bereiche.length > 1 ? ' · ' + b.name : '') : 'Noch leer' + (z.bereiche.length > 1 ? ' · ' + b.name : '') })),
    plus,
    el('button', { type: 'button', klasse: 'ib klein', 'aria-label': 'Mehr', title: 'Mehr', klick: (e) => zeigeMenue(e, [
      ['Funken-Einstellungen', 'zahnrad', () => { springeZu = 'funken'; sende('seite', { name: 'einstellungen' }); }],
      n ? ['Alle Funken dieser Bühne löschen', 'muell', () => sende('funkenLeeren'), true] : null]) }, symbol('mehr')),
    el('button', { type: 'button', klasse: 'ib klein', 'aria-label': 'Leiste schließen', title: 'Schließen', klick: () => sende('funkenLeiste', { an: false }) }, symbol('x')));
  let inhalt;
  if (!n && !funkenThemen.length) {
    inhalt = el('div', { klasse: 'flleer' },
      el('div', { klasse: 'flleerbild' }, symbol('funken')),
      el('b', { text: 'Sammle, was dir auffällt' }),
      el('div', { klasse: 'fschritt' }, el('i', { text: '1' }), el('span', {}, 'Text mit ', el('kbd', { text: ALT }), ' markieren – oder markieren und die Maus kurz ', el('b', { text: 'halten' }))),
      el('div', { klasse: 'fschritt' }, el('i', { text: '2' }), el('span', {}, 'Bilder und Links: ', el('kbd', { text: ALT }), ' + Klick oder Rechtsklick')),
      el('div', { klasse: 'fschritt' }, el('i', { text: '3' }), el('span', { text: 'Ordne sie in Themen und lass ' + kiName + ' daraus eine Zusammenfassung, Einkaufsliste oder einen Vergleich machen' })));
  } else {
    const bloecke = funkenThemen.map((t) => themaBlock(t.id, t.name, funkenSammlung.filter((f) => f.thema === t.id)));
    const ohne = funkenSammlung.filter((f) => !f.thema || !funkenThemen.some((t) => t.id === f.thema));
    if (ohne.length || !funkenThemen.length || funkenZielThema === '') bloecke.push(themaBlock('', funkenThemen.length ? 'Ohne Thema' : 'Alle Funken', ohne));
    inhalt = el('div', { klasse: 'flinhalt scroll' }, ...bloecke);
  }
  const fuss = n ? el('div', { klasse: 'flfuss' },
    el('div', { klasse: 'fkikopf' }, z.ki ? kiLogo(kiGewaehlt(), 14) : symbol('ki'), el('span', { text: 'Alle Funken mit ' + kiName })),
    el('div', { klasse: 'fkiraster' }, ...FUNKEN_AKTIONEN.map(([was, sym, name]) =>
      el('button', { type: 'button', klasse: 'fkiknopf', klick: () => sende('funkenKi', { was: was }) }, symbol(sym), el('span', { text: name }))))) : null;
  k.replaceChildren(...[kopf, inhalt, fuss].filter(Boolean));
  const neu = k.querySelector('.flinhalt');
  if (neu) neu.scrollTop = oben;
  // Neue Funken: kurz aufglühen lassen (nur, wenn die Leiste schon offen war)
  const neue = k.querySelectorAll('.fkarte.neu');
  if (neue.length && funkenBekannt) neue.forEach((x) => { const r = x.getBoundingClientRect(); if (r.width && animiert()) funken(r.left + 24, r.top + 18, 6, 18); });
  funkenBekannt = new Set(funkenSammlung.map((f) => f.id));
}

/* ---------- Geteilte Ansicht: zwei Seiten nebeneinander in einem Tab ----------
   main.js legt die beiden Webseiten hin und meldet in z.teilung, wo sie liegen (Fensterkoordinaten).
   Die Oberfläche zeichnet darunter nur die Fuge mit dem Trenner, einen leisen Rahmen um die Seite mit dem
   Fokus und – solange eine Seite noch leer ist – „Was kommt daneben?“ (offene Tabs, Funken, Favoriten). */
function teilung() { return z && z.teilung && !z.uebersicht && !z.vollbild ? z.teilung : null; }
function lege(knoten, r) {
  const i = document.getElementById('inhalt');
  const a = i.getBoundingClientRect();
  const q = { left: r.x - a.left - i.clientLeft, top: r.y - a.top - i.clientTop };
  Object.assign(knoten.style, { inset: 'auto', left: q.left + 'px', top: q.top + 'px', width: r.width + 'px', height: r.height + 'px' });
}
function legeVoll(knoten) { ['inset', 'left', 'top', 'width', 'height'].forEach((k) => knoten.style.removeProperty(k)); }
let teilZieht = false;
function zeichneTeilung() {
  const tl = teilung();
  document.body.classList.toggle('geteilt', !!tl);
  teile.teilenK.classList.toggle('an', !!tl);
  teile.teilenK.setAttribute('aria-pressed', tl ? 'true' : 'false');
  teile.teiler.hidden = !tl;
  teile.teilFokus.hidden = !tl;
  if (!tl) return;
  const L = tl.rahmen.links, R = tl.rahmen.rechts;
  lege(teile.teiler, { x: L.x + L.width, y: L.y, width: Math.max(4, R.x - L.x - L.width), height: L.height });
  const f = z.aktiv === tl.rechts ? R : L;
  lege(teile.teilFokus, { x: f.x - 3, y: f.y - 3, width: f.width + 6, height: f.height + 6 });
  teile.teilFokus.classList.toggle('rechts', z.aktiv === tl.rechts);
  teile.teiler.setAttribute('aria-valuenow', String(Math.round(tl.anteil * 100)));
}
// Trenner: ziehen ändert die Breite (main.js legt die Seiten bei jedem Bild neu hin), Doppelklick macht beide gleich breit
function baueTeiler() {
  const t = teile.teiler;
  let wunsch = null, bild = 0;
  const schicke = (fertig) => {
    bild = 0;
    if (wunsch !== null) sende('teilung', { anteil: wunsch, fertig: !!fertig });
  };
  const anteilBei = (x) => {
    const tl = teilung();
    if (!tl) return null;
    const L = tl.rahmen.links, R = tl.rahmen.rechts;
    const fuge = R.x - L.x - L.width;
    return (x - L.x - fuge / 2) / (R.x + R.width - L.x - fuge);
  };
  t.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    t.setPointerCapture(e.pointerId);
    teilZieht = true;
    document.body.classList.add('teilzieht');
  });
  t.addEventListener('pointermove', (e) => {
    if (!teilZieht) return;
    wunsch = anteilBei(e.clientX);
    if (!bild) bild = requestAnimationFrame(() => schicke(false));
  });
  const los = (e) => {
    if (!teilZieht) return;
    teilZieht = false;
    document.body.classList.remove('teilzieht');
    try { t.releasePointerCapture(e.pointerId); } catch (x) { /* schon los */ }
    if (bild) cancelAnimationFrame(bild);
    schicke(true);
    wunsch = null;
  };
  t.addEventListener('pointerup', los);
  t.addEventListener('pointercancel', los);
  t.addEventListener('dblclick', () => sende('teilung', { anteil: 0.5, fertig: true }));
  t.addEventListener('contextmenu', (e) => teilenMenue(e, true));
  // Tastatur: Pfeile verschieben in kleinen Schritten
  t.tabIndex = 0;
  t.addEventListener('keydown', (e) => {
    const tl = teilung();
    if (!tl || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    sende('teilung', { anteil: tl.anteil + (e.key === 'ArrowLeft' ? -0.05 : 0.05), fertig: true });
  });
}
// „Was kommt daneben?“: offene Tabs, Seiten aus den Funken und Favoriten, dazu ein Suchfeld
function zeichneDaneben(seite) {
  const k = document.getElementById('daneben');
  const offen = imBereich().filter((t) => t.id !== seite.id && !t.partner && !t.intern).slice(0, 8);
  const gesehen = new Set(offen.map((t) => t.url));
  const ausFunken = [];
  funkenSammlung.forEach((f) => {
    const url = f.art === 'link' ? f.ziel : f.url;
    if (!url || !/^https?:/i.test(url) || gesehen.has(url) || ausFunken.length >= 4) return;
    gesehen.add(url);
    ausFunken.push({ url: url, titel: f.art === 'link' ? (f.text || host(url)) : (f.titel || host(url)), art: f.art, text: f.art === 'text' ? f.text : '' });
  });
  const favs = favoriten().slice(0, 8);
  const sig = JSON.stringify([seite.id, offen.map((t) => [t.id, t.titel, !!t.symbol, t.url]), ausFunken, favs.map((f) => f.url), logoStand, z.funken]);
  if (k.dataset.sig === sig) return;
  // Funken-Sammlung frisch holen, falls sie hier noch fehlt (kommt über den Kanal 'funken' zurück)
  if (!k.dataset.sig && z.funken && !funkenSammlung.length) sende('funkenHolen');
  k.dataset.sig = sig;
  const war = teile.danebenEingabe;
  const hatteFokus = war && document.activeElement === war;
  const eingabe = el('input', { type: 'text', 'aria-label': 'Suchen oder Adresse eingeben', placeholder: 'Suchen oder Adresse eingeben', spellcheck: 'false', autocomplete: 'off' });
  if (war) eingabe.value = war.value;
  teile.danebenEingabe = eingabe;
  const form = el('form', { klasse: 'such' }, symbol('suche'), eingabe);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = eingabe.value.trim();
    if (!text) return;
    eingabe.value = '';
    sende('teilenGehe', { seite: seite.id, text: text });
  });
  const zeile = (vorne, titel, unter, klick, extra) => el('button', { type: 'button', klasse: 'keintrag fein dzeile' + (extra || ''), title: titel, klick: klick },
    vorne, el('span', { klasse: 'ftext' }, el('b', { text: titel || 'Ohne Titel' }), el('small', { text: unter })));
  const gruppe = (name, ...kinder) => el('div', { klasse: 'dgruppe' }, el('div', { klasse: 'lbl', text: name }), ...kinder);
  const geh = (url) => () => sende('teilenGehe', { seite: seite.id, text: url });
  k.replaceChildren(el('div', { klasse: 'dbox scroll' },
    el('div', { klasse: 'gkopf' },
      el('span', { klasse: 'teilbild gross' }, el('i'), el('i')),
      el('div', { klasse: 'gtext' }, el('b', { text: 'Was kommt daneben?' }), el('small', { text: 'Offener Tab, Adresse oder ein Funke' })),
      el('button', { type: 'button', klasse: 'ib klein', 'aria-label': 'Teilung aufheben', title: 'Teilung aufheben (Strg+Umschalt+S)', klick: () => sende('teilenAuf', { id: seite.id }) }, symbol('x'))),
    form,
    offen.length ? gruppe('Offene Tabs', ...offen.map((t) => zeile(el('span', { klasse: 'fvorne fquelle' }, fav(t)), t.titel, host(t.url), () => sende('teilenWahl', { seite: seite.id, id: t.id })))) : null,
    ausFunken.length ? gruppe('Aus deinen Funken', ...ausFunken.map((f) => zeile(el('span', { klasse: 'fvorne fsym' }, symbol(f.art === 'link' ? 'kette' : 'funken')), f.text ? '„' + f.text.slice(0, 80) + '“' : f.titel, host(f.url), geh(f.url), f.text ? ' dzitat' : ''))) : null,
    favs.length ? gruppe('Favoriten', el('div', { klasse: 'dfavs' }, ...favs.map((a) => {
      const kachel = el('span', { klasse: 'kachel', text: a.b, stil: { background: a.farbe } });
      ladeAppSymbol(a, kachel, 28, () => { kachel.style.background = 'transparent'; });
      return el('button', { type: 'button', klasse: 'dfav', title: a.name, klick: geh(a.url) }, kachel, el('span', { klasse: 'el', text: a.name }));
    }))) : null));
  if (hatteFokus) { eingabe.focus(); eingabe.setSelectionRange(eingabe.value.length, eingabe.value.length); }
}
// Menü am Teilen-Knopf (und per Rechtsklick auf den Trenner): teilen, tauschen, vergleichen, merken, gemerkte Paare
function teilenMenue(e, amTrenner) {
  e.preventDefault();
  e.stopPropagation();
  if (!amTrenner && menue && menue.knoten.classList.contains('teilenmenue')) { schliesseMenue(); return; }
  const tl = teilung();
  const tab = aktiverTab();
  const seiten = tl ? [tl.links, tl.rechts].map((id) => z.tabs.find((t) => t.id === id)) : [];
  const beideWeb = tl && seiten.every((t) => t && !t.intern && !t.fehler && /^https?:/i.test(t.url));
  const kiName = z.ki ? kiGewaehlt().name : 'der KI';
  const tu = (fn) => () => { schliesseMenue(); fn(); };
  const eintrag = (sym, text, fn, extra) => el('button', { type: 'button', klasse: 'keintrag' + (extra || ''), role: 'menuitem', klick: tu(fn) }, typeof sym === 'string' ? symbol(sym) : sym, el('span', { text: text }));
  const paare = (z.einst.paare || []);
  const paarLogo = (url) => { const b = el('span', { klasse: 'pbild' }); const l = logoFuer(url); if (l) b.append(el('img', { src: l, alt: '', draggable: 'false' })); else b.textContent = (host(url) || '?').charAt(0).toUpperCase(); return b; };
  const knoten = el('div', { klasse: 'kmenue teilenmenue', role: 'dialog', 'aria-label': 'Geteilte Ansicht' },
    el('div', { klasse: 'gkopf' },
      el('span', { klasse: 'teilbild gross' + (tl ? ' an' : '') }, el('i'), el('i')),
      el('div', { klasse: 'gtext' }, el('b', { text: 'Geteilte Ansicht' }), el('small', { text: 'Zwei Seiten in einem Tab' })),
      el('span', { klasse: 'kuerzel', text: tastenText('Strg+Umschalt+S') })),
    ...(tl ? [
      eintrag('pfeil', 'Seiten tauschen', () => sende('teilenTauschen')),
      Math.abs(tl.anteil - 0.5) > 0.01 ? eintrag('raster', 'Gleich breit', () => sende('teilung', { anteil: 0.5, fertig: true })) : null,
      beideWeb && z.ki && !z.privat ? eintrag(kiLogo(kiGewaehlt(), 16), 'Beide Seiten mit ' + kiName + ' vergleichen', () => sende('kiAuftrag', { was: 'vergleichen' }), ' kieintrag') : null,
      beideWeb && !z.privat ? eintrag('stern', 'Als Paar merken', () => sende('paarMerken')) : null,
      el('div', { klasse: 'ktrenner' }),
      eintrag('x', 'Teilung aufheben', () => sende('teilenAuf'))
    ] : [
      tab && !tab.intern ? eintrag('teilen', 'Ansicht teilen', () => sende('teilen')) : null,
      el('div', { klasse: 'fleer' },
        el('div', { klasse: 'fschritt' }, el('i', { text: '1' }), el('span', {}, 'Einen Tab auf die ', el('b', { text: 'Mitte' }), ' eines anderen ziehen')),
        el('div', { klasse: 'fschritt' }, el('i', { text: '2' }), el('span', {}, 'Oder Rechtsklick auf einen Link: ', el('b', { text: 'Link daneben öffnen' }))))
    ]),
    !z.privat && paare.length ? el('div', { klasse: 'dgruppe' }, el('div', { klasse: 'lbl', text: 'Gemerkte Paare' }),
      ...paare.map((p) => {
        const weg = el('span', { klasse: 'zu', role: 'button', 'aria-label': 'Paar vergessen', title: 'Vergessen' }, symbol('x'));
        weg.addEventListener('click', (ev) => { ev.stopPropagation(); sende('paarWeg', { id: p.id }); ev.currentTarget.closest('.keintrag').classList.add('geht'); });
        return el('button', { type: 'button', klasse: 'keintrag fein ppaar', title: p.a.url + '  +  ' + p.b.url, klick: tu(() => sende('paarOeffnen', { id: p.id })) },
          el('span', { klasse: 'pbilder' }, paarLogo(p.a.url), paarLogo(p.b.url)),
          el('span', { klasse: 'ftext' }, el('b', { text: p.a.name + ' + ' + p.b.name }), el('small', { text: host(p.a.url) + '  ·  ' + host(p.b.url) })), weg);
      })) : null);
  document.body.append(knoten);
  const breite = knoten.offsetWidth || 320;
  if (amTrenner) { knoten.remove(); oeffneSchwebend(e, knoten); return; }
  const r = teile.teilenK.getBoundingClientRect();
  oeffneSchwebend({ preventDefault() {}, stopPropagation() {}, clientX: Math.max(8, r.right - breite), clientY: r.bottom + 8 }, knoten);
}

/* ---------- Lebendige Startseite: Uhr, Wetter, Tagesgruß, zuletzt gesammelte Funken ----------
   Die Uhr läuft nur, solange die Startseite zu sehen ist. Das Wetter holt der Hauptprozess (wetter.js,
   Open-Meteo, ohne Konto); die Oberfläche fragt höchstens alle 10 Minuten nach, der Hauptprozess
   lädt höchstens alle 30 Minuten wirklich neu. Der Tagesgruß entsteht hier aus Uhrzeit, Datum und Wetter. */
let springeZu = '';
let uhrRollt = false;     // während der Bau-Animation stellt sich die Uhr selbst
let wetterGefragt = 0;
let startFunkenSig = '';
// WMO-Wettercodes von Open-Meteo → Symbol und Wort
function wetterArt(w) {
  const c = w.code;
  if (c >= 95) return ['gewitter', 'Gewitter'];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['schnee', 'Schnee'];
  if (c >= 80) return ['regen', 'Schauer'];
  if (c >= 61) return ['regen', 'Regen'];
  if (c >= 51) return ['regen', 'Nieselregen'];
  if (c === 45 || c === 48) return ['nebel', 'Nebel'];
  if (c === 3) return ['wolke', 'Bewölkt'];
  if (c === 1 || c === 2) return [w.tag ? 'sonnewolke' : 'mondwolke', c === 1 ? 'Heiter' : 'Teils bewölkt'];
  return [w.tag ? 'sonne' : 'mond', w.tag ? 'Sonnig' : 'Klar'];
}
function begruessung(d, name) {
  const h = d.getHours();
  const gruss = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : h < 22 ? 'Guten Abend' : 'Gute Nacht';
  return name ? gruss + ', ' + name : gruss;
}
// Ein, höchstens zwei kurze Sätze für heute: besonderer Tag, dann Wetter, sonst Wochentag oder ein Satz des Tages
function tagesspruch(d, w) {
  const tag = d.getDate(), monat = d.getMonth() + 1, h = d.getHours(), wt = d.getDay();
  const saetze = [];
  if (monat === 12 && tag < 24) {
    const bis = Math.round((new Date(d.getFullYear(), 11, 24) - new Date(d.getFullYear(), 11, tag)) / 86400000);
    saetze.push(bis === 1 ? 'Morgen ist Heiligabend.' : 'Noch ' + bis + ' Tage bis Weihnachten.');
  } else if (monat === 12 && tag === 24) saetze.push('Frohe Weihnachten!');
  else if (monat === 12 && (tag === 25 || tag === 26)) saetze.push('Schöne Feiertage.');
  else if (monat === 12 && tag === 31) saetze.push('Guten Rutsch ins neue Jahr!');
  else if (monat === 1 && tag === 1) saetze.push('Frohes neues Jahr!');
  if (w && Number.isFinite(w.temp) && !w.alt) {
    const art = wetterArt(w)[0];
    if (art === 'gewitter') saetze.push('Heute kann es gewittern.');
    else if (art === 'schnee') saetze.push('Draußen schneit es – Zeit für einen Tee.');
    else if (art === 'regen' || (w.regen || 0) >= 60) saetze.push('Heute wird es nass, Schirm nicht vergessen.');
    else if ((w.max || w.temp) >= 28) saetze.push('Heiß heute, trink genug.');
    else if ((w.min === null ? w.temp : w.min) <= -5) saetze.push('Eisig draußen, zieh dich warm an.');
    else if (art === 'sonne' && h >= 8 && h < 17 && !saetze.length) saetze.push('Die Sonne scheint – vielleicht ein kleiner Spaziergang?');
  }
  if (!saetze.length) {
    if (h >= 23 || h < 5) saetze.push('Schon spät. Nicht mehr zu lange wach bleiben.');
    else if (wt === 1 && h < 14) saetze.push('Neue Woche, neue Ideen.');
    else if (wt === 5) saetze.push('Fast geschafft, bald ist Wochenende.');
    else if (wt === 0 || wt === 6) saetze.push('Schönes Wochenende!');
    else {
      const satz = ['Schön, dass du da bist.', 'Was steht heute an?', 'Mach was Schönes draus.', 'Eins nach dem anderen.', 'Heute ist ein guter Tag für etwas Neues.', 'Kleine Schritte zählen auch.', 'Bereit, wenn du es bist.'];
      const nr = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
      saetze.push(satz[nr % satz.length]);
    }
  }
  return saetze.slice(0, 2).join(' ');
}
function uhrText(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function zeichneTag() {
  if (!z || !gebaut) return;
  const s = z.einst.start || {};
  const d = new Date();
  // Uhr und Datum
  teile.uhr.hidden = s.uhr === false;
  if (!uhrRollt) setzeText(teile.uhrZeit, uhrText(d));
  setzeText(teile.uhrDatum, d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }));
  // Wetter: ein großes Symbol, die Temperatur und darunter Ort, Höchstwert und Regen
  const w = z.wetter;
  const zeigWetter = s.wetter !== false && !!w && Number.isFinite(w.temp);
  teile.wetter.hidden = !zeigWetter;
  if (zeigWetter) {
    const [art, wort] = wetterArt(w);
    const unten = [w.ort, w.max !== null && w.max !== undefined ? 'bis ' + w.max + '°' : '', (w.regen || 0) >= 20 ? 'Regen ' + w.regen + ' %' : ''].filter(Boolean).join(' · ');
    const sig = [art, w.temp, wort, unten, w.fehler ? 1 : 0].join('|');
    if (teile.wetter.dataset.sig !== sig && !teile.wetter.classList.contains('baut')) {
      teile.wetter.dataset.sig = sig;
      const ic = wetterBild(art, 'wsym');
      teile.wetterTemp = el('b', { klasse: 'wtemp', text: w.temp + '°' });
      teile.wetter.replaceChildren(ic, teile.wetterTemp, el('span', { klasse: 'wtext' }, el('b', { text: wort }), el('span', { text: unten })));
      teile.wetter.title = (w.auto ? 'Ort ungefähr bestimmt' : 'Ort: ' + w.ort) + (w.fehler ? ' · Gerade kein neues Wetter bekommen' : '') + ' – Klick zeigt die Woche';
      teile.wetter.setAttribute('aria-label', 'Wetter: ' + wort + ', ' + w.temp + ' Grad, ' + unten);
    }
  }
  // Gruß als Überschrift und der Tagesspruch darunter (während der Bau-Animation tippen sie sich selbst)
  const gruss = s.gruss !== false;
  if (!laufenderBau) {
    setzeText(teile.startH1, gruss ? begruessung(d, s.name || '') : 'Wohin heute?');
    setzeText(teile.gruss, gruss ? tagesspruch(d, zeigWetter ? w : null) : '');
  }
  teile.gruss.hidden = !gruss;
  document.getElementById('start').classList.toggle('mit-kopf', s.uhr !== false || zeigWetter);
  // Wetter auffrischen lassen, solange die Startseite offen ist
  if (s.wetter !== false && !document.getElementById('start').hidden && Date.now() - wetterGefragt > 10 * 60 * 1000) {
    wetterGefragt = Date.now();
    sende('wetterHolen');
  }
}
// Wetterbilder: kleine Szenen aus Sonne, Mond, Wolke, Tropfen, Flocken, Blitz und Nebel.
// Leicht animiert (Strahlen drehen sich langsam, Wolken treiben, Regen fällt, Flocken schweben),
// alles über transform/opacity in app.css, bei „Animationen aus“ steht alles still.
const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, ...kinder) {
  const e = document.createElementNS(SVGNS, tag);
  // style-Attribute verbietet die CSP, deshalb Versatz (--i) über CSSOM setzen
  Object.entries(attrs || {}).forEach(([k, v]) => { if (k === 'i') e.style.setProperty('--i', v); else e.setAttribute(k, v); });
  kinder.forEach((k) => k && e.append(k));
  return e;
}
const WOLKE = 'M14 38h21a8 8 0 0 0 1.2-15.9A11 11 0 0 0 15.3 19.6 9.2 9.2 0 0 0 14 38z';
function wetterBild(art, klasse) {
  const sonne = (x, y, k) => svgEl('g', { class: 'wb-sonne', transform: 'translate(' + x + ' ' + y + ') scale(' + k + ')' },
    svgEl('g', { class: 'wb-strahlen' }, ...[0, 45, 90, 135, 180, 225, 270, 315].map((w) => svgEl('line', { x1: '0', y1: '-12.5', x2: '0', y2: '-16', transform: 'rotate(' + w + ')' }))),
    svgEl('circle', { class: 'wb-kern', r: '8.5' }));
  const mond = (x, y, k) => svgEl('g', { class: 'wb-mond', transform: 'translate(' + x + ' ' + y + ') scale(' + k + ')' },
    svgEl('path', { d: 'M4.5 -10.5A11 11 0 1 0 10.5 6.5 9 9 0 0 1 4.5 -10.5z' }),
    svgEl('circle', { class: 'wb-stern', cx: '12', cy: '-9', r: '1.1' }));
  const wolke = (dy, dunkel) => svgEl('g', { class: 'wb-wolke' + (dunkel ? ' dunkel' : ''), transform: 'translate(0 ' + dy + ')' }, svgEl('path', { d: WOLKE }));
  const teile = [];
  if (art === 'sonne') teile.push(sonne(24, 24, 1));
  else if (art === 'mond') teile.push(mond(23, 25, 1.15));
  else if (art === 'sonnewolke') teile.push(sonne(17, 17, 0.78), wolke(2));
  else if (art === 'mondwolke') teile.push(mond(18, 16, 0.85), wolke(2));
  else if (art === 'wolke') teile.push(svgEl('g', { class: 'wb-wolke hinten', transform: 'translate(9 -8) scale(.62)' }, svgEl('path', { d: WOLKE })), wolke(0));
  else if (art === 'regen') teile.push(wolke(-6, true), svgEl('g', { class: 'wb-regen' }, ...[[16, 0], [24, 1], [32, 2]].map(([x, i]) => svgEl('line', { x1: x, y1: '36', x2: x - 2, y2: '41', i: i }))));
  else if (art === 'schnee') teile.push(wolke(-6), svgEl('g', { class: 'wb-schnee' }, ...[[16, 37, 0], [24, 40, 1], [32, 37, 2]].map(([x, y, i]) => svgEl('circle', { cx: x, cy: y, r: '1.9', i: i }))));
  else if (art === 'gewitter') teile.push(wolke(-6, true), svgEl('path', { class: 'wb-blitz', d: 'M25 30l-5 8h5l-3 7 8-10h-5l3-5z' }));
  else if (art === 'nebel') teile.push(wolke(-7), svgEl('g', { class: 'wb-nebel' }, ...[[12, 38, 26, 0], [16, 43, 24, 1]].map(([x, y, b, i]) => svgEl('line', { x1: x, y1: y, x2: x + b, y2: y, i: i }))));
  return svgEl('svg', { viewBox: '0 0 48 48', class: 'wbild wb-' + art + (klasse ? ' ' + klasse : ''), 'aria-hidden': 'true' }, ...teile);
}

// Klick aufs Wetter: die Woche als kleines Menü (Tag, Bild, Regen, Temperaturbalken), Zahnrad führt zu den Einstellungen
function wetterMenue(e) {
  e.stopPropagation();
  if (menue && menue.knoten.classList.contains('wettermenue')) { schliesseMenue(); return; }
  const w = z.wetter;
  if (!w) return;
  const [art, wort] = wetterArt(w);
  const woche = Array.isArray(w.woche) ? w.woche : [];
  const tief = Math.min(...woche.map((x) => x.min), w.temp), hoch = Math.max(...woche.map((x) => x.max), w.temp);
  const spanne = Math.max(1, hoch - tief);
  const tagName = (iso, i) => {
    if (i === 0) return 'Heute';
    if (i === 1) return 'Morgen';
    const [j, m, t] = iso.split('-').map(Number);
    return new Date(j, m - 1, t).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');
  };
  const zeilen = woche.map((x, i) => {
    const a = (x.min - tief) / spanne, b = (x.max - tief) / spanne;
    const balken = el('span', { klasse: 'wbalken' }, el('i', { stil: { left: (a * 100).toFixed(1) + '%', right: ((1 - b) * 100).toFixed(1) + '%' } }));
    if (i === 0) balken.append(el('em', { stil: { left: (((w.temp - tief) / spanne) * 100).toFixed(1) + '%' }, title: 'Jetzt ' + w.temp + '°' }));
    const ta = wetterArt({ code: x.code, tag: true });
    return el('div', { klasse: 'wzeile', stil: { '--i': i }, title: ta[1] + (x.regen ? ' · Regen ' + x.regen + ' %' : '') },
      el('b', { text: tagName(x.tag, i) }),
      wetterBild(ta[0], 'still'),
      el('span', { klasse: 'wregen', text: (x.regen || 0) >= 20 ? x.regen + ' %' : '' }),
      el('span', { klasse: 'wmin', text: x.min + '°' }), balken, el('span', { klasse: 'wmax', text: x.max + '°' }));
  });
  const knoten = el('div', { klasse: 'kmenue wettermenue', role: 'dialog', 'aria-label': 'Wetter der Woche' },
    el('div', { klasse: 'wkopf' },
      wetterBild(art, 'gross'),
      el('div', { klasse: 'wkopftext' }, el('b', { text: w.temp + '°' }), el('span', { text: wort + ' · ' + w.ort })),
      el('button', { type: 'button', klasse: 'ib klein', 'aria-label': 'Wetter einstellen', title: 'Ort und Wetter einstellen', klick: () => { schliesseMenue(); springeZu = 'startseite'; sende('seite', { name: 'einstellungen' }); } }, symbol('zahnrad'))),
    woche.length ? el('div', { klasse: 'wwoche' }, ...zeilen) : el('div', { klasse: 'leise', text: 'Die Vorschau für die Woche kommt beim nächsten Abruf.' }),
    el('div', { klasse: 'wquelle' }, 'Open-Meteo · ' + (w.auto ? 'Ort ungefähr' : 'Ort selbst gewählt') + ' · ' + vorWann(w.zeit)));
  document.body.append(knoten);
  const r = teile.wetter.getBoundingClientRect();
  const breite = knoten.offsetWidth || 340;
  oeffneSchwebend({ preventDefault() {}, stopPropagation() {}, clientX: Math.max(8, r.right - breite), clientY: r.bottom + 6 }, knoten);
}
function setzeText(k, t) { if (k.textContent !== t) k.textContent = t; }
setInterval(() => { if (z && gebaut && !document.getElementById('start').hidden) zeichneTag(); }, 1000);

function zeichneStartFunken() {
  if (!z || !gebaut) return;
  const s = z.einst.start || {};
  const liste = s.funken !== false && z.einst.funkenAn !== false && !z.privat ? funkenSammlung.slice(0, 3) : [];
  const n = Math.max(z.funken || 0, liste.length);
  const sig = n + '|' + liste.map((f) => f.id + ':' + (f.bild ? 1 : 0)).join(',');
  teile.startFunken.hidden = !liste.length;
  if (sig === startFunkenSig) return;
  startFunkenSig = sig;
  teile.startFunken.replaceChildren(
    el('div', { klasse: 'sfkopf' },
      el('span', { klasse: 'sflbl' }, symbol('funken'), 'Zuletzt gesammelt'),
      n > liste.length ? el('button', { type: 'button', klasse: 'sfalle', text: 'Alle ' + n, klick: (e) => funkenMenue(e) }) : null),
    el('div', { klasse: 'sfreihe' }, ...liste.map((f) => {
      const ziel = f.art === 'link' ? f.ziel : (f.url || f.ziel);
      const vorne = f.art === 'bild'
        ? (f.bild ? el('span', { klasse: 'fvorne fbild' }, el('img', { src: f.bild, alt: '', draggable: 'false' })) : el('span', { klasse: 'fvorne fsym' }, symbol('bild')))
        : f.art === 'link' ? el('span', { klasse: 'fvorne fsym' }, symbol('kette'))
          : el('span', { klasse: 'fvorne fquelle' }, fav({ url: f.url, titel: f.titel, symbol: f.symbol }));
      const text = f.art === 'text' ? '„' + f.text + '“' : (f.text || (f.art === 'bild' ? 'Bild' : host(f.ziel)));
      return el('button', { type: 'button', klasse: 'sfkarte', title: ziel ? 'Öffnen: ' + ziel : '', klick: () => { if (ziel) sende('gehe', { text: ziel }); } },
        vorne, el('span', { klasse: 'sftext' }, el('b', { text: text }), el('small', { text: (host(f.url) || 'Webseite') + ' · ' + vorWann(f.zeit) })));
    })));
}

// Einstellungen › Startseite
let ortSuche = { text: '', liste: null, laeuft: false };
let ortEingabe = '';
window.glimm.bei('orte', (d) => {
  if (!d || d.text !== ortSuche.text) return;
  ortSuche.liste = Array.isArray(d.liste) ? d.liste : [];
  ortSuche.fehler = !Array.isArray(d.liste);
  ortSuche.laeuft = false;
  const k = document.querySelector('.ortwahl');
  if (k) fuelleOrtwahl(k);
});
function fuelleOrtwahl(k) {
  const l = ortSuche.liste;
  k.replaceChildren(...(ortSuche.laeuft ? [el('span', { klasse: 'leise', text: 'Suche …' })]
    : !l ? []
      : ortSuche.fehler ? [el('span', { klasse: 'leise', text: 'Gerade keine Verbindung zur Ortssuche.' })]
        : !l.length ? [el('span', { klasse: 'leise', text: 'Nichts gefunden.' })]
          : l.map((o) => el('button', { type: 'button', klasse: 'fch', klick: () => { ortSuche = { text: '', liste: null, laeuft: false }; ortEingabe = ''; sende('ortSetzen', { ort: o }); } },
            symbol('standort'), el('span', { text: o.name + (o.land ? ' · ' + o.land : '') })))));
}
// Stadtsuche fürs Wetter (Einstellungen und Einrichtung): Feld, „Wieder ungefähr“ und die Treffer als Chips
function ortSucher(s) {
  // Die Einstellungen zeichnen sich bei jeder Änderung neu: Eingabe und Fokus des Suchfelds mitnehmen
  const alt = document.activeElement;
  const hatteFokus = !!(alt && alt.classList && alt.classList.contains('ortfeld'));
  const feld = el('input', { type: 'text', klasse: 'ortfeld', placeholder: 'Stadt suchen', 'aria-label': 'Stadt fürs Wetter suchen', spellcheck: 'false', value: ortEingabe, maxlength: '80' });
  feld.addEventListener('input', () => { ortEingabe = feld.value; });
  if (hatteFokus) requestAnimationFrame(() => { feld.focus(); feld.setSelectionRange(feld.value.length, feld.value.length); });
  const ortForm = el('form', { klasse: 'ortform' }, feld, el('button', { type: 'submit', klasse: 'knopf2', text: 'Suchen' }),
    s.ort ? el('button', { type: 'button', klasse: 'knopf2', text: 'Wieder ungefähr', klick: () => sende('ortSetzen', { auto: true }) }) : null);
  ortForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = feld.value.trim();
    if (t.length < 2) { feld.focus(); return; }
    ortSuche = { text: t, liste: [], laeuft: true };
    fuelleOrtwahl(wahl);
    sende('ortSuchen', { text: t });
  });
  const wahl = el('div', { klasse: 'ortwahl filter' });
  fuelleOrtwahl(wahl);
  return el('div', { klasse: 'ortsucher' }, ortForm, wahl);
}
function karteStartseite(schalter) {
  const s = z.einst.start || {};
  const w = z.wetter;
  const ortText = s.ort ? s.ort.name + (s.ort.land ? ' (' + s.ort.land + ')' : '') : 'Ungefähr' + (w && w.auto && w.ort ? ': ' + w.ort : '');
  const sucher = ortSucher(s);
  return el('section', { klasse: 'ekarte', id: 'karte-startseite' }, el('div', { klasse: 'lbl', text: 'Startseite' }), el('div', { klasse: 'ezeilen' },
    zeile('Uhr und Datum', 'Oben links auf der Startseite.', schalter(s.uhr !== false, 'startTeil', 'Uhr und Datum', { teil: 'uhr' })),
    zeile('Gruß', 'Begrüßt dich passend zur Tageszeit und hat einen kurzen Satz für heute, je nach Tag und Wetter.', schalter(s.gruss !== false, 'startTeil', 'Gruß', { teil: 'gruss' })),
    s.gruss !== false ? zeile('Dein Name', s.name ? 'Glimm sagt „' + begruessung(new Date(), s.name) + '“.' : 'Wenn du magst, begrüßt dich Glimm mit Namen.',
      el('div', { klasse: 'filter' },
        el('button', { klasse: 'knopf2', klick: (e) => frageName(e, 'Wie soll Glimm dich nennen?', s.name || '', 'Speichern', (n) => sende('startName', { name: n })) }, symbol('stift'), s.name ? 'Ändern' : 'Eintragen'),
        s.name ? el('button', { klasse: 'ib klein', 'aria-label': 'Namen entfernen', title: 'Namen entfernen', klick: () => sende('startName', { name: '' }) }, symbol('muell')) : null)) : null,
    zeile('Wetter', 'Oben rechts, von Open-Meteo, ganz ohne Konto. Glimm fragt höchstens alle 30 Minuten nach, und nur, wenn eine Startseite offen ist.', schalter(s.wetter !== false, 'startTeil', 'Wetter', { teil: 'wetter' })),
    s.wetter !== false ? zeile('Ort fürs Wetter', s.ort ? 'Gewählt: ' + ortText + '.' : ortText + '. Ohne eigenen Ort bestimmt Glimm die Stadt grob über deine IP-Adresse (über get.geojs.io).', null) : null,
    s.wetter !== false ? sucher : null,
    zeile('Zuletzt gesammelt', 'Deine drei neuesten Funken unter den Favoriten, ein Klick öffnet sie wieder.', schalter(s.funken !== false, 'startTeil', 'Zuletzt gesammelt', { teil: 'funken' }))));
}

/* ---------- Bühnen ----------
   Eigene Arbeitsbereiche mit eigenem Design, eigenen Apps und Tabs. Die Pille neben „Alle Tabs“
   zeigt die aktuelle Bühne, Klick öffnet die Auswahl. Beim Wechsel baut sich Glimm kurz neu auf. */
let letzteBuehne = '';
const BUEHNEN_VORSCHLAEGE = [['Arbeit', 'nebel', '#7C7CFF'], ['Freizeit', 'pflaume', '#FF7557,#F5C451'], ['Zocken', 'mitternacht', '#8FB8FF,#C9A7FF'], ['Uni', 'sand', '#E8603C'], ['Familie', 'rose', '#FF8FB1']];
function zeichneBuehne() {
  const b = z.bereiche.find((x) => x.id === z.bereich) || z.bereiche[0];
  teile.buehne.hidden = !!z.privat;
  const sig = b.id + '|' + b.name + '|' + b.farbe + '|' + z.bereiche.length;
  if (teile.buehne.dataset.sig === sig) return;
  teile.buehne.dataset.sig = sig;
  teile.buehne.replaceChildren(el('span', { klasse: 'punkt', stil: { background: farbFlaeche(b.farbe) } }), el('span', { klasse: 'bname', text: b.name }), symbol('ab'));
  teile.buehne.setAttribute('aria-label', 'Bühne: ' + b.name);
}
function designName(id) { const d = DESIGNS.find((x) => x[0] === id); return d ? d[1] : 'Eigenes'; }
function buehnenMenue(e) {
  const knoten = el('div', { klasse: 'kmenue buehnenmenue', role: 'menu' },
    el('div', { klasse: 'lbl', text: 'Bühnen' }),
    ...z.bereiche.map((b, i) => el('button', { klasse: 'keintrag bein' + (b.id === z.bereich ? ' an' : ''), role: 'menuitem', klick: () => { schliesseMenue(); if (b.id !== z.bereich) sende('bereich', { id: b.id }); } },
      el('span', { klasse: 'bmini', stil: { background: designFarbe(b) } }, el('i', { stil: { background: farbFlaeche(b.farbe) } })),
      el('span', { klasse: 'gtext' }, el('b', { text: b.name }), el('small', { text: b.tabs + (b.tabs === 1 ? ' Tab' : ' Tabs') + ' · ' + designName(b.design) + (b.eigeneLogins ? ' · eigene Logins' : '') })),
      b.id === z.bereich ? symbol('haken') : el('span', { klasse: 'taste klein', text: i < 9 ? (MAC ? '⌘⌥' : 'Strg+⇧+') + (i + 1) : '' }))),
    el('div', { klasse: 'ktrenner' }),
    z.bereiche.length < 8 ? el('button', { klasse: 'keintrag', role: 'menuitem', klick: (ev) => neueBuehne(ev) }, symbol('plus'), el('span', { text: 'Neue Bühne …' })) : null,
    el('button', { klasse: 'keintrag', role: 'menuitem', klick: () => { schliesseMenue(); springeZu = 'funken'; sende('seite', { name: 'einstellungen' }); } }, symbol('regler'), el('span', { text: 'Bühnen verwalten' })));
  const r = teile.buehne.getBoundingClientRect();
  oeffneSchwebend({ preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 6 }, knoten);
  e.stopPropagation();
}
function designFarbe(b) {
  if (b.design === 'eigen') return b.eigeneFarbe || '#2B3A4A';
  const d = DESIGNS.find((x) => x[0] === b.design);
  return d ? d[2] : '#363034';
}
// Kleines Formular: Name, Design, Akzent, eigene Logins
function neueBuehne(ev) {
  const wahl = { design: z.einst.design || 'daemmerung', farbe: PALETTE[(z.bereiche.length) % PALETTE.length], logins: false };
  const name = el('input', { type: 'text', spellcheck: 'false', placeholder: 'z. B. Arbeit', maxlength: '30', 'aria-label': 'Name der Bühne' });
  const designs = el('div', { klasse: 'bdesigns' });
  const akzente = el('div', { klasse: 'bakzente' });
  const vorschau = el('div', { klasse: 'bvorschau' });
  const zeichneWahl = () => {
    designs.replaceChildren(...DESIGNS.map((d) => el('button', { type: 'button', klasse: 'bdk' + (wahl.design === d[0] ? ' an' : ''), title: d[1], 'aria-label': d[1], stil: { background: d[2] }, klick: () => { wahl.design = d[0]; zeichneWahl(); } }, el('i', { stil: { background: d[4] } }))));
    akzente.replaceChildren(...[...PALETTE, '#FF7557,#F5C451', '#8EDDB0,#8FB8FF', '#C9A7FF,#FF8FB1'].map((f) => el('button', { type: 'button', klasse: 'sw' + (f.includes(',') ? ' zwei' : '') + (wahl.farbe === f ? ' an' : ''), 'aria-label': 'Akzent', stil: { background: farbFlaeche(f) }, klick: () => { wahl.farbe = f; zeichneWahl(); } })));
    const d = DESIGNS.find((x) => x[0] === wahl.design) || DESIGNS[3];
    vorschau.replaceChildren(miniVorschau(d[0], wahl.farbe, layout(), true));
    logins.className = 'tg' + (wahl.logins ? ' an' : '');
    logins.setAttribute('aria-pressed', wahl.logins ? 'true' : 'false');
  };
  const logins = el('button', { type: 'button', klasse: 'tg', 'aria-label': 'Eigene Logins', klick: () => { wahl.logins = !wahl.logins; zeichneWahl(); } });
  const vorschlaege = el('div', { klasse: 'filter' }, ...BUEHNEN_VORSCHLAEGE.filter((v) => !z.bereiche.some((b) => b.name === v[0])).slice(0, 4).map((v) =>
    el('button', { type: 'button', klasse: 'fch', text: v[0], klick: () => { name.value = v[0]; wahl.design = v[1]; wahl.farbe = v[2]; zeichneWahl(); name.focus(); } })));
  const form = el('form', { klasse: 'kmenue kbearb bneu' },
    el('div', { klasse: 'lbl', text: 'Neue Bühne' }),
    el('label', {}, el('span', { text: 'Name' }), name),
    vorschlaege,
    el('div', { klasse: 'bteil' }, el('span', { klasse: 'leise', text: 'Design' }), designs),
    el('div', { klasse: 'bteil' }, el('span', { klasse: 'leise', text: 'Akzent' }), akzente),
    vorschau,
    el('div', { klasse: 'schalterz' }, el('div', { klasse: 'etext' }, el('b', { text: 'Eigene Logins' }), el('span', { klasse: 'leise', text: 'Getrennte Cookies, z. B. für ein zweites Google-Konto. Erweiterungen laufen dann dort nicht.' })), logins),
    el('div', { klasse: 'kknoepfe' },
      el('button', { type: 'button', klasse: 'knopf2', text: 'Abbrechen', klick: () => schliesseMenue() }),
      el('button', { type: 'submit', klasse: 'knopf2 voll' }, symbol('buehne'), 'Aufbauen')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!name.value.trim()) { name.focus(); return; }
    schliesseMenue();
    sende('buehneNeu', { name: name.value.trim(), design: wahl.design, farbe: wahl.farbe, eigeneLogins: wahl.logins });
  });
  zeichneWahl();
  const r = teile.buehne.getBoundingClientRect();
  oeffneSchwebend({ preventDefault() {}, stopPropagation() {}, clientX: r.left - 120, clientY: r.bottom + 6 }, form);
  if (ev) ev.stopPropagation();
  name.focus();
}
// Bühnenwechsel: Vorhang im neuen Design mit dem Namen, dann fallen die Teile im Schnelldurchlauf ein
function spieleUmbau(b) {
  if (!animiert() || laufenderBau) return;
  const nummeriere = (auswahl) => [...document.querySelectorAll(auswahl)].forEach((e, i) => e.style.setProperty('--i', i));
  nummeriere('#apps .heim, #apps .neutab, #apps .appleiste .app, #apps .unten .app');
  nummeriere('.tabs .tab');
  nummeriere('#zeile > *');
  nummeriere('#start .favk');
  const t = z.tabs.find((x) => x.id === z.aktiv);
  const ueber = !!(t && !t.intern && !t.fehler && !t.schlafend && !z.uebersicht);
  if (ueber) sende('ueberlagerung', { an: true });
  // KI-Seite ist eine eigene Ebene über der Oberfläche: während des Umbaus kurz wegnehmen
  const mitKi = document.body.classList.contains('ki-an');
  if (mitKi) sende('kiBau', { an: true });
  const wort = el('h2', {}, ...[...b.name].map((c, j) => el('span', { klasse: 'bauzeichen', text: c, stil: { '--j': j } })));
  const vorhang = el('div', { id: 'umbau' }, el('div', { klasse: 'lbl', text: 'Bühne' }), wort, el('div', { klasse: 'umlinie' }, el('i')));
  document.body.append(vorhang);
  document.body.classList.add('umbau');
  const uhren = [];
  const spaeter = (ms, fn) => uhren.push(setTimeout(fn, ms));
  // Funken, wenn die Teile aufsetzen
  spaeter(900, () => {
    const p = teile.buehne.getBoundingClientRect();
    if (p.width) funken(p.left + 14, p.top + p.height / 2, 10, 30);
  });
  document.querySelectorAll('.tabs .tab').forEach((x, i) => spaeter(1150 + i * 70, () => { const r = x.getBoundingClientRect(); if (r.width && i < 8) funken(r.left + r.width / 2, r.top + r.height / 2, 4, 18); }));
  spaeter(1500, () => {
    const r = document.getElementById('inhalt').getBoundingClientRect();
    for (let i = 0; i < 3; i++) setTimeout(() => funken(r.left + r.width * (0.25 + Math.random() * 0.5), r.top + r.height * (0.2 + Math.random() * 0.3), 8, 46), i * 90);
  });
  const beende = () => {
    if (laufenderBau !== bau) return;
    laufenderBau = null;
    uhren.forEach(clearTimeout);
    document.removeEventListener('mousedown', ueberspringe, true);
    document.removeEventListener('keydown', ueberspringe, true);
    document.body.classList.remove('umbau');
    vorhang.remove();
    if (ueber) sende('ueberlagerung', { an: false });
    if (mitKi) sende('kiBau', { an: false });
  };
  const ueberspringe = (e) => { if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; beende(); };
  const bau = { beende: beende };
  laufenderBau = bau;
  setTimeout(() => { document.addEventListener('mousedown', ueberspringe, true); document.addEventListener('keydown', ueberspringe, true); }, 200);
  spaeter(2300, beende);
}
// Einstellungen: Karten für Funken und Bühnen
function karteFunken(schalter) {
  return karte('Funken',
    zeile('Funken sammeln', 'Text, Bilder und Links von jeder Seite in deine Funken-Leiste legen: Text mit ' + (MAC ? '⌥' : 'Alt') + ' markieren oder markieren und kurz halten, Bilder und Links mit ' + (MAC ? '⌥-Klick' : 'Alt+Klick') + ' oder Rechtsklick. In der Leiste sortierst du sie in Themen, und die KI macht daraus eine Zusammenfassung, eine Einkaufsliste oder einen Vergleich. Jede Bühne hat ihre eigene Sammlung, private Fenster sammeln nie.', schalter(z.einst.funkenAn !== false, 'funkenAn', 'Funken sammeln')),
    z.einst.funkenAn !== false ? zeile('Halten zum Sammeln', 'Text markieren und die Maus kurz still halten: ein kleiner Ring füllt sich, dann ist der Text gesammelt. Mit ' + (MAC ? '⌥' : 'Alt') + ' beim Markieren geht es sofort, auch wenn das hier aus ist.', schalter(z.einst.funkenHalten !== false, 'funkenHalten', 'Halten zum Sammeln')) : null);
}
function karteBuehnen() {
  const reihen = z.bereiche.map((b, i) => {
    const knoepfe = el('div', { klasse: 'filter' },
      b.id === z.bereich ? el('span', { klasse: 'leise', text: 'Gerade hier' }) : el('button', { klasse: 'knopf2', klick: () => sende('bereich', { id: b.id }) }, 'Wechseln'),
      el('button', { klasse: 'ib klein', 'aria-label': 'Umbenennen', title: 'Umbenennen', klick: (e) => frageName(e, 'Bühne umbenennen', b.name, 'Speichern', (n) => sende('buehneName', { id: b.id, name: n })) }, symbol('stift')),
      b.id !== 'privat' && i > 1 ? el('button', { klasse: 'ib klein', 'aria-label': 'Nach oben', title: 'Nach oben', klick: () => sende('buehneSchieben', { id: b.id, richtung: -1 }) }, symbol('hoch')) : null,
      b.id !== 'privat' ? el('button', { klasse: 'knopf2' + (bestaetigung === 'buehne-' + b.id ? ' warn' : ''), title: 'Bühne mit ihren Tabs löschen', klick: () => bestaetigeDann('buehne-' + b.id, () => sende('buehneWeg', { id: b.id })) }, symbol('muell'), bestaetigung === 'buehne-' + b.id ? 'Wirklich?' : '') : null);
    return el('div', { klasse: 'ezeile' },
      el('span', { klasse: 'bmini gross', stil: { background: designFarbe(b) } }, el('i', { stil: { background: farbFlaeche(b.farbe) } })),
      el('div', { klasse: 'etext' }, el('b', { text: b.name }), el('span', { klasse: 'leise', text: b.tabs + (b.tabs === 1 ? ' Tab' : ' Tabs') + ' · Design ' + designName(b.design) + (b.eigeneLogins ? ' · eigene Logins' : ' · gemeinsame Logins') })),
      knoepfe);
  });
  return karte('Bühnen',
    el('div', { klasse: 'leise', text: 'Jede Bühne hat ihr eigenes Design, ihre Akzentfarbe, Apps und Tabs, z. B. „Arbeit“ und „Freizeit“. Design, Akzent und Apps stellst du ein, während du auf der Bühne bist. Wechseln mit der Pille neben „Alle Tabs“ oder ' + (MAC ? '⌘⌥1 bis 9.' : 'Strg+Umschalt+1 bis 9.') }),
    ...reihen,
    z.bereiche.length < 8 ? el('div', { klasse: 'filter' }, el('button', { klasse: 'knopf2 voll', klick: (e) => neueBuehne(e) }, symbol('plus'), 'Neue Bühne')) : null);
}

/* ---------- Rechtsklick-Menü und kleines Bearbeiten-Fenster ----------
   Liegt das Menü über einer Webseite, muss die Seite kurz zur Seite (wie bei den
   Vorschlägen der Adresszeile), sonst läge sie darüber. */
let menue = null;
function schliesseMenue() {
  if (!menue) return;
  const m = menue;
  menue = null;
  // Weich ausblenden: das Menü nimmt keine Klicks mehr an und ist nach der Animation weg
  const k = m.knoten;
  if (animiert() && k.isConnected && k.classList.contains('kmenue')) {
    k.classList.add('geht');
    k.inert = true;
    k.addEventListener('animationend', () => k.remove(), { once: true });
    setTimeout(() => k.remove(), 250);
  } else k.remove();
  document.removeEventListener('mousedown', m.weg, true);
  document.removeEventListener('keydown', m.taste, true);
  window.removeEventListener('blur', m.zu);
  if (m.ueber) sende('ueberlagerung', { an: false });
}
function platziere(knoten, x, y) {
  document.body.append(knoten);
  // offsetWidth statt getBoundingClientRect: das Menü startet leicht verkleinert (Einblende-Animation)
  const r = { width: knoten.offsetWidth, height: knoten.offsetHeight };
  const nx = Math.min(x, window.innerWidth - r.width - 8);
  const ny = y + r.height > window.innerHeight - 8 ? Math.max(8, y - r.height) : y;
  knoten.style.left = Math.max(8, nx) + 'px';
  knoten.style.top = ny + 'px';
}
function ueberKi(knoten) {
  const ki = document.getElementById('ki');
  if (!ki || !document.body.classList.contains('ki-an')) return false;
  const k = ki.getBoundingClientRect();
  if (!k.width || !k.height) return false;
  const x = parseFloat(knoten.style.left) || 0, y = parseFloat(knoten.style.top) || 0;
  return x < k.right && x + knoten.offsetWidth > k.left && y < k.bottom && y + knoten.offsetHeight > k.top;
}
function oeffneSchwebend(e, knoten) {
  e.preventDefault();
  e.stopPropagation();
  schliesseMenue();
  platziere(knoten, e.clientX, e.clientY);
  // Über einer sichtbaren Webseite oder der KI-Seite (beide liegen als eigene Ebene über der Oberfläche)?
  // Dann die Ebene kurz aus dem Weg nehmen, sonst verdeckt sie das Menü
  const t = z.tabs.find((x) => x.id === z.aktiv);
  const ueber = !!(t && !t.intern && !t.fehler && !z.uebersicht) || ueberKi(knoten);
  if (ueber) sende('ueberlagerung', { an: true });
  const m = { knoten: knoten, ueber: ueber };
  m.weg = (ev) => { if (!knoten.contains(ev.target)) schliesseMenue(); };
  m.taste = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); schliesseMenue(); } };
  m.zu = () => schliesseMenue();
  document.addEventListener('mousedown', m.weg, true);
  document.addEventListener('keydown', m.taste, true);
  window.addEventListener('blur', m.zu);
  menue = m;
}
let menueRueckrufe = [];
window.glimm.bei('menue-wahl', (d) => { const f = d && menueRueckrufe[d.id]; menueRueckrufe = []; if (f) f(); });
function zeigeMenue(e, eintraege) {
  const liste = eintraege.filter(Boolean).filter((x, i, a) => x !== '-' || (i > 0 && a[i - 1] !== '-' && i < a.length - 1));
  // Liegt gerade eine Webseite im Fenster, zeichnet die Schwebe das Menü (sonst läge die Seite darüber)
  const t = z.tabs.find((x) => x.id === z.aktiv);
  if (t && !t.intern && !t.fehler && !t.schlafend && !z.uebersicht) {
    e.preventDefault();
    e.stopPropagation();
    schliesseMenue();
    menueRueckrufe = [];
    const punkte = liste.map((x) => {
      if (x === '-') return '-';
      menueRueckrufe.push(x[2]);
      return { id: menueRueckrufe.length - 1, text: x[0], sym: x[1], gefahr: !!x[3], kuerzel: x[4] ? tastenText(x[4]) : '' };
    });
    sende('menue', { x: e.clientX, y: e.clientY, punkte: punkte });
    return;
  }
  const knoten = el('div', { klasse: 'kmenue', role: 'menu' }, ...liste.map((x) => {
    if (x === '-') return el('div', { klasse: 'ktrenner' });
    return el('button', { klasse: 'keintrag' + (x[3] ? ' gefahr' : ''), role: 'menuitem', klick: () => { schliesseMenue(); x[2](); } }, symbol(x[1]), el('span', { text: x[0] }), x[4] ? el('span', { klasse: 'kkuerzel', text: x[4] }) : null);
  }));
  oeffneSchwebend(e, knoten);
  knoten.tabIndex = -1;
  knoten.focus({ preventScroll: true });
  knoten.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    ev.preventDefault();
    const k = [...knoten.querySelectorAll('button')];
    const i = k.indexOf(document.activeElement);
    k[(i + (ev.key === 'ArrowDown' ? 1 : -1) + k.length) % k.length].focus();
  });
}
function bearbeite(e, name, url, fertig) {
  const n = el('input', { type: 'text', value: name, spellcheck: 'false', 'aria-label': 'Name' });
  const u = el('input', { type: 'text', value: url, spellcheck: 'false', 'aria-label': 'Adresse' });
  const form = el('form', { klasse: 'kmenue kbearb' },
    el('div', { klasse: 'lbl', text: 'Bearbeiten' }),
    el('label', {}, el('span', { text: 'Name' }), n),
    el('label', {}, el('span', { text: 'Adresse' }), u),
    el('div', { klasse: 'kknoepfe' },
      el('button', { type: 'button', klasse: 'knopf2', text: 'Abbrechen', klick: () => schliesseMenue() }),
      el('button', { type: 'submit', klasse: 'knopf2 voll', text: 'Speichern' })));
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!n.value.trim()) { n.focus(); return; }
    schliesseMenue();
    fertig(n.value.trim(), u.value.trim());
  });
  oeffneSchwebend(e, form);
  n.focus();
  n.select();
}
