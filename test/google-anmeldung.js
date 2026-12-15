// Test für die Google-Anmeldung (google-anmeldung.js) mit einem nachgebauten Google:
// Das falsche Google lehnt jede Firefox-Kennung ab. Glimm muss dann von selbst auf die
// Chrome-Art wechseln, die Anmeldung neu starten, durchkommen und sich die Art merken.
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

  const gesehen = [];   // was die Google-Seite im JavaScript sieht
  const koepfe = [];    // welche Kennung im Kopf ankam
  const html = (s) => new Response('<!doctype html><meta charset=utf-8>' + s, { headers: { 'content-type': 'text/html; charset=utf-8' } });

  (async () => {
    await w(2000);
    g.befehl('eingerichtet'); await w(1500);
    const wc = g.tabWc();
    wc.session.protocol.handle('https', (req) => {
      const u = new URL(req.url);
      if (u.hostname === 'accounts.google.com') {
        koepfe.push({ pfad: u.pathname, ua: req.headers.get('user-agent') || '', hints: req.headers.has('sec-ch-ua') });
        if (u.pathname === '/melde') { gesehen.push(JSON.parse(u.searchParams.get('d'))); return new Response('ok'); }
        if (u.pathname === '/o/oauth2/v2/auth') {
          return html(`<title>Google</title><script>
            const d = { ua: navigator.userAgent, uad: typeof navigator.userAgentData, vendor: navigator.vendor, chrome: typeof window.chrome };
            fetch('/melde?d=' + encodeURIComponent(JSON.stringify(d))).then(() => {
              location.href = /Firefox/.test(d.ua) ? '/v3/signin/rejected?app_domain=x' : 'https://app.test/fertig?code=1';
            });</script>`);
        }
        if (/rejected/.test(u.pathname)) return html('<title>Anmeldung nicht möglich</title>Dieser Browser oder diese App ist unter Umständen nicht sicher.');
      }
      if (u.hostname === 'app.test') return html('<title>Angemeldet</title>Willkommen ' + u.pathname);
      return html('<title>Sonst</title>' + u.hostname);
    });

    // 1) Erste Anmeldung: Firefox wird abgelehnt -> Glimm wechselt selbst auf Chrome
    g.befehl('gehe', { text: 'https://app.test/start' }); await w(1200);
    g.befehl('gehe', { text: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test' });
    await w(5000);
    pruefe('erster Versuch als Firefox (JS)', gesehen[0] && /Firefox\/1[4-9]\d\.0/.test(gesehen[0].ua), gesehen[0]);
    pruefe('Firefox-Version aktuell, nicht 146 fest', gesehen[0] && !/Firefox\/146\.0/.test(gesehen[0].ua) || Date.now() < Date.UTC(2026, 0, 15), gesehen[0] && gesehen[0].ua);
    pruefe('Chrome-Merkmale versteckt', gesehen[0] && gesehen[0].uad === 'undefined' && gesehen[0].vendor === '' && gesehen[0].chrome === 'undefined', gesehen[0]);
    // Den Kopf (User-Agent, Client-Hints) kann dieser Test nicht prüfen: protocol.handle
    // läuft an session.webRequest vorbei. Dafür prüfen wir die Funktion direkt.
    const ga = require('../google-anmeldung');
    const k1 = ga.kopfZeilen({ 'User-Agent': 'x', 'sec-ch-ua': 'y', 'Sec-CH-UA-Platform': 'z', Accept: '*/*' }, 'NORMAL');
    pruefe('Kopf in Chrome-Art: normale Kennung', k1['User-Agent'] === 'NORMAL' && k1['sec-ch-ua'] === 'y', k1);
    pruefe('zweiter Versuch als Chrome', gesehen[1] && /Chrome\//.test(gesehen[1].ua) && !/Electron|Firefox/.test(gesehen[1].ua), gesehen[1]);
    pruefe('Anmeldung kommt durch', /^https:\/\/app\.test\/fertig/.test(wc.getURL()), wc.getURL());
    pruefe('normale Seiten bleiben Chrome', /Chrome\//.test(await wc.executeJavaScript('navigator.userAgent')) && (await wc.executeJavaScript('typeof navigator.userAgentData')) === 'object');
    let gemerkt = {};
    try { gemerkt = JSON.parse(fs.readFileSync(path.join(ud, 'google-anmeldung.json'), 'utf8')); } catch (e) { /* fehlt */ }
    pruefe('Art gemerkt', gemerkt.art === 'chrome', gemerkt);
    const log = fs.readFileSync(path.join(ud, 'google-anmeldung.log'), 'utf8');
    pruefe('Log ohne Parameter', /abgelehnt mit firefox/.test(log) && /geklappt mit chrome/.test(log) && !/client_id|code=1/.test(log), log);

    // 2) Nächste Anmeldung: gleich als Chrome, ohne Umweg
    gesehen.length = 0;
    g.befehl('gehe', { text: 'https://app.test/start' }); await w(1200);
    g.befehl('gehe', { text: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test2' });
    await w(3000);
    pruefe('zweite Anmeldung direkt als Chrome', gesehen.length === 1 && /Chrome\//.test(gesehen[0].ua), gesehen);
    pruefe('zweite Anmeldung kommt durch', /^https:\/\/app\.test\/fertig/.test(wc.getURL()), wc.getURL());

    console.log(fehler ? 'GOOGLE: ' + fehler + ' FEHLER' : 'GOOGLE: ALLES OK');
    app.quit();
  })().catch((e) => { console.log('GOOGLE ABSTURZ', e.stack); app.quit(); });
};
