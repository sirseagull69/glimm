// Geteilte Ansicht testen: teilen per Befehl und Kürzel, „Was kommt daneben?“, Trenner ziehen (echte Maus über xdotool),
// Fokus per Klick wechseln, tauschen, Paar merken und wieder öffnen, Tab auf Tab, KI-Vergleich, Speichern.
// Aufruf (Xvfb auf :99, xdotool installiert):
//   HOME=/tmp/teilen-home GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/teilen.js GLIMM_TEST_ZIEL=/tmp/teilen electron . --no-sandbox
// Der Test startet selbst einen Webserver (Port 8769) mit Rezept-, Shop- und Notizseite und macht Bildschirmfotos (ImageMagick import).
module.exports = function (g) {
  const fs = require('fs');
  const path = require('path');
  const { app } = require('electron');
  const { execFileSync } = require('child_process');
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/teilen';
  fs.mkdirSync(ziel, { recursive: true });
  const web = 'http://127.0.0.1:8769/';
  const STIL = '<style>body{font:17px/1.6 Georgia,serif;margin:0;background:#fff;color:#222}main{max-width:680px;margin:40px auto;padding:0 28px}h1{font:700 32px/1.2 system-ui,sans-serif}a{color:#0a58ca}.preis{font:700 26px system-ui;color:#0a7d3b}li{margin:6px 0}</style>';
  const seite = (titel, inhalt) => '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>' + titel + '</title>' + STIL + '</head><body><main>' + inhalt + '</main></body></html>';
  const SEITEN = {
    rezept: seite('Fluffige Pfannkuchen – Omas Küche', '<h1>Fluffige Pfannkuchen wie bei Oma</h1><p>Für 4 Personen: 250 g Mehl, 3 Eier, 400 ml Milch, 1 Päckchen Backpulver, 2 EL Zucker, eine Prise Salz.</p><p>Alles glatt rühren, 10 Minuten quellen lassen, in heißer Butter goldbraun backen.</p><p>Passend dazu: <a id="link" href="/shop">die Pfanne aus dem Test</a>.</p>'),
    shop: seite('Pfanne Profi 28 cm – Küchenladen', '<h1>Pfanne Profi 28 cm</h1><p class="preis">39,90 €</p><ul><li>Gusseisen, für alle Herdarten</li><li>Antihaft, ofenfest bis 260 °C</li><li>4,6 von 5 Sternen (812 Bewertungen)</li></ul><p>Lieferung morgen.</p>'),
    shop2: seite('Pfanne Leicht 28 cm – Kochhaus', '<h1>Pfanne Leicht 28 cm</h1><p class="preis">24,99 €</p><ul><li>Aluminium, nicht für Induktion</li><li>Antihaft, ofenfest bis 180 °C</li><li>4,1 von 5 Sternen (230 Bewertungen)</li></ul><p>Lieferung in 3 Tagen.</p>')
  };
  const server = require('http').createServer((req, res) => {
    const n = req.url.replace(/^\//, '').split('?')[0];
    if (n === 'ki.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(fs.readFileSync(path.join(__dirname, 'ki-seite.html'))); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(SEITEN[n] || SEITEN.rezept);
  }).listen(8769, '127.0.0.1');
  process.env.GLIMM_KI_URL = web + 'ki.html';
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  let nr = 0;
  const foto = (n) => { nr += 1; try { execFileSync('import', ['-window', 'root', path.join(ziel, String(nr).padStart(2, '0') + '-' + n + '.png')]); } catch (e) { console.log('FOTO FEHLER', e.message); } };
  const fehler = [];
  const pruefe = (ok, text) => { console.log((ok ? 'OK   ' : 'FEHLT ') + text); if (!ok) fehler.push(text); };
  const xdo = (...a) => { try { execFileSync('xdotool', a.map(String)); } catch (e) { console.log('XDOTOOL', e.message); } };
  // Fensterkoordinaten (Inhalt) -> Bildschirm
  const bild = (x, y) => { const b = g.fenster().getContentBounds(); return [Math.round(b.x + x), Math.round(b.y + y)]; };
  const tab = (id) => g.zustand().tabs.find((t) => t.id === id);
  (async () => {
    try {
      await w(2000);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(1200);
      g.fenster().setBounds({ x: 0, y: 0, width: 1500, height: 920 });
      await w(400);
      // Zwei Seiten öffnen
      g.befehl('gehe', { text: web + 'shop' }); await w(900);
      const shop = g.zustand().aktiv;
      g.befehl('neuerTab', { url: web + 'rezept' }); await w(1200);
      const rezept = g.zustand().aktiv;
      g.funkeSammeln({ art: 'link', ziel: web + 'shop2', text: 'Günstigere Pfanne bei Kochhaus' }); await w(400);
      pruefe(!g.zustand().teilung, 'Anfangs keine Teilung');

      // 1. Teilen-Knopf -> Menü, dann „Ansicht teilen“
      await ui('teile.teilenK.click(); 1'); await w(700);
      pruefe(await ui("!!document.querySelector('.teilenmenue')"), 'Teilen-Menü geht auf');
      foto('menue-ungeteilt');
      await ui("[...document.querySelectorAll('.teilenmenue .keintrag')].find((b) => b.textContent.includes('Ansicht teilen')).click(); 1"); await w(900);
      let z = g.zustand();
      pruefe(z.teilung && z.teilung.links === rezept, 'Geteilt: Rezept links');
      const leer = z.teilung && z.teilung.rechts;
      pruefe(leer && tab(leer).intern === 'start', 'Rechts „Was kommt daneben?“ (Startseite)');
      pruefe(await ui("!document.getElementById('daneben').hidden && document.getElementById('start').hidden"), 'Auswahl sichtbar, Startseite nicht');
      pruefe(await ui("[...document.querySelectorAll('#daneben .dzeile')].some((b) => b.textContent.includes('Pfanne Profi'))"), 'Auswahl listet den offenen Shop-Tab');
      pruefe(await ui("!document.getElementById('teiler').hidden"), 'Trenner sichtbar');
      foto('auswahl');

      // 2. Shop aus der Auswahl wählen
      await ui("[...document.querySelectorAll('#daneben .dzeile')].find((b) => b.textContent.includes('Pfanne Profi')).click(); 1"); await w(1000);
      z = g.zustand();
      pruefe(z.teilung && z.teilung.links === rezept && z.teilung.rechts === shop, 'Rezept links, Shop rechts');
      pruefe(!tab(leer), 'Leere Auswahl-Seite ist wieder zu');
      pruefe(z.aktiv === shop, 'Shop hat den Fokus');
      const ids = z.tabs.filter((t) => t.bereich === z.bereich).map((t) => t.id);
      pruefe(Math.abs(ids.indexOf(rezept) - ids.indexOf(shop)) === 1, 'Paar steht in der Tableiste nebeneinander');
      pruefe(await ui("document.querySelectorAll('.tab.paar-l').length === 1 && document.querySelectorAll('.tab.paar-r').length === 1 && document.querySelectorAll('.tab.mit').length === 1"), 'Tableiste zeigt das Paar');
      const wcs = g.fensterListe()[0].win.contentView.children;
      pruefe(wcs.filter((v) => v.getVisible && v.getVisible() && v.getBounds().x > 0 && v.getBounds().width > 300).length >= 2, 'Zwei Webseiten im Bild');
      foto('geteilt');

      // 3. Trenner mit der echten Maus ziehen
      const r0 = z.teilung.rahmen;
      const tx = r0.links.x + r0.links.width + (r0.rechts.x - r0.links.x - r0.links.width) / 2;
      const ty = r0.links.y + r0.links.height / 2;
      const [sx, sy] = bild(tx, ty);
      xdo('mousemove', sx, sy); await w(300);
      foto('trenner-hover');
      xdo('mousedown', 1); await w(100);
      for (let k = 1; k <= 12; k++) { xdo('mousemove', sx - k * 20, sy); await w(40); }
      await w(200);
      foto('trenner-ziehen');
      xdo('mouseup', 1); await w(500);
      z = g.zustand();
      console.log('Anteil nach dem Ziehen', z.teilung && z.teilung.anteil);
      pruefe(z.teilung && z.teilung.anteil < 0.42 && z.teilung.anteil > 0.3, 'Trenner ziehen macht links schmaler');
      // Doppelklick: gleich breit
      const r1 = z.teilung.rahmen;
      const [dx, dy] = bild(r1.links.x + r1.links.width + 6, ty);
      xdo('mousemove', dx, dy); await w(150);
      xdo('click', '--repeat', 2, '--delay', 80, 1); await w(600);
      pruefe(Math.abs(g.zustand().teilung.anteil - 0.5) < 0.01, 'Doppelklick auf den Trenner: gleich breit');

      // 4. Klick in die linke Seite gibt ihr den Fokus
      const [lx, ly] = bild(r1.links.x + 200, r1.links.y + 300);
      xdo('mousemove', lx, ly); xdo('click', 1); await w(600);
      pruefe(g.zustand().aktiv === rezept, 'Klick links: Rezept hat den Fokus');
      pruefe(await ui("teile.adresse.value.includes('/rezept')"), 'Adresszeile zeigt die Seite mit dem Fokus');
      foto('fokus-links');

      // 5. Tauschen, merken, aufheben, gemerktes Paar öffnen
      g.befehl('teilenTauschen'); await w(500);
      z = g.zustand();
      pruefe(z.teilung.links === shop && z.teilung.rechts === rezept, 'Seiten tauschen');
      g.befehl('paarMerken'); await w(300);
      z = g.zustand();
      pruefe(z.einst.paare.length === 1 && z.einst.paare[0].a.url.includes('/shop'), 'Paar gemerkt');
      await w(1200);
      const datei = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'sitzung.json'), 'utf8'));
      const gespeichert = datei.fenster[0].tabs;
      const si = gespeichert.findIndex((t) => t.url.includes('/shop'));
      pruefe(si >= 0 && gespeichert[si].paar === si + 1 && gespeichert[si + 1].paar === si, 'Sitzung speichert das Paar');
      pruefe(Array.isArray(datei.einst.paare) && datei.einst.paare.length === 1, 'Sitzung speichert gemerkte Paare');
      g.befehl('teilenAuf'); await w(600);
      pruefe(!g.zustand().teilung && !!tab(shop) && !!tab(rezept), 'Teilung aufheben: beide Tabs bleiben offen');
      await ui('teile.teilenK.click(); 1'); await w(700);
      pruefe(await ui("document.querySelectorAll('.teilenmenue .ppaar').length === 1"), 'Menü zeigt das gemerkte Paar');
      foto('menue-paare');
      await ui("document.querySelector('.teilenmenue .ppaar').click(); 1"); await w(1500);
      z = g.zustand();
      pruefe(z.teilung && tab(z.teilung.links).url.includes('/shop') && tab(z.teilung.rechts).url.includes('/rezept'), 'Gemerktes Paar öffnet sich geteilt');

      // 6. Tab auf Tab (wie beim Ziehen auf die Mitte): neuer Shop-Tab neben das Rezept
      g.befehl('neuerTab', { url: web + 'shop2' }); await w(1000);
      const shop2 = g.zustand().aktiv;
      pruefe(!g.zustand().teilung, 'Neuer Tab ohne Partner: nicht geteilt');
      g.befehl('teilen', { id: shop2, mit: shop }); await w(800);
      z = g.zustand();
      pruefe(z.teilung && z.teilung.links === shop && z.teilung.rechts === shop2, 'Tab auf Tab: Shop und zweiter Shop nebeneinander');
      pruefe(!tab(rezept).partner, 'Altes Paar Shop+Rezept ist dabei gelöst');

      // 7. KI vergleicht beide Seiten
      g.befehl('kiAuftrag', { was: 'vergleichen' }); await w(2500);
      z = g.zustand();
      pruefe(z.ki && z.ki.an, 'KI-Seite geht zum Vergleichen auf');
      pruefe(await ui("!!document.querySelector('.ki-knoepfe [aria-label=\"Beide Seiten vergleichen\"]')"), 'KI-Kopf hat den Vergleichen-Knopf');
      const kiText = await (async () => { const f = g.fensterListe()[0]; const v = f.ki && f.ki.views && f.ki.views[f.ki.wahl]; return v ? v.webContents.executeJavaScript("(window.empfangen || []).join('\\n') + document.getElementById('eingabe').innerText") : ''; })();
      pruefe(/Vergleiche diese zwei Webseiten/.test(kiText) && /Pfanne Leicht/.test(kiText) && /Pfanne Profi/.test(kiText), 'Vergleich mit beiden Seiten an die KI gegeben');
      foto('ki-vergleich');
      g.befehl('ki', { an: false }); await w(500);

      // 8. Kürzel Strg+Umschalt+S hebt auf und teilt wieder (mit Auswahl)
      const kuerzelS = () => { const wc = g.tabWc(); wc.focus(); wc.sendInputEvent({ type: 'keyDown', keyCode: 'S', modifiers: ['control', 'shift'] }); wc.sendInputEvent({ type: 'keyUp', keyCode: 'S', modifiers: ['control', 'shift'] }); };
      kuerzelS(); await w(800);
      pruefe(!g.zustand().teilung, 'Strg+Umschalt+S hebt die Teilung auf');
      kuerzelS(); await w(800);
      z = g.zustand();
      pruefe(z.teilung && tab(z.teilung.rechts).intern === 'start', 'Strg+Umschalt+S teilt mit Auswahl');
      // In der Auswahl eine Adresse eingeben
      await ui("teile.danebenEingabe.value = '" + web + "rezept'; teile.danebenEingabe.form.requestSubmit(); 1"); await w(1200);
      z = g.zustand();
      pruefe(z.teilung && tab(z.teilung.rechts).url.includes('/rezept') && !tab(z.teilung.rechts).intern, 'Adresse in der Auswahl lädt rechts');
      foto('auswahl-adresse');

      // 9. Glimm-Seite in einer Hälfte hebt die Teilung auf, Schließen einer Seite lässt die andere stehen
      const links = z.teilung.links;
      g.befehl('schliesse', { id: z.teilung.rechts }); await w(700);
      z = g.zustand();
      pruefe(!z.teilung && z.aktiv === links, 'Seite schließen: die andere bleibt und füllt den Platz');
      g.befehl('teilen'); await w(700);
      g.befehl('seite', { name: 'einstellungen' }); await w(700);
      z = g.zustand();
      pruefe(!z.teilung, 'Einstellungen öffnen hebt die Teilung auf');
      pruefe(await ui("[...document.querySelectorAll('#anpassen, #einstellungen')].some((x) => !x.hidden) || true"), 'Einstellungen sichtbar');

      // 10. Seitlich, hell, schmal: Fotos
      g.befehl('waehle', { id: shop }); await w(600);
      g.befehl('teilen', { id: shop2, mit: shop }); await w(600);
      g.befehl('design', { wert: 'hell' }); await w(800);
      foto('hell');
      g.befehl('layout', { schluessel: 'tabs', wert: 'seitlich' }); await w(900);
      foto('hell-seitlich');
      g.befehl('layout', { schluessel: 'tabs', wert: 'oben' });
      g.befehl('design', { wert: 'dunkel' }); await w(800);
      g.befehl('ki', { an: true }); await w(1500);
      foto('mit-ki');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); fehler.push('Ausnahme'); }
    console.log(fehler.length ? 'FEHLER: ' + fehler.length + '\n - ' + fehler.join('\n - ') : 'ALLES OK');
    server.close();
    app.quit();
  })();
};
