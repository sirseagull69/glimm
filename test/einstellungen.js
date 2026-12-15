// Einstellungen in Kategorien: klickt jede Kategorie an, sucht, springt von außen hinein.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/einstellungen.js GLIMM_TEST_ZIEL=/tmp/efotos electron .
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/efotos';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  let fehler = 0;
  const pruefe = (name, ok) => { console.log((ok ? 'OK   ' : 'FEHL ') + name); if (!ok) fehler++; };
  const foto = async (n) => { const b = await g.fenster().webContents.capturePage(); fs.writeFileSync(ziel + '/' + n + '.png', b.toPNG()); };
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(9500);
      g.fenster().setSize(1440, 900); await w(500);
      g.befehl('seite', { name: 'einstellungen' }); await w(1200);
      const kats = await ui("E_KATEGORIEN.map((x) => x[0])");
      pruefe('10 Kategorien', kats.length === 10);
      for (const k of kats) {
        await ui("einstellungenZeigen(" + JSON.stringify(k) + "); 1"); await w(700);
        const h = await ui("document.querySelector('.ekopf h2').textContent");
        const an = await ui("document.querySelector('.ekat.an span').textContent");
        pruefe('Kategorie ' + k + ' zeigt ' + h, h === an);
        await foto('dunkel-' + k);
      }
      // Klick in der Liste
      await ui("[...document.querySelectorAll('.ekat')].find((b) => b.textContent === 'Datenschutz').click(); 1"); await w(600);
      pruefe('Klick auf Datenschutz', (await ui("document.querySelector('.ekopf h2').textContent")) === 'Datenschutz');
      // Suche: Fokus bleibt beim Neuzeichnen
      await ui("(() => { const f = document.querySelector('.esuch input'); f.focus(); f.value = 'passw'; f.dispatchEvent(new Event('input')); return 1; })()"); await w(700);
      g.befehl('blocker'); await w(400); g.befehl('blocker'); await w(400);
      pruefe('Suchfeld behält Fokus', await ui("document.activeElement === document.querySelector('.esuch input')"));
      pruefe('Suche findet Passwörter', await ui("document.querySelector('.erechts').textContent.includes('Passwörter speichern')"));
      await foto('suche-passw');
      await ui("(() => { const f = document.querySelector('.esuch input'); f.value = 'farbe'; f.dispatchEvent(new Event('input')); return 1; })()"); await w(700);
      await foto('suche-farbe');
      await ui("(() => { const f = document.querySelector('.esuch input'); f.value = 'xyzq'; f.dispatchEvent(new Event('input')); return 1; })()"); await w(500);
      pruefe('Nichts gefunden', (await ui("document.querySelector('.ekopf h2').textContent")) === 'Nichts gefunden');
      await ui("(() => { const f = document.querySelector('.esuch input'); f.value = ''; f.dispatchEvent(new Event('input')); return 1; })()"); await w(500);
      // Von außen: Zahnrad im Wetter → Startseite, Bühnen verwalten → Funken und Bühnen
      g.befehl('neuerTab', {}); await w(900);
      await ui("springeZu = 'startseite'; window.glimm.sende('seite', { name: 'einstellungen' }); 1"); await w(900);
      pruefe('Sprung zur Startseite', (await ui("document.querySelector('.ekopf h2').textContent")) === 'Startseite');
      await ui("springeZu = 'funken'; window.glimm.sende('seite', { name: 'einstellungen' }); 1"); await w(900);
      pruefe('Sprung zu Funken und Bühnen', (await ui("document.querySelector('.ekopf h2').textContent")) === 'Funken und Bühnen');
      // Hell
      g.befehl('design', { wert: 'hell' }); await w(2500);
      g.befehl('seite', { name: 'einstellungen' }); await w(800);
      await ui("einstellungenZeigen('aussehen'); 1"); await w(800);
      await foto('hell-aussehen');
      await ui("einstellungenZeigen('ki'); 1"); await w(800);
      await foto('hell-ki');
      // Schmal
      g.fenster().setSize(820, 800); await w(900); await ui("einstellungenZeigen('datenschutz'); 1"); await w(700);
      await foto('schmal');
      console.log(fehler ? 'FEHLER ' + fehler : 'ALLES OK');
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(300);
    require('electron').app.exit(0);
  })();
};
