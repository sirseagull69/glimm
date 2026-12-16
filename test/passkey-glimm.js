// Test für Passkeys in Glimm: anlegen, anmelden, mehrere Konten, „Handy oder Schlüssel“,
// Abbruch durch die Seite, schon vorhandener Passkey, Autofill-Angebot, Einstellungen.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/passkey-glimm.js electron . --password-store=basic
// Schreibt die Antworten nach $GLIMM_TEST_ZIEL/antworten.json (zum Nachprüfen mit einem echten WebAuthn-Server).
const fs = require('fs');
const path = require('path');
const http = require('http');
const { app, safeStorage } = require('electron');
const passkeys = require('../passkeys');

module.exports = function (g) {
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/pkg';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const foto = async (n, ms) => { fs.writeFileSync(path.join(ziel, n + '.marke'), ''); await w(ms || 1500); };
  let fehler = 0;
  const pruefe = (name, ok, extra) => { if (!ok) fehler += 1; console.log(ok ? 'OK  ' : 'FEHL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); };
  const antworten = {};

  const seite = http.createServer((req, res) => {
    // GitHubs Passkey-Bibliothek (@github/webauthn-json), falls zum Test bereitgelegt
    if (req.url === '/webauthn-json.js' && process.env.GLIMM_WEBAUTHN_JSON) {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      return res.end(fs.readFileSync(process.env.GLIMM_WEBAUTHN_JSON));
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<title>Beispiel-Shop</title><body style="margin:0;height:100vh;display:grid;place-items:center;font:16px system-ui,sans-serif;background:#f4f1ec;color:#222"><div style="width:340px;padding:32px;border-radius:16px;background:#fff;box-shadow:0 10px 40px #0001"><h2 style="margin:0 0 6px">Beispiel-Shop</h2><p style="margin:0 0 20px;color:#666">Willkommen zurück</p><input placeholder="E-Mail" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #ddd;border-radius:10px;margin-bottom:12px"><button style="width:100%;padding:12px;border:0;border-radius:10px;background:#222;color:#fff;font-weight:600">Mit Passkey anmelden</button></div></body>');
  });
  seite.listen(8768, '127.0.0.1');
  const frage = () => (g.zustand().tabs.find((x) => x.frage) || {}).frage || '';
  const offen = (t) => g.tabIntern(g.zustand().aktiv) && g.tabIntern(g.zustand().aktiv).frage;

  // Linux ohne Schlüsselbund (Testrechner): Verschlüsselung im Klartext-Modus erlauben
  if (process.platform === 'linux' && safeStorage.setUsePlainTextEncryption) safeStorage.setUsePlainTextEncryption(true);
  (async () => {
    const datei = path.join(app.getPath('userData'), 'passkeys.json');
    try { fs.unlinkSync(datei); } catch (e) { /* gab es nicht */ }
    await w(2000);
    g.befehl('eingerichtet'); await w(1500);
    g.befehl('gehe', { text: 'http://localhost:8768/' });
    await w(2500);
    const wc = g.tabWc();
    const js = (code) => wc.executeJavaScript(code, true);
    pruefe('Seite geladen', /Beispiel-Shop/.test(wc.getTitle()), wc.getTitle());
    pruefe('Plattform-Passkeys gemeldet', (await js('PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()')) === true);

    const anlegenJs = (uid, name, extra) => `navigator.credentials.create({ publicKey: { rp: { name: 'Beispiel-Shop', id: 'localhost' }, user: { id: new Uint8Array(${JSON.stringify(uid)}), name: '${name}', displayName: '${name}' }, challenge: new TextEncoder().encode('herausforderung-${name}'), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, extensions: { credProps: true } ${extra || ''} } })
      .then((c) => { 'use strict'; const j = c.toJSON(); c.toJSON = () => j; return c; }).then((c) => ({ ok: true, json: c.toJSON(), echt: c instanceof PublicKeyCredential && c.response instanceof AuthenticatorAttestationResponse, alg: c.response.getPublicKeyAlgorithm(), pk: c.response.getPublicKey().byteLength, ext: c.getClientExtensionResults(), att: c.authenticatorAttachment }), (e) => ({ ok: false, name: e.name }))`;

    // 1) Anlegen: Glimm-Dialog statt Windows
    const p1 = js(anlegenJs([1, 2, 3], 'nils@example.com'));
    await w(800);
    pruefe('Dialog „Passkey in Glimm speichern?“', /Passkey für|nils@example.com/.test(frage()) || !!offen(), frage());
    const f1 = offen();
    pruefe('Dialog hat Titel und „Handy oder Schlüssel“', f1 && f1.titel === 'Passkey in Glimm speichern?' && /Handy|Sicherheitsschl/.test(f1.extra), f1 && { titel: f1.titel, extra: f1.extra });
    await foto('1-speichern', 1500);
    g.befehl('frage', { ja: true });
    const r1 = await p1;
    pruefe('Passkey angelegt', r1.ok && r1.echt && r1.alg === -7 && r1.pk > 50 && r1.att === 'platform', r1);
    pruefe('credProps rk', r1.ext && r1.ext.credProps && r1.ext.credProps.rk === true, r1.ext);
    antworten.anlegen = r1.json;
    const gespeichert = JSON.parse(fs.readFileSync(datei, 'utf8'));
    pruefe('verschlüsselt gespeichert', gespeichert.length === 1 && gespeichert[0].geheim && !gespeichert[0].schluessel && !/PRIVATE KEY/.test(JSON.stringify(gespeichert)), gespeichert.map((x) => Object.keys(x)));

    // 1b) Wie GitHub: webauthn-json (ES-Modul, strikt) legt an und macht JSON daraus
    if (process.env.GLIMM_WEBAUTHN_JSON) {
      const pg = js(`import('/webauthn-json.js').then((m) => m.create(m.parseCreationOptionsFromJSON({ publicKey: { rp: { name: 'GitHub', id: 'localhost' }, user: { id: 'Z2l0aHVi', name: 'github-test', displayName: 'GitHub Test' }, challenge: 'Y2hhbGxlbmdl', pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, attestation: 'none' } }))).then((c) => ({ ok: true, json: JSON.parse(JSON.stringify(c)) }), (e) => ({ ok: false, name: e.name, msg: e.message }))`);
      await w(800); g.befehl('frage', { ja: true });
      const rg = await pg;
      pruefe('wie GitHub (webauthn-json) anlegen', rg.ok && rg.json && rg.json.response && rg.json.response.attestationObject, rg);
      const pg2 = js(`import('/webauthn-json.js').then((m) => m.get(m.parseRequestOptionsFromJSON({ publicKey: { challenge: 'YW5tZWxkZW4', rpId: 'localhost', allowCredentials: [{ type: 'public-key', id: '${rg.json ? rg.json.id : ''}' }], userVerification: 'required' } }))).then((c) => ({ ok: true, json: JSON.parse(JSON.stringify(c)) }), (e) => ({ ok: false, name: e.name, msg: e.message }))`);
      await w(800); g.befehl('frage', { ja: true });
      const rg2 = await pg2;
      pruefe('wie GitHub (webauthn-json) anmelden', rg2.ok && rg2.json && rg2.json.response && rg2.json.response.signature, rg2);
      if (rg.json) g.befehl('pkWeg', { id: rg.json.id });
    }

    // 2) Anmelden mit Schlüsselliste
    const anmeldenJs = (liste, extra) => `navigator.credentials.get({ publicKey: { challenge: new TextEncoder().encode('anmelden-1'), rpId: 'localhost', userVerification: 'required' ${liste ? ", allowCredentials: [{ type: 'public-key', id: Uint8Array.from(atob('" + liste + "'.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - '" + liste + "'.length % 4) % 4)), (c) => c.charCodeAt(0)) }]" : ''} ${extra || ''} } })
      .then((c) => { 'use strict'; const j = c.toJSON(); c.toJSON = () => j; return c; }).then((c) => ({ ok: true, json: c.toJSON(), echt: c instanceof PublicKeyCredential && c.response instanceof AuthenticatorAssertionResponse, uh: c.response.userHandle ? Array.from(new Uint8Array(c.response.userHandle)) : null }), (e) => ({ ok: false, name: e.name }))`;
    const p2 = js(anmeldenJs(r1.json.id));
    await w(800);
    const f2 = offen();
    pruefe('Dialog „Mit Passkey anmelden“', f2 && /nils@example.com/.test(f2.text), f2 && f2.text);
    await foto('2-anmelden', 1500);
    g.befehl('frage', { ja: true });
    const r2 = await p2;
    pruefe('angemeldet', r2.ok && r2.echt && r2.json.id === r1.json.id && String(r2.uh) === '1,2,3', r2);
    pruefe('Signatur stimmt', r2.ok && passkeys.pruefeAnmeldung(r2.json.response, r1.json.response.publicKey));
    antworten.anmelden = r2.json;

    // 3) Zweites Konto, dann Anmelden ohne Namen -> Kontowahl im Dialog
    const p3 = js(anlegenJs([7, 7], 'zweitkonto'));
    await w(800); g.befehl('frage', { ja: true });
    pruefe('zweiter Passkey', (await p3).ok);
    const p4 = js(anmeldenJs(''));
    await w(800);
    const f4 = offen();
    pruefe('Kontowahl mit zwei Konten', f4 && f4.konten && f4.konten.length === 2, f4 && f4.konten);
    await foto('3-kontowahl', 1500);
    const nr = f4.konten.findIndex((k) => k.name === 'nils@example.com');
    g.befehl('frage', { ja: true, wahl: nr });
    const r4 = await p4;
    pruefe('gewähltes Konto benutzt', r4.ok && String(r4.uh) === '1,2,3', r4);

    // 4) Schon vorhanden (excludeCredentials) -> InvalidStateError
    const p5 = js(anlegenJs([1, 2, 3], 'nils@example.com', `, excludeCredentials: [{ type: 'public-key', id: Uint8Array.from(atob('${r1.json.id}'.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - '${r1.json.id}'.length % 4) % 4)), (c) => c.charCodeAt(0)) }]`));
    await w(800);
    pruefe('Hinweis „schon da“', /schon ein Passkey/.test(frage()), frage());
    g.befehl('frage', { ja: true });
    const r5 = await p5;
    pruefe('InvalidStateError', !r5.ok && r5.name === 'InvalidStateError', r5);

    // 5) Seite bricht ab, während der Dialog offen ist
    const p6 = js(`(() => { const a = new AbortController(); const p = navigator.credentials.get({ signal: a.signal, publicKey: { challenge: new Uint8Array(32), rpId: 'localhost' } }).then(() => 'ok', (e) => e.name); setTimeout(() => a.abort(), 700); return p; })()`);
    await w(400);
    pruefe('Dialog offen vor Abbruch', !!offen());
    const r6 = await p6;
    await w(200);
    pruefe('Abbruch: AbortError und Dialog weg', r6 === 'AbortError' && !offen(), r6);

    // 6) Abbrechen im Dialog -> NotAllowedError, keine Windows-Hilfe
    const p7 = js(anmeldenJs(''));
    await w(700); g.befehl('frage', { ja: false });
    const r7 = await p7;
    await w(400);
    pruefe('Abbrechen -> NotAllowedError ohne Hilfe', !r7.ok && r7.name === 'NotAllowedError' && !offen(), [r7, frage()]);

    // 7) Autofill (conditional): einmal leise anbieten, „Nicht jetzt“ lässt die Abfrage still warten
    const p8 = js(`new Promise((fertig) => { const a = new AbortController(); let stand = 'wartet'; navigator.credentials.get({ mediation: 'conditional', signal: a.signal, publicKey: { challenge: new Uint8Array(32), rpId: 'localhost' } }).then(() => { stand = 'ok'; }, (e) => { stand = e.name; }); window.__ab = () => { const v = stand; a.abort(); setTimeout(() => fertig(v + '|' + stand), 50); }; })`);
    await w(800);
    const f8 = offen();
    pruefe('Autofill bietet Passkey an', f8 && f8.titel === 'Mit Passkey anmelden?' && f8.nein === 'Nicht jetzt' && !f8.extra, f8 && { t: f8.titel, n: f8.nein });
    await foto('4-autofill', 1500);
    g.befehl('frage', { ja: false });
    await w(500);
    js('window.__ab()');
    pruefe('„Nicht jetzt“: wartet still, Abbruch sauber', (await p8) === 'wartet|AbortError');

    // 8) Fremder Schlüssel in der Liste -> Glimm hält sich raus (geht an Windows / Chromium)
    await wc.debugger.attach('1.3');
    await wc.debugger.sendCommand('WebAuthn.enable', { enableUI: false });
    await wc.debugger.sendCommand('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    const r9 = await js(anmeldenJs('AAAAAAAAAAAAAAAAAAAAAA', ", timeout: 2000"));
    pruefe('unbekannter Schlüssel: kein Glimm-Dialog, Chromium antwortet', !r9.ok && r9.name === 'NotAllowedError' && !(offen() && offen().titel), r9);
    if (offen()) g.befehl('frage', { ja: false });

    // 9) „Handy oder Schlüssel“ beim Anlegen -> Windows-Weg (hier virtueller Schlüssel)
    const p10 = js(anlegenJs([5], 'mitwindows'));
    await w(800);
    g.befehl('frage', { ja: false, extra: true });
    const r10 = await p10;
    const nachher = JSON.parse(fs.readFileSync(datei, 'utf8'));
    pruefe('Handy oder Schlüssel: Windows legt an, nicht Glimm', r10.ok && !nachher.some((x) => x.name === 'mitwindows'), r10.ok);
    wc.debugger.detach();

    // 10) Einstellungen: Liste und Löschen
    const z = g.zustand();
    pruefe('Einstellungen kennen die Passkeys', Array.isArray(z.pk) && z.pk.length === 2 && z.pk.some((p) => p.rp === 'localhost'), z.pk);
    g.befehl('gehe', { text: 'glimm://einstellungen' });
    await w(1200);
    g.fenster().setSize(1200, 860); await w(600);
    await g.fenster().webContents.executeJavaScript("einstellungenZeigen('datenschutz'); 1");
    await w(1000);
    await foto('5-einstellungen', 1200);
    g.befehl('pkWeg', { id: z.pk.find((p) => p.name === 'zweitkonto').id });
    await w(300);
    pruefe('Löschen klappt', g.zustand().pk.length === 1);
    g.befehl('passkeysGlimm'); await w(200);
    pruefe('Schalter aus', g.zustand().einst.passkeysGlimm === false);
    g.befehl('passkeysGlimm');

    fs.writeFileSync(path.join(ziel, 'antworten.json'), JSON.stringify(antworten, null, 1));
    console.log(fehler ? 'PASSKEY-GLIMM: ' + fehler + ' FEHLER' : 'PASSKEY-GLIMM: ALLES OK');
    seite.close();
    app.quit();
  })().catch((e) => { console.log('PKG ABSTURZ', e.stack); app.quit(); });
};
