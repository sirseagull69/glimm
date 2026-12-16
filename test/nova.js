// Nova-Design (15.12. abends): Startseite fotografieren, optional die Bau-Animation filmen.
// GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/nova.js GLIMM_TEST_ZIEL=/tmp/nova electron .
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/nova';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n) => { const b = await g.fenster().webContents.capturePage(); fs.writeFileSync(ziel + '/' + n + '.png', b.toPNG()); };
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      if (process.env.GLIMM_DESIGN) { g.befehl('design', { wert: process.env.GLIMM_DESIGN }); await w(800); }
      g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: 1430, y: 895 });
      let film = null;
      if (process.env.GLIMM_FILM) film = require('child_process').spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-framerate', '30', '-video_size', process.env.GLIMM_GROESSE || '1440x900', '-i', process.env.DISPLAY + '.0', '-t', String(Number(process.env.GLIMM_FILM) / 1000), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', ziel + '/bau.mp4']);
      await g.fenster().webContents.executeJavaScript(process.env.GLIMM_NOCHMAL ? "spieleAufbau(); 1" : "bauGewuenscht = true; window.glimm.sende('eingerichtet'); 1");
      if (process.env.GLIMM_FOTOS) for (const t of process.env.GLIMM_FOTOS.split(',')) { await w(Number(t)); await foto('bau-' + t); }
      await w(Number(process.env.GLIMM_WARTE || 24000));
      if (film) await new Promise((r) => film.on('exit', r));
      for (const d of (process.env.GLIMM_DESIGNS || 'dunkel').split(',')) {
        g.befehl('design', { wert: d }); await w(1500);
        await foto('start-' + d);
      }
      // Lichtschein: Maus über Suchfeld/Favoriten bewegen (GLIMM_MAUS="x,y;x,y"), dann weitere Seiten (GLIMM_SEITEN)
      const maus = (x, y) => g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x, y });
      for (const [i, p] of (process.env.GLIMM_MAUS || '').split(';').filter(Boolean).entries()) {
        const [x, y] = p.split(',').map(Number); maus(x - 20, y); await w(100); maus(x, y); await w(1000); await foto('maus-' + i);
      }
      for (const n of (process.env.GLIMM_SEITEN || '').split(',').filter(Boolean)) {
        g.befehl('seite', { name: n }); await w(1500); await foto('seite-' + n);
      }
      if (process.env.GLIMM_PRUEF) console.log('PRUEF', await g.fenster().webContents.executeJavaScript(process.env.GLIMM_PRUEF));
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(500);
    require('electron').app.quit();
  })();
};
