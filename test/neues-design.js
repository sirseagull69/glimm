// Fotos fürs neue Design (Vorlage 15.12.): Startseite dunkel + hell, Webseite, Hover.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/neues-design.js GLIMM_TEST_ZIEL=/tmp/fotos electron .
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/fotos';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n) => { const b = await g.fenster().webContents.capturePage(); fs.writeFileSync(ziel + '/' + n + '.png', b.toPNG()); };
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(Number(process.env.GLIMM_WARTE || 11000));
      g.befehl('neuerTab', {}); await w(1200);
      for (const d of (process.env.GLIMM_DESIGNS || 'dunkel,hell').split(',')) {
        g.befehl('design', { wert: d }); await w(900);
        await foto('start-' + d);
        if (process.env.GLIMM_PRUEF) console.log('PRUEF', d, await g.fenster().webContents.executeJavaScript(process.env.GLIMM_PRUEF));
      }
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(500);
    require('electron').app.quit();
  })();
};
