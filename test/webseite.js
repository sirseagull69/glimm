// Bilder für die Webseite (webseite/bilder): Bau-Animation filmen + Startseite in allen Designs und Aufbauten (Baukasten).
// Scharf in doppelter Auflösung: Xvfb 2880x1800, Electron mit --force-device-scale-factor=2, Wächter mit GROESSE=2880x1800.
// Wächter außerhalb macht Film/Fotos über Markerdateien (film.start/film.ende, NAME.marke).
// Für Tabs startet es selbst einen kleinen Webserver (Port 8766) mit test/webseite-seiten.
// Wetter ohne Netz: GLIMM_WETTER_TEST='{"ort":"Berlin","temp":4,"code":3,"tag":true,"max":6,"min":1,"regen":40}'
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/webseite.js GLIMM_TEST_ZIEL=/tmp/web electron . --no-sandbox
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/web';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  // Wartet, bis der Wächter das Foto gemacht hat (er löscht die Markerdatei danach)
  const foto = async (n) => {
    const m = ziel + '/' + n + '.marke';
    fs.writeFileSync(m, '');
    for (let i = 0; i < 100 && fs.existsSync(m); i++) await w(100);
    await w(100);
  };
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
      for (const n of ['rezepte', 'wetter', 'musik', 'nachrichten', 'artikel']) { g.befehl('neuerTab', { url: web(n) }); await w(500); }
      await w(1500);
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
      g.befehl('layout', { schluessel: 'tabs', wert: 'oben' });
      g.befehl('layout', { schluessel: 'breite', wert: 'kompakt' });

    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG'); server.close(); await w(500); require('electron').app.quit();
  })();
};
