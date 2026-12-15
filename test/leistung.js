// Schlafende Tabs, Leseansicht und Bild-in-Bild testen.
// Aufruf (Xvfb auf :99):
//   HOME=/tmp/leistung-home DISPLAY=:99 GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/leistung.js GLIMM_TEST_ZIEL=/tmp/leistung electron . --no-sandbox
// Startet selbst einen Webserver (Port 8771) mit Artikel-, Video- und Formularseite und macht Bildschirmfotos (ImageMagick import).
module.exports = function (g) {
  const fs = require('fs');
  const path = require('path');
  const { app } = require('electron');
  const { execFileSync } = require('child_process');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/leistung';
  fs.mkdirSync(ziel, { recursive: true });
  const web = 'http://127.0.0.1:8771/';
  const absatz = (i) => '<p>Absatz ' + i + ': Wer im Herbst durch die Weinberge an der Mosel wandert, sieht die Hänge in Gold und Rot leuchten. ' +
    'Zwischen den Reben führen schmale Pfade bergauf, und oben wartet ein Blick über das ganze Tal, auf Dörfer, Brücken und den Fluss, der sich in weiten Schleifen durch die Landschaft zieht. ' +
    'Am besten startet man früh am Morgen, wenn der Nebel noch über dem Wasser liegt.</p>';
  const SEITEN = {
    artikel: '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Herbst an der Mosel – Wandermagazin</title><style>body{margin:0;font:16px/1.5 Arial;background:#fff}' +
      '.werbung{background:#ffeb3b;padding:30px;margin:10px;font:bold 22px Arial}nav{background:#222;color:#fff;padding:14px}aside{float:right;width:220px;background:#eee;padding:10px;margin:10px}main{padding:20px 40px}</style></head><body>' +
      '<nav>Wandermagazin · Start · Touren · Ausrüstung · Abo · Login</nav><div class="werbung">JETZT 50 % RABATT AUF WANDERSCHUHE!!!</div>' +
      '<aside>Beliebt: Die 10 schönsten Hütten · Newsletter abonnieren · Gewinnspiel</aside>' +
      '<main><article><h1>Herbst an der Mosel: Die schönste Weinbergtour</h1><p class="autor">Von Lena Berger</p>' +
      [1, 2, 3].map(absatz).join('') + '<h2>Die Strecke</h2>' + [4, 5].map(absatz).join('') +
      '<blockquote>„Der Calmont ist der steilste Weinberg Europas – und jeden Schritt wert.“</blockquote>' + [6, 7, 8, 9, 10, 11, 12].map(absatz).join('') +
      '<div class="werbung">Anzeige: Kredit ohne Schufa</div>' + [13, 14, 15, 16].map(absatz).join('') + '</article></main>' +
      '<script>document.title = document.title;</script></body></html>',
    video: '<!doctype html><html><head><meta charset="utf-8"><title>Video – Kanal</title><style>body{margin:0;background:#111;color:#eee;font:15px Arial}video{display:block;width:640px;height:360px;margin:30px auto;background:#000}</style></head><body>' +
      '<video id="v" muted playsinline></video><p style="text-align:center">Ein Test-Video aus einer Leinwand.</p><canvas id="c" width="640" height="360" style="display:none"></canvas>' +
      '<script>const c=document.getElementById("c"),x=c.getContext("2d");let i=0;setInterval(()=>{i++;x.fillStyle="hsl("+(i*3%360)+",70%,45%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="bold 64px Arial";x.fillText("Glimm "+i,160,200)},40);' +
      'const v=document.getElementById("v");v.srcObject=c.captureStream(25);v.play();</script></body></html>',
    formular: '<!doctype html><html><head><meta charset="utf-8"><title>Kontakt</title></head><body><form><textarea id="t"></textarea></form></body></html>',
    lang: '<!doctype html><html><head><meta charset="utf-8"><title>Lange Seite</title></head><body style="font:16px Arial">' + Array.from({ length: 200 }, (_, i) => '<p>Zeile ' + i + '</p>').join('') + '</body></html>'
  };
  const server = require('http').createServer((req, res) => {
    const n = req.url.replace(/^\//, '').split('?')[0];
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(SEITEN[n] || SEITEN.artikel);
  }).listen(8771, '127.0.0.1');
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const seite = (id, c) => g.tabIntern(id).view.webContents.executeJavaScript(c);
  let nr = 0;
  const foto = (n) => { nr += 1; try { execFileSync('import', ['-window', 'root', path.join(ziel, String(nr).padStart(2, '0') + '-' + n + '.png')]); } catch (e) { console.log('FOTO FEHLER', e.message); } };
  const fehler = [];
  const pruefe = (ok, text) => { console.log((ok ? 'OK   ' : 'FEHLT ') + text); if (!ok) fehler.push(text); };
  const tab = (id) => g.zustand().tabs.find((t) => t.id === id);
  const renderer = () => app.getAppMetrics().filter((m) => m.type === 'Tab').length;
  const taste = (wc, key) => { wc.sendInputEvent({ type: 'keyDown', keyCode: key }); wc.sendInputEvent({ type: 'keyUp', keyCode: key }); };
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(1200);
      g.fenster().setBounds({ x: 0, y: 0, width: 1400, height: 880 });
      await w(400);

      // ---------- Leseansicht ----------
      g.befehl('gehe', { text: web + 'artikel' }); await w(1800);
      const artikel = g.zustand().aktiv;
      pruefe(tab(artikel).lesbar, 'Artikel gilt als lesbar');
      pruefe(await ui('!teile.lesenK.hidden'), 'Buch-Knopf im Adressfeld sichtbar');
      foto('artikel-original');
      await ui('teile.lesenK.click(); 1'); await w(900);
      pruefe(tab(artikel).lesen, 'Leseansicht ist an');
      pruefe(await seite(artikel, '!!document.querySelector("glimm-lesen")'), 'Ebene liegt über der Seite');
      pruefe(await ui('teile.lesenK.classList.contains("voll")'), 'Buch-Knopf leuchtet');
      foto('leseansicht');
      // Schrift größer (über die Einstellung, die die Ebene schickt) und Sepia
      g.befehl('neuLaden'); await w(1500);
      pruefe(!tab(artikel).lesen, 'Neu laden schließt die Leseansicht');
      g.befehl('lesen'); await w(900);
      pruefe(tab(artikel).lesen, 'Befehl öffnet sie wieder');
      taste(g.tabIntern(artikel).view.webContents, 'Escape'); await w(500);
      pruefe(!tab(artikel).lesen && !(await seite(artikel, '!!document.querySelector("glimm-lesen")')), 'Esc schließt die Leseansicht');
      // Sepia per Klick oben in der Ebene, dann ein Stück runterscrollen (Titel wandert in den Kopf)
      g.befehl('lesen'); await w(900);
      const wcA = g.tabIntern(artikel).view.webContents;
      const klick = (x, y) => { wcA.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }); wcA.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 }); };
      const b = g.tabIntern(artikel).view.getBounds();
      klick(b.width - 168, 27); await w(500);
      pruefe(g.zustand().einst.lesen.thema === 'sepia', 'Sepia gewählt und gemerkt');
      wcA.sendInputEvent({ type: 'mouseWheel', x: 400, y: 400, deltaX: 0, deltaY: -900 }); await w(900);
      foto('leseansicht-sepia');

      // ---------- Bild-in-Bild ----------
      g.befehl('neuerTab', { url: web + 'video' }); await w(2000);
      const video = g.zustand().aktiv;
      pruefe(tab(video).video, 'Video wird erkannt');
      pruefe(await ui('!teile.pipK.hidden && teile.lesenK.hidden'), 'Bild-in-Bild-Knopf sichtbar, Buch nicht');
      await ui('teile.pipK.click(); 1'); await w(1500);
      pruefe(tab(video).pip, 'Knopf startet Bild-in-Bild');
      pruefe(await seite(video, '!!document.pictureInPictureElement'), 'Seite meldet Bild-in-Bild');
      foto('bild-in-bild');
      await ui('teile.pipK.click(); 1'); await w(1000);
      pruefe(!tab(video).pip, 'Knopf beendet Bild-in-Bild');
      // Automatisch beim Tab-Wechsel
      g.befehl('waehle', { id: artikel }); await w(1500);
      pruefe(tab(video).pip, 'Tab-Wechsel: Video schwebt weiter');
      foto('auto-pip');
      g.befehl('waehle', { id: video }); await w(1200);
      pruefe(!tab(video).pip, 'Zurück im Tab: Video wieder auf der Seite');
      g.befehl('pipAuto'); await w(200);
      g.befehl('waehle', { id: artikel }); await w(1200);
      pruefe(!tab(video).pip, 'Ohne Automatik kein Bild-in-Bild');
      g.befehl('pipAuto');

      // ---------- Schlafende Tabs ----------
      g.befehl('neuerTab', { url: web + 'lang' }); await w(1200);
      const lang = g.zustand().aktiv;
      g.befehl('gehe', { text: web + 'lang?zwei' }); await w(1200);
      await seite(lang, 'window.scrollTo(0, 1500); 1'); await w(400);
      g.befehl('neuerTab', { url: web + 'formular' }); await w(1200);
      const formular = g.zustand().aktiv;
      g.tabIntern(formular).view.webContents.focus();
      await seite(formular, 'document.getElementById("t").focus(); 1');
      g.tabIntern(formular).view.webContents.insertText('Hallo, ich hätte gern');
      await w(500);
      g.befehl('neuerTab'); await w(800);
      const vorher = renderer();
      g.schlafTakt(31 * 60000); await w(1500);
      let z = g.zustand();
      pruefe(z.tabs.find((t) => t.id === lang).schlafend, 'Langer Tab schläft nach 30 Minuten');
      pruefe(z.tabs.find((t) => t.id === artikel).schlafend, 'Artikel schläft');
      pruefe(!z.tabs.find((t) => t.id === formular).schlafend, 'Tab mit angefangener Eingabe bleibt wach');
      pruefe(!z.tabs.find((t) => t.id === video).schlafend, 'Tab mit laufendem Video bleibt wach');
      const nachher = renderer();
      console.log('Renderer vorher', vorher, 'nachher', nachher, 'Stand', JSON.stringify(z.schlaf));
      pruefe(nachher < vorher, 'Weniger Seitenprozesse (' + vorher + ' → ' + nachher + ')');
      pruefe(z.schlaf.schlafend >= 2, 'Zustand zählt schlafende Tabs');
      foto('tabs-schlafen');
      // Aufwachen: gleiche Adresse, Zurück geht, Scrollstelle wieder da
      g.befehl('waehle', { id: lang }); await w(2000);
      z = g.zustand();
      const t = z.tabs.find((x) => x.id === lang);
      pruefe(!t.schlafend && /lang\?zwei$/.test(t.url), 'Aufgewacht mit gleicher Adresse');
      pruefe(t.zurueck, 'Zurück-Verlauf ist noch da');
      const y = await seite(lang, 'window.scrollY');
      pruefe(y > 1000, 'Scrollstelle wieder da (' + y + ')');
      // Immer wach
      g.befehl('wach', { id: lang }); await w(200);
      g.befehl('waehle', { id: formular }); await w(500);
      g.schlafTakt(31 * 60000); await w(800);
      pruefe(!tab(lang).schlafend && tab(lang).wach, '„Immer wach“ schläft nie');
      // Von Hand schlafen legen (Rechtsklick › Schlafen legen)
      g.befehl('wach', { id: lang });
      g.befehl('tabSchlafen', { id: lang }); await w(600);
      pruefe(tab(lang).schlafend, 'Rechtsklick „Schlafen legen“ geht');
      // ---------- Tipps „Probier mal …“ ----------
      const schwebe = (c) => g.schwebeWc().executeJavaScript(c);
      g.befehl('waehle', { id: artikel }); await w(2500);
      g.tippReset();
      pruefe(tab(artikel).lesbar, 'Artikel nach dem Aufwachen wieder lesbar');
      g.tippTakt(5000); await w(600);
      pruefe(!(await schwebe('!!document.querySelector(".stipp")')), 'Kein Tipp nach 5 Sekunden');
      g.tippTakt(30000); await w(900);
      pruefe(await schwebe('!!document.querySelector(".stipp")'), 'Tipp „Leseansicht“ erscheint nach einer Weile auf dem Artikel');
      foto('tipp-lesen');
      await schwebe('document.querySelector(".stipp .knopf2.voll").click(); 1'); await w(1000);
      pruefe(tab(artikel).lesen, '„Zeig mal“ öffnet die Leseansicht');
      pruefe(!(await schwebe('!!document.querySelector(".stipp")')), 'Tipp ist danach weg');
      g.tippTakt(60000); await w(500);
      pruefe(!(await schwebe('!!document.querySelector(".stipp")')), 'Erledigter Tipp kommt nicht wieder');
      g.befehl('lesen'); await w(500);
      // Hin und her zwischen zwei Tabs -> geteilte Ansicht vorschlagen
      for (let i = 0; i < 3; i++) { g.befehl('waehle', { id: lang }); await w(250); g.befehl('waehle', { id: formular }); await w(250); }
      g.tippTakt(0); await w(900);
      const tippText = await schwebe('(document.querySelector(".stipp b") || {}).textContent || ""');
      pruefe(/nebeneinander/.test(tippText), 'Hin und her: Tipp „geteilte Ansicht“ (' + tippText + ')');
      foto('tipp-teilen');
      await schwebe('document.querySelector(".stipp .knopf2.voll").click(); 1'); await w(1200);
      pruefe(g.zustand().teilung && [g.zustand().teilung.links, g.zustand().teilung.rechts].includes(lang), 'Tipp teilt die beiden Tabs');
      g.befehl('teilenAuf'); await w(400);
      // Keine Tipps mehr
      g.befehl('neuerTab', { url: web + 'video' }); await w(1500);
      g.tippTakt(40000); await w(800);
      pruefe(await schwebe('!!document.querySelector(".stipp")'), 'Tipp „Bild-in-Bild“ bei laufendem Video');
      await schwebe('document.querySelector(".stipp-nie").click(); 1'); await w(500);
      pruefe(g.zustand().einst.tipps.an === false, '„Keine Tipps mehr“ schaltet sie ab');

      // Einstellungen
      g.befehl('schlafen', { nach: 60 }); await w(100);
      pruefe(g.zustand().einst.schlafen.nach === 60, 'Zeit einstellbar');
      g.befehl('seite', { name: 'einstellungen' }); await w(1200);
      await ui("document.querySelectorAll('.ekarte .lbl').forEach((l) => { if (l.textContent === 'Tabs & Videos') l.scrollIntoView({ block: 'start' }); }); 1"); await w(500);
      foto('einstellungen');
    } catch (e) {
      console.log('ABBRUCH', e && e.stack);
      fehler.push('Abbruch');
    }
    console.log(fehler.length ? 'FEHLER: ' + fehler.length + ' – ' + fehler.join(' | ') : 'ALLES OK');
    server.close();
    app.exit(fehler.length ? 1 : 0);
  })();
};
