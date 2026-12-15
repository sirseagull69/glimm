// Glimm-Webseite: Funken am Logo, echter Bau-Film aus Glimm, Designs, passender Download.
'use strict';

const RELEASE = 'https://github.com/sirseagull69/glimm/releases/download/aktuell/';
const API = 'https://api.github.com/repos/sirseagull69/glimm/releases/tags/aktuell';
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fenster = document.getElementById('fenster');

// Designs wie in ui/app.css: Name, Bild (bilder/<datei>.jpg), Grundfarbe, Fläche
const DESIGNS = [
  ['Dunkel', 'dunkel', '#17141A', '#2B262F'], ['Dämmerung', 'daemmerung', '#2B2629', '#433C41'],
  ['Schwarz', 'schwarz', '#000000', '#1A1A1D'], ['Graphit', 'graphit', '#1B1C1E', '#303235'],
  ['Mokka', 'mokka', '#1C1511', '#332821'], ['Ozean', 'ozean', '#0F1724', '#213047'],
  ['Wald', 'wald', '#101A15', '#213329'], ['Pflaume', 'pflaume', '#1A1220', '#32233D'],
  ['Mitternacht', 'mitternacht', '#11112A', '#232347'], ['Hell', 'hell', '#FFFFFF', '#E9E3DF'],
  ['Sand', 'sand', '#FBF6EE', '#E6DAC8'], ['Nebel', 'nebel', '#FFFFFF', '#E1E6EE'],
  ['Rosé', 'rose', '#FFF9FA', '#F4E1E6'],
];

/* ---------- Echtes Glimm: Bau-Film ---------- */
const film = document.getElementById('bauFilm');
const nochmal = document.getElementById('nochmal');

function spieleFilm() {
  nochmal.hidden = true;
  film.currentTime = 0;
  film.play().catch(() => { nochmal.hidden = false; });
}
film.addEventListener('ended', () => { nochmal.hidden = false; });
nochmal.onclick = spieleFilm;

// Film starten, sobald das Fenster ins Bild kommt (bei „weniger Bewegung“ bleibt das Endbild stehen)
if (ruhig) nochmal.hidden = false;
else new IntersectionObserver((e, b) => {
  if (e[0].isIntersecting) { b.disconnect(); spieleFilm(); }
}, { threshold: .25 }).observe(fenster);

/* ---------- Baukasten: Design + Aufbau, jedes Bild ein echtes Foto aus Glimm ---------- */
// Dateien: bilder/k/<design>-<tabs o|s><seite l|r><breite k|b>.jpg (test/webseite.js nimmt sie auf)
const liste = document.getElementById('designs-liste');
const bauUnter = document.getElementById('bauUnter');
const designName = document.getElementById('designName');
const bilder = [document.getElementById('bauBildA'), document.getElementById('bauBildB')];
const wahl = { design: 0, tabs: 'o', seite: 'l', breite: 'k' };
let vorne = 0, auftrag = 0;

const datei = (d, w) => 'bilder/k/' + DESIGNS[d][1] + '-' + w.tabs + w.seite + (w.tabs === 's' ? 'k' : w.breite) + '.jpg';
const geladen = new Set();
function vorladen(d, w) { const u = datei(d, w); if (!geladen.has(u)) { geladen.add(u); new Image().src = u; } }
// alle Aufbauten eines Designs vorladen, damit das Umschalten sofort klappt
function vorladenDesign(d) {
  for (const tabs of ['o', 's']) for (const seite of ['l', 'r']) for (const breite of (tabs === 's' ? ['k'] : ['k', 'b'])) vorladen(d, { tabs, seite, breite });
}

function beschreibung() {
  const s = wahl.tabs === 's';
  return DESIGNS[wahl.design][0] + ', Tabs ' + (s ? 'seitlich' : 'oben') + ', Leiste ' + (wahl.seite === 'l' ? 'links' : 'rechts') +
    (s ? '' : wahl.breite === 'b' ? ' mit Namen' : ' mit Symbolen');
}

function zeige() {
  const u = datei(wahl.design, wahl);
  const nr = ++auftrag;
  const neu = new Image();
  neu.onload = () => {
    if (nr !== auftrag) return;
    const hinten = bilder[1 - vorne];
    hinten.src = u;
    hinten.alt = 'Glimm: ' + beschreibung();
    hinten.classList.add('da');
    bilder[vorne].classList.remove('da');
    vorne = 1 - vorne;
  };
  neu.src = u;
  bauUnter.textContent = 'Echtes Bildschirmfoto: ' + beschreibung() + '.';
  designName.textContent = DESIGNS[wahl.design][0];
  // Bei seitlichen Tabs gibt es keine eigene Leistenbreite
  const aus = wahl.tabs === 's';
  document.getElementById('gruppeBreite').classList.toggle('aus', aus);
  const d = DESIGNS[wahl.design];
  document.getElementById('bauBuehne').style.setProperty('--glut', d[3]);
}

