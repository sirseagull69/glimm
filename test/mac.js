// Probelauf auf einem echten Mac (GitHub-Runner, Zweige probe/…): prüft Ampelknöpfe, Menü
// und Cmd-Kürzel und macht Bildschirmfotos mit screencapture.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/mac.js GLIMM_TEST_ZIEL=<Ordner> electron .
module.exports = function (g) {
  const fs = require('fs');
  const path = require('path');
  const { execFile } = require('child_process');
  const { app, Menu, BrowserWindow } = require('electron');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (...a) => console.log('MAC', ...a);
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const foto = async (name) => {
    await w(900);
    const datei = path.join(ziel, name + '.png');
    const b = g.fenster().getBounds();
    // Nur das Glimm-Fenster samt Schatten-Rand
    await new Promise((r) => execFile('/usr/sbin/screencapture', ['-x', '-R' + [b.x, b.y, b.width, b.height].join(','), datei], (f) => { if (f) log('screencapture', f.message); r(); }));
    if (!fs.existsSync(datei) || fs.statSync(datei).size < 20000) {
      // Ersatz ohne Bildschirmaufnahme-Recht: nur die Oberfläche
      const bild = await g.fenster().webContents.capturePage();
      fs.writeFileSync(path.join(ziel, name + '-ui.png'), bild.toPNG());
    }
    log('foto', name);
  };
  const taste = (wc, key, mods) => {
    wc.sendInputEvent({ type: 'keyDown', keyCode: key, modifiers: mods });
    wc.sendInputEvent({ type: 'keyUp', keyCode: key, modifiers: mods });
  };
  (async () => {
    let fehler = 0;
    const pruefe = (name, ok) => { log(ok ? 'OK  ' : 'FEHLER', name); if (!ok) fehler += 1; };
    try {
      await w(2500);
      g.befehl('eingerichtet'); await w(9500);
      const win = g.fenster();
      win.setBounds({ x: 40, y: 60, width: 1360, height: 860 });
      await w(800);
      const z = g.zustand();
      pruefe('zustand.mac', z.mac === true);
      pruefe('html.mac', await ui("document.documentElement.classList.contains('mac')"));
      pruefe('Fensterknöpfe versteckt', await ui("[...document.querySelectorAll('.fk')].every((b) => getComputedStyle(b).display === 'none')"));
      pruefe('Platz für Ampel', (await ui("getComputedStyle(document.getElementById('leiste')).paddingLeft")) === '84px');
      pruefe('Ampel da', win.getWindowButtonPosition && JSON.stringify(win.getWindowButtonPosition()) === JSON.stringify({ x: 16, y: 16 }));
      const menue = Menu.getApplicationMenu();
      pruefe('App-Menü', !!menue && menue.items.map((m) => m.label).join('|') === 'Glimm|Ablage|Bearbeiten|Darstellung|Verlauf|Lesezeichen|Fenster');
      pruefe('Titel ⌘T', await ui("document.querySelector('.plus').title === 'Neuer Tab (⌘T)'"));
      await foto('1-start');

      // Cmd+T öffnet einen Tab, Cmd+W schließt ihn
      const vorher = g.zustand().tabs.length;
      taste(win.webContents, 'T', ['meta']); await w(700);
      pruefe('Cmd+T', g.zustand().tabs.length === vorher + 1);
      taste(win.webContents, 'W', ['meta']); await w(700);
      pruefe('Cmd+W', g.zustand().tabs.length === vorher);
      // Ctrl+T darf auf dem Mac nichts tun
      taste(win.webContents, 'T', ['control']); await w(500);
      pruefe('Ctrl+T nichts', g.zustand().tabs.length === vorher);

      // Webseite + Rechtsklick-Menü
      const seite = path.join(ziel, 'seite.html');
      fs.writeFileSync(seite, '<title>Hallo Mac</title><body style="margin:0;font:22px -apple-system,sans-serif;background:#f4f1ea;color:#222"><div style="padding:40px;max-width:760px"><h1>Hallo Mac</h1><p>Glimm läuft auf macOS. Die Ampelknöpfe sitzen oben links, die Kürzel gehen mit ⌘.</p><input placeholder="Hier tippen" style="font:18px sans-serif;padding:8px"></div>');
      g.befehl('gehe', { text: 'file://' + seite }); await w(1800);
      await foto('2-webseite');
      const wc = g.tabWc();
      wc.sendInputEvent({ type: 'mouseDown', x: 300, y: 200, button: 'right', clickCount: 1 });
      wc.sendInputEvent({ type: 'mouseUp', x: 300, y: 200, button: 'right', clickCount: 1 });
      await w(900);
      const m = g.fensterListe()[0].menue;
      pruefe('Rechtsklick ⌘-Kürzel', !!m && m.punkte.some((p) => p && p.kuerzel === '⌘['));
      await foto('3-rechtsklick');
      g.befehl('menueZu'); await w(400);
      // Cmd+L, tippen, Cmd+A/C über das Bearbeiten-Menü
      taste(wc, 'L', ['meta']); await w(500);
      pruefe('Cmd+L Adresszeile', await ui("document.activeElement && document.activeElement.closest('.adr') !== null"));

      g.befehl('seite', { name: 'einstellungen' }); await w(1500);
      await foto('4-einstellungen');
      await ui("(document.querySelector('.tasten') || document.body).scrollIntoView({ block: 'center' }); 1"); await w(600);
      await foto('5-kuerzel');

      // Tabs seitlich: Ampel rutscht in die Adresszeile
      g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' }); await w(1200);
      pruefe('Ampel seitlich', JSON.stringify(win.getWindowButtonPosition()) === JSON.stringify({ x: 16, y: 19 }));
      g.befehl('gehe', { text: 'file://' + seite }); await w(1500);
      await foto('6-seitlich');
      g.befehl('layoutZurueck'); await w(800);

      // Vollbild: kein Platz mehr für die Ampel
      win.setFullScreen(true); await w(2500);
      pruefe('Vollbild ohne Ampel-Platz', (await ui("getComputedStyle(document.getElementById('leiste')).paddingLeft")) === '12px');
      win.setFullScreen(false); await w(2000);

      log('sync-vorschlag', JSON.stringify([z.sync.vorschlag, z.sync.vorschlagName]));
      log('pfade', app.getPath('userData'), app.getPath('appData'));
    } catch (e) {
      log('FEHLER Ausnahme', e && e.stack);
      fehler += 1;
    }
    log('ERGEBNIS', fehler ? fehler + ' Fehler' : 'alles gut');
    fs.writeFileSync(path.join(ziel, 'ergebnis.txt'), String(fehler));
    BrowserWindow.getAllWindows().forEach((x) => x.destroy());
    app.exit(0);
  })();
};
