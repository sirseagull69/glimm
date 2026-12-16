// Selbsttest vor jedem Update: GitHub Actions startet Glimm damit unter Linux (Xvfb), bevor
// Windows und Mac gebaut werden. Schlägt etwas fehl, wird nichts ausgeliefert.
// Aufruf: GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/selbsttest.js electron . --no-sandbox
// Ende mit Code 0 = alles gut, 1 = Fehler (steht in den SELBSTTEST-Zeilen).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const schutz = require('../schutz.js');

module.exports = function selbsttest(g) {
  const warte = (ms) => new Promise((r) => setTimeout(r, ms));
  const fehler = [];
  const berichte = [];
  const log = (...a) => console.log('SELBSTTEST', ...a);
  const pruefe = (name, ok, extra) => {
    log(ok ? 'ok  ' : 'FEHLER', name, extra !== undefined ? JSON.stringify(extra) : '');
    if (!ok) fehler.push(name);
  };
  // Bis etwas stimmt, höchstens ms warten
  const bis = async (fn, ms) => {
    const ende = Date.now() + (ms || 8000);
    while (Date.now() < ende) {
      try { if (await fn()) return true; } catch (e) { /* weiter warten */ }
      await warte(150);
    }
    return false;
  };
  const ui = (code) => g.fenster().webContents.executeJavaScript(code);
  const aktTab = () => { const z = g.zustand(); return z.tabs.find((t) => t.id === z.aktiv); };

  // Alles mitschreiben, was im Fehlerbericht landet: das sind echte Fehler
  const echt = schutz.bericht;
  schutz.bericht = (art, text) => { berichte.push(art + ': ' + String(text && text.stack || text).split('\n')[0]); echt(art, text); };

  // Kleiner Webserver für eine echte Seite
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<title>Selbsttest</title><body><h1>Hallo Glimm</h1><a href="/zwei">weiter</a></body>');
  });

  const ablauf = async () => {
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const adresse = 'http://127.0.0.1:' + server.address().port + '/';

    pruefe('Fenster da', await bis(() => g.fenster() && g.fenster().isVisible(), 15000));
    pruefe('Oberfläche geladen', await bis(async () => (await ui("!!document.querySelector('.adr input')")) === true, 15000));
    g.befehl('eingerichtet');
    await warte(1500);

    // Jede Glimm-Seite einmal öffnen und schauen, ob die Oberfläche etwas zeichnet
    for (const seite of ['start', 'einstellungen', 'verlauf', 'downloads', 'lesezeichen', 'anpassen', 'erweiterungen']) {
      g.befehl('seite', { name: seite });
      const ok = await bis(() => aktTab() && aktTab().intern === seite, 4000);
      await warte(400);
      const text = await ui('document.body.innerText.length');
      pruefe('Seite ' + seite, ok && text > 50, { zeichen: text });
    }

    // Glimm-Konto: Einstellungen › Sync zeigt das Formular, Verschlüsselung klappt hin und zurück (ohne Netz)
    g.befehl('seite', { name: 'einstellungen' });
    await warte(500);
    await ui("einstellungenZeigen('sync'); 1");
    await warte(400);
    pruefe('Konto-Formular', await ui("!!document.querySelector('#karte-konto .kform')"));
    const ki = g.konto._intern;
    const schl = require('crypto').randomBytes(32);
    pruefe('Konto-Verschlüsselung', ki.entschluesseln(schl, ki.verschluesseln(schl, Buffer.from('glimm'), 'x'), 'x').toString() === 'glimm');

    // Echte Webseite laden
    g.befehl('gehe', { text: adresse });
    pruefe('Webseite lädt', await bis(() => aktTab() && aktTab().titel === 'Selbsttest', 10000), aktTab() && aktTab().titel);

    // Tab-Absturz: Fehlerseite statt weißer Fläche, „Neu anzünden“ holt die Seite zurück
    g.tabWc().forcefullyCrashRenderer();
    pruefe('Absturz erkannt', await bis(() => aktTab().fehler && aktTab().fehler.code === 'absturz', 5000), aktTab().fehler);
    pruefe('Fehlerseite sichtbar', await bis(async () => (await ui("!document.getElementById('fehler').hidden && document.getElementById('fehler').innerText")) || false, 3000));
    g.befehl('neuLaden');
    pruefe('Tab neu angezündet', await bis(() => !aktTab().fehler && aktTab().titel === 'Selbsttest' && !g.tabWc().isCrashed(), 10000));
    const anzahlTabAbsturz = berichte.filter((b) => b.startsWith('Tab abgestürzt')).length;
    pruefe('Tab-Absturz im Fehlerbericht', anzahlTabAbsturz === 1, anzahlTabAbsturz);

    // Absturz der Oberfläche: lädt sich selbst neu und zeigt wieder Tabs
    g.fenster().webContents.forcefullyCrashRenderer();
    await warte(800);
    pruefe('Oberfläche wieder da', await bis(async () => (await ui("document.querySelectorAll('.adr input').length")) === 1 && !g.fenster().webContents.isCrashed(), 10000));
    await warte(800);
    pruefe('Tabs nach Oberflächen-Absturz gezeichnet', (await ui('document.body.innerText')).includes('Selbsttest'));

    // Fehler im Hauptprozess: kein Fehlerfenster, Glimm läuft weiter
    setTimeout(() => { throw new Error('Absichtlicher Testfehler'); }, 0);
    await warte(300);
    pruefe('Hauptprozess-Fehler abgefangen', berichte.some((b) => b.includes('Absichtlicher Testfehler')));

    // Schlafende Tabs: Hintergrund-Tab schläft ohne Absturz-Meldung und wacht beim Anklicken auf
    const schlaeferId = aktTab().id;
    g.befehl('neuerTab', {});
    await warte(600);
    g.schlafTakt(24 * 60 * 60000);
    const schlaefer = () => g.zustand().tabs.find((t) => t.id === schlaeferId);
    pruefe('Tab schläft', await bis(() => schlaefer() && schlaefer().schlafend, 4000));
    await warte(800);
    pruefe('Schlafen ist kein Absturz', !schlaefer().fehler, schlaefer().fehler);
    g.befehl('waehle', { id: schlaeferId });
    pruefe('Tab wacht auf', await bis(() => !schlaefer().schlafend && aktTab().titel === 'Selbsttest', 10000), aktTab() && aktTab().titel);

    // Leseansicht und Tipps laufen ohne Fehler
    g.befehl('lesen', {});
    await warte(800);
    g.tippTakt(60 * 60000);
    await warte(800);

    // Mehrere Fenster, privates Fenster, Tabs auf und zu
    g.befehl('neuerTab', {});
    g.befehl('neuerTab', {});
    await warte(500);
    const vorher = g.zustand().tabs.length;
    g.befehl('schliesse', { id: g.zustand().aktiv });
    await warte(500);
    pruefe('Tab schließen', g.zustand().tabs.length === vorher - 1, [vorher, g.zustand().tabs.length]);
    g.befehl('privatesFenster');
    pruefe('Privates Fenster', await bis(() => g.fensterListe().some((f) => f.privat && f.win.isVisible()), 6000));
    const pf = g.fensterListe().find((f) => f.privat);
    if (pf) { pf.win.close(); await warte(800); }
    pruefe('Privates Fenster zu', !g.fensterListe().some((f) => f.privat));

    // Sitzung wird gespeichert und ist lesbar
    await warte(1500);
    const sitzung = schutz.liesJson(path.join(app.getPath('userData'), 'sitzung.json'));
    pruefe('Sitzung gespeichert', !!(sitzung && Array.isArray(sitzung.fenster) && sitzung.fenster.length), sitzung && sitzung.fenster && sitzung.fenster.length);

    // Kaputte Datei: Sicherung wird genommen
    const probe = path.join(app.getPath('userData'), 'selbsttest-probe.json');
    schutz.schreibe(probe, JSON.stringify({ gut: 1 }));
    schutz.sichere(probe);
    fs.writeFileSync(probe, '{"gut": 2, kaputt');
    const gelesen = schutz.liesJson(probe);
    pruefe('Sicherung bei kaputter Datei', gelesen && gelesen.gut === 1, gelesen);
    try { fs.unlinkSync(probe); fs.unlinkSync(probe + '.sicherung'); } catch (e) { /* egal */ }

    // Unerwartete Einträge im Fehlerbericht (Fehler in der Oberfläche usw.)?
    const erwartet = /^(Tab abgestürzt|Oberfläche abgestürzt|Fehler: Error: Absichtlicher Testfehler|Datei kaputt: selbsttest-probe|Hilfsprozess|Start)/;
    const unerwartet = berichte.filter((b) => !erwartet.test(b));
    pruefe('Keine unerwarteten Fehler', unerwartet.length === 0, unerwartet);
  };

  ablauf()
    .catch((e) => pruefe('Testablauf', false, String(e && e.stack || e)))
    .then(async () => {
      server.close();
      log(fehler.length ? 'ERGEBNIS: ' + fehler.length + ' Fehler (' + fehler.join(', ') + ')' : 'ERGEBNIS: alles gut');
      await warte(300);
      app.exit(fehler.length ? 1 : 0);
    });
};
