// Schwebe: durchsichtige Ebene über der Webseite. Zeichnet Rechtsklick-Menü, Download-Feld,
// Abfragen (Erlaubnis, Passwort) und die Suche in der Seite. Positionen kommen in
// Fensterkoordinaten; die Ebene selbst ist nur so groß wie nötig. Deshalb meldet sie,
// wo ihre Teile liegen, und verschiebt sich dann um den Versatz, den Glimm zurückschickt.
'use strict';

// Fehler in der Oberfläche nicht verschlucken: in den lokalen Fehlerbericht (Einstellungen › Über Glimm)
(() => {
  let anzahl = 0;
  const melde = (text) => { if (++anzahl <= 20 && window.glimm) window.glimm.sende('fehlerbericht', { text: 'schwebe.js: ' + String(text).slice(0, 2000) }); };
  window.addEventListener('error', (e) => melde(e.error && e.error.stack ? e.error.stack : (e.message + ' (' + e.filename + ':' + e.lineno + ')')));
  window.addEventListener('unhandledrejection', (e) => melde(e.reason && e.reason.stack ? e.reason.stack : e.reason));
})();
const SYMBOLE = {
  sonne: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  buch: 'M4 5.5c2.7-1 5.3-.8 8 1 2.7-1.8 5.3-2 8-1v13c-2.7-1-5.3-.8-8 1-2.7-1.8-5.3-2-8-1zM12 6.5v13',
  pip: 'M3.5 5.5h17v13h-17zM12.5 12h6v4.5h-6z',
  ki: 'M12 3c.7 4.8 2.6 7 7.5 7.6-4.9.6-6.8 2.8-7.5 7.6-.7-4.8-2.6-7-7.5-7.6C9.4 10 11.3 7.8 12 3zM19 15.5c.3 1.6.9 2.3 2.4 2.5-1.5.2-2.1.9-2.4 2.5-.3-1.6-.9-2.3-2.4-2.5 1.5-.2 2.1-.9 2.4-2.5z',
  zettel: 'M6 3h9l4 4v14H6zM9 11h7M9 14.5h7M9 18h4',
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
  vor: 'M9 6l6 6-6 6',
  neu: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4',
  x: 'M6 6l12 12M18 6L6 18',
  stift: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  fenster2: 'M4 6h16v12H4zM4 9h16',
  tabneu: 'M4 7h7l2-2h7v14H4zM12 10v6M9 13h6',
  teilen: 'M3.5 5.5h7.5v13H3.5zM13 5.5h7.5v13H13z',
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
  datei: 'M6 3h9l4 4v14H6zM15 3v4h4',
  pause: 'M8 5v14M16 5v14',
  play: 'M8 5l11 7-11 7z',
  muell: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  pfeil: 'M5 12h14M13 6l6 6-6 6',
  haken: 'M5 12.5l4.5 4.5L19 7.5',
  stern: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.5-.8z',
  funke: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  nadel: 'M9 4h6M10 4v5.5L7 14h10l-3-4.5V4M12 14v6',
  regler: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  griff: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  hoch: 'M6 15l6-6 6 6',
  ab: 'M6 9l6 6 6-6'
};
const FLAMME = 'M32 4C36 14 50 22 50 38C50 50 42 60 32 60C22 60 14 50 14 38C14 30 18 25 22 20C23 26 26 28 28 28C27 18 28 10 32 4Z';
const sende = (t, d) => window.glimm.sende(t, d);
const buehne = document.getElementById('buehne');
let stand = null;
let versatz = { x: 0, y: 0 };
let letzteRahmen = '';
let sucheNr = -1;

function el(tag, p, ...kinder) {
  const e = document.createElement(tag);
  Object.entries(p || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === false) return;
    if (k === 'klasse') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'klick') e.addEventListener('click', v);
    else if (k === 'stil') Object.keys(v).forEach((s) => e.style.setProperty(s.replace(/[A-Z]/g, (b) => '-' + b.toLowerCase()), v[s]));
    else e.setAttribute(k, v === true ? '' : v);
  });
  kinder.flat().forEach((k) => { if (k !== null && k !== undefined && k !== false) e.append(k); });
  return e;
}
function symbol(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'ic');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', SYMBOLE[name] || SYMBOLE.frage);
  s.append(p);
  return s;
}
function groesse(b) {
  if (!b) return '';
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
  if (b < 1073741824) return (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
  return (b / 1073741824).toFixed(2).replace('.', ',') + ' GB';
}

// Gleiche Farben wie das Fenster
const DESIGNS = ['hell', 'sand', 'nebel', 'daemmerung', 'dunkel', 'schwarz', 'ozean', 'wald', 'pflaume', 'rose', 'graphit', 'mokka', 'mitternacht', 'eigen'];
function hell(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const k = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2] > 0.18;
}
function thema(t) {
  const b = document.body;
  DESIGNS.forEach((d) => b.classList.toggle('d-' + d, t.design === d));
  const [a, a2] = String(t.farbe || '#FF7557').split(',');
  document.documentElement.style.setProperty('--a', a);
  document.documentElement.style.setProperty('--a2', a2 || a);
  const eg = t.eigeneFarbe || '#2B3A4A';
  b.classList.toggle('eg-hell', hell(eg));
  document.documentElement.style.setProperty('--eg', eg);
  document.documentElement.style.setProperty('--egt', hell(eg) ? '#1C1719' : '#F7F3F5');
  b.classList.toggle('privat', !!t.privat);
  b.classList.toggle('ruhig', t.animationen === 'aus');
}

