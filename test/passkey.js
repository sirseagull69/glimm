// Test für die Passkey-Hilfe: echter Passkey über einen virtuellen Schlüssel (DevTools-Protokoll),
// dann ein Fehlschlag -> Hilfe über der Seite + Eintrag in passkey.log.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/passkey.js electron .
const fs = require('fs');
const path = require('path');
const http = require('http');
const { app } = require('electron');

module.exports = function (g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/pk';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n, ms) => { fs.writeFileSync(path.join(ziel, n + '.marke'), ''); await w(ms || 1500); };
  let fehler = 0;
  const pruefe = (name, ok, extra) => { if (!ok) fehler += 1; console.log(ok ? 'OK  ' : 'FEHL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); };

  const seite = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<title>Passkey-Test</title><body style="font:20px sans-serif;padding:40px;background:#0d1117;color:#e6edf3"><h1>Anmelden mit Passkey</h1><p id="s">bereit</p></body>');
  });
  seite.listen(8767, '127.0.0.1');
  const logDatei = path.join(app.getPath('userData'), 'passkey.log');

  (async () => {
    try { fs.unlinkSync(logDatei); } catch (e) { /* gab es nicht */ }
    await w(2000);
    g.befehl('eingerichtet'); await w(1500);
    g.befehl('gehe', { text: 'http://localhost:8767/' });
    await w(2000);
    const wc = g.tabWc();
    pruefe('Seite geladen', /Passkey-Test/.test(wc.getTitle()), wc.getTitle());

    // Virtueller Schlüssel wie Windows Hello (Plattform, mit Benutzerprüfung)
    const dbg = wc.debugger;
    dbg.attach('1.3');
    await dbg.sendCommand('WebAuthn.enable', { enableUI: false });
    const { authenticatorId } = await dbg.sendCommand('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });

    const js = (code) => wc.executeJavaScript(code, true);
    const anlegen = await js(`navigator.credentials.create({ publicKey: { rp: { name: 'Test', id: 'localhost' }, user: { id: new Uint8Array([1,2,3]), name: 'nils', displayName: 'Nils' }, challenge: new Uint8Array(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' } } }).then((c) => 'ok:' + c.type, (e) => 'fehler:' + e.name)`);
    pruefe('Passkey anlegen klappt', anlegen === 'ok:public-key', anlegen);
    const anmelden = await js(`navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: 'localhost', userVerification: 'required' } }).then((c) => 'ok:' + c.type, (e) => 'fehler:' + e.name + ' ' + e.message)`);
    const mitListe = await js(`navigator.credentials.create({ publicKey: { rp: { name: 'Test', id: 'localhost' }, user: { id: new Uint8Array([4]), name: 'b', displayName: 'B' }, challenge: new Uint8Array(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }] } }).then((c) => navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: 'localhost', allowCredentials: [{ type: 'public-key', id: c.rawId }] } })).then((c) => 'ok:' + c.type, (e) => 'fehler:' + e.name)`);
    pruefe('Anmelden mit Schlüsselliste (wie GitHub-2FA)', mitListe === 'ok:public-key', mitListe);
    pruefe('Passkey anmelden klappt', anmelden === 'ok:public-key', anmelden);
    // Zwei Konten -> Glimm fragt der Reihe nach
    await js(`navigator.credentials.create({ publicKey: { rp: { name: 'Test', id: 'localhost' }, user: { id: new Uint8Array([9]), name: 'zweitkonto', displayName: 'Zweit' }, challenge: new Uint8Array(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { residentKey: 'required' } } })`);
    const zwei = js(`navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: 'localhost' } }).then((c) => 'ok:' + c.type, (e) => 'fehler:' + e.name)`);
    await w(600);
    const f1 = (g.zustand().tabs.find((x) => x.frage) || {}).frage;
    pruefe('Kontowahl gefragt', /Passkey von .* anmelden\?/.test(f1 || ''), f1);
    await foto('passkey-konto', 1500);
    g.befehl('frage', { ja: false }); await w(300);
    const f2 = (g.zustand().tabs.find((x) => x.frage) || {}).frage;
    pruefe('zweites Konto gefragt', !!f2 && f2 !== f1, f2);
    g.befehl('frage', { ja: true });
    pruefe('Anmelden mit gewähltem Konto', (await zwei) === 'ok:public-key');
    pruefe('Name der Funktion unverändert', (await js('navigator.credentials.get.name + "/" + navigator.credentials.create.name')) === 'get/create');
    await w(300);
    pruefe('keine Hilfe nach Erfolg', !g.zustand().tabs.find((t) => t.frage && /Passkey/.test(t.frage)));

    // Jetzt scheitert die Benutzerprüfung (wie „Ein Problem ist aufgetreten“ bei Windows Hello)
    await dbg.sendCommand('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
    await dbg.sendCommand('WebAuthn.clearCredentials', { authenticatorId });
    const kaputt = await js(`navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: 'localhost', userVerification: 'required', timeout: 3000 } }).then((c) => 'ok', (e) => 'fehler:' + e.name)`);
    pruefe('Fehlschlag kommt an', /^fehler:/.test(kaputt), kaputt);
    await w(500);
    const z = g.zustand();
    const t = z.tabs.find((x) => x.frage);
    pruefe('Hilfe über der Seite', !!(t && /Passkey/.test(t.frage)), t && t.frage);
    await foto('passkey-hilfe', 1500);

    const log = fs.existsSync(logDatei) ? fs.readFileSync(logDatei, 'utf8') : '';
    pruefe('passkey.log hat Erfolg und Fehler', / localhost create ok/.test(log) && / localhost get ok/.test(log) && /NotAllowedError/.test(log), log);

    // Autofill-Abfragen (conditional) kommen nicht beim Schlüssel an (kein ungefragtes Windows-Fenster)
    await dbg.sendCommand('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true });
    await js(`navigator.credentials.create({ publicKey: { rp: { name: 'Test', id: 'localhost' }, user: { id: new Uint8Array([7]), name: 'auto', displayName: 'Auto' }, challenge: new Uint8Array(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { residentKey: 'required' } } })`);
    const still = await js(`new Promise((fertig) => { const a = new AbortController(); let stand = 'wartet'; navigator.credentials.get({ mediation: 'conditional', signal: a.signal, publicKey: { challenge: new Uint8Array(32), rpId: 'localhost' } }).then(() => { stand = 'aufgelöst'; }, (e) => { stand = 'abgelehnt:' + e.name; }); setTimeout(() => { const vorher = stand; a.abort(); setTimeout(() => fertig(vorher + '|' + stand), 50); }, 1200); })`);
    pruefe('Autofill wartet still und bricht sauber ab', still === 'wartet|abgelehnt:AbortError', still);
    const sofort = await js(`navigator.credentials.get({ mediation: 'immediate', publicKey: { challenge: new Uint8Array(32), rpId: 'localhost' } }).then(() => 'ok', (e) => e.name)`);
    pruefe('immediate ohne Fenster abgelehnt', sofort === 'NotAllowedError', sofort);
    const normal = await js(`navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: 'localhost', allowCredentials: [] } }).then((c) => 'ok:' + c.type, (e) => 'fehler:' + e.name)`);
    pruefe('normale Abfrage geht weiter durch', /^ok|^fehler:NotAllowed/.test(normal), normal);
    if (g.zustand().tabs.find((x) => x.frage)) g.befehl('frage', { ja: false });
    await w(300);
    // Autofill-Abfragen (conditional) lösen keine Hilfe aus
    g.befehl('frage', { ja: false }); await w(300);
    await js(`(() => { const a = new AbortController(); navigator.credentials.get({ mediation: 'conditional', signal: a.signal, publicKey: { challenge: new Uint8Array(32), rpId: 'localhost' } }).catch(() => {}); setTimeout(() => a.abort(), 100); })()`);
    await w(600);
    pruefe('Autofill-Abbruch ohne Hilfe', !g.zustand().tabs.find((x) => x.frage));

    dbg.detach();
    console.log(fehler ? 'PASSKEY: ' + fehler + ' FEHLER' : 'PASSKEY: ALLES OK');
    seite.close();
    app.quit();
  })().catch((e) => { console.log('PK ABSTURZ', e.stack); app.quit(); });
};
