// Glimm – Sync zwischen deinen PCs über einen Ordner, den OneDrive, Dropbox & Co. abgleichen.
//
// Jeder PC schreibt nur seine eigene Datei (geraet-<id>.json) und liest die der anderen.
// Dadurch gibt es im Cloud-Ordner nie zwei PCs, die dieselbe Datei schreiben (keine
// Konfliktkopien). Zusammengeführt wird Stück für Stück:
//   - Blöcke (Aussehen, Startseite, Einstellungen): der zuletzt geänderte gewinnt.
//   - Lesezeichen (je Adresse) und Ordner (je ID): der zuletzt geänderte Eintrag gewinnt,
//     Gelöschtes hinterlässt einen Grabstein mit Zeit, damit es nicht wieder auftaucht.
// Wann sich lokal etwas geändert hat, merkt der Sync selbst: er vergleicht bei jedem
// Abgleich einen Fingerabdruck jedes Teils mit dem letzten Stand (sync.json in userData).
// Passwörter und Verlauf werden nie abgeglichen.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const UNTERORDNER = 'Glimm Sync';
const GRABSTEIN_TAGE = 180;
const MAX_DATEI = 5 * 1024 * 1024;

function fingerabdruck(w) {
  return crypto.createHash('sha1').update(JSON.stringify(w === undefined ? null : w)).digest('hex').slice(0, 16);
}