/* ---------- Teile ---------- */

function menue(m) {
  const knoten = el('div', { klasse: 'kmenue s-teil', role: 'menu', stil: { left: m.x + 'px', top: m.y + 'px' } },
    m.punkte.map((p) => {
      if (p === '-') return el('div', { klasse: 'ktrenner' });
      const b = el('button', { klasse: 'keintrag' + (p.gefahr ? ' gefahr' : ''), role: 'menuitem', disabled: p.aus || null },
        symbol(p.sym), el('span', { text: p.text }), p.kuerzel ? el('kbd', { text: p.kuerzel }) : null);
      b.addEventListener('click', () => sende('menueWahl', { id: p.id }));
      return b;
    }));
  return knoten;
}

function frage(f, s) {
  // Mit Titel (z. B. Passkeys): Aufbau wie der Tipp – Titel fett, Text leise darunter
  const text = f.titel
    ? el('span', { klasse: 'stipp-text' }, el('b', { text: f.titel }), el('span', { klasse: 'sf-text', text: f.text }))
    : el('span', { klasse: 'sf-text', text: f.text });
  // Mehrere Konten: jede Zeile meldet direkt mit diesem Konto an
  const konten = f.konten && f.konten.length
    ? el('div', { klasse: 'sf-konten', role: 'listbox', 'aria-label': 'Konto wählen' }, ...f.konten.map((k, i) =>
      el('button', { klasse: 'keintrag sf-konto', role: 'option', klick: () => sende('frage', { ja: true, wahl: i }) },
        el('span', { klasse: 'sf-bild', text: (String(k.name || '?').trim()[0] || '?').toUpperCase() }),
        el('span', { klasse: 'sf-konto-text' }, el('b', { text: k.name }), el('small', { text: k.sub || '' })),
        symbol('pfeil'))))
    : null;
  return el('div', { klasse: 'sfeld sfrage s-teil' + (f.titel ? ' smit-titel' : ''), role: 'alertdialog', 'aria-label': f.titel || f.text, stil: { left: (s.x + 14) + 'px', top: (s.y + 10) + 'px' } },
    el('div', { klasse: 'sf-kopf' }, el('span', { klasse: 'sf-sym' }, symbol(f.art === 'frage' ? 'frage' : f.art)), text),
    konten,
    el('div', { klasse: 'sf-knoepfe' },
      f.extra ? el('button', { klasse: 'stipp-nie sf-extra', text: f.extra, klick: () => sende('frage', { ja: false, extra: true }) }) : null,
      f.nein ? el('button', { klasse: 'knopf2', text: f.nein, klick: () => sende('frage', { ja: false }) }) : null,
      konten ? null : el('button', { klasse: 'knopf2 voll', text: f.ja, klick: () => sende('frage', { ja: true }) })));
}

function suche(su, s) {
  const eingabe = el('input', { type: 'text', placeholder: 'Auf der Seite suchen', spellcheck: 'false', 'aria-label': 'Auf der Seite suchen' });
  eingabe.value = su.text || '';
  eingabe.addEventListener('input', () => sende('finden', { text: eingabe.value }));
  eingabe.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); sende('finden', { text: eingabe.value, weiter: true, richtung: e.shiftKey ? -1 : 1 }); }
    if (e.key === 'Escape') { e.preventDefault(); sende('sucheZu'); }
  });
  const zahl = el('span', { klasse: 'sz-zahl' + (su.text && !su.treffer ? ' nix' : ''), text: su.text ? (su.treffer ? su.aktiv + '/' + su.treffer : '0/0') : '' });
  const knopf = (sym, name, fn) => el('button', { klasse: 'ib klein', 'aria-label': name, title: name, klick: fn }, symbol(sym));
  const feld = el('div', { klasse: 'sfind adr s-teil', stil: { left: (s.x + s.b - 360 - 14) + 'px', top: (s.y + 10) + 'px' } },
    symbol('lupe'), eingabe, zahl,
    knopf('hoch', 'Vorheriger Treffer (Umschalt+Enter)', () => sende('finden', { text: eingabe.value, weiter: true, richtung: -1 })),
    knopf('ab', 'Nächster Treffer (Enter)', () => sende('finden', { text: eingabe.value, weiter: true, richtung: 1 })),
    knopf('x', 'Schließen (Esc)', () => sende('sucheZu')));
  feld.__eingabe = eingabe;
  return feld;
}

