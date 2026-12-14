// Rauchtest für die Entwicklung: startet Glimm, klickt sich durch die
// wichtigsten Zustände und meldet, was der Hauptprozess dabei sieht.
// Aufruf: GLIMM_TEST=1 electron . (wird nicht mit ausgeliefert)
const fs = require('fs');
const path = require('path');

module.exports = function rauchtest(g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp';
  const warte = (ms) => new Promise((r) => setTimeout(r, ms));
  const bild = async (name) => {
    const b = await g.fenster().webContents.capturePage();
    fs.writeFileSync(path.join(ziel, name + '.png'), b.toPNG());
  };
  const marke = (name) => { fs.writeFileSync(path.join(ziel, name + '.marke'), ''); };
  const kurz = () => {
    const z = g.zustand();
    return JSON.stringify({ bereich: z.bereich, aktiv: z.aktiv, uebersicht: z.uebersicht,
      tabs: z.tabs.map((t) => [t.id, t.bereich, t.titel, t.intern, t.schlafend, !!t.fehler, t.laedt]) });
  };
  (async () => {
    try {
      await warte(2500);
      console.log('START', kurz()); await bild('1-start'); marke('1');
      await warte(800);
      const datei = path.join(ziel, 'testseite.html');
      fs.writeFileSync(datei, '<title>Testseite</title><body style="margin:0;font:40px sans-serif;background:#cfe"><h1 style="padding:40px">Hallo Glimm</h1><script>navigator.geolocation.getCurrentPosition(function(){document.title="erlaubt"},function(){document.title="abgelehnt"})</script>');
      const seite = 'file://' + datei;
      g.befehl('gehe', { text: seite });
      await warte(1500);
      console.log('SEITE', kurz()); await bild('2-seite'); marke('2');
      await warte(800);
      g.befehl('neuerTab', { url: 'https://diese-seite-gibt-es-nicht.invalid/' });
      await warte(2500);
      console.log('FEHLER', kurz()); await bild('3-fehler'); marke('3');
      await warte(800);
      g.befehl('waehle', { id: g.zustand().tabs[0].id });
      await warte(800);
      g.befehl('uebersicht', { an: true });
      await warte(1500);
      console.log('UEBERSICHT', kurz()); await bild('4-uebersicht'); marke('4');
      await warte(800);
      g.befehl('uebersicht', { an: false });
      await warte(600);
      const offen = g.zustand().tabs[0];
      console.log('FRAGE', JSON.stringify(offen.frage));
      g.befehl('erlaubnis', { id: offen.id, ja: false });
      await warte(900);
      console.log('NACH_ANTWORT', JSON.stringify([g.zustand().tabs[0].frage, g.zustand().tabs[0].titel])); await bild('5-antwort'); marke('5');
      await warte(600);
      console.log('FERTIG');
    } catch (e) {
      console.log('TESTFEHLER', e && e.stack || e);
    }
    require('electron').app.quit();
  })();
};
