// Rauchtest für die Entwicklung: startet Glimm, klickt sich durch die
// wichtigsten Zustände und speichert Bildschirmfotos.
// Aufruf: GLIMM_TEST=1 electron . (wird nicht mit ausgeliefert)
const fs = require('fs');
const path = require('path');

module.exports = function rauchtest(g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp';
  const warte = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (code) => g.fenster().webContents.executeJavaScript(code);
  let nr = 0;
  const schritt = async (name, extra) => {
    nr += 1;
    const z = g.zustand();
    const t = z.tabs.find((x) => x.id === z.aktiv);
    console.log('SCHRITT', nr, name, JSON.stringify(Object.assign({ aktiv: t && [t.titel, t.intern, t.suche], ueber: z.ueberlagert, tabs: z.tabs.map((x) => x.id) }, extra || {})));
    fs.writeFileSync(path.join(ziel, nr + '.marke'), name);
    await warte(700);
  };
  (async () => {
    try {
      await warte(2500);
      const datei = path.join(ziel, 'testseite.html');
      fs.writeFileSync(datei, '<title>Testseite</title><body style="margin:0;font:22px sans-serif;background:#f4f1ea;color:#222"><div style="padding:40px;max-width:800px"><h1>Hallo Glimm</h1><p>Glimm ist ein Browser. Glimm hat Tabs. Hier steht das Wort Glimm noch einmal, und Glimm ein letztes Mal.</p></div>');
      g.befehl('gehe', { text: 'file://' + datei });
      await warte(1500);
      // Suche auf der Seite
      g.befehl('sucheOeffnen');
      await warte(500);
      await ui("const f=document.getElementById('finden'); f.value='Glimm'; f.dispatchEvent(new Event('input')); 1");
      await warte(900);
      const fokus = await ui('document.activeElement && document.activeElement.id');
      await schritt('suche', { fokus: fokus });
      g.befehl('sucheZu');
      await warte(500);
      // Lesezeichen und Vorschläge
      g.befehl('lesezeichen', { url: 'https://github.com/sirseagull69/glimm' });
      g.befehl('lesezeichen', { url: 'https://example.com/test-anleitung' });
      await warte(400);
      await ui("const a=document.querySelector('.adr input'); a.focus(); a.value='test'; a.dispatchEvent(new Event('input')); 1");
      await warte(1500);
      const anzahl = await ui("document.querySelectorAll('.vpunkt').length");
      await schritt('vorschlaege', { punkte: anzahl });
      await ui("document.querySelector('.adr input').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })); 1");
      await warte(300);
      console.log('AUSWAHL', await ui('vs.auswahl'));
      await ui("document.querySelector('.adr input').dispatchEvent(new FocusEvent('blur')); 1");
      await warte(900);
      await schritt('nach-vorschlaegen');
      // Tabs sortieren
      g.befehl('neuerTab', {});
      g.befehl('neuerTab', {});
      await warte(600);
      const ids = g.zustand().tabs.map((x) => x.id);
      g.befehl('tabSchieben', { id: ids[2], vor: ids[0] });
      await warte(400);
      console.log('SORTIERT', JSON.stringify([ids, g.zustand().tabs.map((x) => x.id)]));
      g.befehl('seite', { name: 'lesezeichen' });
      await warte(1200);
      await schritt('lesezeichen');
      console.log('FERTIG');
    } catch (e) {
      console.log('TESTFEHLER', e && e.stack || e);
    }
    await warte(500);
    require('electron').app.quit();
  })();
};