function downloads(liste, s) {
  return el('div', { klasse: 'sfeld sdl karte s-teil', stil: { left: (s.x + s.b - 340 - 14) + 'px', top: (s.y + (stand.suche ? 64 : 10)) + 'px' } },
    el('div', { klasse: 'sdl-kopf' }, el('span', { klasse: 'lbl', text: 'Downloads' }),
      el('button', { klasse: 'ib klein', 'aria-label': 'Schließen', title: 'Schließen', klick: () => sende('dlPopZu') }, symbol('x'))),
    liste.map((d) => {
      const fertig = d.zustand === 'fertig';
      const anteil = d.gesamt ? Math.min(100, Math.round((d.empfangen / d.gesamt) * 100)) : (fertig ? 100 : 30);
      const info = fertig ? groesse(d.gesamt || d.empfangen) + ' · fertig'
        : d.zustand === 'laeuft' ? groesse(d.empfangen) + (d.gesamt ? ' von ' + groesse(d.gesamt) : '')
        : d.zustand === 'pause' ? 'Pausiert' : d.zustand === 'abgebrochen' ? 'Abgebrochen' : 'Fehlgeschlagen';
      return el('div', { klasse: 'sdl-eintrag' },
        el('span', { klasse: 'sdl-sym' + (fertig ? ' fertig' : '') }, symbol(fertig ? 'haken' : 'runter')),
        el('div', { klasse: 'sdl-text' },
          el('b', { text: d.name }),
          el('div', { klasse: 'sdl-balken' + (d.gesamt ? '' : ' unbestimmt') }, el('i', { stil: { '--anteil': anteil / 100 } })),
          el('span', { klasse: 'leise', text: info }),
          fertig ? el('div', { klasse: 'sdl-knoepfe' },
            el('button', { klasse: 'knopf2 voll', text: 'Öffnen', klick: () => sende('dl', { id: d.id, was: 'oeffnen' }) }),
            el('button', { klasse: 'knopf2', text: 'Im Ordner zeigen', klick: () => sende('dl', { id: d.id, was: 'zeigen' }) }))
            : (d.zustand === 'laeuft' || d.zustand === 'pause') ? el('div', { klasse: 'sdl-knoepfe' },
              el('button', { klasse: 'knopf2', text: 'Abbrechen', klick: () => sende('dl', { id: d.id, was: 'abbrechen' }) })) : null));
    }));
}

// Tipp „Probier mal …“: Karte unten rechts über der Seite, gebaut wie die Abfrage (.sfrage)
function tipp(t, s) {
  const breite = 380;
  return el('div', { klasse: 'sfeld sfrage stipp s-teil', role: 'status', 'aria-live': 'polite', stil: { left: (s.x + s.b - breite - 16) + 'px', top: (s.y + s.h - 16) + 'px' } },
    el('div', { klasse: 'sf-kopf' }, el('span', { klasse: 'sf-sym' }, symbol(t.sym)),
      el('div', { klasse: 'stipp-text' }, el('small', { text: 'Probier mal' }), el('b', { text: t.titel }), el('span', { klasse: 'sf-text', text: t.text })),
      el('button', { klasse: 'ib klein stipp-zu', 'aria-label': 'Später', title: 'Später', klick: () => sende('tipp', { was: 'spaeter' }) }, symbol('x'))),
    el('div', { klasse: 'sf-knoepfe' },
      el('button', { klasse: 'stipp-nie', text: 'Keine Tipps mehr', klick: () => sende('tipp', { was: 'nie' }) }),
      el('button', { klasse: 'knopf2', text: 'Später', klick: () => sende('tipp', { was: 'spaeter' }) }),
      el('button', { klasse: 'knopf2 voll', text: t.knopf, klick: () => sende('tipp', { was: 'ja' }) })));
}

