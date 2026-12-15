// Funken testen: Text markieren + Blase klicken, Alt+Klick auf Bild und Link, Rechtsklick-Weg,
// Sammlung öffnen, Einkaufsliste an die (Test-)KI, Einstellungen, Bühnenwechsel, privates Fenster.
// Aufruf (Xvfb auf :99): GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/funken.js GLIMM_TEST_ZIEL=/tmp/funken electron .
// Der Test startet selbst einen Webserver (Port 8768) mit Rezept- und Shop-Seite und macht
// Bildschirmfotos vom ganzen Bildschirm (ImageMagick import), damit die Webseite mit drauf ist.
module.exports = function (g) {
  const fs = require('fs');
  const path = require('path');
  const { nativeImage } = require('electron');
  const { execFileSync } = require('child_process');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/funken';
  fs.mkdirSync(ziel, { recursive: true });
  const web = 'http://127.0.0.1:8768/';
  // Ein buntes Testbild (Pfannkuchen-Farben), ohne Binärdatei im Repo
  const B = 320, H = 220;
  const pixel = Buffer.alloc(B * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = (y * B + x) * 4;
    const d = Math.hypot(x - B / 2, y - H / 2) / 120;
    const teig = d < 1;
    pixel[i] = teig ? 70 : 60; pixel[i + 1] = teig ? 170 - d * 60 : 90; pixel[i + 2] = teig ? 235 - d * 40 : 140; pixel[i + 3] = 255;   // BGRA
  }
  const BILD = nativeImage.createFromBitmap(pixel, { width: B, height: H }).toPNG();
  const STIL = '<style>body{font:17px/1.6 Georgia,serif;margin:0;background:#fff;color:#222}main{max-width:720px;margin:40px auto;padding:0 24px}h1{font:700 34px/1.2 system-ui,sans-serif}ul{padding-left:22px}a{color:#0a58ca}img{border-radius:12px;display:block;margin:18px 0}</style>';
  const REZEPT = '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Fluffige Pfannkuchen – Omas Küche</title>' + STIL + '</head><body><main>' +
    '<h1>Fluffige Pfannkuchen wie bei Oma</h1>' +
    '<img id="bild" src="/pfannkuchen.png" alt="Pfannkuchen-Stapel mit Ahornsirup" width="320" height="220">' +
    '<p id="zutaten">Für 4 Personen brauchst du 250 g Mehl, 3 Eier, 400 ml Milch, 1 Päckchen Backpulver, 2 EL Zucker und eine Prise Salz. Zum Braten etwas Butter.</p>' +
    '<p>Alles glatt rühren und den Teig 10 Minuten quellen lassen. Dann portionsweise in heißer Butter goldbraun backen.</p>' +
    '<p>Dazu passt: <a id="link" href="https://example.org/ahornsirup">Ahornsirup aus Kanada im Test</a>.</p></main></body></html>';
  const server = require('http').createServer((req, res) => {
    if (req.url.startsWith('/pfannkuchen.png')) { res.writeHead(200, { 'Content-Type': 'image/png' }); res.end(BILD); return; }
    if (req.url.startsWith('/ki.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(fs.readFileSync(path.join(__dirname, 'ki-seite.html'))); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(REZEPT);
  }).listen(8768, '127.0.0.1');
  process.env.GLIMM_KI_URL = web + 'ki.html';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  let nr = 0;
  const foto = (n) => { nr += 1; try { execFileSync('import', ['-window', 'root', path.join(ziel, String(nr).padStart(2, '0') + '-' + n + '.png')]); } catch (e) { console.log('FOTO FEHLER', e.message); } };
  const fehler = [];
  const pruefe = (ok, text) => { console.log((ok ? 'OK   ' : 'FEHLT ') + text); if (!ok) fehler.push(text); };
  const klick = async (wc, x, y, mod) => {
    const m = mod ? [mod] : [];
    wc.sendInputEvent({ type: 'mouseMove', x: x, y: y, modifiers: m });
    wc.sendInputEvent({ type: 'mouseDown', x: x, y: y, button: 'left', clickCount: 1, modifiers: m });
    await w(40);
    wc.sendInputEvent({ type: 'mouseUp', x: x, y: y, button: 'left', clickCount: 1, modifiers: m });
  };
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(1500);
      const z0 = g.zustand();
      pruefe(z0.funken === 0 && typeof z0.funkenStand === 'string', 'Zustand kennt Funken (0)');
      pruefe(!('glut' in z0) && z0.tabs.every((t) => !('kuehl' in t)), 'Glut-Tabs sind raus');
      foto('leer-start');
      await ui('teile.funkenK.click(); 1'); await w(700);
      foto('sammlung-leer');
      await ui('schliesseMenue(); 1'); await w(300);

      g.befehl('gehe', { text: web + 'rezept.html' }); await w(2200);
      const wc = g.tabWc();
      // 1. Text per Maus markieren (echte Ziehbewegung), dann die Blase anklicken
      const r = await wc.executeJavaScript("(() => { const p = document.getElementById('zutaten'); const r = p.getBoundingClientRect(); return { l: r.left, t: r.top, b: r.bottom, w: r.width }; })()");
      const sx = Math.round(r.l + 2), sy = Math.round(r.t + 12), ex = Math.round(r.l + r.w - 30), ey = Math.round(r.b - 10);
      wc.sendInputEvent({ type: 'mouseMove', x: sx, y: sy });
      wc.sendInputEvent({ type: 'mouseDown', x: sx, y: sy, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 8; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(sx + (ex - sx) * i / 8), y: Math.round(sy + (ey - sy) * i / 8), button: 'left', modifiers: ['leftButtonDown'] }); await w(25); }
      wc.sendInputEvent({ type: 'mouseUp', x: ex, y: ey, button: 'left', clickCount: 1 });
      await w(600);
      const sel = await wc.executeJavaScript("(() => { const s = getSelection(); const r = s.getRangeAt(0).getBoundingClientRect(); return { text: s.toString(), l: r.left, t: r.top, w: r.width }; })()");
      pruefe(sel.text.length > 20, 'Text markiert: ' + sel.text.slice(0, 40) + '…');
      foto('blase');
      await klick(wc, Math.round(sel.l + sel.w / 2), Math.round(sel.t - 10 - 17));
      await w(200);
      foto('blase-gesammelt');
      await w(900);
      let liste = g.funken();
      pruefe(liste.length === 1 && liste[0].art === 'text' && /250 g Mehl/.test(liste[0].text), 'Blase sammelt den markierten Text');
      pruefe(g.zustand().funken === 1, 'Knopf zeigt 1');

      // 2. Alt+Klick aufs Bild
      const b = await wc.executeJavaScript("(() => { const r = document.getElementById('bild').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()");
      await klick(wc, Math.round(b.x), Math.round(b.y), 'alt');
      await w(1500);
      liste = g.funken();
      pruefe(liste[0] && liste[0].art === 'bild' && /pfannkuchen\.png/.test(liste[0].ziel), 'Alt+Klick sammelt das Bild');
      pruefe(liste[0] && /^data:image\/jpeg;base64,/.test(liste[0].bild), 'Bild hat eine Vorschau');
      pruefe(liste[0] && liste[0].text === 'Pfannkuchen-Stapel mit Ahornsirup', 'Bild-Funke hat den Alt-Text');

      // 3. Alt+Klick auf den Link (darf nicht navigieren)
      const l = await wc.executeJavaScript("(() => { const r = document.getElementById('link').getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; })()");
      await klick(wc, Math.round(l.x), Math.round(l.y), 'alt');
      await w(900);
      liste = g.funken();
      pruefe(liste[0] && liste[0].art === 'link' && liste[0].ziel === 'https://example.org/ahornsirup', 'Alt+Klick sammelt den Link');
      pruefe(/rezept\.html/.test(wc.getURL()), 'Alt+Klick auf Link navigiert nicht');

      // 4. Weg über den Rechtsklick (gleiche Funktion) und doppelt sammeln
      g.funkeSammeln({ art: 'text', text: 'Einkauf extra: 500 g Blaubeeren und 1 Becher Schmand' });
      g.funkeSammeln({ art: 'text', text: 'Einkauf extra: 500 g Blaubeeren und 1 Becher Schmand' });
      await w(500);
      pruefe(g.funken().length === 4, 'Doppelter Funke wird nicht doppelt gesammelt');

      // 5. Sammlung öffnen
      await ui('teile.funkenK.click(); 1'); await w(900);
      const eintraege = await ui("document.querySelectorAll('.funkenmenue .fein').length");
      pruefe(eintraege === 4, 'Sammlung zeigt 4 Funken (' + eintraege + ')');
      pruefe(await ui("!!document.querySelector('.funkenmenue .fbild img')"), 'Sammlung zeigt die Bildvorschau');
      foto('sammlung');
      // Einen löschen
      await ui("document.querySelectorAll('.funkenmenue .fein .zu')[1].click(); 1"); await w(800);
      pruefe(g.funken().length === 3, 'Löschen in der Sammlung');
      foto('sammlung-nach-loeschen');

      // 6. Einkaufsliste an die KI
      await ui("[...document.querySelectorAll('.fkiknopf')].find((k) => k.textContent.includes('Einkaufsliste')).click(); 1");
      await w(5000);
      const f = g.fensterListe()[0];
      const kiwc = f.ki && f.ki.views.claude ? f.ki.views.claude.webContents : null;
      const empfangen = kiwc ? await kiwc.executeJavaScript('window.empfangen || ""') : '';
      pruefe(/Einkaufsliste/.test(empfangen) && /250 g Mehl/.test(empfangen) && /Blaubeeren/.test(empfangen), 'KI bekommt Einkaufsliste-Auftrag mit allen Funken');
      foto('ki-einkaufsliste');
      g.befehl('ki', { an: false }); await w(800);

      // 7. Neue Bühne: eigene, leere Sammlung
      g.befehl('buehneNeu', { name: 'Arbeit', design: 'nebel', farbe: '#7C7CFF' }); await w(3000);
      const zb = g.zustand();
      if (zb.bereich !== 'privat') pruefe(zb.funken === 0, 'Neue Bühne hat eigene, leere Sammlung');
      g.befehl('bereich', { id: 'privat' }); await w(2800);
      pruefe(g.zustand().funken === 3, 'Zurück auf Alltag: wieder 3 Funken');

      // 8. Einstellungen
      g.befehl('seite', { name: 'einstellungen' }); await w(1000);
      await ui("[...document.querySelectorAll('.ekarte')].find((k) => k.textContent.startsWith('Funken')).scrollIntoView({ block: 'center' }); 1"); await w(500);
      foto('einstellungen');
      g.befehl('funkenBlase'); await w(300);
      pruefe(g.zustand().einst.funkenBlase === false, 'Blase abschaltbar');
      g.befehl('funkenBlase'); await w(300);

      // 9. Seitlich-Layout + Hell
      g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' });
      g.befehl('design', { wert: 'hell' }); await w(1000);
      g.befehl('gehe', { text: web + 'rezept.html' }); await w(1800);
      await ui('teile.funkenK.click(); 1'); await w(900);
      foto('sammlung-hell-seitlich');
      await ui('schliesseMenue(); 1');
      g.befehl('layout', { schluessel: 'tabs', wert: 'oben' });
      g.befehl('design', { wert: 'dunkel' }); await w(800);

      // 10. Privates Fenster sammelt nie
      g.befehl('privatesFenster'); await w(2000);
      const pf = g.fensterListe().find((x) => x.privat);
      if (pf) {
        g.befehlIn(pf, 'gehe', { text: web + 'rezept.html' }); await w(1500);
        const pwc = g.tabWc(pf);
        const info = await pwc.executeJavaScript("1");
        void info;
        pruefe(g.funkeSammeln({ art: 'text', text: 'privat' }) === false, 'Privates Fenster sammelt nicht');
      }
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); fehler.push('Absturz'); }
    console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'ALLES OK');
    server.close();
    await w(500);
    require('electron').app.quit();
  })();
};
