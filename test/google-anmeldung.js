// Test für die Google-Anmeldung (google-anmeldung.js) mit einem nachgebauten Google:
// Das falsche Google lehnt eine Art ab. Glimm muss dann von selbst auf die andere Art
// wechseln, die Anmeldung neu starten, durchkommen und sich die Art merken.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/google-anmeldung.js electron .
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

module.exports = function (g) {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  let fehler = 0;
  const pruefe = (name, ok, extra) => { if (!ok) fehler += 1; console.log(ok ? 'OK  ' : 'FEHL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); };
  const ud = app.getPath('userData');
  ['google-anmeldung.json', 'google-anmeldung.log'].forEach((n) => { try { fs.unlinkSync(path.join(ud, n)); } catch (e) { /* gab es nicht */ } });

  let ablehnen = ['chrome'];   // welche Arten das falsche Google gerade ablehnt
  const gesehen = [];          // was die Google-Seite im JavaScript sieht
  const koepfe = [];           // welche Kennung im Kopf ankam
  const html = (s) => new Response('<!doctype html><meta charset=utf-8>' + s, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  const googleSeite = () => html(`<title>Google</title><script>
    const ABLEHNEN = ${JSON.stringify(ablehnen)};
    const d = { ua: navigator.userAgent, uad: typeof navigator.userAgentData,
      marken: navigator.userAgentData ? navigator.userAgentData.brands.map((m) => m.brand) : [],
      chrome: window.chrome ? Object.keys(window.chrome).sort() : null,
      ts: window.chrome && window.chrome.csi ? String(window.chrome.csi) : '',
      tsts: Function.prototype.toString.toString(),
      lt: window.chrome && window.chrome.loadTimes ? typeof window.chrome.loadTimes().requestTime : '',
      cred: navigator.credentials && navigator.credentials.get ? String(navigator.credentials.get) : '',
      notif: window.Notification ? Notification.permission : '' };
    const ac = new AbortController();
    const still = navigator.credentials.get({ mediation: 'conditional', signal: ac.signal, publicKey: { challenge: new Uint8Array(32), rpId: 'accounts.google.com' } })
      .then(() => 'aufgeloest', (e) => e.name);
    Promise.race([still, new Promise((r) => setTimeout(() => r('wartet'), 300))]).then((v1) => { ac.abort(); return still.then((v2) => { d.cond = v1 + '/' + v2; }); }).then(() =>
    fetch('/melde?d=' + encodeURIComponent(JSON.stringify(d))).then(() => {
      const art = /Firefox/.test(d.ua) ? 'firefox' : 'chrome';
      location.href = ABLEHNEN.includes(art) ? '/v3/signin/rejected?app_domain=x' : 'https://app.test/fertig?code=1';
    }));</script>`);

  const anmelden = async (id, ms) => {
    g.befehl('gehe', { text: 'https://app.test/start' }); await w(1200);
    g.befehl('gehe', { text: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + id });
    await w(ms);
  };

  (async () => {
    await w(2000);
    g.befehl('eingerichtet'); await w(1500);
    const wc = g.tabWc();
    wc.session.protocol.handle('https', (req) => {
      const u = new URL(req.url);
      if (u.hostname === 'accounts.google.com') {
        koepfe.push({ pfad: u.pathname, ua: req.headers.get('user-agent') || '' });
        if (u.pathname === '/melde') { gesehen.push(JSON.parse(u.searchParams.get('d'))); return new Response('ok'); }
        if (u.pathname === '/o/oauth2/v2/auth') return googleSeite();
        if (/rejected/.test(u.pathname)) return html('<title>Anmeldung nicht möglich</title>Dieser Browser oder diese App ist unter Umständen nicht sicher.');
      }
      if (u.hostname === 'app.test') return html('<title>Angemeldet</title>Willkommen ' + u.pathname);
      return html('<title>Sonst</title>' + u.hostname);
    });

    // 1) Erste Anmeldung als echtes Chrome; das falsche Google lehnt ab -> Glimm wechselt auf Firefox
    await anmelden('test', 5000);
    const c = gesehen[0] || {};
    pruefe('erster Versuch als Chrome', /Chrome\/\d+\.0\.0\.0 Safari/.test(c.ua) && !/Electron|Firefox|glimm/i.test(c.ua), c.ua);
    pruefe('userAgentData nennt Google Chrome', (c.marken || []).includes('Google Chrome'), c.marken);
    pruefe('window.chrome wie echtes Chrome', JSON.stringify(c.chrome) === JSON.stringify(['app', 'csi', 'loadTimes']), c.chrome);
    pruefe('toString wirkt eingebaut', c.ts === 'function csi() { [native code] }' && c.tsts === 'function toString() { [native code] }' && c.lt === 'number', [c.ts, c.tsts, c.lt]);
    pruefe('Passkey-Autofill still (kein Windows-Fenster)', c.cond === 'wartet/AbortError', c.cond);
    pruefe('Mitteilungen wie frischer Chrome', c.notif === 'default', c.notif);
    pruefe('kein Passkey-Mithörer auf Google', /\[native code\]/.test(c.cred), c.cred);
    const kopfC = koepfe.find((k) => k.pfad === '/o/oauth2/v2/auth');
    pruefe('Kopf erster Versuch Chrome', kopfC && /Chrome\/\d+\.0\.0\.0 Safari/.test(kopfC.ua), kopfC);
    const f = gesehen[1] || {};
    pruefe('zweiter Versuch als Firefox', /Firefox\/1[4-9]\d\.0/.test(f.ua), f.ua);
    pruefe('Firefox ohne Chrome-Merkmale', f.uad === 'undefined' && f.chrome === null, f);
    pruefe('Firefox: Passkey-Autofill still', f.cond === 'wartet/AbortError', f.cond);
    pruefe('Anmeldung kommt durch', /^https:\/\/app\.test\/fertig/.test(wc.getURL()), wc.getURL());
    const markenNormal = await wc.executeJavaScript('navigator.userAgentData.brands.map((m) => m.brand).join()');
    pruefe('normale Seiten ohne Emulation', !/Google Chrome/.test(markenNormal) && !wc.debugger.isAttached(), markenNormal);
    let gemerkt = {};
    try { gemerkt = JSON.parse(fs.readFileSync(path.join(ud, 'google-anmeldung.json'), 'utf8')); } catch (e) { /* fehlt */ }
    pruefe('Art gemerkt', gemerkt.art === 'firefox', gemerkt);
    const log = fs.readFileSync(path.join(ud, 'google-anmeldung.log'), 'utf8');
    pruefe('Log ohne Parameter', /abgelehnt mit chrome/.test(log) && /geklappt mit firefox/.test(log) && !/client_id|code=1/.test(log), log);
    const ga = require('../google-anmeldung');
    const kf = ga.kopfZeilen({ 'User-Agent': 'x', 'sec-ch-ua': 'y' }, 'N');
    pruefe('Kopfzeilen Firefox ohne Hints', /Firefox/.test(kf['User-Agent']) && !kf['sec-ch-ua'], kf);

    // 2) Nächste Anmeldung: gleich mit der gemerkten Art (Firefox), ohne Umweg
    gesehen.length = 0;
    await anmelden('test2', 3000);
    pruefe('zweite Anmeldung direkt als Firefox', gesehen.length === 1 && /Firefox/.test(gesehen[0].ua), gesehen.map((x) => x.ua));
    pruefe('zweite Anmeldung kommt durch', /^https:\/\/app\.test\/fertig/.test(wc.getURL()), wc.getURL());

    // 3) Lehnt Google jetzt Firefox ab, geht es mit Chrome weiter
    ablehnen = ['firefox']; gesehen.length = 0;
    await anmelden('test3', 5000);
    pruefe('Wechsel zurück auf Chrome', gesehen.length === 2 && (gesehen[1].marken || []).includes('Google Chrome'), gesehen.map((x) => x.ua));
    pruefe('dritte Anmeldung kommt durch', /^https:\/\/app\.test\/fertig/.test(wc.getURL()), wc.getURL());
    const kc = ga.kopfZeilen({ 'User-Agent': 'x', 'sec-ch-ua': 'y', 'sec-ch-ua-platform': '"Linux"' }, 'N');
    pruefe('Kopfzeilen Chrome mit Google-Chrome-Marke', /"Google Chrome"/.test(kc['sec-ch-ua']) && /Chrome\/\d+\.0\.0\.0/.test(kc['User-Agent']), kc);

    console.log(fehler ? 'GOOGLE: ' + fehler + ' FEHLER' : 'GOOGLE: ALLES OK');
    app.quit();
  })().catch((e) => { console.log('GOOGLE ABSTURZ', e.stack); app.quit(); });
};