/* ---------- Zeichnen und Rahmen melden ---------- */

function zeichne() {
  if (!stand) return;
  thema(stand.thema);
  const s = stand.seite;
  const fokusAlt = document.activeElement && document.activeElement.tagName === 'INPUT' ? document.activeElement : null;
  const alterText = fokusAlt ? fokusAlt.value : null;
  // Menü geht zu: ein Abbild blendet weich aus, erst danach meldet die Ebene ihre Rahmen
  const altesMenue = !stand.menue && !document.body.classList.contains('ruhig') ? buehne.querySelector('.kmenue:not(.geht)') : null;
  buehne.replaceChildren();
  buehne.classList.toggle('modal', !!stand.menue);
  let feld = null;
  if (stand.suche) { feld = suche(stand.suche, s); buehne.append(feld); }
  if (stand.frage) buehne.append(frage(stand.frage, s));
  if (stand.downloads && stand.downloads.length) buehne.append(downloads(stand.downloads, s));
  if (stand.tipp) {
    const k = tipp(stand.tipp, s);
    // gleicher Tipp wie eben: nicht noch einmal hereinschweben lassen
    if (tippZuletzt === stand.tipp.id) k.classList.add('steht');
    tippZuletzt = stand.tipp.id;
    buehne.append(k);
    k.style.top = (parseFloat(k.style.top) - k.offsetHeight) + 'px';
  } else tippZuletzt = '';
  if (stand.menue) buehne.append(menue(stand.menue));
  // Menü im Fenster halten
  const m = buehne.querySelector('.kmenue');
  if (m) {
    const r = m.getBoundingClientRect();
    const x = parseFloat(m.style.left), y = parseFloat(m.style.top);
    if (x + r.width > s.fb - 8) m.style.left = Math.max(8, x - r.width) + 'px';
    if (y + r.height > s.fh - 8) m.style.top = Math.max(8, y - r.height) + 'px';
    // Fokus aufs Menü selbst (nicht auf den ersten Eintrag), Pfeiltasten wählen dann aus
    m.tabIndex = -1;
    setTimeout(() => m.focus({ preventScroll: true }), 0);
  }
  if (feld) {
    if (stand.suche.nr !== sucheNr || fokusAlt) {
      sucheNr = stand.suche.nr;
      if (alterText !== null) feld.__eingabe.value = alterText;
      setTimeout(() => { feld.__eingabe.focus(); if (alterText === null) feld.__eingabe.select(); }, 0);
    }
  }
  if (altesMenue) {
    altesMenue.classList.remove('s-teil');
    altesMenue.classList.add('geht');
    altesMenue.inert = true;
    buehne.append(altesMenue);
    clearTimeout(gehTimer);
    gehTimer = setTimeout(() => { altesMenue.remove(); meldeRahmen(); }, 130);
    return;
  }
  meldeRahmen();
}
let gehTimer = null;
let tippZuletzt = '';

function meldeRahmen() {
  // Maße ohne Transform (sonst wird ein Teil, das gerade hereinschwebt, oben abgeschnitten)
  const rects = [...buehne.querySelectorAll('.s-teil')].map((t) => ({ x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }));
  const sig = JSON.stringify([rects.map((r) => [Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)]), !!stand.menue]);
  if (sig === letzteRahmen) return;
  letzteRahmen = sig;
  sende('schwebeRahmen', { rects: rects, modal: !!stand.menue });
}

window.glimm.bei('schwebe', (d) => { stand = d; zeichne(); });
window.glimm.bei('schwebe-versatz', (v) => {
  versatz = v;
  buehne.style.transform = 'translate(' + (-v.x) + 'px, ' + (-v.y) + 'px)';
});

// Klick neben das Menü schließt es; Esc auch
buehne.addEventListener('mousedown', (e) => { if (stand && stand.menue && e.target === buehne) sende('menueZu'); });
document.addEventListener('contextmenu', (e) => { e.preventDefault(); if (stand && stand.menue && e.target === buehne) sende('menueZu'); });
document.addEventListener('keydown', (e) => {
  if (!stand || !stand.menue) return;
  if (e.key === 'Escape') { e.preventDefault(); sende('menueZu'); return; }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const k = [...buehne.querySelectorAll('.keintrag:not([disabled])')];
  const i = k.indexOf(document.activeElement);
  k[(i + (e.key === 'ArrowDown' ? 1 : -1) + k.length) % k.length].focus();
});
window.addEventListener('blur', () => { if (stand && stand.menue) sende('menueZu'); });
new ResizeObserver(() => { if (stand) meldeRahmen(); }).observe(buehne);
