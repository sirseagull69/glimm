// Rauchtest für die Entwicklung: startet Glimm, klickt sich durch die
// wichtigsten Zustände und speichert Bildschirmfotos.
// Aufruf: GLIMM_TEST=1 electron . (wird nicht mit ausgeliefert)
const fs = require('fs');
const path = require('path');

module.exports = function rauchtest(g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp';
  const warte = (ms) => new Promise((r) => setTimeout(r, ms));
  let nr = 0;
  const schritt = async (name) => {
    nr += 1;
    const z = g.zustand();
    const t = z.tabs.find((x) => x.id === z.aktiv);
    console.log('SCHRITT', nr, name, JSON.stringify({ aktiv: t && [t.titel, t.intern, t.url, !!t.fehler, t.frage], tabs: z.tabs.length, dl: z.downloads.map((d) => [d.name, d.zustand]) }));
    fs.writeFileSync(path.join(ziel, nr + '.marke'), name);
    await warte(700);
  };
  (async () => {
    try {
      await warte(2500);
      await schritt('start');
      g.befehl('favHinzu', { name: 'Kickbase', url: 'kickbase.com' });
      g.befehl('favHinzu', { name: '', url: 'lootkurs.de' });
      g.befehl('favWeg', { index: 2 });
      g.befehl('favSchieben', { index: 0, richtung: 1 });
      g.befehl('favHinzu', { name: 'kaputt', url: 'javascript:alert(1)' });
      await warte(900);
      console.log('FAVS', JSON.stringify(g.zustand().einst.favoriten));
      await schritt('favoriten');
      const datei = path.join(ziel, 'testseite.html');
      fs.writeFileSync(datei, '<title>Testseite</title><body style="margin:0;font:40px sans-serif;background:#cfe"><h1 style="padding:40px">Hallo Glimm</h1><script>navigator.geolocation.getCurrentPosition(function(){document.title="erlaubt"},function(){document.title="abgelehnt"})</script>');
      g.befehl('gehe', { text: 'file://' + datei });
      await warte(1500);
      await schritt('seite-mit-frage');
      g.befehl('erlaubnis', { id: g.zustand().aktiv, ja: false });
      await warte(800);
      fs.writeFileSync(path.join(ziel, 'datei.txt'), 'x'.repeat(200000));
      g.lade('file://' + path.join(ziel, 'datei.txt'));
      await warte(1500);
      g.befehl('seite', { name: 'downloads' });
      await warte(1200);
      await schritt('downloads');
      g.befehl('seite', { name: 'verlauf' });
      await warte(1200);
      await schritt('verlauf');
      g.befehl('seite', { name: 'einstellungen' });
      await warte(1200);
      await schritt('einstellungen');
      g.befehl('suche', { id: 'duckduckgo' });
      g.befehl('farbe', { id: 'privat', farbe: '#8FB8FF' });
      await warte(900);
      await schritt('einstellungen-geaendert');
      g.befehl('uebersicht', { an: true });
      await warte(1500);
      await schritt('uebersicht');
      console.log('FERTIG');
    } catch (e) {
      console.log('TESTFEHLER', e && e.stack || e);
    }
    await warte(500);
    require('electron').app.quit();
  })();
};
