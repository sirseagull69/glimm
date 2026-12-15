// Bau-Animation aufnehmen: Einrichtung überspringen und dabei filmen (Wächter macht die Bilder)
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/bau';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  (async () => {
    try {
      await w(2500);
      if (process.env.GLIMM_TABS) g.befehl('layout', { schluessel: 'tabs', wert: process.env.GLIMM_TABS });
      if (process.env.GLIMM_SEITE) g.befehl('layout', { schluessel: 'seite', wert: process.env.GLIMM_SEITE });
      if (process.env.GLIMM_FARBE) g.befehl('farbe', { id: g.zustand().bereich, farbe: process.env.GLIMM_FARBE });
      if (process.env.GLIMM_BREIT) g.befehl('layout', { schluessel: 'breite', wert: 'breit' });
      if (process.env.GLIMM_DESIGN) g.befehl('design', { wert: process.env.GLIMM_DESIGN });
      g.befehl('appHinzu', { name: 'Claude', url: 'https://claude.ai' });
      const einrichtTab = g.zustand().aktiv;
      for (const n of ['github', 'wetter']) { g.befehl('neuerTab', { url: 'http://127.0.0.1:8765/' + n + '.html' }); await w(400); }
      g.befehl('waehle', { id: einrichtTab }); await w(600);
      if (process.env.GLIMM_KI) { g.befehl('ki', { an: true }); await w(400); }
      await w(1500);
      fs.writeFileSync(ziel + '/film.start', '');
      await w(300);
      await ui("bauGewuenscht = true; window.glimm.sende('eingerichtet'); 1");
      await w(Number(process.env.GLIMM_FILM_MS || 12000));
      fs.writeFileSync(ziel + '/film.ende', '');
      await w(500);
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG'); require('electron').app.quit();
  })();
};
