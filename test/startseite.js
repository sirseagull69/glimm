// Lebendige Startseite (15.12.): Uhr, Wetter, Gruß, zuletzt gesammelte Funken, Einstellungen, Bau-Animation.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/startseite.js GLIMM_TEST_ZIEL=/tmp/fotos \
//   GLIMM_WETTER_TEST='{"ort":"Berlin","temp":4,"code":3,"tag":true,"max":6,"min":1,"regen":40,"auto":true}' electron .
// Mit GLIMM_FILM=1 schreibt es film.start/film.ende (für ffmpeg x11grab) rund um die Bau-Animation.
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/fotos';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const foto = async (n) => { const b = await g.fenster().webContents.capturePage(); fs.writeFileSync(ziel + '/' + n + '.png', b.toPNG()); };
  let fehler = 0;
  const pruefe = (name, ok) => { console.log((ok ? 'OK   ' : 'FEHLER ') + name); if (!ok) fehler++; };
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('startName', { name: process.env.GLIMM_NAME || 'Nils' });
      const b = g.zustand().bereich;
      const jetzt = Date.now();
      g.funken().unshift(
        { id: 9001, art: 'text', text: 'Für 4 Personen: 500 g Spaghetti, 2 Zwiebeln, 400 g Tomaten', ziel: '', url: 'https://www.chefkoch.de/rezepte/123', titel: 'Spaghetti', symbol: '', bild: '', bereich: b, zeit: jetzt - 2 * 60000 },
        { id: 9002, art: 'link', text: 'Electron 45 Release Notes', ziel: 'https://www.electronjs.org/blog/electron-45-0', url: 'https://www.electronjs.org/blog', titel: '', symbol: '', bild: '', bereich: b, zeit: jetzt - 40 * 60000 },
        { id: 9003, art: 'bild', text: 'Schreibtischlampe', ziel: 'https://example.com/lampe.jpg', url: 'https://www.ikea.com/de/', titel: '', symbol: '', bild: '', bereich: b, zeit: jetzt - 3 * 3600000 },
        { id: 9004, art: 'text', text: 'Noch ein vierter Funke', ziel: '', url: 'https://github.com', titel: '', symbol: '', bild: '', bereich: b, zeit: jetzt - 5 * 3600000 });
      g.befehl('funkenHolen');
      g.befehl('startName', { name: process.env.GLIMM_NAME || 'Nils' });
      if (process.env.GLIMM_FILM) { fs.writeFileSync(ziel + '/film.start', ''); await w(300); }
      await ui("bauGewuenscht = true; window.glimm.sende('eingerichtet'); 1");
      await w(Number(process.env.GLIMM_WARTE || 16500));
      if (process.env.GLIMM_FILM) fs.writeFileSync(ziel + '/film.ende', '');
      g.befehl('neuerTab', {}); await w(1500);
      const s = await ui(`({ uhr: document.querySelector('.uzeit').textContent, datum: document.querySelector('.udatum').textContent,
        h1: document.querySelector('#start h1').textContent, gruss: document.querySelector('.tagesgruss').textContent,
        wetter: document.querySelector('.twetter').hidden ? '' : document.querySelector('.twetter').innerText.replace(/\\n/g, ' | '),
        karten: document.querySelectorAll('#start .sfkarte').length, alle: (document.querySelector('.sfalle') || {}).textContent || '' })`);
      console.log('STAND', JSON.stringify(s));
      pruefe('Uhr zeigt hh:mm', /^\d\d:\d\d$/.test(s.uhr));
      pruefe('Datum deutsch', /(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)/.test(s.datum));
      pruefe('Gruß mit Name', /(Guten|Gute) .*, Nils$/.test(s.h1));
      pruefe('Tagesspruch da', s.gruss.length > 5);
      pruefe('Wetter da', /4°/.test(s.wetter) && /Berlin/.test(s.wetter));
      pruefe('3 Funken-Karten + Alle 4', s.karten === 3 && s.alle === 'Alle 4');
      for (const d of (process.env.GLIMM_DESIGNS || 'dunkel,hell').split(',')) { g.befehl('design', { wert: d }); await w(1000); await foto('start-' + d); }
      g.befehl('design', { wert: 'dunkel' }); await w(800);
      // Klick aufs Wetter: Wochenvorschau
      await ui("document.querySelector('.twetter').click(); 1"); await w(900);
      const woche = await ui("document.querySelectorAll('.wettermenue .wzeile').length");
      pruefe('Wochenvorschau mit 7 Tagen', woche === 7);
      await foto('wetter-woche');
      await ui("document.querySelector('.twetter').click(); 1"); await w(400);
      g.befehl('design', { wert: 'hell' }); await w(900);
      await ui("document.querySelector('.twetter').click(); 1"); await w(900); await foto('wetter-woche-hell');
      await ui("document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); 1"); await w(400);
      g.befehl('design', { wert: 'dunkel' }); await w(800);
      // Alle Wetterbilder nebeneinander
      await ui(`(() => { const d = document.createElement('div'); d.id = 'galerie'; d.style.cssText = 'position:fixed;left:120px;right:40px;bottom:60px;display:flex;gap:28px;justify-content:center;padding:24px;border-radius:18px;background:var(--flaeche);z-index:500';
        ['sonne','mond','sonnewolke','mondwolke','wolke','regen','schnee','gewitter','nebel'].forEach((a) => { const b = wetterBild(a); b.style.cssText = 'width:84px;height:84px'; d.append(b); }); document.body.append(d); return 1; })()`);
      await w(700); await foto('wetter-bilder');
      if (process.env.GLIMM_FILM_GALERIE) { fs.writeFileSync(ziel + '/film.start', ''); await w(7000); fs.writeFileSync(ziel + '/film.ende', ''); await w(300); }
      await ui("document.getElementById('galerie').remove(); 1");
      // Abschalten wirkt sofort
      for (const t of ['uhr', 'wetter', 'gruss', 'funken']) g.befehl('startTeil', { teil: t });
      await w(600);
      const aus = await ui(`({ uhr: document.querySelector('.tuhr').hidden, wetter: document.querySelector('.twetter').hidden, h1: document.querySelector('#start h1').textContent, gruss: document.querySelector('.tagesgruss').hidden, funken: document.querySelector('.startfunken').hidden })`);
      pruefe('alles aus → wie vorher', aus.uhr && aus.wetter && aus.funken && aus.gruss && aus.h1 === 'Wohin heute?');
      await foto('start-aus');
      for (const t of ['uhr', 'wetter', 'gruss', 'funken']) g.befehl('startTeil', { teil: t });
      await w(600);
      // Klein: Fenster niedrig
      g.fenster().setSize(1100, 700); await w(900); await foto('start-klein'); g.fenster().setSize(1440, 900); await w(600);
      // Zahnrad in der Wochenvorschau öffnet Einstellungen › Startseite
      await ui("document.querySelector('.twetter').click(); 1"); await w(700);
      await ui("document.querySelector('.wettermenue .ib').click(); 1"); await w(2200);
      const imBild = await ui("(() => { const r = document.getElementById('karte-startseite').getBoundingClientRect(); return r.top >= 0 && r.top < 400; })()");
      pruefe('Zahnrad springt zu Startseite-Einstellungen', imBild);
      await foto('einstellungen');
      console.log(fehler ? 'FEHLER ' + fehler : 'ALLES OK');
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    await w(500);
    require('electron').app.quit();
  })();
};
