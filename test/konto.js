// Glimm-Konto: Einrichtungsschritt, Konto anlegen, zweites Gerät gleicht Passwörter/Lesezeichen ab,
// Einstellungen, Leistenknopf, Absturzberichte. Läuft gegen den lokalen Test-Server (test/konto-lokal.mjs).
// Aufruf: GLIMM_KONTO=http://127.0.0.1:8798 GLIMM_TEST=1 GLIMM_TEST_DATEI=./test/konto.js GLIMM_TEST_ZIEL=/tmp/kfotos electron . --password-store=basic
module.exports = function (g) {
  const fs = require('fs');
  const path = require('path');
  const { spawn } = require('child_process');
  const { app } = require('electron');
  const { safeStorage } = require('electron');
  if (process.platform === 'linux' && safeStorage.setUsePlainTextEncryption) safeStorage.setUsePlainTextEncryption(true);
  const ziel = process.env.GLIMM_TEST_ZIEL || '/tmp/kfotos';
  fs.mkdirSync(ziel, { recursive: true });
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (c) => g.fenster().webContents.executeJavaScript(c);
  let fehler = 0;
  const pruefe = (name, ok) => { console.log((ok ? 'OK   ' : 'FEHL ') + name); if (!ok) fehler++; };
  const foto = async (n) => { const b = await g.fenster().webContents.capturePage(); fs.writeFileSync(path.join(ziel, n + '.jpg'), b.toJPEG(88)); };
  const warteBis = async (fn, ms) => { const ende = Date.now() + (ms || 15000); while (Date.now() < ende) { if (await fn()) return true; await w(200); } return false; };
  // Mails des Test-Servers (mit Codes) landen in dieser Datei
  const postDatei = path.join(require('os').tmpdir(), 'glimm-konto-post.json');
  try { fs.unlinkSync(postDatei); } catch (e) { /* neu */ }
  process.env.GLIMM_KONTO_POST = postDatei;
  const letzterCode = () => { const p = JSON.parse(fs.readFileSync(postDatei, 'utf8')); return /\b(\d{6})\b/.exec(p[p.length - 1].text)[1]; };
  const server = process.env.GLIMM_KONTO_START === '0' ? null : spawn(process.execPath.includes('electron') ? 'node' : process.execPath, [path.join(__dirname, 'konto-lokal.mjs'), '8798'], { stdio: 'inherit' });
  (async () => {
    try {
      await w(2500);
      g.fenster().webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('KONSOLE', e.message); });
      g.fenster().setSize(1440, 900); await w(600);
      g.pwTest('https://github.com', 'nils', 'erstes-passwort');

      // Einrichtung, Schritt „Konto“
      await ui('wSchritt = 6; teile.wSig = ""; zeichneWillkommen(); 1'); await w(900);
      pruefe('Einrichtung zeigt Konto-Formular', await ui("!!document.querySelector('#willkommen .kform')"));
      await foto('1-einrichtung-konto');
      await ui("kontoEingabe.email = 'nils@beispiel.de'; kontoEingabe.passwort = 'mein-langes-passwort'; teile.wSig = ''; zeichneWillkommen(); document.querySelector('#willkommen .kform').requestSubmit(); 1");
      await w(300);
      await foto('2-einrichtung-legt-an');
      pruefe('Code-Schritt erscheint', await warteBis(() => ui('!!(z.konto && z.konto.code)')));
      await w(600);
      await foto('2b-einrichtung-code');
      pruefe('Mail mit Code verschickt', /^\d{6}$/.test(letzterCode()));
      // Erst falsch, dann richtig eintippen (sechs Ziffern schicken von selbst ab)
      const tippe = (c) => ui("(() => { const f = document.querySelector('.kcode'); f.value = '" + c + "'; f.dispatchEvent(new Event('input')); return 1; })()");
      await tippe('123456');
      pruefe('Falscher Code wird abgelehnt', await warteBis(() => ui("!!z.konto.fehler && !!z.konto.code")));
      await w(400);
      await foto('2c-falscher-code');
      await tippe(letzterCode());
      pruefe('Konto angelegt', await warteBis(() => ui('!!(z.konto && z.konto.angemeldet && z.konto.notfall)')));
      await w(800);
      await foto('3-einrichtung-schluessel');
      const notfall = await ui('z.konto.notfall');
      pruefe('Wiederherstellungsschlüssel 5×5', /^[A-Z0-9]{5}(-[A-Z0-9]{5}){4}$/.test(notfall));
      await ui("[...document.querySelectorAll('#willkommen .knopf')].find((b) => b.textContent.includes('aufgeschrieben')).click(); 1"); await w(800);
      await ui("[...document.querySelectorAll('#willkommen .fch')].find((b) => b.textContent === 'Ja, schicken').click(); 1"); await w(700);
      await foto('4-einrichtung-drin');
      pruefe('Sync läuft übers Konto', await warteBis(() => ui("z.sync && z.sync.art === 'konto' && z.sync.zuletzt > 0")));

      // Zweites Gerät (konto.js direkt, wie ein zweites Glimm)
      const erstelleKonto = require('../konto.js');
      try { fs.unlinkSync(path.join(app.getPath('temp'), 'glimm-konto-zwei.json')); } catch (e) { /* neu */ }
      const zwei = erstelleKonto({ datei: () => path.join(app.getPath('temp'), 'glimm-konto-zwei.json'), fetch: (u, o) => fetch(u, o), schuetze: (t) => t, oeffne: (t) => t, gemeldet: () => {} });
      const ra = await zwei.anmelden('nils@beispiel.de', 'mein-langes-passwort');
      pruefe('Neues Gerät braucht Code', !!(ra && ra.code) && !zwei.bereit());
      await zwei.codeEingeben(letzterCode());
      pruefe('Zweites Gerät angemeldet', zwei.bereit());
      const docs = await zwei.holen();
      const doc = docs[0] || {};
      pruefe('Zweites Gerät sieht Passwort von Glimm', !!(doc.listen && doc.listen.pw && doc.listen.pw.e['https://github.com\nnils'] && doc.listen.pw.e['https://github.com\nnils'].w.pass === 'erstes-passwort'));
      const jetzt = Date.now();
      await zwei.senden({
        version: 1, geraet: { id: zwei.geraet(), name: 'Laptop' }, zeit: jetzt,
        bloecke: {}, lz: { 'https://glimm-sooty.vercel.app/': { t: jetzt, w: { name: 'Glimm-Webseite', ordner: '', zeit: jetzt, pos: 0 } } }, lzWeg: {}, ord: {}, ordWeg: {},
        listen: {
          pw: { e: { 'https://claude.ai\nnils': { t: jetzt, w: { origin: 'https://claude.ai', user: 'nils', pass: 'vom-laptop', zeit: jetzt } } }, weg: {} },
          vl: { e: { [jetzt + ' https://example.org/']: { t: jetzt, w: { url: 'https://example.org/', titel: 'Vom Laptop', zeit: jetzt } } }, weg: {} }
        }
      });
      await g.sync.abgleich();
      pruefe('Passwort vom Laptop angekommen', g.pwKlar().some((p) => p.origin === 'https://claude.ai' && p.pass === 'vom-laptop'));
      pruefe('Eigenes Passwort noch da', g.pwKlar().some((p) => p.origin === 'https://github.com' && p.pass === 'erstes-passwort'));
      pruefe('Lesezeichen vom Laptop angekommen', await warteBis(async () => (await ui('z.einst.lesezeichen.map((l) => l.url)')).includes('https://glimm-sooty.vercel.app/'), 4000));
      pruefe('Verlauf vom Laptop angekommen', g.verlaufListe().some((v) => v.url === 'https://example.org/'));
      pruefe('Laptop in der Geräteliste', await warteBis(async () => (await ui('z.sync.andere.map((a) => a.name)')).includes('Laptop'), 4000));
      const sj = fs.readFileSync(path.join(app.getPath('userData'), 'sync.json'), 'utf8');
      pruefe('Keine Passwörter in sync.json', !/vom-laptop|erstes-passwort/.test(sj));
      const kj = fs.readFileSync(path.join(app.getPath('userData'), 'konto.json'), 'utf8');
      pruefe('konto.json ohne Klartext-Sitzung', !JSON.parse(kj).token.match(/^[a-f0-9]{64}$/));

      // Fertig einrichten → Bau-Animation mit Kontoknopf
      g.fenster().setPosition(0, 0); await w(300);
      const film = process.env.GLIMM_FILM ? spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-framerate', '30', '-video_size', '1440x900', '-i', process.env.DISPLAY + '.0', '-t', '21', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', path.join(ziel, 'bau-mit-konto.mp4')]) : null;
      await ui('bauGewuenscht = true; 1');
      g.befehl('eingerichtet'); await w(21500);
      if (film) await new Promise((r) => { film.on('exit', r); setTimeout(r, 3000); });
      pruefe('Kontoknopf in der Leiste', await ui("!document.querySelector('.kontoknopf').hidden"));
      await foto('5-start-mit-konto');

      // Einstellungen › Sync
      g.befehl('seite', { name: 'einstellungen' }); await w(900);
      await ui("einstellungenZeigen('sync'); 1"); await w(900);
      await foto('6-einstellungen-sync');
      await ui("einstellungenZeigen('ueber'); 1"); await w(700);
      await ui("document.getElementById('einstellungen').scrollTop = 9999; 1"); await w(300);
      await foto('7-einstellungen-ueber');

      // Absturzbericht geht raus (ohne Pfad und Adresse)
      g.bericht('Test', new Error('Kaputt in ' + require('os').homedir() + '/x.js bei https://geheim.de/seite'));
      pruefe('Absturzbericht gesendet', await warteBis(() => ui('z.konto.absturz.gesendet > 0'), 5000));

      // Abmelden → Formular wieder da, Ordner-Sync-Karte wieder sichtbar
      await ui("einstellungenZeigen('sync'); 1");
      g.befehl('kontoAbmelden');
      pruefe('Abgemeldet', await warteBis(() => ui('!z.konto.angemeldet && z.sync.art === ""'), 5000));
      await ui("kontoEingabe.art = 'anmelden'; kontoEingabe.email = 'nils@beispiel.de'; neuZeichnen(); 1"); await w(500);
      await foto('8-einstellungen-anmelden');
      // Falsches Passwort
      g.befehl('kontoAnmelden', { email: 'nils@beispiel.de', passwort: 'falsch-falsch-falsch' });
      await warteBis(() => ui('!!z.konto.fehler'));
      await w(300);
      await foto('9-falsches-passwort');
      // Passwort vergessen
      g.befehl('kontoWiederherstellen', { email: 'nils@beispiel.de', notfall: notfall.toLowerCase(), passwort: 'neues-langes-passwort' });
      pruefe('Mit Wiederherstellungsschlüssel wieder drin', await warteBis(() => ui('z.konto.angemeldet && z.sync.art === "konto"')));
      pruefe('Passwörter danach noch da', g.pwKlar().some((p) => p.origin === 'https://claude.ai'));
      // Hell
      g.befehl('design', { wert: 'hell' }); await w(2500);
      g.befehl('seite', { name: 'einstellungen' }); await w(800);
      await ui("einstellungenZeigen('sync'); 1"); await w(900);
      await foto('10-hell-sync');
      console.log(fehler ? 'FEHLER ' + fehler : 'ALLES OK');
    } catch (e) { console.log('TESTFEHLER', e && e.stack || e); }
    console.log('FERTIG');
    if (server) server.kill();
    await w(300);
    app.exit(0);
  })();
};
