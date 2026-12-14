// Test für den Glimm-Konnektor: schaltet ihn ein, spricht ihn wie Claude über HTTP
// und über die Brücke (stdio) an und prüft die Sicherheitsregeln.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/konnektor.js electron .
// Bildschirmfotos über Markerdateien in GLIMM_TEST_ZIEL (Xvfb + import).
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { app } = require('electron');

module.exports = function (g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/kn';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n, ms) => { fs.writeFileSync(path.join(ziel, n + '.marke'), ''); await w(ms || 1200); };
  const log = (...a) => console.log('KN', ...a);
  let fehler = 0;
  const pruefe = (name, ok, extra) => { if (!ok) fehler += 1; console.log(ok ? 'OK  ' : 'FEHL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); };

  // Testseite
  const seite = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url.startsWith('/zwei')) return res.end('<title>Seite zwei</title><body style="font:20px sans-serif;padding:40px"><h1>Angekommen</h1><p>Suche war: ' + decodeURIComponent((req.url.split('q=')[1] || '').replace(/\+/g, ' ')) + '</p></body>');
    res.end('<title>Glimm Testladen</title><body style="font:20px sans-serif;padding:40px;background:#f4f1ea"><h1>Willkommen im Testladen</h1><p>Hier gibt es Kerzen, Streichhölzer und warme Socken.</p>' +
      '<form action="/zwei"><input name="q" placeholder="Was suchst du?"> <input type="password" name="pw" placeholder="Passwort"> <button>Suchen</button></form>' +
      '<p><a href="/zwei?q=direkt">Zur zweiten Seite</a></p><div style="height:2000px"></div><p>Ganz unten</p></body>');
  });
  seite.listen(8766, '127.0.0.1');

  const datei = () => JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'konnektor.json'), 'utf8'));
  const roh = (koerper, kopf) => new Promise((fertig) => {
    const b = Buffer.from(JSON.stringify(koerper));
    const req = http.request({ host: '127.0.0.1', port: 47917, path: '/mcp', method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'Content-Length': b.length }, kopf) }, (res) => {
      const t = [];
      res.on('data', (d) => t.push(d));
      res.on('end', () => { const s = Buffer.concat(t).toString(); let j = null; try { j = JSON.parse(s); } catch (e) { /* leer */ } fertig({ code: res.statusCode, json: j }); });
    });
    req.on('error', (e) => fertig({ code: 0, fehler: e.message }));
    req.end(b);
  });
  let nr = 0;
  const rufe = async (methode, params) => (await roh({ jsonrpc: '2.0', id: ++nr, method: methode, params: params || {} }, { Authorization: 'Bearer ' + datei().schluessel })).json;
  const werkzeug = async (name, args) => {
    const r = await rufe('tools/call', { name: name, arguments: args || {} });
    const res = r && r.result;
    return { fehler: !!(res && res.isError), text: res ? res.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : JSON.stringify(r), bild: res && res.content.find((c) => c.type === 'image') };
  };

  (async () => {
    await w(2000);
    g.befehl('eingerichtet'); await w(1500);
    // aus: niemand da
    pruefe('aus = kein Server', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, {})).code === 0);
    g.befehl('konnektor'); await w(800);
    const z = g.zustand();
    pruefe('eingeschaltet', z.konnektor.an && z.konnektor.laeuft, z.konnektor);

    // Sicherheit
    pruefe('ohne Schlüssel 401', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, {})).code === 401);
    pruefe('falscher Schlüssel 401', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, { Authorization: 'Bearer ' + 'a'.repeat(64) })).code === 401);
    pruefe('Webseite (Origin) 403', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, { Authorization: 'Bearer ' + datei().schluessel, Origin: 'https://boese.example' })).code === 403);
    pruefe('fremder Host 403', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, { Authorization: 'Bearer ' + datei().schluessel, Host: 'boese.example:47917' })).code === 403);

    // Protokoll
    const init = await rufe('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    pruefe('initialize', init.result && init.result.protocolVersion === '2025-06-18' && init.result.serverInfo.name === 'glimm', init.result);
    const noti = await roh({ jsonrpc: '2.0', method: 'notifications/initialized' }, { Authorization: 'Bearer ' + datei().schluessel });
    pruefe('Benachrichtigung 202', noti.code === 202);
    const disc = await rufe('server/discover', {});
    pruefe('server/discover', disc.result && disc.result.supportedVersions.includes('2026-07-28'));
    const liste = await rufe('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } });
    pruefe('tools/list', liste.result.tools.length === 11, liste.result.tools.map((t) => t.name));

    // Werkzeuge
    let r = await werkzeug('tab_oeffnen', { adresse: 'http://127.0.0.1:8766/' });
    pruefe('tab_oeffnen', !r.fehler && /Testladen/.test(r.text), r.text);
    const tabId = Number(/Tab (\d+)/.exec(r.text)[1]);
    r = await werkzeug('tabs_liste');
    pruefe('tabs_liste', /\* \[\d+\] Glimm Testladen/.test(r.text), r.text);
    r = await werkzeug('seite_lesen', {});
    pruefe('seite_lesen Text', /warme Socken/.test(r.text), r.text);
    pruefe('seite_lesen Elemente', /\[1\] Feld: Was suchst du/.test(r.text) && /Link: Zur zweiten Seite/.test(r.text), r.text.split('Elemente')[1]);
    const pwNr = Number(/\[(\d+)\] Feld \(password\)/.exec(r.text)[1]);
    r = await werkzeug('tippen', { nummer: pwNr, text: 'geheim' });
    pruefe('Passwortfeld gesperrt', r.fehler && /Passwort/.test(r.text), r.text);
    r = await werkzeug('tippen', { nummer: 1, text: 'warme Socken' });
    pruefe('tippen', !r.fehler, r.text);
    await foto('getippt', 600);
    r = await werkzeug('seite_lesen', { elemente: true, max_zeichen: 500 });
    pruefe('Wert sichtbar', /= „warme Socken“/.test(r.text), r.text.split('Elemente')[1]);
    r = await werkzeug('klicken', { text: 'Suchen' });
    pruefe('klicken (Text) + neue Seite', !r.fehler && /zwei\?q=warme/.test(r.text), r.text);
    r = await werkzeug('seite_lesen', { elemente: false });
    pruefe('Formular abgeschickt', /Suche war: warme Socken/.test(r.text), r.text);
    r = await werkzeug('navigation', { aktion: 'zurueck' });
    pruefe('zurück', /Testladen/.test(r.text), r.text);
    r = await werkzeug('tippen', { selektor: 'input[name=q]', text: 'Kerzen', enter: true });
    r = await werkzeug('seite_lesen', { elemente: false });
    pruefe('tippen + Enter', /Suche war: Kerzen/.test(r.text), r.text);
    await werkzeug('navigation', { aktion: 'zurueck' });
    r = await werkzeug('scrollen', { richtung: 'ende' });
    pruefe('scrollen', /Gescrollt: [1-9]/.test(r.text), r.text);
    await werkzeug('scrollen', { richtung: 'anfang' });
    r = await werkzeug('klicken', { nummer: 999 });
    pruefe('falsche Nummer = Fehler', r.fehler, r.text);
    r = await werkzeug('gehe_zu', { adresse: 'file:///etc/passwd' });
    pruefe('file:// gesperrt (wird zur Suche)', !/etc\/passwd$/m.test(r.text) || r.fehler, r.text);
    r = await werkzeug('gehe_zu', { adresse: 'glimm://einstellungen' });
    pruefe('glimm:// gesperrt', !/glimm:\/\/einstellungen$/m.test(r.text), r.text);
    await werkzeug('gehe_zu', { adresse: 'http://127.0.0.1:8766/' });
    r = await werkzeug('bildschirmfoto', {});
    pruefe('bildschirmfoto', !r.fehler && r.bild && r.bild.data.length > 5000, r.bild && r.bild.data.length);
    if (r.bild) fs.writeFileSync(path.join(ziel, 'claude-sieht.jpg'), Buffer.from(r.bild.data, 'base64'));
    await foto('pille', 400);

    // Hintergrund-Tab bedienen
    r = await werkzeug('tab_oeffnen', { adresse: 'http://127.0.0.1:8766/zwei?q=hinten', im_hintergrund: true });
    const hinten = Number(/Tab (\d+)/.exec(r.text)[1]);
    r = await werkzeug('seite_lesen', { tab_id: hinten, elemente: false });
    pruefe('Hintergrund-Tab lesen', /Suche war: hinten/.test(r.text), r.text);
    r = await werkzeug('tab_schliessen', { tab_id: hinten });
    pruefe('tab_schliessen', !r.fehler && !g.zustand().tabs.some((t) => t.id === hinten));

    // Privates Fenster bleibt unsichtbar
    g.befehl('privatesFenster', { url: 'http://127.0.0.1:8766/zwei?q=geheim' }); await w(2000);
    const pf = g.fensterListe().find((f) => f.privat);
    const privatId = pf.reihenfolge[0];
    r = await werkzeug('tabs_liste');
    pruefe('privat nicht in Liste', !/geheim/.test(r.text) && !new RegExp('\\[' + privatId + '\\]').test(r.text), r.text);
    r = await werkzeug('seite_lesen', { tab_id: privatId });
    pruefe('privat nicht lesbar', r.fehler, r.text);
    r = await werkzeug('seite_lesen', {});
    pruefe('Standard-Tab nie privat', !/geheim/.test(r.text), r.text.slice(0, 120));
    pf.win.close(); await w(800);

    // Brücke für Claude Desktop (Glimm als Node gestartet)
    const bruecke = path.join(app.getPath('userData'), 'konnektor-bruecke.js');
    const kind = spawn(process.execPath, [bruecke], { env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }) });
    let aus = '';
    kind.stdout.on('data', (d) => { aus += d; });
    kind.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'desktop', version: '1' } } }) + '\n');
    kind.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    kind.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'tabs_liste', arguments: {} } }) + '\n');
    await w(2500);
    kind.stdin.end();
    const zeilen = aus.trim().split('\n').filter(Boolean).map((x) => JSON.parse(x));
    pruefe('Brücke: initialize + tabs_liste', zeilen.length === 2 && zeilen.some((x) => x.id === 2 && /Testladen/.test(x.result.content[0].text)), zeilen);

    // Einstellungen zeigen
    g.befehl('konnektorKopieren', { was: 'code' }); await w(200);
    log('Code-Befehl', require('electron').clipboard.readText() && String(require("electron").clipboard.readText()).replace(/Bearer [a-f0-9]+/, 'Bearer …'));
    g.befehl('konnektorKopieren', { was: 'desktop' }); await w(200);
    log('Desktop', require('electron').clipboard.readText() && String(require("electron").clipboard.readText()).replace(/\s+/g, ' '));
    g.befehl('seite', { name: 'einstellungen' }); await w(1500);
    await g.fenster().webContents.executeJavaScript("(() => { const k = [...document.querySelectorAll('.ekarte')].find((x) => x.querySelector('.lbl').textContent === 'Claude'); const s = k.closest('.einhalt, .inhalt, main') || document.scrollingElement; k.scrollIntoView({ block: 'start' }); return 1; })()");
    await w(700);
    await foto('einstellungen');

    // Ausschalten: Server weg, Brücke meldet „aus“
    g.befehl('konnektor'); await w(600);
    pruefe('aus = Server weg', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, {})).code === 0);
    log('FERTIG, Fehler:', fehler);
    seite.close();
    app.quit();
  })().catch((e) => { console.log('KN ABSTURZ', e.stack); app.quit(); });
};
