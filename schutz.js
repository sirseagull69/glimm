// Glimm – Absturz-Schutz
// Fehlerberichte (lokal; an den Glimm-Server nur, wenn „Absturzberichte senden“ an ist), sicheres Schreiben von Dateien und
// ein Merker, ob Glimm beim letzten Mal sauber beendet wurde.
//
// - bericht(art, text): eine Zeile in userData/fehlerberichte/glimm-fehler.log (rotiert bei 512 KB)
// - schreibe(datei, text): erst in eine Hilfsdatei, dann umbenennen. Stürzt Glimm mitten im
//   Schreiben ab, bleibt die alte Datei heil (früher konnte sitzung.json halb leer sein,
//   dann waren alle Einstellungen weg).
// - liesJson(datei): liest die Datei, bei Fehler die Sicherung (datei + '.sicherung')
// - sichere(datei): Kopie einer gut gelesenen Datei als Sicherung ablegen
// - starte(): fängt Fehler im Hauptprozess ab (statt Electrons hässlichem Fehlerfenster),
//   schreibt abgestürzte Hilfsprozesse (GPU, Netzwerk …) mit und merkt sich, ob der letzte Lauf abgestürzt ist.
const fs = require('fs');
const path = require('path');

const MAX_GROESSE = 512 * 1024;
let ordner = '';
let laufDatei = '';
let letzterAbsturz = false;
let zaehler = 0;          // Berichte in diesem Lauf
let letzte = [];          // die letzten Berichte für die Einstellungen
const zuletztGleich = new Map();  // gleiche Meldung nicht hundertmal schreiben
let hoerer = null;        // Absturzberichte an den Glimm-Server (nur eingeschaltet, main.js)

function jetzt() { return new Date().toISOString().replace('T', ' ').slice(0, 19); }

function bericht(art, text) {
  const t = String(text && text.stack ? text.stack : text || '').slice(0, 4000);
  const schluessel = art + '|' + t.slice(0, 200);
  const vorher = zuletztGleich.get(schluessel) || 0;
  if (Date.now() - vorher < 10000) return;
  zuletztGleich.set(schluessel, Date.now());
  if (zuletztGleich.size > 200) zuletztGleich.clear();
  zaehler += 1;
  letzte.unshift({ zeit: Date.now(), art: String(art), text: t.split('\n')[0].slice(0, 200) });
  letzte = letzte.slice(0, 5);
  try { console.error('[Glimm ' + art + ']', t); } catch (e) { /* Konsole weg */ }
  if (hoerer) { try { hoerer(String(art), t); } catch (e) { /* nie selbst abstürzen */ } }
  if (!ordner) return;
  try {
    fs.mkdirSync(ordner, { recursive: true });
    const datei = path.join(ordner, 'glimm-fehler.log');
    try {
      if (fs.statSync(datei).size > MAX_GROESSE) fs.renameSync(datei, path.join(ordner, 'glimm-fehler.alt.log'));
    } catch (e) { /* noch keine Datei */ }
    fs.appendFileSync(datei, '[' + jetzt() + '] ' + art + ': ' + t.replace(/\n/g, '\n    ') + '\n');
  } catch (e) { /* Schreiben klappt nicht, dann eben nur Konsole */ }
}

function schreibe(datei, text, optionen) {
  const tmp = datei + '.neu';
  try {
    fs.writeFileSync(tmp, text, optionen);
    fs.renameSync(tmp, datei);
  } catch (e) {
    // Windows: Umbenennen klappt nicht, wenn z. B. ein Virenscanner die Datei gerade festhält
    try { fs.writeFileSync(datei, text, optionen); } catch (e2) { bericht('Speichern', path.basename(datei) + ': ' + e2.message); throw e2; }
    try { fs.unlinkSync(tmp); } catch (e3) { /* egal */ }
  }
}

function liesJson(datei) {
  try { return JSON.parse(fs.readFileSync(datei, 'utf8')); } catch (e) {
    if (e.code === 'ENOENT') return null;
    bericht('Datei kaputt', path.basename(datei) + ': ' + e.message + ' – nehme Sicherung');
  }
  try { return JSON.parse(fs.readFileSync(datei + '.sicherung', 'utf8')); } catch (e) { return null; }
}

function sichere(datei) {
  try { fs.copyFileSync(datei, datei + '.sicherung'); } catch (e) { /* noch keine Datei */ }
}

function starte(app) {
  ordner = path.join(app.getPath('userData'), 'fehlerberichte');
  laufDatei = path.join(app.getPath('userData'), 'laeuft');
  // Liegt der Merker noch da, wurde Glimm beim letzten Mal nicht sauber beendet
  letzterAbsturz = fs.existsSync(laufDatei);
  if (letzterAbsturz) bericht('Start', 'Glimm wurde beim letzten Mal nicht sauber beendet');
  try { fs.writeFileSync(laufDatei, String(process.pid)); } catch (e) { /* egal */ }

  // Fehler im Hauptprozess: aufschreiben und weiterlaufen, statt ein Fehlerfenster zu zeigen
  process.on('uncaughtException', (e) => module.exports.bericht('Fehler', e));
  process.on('unhandledRejection', (e) => module.exports.bericht('Fehler (Promise)', e));

  // Abgestürzte Hilfsprozesse (GPU, Netzwerk, Hilfsdienste). Chromium startet sie selbst neu.
  app.on('child-process-gone', (_e, d) => {
    if (d && d.reason !== 'clean-exit') bericht('Hilfsprozess', (d.type || '?') + (d.name ? ' (' + d.name + ')' : '') + ': ' + d.reason + ' (Code ' + d.exitCode + ')');
  });

  // Absturzdateien von Chromium nur lokal behalten (für die Fehlersuche), nie hochladen
  try {
    const { crashReporter } = require('electron');
    app.setPath('crashDumps', path.join(ordner, 'dumps'));
    crashReporter.start({ uploadToServer: false });
  } catch (e) { /* ohne geht es auch */ }
}

// Beim sauberen Beenden den Merker wegnehmen
function sauberBeendet() {
  try { fs.unlinkSync(laufDatei); } catch (e) { /* schon weg */ }
}

module.exports = {
  starte,
  sauberBeendet,
  bericht,
  schreibe,
  liesJson,
  sichere,
  letzterLaufAbgestuerzt: () => letzterAbsturz,
  beiBericht: (fn) => { hoerer = fn; },
  ordner: () => ordner,
  stand: () => ({ anzahl: zaehler, letzte: letzte, ordner: ordner })
};
