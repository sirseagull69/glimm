// Testskript für Erweiterungen: lädt entpackte Erweiterungen aus GLIMM_ERW_ORDNER
// (Unterordner mit manifest.json), klickt ihre Knöpfe und macht Bildschirmfotos über
// Markerdateien in /tmp/kt (Xvfb + import, wie test/kleinteile.js).
module.exports = function (g) {
  const fs = require('fs');
  const path = require('path');
  (async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms));
    const ui = (c) => g.fenster().webContents.executeJavaScript(c);
    const foto = async (n, warte) => { fs.writeFileSync('/tmp/kt/' + n + '.marke', ''); await w(warte || 1200); };
    const log = (...a) => console.log('ERW', ...a);
    const seite = process.env.GLIMM_ERW_SEITE || 'http://127.0.0.1:8765/';
    await w(2000);
    g.befehl('eingerichtet'); await w(9500);
    const basis = process.env.GLIMM_ERW_ORDNER;
    for (const n of fs.readdirSync(basis).sort()) await g.erw.ordnerHinzu(path.join(basis, n));
    await w(2500);
    log('liste', JSON.stringify(g.erw.stand().liste.map((x) => [x.name, x.version, x.an])));
    g.befehl('gehe', { text: seite }); await w(3000);
    log('knoepfe', JSON.stringify(g.zustand().erw.knoepfe.map((k) => [k.name, k.titel, k.text])));
    await foto('erw-leiste');
    // Jeden Knopf anklicken (Popup), Foto, wieder zu
    const knoepfe = g.zustand().erw.knoepfe;
    for (const k of knoepfe) {
      const r = await ui("(() => { const b = [...document.querySelectorAll('.erwk')].find((x) => x.title === " + JSON.stringify(k.titel || k.name) + "); const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()");
      g.befehl('erwKlick', { id: k.id, rahmen: r });
      await w(4000);
      const { BrowserWindow } = require('electron');
      const pop = BrowserWindow.getAllWindows().find((b) => b.getParentWindow() && /chrome-extension/.test(b.webContents.getURL()));
      log('popup', k.name, pop ? pop.webContents.getURL() + ' ' + JSON.stringify(pop.getBounds()) : 'keins');
      await foto('erw-popup-' + k.name.replace(/[^a-z0-9]/gi, '').toLowerCase());
      if (/dark/i.test(k.name) && pop) {
        // Dark Reader: im Popup einschalten lassen wir weg, er ist standardmäßig an
      }
      if (pop) pop.destroy();
      await w(500);
    }
    const wc = g.tabWc();
    log('werbung geladen?', await wc.executeJavaScript("(() => { const i = document.getElementById('werbung'); return i.complete && i.naturalWidth > 0; })()"));
    log('darkreader aktiv?', await wc.executeJavaScript("!!document.querySelector('style.darkreader, .darkreader')"));
    await foto('erw-seite-dunkel');
    // Rechtsklick auf der Seite: Einträge der Erweiterungen
    wc.sendInputEvent({ type: 'mouseDown', x: 300, y: 200, button: 'right', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x: 300, y: 200, button: 'right', clickCount: 1 });
    await w(1000);
    log('menue', JSON.stringify((g.fensterListe()[0].menue || { punkte: [] }).punkte.map((p) => p.text || p)));
    await foto('erw-rechtsklick');
    g.befehl('menueZu'); await w(300);
    // Rechtsklick auf einen Erweiterungsknopf
    if (knoepfe[0]) {
      const r = await ui("(() => { const r = document.querySelector('.erwk').getBoundingClientRect(); return { x: r.left, y: r.bottom + 6 }; })()");
      g.befehl('erwMenue', { id: knoepfe[0].id, x: r.x, y: r.y }); await w(800);
      await foto('erw-knopfmenue');
      g.befehl('menueZu'); await w(300);
    }
    // Verwaltungsseite
    g.befehl('seite', { name: 'erweiterungen' }); await w(1500);
    await foto('erw-seite');
    // Eine ausschalten
    if (knoepfe[0]) { g.befehl('erwSchalten', { id: knoepfe[0].id, an: false }); await w(1500); await foto('erw-seite-aus'); g.befehl('erwSchalten', { id: knoepfe[0].id, an: true }); await w(2500); }
    log('nach an', JSON.stringify(g.erw.stand().liste.map((x) => [x.name, x.an])));
    // Einstellungen
    g.befehl('seite', { name: 'einstellungen' }); await w(1200);
    await foto('erw-einstellungen');
    // Installieren mit falschem Link
    g.befehl('seite', { name: 'erweiterungen' }); await w(500);
    g.befehl('erwInstallieren', { text: 'https://example.com/quatsch' }); await w(800);
    await foto('erw-meldung');
    // Privates Fenster: keine Knöpfe
    g.befehl('privatesFenster', { url: seite }); await w(3000);
    const pf = g.fensterListe().find((f) => f.privat);
    pf.win.setBounds({ x: 0, y: 0, width: 1440, height: 900 }); await w(800);
    log('privat knoepfe', JSON.stringify(g.zustand().erw.knoepfe));
    await foto('erw-privat');
    log('ende');
    require('electron').app.quit();
  })().catch((e) => { console.log('ERW FEHLER', e.stack); require('electron').app.quit(); });
};
