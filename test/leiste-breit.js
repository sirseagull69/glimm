// Foto der breiten Leiste (mit Namen) und der seitlichen Tabs, auch mit Hover auf dem Glimm-Knopf.
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/fotos';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n) => { const b = await g.fenster().webContents.capturePage({ x: 0, y: 0, width: 420, height: 440 }); fs.writeFileSync(ziel + '/' + n + '.png', b.toPNG()); };
  (async () => {
    try {
      await w(2500);
      { const b = await g.fenster().webContents.capturePage(); fs.writeFileSync(ziel + '/einrichtung.png', b.toPNG()); }
      g.befehl('eingerichtet'); await w(Number(process.env.GLIMM_WARTE || 15000));
      g.befehl('appHinzu', { name: 'Claude', url: 'https://claude.ai' }); await w(300);
      g.befehl('layout', { schluessel: 'breite', wert: 'breit' }); await w(900);
      await foto('breit');
      const r = await g.fenster().webContents.executeJavaScript("(() => { const b = document.querySelector('#apps .heim').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()");
      g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(r[0]), y: Math.round(r[1]) }); await w(500);
      await foto('breit-hover');
      g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: 900, y: 600 }); await w(300);
      g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' }); await w(900);
      await foto('seitlich');
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(500); require('electron').app.quit();
  })();
};
