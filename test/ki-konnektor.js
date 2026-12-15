// KI-Seite mit Glimm-Konnektor: Hinweis, Einrichten-Anleitung, erster Aufruf über die Brücke
// macht „verbunden“, danach schicken die Knöpfe nur noch kurze Aufträge. Dazu „Claude fragen“
// in der Adresszeile. Die Test-KI (test/ki-seite.html) steht für claude.ai, die Brücke läuft lokal.
// Aufruf: GLIMM_BRUECKE=http://127.0.0.1:8799 GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/ki-konnektor.js GLIMM_TEST_ZIEL=/tmp/kik electron .
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { app } = require('electron');

module.exports = function (g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/kik';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  let fnr = 0;
  const foto = async (n, ms) => { fnr += 1; fs.writeFileSync(path.join(ziel, String(fnr).padStart(2, '0') + '-' + n + '.marke'), ''); await w(ms || 1300); };
  const fehler = [];
  const pruefe = (ok, text, extra) => { console.log((ok ? 'OK   ' : 'FEHLT ') + text + (extra === undefined || ok ? '' : ' ' + JSON.stringify(extra).slice(0, 300))); if (!ok) fehler.push(text); };
  const web = 'http://127.0.0.1:8767/';
  const ARTIKEL = '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Glut richtig halten – Grillwissen</title><style>body{font:17px/1.65 Georgia,serif;margin:0;background:#fff;color:#222} header{background:#2b2b2b;color:#fff;padding:18px 40px;font:600 18px system-ui} main{max-width:720px;margin:40px auto;padding:0 24px} h1{font-size:38px;line-height:1.15} .leise{color:#777;font:14px system-ui}</style></head><body><header>Grillwissen</header><main><article>' +
    '<h1>Glut richtig halten: So bleibt die Kohle stundenlang heiß</h1><p class="leise">Von der Redaktion · 8 Minuten Lesezeit</p>' +
    '<p>Wer langsam grillt, braucht vor allem eines: gleichmäßige Hitze. Das Geheimnis liegt nicht in mehr Kohle, sondern in der richtigen Luftzufuhr. Je mehr Sauerstoff an die Glut kommt, desto heißer und schneller brennt sie ab.</p>' +
    '<p>Die bewährteste Methode ist die sogenannte Schlangenmethode: Briketts werden in einer Reihe am Rand des Grills ausgelegt und nur an einem Ende angezündet. Die Glut wandert dann über Stunden langsam weiter.</p>' +
    '<p>Wichtig ist auch der Deckel. Mit geschlossenem Deckel und halb geöffneten Lüftungsschiebern lässt sich die Temperatur auf wenige Grad genau halten.</p>' +
    '<p>Zum Schluss: Asche regelmäßig entfernen. Zu viel Asche erstickt die Glut von unten.</p></article></main></body></html>';
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(req.url.startsWith('/ki.html') ? fs.readFileSync(path.join(__dirname, 'ki-seite.html')) : ARTIKEL);
  }).listen(8767, '127.0.0.1');
  process.env.GLIMM_KI_URL = web + 'ki.html';
  const bruecke = spawn(process.execPath, [path.join(__dirname, 'bruecke-lokal.mjs'), '8799'], { env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }), stdio: 'inherit' });

  const datei = () => JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'konnektor.json'), 'utf8'));
  const roh = (koerper, schluessel) => new Promise((fertig) => {
    const b = Buffer.from(JSON.stringify(koerper));
    const req = http.request({ host: '127.0.0.1', port: 8799, path: '/k/' + datei().fern.kanal + '/mcp', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': b.length, Authorization: 'Bearer ' + schluessel } }, (res) => {
      const t = []; res.on('data', (d) => t.push(d));
      res.on('end', () => { let j = null; try { j = JSON.parse(Buffer.concat(t).toString()); } catch (e) { /* leer */ } fertig(j); });
    });
    req.on('error', () => fertig(null));
    req.end(b);
  });
  let nr = 0;
  const werkzeug = async (name, args) => {
    const r = await roh({ jsonrpc: '2.0', id: ++nr, method: 'tools/call', params: { name: name, arguments: args || {} } }, datei().fern.claude);
    const res = r && r.result;
    return { fehler: !res || !!res.isError, text: res ? res.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : JSON.stringify(r) };
  };
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  const kiWc = () => { const f = g.fensterListe()[0]; return f.ki.views.claude ? f.ki.views.claude.webContents : null; };
  const empfangen = async () => (await kiWc().executeJavaScript('window.empfangen')) || [];
  // So tun, als hätte Claude in claude.ai das Werkzeug benutzt und geantwortet (nur fürs Foto)
  const kiAntwort = (werk, text) => kiWc().executeJavaScript('(() => { const v = document.getElementById("verlauf"); [...v.querySelectorAll(".antwort")].slice(-1).forEach((x) => x.remove()); const c = document.createElement("div"); c.className = "antwort"; c.style.cssText = "font-size:12px;color:#7a6f68;background:#F3EEEA;border:0;padding:6px 12px"; c.textContent = "⚙ Glimm: ' + werk + ' ✓"; v.append(c); const d = document.createElement("div"); d.className = "antwort"; d.textContent = ' + JSON.stringify(text) + '; v.append(d); return 1; })()');

  (async () => {
    try {
      await w(2500);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.befehl('eingerichtet'); await w(1500);
      g.befehl('gehe', { text: web + 'artikel.html' }); await w(1500);
      g.befehl('ki', { an: true }); await w(2500);
      let z = g.zustand();
      pruefe(z.ki.an && z.ki.konnektor && z.ki.konnektor.hinweis, 'Hinweis „kann deine Seite selbst lesen“ steht da', z.ki.konnektor);
      const vb = g.fensterListe()[0].ki.views.claude.getBounds();
      const hb = await ui("(() => { const r = document.querySelector('.ki-anleitung').getBoundingClientRect(); return [Math.round(r.bottom)]; })()");
      pruefe(vb.y >= hb[0] + 4 && vb.y <= hb[0] + 14, 'KI-Webseite liegt unter dem Hinweis (' + vb.y + ' / ' + hb[0] + ')');
      await foto('hinweis');

      // Einrichten
      await ui("document.querySelector('.ki-anleitung .knopf2.voll').click(); 1"); await w(2500);
      z = g.zustand();
      pruefe(z.einst.konnektor && z.einst.konnektorFern && z.ki.konnektor.einrichtung, 'Verbinden schaltet Konnektor + claude.ai an und zeigt die Anleitung', z.ki.konnektor);
      pruefe(z.konnektor.fern.status === 'verbunden', 'Brücke verbunden', z.konnektor.fern);
      const { clipboard } = require('electron');
      pruefe((await clipboard.readText()) === z.konnektor.fern.adresse, 'Adresse liegt in der Zwischenablage');
      const vb2 = g.fensterListe()[0].ki.views.claude.getBounds();
      const ab = await ui("Math.round(document.querySelector('.ki-anleitung').getBoundingClientRect().bottom)");
      pruefe(vb2.y >= ab + 4 && vb2.y <= ab + 14, 'KI-Webseite liegt unter der Anleitung (' + vb2.y + ' / ' + ab + ')');
      await foto('anleitung');
      await ui("document.querySelectorAll('.ki-anleitung li .knopf2')[1].click(); 1"); await w(500);
      pruefe((await clipboard.readText()) === datei().fern.claude, 'Schlüssel-Knopf kopiert den claude.ai-Schlüssel');
      pruefe(!JSON.stringify(g.zustand()).includes(datei().fern.claude), 'Schlüssel nicht im Zustand');

      // claude.ai ruft zum ersten Mal ein Werkzeug: verbunden
      let r = await werkzeug('aktuelle_seite');
      pruefe(!r.fehler && /Schlangenmethode/.test(r.text) && /Titel: Glut richtig halten/.test(r.text), 'aktuelle_seite liest die offene Seite', r.text.slice(0, 200));
      await w(800);
      z = g.zustand();
      pruefe(z.ki.konnektor.ok && z.ki.konnektor.bereit && !z.ki.konnektor.einrichtung && !z.ki.konnektor.hinweis, 'Danach: verbunden, Anleitung weg', z.ki.konnektor);
      pruefe(await ui("!!document.querySelector('.kilogo-hut.verbunden')"), 'Grüner Punkt an Claudes Logo');
      await foto('verbunden');

      // Markierter Text kommt mit
      await g.tabWc().executeJavaScript("(() => { const p = document.querySelectorAll('article p')[2]; const r = document.createRange(); r.selectNodeContents(p); getSelection().removeAllRanges(); getSelection().addRange(r); return 1; })()");
      r = await werkzeug('aktuelle_seite');
      pruefe(/--- Markiert ---\nDie bewährteste Methode/.test(r.text), 'aktuelle_seite gibt die Markierung mit');
      r = await werkzeug('funken_liste');
      pruefe(!r.fehler && /Noch keine Funken/.test(r.text), 'funken_liste ohne Funken', r.text);
      await g.tabWc().executeJavaScript('getSelection().removeAllRanges(); 1');

      // Zusammenfassen: nur ein kurzer Auftrag
      await ui("document.querySelector('.ki-knoepfe .ib').click(); 1"); await w(3500);
      let e = await empfangen();
      pruefe(e.length === 1 && /aktuelle_seite/.test(e[0]) && e[0].length < 300, 'Zusammenfassen schickt einen kurzen Auftrag (' + (e[0] || '').length + ' Zeichen)', e);
      await kiAntwort('Was ich gerade lese', 'Der Artikel erklärt, wie man Grillkohle stundenlang gleichmäßig heiß hält.\n\n• Luftzufuhr steuert die Hitze, nicht die Menge Kohle\n• Schlangenmethode: Briketts in einer Reihe, an einem Ende anzünden\n• Deckel zu, Lüftung halb offen hält die Temperatur\n• Asche regelmäßig entfernen');
      await foto('zusammenfassen');

      // Adresszeile: Frage mit Fragezeichen → KI-Zeile oben und gewählt
      await ui("(() => { const a = teile.adresse; a.focus(); a.value = 'Wie lange hält die Schlangenmethode?'; a.dispatchEvent(new Event('input')); return 1; })()"); await w(900);
      const vor = await ui("vs.liste.map((v) => v.art).join(',') + '|' + vs.auswahl");
      pruefe(/^ki,/.test(vor) && /\|0$/.test(vor), 'Frage steht oben in den Vorschlägen und ist gewählt', vor);
      await foto('adresse-frage');
      await ui("teile.adresse.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); 1"); await w(3500);
      e = await empfangen();
      pruefe(e.length === 2 && /^Wie lange hält die Schlangenmethode\?/.test(e[1]) && /Gerade offen in Glimm: „Glut richtig halten/.test(e[1]), 'Frage landet bei Claude, mit Hinweis auf die offene Seite', e[1]);
      await kiAntwort('Was ich gerade lese', 'Laut dem Artikel „über Stunden“ – genaue Zeiten nennt er nicht. Üblich sind bei der Schlangenmethode 6 bis 10 Stunden, je nach Länge der Reihe.');
      await foto('adresse-antwort');

      // KI-Knopf im Adressfeld: Frage-Modus
      await ui("teile.adrKi.click(); 1"); await w(700);
      pruefe(await ui("document.querySelector('.adr').classList.contains('kimodus') && teile.adresse.placeholder.startsWith('Frag Claude')"), 'KI-Knopf schaltet das Adressfeld auf „Frag Claude …“');
      await foto('adresse-modus');
      await ui("teile.adresse.blur(); 1"); await w(400);

      // Funken: Auftrag nennt funken_liste statt die Liste einzufügen
      g.befehl('funkenKi', { was: 'zusammenfassen' }); await w(300);

      // Einstellungen › KI
      g.befehl('seite', { name: 'einstellungen' }); await w(1300);
      await ui("(() => { einstellungenZeigen('ki'); const k = [...document.querySelectorAll('.ekarte')].find((x) => x.querySelector('.lbl').textContent === 'KI-Seite'); k.scrollIntoView({ block: 'start' }); return 1; })()"); await w(700);
      await foto('einstellungen');

      // Hell
      g.befehl('gehe', { text: web + 'artikel.html' }); await w(1200);
      g.befehl('design', { wert: 'hell' }); await w(1500);
      await foto('hell');
      console.log(fehler.length ? 'FEHLER: ' + fehler.length + ' ' + fehler.join(' | ') : 'ALLES OK');
    } catch (err) { console.log('TESTFEHLER', err && err.stack || err); }
    fs.writeFileSync(ziel + '/ende', '');
    server.close();
    bruecke.kill();
    await w(800);
    app.quit();
  })();
};
