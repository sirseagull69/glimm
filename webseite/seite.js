// Glimm-Webseite: Funken am Logo, echter Bau-Film aus Glimm, Designs, passender Download.
'use strict';

const RELEASE = 'https://github.com/sirseagull69/glimm/releases/download/aktuell/';
const API = 'https://api.github.com/repos/sirseagull69/glimm/releases/tags/aktuell';
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fenster = document.getElementById('fenster');

// Designs wie in ui/app.css: Name, Bild (bilder/<datei>.jpg), Grundfarbe, Fläche
const DESIGNS = [
  ['Dunkel', 'dunkel', '#151214', '#2A2529'], ['Dämmerung', 'daemmerung', '#2B2629', '#433C41'],
  ['Schwarz', 'schwarz', '#000000', '#1A1A1D'], ['Graphit', 'graphit', '#1B1C1E', '#303235'],
  ['Mokka', 'mokka', '#1C1511', '#332821'], ['Ozean', 'ozean', '#0F1724', '#213047'],
  ['Wald', 'wald', '#101A15', '#213329'], ['Pflaume', 'pflaume', '#1A1220', '#32233D'],
  ['Mitternacht', 'mitternacht', '#11112A', '#232347'], ['Hell', 'hell', '#FFFFFF', '#E9E3DF'],
  ['Sand', 'sand', '#FBF6EE', '#E6DAC8'], ['Nebel', 'nebel', '#FFFFFF', '#E1E6EE'],
  ['Rosé', 'rose', '#FFF9FA', '#F4E1E6'],
];

/* ---------- Funken am Logo ---------- */
// Logo oben: ab und zu steigt ein Funke auf
const heldLogo = document.getElementById('heldLogo');
function aufsteigen() {
  if (ruhig || document.hidden) return;
  const f = document.createElement('span');
  f.className = 'funke';
  heldLogo.appendChild(f);
  const x = 40 + Math.random() * 16, y = 40, s = .5 + Math.random() * .8;
  const dx = (Math.random() - .5) * 60;
  f.animate([
    { transform: `translate(${x}px, ${y}px) scale(${s})`, opacity: 0 },
    { transform: `translate(${x + dx * .3}px, ${y - 30}px) scale(${s})`, opacity: 1, offset: .2 },
    { transform: `translate(${x + dx}px, ${y - 110 - Math.random() * 40}px) scale(${s * .2})`, opacity: 0 },
  ], { duration: 2200 + Math.random() * 1400, easing: 'ease-out' }).onfinish = () => f.remove();
}
setInterval(aufsteigen, 520);

/* ---------- Echtes Glimm: Bau-Film + Designs ---------- */
const film = document.getElementById('bauFilm');
const bild = document.getElementById('designBild');
const nochmal = document.getElementById('nochmal');
const liste = document.getElementById('designs-liste');
const unter = document.getElementById('fensterUnter');
const UNTER_FILM = unter.textContent;

function spieleFilm() {
  bild.classList.remove('da');
  liste.querySelectorAll('.design').forEach((b, i) => b.setAttribute('aria-checked', i === 0));
  nochmal.hidden = true;
  unter.textContent = UNTER_FILM;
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

function zeigeDesign(d, knopf) {
  liste.querySelectorAll('.design').forEach(b => b.setAttribute('aria-checked', b === knopf));
  film.pause();
  nochmal.hidden = false;
  const neu = new Image();
  neu.onload = () => {
    bild.classList.remove('da');
    void bild.offsetWidth;
    bild.src = neu.src;
    bild.alt = 'Glimm im Design ' + d[0];
    unter.textContent = 'Echtes Bildschirmfoto: Glimm im Design „' + d[0] + '“.';
    bild.hidden = false;
    requestAnimationFrame(() => bild.classList.add('da'));
  };
  neu.src = 'bilder/' + d[1] + '.jpg';
}
DESIGNS.forEach((d, i) => {
  const b = document.createElement('button');
  b.className = 'design';
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', i === 0);
  b.innerHTML = `<i style="--g:${d[2]};--f:${d[3]}"></i>${d[0]}`;
  b.onclick = () => {
    const r = fenster.getBoundingClientRect();
    if (r.top < -r.height * .4 || r.top > innerHeight * .6) fenster.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'center' });
    zeigeDesign(d, b);
  };
  liste.appendChild(b);
});
// Bilder im Leerlauf vorladen, damit der Wechsel sofort klappt
addEventListener('load', () => setTimeout(() => DESIGNS.forEach(d => { new Image().src = 'bilder/' + d[1] + '.jpg'; }), 1500));

// ?design=wald zeigt gleich ein anderes Design
const gewuenscht = (new URLSearchParams(location.search).get('design') || '').toLowerCase();
const gIndex = DESIGNS.findIndex(d => d[1] === gewuenscht || d[0].toLowerCase() === gewuenscht);
if (gIndex > 0) zeigeDesign(DESIGNS[gIndex], liste.children[gIndex]);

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
  document.querySelectorAll('.abschnitt > h2, .abschnitt > .unterzeile, .karte, .designs, .spot-text, .spot-bild, .mehr-punkt').forEach((el, i) => {
    el.classList.add('zeigen');
    el.style.transitionDelay = (el.classList.contains('karte') ? (i % 3) * 80 : 0) + 'ms';
    beob.observe(el);
  });
}
