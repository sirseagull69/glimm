// Auto-Update für Glimm.
//
// Glimm wird installiert (Glimm-Setup.exe, ohne Adminrechte nach
// %LOCALAPPDATA%\Programs\Glimm). Dadurch liegt die exe immer am selben Ort und
// lässt sich an die Taskleiste heften.
//
// Ablauf: Beim Start und alle zwei Stunden fragt Glimm version.json aus dem
// GitHub-Release "aktuell" ab. Ist dort eine neuere Version, lädt Glimm die
// Glimm-Setup.exe still in den Temp-Ordner und prüft ihre SHA-256-Prüfsumme. Erst
// dann erscheint oben "Neu starten". Beim Klick startet das Setup unsichtbar
// (/S), installiert über die alte Version und startet Glimm danach selbst neu.
// Die alte portable Glimm.exe zieht auf demselben Weg in die Installation um.
//
// Mac: version.json nennt je Prozessor (arm64 = Apple Silicon, x64 = Intel) eine Zip-Datei
// mit Prüfsumme. Glimm lädt sie, prüft sie und packt sie mit ditto aus. Bei „Neu starten“
// wartet ein kleines Shell-Skript, bis Glimm zu ist, tauscht Glimm.app aus und öffnet es neu.
// Geht nur, wenn Glimm.app in einem beschreibbaren Ordner liegt (normal: /Applications).

const { app, net } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const MAC = process.platform === 'darwin';

// Nur für den Update-Probelauf (test/mac-update.js) lässt sich die Quelle umbiegen
const TEST = !!process.env.GLIMM_TEST;
const QUELLE = (TEST && process.env.GLIMM_UPDATE_QUELLE) || 'https://github.com/sirseagull69/glimm/releases/download/aktuell/';
const ALLE_ZWEI_STUNDEN = 2 * 60 * 60 * 1000;

let melde = () => {};
let timer = null;
let laeuft = false;
const stand = { zustand: 'ruhe', neu: '', prozent: 0, fehler: '', geprueft: 0, portabel: !!process.env.PORTABLE_EXECUTABLE_FILE };
// zustand: ruhe | suche | aktuell | laedt | bereit | fehler | aus (nur bei Entwicklung)
let setupDatei = '';
let neueApp = '';   // Mac: ausgepackte neue Glimm.app

function aktiv() { return (app.isPackaged || (TEST && !!process.env.GLIMM_UPDATE_QUELLE)) && (process.platform === 'win32' || MAC); }

