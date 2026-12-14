// Bau-Animation aufnehmen: Einrichtung überspringen und dabei filmen (Wächter macht die Bilder)
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/bau';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  (async () => {
    try {
      await w(2500);
      if (process.env.GLIMM_BREIT) g.befehl('layout', { schluessel: 'breite', wert: 'breit' });
      if (process.env.GLIMM_DESIGN) g.befehl('design', { wert: process.env.GLIMM_DESIGN });
      g.befehl('appHinzu', { name: 'Claude', url: 'https://claude.ai' });
      await w(1500);
      fs.writeFileSync(ziel + '/film.start', '');
      await w(300);
      await ui("bauGewuenscht = true; window.glimm.sende('eingerichtet'); 1");
      await w(12000);
      fs.writeFileSync(ziel + '/film.ende', '');
      await w(500);
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG'); require('electron').app.quit();
  })();
};
