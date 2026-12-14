// Echte Logos für Apps, Favoriten, Lesezeichen und Verlauf.
// Für jede Seite (Host) sucht Glimm einmal das beste Bild: zuerst die großen Symbole,
// die Seiten fürs Handy anbieten (apple-touch-icon, <link rel="icon" sizes>), dann
// favicon.ico, zuletzt Googles Favicon-Dienst. Gefundene Logos landen verkleinert als
// Daten-URL in userData/logos.json, damit sie sofort und auch offline da sind.
// Besucht man eine Seite, lernt Glimm ihr Favicon aus dem Tab dazu.
const fs = require('fs');
const { nativeImage } = require('electron');

const GROESSE = 64;          // gespeicherte Kantenlänge
const MAX_LOGOS = 600;
const NEU_VERSUCH = 3 * 24 * 3600 * 1000; // ohne Treffer erst nach drei Tagen wieder suchen

function erstelleLogos({ datei, sitzung, gemeldet }) {
  let logos = {};      // host -> { d: Daten-URL, g: Kantenlänge, t: Zeit }
  let fehlschlaege = {}; // host -> Zeit des letzten erfolglosen Versuchs
  try {
    const roh = JSON.parse(fs.readFileSync(datei(), 'utf8'));
    if (roh && typeof roh.logos === 'object') logos = roh.logos;
    if (roh && typeof roh.fehl === 'object') fehlschlaege = roh.fehl;
  } catch (e) { /* noch keine Datei */ }

  let speicherTimer = null;
  function speichere() {
    clearTimeout(speicherTimer);
    speicherTimer = setTimeout(() => {
      const hosts = Object.keys(logos);
      if (hosts.length > MAX_LOGOS) hosts.sort((a, b) => logos[a].t - logos[b].t).slice(0, hosts.length - MAX_LOGOS).forEach((h) => delete logos[h]);
      try { fs.writeFileSync(datei(), JSON.stringify({ logos: logos, fehl: fehlschlaege })); } catch (e) { /* beim nächsten Mal */ }
    }, 800);
  }

  // Bild aus Bytes: Größe bestimmen und auf GROESSE verkleinern. SVG bleibt, wie es ist.
  function alsLogo(puffer, art) {
    if (!puffer || !puffer.length || puffer.length > 400000) return null;
    if (/svg/i.test(art) || /^\s*(<\?xml|<svg)/i.test(puffer.slice(0, 200).toString('utf8'))) {
      if (puffer.length > 60000) return null;
      return { d: 'data:image/svg+xml;base64,' + puffer.toString('base64'), g: 512 };
    }
    let bild = nativeImage.createFromBuffer(puffer);
    if (bild.isEmpty()) {
      // ICO kann nativeImage nicht überall lesen: kleine Dateien roh übernehmen
      if (puffer.length > 60000) return null;
      return { d: 'data:' + (art || 'image/x-icon') + ';base64,' + puffer.toString('base64'), g: 16 };
    }
    const g = Math.min(bild.getSize().width, bild.getSize().height);
    if (g > GROESSE) bild = bild.resize({ width: GROESSE, height: GROESSE, quality: 'best' });
    return { d: bild.toDataURL(), g: g };
  }

  let erreicht = new Set(); // Hosts, von denen überhaupt eine Antwort kam (sonst offline: später nochmal)
  async function lade(ses, url) {
    try {
      const antwort = await ses.fetch(url, { cache: 'default', redirect: 'follow', signal: AbortSignal.timeout(8000) });
      try { erreicht.add(new URL(url).hostname); } catch (e) { /* egal */ }
      if (!antwort.ok) return null;
      const art = (antwort.headers.get('content-type') || '').split(';')[0].trim();
      if (art && !/^image\//i.test(art) && !/octet-stream/i.test(art)) return null;
      return alsLogo(Buffer.from(await antwort.arrayBuffer()), art);
    } catch (e) { return null; }
  }

  // <link rel="icon" …> aus der Startseite lesen, größte zuerst
  async function ausSeite(ses, host) {
    try {
      const antwort = await ses.fetch('https://' + host + '/', { redirect: 'follow', signal: AbortSignal.timeout(8000) });
      if (!antwort.ok) return [];
      const html = (await antwort.text()).slice(0, 300000);
      const basis = antwort.url || 'https://' + host + '/';
      const funde = [];
      for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
        const tag = m[0];
        const rel = (/\brel\s*=\s*["']?([^"'>]+)/i.exec(tag) || [])[1] || '';
        if (!/icon/i.test(rel) || /mask-icon/i.test(rel)) continue;
        const href = (/\bhref\s*=\s*["']?([^"'\s>]+)/i.exec(tag) || [])[1];
        if (!href) continue;
        const sizes = (/\bsizes\s*=\s*["']?([^"'>]+)/i.exec(tag) || [])[1] || '';
        const groesse = /any/i.test(sizes) ? 512 : Math.max(0, ...sizes.split(/\s+/).map((s) => parseInt(s, 10) || 0));
        const wert = groesse || (/apple-touch/i.test(rel) ? 180 : 32);
        try { funde.push({ url: new URL(href.replace(/&amp;/g, '&'), basis).href, wert: wert }); } catch (e) { /* kaputter Link */ }
      }
      return funde.sort((a, b) => b.wert - a.wert).map((f) => f.url).filter((u) => /^(https?|data):/i.test(u));
    } catch (e) { return []; }
  }

  async function suche(host) {
    const ses = sitzung();
    let bestes = null;
    const nimm = (l) => { if (l && (!bestes || l.g > bestes.g)) bestes = l; return bestes && bestes.g >= 48; };
    for (const url of ['https://' + host + '/apple-touch-icon.png', 'https://' + host + '/apple-touch-icon-precomposed.png']) {
      if (nimm(await lade(ses, url))) return bestes;
    }
    for (const url of (await ausSeite(ses, host)).slice(0, 4)) {
      if (url.startsWith('data:')) { const m = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(url); if (m && nimm(alsLogo(Buffer.from(m[3], m[2] ? 'base64' : 'utf8'), m[1]))) return bestes; continue; }
      if (nimm(await lade(ses, url))) return bestes;
    }
    if (!bestes || bestes.g < 32) nimm(await lade(ses, 'https://' + host + '/favicon.ico'));
    // Googles Dienst liefert für Unbekanntes ein 16-px-Standardbild: nur nehmen, wenn es groß ist
    if (!bestes || bestes.g < 32) { const g = await lade(ses, 'https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(host)); if (g && g.g >= 32) nimm(g); }
    return bestes;
  }

  const laufend = new Set();
  const warteschlange = [];
  let aktiv = 0;
  function weiter() {
    while (aktiv < 3 && warteschlange.length) {
      const host = warteschlange.shift();
      aktiv += 1;
      suche(host).then((l) => {
        if (l && (!logos[host] || l.g >= logos[host].g)) { logos[host] = { d: l.d, g: l.g, t: Date.now() }; delete fehlschlaege[host]; gemeldet(); }
        else if (!logos[host] && erreicht.has(host)) fehlschlaege[host] = Date.now();
        erreicht.delete(host);
        speichere();
      }).catch(() => {}).finally(() => { laufend.delete(host); aktiv -= 1; weiter(); });
    }
  }

  function hostVon(url) { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase() : ''; } catch (e) { return ''; } }

  return {
    // Für diese Adressen Logos besorgen (nur, was fehlt oder noch klein ist)
    brauche(urls) {
      for (const url of urls) {
        const host = hostVon(url);
        if (!host || laufend.has(host) || /^(localhost|127\.|\d+\.\d+\.\d+\.\d+$)/.test(host)) continue;
        if (logos[host] && logos[host].g >= 32) continue;
        if (fehlschlaege[host] && Date.now() - fehlschlaege[host] < NEU_VERSUCH) continue;
        laufend.add(host);
        warteschlange.push(host);
      }
      weiter();
    },
    // Favicon aus einem geöffneten Tab übernehmen, wenn es besser ist als das bekannte
    lerne(url, datenUrl) {
      const host = hostVon(url);
      if (!host || !/^data:image\//i.test(String(datenUrl || ''))) return;
      const m = /^data:([^;,]+);base64,(.*)$/.exec(datenUrl);
      if (!m) return;
      const l = alsLogo(Buffer.from(m[2], 'base64'), m[1]);
      if (!l || (logos[host] && logos[host].g >= l.g)) return;
      logos[host] = { d: l.d, g: l.g, t: Date.now() };
      speichere();
      gemeldet();
    },
    // host -> Daten-URL, für die Oberfläche
    alle() {
      const aus = {};
      Object.keys(logos).forEach((h) => { aus[h] = logos[h].d; });
      return aus;
    },
    vergiss() { logos = {}; fehlschlaege = {}; speichere(); gemeldet(); }
  };
}

module.exports = erstelleLogos;
