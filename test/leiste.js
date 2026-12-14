// Fotos der Leiste mit Namen (dunkel + hell, mit aktiver App und Hover)
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/leiste';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const foto = async (n) => { fs.writeFileSync(ziel + '/' + n + '.marke', ''); await w(1300); };
  (async () => {
    try {
      await w(2000); g.befehl('eingerichtet'); await w(9500);
      g.befehl('layout', { schluessel: 'breite', wert: 'breit' });
      g.befehl('appHinzu', { name: 'Spotify', url: 'https://open.spotify.com' });
      g.befehl('appHinzu', { name: 'Claude', url: 'https://claude.ai' });
      g.befehl('gehe', { text: 'http://127.0.0.1:8765/docs.html' }); await w(800);
      for (const n of ['github', 'wetter', 'rezepte']) { g.befehl('neuerTab', {}); await w(300); g.befehl('gehe', { text: 'http://127.0.0.1:8765/' + n + '.html' }); await w(500); }
      g.befehl('neuerTab', {}); await w(1200);
      // Maus über den zweiten Tab, damit die Hover-Pille zu sehen ist
      const r = await ui("(() => { const r = document.querySelectorAll('.tabs .tab')[1].getBoundingClientRect(); return [r.left + 40, r.top + 15]; })()");
      g.fenster().webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(r[0]), y: Math.round(r[1]) }); await w(400);
      await foto('dunkel');
      g.befehl('seite', { name: 'einstellungen' }); await w(1000);
      await foto('dunkel-seite');
      g.befehl('design', { wert: 'hell' }); await w(800);
      await foto('hell-seite');
      g.befehl('layout', { schluessel: 'breite', wert: 'kompakt' }); await w(800);
      await foto('hell-kompakt');
      g.befehl('design', { wert: 'daemmerung' }); await w(800);
      await foto('dunkel-kompakt');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG'); await w(500); require('electron').app.quit();
  })();
};