DESIGNS.forEach((d, i) => {
  const b = document.createElement('button');
  b.className = 'design';
  b.type = 'button';
  b.title = d[0];
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-label', d[0]);
  b.setAttribute('aria-checked', i === 0);
  b.style.cssText = `--g:${d[2]};--f:${d[3]}`;
  b.innerHTML = '<i></i><span>' + d[0] + '</span>';
  b.onclick = () => { selbstGewaehlt(); waehleDesign(i); };
  b.onpointerenter = () => vorladen(i, wahl);
  liste.appendChild(b);
});
function waehleDesign(i) {
  wahl.design = i;
  liste.querySelectorAll('.design').forEach((b, j) => b.setAttribute('aria-checked', j === i));
  zeige();
  vorladenDesign(i);
}

document.querySelectorAll('.schalter').forEach(gr => {
  const teil = gr.dataset.teil;
  gr.querySelectorAll('button').forEach((k, i) => {
    k.onclick = () => {
      selbstGewaehlt();
      wahl[teil] = k.dataset.wert;
      gr.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === k));
      gr.classList.toggle('rechts', i === 1);
      zeige();
    };
    k.onpointerenter = () => vorladen(wahl.design, { ...wahl, [teil]: k.dataset.wert });
  });
});

// Ohne Klick blättert der Baukasten von selbst durch die Designs; ein Klick übernimmt
let vonSelbst = 0;
function selbstGewaehlt() { clearInterval(vonSelbst); vonSelbst = -1; }
function setzeSchalter(teil, wert) {
  const gr = document.querySelector(`.schalter[data-teil="${teil}"]`);
  wahl[teil] = wert;
  gr.querySelectorAll('button').forEach((x, i) => { x.setAttribute('aria-checked', x.dataset.wert === wert); if (x.dataset.wert === wert) gr.classList.toggle('rechts', i === 1); });
}
document.getElementById('zufall').onclick = () => {
  selbstGewaehlt();
  let d; do { d = Math.floor(Math.random() * DESIGNS.length); } while (d === wahl.design);
  setzeSchalter('tabs', Math.random() < .35 ? 's' : 'o');
  setzeSchalter('seite', Math.random() < .5 ? 'l' : 'r');
  setzeSchalter('breite', Math.random() < .5 ? 'k' : 'b');
  waehleDesign(d);
};
if (!ruhig) new IntersectionObserver((e) => {
  if (vonSelbst === -1) return;
  clearInterval(vonSelbst);
  if (e[0].isIntersecting) vonSelbst = setInterval(() => { if (!document.hidden) waehleDesign((wahl.design + 1) % DESIGNS.length); }, 3200);
}, { threshold: .5 }).observe(document.getElementById('bauFenster'));

// Sobald der Baukasten näher kommt: Aufbauten des Designs + erstes Bild jedes Designs vorladen
new IntersectionObserver((e, b) => {
  if (!e[0].isIntersecting) return;
  b.disconnect();
  vorladenDesign(wahl.design);
  DESIGNS.forEach((d, i) => vorladen(i, wahl));
}, { rootMargin: '600px' }).observe(document.getElementById('bauFenster'));

// ?design=wald wählt gleich ein anderes Design
const gewuenscht = (new URLSearchParams(location.search).get('design') || '').toLowerCase();
const gIndex = DESIGNS.findIndex(d => d[1] === gewuenscht || d[0].toLowerCase() === gewuenscht);
if (gIndex > 0) waehleDesign(gIndex);

/* ---------- Passender Download ---------- */
function system() {
  const p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|Android/i.test(ua)) return 'mobil';
  if (/mac/i.test(p) || /Mac OS X/.test(ua)) return 'mac';
  if (/win/i.test(p) || /Windows/.test(ua)) return 'windows';
  return '';
}
const sys = system();
const haupt = document.getElementById('knopfHaupt');
const hauptText = document.getElementById('knopfHauptText');
const neben = document.getElementById('knopfNeben');
if (sys === 'windows' || sys === 'mac') {
  const win = sys === 'windows';
  haupt.href = RELEASE + (win ? 'Glimm-Setup.exe' : 'Glimm-Mac.dmg');
  hauptText.textContent = win ? 'Für Windows herunterladen' : 'Für Mac herunterladen';
  neben.textContent = win ? 'Auch für Mac' : 'Auch für Windows';
  const karte = document.getElementById(win ? 'dlWindows' : 'dlMac');
  karte.classList.add('empfohlen');
  const m = document.createElement('span');
  m.className = 'marke-empf';
  m.textContent = 'Dein System';
  karte.querySelector('.dl-kopf').appendChild(m);
  if (!win) karte.parentNode.prepend(karte);
} else if (sys === 'mobil') {
  document.getElementById('heldKlein').textContent = 'Glimm gibt es für Windows und Mac. Schick dir den Link einfach an deinen Computer.';
}

