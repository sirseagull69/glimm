// Funken testen: Halten und Alt+Markieren, Alt+Klick auf Bild und Link, Rechtsklick-Weg, Leiste mit Themen,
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
      await ui('teile.funkenK.click(); 1'); await w(900);
      foto('leiste-leer');
      await ui('teile.funkenK.click(); 1'); await w(500);

      g.befehl('gehe', { text: web + 'rezept.html' }); await w(2200);
      const wc = g.tabWc();
      // 1a. Normal markieren: nichts passiert (keine Blase mehr)
      const r = await wc.executeJavaScript("(() => { const p = document.getElementById('zutaten'); const r = p.getBoundingClientRect(); return { l: r.left, t: r.top, b: r.bottom, w: r.width }; })()");
      const sx = Math.round(r.l + 2), sy = Math.round(r.t + 12), ex = Math.round(r.l + r.w - 30), ey = Math.round(r.b - 10);
      const ziehe = async (mod, halten) => {
        const m = mod ? [mod] : [];
        wc.sendInputEvent({ type: 'mouseMove', x: sx, y: sy, modifiers: m });
        wc.sendInputEvent({ type: 'mouseDown', x: sx, y: sy, button: 'left', clickCount: 1, modifiers: m });
        for (let i = 1; i <= 8; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(sx + (ex - sx) * i / 8), y: Math.round(sy + (ey - sy) * i / 8), button: 'left', modifiers: m.concat(['leftButtonDown']) }); await w(25); }
        if (halten) await halten();
        wc.sendInputEvent({ type: 'mouseUp', x: ex, y: ey, button: 'left', clickCount: 1, modifiers: m });
      };
      await ziehe(null, null);
      await w(900);
      pruefe(g.funken().length === 0, 'Normales Markieren sammelt nichts');
      await wc.executeJavaScript("getSelection().removeAllRanges(); 1"); await w(200);
      // 1b. Markieren und halten: Ring füllt sich, dann gesammelt
      await ziehe(null, async () => { await w(650); foto('halten-ring'); await w(700); });
      await w(700);
      let liste = g.funken();
      pruefe(liste.length === 1 && liste[0].art === 'text' && /250 g Mehl/.test(liste[0].text), 'Halten sammelt den markierten Text');
      pruefe(g.zustand().funken === 1, 'Knopf zeigt 1');
      // 1c. Mit Alt markieren: sofort gesammelt
      await wc.executeJavaScript("getSelection().removeAllRanges(); 1");
      const r2 = await wc.executeJavaScript("(() => { const p = document.querySelectorAll('p')[1]; const r = p.getBoundingClientRect(); return { l: r.left, t: r.top, b: r.bottom, w: r.width }; })()");
      wc.sendInputEvent({ type: 'mouseDown', x: Math.round(r2.l + 2), y: Math.round(r2.t + 10), button: 'left', clickCount: 1, modifiers: ['alt'] });
      for (let i = 1; i <= 6; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(r2.l + 2 + (r2.w - 40) * i / 6), y: Math.round(r2.t + 10 + (r2.b - r2.t - 20) * i / 6), button: 'left', modifiers: ['alt', 'leftButtonDown'] }); await w(25); }
      wc.sendInputEvent({ type: 'mouseUp', x: Math.round(r2.l + r2.w - 38), y: Math.round(r2.b - 10), button: 'left', clickCount: 1, modifiers: ['alt'] });
      await w(800);
      liste = g.funken();
      pruefe(liste.length === 2 && /quellen lassen/.test(liste[0].text), 'Alt+Markieren sammelt sofort');
      await wc.executeJavaScript("getSelection().removeAllRanges(); 1");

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
      pruefe(g.funken().length === 5, 'Doppelter Funke wird nicht doppelt gesammelt');

      // 5. Leiste öffnen
      await ui('teile.funkenK.click(); 1'); await w(1200);
      pruefe(g.zustand().funkenLeiste.offen === true, 'Knopf öffnet die Funken-Leiste');
      const seiteB = g.tabWc() && (await wc.executeJavaScript('innerWidth'));
      pruefe(seiteB < 1440 - 64 - 340, 'Webseite rückt für die Leiste zur Seite (' + seiteB + ' px)');
      const karten = await ui("document.querySelectorAll('#funkenleiste .fkarte').length");
      pruefe(karten === 5, 'Leiste zeigt 5 Funken (' + karten + ')');
      pruefe(await ui("!!document.querySelector('#funkenleiste .fkbild[src^=\"data:\"]')"), 'Leiste zeigt die Bildvorschau');
      foto('leiste');
      // Themen anlegen: „Pfannkuchen“ und „Einkauf“
      await ui("document.querySelector('.flneu').click(); 1"); await w(700);
      await ui("(() => { const i = document.querySelector('input.fthname'); i.value = 'Pfannkuchen'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); })(); 1"); await w(700);
      let zt = g.zustand();
      const themen1 = await ui("[...document.querySelectorAll('#funkenleiste .fthema b')].map((b) => b.textContent)");
      pruefe(themen1.includes('Pfannkuchen'), 'Thema anlegen und benennen (' + themen1.join(', ') + ')');
      // Neue Funken landen im Ziel-Thema
      g.funkeSammeln({ art: 'text', text: 'Tipp: Teig mit Mineralwasser wird extra fluffig' }); await w(900);
      const imThema = await ui("[...document.querySelectorAll('#funkenleiste .fthema')].find((t) => t.querySelector('b').textContent === 'Pfannkuchen').querySelectorAll('.fkarte').length");
      pruefe(imThema === 1, 'Neuer Funke landet im Ziel-Thema');
      // Funken per Befehl (wie Ziehen) ins Thema legen
      const ids = g.funken().filter((f) => f.art !== 'link').map((f) => f.id);
      const thema = (await ui("document.querySelector('#funkenleiste .fthema').dataset.thema"));
      for (const id of ids.slice(1, 3)) g.befehl('funkeThema', { id: id, thema: thema });
      await w(400);
      g.befehl('themaNeu', { name: 'Einkauf', funke: g.funken().find((f) => /Blaubeeren/.test(f.text)).id }); await w(400);
      g.befehl('funkenZiel', { thema: '' }); await w(800);
      const themen = await ui("[...document.querySelectorAll('#funkenleiste .fthema')].map((t) => t.querySelector('b').textContent + ':' + t.querySelectorAll('.fkarte').length)");
      pruefe(themen.length === 3, 'Drei Abschnitte: ' + themen.join(', '));
      foto('leiste-themen');
      // Echtes Ziehen per HTML5-Drag (über Ereignisse in der Oberfläche)
      const gezogen = await ui(`(() => {
        const karte = [...document.querySelectorAll('#funkenleiste .fkarte')].find((k) => k.querySelector('.fklink'));
        const ziel = [...document.querySelectorAll('#funkenleiste .fthema')].find((t) => t.querySelector('b').textContent === 'Einkauf');
        if (!karte || !ziel) return 'fehlt';
        const dt = new DataTransfer();
        karte.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
        const r = ziel.getBoundingClientRect();
        ziel.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.bottom - 4 }));
        ziel.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.bottom - 4 }));
        karte.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
        return 'ok';
      })()`);
      await w(800);
      const link = g.funken().find((f) => f.art === 'link');
      const einkauf = g.zustand && (await ui("[...document.querySelectorAll('#funkenleiste .fthema')].find((t) => t.querySelector('b').textContent === 'Einkauf').dataset.thema"));
      pruefe(gezogen === 'ok' && link.thema === einkauf, 'Funken per Ziehen in anderes Thema');
      // Löschen
      await ui("[...document.querySelectorAll('#funkenleiste .fkarte .fkweg')].pop().click(); 1"); await w(800);
      pruefe(g.funken().length === 5, 'Löschen in der Leiste');

      // 6. KI für ein Thema
      g.befehl('funkenKi', { was: 'einkaufsliste', thema: thema });
      await w(5000);
      const f = g.fensterListe()[0];
      const kiwc = f.ki && f.ki.views.claude ? f.ki.views.claude.webContents : null;
      const empfangen = kiwc ? await kiwc.executeJavaScript('window.empfangen || ""') : '';
      pruefe(/Einkaufsliste/.test(empfangen) && /Mineralwasser/.test(empfangen) && !/Blaubeeren/.test(empfangen), 'KI bekommt nur die Funken des Themas');
      if (!/Mineralwasser/.test(empfangen)) console.log('EMPFANGEN', empfangen.slice(0, 400));
      foto('ki-und-leiste');
      g.befehl('ki', { an: false }); await w(800);

      // 7. Neue Bühne: eigene, leere Sammlung
      g.befehl('buehneNeu', { name: 'Arbeit', design: 'nebel', farbe: '#7C7CFF' }); await w(3000);
      const zb = g.zustand();
      if (zb.bereich !== 'privat') pruefe(zb.funken === 0, 'Neue Bühne hat eigene, leere Sammlung');
      g.befehl('bereich', { id: 'privat' }); await w(2800);
      pruefe(g.zustand().funken === 5, 'Zurück auf Alltag: wieder 5 Funken');

      // 8. Einstellungen
      g.befehl('seite', { name: 'einstellungen' }); await w(1000);
      await ui("einstellungenZeigen('funken'); [...document.querySelectorAll('.ekarte')].find((k) => k.textContent.startsWith('Funken')).scrollIntoView({ block: 'center' }); 1"); await w(500);
      foto('einstellungen');
      g.befehl('funkenHalten'); await w(300);
      pruefe(g.zustand().einst.funkenHalten === false, 'Halten abschaltbar');
      g.befehl('funkenHalten'); await w(300);

      // 9. Seitlich-Layout + Hell
      g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' });
      g.befehl('design', { wert: 'hell' }); await w(1000);
      g.befehl('gehe', { text: web + 'rezept.html' }); await w(1800);
      await w(600);
      foto('leiste-hell-seitlich');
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
