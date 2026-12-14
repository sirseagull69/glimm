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

const { app, net } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');

const QUELLE = 'https://github.com/sirseagull69/glimm/releases/download/aktuell/';
const ALLE_ZWEI_STUNDEN = 2 * 60 * 60 * 1000;

let melde = () => {};
let timer = null;
let laeuft = false;
const stand = { zustand: 'ruhe', neu: '', prozent: 0, fehler: '', geprueft: 0, portabel: !!process.env.PORTABLE_EXECUTABLE_FILE };
// zustand: ruhe | suche | aktuell | laedt | bereit | fehler | aus (nur bei Entwicklung)
let setupDatei = '';

function aktiv() { return app.isPackaged && process.platform === 'win32'; }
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
  if (!info || typeof info.version !== 'string' || !/^[0-9a-f]{64}$/i.test(String(info.setup_sha256))) throw new Error('Versionsinfo unvollständig');
  return info;
}

async function lade(info) {
  fs.mkdirSync(ordner(), { recursive: true });
  const ziel = path.join(ordner(), 'Glimm-Setup-' + String(info.version).replace(/[^0-9.]/g, '') + '.exe');
  const antwort = await net.fetch(QUELLE + 'Glimm-Setup.exe?t=' + Date.now(), { cache: 'no-store' });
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
  if (hash.digest('hex').toLowerCase() !== info.setup_sha256.toLowerCase()) {
    try { fs.unlinkSync(ziel); } catch (e) { /* egal */ }
    throw new Error('Prüfsumme stimmt nicht, Update verworfen');
  }
  setupDatei = ziel;
}

async function pruefe(vonHand) {
  if (!aktiv()) { setze({ zustand: 'aus' }); return; }
  if (laeuft || stand.zustand === 'bereit') return;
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

function neuStarten(vorher) {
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
