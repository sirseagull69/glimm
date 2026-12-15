// Fotos fürs neue Design, Teil 2: Webseite, Einstellungen, Leiste mit Namen, Tabs seitlich, Alle Tabs.
// Fotografiert den ganzen Bildschirm (Xvfb) mit ImageMagick import, damit die Webseite mit drauf ist.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/neues-design-2.js GLIMM_TEST_ZIEL=/tmp/fotos electron .
module.exports = function (g) {
  const { execSync } = require('child_process');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/fotos';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n) => { await w(900); execSync('import -window root ' + ziel + '/' + n + '.png'); };
  (async () => {
    try {
      await w(2000);
      g.fenster().maximize(); await w(500);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(11000);
      const d = process.env.GLIMM_DESIGN || 'dunkel';
      g.befehl('design', { wert: d }); await w(400);
      g.befehl('gehe', { text: 'http://127.0.0.1:8765/seite.html' }); await w(1500);
      await foto(d + '-webseite');
      g.befehl('ki', { an: true }); await w(1500); await foto(d + '-ki');
      g.befehl('ki', { an: false }); await w(500);
      g.befehl('seite', { name: 'einstellungen' }); await foto(d + '-einstellungen');
      g.befehl('uebersicht', { an: true }); await foto(d + '-alletabs');
      g.befehl('uebersicht', { an: false }); await w(300);
      g.befehl('neuerTab', {}); await w(600);
      g.befehl('layout', { schluessel: 'breite', wert: 'breit' }); await foto(d + '-breit');
      g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' }); await foto(d + '-seitlich');
      g.befehl('layout', { schluessel: 'seite', wert: 'rechts' }); await foto(d + '-seitlich-rechts');
      g.befehl('layoutZurueck'); await w(400);
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(500);
    require('electron').app.quit();
  })();
};
