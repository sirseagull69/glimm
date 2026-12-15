// Bilder für die Webseite (webseite/bilder): Bau-Animation filmen + Startseite in allen Designs.
// Wächter außerhalb macht Film/Fotos über Markerdateien (film.start/film.ende, NAME.marke).
// Für Tabs startet es selbst einen kleinen Webserver (Port 8766) mit test/webseite-seiten.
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
    fs.readFile(datei, (f, inhalt) => { if (f) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); a.end(inhalt); });
  }).listen(8766, '127.0.0.1');
  // Hübschere Adressen: start mit --host-resolver-rules="MAP *.test 127.0.0.1:8766" --no-proxy-server
  const web = (n) => 'http://' + ({ artikel: 'grillwissen', rezepte: 'omas-rezepte', wetter: 'wetter-heute', musik: 'lofi-radio', nachrichten: 'der-tag' }[n]) + '.test/' + n + '.html';
  const mausWeg = () => g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: 1430, y: 890 });
  (async () => {
    try {
      await w(2500);
      g.befehl('design', { wert: 'dunkel' });
      for (const [name, url] of [['Spotify', 'https://open.spotify.com']]) {
        g.befehl('appHinzu', { name, url }); await w(150);
      }
      // Maus aus dem Bild, sonst steht ein Hover auf einer Kachel
      g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: 1430, y: 890 });
      await w(1500);
      fs.writeFileSync(ziel + '/film.start', '');
      await w(300);
      await ui("bauGewuenscht = true; window.glimm.sende('eingerichtet'); 1");
      await w(12500);
      fs.writeFileSync(ziel + '/film.ende', '');
      await w(800);
      await ui("document.activeElement && document.activeElement.blur(); 1");
      for (const d of ['dunkel', 'daemmerung', 'schwarz', 'graphit', 'mokka', 'ozean', 'wald', 'pflaume', 'mitternacht', 'hell', 'sand', 'nebel', 'rose']) {
        g.befehl('design', { wert: d });
        g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: 1430, y: 890 }); await w(1500);
        await foto('d-' + d);
      }

      // Features: seitliche Tabs (Baukasten), Claude-Konnektor
      g.befehl('design', { wert: 'dunkel' });
      const start = g.zustand().aktiv;
      for (const n of ['rezepte', 'wetter', 'musik', 'nachrichten', 'artikel']) { g.befehl('neuerTab', { url: web(n) }); await w(500); }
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
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG'); server.close(); await w(500); require('electron').app.quit();
  })();
};
