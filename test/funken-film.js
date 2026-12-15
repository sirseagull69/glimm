// Kleiner Film für Nils: Leiste auf, Thema anlegen, Text halten, Bild und Link mit Alt+Klick.
// Aufruf wie test/funken.js; legt GLIMM_TEST_ZIEL/film.start und film.ende an (Filmen macht ffmpeg draußen).
module.exports = function (g) {
  const fs = require('fs');
  const path = require('path');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/funkenfilm';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  // Gleicher Webserver wie test/funken.js
  const { nativeImage } = require('electron');
  const B = 320, H = 220, px = Buffer.alloc(B * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { const i = (y * B + x) * 4, d = Math.hypot(x - B / 2, y - H / 2) / 120, t = d < 1; px[i] = t ? 70 : 60; px[i + 1] = t ? 170 - d * 60 : 90; px[i + 2] = t ? 235 - d * 40 : 140; px[i + 3] = 255; }
  const BILD = nativeImage.createFromBitmap(px, { width: B, height: H }).toPNG();
  const SEITE = '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Fluffige Pfannkuchen – Omas Küche</title><style>body{font:17px/1.6 Georgia,serif;margin:0;background:#fff;color:#222}main{max-width:640px;margin:40px auto;padding:0 24px}h1{font:700 32px/1.2 system-ui,sans-serif}img{border-radius:12px;display:block;margin:18px 0}a{color:#0a58ca}</style></head><body><main>' +
    '<h1>Fluffige Pfannkuchen wie bei Oma</h1><img id="bild" src="/p.png" alt="Pfannkuchen-Stapel mit Ahornsirup" width="320" height="220">' +
    '<p id="zutaten">Für 4 Personen brauchst du 250 g Mehl, 3 Eier, 400 ml Milch, 1 Päckchen Backpulver, 2 EL Zucker und eine Prise Salz.</p>' +
    '<p>Dazu passt: <a id="link" href="https://example.org/ahornsirup">Ahornsirup aus Kanada im Test</a>.</p></main></body></html>';
  const server = require('http').createServer((q, r) => { if (q.url.startsWith('/p.png')) { r.writeHead(200, { 'Content-Type': 'image/png' }); r.end(BILD); return; } r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(SEITE); }).listen(8768, '127.0.0.1');
  const klick = async (wc, x, y) => {
    x = Math.round(x); y = Math.round(y);
    for (let i = 6; i >= 0; i--) { wc.sendInputEvent({ type: 'mouseMove', x: x + i * 12, y: y + i * 6 }); await w(25); }
    wc.sendInputEvent({ type: 'mouseDown', x: x, y: y, button: 'left', clickCount: 1, modifiers: ['alt'] });
    await w(60);
    wc.sendInputEvent({ type: 'mouseUp', x: x, y: y, button: 'left', clickCount: 1, modifiers: ['alt'] });
  };
  (async () => {
    try {
      await w(2000); g.befehl('eingerichtet'); await w(1200);
      g.befehl('gehe', { text: 'http://127.0.0.1:8768/rezept.html' }); await w(1800);
      g.funkeSammeln({ art: 'text', text: 'Tipp: Teig mit Mineralwasser wird extra fluffig' });
      await w(300);
      fs.writeFileSync(path.join(ziel, 'film.start'), ''); await w(600);
      await ui('teile.funkenK.click(); 1'); await w(1300);
      await ui("document.querySelector('.flneu').click(); 1"); await w(500);
      await ui("(() => { const i = document.querySelector('input.fthname'); i.value = ''; })(); 1");
      for (const c of 'Pfannkuchen') { await ui("(() => { const i = document.querySelector('input.fthname'); i.value += " + JSON.stringify(c) + "; })(); 1"); await w(55); }
      await ui("(() => { const i = document.querySelector('input.fthname'); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); })(); 1"); await w(900);
      const wc = g.tabWc();
      const r = await wc.executeJavaScript("(() => { const p = document.getElementById('zutaten'); const r = p.getBoundingClientRect(); return { l: r.left, t: r.top, b: r.bottom, w: r.width }; })()");
      const sx = Math.round(r.l + 2), sy = Math.round(r.t + 12), ex = Math.round(r.l + r.w * 0.55), ey = Math.round(r.b - 10);
      wc.sendInputEvent({ type: 'mouseMove', x: sx, y: sy });
      wc.sendInputEvent({ type: 'mouseDown', x: sx, y: sy, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 24; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(sx + (ex - sx) * i / 24), y: Math.round(sy + (ey - sy) * i / 24), button: 'left', modifiers: ['leftButtonDown'] }); await w(30); }
      await w(1500);
      wc.sendInputEvent({ type: 'mouseUp', x: ex, y: ey, button: 'left', clickCount: 1 });
      await wc.executeJavaScript('getSelection().removeAllRanges(); 1');
      await w(1200);
      const b = await wc.executeJavaScript("(() => { const r = document.getElementById('bild').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()");
      await klick(wc, b.x, b.y);
      await w(1500);
      const l = await wc.executeJavaScript("(() => { const r = document.getElementById('link').getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2 }; })()");
      await klick(wc, l.x, l.y);
      await w(2000);
      fs.writeFileSync(path.join(ziel, 'film.ende'), '');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    server.close(); await w(300); require('electron').app.quit();
  })();
};
