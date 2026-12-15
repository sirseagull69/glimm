// Glimm-Webseite: Bau-Animation der Vorschau, Funken, Designs, passender Download.
'use strict';

const RELEASE = 'https://github.com/sirseagull69/glimm/releases/download/aktuell/';
const API = 'https://api.github.com/repos/sirseagull69/glimm/releases/tags/aktuell';
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fenster = document.getElementById('fenster');

// Gleiche Werte wie die Designs in ui/app.css
const DESIGNS = [
  ['Dunkel', '#151214', '#1E1A1D', '#2A2529', '#342E32', '#3A3338', '#F6F2F4', '#C2B8BD'],
  ['Dämmerung', '#2B2629', '#363034', '#433C41', '#4F474C', '#5A5157', '#FAF7F8', '#D3CACE'],
  ['Schwarz', '#000000', '#0E0E10', '#1A1A1D', '#252528', '#2E2E33', '#F7F7F9', '#B4B4BC'],
  ['Graphit', '#1B1C1E', '#242528', '#303235', '#3B3D41', '#45484D', '#F4F5F7', '#B8BCC3'],
  ['Mokka', '#1C1511', '#261D18', '#332821', '#40332B', '#4A3B31', '#F8F1EC', '#C9B6A8'],
  ['Ozean', '#0F1724', '#172234', '#213047', '#2B3C57', '#36496D', '#F0F5FC', '#B2C0D6'],
  ['Wald', '#101A15', '#17241D', '#213329', '#2B4135', '#36533F', '#F0F7F2', '#B3C8BA'],
  ['Pflaume', '#1A1220', '#24192C', '#32233D', '#3F2D4C', '#4C385B', '#F8F0FB', '#C8B5D4'],
  ['Mitternacht', '#11112A', '#191936', '#232347', '#2E2E58', '#383868', '#F1F1FD', '#B4B4DA'],
  ['Hell', '#FFFFFF', '#F4F0ED', '#E9E3DF', '#DDD5D0', '#D6CEC9', '#1F1A1C', '#5E5459'],
  ['Sand', '#FBF6EE', '#F1E8DA', '#E6DAC8', '#D9CBB5', '#D3C4AE', '#2A2118', '#64553F'],
  ['Nebel', '#FFFFFF', '#EEF1F6', '#E1E6EE', '#D3DAE5', '#CDD5E1', '#171B24', '#525C6E'],
  ['Rosé', '#FFF9FA', '#FBEFF2', '#F4E1E6', '#EBD1D9', '#E6CAD2', '#2A1A20', '#6E5560'],
];
const HELL = new Set(['Hell', 'Sand', 'Nebel', 'Rosé']);

/* ---------- Funken ---------- */
function funken(wo, x, y, anzahl, weite) {
  if (ruhig) return;
  for (let i = 0; i < anzahl; i++) {
    const f = document.createElement('span');
    f.className = 'funke';
    wo.appendChild(f);
    const w = Math.random() * Math.PI * 2;
    const d = weite * (.45 + Math.random() * .7);
    const dx = Math.cos(w) * d, dy = Math.sin(w) * d - weite * .35;
    const s = .6 + Math.random() * .9;
    f.animate([
      { transform: `translate(${x}px, ${y}px) scale(${s})`, opacity: 1 },
      { transform: `translate(${x + dx}px, ${y + dy}px) scale(${s * .3})`, opacity: 0 },
    ], { duration: 650 + Math.random() * 500, easing: 'cubic-bezier(.22, 1, .36, 1)' }).onfinish = () => f.remove();
  }
}
function funkenAn(wo, el, anzahl, weite) {
  const a = wo.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.width) funken(wo, r.left - a.left + r.width / 2, r.top - a.top + r.height / 2, anzahl, weite);
}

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

/* ---------- Bau-Animation der Vorschau ---------- */
const gruss = document.getElementById('gruss');
[...'Wohin heute?'].forEach((z, i) => {
  const s = document.createElement('span');
  s.textContent = z;
  s.style.setProperty('--i', i);
  gruss.appendChild(s);
});
for (const sel of ['.m-tab', '.m-pille', '.m-app', '.m-fav']) {
  fenster.querySelectorAll(sel).forEach((el, i) => el.style.setProperty('--i', i));
}

let bauUhren = [];
function baue() {
  if (ruhig) return;
  bauUhren.forEach(clearTimeout);
  fenster.classList.remove('baut');
  fenster.classList.add('bau');
  void fenster.offsetWidth; // Neustart der Animationen erzwingen
  fenster.classList.add('baut');
  const spaeter = (ms, f) => bauUhren.push(setTimeout(f, ms));
  spaeter(500, () => funkenAn(fenster, fenster.querySelector('.m-tab.an'), 6, 22));
  spaeter(950, () => funkenAn(fenster, fenster.querySelector('.m-heim'), 8, 28));
  spaeter(1650, () => funkenAn(fenster, fenster.querySelector('.m-startflamme'), 14, 48));
  spaeter(2600, () => fenster.querySelectorAll('.m-fav').forEach((f, i) =>
    bauUhren.push(setTimeout(() => funkenAn(fenster, f, 4, 18), i * 85))));
  spaeter(3600, () => fenster.classList.remove('bau', 'baut'));
}

// Erst bauen, wenn die Vorschau zu sehen ist
if (!ruhig) {
  fenster.classList.add('bau');
  new IntersectionObserver((e, b) => {
    if (e[0].isIntersecting) { b.disconnect(); setTimeout(baue, 250); }
  }, { threshold: .35 }).observe(fenster);
}

/* ---------- Designs ---------- */
const liste = document.getElementById('designs-liste');
function setzeDesign(d, knopf) {
  const [name, grund, fl, fl2, fl3, linie, text, leise] = d;
  const st = fenster.style;
  st.setProperty('--m-grund', grund); st.setProperty('--m-flaeche', fl);
  st.setProperty('--m-flaeche2', fl2); st.setProperty('--m-flaeche3', fl3);
  st.setProperty('--m-linie', linie); st.setProperty('--m-text', text); st.setProperty('--m-leise', leise);
  st.setProperty('--m-glut', HELL.has(name) ? .1 : .26);
  fenster.classList.toggle('hell', HELL.has(name));
  liste.querySelectorAll('.design').forEach(b => b.setAttribute('aria-checked', b === knopf));
}
DESIGNS.forEach((d, i) => {
  const b = document.createElement('button');
  b.className = 'design';
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', i === 0);
  b.innerHTML = `<i style="--g:${d[1]};--f:${d[3]}"></i>${d[0]}`;
  b.onclick = () => {
    setzeDesign(d, b);
    const r = fenster.getBoundingClientRect();
    if (r.top < -r.height * .4 || r.top > innerHeight * .6) fenster.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'center' });
    setTimeout(baue, r.top < -r.height * .4 || r.top > innerHeight * .6 ? 450 : 0);
  };
  liste.appendChild(b);
});

// ?design=Wald zeigt die Vorschau gleich in einem anderen Design
const gewuenscht = new URLSearchParams(location.search).get('design');
if (gewuenscht) {
  const i = DESIGNS.findIndex(d => d[0].toLowerCase() === gewuenscht.toLowerCase());
  if (i >= 0) setzeDesign(DESIGNS[i], liste.children[i]);
}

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
  document.querySelectorAll('.abschnitt > h2, .abschnitt > .unterzeile, .karte, .designs').forEach((el, i) => {
    el.classList.add('zeigen');
    el.style.transitionDelay = (el.classList.contains('karte') ? (i % 3) * 80 : 0) + 'ms';
    beob.observe(el);
  });
}
