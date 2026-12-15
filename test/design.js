// Fototour fürs Design: klickt durch Seiten, Menüs, Popups und alle Designs.
// Bildschirmfotos macht ein Wächter außerhalb (Markerdateien, Xvfb + import).
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/design.js GLIMM_TEST_ZIEL=/tmp/fotos electron .
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/fotos';
  const nur = process.env.GLIMM_DESIGN_NUR || '';
  const web = 'http://127.0.0.1:8765/';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  let nr = 0;
  const foto = async (n, warte) => { nr += 1; fs.writeFileSync(ziel + '/' + String(nr).padStart(2, '0') + '-' + n + '.marke', ''); await w(warte || 1300); };
  const klickRechts = (sel) => ui("(() => { const k = document.querySelector(" + JSON.stringify(sel) + "); const r = k.getBoundingClientRect(); k.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + r.height / 2 })); return 1; })()");
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(9500);
      g.befehl('design', { wert: 'daemmerung' }); await w(300);
      for (const n of ['rezepte', 'nachrichten', 'wetter', 'github']) { g.befehl('gehe', { text: web + n + '.html' }); await w(500); }
      g.befehl('lesezeichen', { url: web + 'rezepte.html', name: 'Omas Rezepte' });
      g.befehl('ordnerNeu', { name: 'Arbeit' }); await w(200);
      g.befehl('neuerTab', {}); await w(900);
      if (!nur) {
        await foto('start');
        await klickRechts('.tabs .tab.an'); await foto('tabmenue', 900);
        await ui("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 1"); await w(300);
        await ui("(() => { const a = document.querySelector('.adr input'); a.focus(); a.value = 're'; a.dispatchEvent(new Event('input')); return 1; })()"); await w(900);
        await foto('vorschlaege');
        await ui("(() => { const a = document.querySelector('.adr input'); a.blur(); a.dispatchEvent(new FocusEvent('blur')); return 1; })()"); await w(400);
        for (const s of ['einstellungen', 'lesezeichen', 'verlauf', 'downloads', 'erweiterungen', 'anpassen']) { g.befehl('seite', { name: s }); await w(1000); await foto(s); }
        g.befehl('seite', { name: 'einstellungen' }); await w(800);
        await ui("einstellungenZeigen('aussehen'); 1"); await w(500);
        await ui("document.querySelector('#einstellungen').scrollTop = 99999; [...document.querySelectorAll('#einstellungen *')].forEach((x) => { if (x.scrollHeight > x.clientHeight + 20) x.scrollTop = 99999; }); 1"); await w(500);
        await foto('einstellungen-unten');
        g.befehl('uebersicht', { an: true }); await w(1000); await foto('uebersicht');
        g.befehl('uebersicht', { an: false }); await w(500);
        g.befehl('gehe', { text: web + 'docs.html' }); await w(1200);
        await ui("document.querySelector('.stern').click(); 1"); await w(900); await foto('sternfeld');
        await ui("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 1"); await w(400);
        g.befehl('menue', { x: 400, y: 300, punkte: [{ id: 0, text: 'Zurück', sym: 'zurueck' }, { id: 1, text: 'Neu laden', sym: 'neu' }, '-', { id: 2, text: 'Seite speichern', sym: 'runter' }] }); await w(900);
        await foto('seitenmenue');
        g.befehl('menueZu'); await w(300);
        g.befehl('sucheOeffnen'); await w(800); await foto('suche');
        g.befehl('sucheZu'); await w(300);
      }
      // Alle Designs: Startseite + Einstellungen
      const designs = ['hell', 'sand', 'nebel', 'daemmerung', 'dunkel', 'schwarz', 'ozean', 'wald', 'pflaume', 'rose', 'graphit', 'mokka', 'mitternacht'];
      for (const d of designs) {
        g.befehl('design', { wert: d }); await w(300);
        g.befehl('seite', { name: 'einstellungen' }); await w(900);
        await foto('d-' + d, 900);
      }
      g.befehl('design', { wert: 'daemmerung' }); await w(300);
      g.befehl('privatesFenster', {}); await w(2500);
      await foto('privat');
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(800);
    require('electron').app.quit();
  })();
};
