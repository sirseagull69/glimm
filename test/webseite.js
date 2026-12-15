// Bilder für die Webseite (webseite/bilder): Bau-Animation filmen + Startseite in allen Designs.
// Wächter außerhalb macht Film/Fotos über Markerdateien (film.start/film.ende, NAME.marke).
// Für Tabs startet es selbst einen kleinen Webserver (Port 8766) mit test/webseite-seiten.
// Wetter ohne Netz: GLIMM_WETTER_TEST='{"ort":"Berlin","temp":4,"code":3,"tag":true,"max":6,"min":1,"regen":40}'
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/webseite.js GLIMM_TEST_ZIEL=/tmp/web electron . --no-sandbox
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/web';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const foto = async (n, warte) => { fs.writeFileSync(ziel + '/' + n + '.marke', ''); await w(warte || 1200); };
  const http = require('http');
  const path = require('path');
  const ordner = path.join(__dirname, 'webseite-seiten');
  const server = http.createServer((q, a) => {
    const datei = path.join(ordner, path.basename(q.url.split('?')[0]) || 'artikel.html');
    fs.readFile(datei, (f, inhalt) => { if (f) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'Content-Type': datei.endsWith('.jpg') ? 'image/jpeg' : 'text/html; charset=utf-8' }); a.end(inhalt); });
  }).listen(8766, '127.0.0.1');
  // Hübschere Adressen: start mit --host-resolver-rules="MAP *.test 127.0.0.1:8766" --no-proxy-server
  const web = (n) => 'http://' + ({ artikel: 'grillwissen', rezept: 'omas-kueche', rezepte: 'omas-rezepte', wetter: 'wetter-heute', musik: 'lofi-radio', nachrichten: 'der-tag' }[n]) + '.test/' + n + '.html';
  const mausWeg = () => g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: 1430, y: 890 });
  (async () => {
    try {
      await w(2500);
      g.befehl('design', { wert: 'dunkel' });
      for (const [name, url] of [['Spotify', 'https://open.spotify.com']]) {
        g.befehl('appHinzu', { name, url }); await w(150);
      }
      // Ein paar Funken für die Startseite (zuletzt gesammelt), Seiten aus test/webseite-seiten
      const bb = g.zustand().bereich, jetzt = Date.now();
      g.funken().unshift(
        { id: 9001, art: 'text', text: 'Für 4 Pfannkuchen: 250 g Mehl, 3 Eier, 400 ml Milch, eine Prise Salz', ziel: '', url: web('rezept'), titel: 'Omas Pfannkuchen', symbol: '', bild: '', bereich: bb, zeit: jetzt - 3 * 60000 },
        { id: 9002, art: 'link', text: 'Glut richtig halten – so bleibt der Grill heiß', ziel: web('artikel'), url: web('artikel'), titel: '', symbol: '', bild: '', bereich: bb, zeit: jetzt - 45 * 60000 },
        { id: 9003, art: 'text', text: 'Lo-Fi zum Arbeiten: der Sender für ruhige Vormittage', ziel: '', url: web('musik'), titel: '', symbol: '', bild: '', bereich: bb, zeit: jetzt - 3 * 3600000 });
      g.befehl('funkenHolen');
      // Maus aus dem Bild, sonst steht ein Hover auf einer Kachel
      g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: 1430, y: 890 });
      await w(1500);
      fs.writeFileSync(ziel + '/film.start', '');
      await w(300);
      await ui("bauGewuenscht = true; window.glimm.sende('eingerichtet'); 1");
      await w(Number(process.env.GLIMM_FILM_MS) || 14500);
      fs.writeFileSync(ziel + '/film.ende', '');
      await w(800);
      await ui("document.activeElement && document.activeElement.blur(); 1");
      // Ein paar Tabs öffnen, Startseite bleibt vorne – dann jedes Design in jedem Aufbau (Baukasten auf der Webseite)
      const start = g.zustand().aktiv;
      const tabId = {};
      for (const n of ['rezepte', 'wetter', 'musik', 'nachrichten', 'artikel']) { g.befehl('neuerTab', { url: web(n) }); await w(500); tabId[n] = g.zustand().aktiv; }
      await w(1500);
      const artikelTab = g.zustand().aktiv;
      g.befehl('waehle', { id: start }); await w(500);
      const AUFBAU = [['o', 'l', 'k'], ['o', 'l', 'b'], ['o', 'r', 'k'], ['o', 'r', 'b'], ['s', 'l', 'k'], ['s', 'r', 'k']];
      const nurDesign = process.env.GLIMM_DESIGNS ? process.env.GLIMM_DESIGNS.split(',') : null;
      for (const d of nurDesign || ['dunkel', 'daemmerung', 'schwarz', 'graphit', 'mokka', 'ozean', 'wald', 'pflaume', 'mitternacht', 'hell', 'sand', 'nebel', 'rose']) {
        g.befehl('design', { wert: d }); await w(900);
        for (const [t, s, b] of AUFBAU) {
          g.befehl('layout', { schluessel: 'tabs', wert: t === 'o' ? 'oben' : 'seitlich' });
          g.befehl('layout', { schluessel: 'seite', wert: s === 'l' ? 'links' : 'rechts' });
          g.befehl('layout', { schluessel: 'breite', wert: b === 'k' ? 'kompakt' : 'breit' });
          mausWeg(); await w(700);
          await foto('k-' + d + '-' + t + s + b);
        }
      }
      g.befehl('layout', { schluessel: 'seite', wert: 'links' });

      // Features: seitliche Tabs (Baukasten), Claude-Konnektor
      g.befehl('design', { wert: 'dunkel' });
      g.befehl('waehle', { id: artikelTab });
      await w(1500);
      g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' });
      g.befehl('layout', { schluessel: 'breite', wert: 'breit' });
      mausWeg(); await w(1500);
      await foto('f-seitlich');
      g.befehl('layout', { schluessel: 'tabs', wert: 'oben' });
      g.befehl('layout', { schluessel: 'breite', wert: 'kompakt' }); await w(800);
      g.befehl('waehle', { id: start }); await w(300);
      g.befehl('konnektor'); await w(300);
      g.befehl('seite', { name: 'einstellungen' }); await w(1200);
      console.log('Konnektor-Karte:', await ui("(() => { const k = [...document.querySelectorAll('.ekarte .lbl')].find((x) => x.textContent.trim() === 'Claude-Konnektor'); if (k) k.parentNode.scrollIntoView({ block: 'center' }); return !!k; })()"));
      mausWeg(); await w(900);
      await foto('f-konnektor');

      // Geteilte Ansicht: Grill-Artikel links, Rezepte rechts in einem Tab
      g.befehl('teilen', { id: tabId.rezepte, mit: tabId.artikel }); await w(1500);
      mausWeg(); await w(500);
      await foto('f-geteilt');
      g.befehl('teilenAuf', { id: tabId.rezepte }); await w(600);

      // Funken: Text markieren (Blase), Bild und Link per Alt+Klick, dann die Sammlung öffnen
      const klick = async (wc, x, y, mod) => {
        const m = mod ? [mod] : [];
        wc.sendInputEvent({ type: 'mouseMove', x, y, modifiers: m });
        wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1, modifiers: m });
        await w(40);
        wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1, modifiers: m });
      };
      g.befehl('neuerTab', { url: web('rezept') }); await w(2500);
      const wc = g.tabWc();
      const r = await wc.executeJavaScript("(() => { const r = document.getElementById('zutaten').getBoundingClientRect(); return { l: r.left, t: r.top, b: r.bottom, w: r.width }; })()");
      const sx = Math.round(r.l + 2), sy = Math.round(r.t + 12), ex = Math.round(r.l + r.w - 30), ey = Math.round(r.b - 10);
      wc.sendInputEvent({ type: 'mouseMove', x: sx, y: sy });
      wc.sendInputEvent({ type: 'mouseDown', x: sx, y: sy, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 8; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(sx + (ex - sx) * i / 8), y: Math.round(sy + (ey - sy) * i / 8), button: 'left', modifiers: ['leftButtonDown'] }); await w(25); }
      wc.sendInputEvent({ type: 'mouseUp', x: ex, y: ey, button: 'left', clickCount: 1 });
      await w(700);
      await foto('f-blase');
      const sel = await wc.executeJavaScript("(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width }; })()");
      await klick(wc, Math.round(sel.l + sel.w / 2), Math.round(sel.t - 27)); await w(900);
      const b = await wc.executeJavaScript("(() => { const r = document.getElementById('bild').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()");
      await klick(wc, Math.round(b.x), Math.round(b.y), 'alt'); await w(1500);
      const l = await wc.executeJavaScript("(() => { const r = document.getElementById('link').getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; })()");
      await klick(wc, Math.round(l.x), Math.round(l.y), 'alt'); await w(900);
      g.funkeSammeln({ art: 'text', text: 'Einkauf extra: 500 g Blaubeeren und 1 Becher Schmand' }); await w(500);
      console.log('Funken gesammelt:', g.funken().length);
      await ui('teile.funkenK.click(); 1'); mausWeg(); await w(1200);
      await foto('f-funken');
      await ui('schliesseMenue(); 1');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG'); server.close(); await w(500); require('electron').app.quit();
  })();
};
