// Bilder für die Webseite (webseite/bilder): Bau-Animation filmen + Startseite in allen Designs.
// Wächter außerhalb macht Film/Fotos über Markerdateien (film.start/film.ende, NAME.marke).
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/webseite.js GLIMM_TEST_ZIEL=/tmp/web electron . --no-sandbox
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/web';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const foto = async (n, warte) => { fs.writeFileSync(ziel + '/' + n + '.marke', ''); await w(warte || 1200); };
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
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG'); await w(500); require('electron').app.quit();
  })();
};
