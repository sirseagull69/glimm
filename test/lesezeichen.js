// Testskript für Lesezeichen, Verlauf und Sync: macht Bildschirmfotos über Markerdateien (Xvfb + import).
// Rolle a: legt Lesezeichen, Ordner und Verlauf an, schaltet Sync auf GLIMM_WOLKE ein.
// Rolle b: frischer PC, schaltet Sync auf denselben Ordner ein und bekommt alles.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/lesezeichen.js GLIMM_ROLLE=a GLIMM_WOLKE=/tmp/wolke electron .
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/lz';
  const rolle = process.env.GLIMM_ROLLE || 'a';
  const web = 'http://127.0.0.1:8765/';
  (async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms));
    const ui = (c) => g.fenster().webContents.executeJavaScript(c).catch((e) => { console.log('LZ UI-FEHLER bei', c.slice(0, 90)); throw e; });
    const foto = async (n, warte) => { fs.writeFileSync(ziel + '/' + rolle + '-' + n + '.marke', ''); await w(warte || 1100); };
    const log = (...a) => console.log('LZ', ...a);
    const ordnerId = (name) => (g.zustand().einst.ordner.find((o) => o.name === name) || {}).id;
    await w(2000);
    g.fenster().webContents.on('console-message', (e) => console.log('KONSOLE', e.message, e.lineNumber));
    g.befehl('eingerichtet'); await w(9500);

    if (rolle === 'a') {
      // Verlauf füllen
      for (const n of ['rezepte', 'nachrichten', 'wetter', 'github', 'docs', 'figma', 'kalender', 'bank']) {
        g.befehl('gehe', { text: web + n + '.html' }); await w(600);
      }
      // Stern-Feld auf einer Webseite
      g.befehl('gehe', { text: web + 'github.html' }); await w(900);
      await ui("document.querySelector('.stern').click(); 1"); await w(900);
      await foto('stern');
      await ui("document.querySelector('.sternfeld .kknoepfe .knopf2.voll').click(); 1"); await w(400);
      // Lesezeichen und Ordner anlegen
      g.befehl('ordnerNeu', { name: 'Arbeit' }); g.befehl('ordnerNeu', { name: 'Kochen' }); g.befehl('ordnerNeu', { name: 'Leer' });
      await w(200);
      const arbeit = ordnerId('Arbeit'), kochen = ordnerId('Kochen');
      [['docs', 'Docs – Projektplan', arbeit], ['figma', 'Figma Entwürfe', arbeit], ['kalender', 'Kalender', arbeit], ['rezepte', 'Omas Rezepte', kochen], ['wetter', 'Wetter Hamburg', ''], ['bank', 'Online-Banking', '']]
        .forEach((x) => g.befehl('lesezeichen', { url: web + x[0] + '.html', name: x[1], ordner: x[2] }));
      g.befehl('lzAendern', { url: web + 'github.html', ordner: arbeit });
      g.befehl('lzVerschieben', { url: web + 'kalender.html', vor: web + 'docs.html' });
      await w(300);
      g.befehl('seite', { name: 'lesezeichen' }); await w(1200);
      await foto('lesezeichen');
      // Ordner-Filter
      await ui("[...document.querySelectorAll('.lordner .fch')].find((b) => b.textContent.startsWith('Arbeit')).click(); 1"); await w(500);
      await foto('ordner-filter');
      await ui("document.querySelector('.lordner .fch').click(); 1"); await w(300);
      // Rechtsklick-Menü auf einem Lesezeichen
      await ui("(() => { const r = document.querySelectorAll('#lesezeichen .vzeile')[1].getBoundingClientRect(); document.querySelectorAll('#lesezeichen .vzeile')[1].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.left + 260, clientY: r.top + 20 })); return 1; })()");
      await w(600); await foto('lz-menue');
      await ui("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1"); await w(300);
      // Suche
      await ui("(() => { const s = document.querySelector('#lesezeichen .suchk input'); s.value = 'arbeit'; s.dispatchEvent(new Event('input')); return 1; })()"); await w(500);
      await foto('lz-suche');
      await ui("(() => { const s = document.querySelector('#lesezeichen .suchk input'); s.value = ''; s.dispatchEvent(new Event('input')); return 1; })()"); await w(300);
      // Verlauf mit Tag-Löschen und Rechtsklick
      g.befehl('seite', { name: 'verlauf' }); await w(1200);
      log('verlauf', await ui("document.querySelectorAll('#verlauf .vzeile').length + ' ' + (window.z ? 1 : 0)"), JSON.stringify(g.zustand().verlauf && g.zustand().verlauf.length));
      await foto('verlauf');
      await ui("(() => { const z = document.querySelectorAll('#verlauf .vzeile')[2]; const r = z.getBoundingClientRect(); z.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.left + 300, clientY: r.top + 20 })); return 1; })()");
      await w(600); await foto('verlauf-menue');
      await ui("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1"); await w(300);
      // Design ändern, dann Sync einschalten
      g.befehl('design', { wert: 'wald' }); g.befehl('farbe', { id: 'privat', farbe: '#8EDDB0' });
      g.befehl('seite', { name: 'einstellungen' }); await w(1200);
      await ui("document.querySelector('.ekarte:nth-of-type(4)') && 1");
      await ui("einstellungenZeigen('sync'); [...document.querySelectorAll('.ekarte')].find((k) => k.textContent.startsWith('Sync')).scrollIntoView({ block: 'center' }); 1"); await w(500);
      await foto('sync-aus');
      g.sync.einschalten(process.env.GLIMM_WOLKE); await w(1500);
      await ui("einstellungenZeigen('sync'); [...document.querySelectorAll('.ekarte')].find((k) => k.textContent.startsWith('Sync')).scrollIntoView({ block: 'center' }); 1"); await w(500);
      await foto('sync-an');
      log('dateien', JSON.stringify(fs.readdirSync(process.env.GLIMM_WOLKE + '/Glimm Sync')));
    } else {
      // Frischer PC: hat ein eigenes Lesezeichen, dann Sync an
      g.befehl('lesezeichen', { url: web + 'nachrichten.html', name: 'Nachrichten (Heim-PC)' });
      g.befehl('seite', { name: 'einstellungen' }); await w(1000);
      g.sync.einschalten(process.env.GLIMM_WOLKE); await w(1800);
      await ui("einstellungenZeigen('sync'); [...document.querySelectorAll('.ekarte')].find((k) => k.textContent.startsWith('Sync')).scrollIntoView({ block: 'center' }); 1"); await w(500);
      await foto('sync-an');
      const z = g.zustand();
      log('design', z.einst.design, 'lz', z.einst.lesezeichen.length, 'ordner', z.einst.ordner.map((o) => o.name).join(','));
      g.befehl('seite', { name: 'lesezeichen' }); await w(1200);
      await foto('lesezeichen');
      // Ordner löschen: Lesezeichen bleiben
      g.befehl('ordnerWeg', { id: ordnerId('Leer') }); await w(300);
      log('nach ordnerWeg', g.zustand().einst.ordner.map((o) => o.name).join(','));
    }
    log('ende');
    require('electron').app.quit();
  })().catch((e) => { console.log('LZ FEHLER', e.stack); require('electron').app.quit(); });
};
