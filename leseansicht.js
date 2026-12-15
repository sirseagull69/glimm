// Leseansicht: macht aus einer Webseite ruhigen Text (Titel, Autor, Absätze, Bilder) ohne Werbung,
// Menüs und Seitenleisten. Das Herausschälen erledigt Mozillas Readability (dieselbe Bibliothek wie
// in Firefox). Sie läuft in einer eigenen, abgeschotteten Welt der Seite (die Seite kommt nicht an sie
// heran und merkt nichts), auf einer Kopie des Dokuments. Gezeichnet wird der Text dann von
// seite-preload.js als Ebene über der Seite – die Seite bleibt darunter unverändert liegen.
const fs = require('fs');
const path = require('path');

const WELT = 1077;   // eigene Welt, nicht die des Preloads (999)
let quelle = null;
function bibliothek() {
  if (quelle) return quelle;
  const ordner = path.dirname(require.resolve('@mozilla/readability/package.json'));
  quelle = fs.readFileSync(path.join(ordner, 'Readability.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ordner, 'Readability-readerable.js'), 'utf8');
  return quelle;
}

async function fuehreAus(wc, rumpf) {
  const code = '(() => { var module = undefined; ' + bibliothek() + '\n' + rumpf + '\n})()';
  return wc.executeJavaScriptInIsolatedWorld(WELT, [{ code: code }]);
}

// Lohnt sich die Leseansicht hier? (Artikel mit genug Text, keine Startseite voller Kacheln)
async function lesbar(wc) {
  try {
    return !!(await fuehreAus(wc, 'return /^https?:$/.test(location.protocol) && document.body ? isProbablyReaderable(document, { minContentLength: 140, minScore: 20 }) : false;'));
  } catch (e) { return false; }
}

// Artikel herausschälen. Liefert { titel, autor, seite, html, worte, sprache } oder null.
async function artikel(wc) {
  try {
    const a = await fuehreAus(wc, `
      if (!document.body) return null;
      const r = new Readability(document.cloneNode(true), { charThreshold: 300, keepClasses: false }).parse();
      if (!r || !r.content) return null;
      const text = String(r.textContent || '');
      return { titel: r.title || document.title, autor: r.byline || '', seite: r.siteName || location.hostname.replace(/^www\\./, ''),
        html: r.content, worte: text.split(/\\s+/).filter(Boolean).length, sprache: r.lang || document.documentElement.lang || '', richtung: r.dir || '' };`);
    if (!a || typeof a.html !== 'string') return null;
    return {
      titel: String(a.titel || '').slice(0, 300), autor: String(a.autor || '').slice(0, 200), seite: String(a.seite || '').slice(0, 100),
      html: a.html.slice(0, 3000000), worte: Number(a.worte) || 0, sprache: String(a.sprache || '').slice(0, 20), richtung: a.richtung === 'rtl' ? 'rtl' : 'ltr'
    };
  } catch (e) { return null; }
}

module.exports = { lesbar, artikel };