// Mac: Ort von Glimm.app (…/Glimm.app/Contents/MacOS/Glimm → …/Glimm.app)
function appOrdner() { return (TEST && process.env.GLIMM_TEST_APP) || path.resolve(process.execPath, '..', '..', '..'); }
// Warum ein Mac-Update hier nicht geht ('' = geht)
function macHindernis() {
  const ort = appOrdner();
  if (!/\.app$/i.test(ort)) return 'Glimm.app nicht gefunden.';
  if (/\/AppTranslocation\//.test(ort)) return 'Zieh Glimm in den Ordner „Programme“ und starte es von dort, dann klappen Updates.';
  try { fs.accessSync(path.dirname(ort), fs.constants.W_OK); fs.accessSync(ort, fs.constants.W_OK); } catch (e) { return 'Glimm darf seinen Ordner nicht ändern. Lade die neue Version von GitHub und ersetze Glimm von Hand.'; }
  return '';
}
function macTeil(info) {
  const teil = info && info.mac && info.mac[process.arch];
  return teil && typeof teil.datei === 'string' && /^[\w.-]+\.zip$/.test(teil.datei) && /^[0-9a-f]{64}$/i.test(String(teil.sha256)) ? teil : null;
}
function ordner() { return path.join(app.getPath('temp'), 'glimm-update'); }

function istNeuer(a, b) {
  const x = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const y = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

function setze(teil) { Object.assign(stand, teil); melde(); }

// Alte Update-Reste wegräumen (Setup-Dateien, Zwischenstände der portablen Version)
function raeumeAuf() {
  if (stand.zustand === 'laedt' || stand.zustand === 'bereit') return;
  try { fs.rmSync(ordner(), { recursive: true, force: true }); } catch (e) { /* egal */ }
  const exe = process.env.PORTABLE_EXECUTABLE_FILE;
  if (!exe) return;
  const dir = path.dirname(exe);
  const ich = path.basename(exe).toLowerCase();
  try {
    fs.readdirSync(dir)
      .filter((n) => /^glimm-(update-[0-9.]+|neu)\.exe$/i.test(n) && n.toLowerCase() !== ich)
      .forEach((n) => { try { fs.unlinkSync(path.join(dir, n)); } catch (e) { /* läuft noch */ } });
  } catch (e) { /* egal */ }
}

async function holeInfo() {
  const antwort = await net.fetch(QUELLE + 'version.json?t=' + Date.now(), { cache: 'no-store' });
  if (!antwort.ok) throw new Error('Keine Versionsinfo (' + antwort.status + ')');
  const info = await antwort.json();
  if (!info || typeof info.version !== 'string') throw new Error('Versionsinfo unvollständig');
  if (MAC ? !macTeil(info) : !/^[0-9a-f]{64}$/i.test(String(info.setup_sha256))) throw new Error('Versionsinfo unvollständig');
  return info;
}

async function lade(info) {
  fs.mkdirSync(ordner(), { recursive: true });
  const ver = String(info.version).replace(/[^0-9.]/g, '');
  const teil = MAC ? macTeil(info) : null;
  const ziel = path.join(ordner(), MAC ? 'Glimm-' + ver + '.zip' : 'Glimm-Setup-' + ver + '.exe');
  const soll = MAC ? teil.sha256 : info.setup_sha256;
  const antwort = await net.fetch(QUELLE + (MAC ? teil.datei : 'Glimm-Setup.exe') + '?t=' + Date.now(), { cache: 'no-store' });
  if (!antwort.ok || !antwort.body) throw new Error('Download fehlgeschlagen (' + antwort.status + ')');
  const gesamt = Number(antwort.headers.get('content-length')) || 0;
  const hash = crypto.createHash('sha256');
  const datei = fs.createWriteStream(ziel);
  const leser = antwort.body.getReader();
  let geladen = 0;
  let zuletzt = 0;
  try {
    for (;;) {
      const { done, value } = await leser.read();
      if (done) break;
      const stueck = Buffer.from(value);
      hash.update(stueck);
      if (!datei.write(stueck)) await new Promise((r) => datei.once('drain', r));
      geladen += stueck.length;
      const p = gesamt ? Math.floor((geladen / gesamt) * 100) : 0;
      if (p !== zuletzt) { zuletzt = p; setze({ prozent: p }); }
    }
  } finally {
    await new Promise((r) => datei.end(r));
  }
  if (hash.digest('hex').toLowerCase() !== soll.toLowerCase()) {
    try { fs.unlinkSync(ziel); } catch (e) { /* egal */ }
    throw new Error('Prüfsumme stimmt nicht, Update verworfen');
  }
  if (!MAC) { setupDatei = ziel; return; }
  // Mac: auspacken (ditto behält Rechte, Symlinks und Signatur der App)
  const aus = path.join(ordner(), 'neu-' + ver);
  fs.rmSync(aus, { recursive: true, force: true });
  await new Promise((ok, nein) => execFile('/usr/bin/ditto', ['-x', '-k', ziel, aus], (f) => (f ? nein(new Error('Update ließ sich nicht auspacken')) : ok())));
  try { fs.unlinkSync(ziel); } catch (e) { /* egal */ }
  const neu = path.join(aus, 'Glimm.app');
  if (!fs.existsSync(path.join(neu, 'Contents', 'MacOS', 'Glimm'))) throw new Error('Update ist unvollständig');
  neueApp = neu;
}

async function pruefe(vonHand) {
  if (!aktiv()) { setze({ zustand: 'aus' }); return; }
  if (laeuft || stand.zustand === 'bereit') return;
  if (MAC && macHindernis()) { setze({ zustand: vonHand ? 'fehler' : 'ruhe', fehler: macHindernis() }); return; }
  laeuft = true;
  try {
    setze({ zustand: 'suche', fehler: '' });
    const info = await holeInfo();
    stand.geprueft = Date.now();
    // Die portable Version zieht immer in die Installation um, auch ohne neue Version
    if (!stand.portabel && !istNeuer(info.version, app.getVersion())) { setze({ zustand: 'aktuell' }); return; }
    setze({ zustand: 'laedt', neu: info.version, prozent: 0 });
    await lade(info);
    setze({ zustand: 'bereit' });
  } catch (e) {
    // Ein stiller Fehler beim automatischen Prüfen soll nicht nerven
    setze({ zustand: vonHand ? 'fehler' : 'ruhe', fehler: String(e.message || e) });
  } finally {
    laeuft = false;
  }
}

// Mac: Skript wartet, bis Glimm beendet ist, tauscht die App aus und startet sie neu.
// Klappt der Tausch nicht, kommt die alte App zurück.
function macNeuStarten(vorher) {
  if (!neueApp || !fs.existsSync(neueApp)) return false;
  const ort = appOrdner();
  const skript = path.join(ordner(), 'tausch.sh');
  const q = (t) => "'" + String(t).replace(/'/g, "'\\''") + "'";
  fs.writeFileSync(skript, [
    '#!/bin/sh',
    'while kill -0 ' + process.pid + ' 2>/dev/null; do sleep 0.2; done',
    'ALT=' + q(ort), 'NEU=' + q(neueApp),
    'rm -rf "$ALT.alt"',
    'if mv "$ALT" "$ALT.alt" && mv "$NEU" "$ALT"; then rm -rf "$ALT.alt"; else [ -d "$ALT" ] || mv "$ALT.alt" "$ALT"; fi',
    'xattr -dr com.apple.quarantine "$ALT" 2>/dev/null',
    'open "$ALT"',
    ''
  ].join('\n'), { mode: 0o755 });
  if (vorher) vorher();
  try {
    spawn('/bin/sh', [skript], { detached: true, stdio: 'ignore' }).unref();
  } catch (e) {
    setze({ zustand: 'fehler', fehler: 'Konnte das Update nicht starten: ' + e.message });
    return false;
  }
  app.exit(0);
  return true;
}

function neuStarten(vorher) {
  if (MAC) return stand.zustand === 'bereit' && macNeuStarten(vorher);
  if (stand.zustand !== 'bereit' || !setupDatei || !fs.existsSync(setupDatei)) return false;
  if (vorher) vorher();
  try {
    // /S = unsichtbar, --updated = Update statt Neuinstallation, --force-run = danach Glimm starten
    spawn(setupDatei, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore', cwd: ordner() }).unref();
  } catch (e) {
    setze({ zustand: 'fehler', fehler: 'Konnte das Update nicht starten: ' + e.message });
    return false;
  }
  app.exit(0);
  return true;
}

function starte(aufMelden, an) {
  melde = aufMelden;
  setTimeout(raeumeAuf, 20000);
  stelle(an);
}

function stelle(an) {
  clearTimeout(timer);
  clearInterval(timer);
  if (!aktiv()) { stand.zustand = 'aus'; return; }
  if (!an && !stand.portabel) return;
  timer = setTimeout(() => {
    pruefe(false);
    timer = setInterval(() => pruefe(false), ALLE_ZWEI_STUNDEN);
  }, 8000);
}

module.exports = { starte, stelle, pruefe, neuStarten, stand: () => ({ ...stand }) };
