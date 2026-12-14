// Zweiter Start nach test/glut-buehnen.js: Bühnen, Glut und Fenster-Bühne müssen wieder da sein
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/gb';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const foto = async (n, warte) => { fs.writeFileSync(ziel + '/' + n + '.marke', ''); await w(warte || 900); };
  (async () => {
    await w(3000);
    const z = g.zustand();
    console.log('GB2 bereich', z.bereich, 'bereiche', z.bereiche.map((b) => b.name + ':' + b.tabs).join(','), 'glut', z.glut.length, 'tabs', z.tabs.map((t) => t.titel + '/' + t.bereich).join(','));
    g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' }); await w(800);
    await foto('seitlich');
    await ui("teile.glut.click()"); await w(600); await foto('seitlich-glut');
    await ui("schliesseMenue()"); await w(300);
    g.befehl('layout', { schluessel: 'seite', wert: 'rechts' }); await w(600);
    g.befehl('bereich', { id: z.bereiche[1].id }); await w(2600); await foto('rechts-arbeit');
    const gl = g.zustand().glut;
    console.log('GB2 glut in Arbeit', gl.length);
    g.befehl('bereich', { id: 'privat' }); await w(2600);
    const gl2 = g.zustand().glut;
    g.befehl('glutHolen', { id: gl2[0].id }); await w(1200);
    console.log('GB2 geholt', g.zustand().tabs.map((t) => t.titel).join(','), 'rest', g.zustand().glut.length);
    await foto('geholt');
    require('electron').app.quit();
  })().catch((e) => { console.log('GB2 FEHLER', e.stack); require('electron').app.quit(); });
};
