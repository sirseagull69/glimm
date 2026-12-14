// Testskript für die Kleinteile: macht Bildschirmfotos über Markerdateien (Xvfb + import)
module.exports = function (g) {
  const fs = require('fs');
  (async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms));
    const ui = (c) => g.fenster().webContents.executeJavaScript(c);
    const foto = async (n, warte) => { fs.writeFileSync('/tmp/kt/' + n + '.marke', ''); await w(warte || 900); };
    const log = (...a) => console.log('KT', ...a);
    await w(2000);
    g.befehl('eingerichtet'); await w(9500);
    await foto('start');
    // Webseite + Rechtsklick
    g.befehl('gehe', { text: 'http://127.0.0.1:8765/' }); await w(1500);
    const wc = g.tabWc();
    wc.sendInputEvent({ type: 'mouseDown', x: 300, y: 140, button: 'right', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x: 300, y: 140, button: 'right', clickCount: 1 });
    await w(900); await foto('menue-seite');
    log('menue', !!g.fensterListe()[0].menue);
    g.befehl('menueZu'); await w(400);
    // Rechtsklick auf Link
    const link = await wc.executeJavaScript("(() => { const r = document.querySelector('a').getBoundingClientRect(); return [r.left + 10, r.top + 8]; })()");
    wc.sendInputEvent({ type: 'mouseDown', x: Math.round(link[0]), y: Math.round(link[1]), button: 'right', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x: Math.round(link[0]), y: Math.round(link[1]), button: 'right', clickCount: 1 });
    await w(900); await foto('menue-link');
    g.befehl('menueZu'); await w(300);
    // Suche
    g.befehl('sucheOeffnen'); await w(500); g.befehl('finden', { text: 'Glimm' }); await w(800); await foto('suche');
    g.befehl('sucheZu'); await w(300);
    // Passwort
    await wc.executeJavaScript("document.getElementById('f').requestSubmit()"); await w(1500); await foto('passwort');
    g.befehl('frage', { ja: true }); await w(500);
    log('pw', JSON.stringify(g.zustand().pw));
    // Download
    g.befehl('gehe', { text: 'http://127.0.0.1:8765/' }); await w(1200);
    g.lade('http://127.0.0.1:8765/datei.zip'); await w(2500); await foto('download');
    // ladende Seite
    g.befehl('gehe', { text: 'http://127.0.0.1:8765/langsam' }); await w(1600); await foto('laden', 400);
    await w(3500);
    // Fehlerseite
    g.befehl('gehe', { text: 'http://127.0.0.1:1/' }); await w(1800); await foto('fehler');
    // leere Zustände
    g.befehl('seite', { name: 'lesezeichen' }); await w(800); await foto('leer');
    // privates Fenster
    g.befehl('privatesFenster'); await w(2500);
    const pf = g.fensterListe().find((f) => f.privat);
    pf.win.setBounds({ x: 0, y: 0, width: 1440, height: 900 }); await w(400);
    g.befehlIn(pf, 'gehe', { text: 'http://127.0.0.1:8765/langsam' }); await w(1500); await foto('privat', 400);
    await w(3500);
    g.befehlIn(pf, 'seite', { name: 'start' }); await w(200);
    g.befehlIn(pf, 'neuerTab'); await w(1200); await foto('privat-start');
    log('ende');
    require('electron').app.quit();
  })().catch((e) => { console.log('KT FEHLER', e.stack); require('electron').app.quit(); });
};
