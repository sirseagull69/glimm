// Test für Glimm über claude.ai: startet eine Glimm-Brücke auf 127.0.0.1 (test/bruecke-lokal.mjs),
// schaltet „Auch über claude.ai“ ein und spricht Glimm wie claude.ai über die Brücke an.
// Aufruf: GLIMM_BRUECKE=http://127.0.0.1:8799 GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/fern.js electron .
// Bildschirmfotos über Markerdateien in GLIMM_TEST_ZIEL (Xvfb + import).
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { app } = require('electron');

module.exports = function (g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/fern';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n, ms) => { fs.writeFileSync(path.join(ziel, n + '.marke'), ''); await w(ms || 1200); };
  const log = (...a) => console.log('FERN', ...a);
  let fehler = 0;
  const pruefe = (name, ok, extra) => { if (!ok) fehler += 1; console.log(ok ? 'OK  ' : 'FEHL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); };

  const seite = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<title>Glimm Testladen</title><body style="font:20px sans-serif;padding:40px;background:#f4f1ea"><h1>Willkommen im Testladen</h1><p>Kerzen, Streichhölzer und warme Socken.</p><button onclick="document.title=\'geklickt\'">Kaufen</button></body>');
  });
  seite.listen(8767, '127.0.0.1');
  const bruecke = spawn(process.execPath, [path.join(__dirname, 'bruecke-lokal.mjs'), '8799'], { env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }), stdio: 'inherit' });

  const datei = () => JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'konnektor.json'), 'utf8'));
  const roh = (koerper, schluessel) => new Promise((fertig) => {
    const b = Buffer.from(JSON.stringify(koerper));
    const req = http.request({ host: '127.0.0.1', port: 8799, path: '/k/' + datei().fern.kanal + '/mcp', method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'Content-Length': b.length }, schluessel ? { Authorization: 'Bearer ' + schluessel } : {}) }, (res) => {
      const t = [];
      res.on('data', (d) => t.push(d));
      res.on('end', () => { const s = Buffer.concat(t).toString(); let j = null; try { j = JSON.parse(s); } catch (e) { /* leer */ } fertig({ code: res.statusCode, json: j }); });
    });
    req.on('error', (e) => fertig({ code: 0, fehler: e.message }));
    req.end(b);
  });
  let nr = 0;
  const rufe = async (methode, params, schluessel) => (await roh({ jsonrpc: '2.0', id: ++nr, method: methode, params: params || {} }, schluessel || datei().fern.claude)).json;
  const werkzeug = async (name, args, schluessel) => {
    const r = await rufe('tools/call', { name: name, arguments: args || {} }, schluessel);
    const res = r && r.result;
    return { fehler: !res || !!res.isError, text: res ? res.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : JSON.stringify(r), bild: res && res.content.find((c) => c.type === 'image') };
  };
  const stand = () => g.zustand().konnektor.fern;

  (async () => {
    await w(2500);
    g.befehl('eingerichtet'); await w(1500);
    g.befehl('konnektor'); await w(500);
    pruefe('Fern anfangs aus', !stand().an && stand().status === 'aus', stand());
    g.befehl('konnektorFern'); await w(1500);
    pruefe('Fern verbunden', stand().status === 'verbunden', stand());
    pruefe('Adresse mit Kanal', stand().adresse === 'http://127.0.0.1:8799/k/' + datei().fern.kanal + '/mcp', stand().adresse);
    pruefe('Schlüssel nicht im Zustand', !JSON.stringify(g.zustand()).includes(datei().fern.claude));

    pruefe('ohne Schlüssel 401', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' })).code === 401);
    pruefe('lokaler Schlüssel gilt nicht', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, datei().schluessel)).code === 401);
    pruefe('Glimm-Geheimnis gilt nicht als Claude', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, datei().fern.glimm)).code === 401);
    const init = await rufe('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    pruefe('initialize', init && init.result && init.result.serverInfo.name === 'glimm', init);
    let liste = await rufe('tools/list');
    pruefe('13 Werkzeuge', liste.result.tools.length === 13, liste.result.tools.map((t) => t.name));

    let r = await werkzeug('tab_oeffnen', { adresse: 'http://127.0.0.1:8767/' });
    pruefe('tab_oeffnen über Brücke', !r.fehler && /Testladen/.test(r.text), r.text);
    r = await werkzeug('seite_lesen', {});
    pruefe('seite_lesen über Brücke', !r.fehler && /warme Socken/.test(r.text) && /\[1\] Knopf: Kaufen/.test(r.text), r.text.slice(0, 200));
    await foto('pille', 300);
    r = await werkzeug('bildschirmfoto', {});
    pruefe('bildschirmfoto klein genug', !r.fehler && r.bild && r.bild.data.length > 3000 && r.bild.data.length < 140000, r.bild && r.bild.data.length);

    // Privates Fenster bleibt unsichtbar
    g.befehl('privatesFenster', { url: 'http://127.0.0.1:8767/?geheim' }); await w(2000);
    r = await werkzeug('tabs_liste', {});
    pruefe('privat unsichtbar', !r.fehler && !/geheim/.test(r.text), r.text);
    const pf = g.fensterListe().find((f) => f.privat);
    if (pf) pf.win.close();
    await w(800);

    // Werkzeug abschalten: verschwindet auch über die Brücke
    g.befehl('konnektorWerkzeug', { name: 'klicken' }); await w(1200);
    liste = await rufe('tools/list');
    pruefe('klicken abgeschaltet', !liste.result.tools.some((t) => t.name === 'klicken') && liste.result.tools.length === 12);
    r = await rufe('tools/call', { name: 'klicken', arguments: { element: 1 } });
    pruefe('klicken verweigert', !!r.error, r);

    // Einstellungen zeigen
    g.befehl('seite', { name: 'einstellungen' }); await w(1500);
    await g.fenster().webContents.executeJavaScript("(() => { einstellungenZeigen('ki'); const k = [...document.querySelectorAll('.ekarte')].find((x) => /^Claude/.test(x.querySelector('.lbl').textContent)); k.scrollIntoView({ block: 'start' }); return 1; })()");
    await w(800);
    await foto('einstellungen');
    g.befehl('konnektorWerkzeug', { name: 'klicken' }); await w(800);
    pruefe('klicken wieder an', (await rufe('tools/list')).result.tools.length === 13);

    // Neue Schlüssel: alter fliegt raus, neuer geht
    const alt = datei().fern.claude;
    g.befehl('konnektorNeu'); await w(1200);
    pruefe('alter Schlüssel gesperrt', (await roh({ jsonrpc: '2.0', id: 1, method: 'ping' }, alt)).code === 401);
    r = await werkzeug('tabs_liste', {});
    pruefe('neuer Schlüssel geht', !r.fehler && /Testladen/.test(r.text), r.text);
    g.befehl('konnektorKopieren', { was: 'fernAdresse' }); await w(200);
    log('Kopiert:', require('electron').clipboard.readText() === stand().adresse ? 'Adresse' : '(Zwischenablage unter Xvfb leer)');

    // Aus: Claude bekommt eine klare Meldung
    g.befehl('konnektorFern'); await w(800);
    r = await werkzeug('tabs_liste', {});
    pruefe('aus = nicht erreichbar', r.fehler && /nicht erreichbar/.test(r.text), r.text);
    g.befehl('konnektorFern'); await w(1500);
    pruefe('wieder verbunden', stand().status === 'verbunden', stand());
    g.befehl('konnektor'); await w(800);
    pruefe('Hauptschalter aus = Fern aus', stand().status === 'aus', stand());
    r = await werkzeug('tabs_liste', {});
    pruefe('Hauptschalter aus = nicht erreichbar', r.fehler, r.text);

    log('FERTIG, Fehler:', fehler);
    seite.close();
    bruecke.kill();
    app.quit();
  })().catch((e) => { console.log('FERN ABSTURZ', e.stack); bruecke.kill(); app.quit(); });
};
