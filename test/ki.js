// KI-Seite testen: öffnen, Seite zusammenfassen, Text erklären, umschalten, Layouts, privat.
// Statt der echten KIs lädt jede KI test/ki-seite.html (GLIMM_KI_URL), die so tut, als wäre sie eine.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/ki.js GLIMM_TEST_ZIEL=/tmp/kifotos electron .
// Der Test startet selbst einen kleinen Webserver (Port 8767) mit Artikel und Test-KI.
// Bildschirmfotos macht ein Wächter außerhalb (Markerdateien *.marke, Xvfb + import).
module.exports = function (g) {
  const fs = require('fs');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/kifotos';
  const path = require('path');
  const web = 'http://127.0.0.1:8767/';
  fs.mkdirSync(ziel, { recursive: true });
  const ARTIKEL = '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Glut richtig halten – Grillwissen</title><style>body{font:17px/1.65 Georgia,serif;margin:0;background:#fff;color:#222} header{background:#2b2b2b;color:#fff;padding:18px 40px;font:600 18px system-ui} main{max-width:720px;margin:40px auto;padding:0 24px} h1{font-size:38px;line-height:1.15} .leise{color:#777;font:14px system-ui}</style></head><body><header>Grillwissen</header><main><article>' +
    '<h1>Glut richtig halten: So bleibt die Kohle stundenlang heiß</h1><p class="leise">Von der Redaktion · 8 Minuten Lesezeit</p>' +
    '<p>Wer langsam grillt, braucht vor allem eines: gleichmäßige Hitze. Das Geheimnis liegt nicht in mehr Kohle, sondern in der richtigen Luftzufuhr. Je mehr Sauerstoff an die Glut kommt, desto heißer und schneller brennt sie ab.</p>' +
    '<p>Die bewährteste Methode ist die sogenannte Schlangenmethode: Briketts werden in einer Reihe am Rand des Grills ausgelegt und nur an einem Ende angezündet. Die Glut wandert dann über Stunden langsam weiter.</p>' +
    '<p>Wichtig ist auch der Deckel. Mit geschlossenem Deckel und halb geöffneten Lüftungsschiebern lässt sich die Temperatur auf wenige Grad genau halten. Ein Thermometer im Deckel hilft dabei.</p>' +
    '<p>Zum Schluss: Asche regelmäßig entfernen. Zu viel Asche erstickt die Glut von unten und lässt die Temperatur plötzlich fallen.</p></article></main></body></html>';
  const server = require('http').createServer((req, res) => {
    const ki = req.url.startsWith('/ki.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(ki ? fs.readFileSync(path.join(__dirname, 'ki-seite.html')) : ARTIKEL);
  }).listen(8767, '127.0.0.1');
  process.env.GLIMM_KI_URL = web + 'ki.html';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  let nr = 0;
  const foto = async (n, warte) => { nr += 1; fs.writeFileSync(ziel + '/' + String(nr).padStart(2, '0') + '-' + n + '.marke', ''); await w(warte || 1300); };
  const fehler = [];
  const pruefe = (ok, text) => { console.log((ok ? 'OK   ' : 'FEHLT ') + text); if (!ok) fehler.push(text); };
  const kiWc = (id) => { const f = g.fensterListe()[0]; return f.ki.views[id] ? f.ki.views[id].webContents : null; };
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(1500);
      g.befehl('gehe', { text: web + 'artikel.html' }); await w(1500);

      // Öffnen über den Knopf in der Adresszeile
      await ui("document.querySelector('.kiknopf').click(); 1"); await w(2500);
      let z = g.zustand();
      pruefe(z.ki.an && z.ki.wahl === 'claude', 'KI-Seite offen, Claude ist Standard');
      const fl = g.fensterListe()[0];
      const tb = g.tabWc();
      pruefe(!!kiWc('claude'), 'Ebene für Claude angelegt');
      await foto('offen');

      // Zusammenfassen über den Knopf im Kopf
      await ui("document.querySelector('.ki-knoepfe .ib').click(); 1"); await w(4500);
      const empfangen = await kiWc('claude').executeJavaScript('window.empfangen');
      pruefe(empfangen.length === 1 && /Fasse diese Webseite/.test(empfangen[0]) && /Schlangenmethode/.test(empfangen[0]), 'Seite kam zusammengefasst bei der KI an (' + (empfangen[0] || '').length + ' Zeichen)');
      await foto('zusammenfassen');

      // Rechtsklick auf markierten Text: Menü mit KI-Einträgen
      await tb.executeJavaScript("(() => { const p = document.querySelectorAll('article p')[2]; const r = document.createRange(); r.selectNodeContents(p); getSelection().removeAllRanges(); getSelection().addRange(r); const b = p.getBoundingClientRect(); return [b.left + 60, b.top + 10]; })()").then(async ([x, y]) => {
        tb.focus();
        tb.sendInputEvent({ type: 'mouseDown', button: 'right', x: Math.round(x), y: Math.round(y), clickCount: 1 });
        tb.sendInputEvent({ type: 'mouseUp', button: 'right', x: Math.round(x), y: Math.round(y), clickCount: 1 });
      });
      await w(1200);
      z = g.zustand();
      const menue = g.fensterListe()[0].menue;
      pruefe(!!menue && menue.punkte.some((p) => p.text === 'Mit Claude erklären'), 'Rechtsklick-Menü hat „Mit Claude erklären“');
      await foto('rechtsklick');
      const erk = menue && menue.punkte.find((p) => p.text === 'Mit Claude erklären');
      if (erk) g.befehl('menueWahl', { id: erk.id });
      await w(4000);
      const empf2 = await kiWc('claude').executeJavaScript('window.empfangen');
      pruefe(empf2.length === 2 && /Erkläre mir/.test(empf2[1]) && /Schlangenmethode/.test(empf2[1]), 'Markierter Text kam zum Erklären an');
      await foto('erklaeren');

      // Umschalten auf ChatGPT, Seite geben ohne Abschicken
      await ui("[...document.querySelectorAll('.ki-wahl')][1].click(); 1"); await w(2500);
      pruefe(g.zustand().ki.wahl === 'chatgpt' && !!kiWc('chatgpt'), 'Umschalten auf ChatGPT');
      g.befehl('kiAuftrag', { was: 'seite' }); await w(3500);
      const feld = await kiWc('chatgpt').executeJavaScript("document.getElementById('eingabe').innerText.length");
      const gesendet = await kiWc('chatgpt').executeJavaScript('window.empfangen.length');
      pruefe(feld > 200 && gesendet === 0, 'Seite steht im Eingabefeld, nicht abgeschickt');
      await foto('seite-geben');
      pruefe(g.zustand().ki.meldung !== '', 'Meldung „Schreib deine Frage dazu“ steht da');

      // Zwischenablage wieder hergestellt?
      const { clipboard } = require('electron');
      await clipboard.writeText('VORHER');
      await ui("[...document.querySelectorAll('.ki-wahl')][0].click(); 1"); await w(800);
      g.befehl('kiAuftrag', { was: 'erklaeren', text: 'Glimm' }); await w(3500);
      pruefe((await clipboard.readText()) === 'VORHER', 'Zwischenablage danach wieder wie vorher');

      // Mehr-Menü
      await ui("document.querySelectorAll('.ki-knoepfe .ib')[2].click(); 1"); await w(900);
      await foto('mehr-menue');
      g.befehl('menueZu'); await w(400);

      // Tastenkürzel zu und auf
      const tk = (k) => { const e = g.fenster().webContents; e.sendInputEvent({ type: 'keyDown', keyCode: k, modifiers: ['control', 'shift'] }); };
      tk('K'); await w(800);
      pruefe(!g.zustand().ki.an, 'Strg+Umschalt+K schließt');
      tk('K'); await w(1200);
      pruefe(g.zustand().ki.an, 'Strg+Umschalt+K öffnet wieder');

      // Hell, breit, Leiste rechts, seitliche Tabs
      g.befehl('design', { wert: 'hell' }); g.befehl('kiEinst', { schluessel: 'breite', wert: 'breit' }); await w(1500);
      await foto('hell-breit');
      g.befehl('layout', { schluessel: 'seite', wert: 'rechts' }); g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' }); g.befehl('kiEinst', { schluessel: 'breite', wert: 'mittel' }); await w(1600);
      const rk = g.fensterListe()[0].ki.views.claude.getBounds();
      await foto('rechts-seitlich');
      pruefe(rk.x > 400, 'KI-Seite bei Leiste rechts zwischen Seite und Leiste (x=' + rk.x + ')');
      g.befehl('layout', { schluessel: 'seite', wert: 'links' }); g.befehl('layout', { schluessel: 'tabs', wert: 'oben' }); g.befehl('design', { wert: 'daemmerung' }); await w(1200);

      // Einstellungen
      g.befehl('seite', { name: 'einstellungen' }); await w(1200);
      await ui("(() => { einstellungenZeigen('ki'); const k = [...document.querySelectorAll('.ekarte')].find((x) => x.querySelector('.lbl').textContent === 'KI-Seite'); k.scrollIntoView({ block: 'start' }); return 1; })()"); await w(700);
      await foto('einstellungen');
      g.befehl('ki', { an: false }); await w(900);
      await foto('einstellungen-zu');

      // Einrichtung: neuer Schritt „KI“
      g.befehl('seite', { name: 'willkommen' }); await w(900);
      await ui('wSchritt = 4; teile.wSig = ""; zeichneWillkommen(); 1'); await w(900);
      await foto('einrichtung');

      // Privates Fenster: kein KI-Knopf
      g.befehl('privatesFenster', {}); await w(2500);
      const pf = g.fensterListe().find((f) => f.privat);
      const knopfDa = await pf.win.webContents.executeJavaScript("!document.querySelector('.kiknopf').hidden");
      pruefe(!knopfDa, 'Privates Fenster hat keinen KI-Knopf');
      await foto('privat');
      console.log(fehler.length ? 'FEHLER: ' + fehler.length : 'ALLES OK');
      console.log('FERTIG');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    fs.writeFileSync(ziel + '/ende', '');
    server.close();
    await w(800);
    require('electron').app.quit();
  })();
};