// Größen und Stand live aus dem Release „aktuell“ (wenn GitHub antwortet)
fetch(API).then(r => r.ok ? r.json() : null).then(rel => {
  if (!rel) return;
  for (const a of rel.assets || []) {
    document.querySelectorAll(`[data-groesse="${a.name}"]`).forEach(el => {
      el.textContent = Math.round(a.size / 1048576) + ' MB';
    });
  }
  const tag = new Date(rel.published_at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  document.getElementById('stand').textContent = `Kostenlos, ohne Konto. Neueste Version vom ${tag}, danach aktualisiert sich Glimm von selbst.`;
}).catch(() => {});

/* ---------- Kleinkram ---------- */
addEventListener('scroll', () => document.body.classList.toggle('gerollt', scrollY > 8), { passive: true });
if (!ruhig) {
  const beob = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add('da');
    beob.unobserve(el);
    // danach wieder die normalen Hover-Übergänge
    setTimeout(() => { el.classList.remove('zeigen', 'da'); el.style.transitionDelay = ''; }, 1100);
  }), { threshold: .15 });
  document.querySelectorAll('.abschnitt > h2, .abschnitt > .unterzeile, .karte, .bauen, .spot-text, .spot-bild, .ani, .mehr-punkt').forEach((el, i) => {
    el.classList.add('zeigen');
    el.style.transitionDelay = (el.classList.contains('karte') ? (i % 3) * 80 : 0) + 'ms';
    beob.observe(el);
  });
}

/* ---------- Geteilte Ansicht zum Selberziehen ---------- */
(() => {
  const teilen = document.querySelector('.ani-teilen');
  if (!teilen) return;
  const koerper = teilen.querySelector('.m-koerper');
  let ziehen = false, uhr = 0;
  const weiter = () => teilen.classList.remove('selbst');
  const selbst = () => { teilen.classList.add('selbst'); clearTimeout(uhr); uhr = setTimeout(weiter, 5000); };
  const setze = (e) => {
    const r = koerper.getBoundingClientRect();
    const x = Math.min(.82, Math.max(.18, (e.clientX - r.left) / r.width));
    koerper.style.setProperty('--x', (x * 100).toFixed(1) + '%');
  };
  teilen.addEventListener('pointerdown', (e) => { ziehen = true; selbst(); setze(e); try { teilen.setPointerCapture(e.pointerId); } catch (f) {} });
  teilen.addEventListener('pointermove', (e) => { if (ziehen || e.pointerType === 'mouse') { selbst(); setze(e); } });
  const los = () => { ziehen = false; };
  teilen.addEventListener('pointerup', los);
  teilen.addEventListener('pointercancel', los);
  teilen.addEventListener('pointerleave', () => { if (!ziehen) { clearTimeout(uhr); uhr = setTimeout(weiter, 1500); } });
})();

/* ---------- Handy: Link an den PC schicken ---------- */
if (sys === 'mobil') {
  const leiste = document.getElementById('handyLeiste');
  const knopf = document.getElementById('linkTeilen');
  leiste.hidden = false;
  const url = location.origin + location.pathname;
  knopf.onclick = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: 'Glimm', text: 'Glimm für den PC herunterladen', url }); return; }
      await navigator.clipboard.writeText(url);
      knopf.textContent = 'Link kopiert';
    } catch (f) {}
  };
  const zeige = () => leiste.classList.toggle('da', scrollY > innerHeight * .6);
  addEventListener('scroll', zeige, { passive: true });
  zeige();
}

/* ---------- Werbeblocker-Karte: Zähler steigt mit jeder geplatzten Werbung ---------- */
(() => {
  const z = document.getElementById('blockZahl');
  if (!z || ruhig) return;
  let n = 127;
  setTimeout(() => setInterval(() => { if (!document.hidden) z.textContent = ++n; }, 1400), 1400 * .333);
})();

/* ---------- Nur sichtbare Animationen laufen lassen ---------- */
(() => {
  const beob = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('still', !e.isIntersecting)), { rootMargin: '100px' });
  document.querySelectorAll('.bild, .ani, .mini').forEach(el => { el.classList.add('still'); beob.observe(el); });
})();