// lies():      { bloecke: { name: wert }, lesezeichen: [{ url, name, ordner, zeit }], ordner: [{ id, name }] }
// uebernimm(): bekommt { bloecke: { name: wert }, lesezeichen?: [...], ordner?: [...] } mit dem, was andere PCs geändert haben
// gemeldet():  Stand hat sich geändert (Oberfläche neu zeichnen)
module.exports = function erstelleSync(o) {
  let meta = leer();
  let timer = null;
  let schleife = null;
  let laeuft = false;
  let nochmal = false;
  let fehler = '';
  let andere = [];        // [{ name, zeit }] zuletzt gesehene andere PCs
  let zuletzt = 0;
  let geschrieben = '';   // Fingerabdruck der zuletzt geschriebenen eigenen Datei
  const jetzt = o.jetzt || Date.now;

  function metaDatei() { return typeof o.datei === 'function' ? o.datei() : o.datei; }

  function leer() {
    return { an: false, pfad: '', id: '', bloecke: {}, lz: {}, lzWeg: {}, ord: {}, ordWeg: {} };
  }

  function ladeMeta() {
    try {
      const d = JSON.parse(fs.readFileSync(metaDatei(), 'utf8'));
      if (d && typeof d === 'object') {
        meta = Object.assign(leer(), d);
        ['bloecke', 'lz', 'lzWeg', 'ord', 'ordWeg'].forEach((k) => { if (!meta[k] || typeof meta[k] !== 'object') meta[k] = {}; });
      }
    } catch (e) { meta = leer(); }
  }
  function speichereMeta() {
    try { fs.writeFileSync(metaDatei(), JSON.stringify(meta)); } catch (e) { /* nächstes Mal */ }
  }

  function ordnerPfad() { return path.join(meta.pfad, UNTERORDNER); }
  function eigeneDatei() { return path.join(ordnerPfad(), 'geraet-' + meta.id + '.json'); }
  function geraetName() { return String(o.name || os.hostname() || 'PC').slice(0, 60); }

  // Dateien der anderen PCs lesen
  function liesAndere() {
    let namen = [];
    try { namen = fs.readdirSync(ordnerPfad()); } catch (e) { return []; }
    const docs = [];
    // iCloud Drive (Mac) lagert selten benutzte Dateien aus: dann liegt nur „.geraet-….json.icloud“ da.
    // Glimm bittet macOS, sie zurückzuholen; beim nächsten Abgleich sind sie dann da.
    if (process.platform === 'darwin') {
      namen.filter((n) => /^\.geraet-[a-z0-9-]{6,64}\.json\.icloud$/i.test(n)).slice(0, 20).forEach((n) => {
        try { require('child_process').execFile('/usr/bin/brctl', ['download', path.join(ordnerPfad(), n.slice(1, -7))], () => {}); } catch (e) { /* egal */ }
      });
    }
    namen.filter((n) => /^geraet-[a-z0-9-]{6,64}\.json$/i.test(n) && n !== 'geraet-' + meta.id + '.json').slice(0, 20).forEach((n) => {
      try {
        const p = path.join(ordnerPfad(), n);
        if (fs.statSync(p).size > MAX_DATEI) return;
        const d = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (d && typeof d === 'object' && d.version === 1) docs.push(d);
      } catch (e) { /* halb synchronisierte Datei: beim nächsten Mal */ }
    });
    return docs;
  }

  // Lokale Änderungen erkennen: neuer Fingerabdruck = neue Zeit
  function erfasse(lokal, startZeit) {
    const t = jetzt();
    const neu = (alt, w) => {
      const h = fingerabdruck(w);
      if (!alt) return { h: h, t: startZeit === undefined ? t : startZeit, w: w };
      if (alt.h !== h) return { h: h, t: Math.max(t, alt.t + 1), w: w };
      alt.w = w;
      return alt;
    };
    Object.keys(lokal.bloecke).forEach((k) => { meta.bloecke[k] = neu(meta.bloecke[k], lokal.bloecke[k]); });

    const liste = (eintraege, schluessel, wert, sammlung, weg) => {
      const da = new Set();
      eintraege.forEach((e, i) => {
        const k = e[schluessel];
        if (!k || da.has(k)) return;
        da.add(k);
        const e2 = neu(sammlung[k], wert(e, i));
        sammlung[k] = e2;
        // wieder angelegt, nachdem es gelöscht war
        if (weg[k] && e2.t <= weg[k]) e2.t = weg[k] + 1;
        delete weg[k];
      });
      Object.keys(sammlung).forEach((k) => {
        if (da.has(k)) return;
        weg[k] = Math.max(t, sammlung[k].t + 1);
        delete sammlung[k];
      });
    };
    liste(lokal.lesezeichen, 'url', (l, i) => ({ name: l.name, ordner: l.ordner || '', zeit: l.zeit || 0, pos: i }), meta.lz, meta.lzWeg);
    liste(lokal.ordner, 'id', (x, i) => ({ name: x.name, pos: i }), meta.ord, meta.ordWeg);
  }

  // Stand der anderen PCs einarbeiten. Gibt zurück, was lokal übernommen werden muss.
  function fuehreZusammen(docs) {
    const raus = { bloecke: {} };
    docs.forEach((d) => {
      if (d.bloecke && typeof d.bloecke === 'object') {
        Object.keys(meta.bloecke).forEach((k) => {
          const r = d.bloecke[k];
          if (!r || typeof r.t !== 'number' || !('w' in r)) return;
          if (r.t > meta.bloecke[k].t) {
            meta.bloecke[k] = { h: fingerabdruck(r.w), t: r.t, w: r.w };
            raus.bloecke[k] = r.w;
          }
        });
      }
    });

    const sammle = (feld, wegFeld, sammlung, weg) => {
      let geaendert = false;
      docs.forEach((d) => {
        const rw = d[wegFeld] && typeof d[wegFeld] === 'object' ? d[wegFeld] : {};
        Object.keys(rw).forEach((k) => { if (typeof rw[k] === 'number' && rw[k] > (weg[k] || 0)) weg[k] = rw[k]; });
      });
      docs.forEach((d) => {
        const re = d[feld] && typeof d[feld] === 'object' ? d[feld] : {};
        Object.keys(re).forEach((k) => {
          const r = re[k];
          if (!r || typeof r.t !== 'number' || !r.w || typeof r.w !== 'object') return;
          if (weg[k] && weg[k] >= r.t) return;
          const lokal = sammlung[k];
          if (!lokal || r.t > lokal.t) {
            sammlung[k] = { h: fingerabdruck(r.w), t: r.t, w: r.w };
            geaendert = true;
          }
        });
      });
      // Grabsteine, die neuer sind als der Eintrag, löschen ihn
      Object.keys(sammlung).forEach((k) => {
        if (weg[k] && weg[k] >= sammlung[k].t) { delete sammlung[k]; geaendert = true; } else delete weg[k];
      });
      return geaendert;
    };
    const sortiert = (sammlung, fn) => Object.keys(sammlung)
      .sort((a, b) => (sammlung[a].w.pos - sammlung[b].w.pos) || (a < b ? -1 : a > b ? 1 : 0))
      .map((k) => fn(k, sammlung[k].w));
    if (sammle('ord', 'ordWeg', meta.ord, meta.ordWeg)) raus.ordner = sortiert(meta.ord, (k, w) => ({ id: k, name: w.name }));
    if (sammle('lz', 'lzWeg', meta.lz, meta.lzWeg)) raus.lesezeichen = sortiert(meta.lz, (k, w) => ({ url: k, name: w.name, ordner: w.ordner || '', zeit: w.zeit || 0 }));
    return raus;
  }

  function aufraeumen() {
    const grenze = jetzt() - GRABSTEIN_TAGE * 86400000;
    [meta.lzWeg, meta.ordWeg].forEach((weg) => Object.keys(weg).forEach((k) => { if (weg[k] < grenze) delete weg[k]; }));
  }

  function eigenesDokument() {
    const nurWT = (s) => { const r = {}; Object.keys(s).forEach((k) => { r[k] = { t: s[k].t, w: s[k].w }; }); return r; };
    return { version: 1, geraet: { id: meta.id, name: geraetName() }, bloecke: nurWT(meta.bloecke), lz: nurWT(meta.lz), lzWeg: meta.lzWeg, ord: nurWT(meta.ord), ordWeg: meta.ordWeg };
  }

  function schreibeEigene() {
    const doc = eigenesDokument();
    const fp = fingerabdruck(doc);
    if (fp === geschrieben && fs.existsSync(eigeneDatei())) return;
    doc.zeit = jetzt();
    fs.mkdirSync(ordnerPfad(), { recursive: true });
    const tmp = path.join(ordnerPfad(), '.geraet-' + meta.id + '.tmp');
    fs.writeFileSync(tmp, JSON.stringify(doc));
    fs.renameSync(tmp, eigeneDatei());
    geschrieben = fp;
  }

  // Ein kompletter Durchgang: lokal erfassen, andere lesen, zusammenführen, eigene Datei schreiben
  function abgleich() {
    if (!meta.an) return;
    if (laeuft) { nochmal = true; return; }
    laeuft = true;
    try {
      if (!fs.existsSync(meta.pfad)) throw new Error('Sync-Ordner nicht gefunden: ' + meta.pfad);
      erfasse(o.lies());
      const docs = liesAndere();
      const raus = fuehreZusammen(docs);
      if (Object.keys(raus.bloecke).length || raus.lesezeichen || raus.ordner) {
        o.uebernimm(raus);
        // Was lokal angekommen ist, gleich wieder erfassen (Positionen, aufgeräumte Werte)
        erfasse(o.lies());
      }
      aufraeumen();
      schreibeEigene();
      andere = docs.map((d) => ({ name: String((d.geraet && d.geraet.name) || 'PC').slice(0, 60), zeit: Number(d.zeit) || 0 }));
      zuletzt = jetzt();
      fehler = '';
      speichereMeta();
    } catch (e) {
      fehler = String(e && e.message ? e.message : e).slice(0, 200);
    }
    laeuft = false;
    o.gemeldet();
    if (nochmal) { nochmal = false; anstossen(); }
  }

  function anstossen() {
    if (!meta.an) return;
    clearTimeout(timer);
    timer = setTimeout(abgleich, o.verzoegerung === undefined ? 3000 : o.verzoegerung);
  }

  function starteSchleife() {
    clearInterval(schleife);
    schleife = meta.an ? setInterval(abgleich, o.takt || 30000) : null;
    if (schleife && schleife.unref) schleife.unref();
  }

  // Einschalten mit einem Ordner. Gibt es dort schon andere PCs, gewinnt deren Stand bei
  // Aussehen und Einstellungen; Lesezeichen werden zusammengelegt.
  function einschalten(pfad) {
    const p = String(pfad || '');
    if (!p || !fs.existsSync(p) || !fs.statSync(p).isDirectory()) { fehler = 'Ordner nicht gefunden.'; o.gemeldet(); return false; }
    const id = meta.id || crypto.randomBytes(8).toString('hex');
    meta = leer();
    meta.id = id;
    meta.pfad = p;
    meta.an = true;
    geschrieben = '';
    const schonDa = liesAndere().length > 0;
    erfasse(o.lies(), schonDa ? 0 : 1);
    speichereMeta();
    starteSchleife();
    abgleich();
    return true;
  }

  function ausschalten() {
    meta.an = false;
    clearTimeout(timer);
    starteSchleife();
    speichereMeta();
    fehler = '';
    andere = [];
    o.gemeldet();
  }

  // Vorschlag: Windows → OneDrive (Windows setzt die Umgebungsvariable),
  // Mac → OneDrive (wie auf den Windows-PCs), sonst Dropbox/Google Drive, sonst iCloud Drive
  function vorschlaege() {
    const liste = [];
    if (process.platform === 'darwin') {
      const home = os.homedir();
      let wolken = [];
      try { wolken = fs.readdirSync(path.join(home, 'Library', 'CloudStorage')); } catch (e) { /* keiner */ }
      wolken.forEach((n) => {
        const name = /^OneDrive/i.test(n) ? 'OneDrive' : /^Dropbox/i.test(n) ? 'Dropbox' : /^GoogleDrive/i.test(n) ? 'Google Drive' : '';
        if (name) liste.push({ pfad: path.join(home, 'Library', 'CloudStorage', n), name: name });
      });
      // OneDrive zuerst: dann treffen sich Mac und Windows-PCs im selben Ordner
      liste.sort((x, y) => (y.name === 'OneDrive') - (x.name === 'OneDrive'));
      liste.push({ pfad: path.join(home, 'Library', 'Mobile Documents', 'com~apple~CloudDocs'), name: 'iCloud Drive' });
    } else {
      [process.env.OneDrive, process.env.OneDriveConsumer, process.env.OneDriveCommercial].filter(Boolean).forEach((k) => liste.push({ pfad: k, name: 'OneDrive' }));
    }
    return liste;
  }
  function vorschlag() {
    for (const k of vorschlaege()) { try { if (fs.statSync(k.pfad).isDirectory()) return k; } catch (e) { /* weiter */ } }
    return null;
  }

  function stand() {
    const v = vorschlag();
    return { an: !!meta.an, pfad: meta.an ? ordnerPfad() : '', geraet: geraetName(), andere: andere, zuletzt: zuletzt, fehler: fehler, vorschlag: v ? v.pfad : '', vorschlagName: v ? v.name : '' };
  }

  function starte() {
    ladeMeta();
    starteSchleife();
    if (meta.an) setTimeout(abgleich, o.startVerzoegerung === undefined ? 2500 : o.startVerzoegerung);
  }

  function stoppe() { clearTimeout(timer); clearInterval(schleife); }

  return { starte, stoppe, einschalten, ausschalten, abgleich, anstossen, stand };
};
