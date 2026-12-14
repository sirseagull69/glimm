// Auto-Update für die portable Glimm.exe.
//
// Ablauf: Glimm fragt beim Start und danach alle zwei Stunden die Datei version.json
// aus dem GitHub-Release "aktuell" ab. Ist dort eine neuere Version, lädt Glimm die
// neue exe still neben die alte (Glimm-update-<version>.exe) und prüft ihre SHA-256-
// Prüfsumme. Erst wenn alles stimmt, erscheint oben "Neu starten". Beim Klick startet
// direkt die neue exe und die alte beendet sich. Die neue kopiert sich dann selbst über
// die alte Glimm.exe, sobald Windows die Datei freigibt. Kein Skript, keine Konsole.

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
const stand = { zustand: 'ruhe', neu: '', prozent: 0, fehler: '', geprueft: 0 };
// zustand: ruhe | suche | aktuell | laedt | bereit | fehler | aus (nur bei Entwicklung)

function exePfad() {
  // Nur gesetzt, wenn Glimm als portable exe läuft (nicht beim Entwickeln mit npm start)
  return process.env.PORTABLE_EXECUTABLE_FILE || '';
}
const ARG = '--glimm-ersetze=';
// Läuft gerade eine frisch geladene Update-exe, steht hier, welche Glimm.exe sie ersetzen soll
function ersetzeZiel() { const a = process.argv.find((x) => String(x).startsWith(ARG)); return a ? a.slice(ARG.length) : ''; }
function hauptPfad() { return ersetzeZiel() || exePfad(); }
function neuPfad(version) { return path.join(path.dirname(exePfad()), 'Glimm-update-' + String(version).replace(/[^0-9.]/g, '') + '.exe'); }
function altPfad() { return exePfad() + '.alt'; }

function istNeuer(a, b) {
  const x = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const y = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

function setze(teil) { Object.assign(stand, teil); melde(); }

function raeumeAuf() {
  if (!exePfad()) return;
  const ordner = path.dirname(exePfad());
  const ich = path.basename(exePfad()).toLowerCase();
  const weg = () => {
    try { fs.unlinkSync(altPfad()); } catch (e) { /* nicht da */ }
    let namen = [];
    try { namen = fs.readdirSync(ordner); } catch (e) { return; }
    namen.filter((n) => /^glimm-(update-[0-9.]+|neu)\.exe$/i.test(n) && n.toLowerCase() !== ich)
      .forEach((n) => { try { fs.unlinkSync(path.join(ordner, n)); } catch (e) { /* läuft noch */ } });
  };
  weg();
  setTimeout(weg, 20000);
}

// Als Update gestartet: sich selbst über die alte Glimm.exe kopieren, sobald sie frei ist
function ersetzeAlte() {
  const ziel = ersetzeZiel();
  if (!ziel || !exePfad() || path.resolve(ziel) === path.resolve(exePfad())) return;
  let versuche = 0;
  const versuch = () => {
    try {
      fs.copyFileSync(exePfad(), ziel);
    } catch (e) {
      if (++versuche < 90) setTimeout(versuch, 1000);
      return;
    }
  };
  setTimeout(versuch, 1500);
}

async function holeInfo() {
  const antwort = await net.fetch(QUELLE + 'version.json?t=' + Date.now(), { cache: 'no-store' });
  if (!antwort.ok) throw new Error('Keine Versionsinfo (' + antwort.status + ')');
  const info = await antwort.json();
  if (!info || typeof info.version !== 'string' || !/^[0-9a-f]{64}$/i.test(String(info.sha256))) throw new Error('Versionsinfo unvollständig');
  return info;
}

async function lade(info) {
  const ziel = neuPfad(info.version);
  stand.datei = ziel;
  const antwort = await net.fetch(QUELLE + 'Glimm.exe?t=' + Date.now(), { cache: 'no-store' });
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
  if (hash.digest('hex').toLowerCase() !== info.sha256.toLowerCase()) {
    try { fs.unlinkSync(ziel); } catch (e) { /* egal */ }
    throw new Error('Prüfsumme stimmt nicht, Update verworfen');
  }
}

async function pruefe(vonHand) {
  if (!exePfad()) { setze({ zustand: 'aus' }); return; }
  if (laeuft || stand.zustand === 'bereit') return;
  laeuft = true;
  try {
    setze({ zustand: 'suche', fehler: '' });
    const info = await holeInfo();
    stand.geprueft = Date.now();
    if (!istNeuer(info.version, app.getVersion())) { setze({ zustand: 'aktuell' }); return; }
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
  if (stand.zustand !== 'bereit' || !stand.datei || !fs.existsSync(stand.datei)) return false;
  if (vorher) vorher();
  try {
    app.releaseSingleInstanceLock();
    spawn(stand.datei, [ARG + hauptPfad()], { detached: true, stdio: 'ignore', cwd: path.dirname(stand.datei) }).unref();
  } catch (e) {
    app.requestSingleInstanceLock();
    setze({ zustand: 'fehler', fehler: 'Konnte die neue Version nicht starten: ' + e.message });
    return false;
  }
  app.exit(0);
  return true;
}

function starte(aufMelden, an) {
  melde = aufMelden;
  ersetzeAlte();
  raeumeAuf();
  stelle(an);
}

function stelle(an) {
  clearTimeout(timer);
  clearInterval(timer);
  if (!exePfad()) { stand.zustand = 'aus'; return; }
  if (!an) return;
  timer = setTimeout(() => {
    pruefe(false);
    timer = setInterval(() => pruefe(false), ALLE_ZWEI_STUNDEN);
  }, 8000);
}

module.exports = { starte, stelle, pruefe, neuStarten, stand: () => ({ ...stand }) };
