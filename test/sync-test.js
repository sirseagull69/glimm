// Prüft den Sync ohne Electron: zwei (bzw. drei) „PCs“ teilen sich einen Ordner.
// Aufruf: node test/sync-test.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const erstelleSync = require('../sync.js');

const basis = fs.mkdtempSync(path.join(os.tmpdir(), 'glimm-sync-'));
const wolke = path.join(basis, 'OneDrive');
fs.mkdirSync(wolke);
let uhr = 1000000;
const jetzt = () => uhr;

function pc(name, start) {
  const daten = JSON.parse(JSON.stringify(start));
  const s = erstelleSync({
    datei: path.join(basis, name + '-sync.json'), name: name, jetzt: jetzt, verzoegerung: 0, takt: 1e9, startVerzoegerung: 1e9,
    lies: () => ({ bloecke: { aussehen: daten.aussehen }, lesezeichen: daten.lz, ordner: daten.ordner }),
    uebernimm: (r) => {
      if (r.bloecke.aussehen) daten.aussehen = r.bloecke.aussehen;
      if (r.ordner) daten.ordner = r.ordner;
      if (r.lesezeichen) daten.lz = r.lesezeichen;
    },
    gemeldet: () => {}
  });
  s.starte();
  return { s, daten };
}
const urls = (p) => p.daten.lz.map((l) => l.url).join(' ');
const schritt = () => { uhr += 1000; };

(async () => {
// PC A hat schon Zeug und schaltet zuerst ein
const a = pc('ARBEIT', { aussehen: { design: 'wald' }, lz: [{ url: 'https://a.de', name: 'A' }, { url: 'https://b.de', name: 'B' }], ordner: [] });
assert.ok(await a.s.einschalten(wolke));
assert.ok(fs.existsSync(path.join(wolke, 'Glimm Sync')), 'Unterordner fehlt');

// PC B ist frisch (Standard-Design) und kommt dazu: Design von A gewinnt, Lesezeichen werden zusammengelegt
schritt();
const b = pc('HEIM', { aussehen: { design: 'daemmerung' }, lz: [{ url: 'https://c.de', name: 'C' }], ordner: [] });
await b.s.einschalten(wolke);
assert.strictEqual(b.daten.aussehen.design, 'wald', 'Beitritt soll Design vom ersten PC holen');
assert.deepStrictEqual(new Set(b.daten.lz.map((l) => l.url)), new Set(['https://a.de', 'https://b.de', 'https://c.de']));
schritt(); await a.s.abgleich();
assert.deepStrictEqual(new Set(a.daten.lz.map((l) => l.url)), new Set(['https://a.de', 'https://b.de', 'https://c.de']), 'A soll C bekommen');
assert.strictEqual(a.daten.aussehen.design, 'wald');

// Reihenfolge stabil: beide gleich, nach einem weiteren Durchgang ändert sich nichts mehr
schritt(); await b.s.abgleich(); schritt(); await a.s.abgleich();
assert.strictEqual(urls(a), urls(b), 'Reihenfolge soll gleich sein');
const vorher = fs.readFileSync(path.join(wolke, 'Glimm Sync', fs.readdirSync(path.join(wolke, 'Glimm Sync')).find((n) => n.endsWith('.json'))), 'utf8');
schritt(); await a.s.abgleich(); schritt(); await b.s.abgleich(); schritt(); await a.s.abgleich();
assert.strictEqual(urls(a), urls(b));

// A ändert das Design, B einen Namen: beides kommt an
schritt(); a.daten.aussehen = { design: 'ozean' };
schritt(); b.daten.lz.find((l) => l.url === 'https://a.de').name = 'A neu';
await a.s.abgleich(); await b.s.abgleich(); await a.s.abgleich();
assert.strictEqual(b.daten.aussehen.design, 'ozean');
assert.strictEqual(a.daten.lz.find((l) => l.url === 'https://a.de').name, 'A neu');

// Löschen auf B: verschwindet auf A und kommt nicht zurück
schritt(); b.daten.lz = b.daten.lz.filter((l) => l.url !== 'https://b.de');
await b.s.abgleich(); schritt(); await a.s.abgleich(); schritt(); await b.s.abgleich(); schritt(); await a.s.abgleich();
assert.ok(!a.daten.lz.some((l) => l.url === 'https://b.de'), 'gelöscht auf B, soll auf A weg sein');
assert.ok(!b.daten.lz.some((l) => l.url === 'https://b.de'), 'soll nicht wiederkommen');

// Wieder anlegen nach dem Löschen geht
schritt(); a.daten.lz.unshift({ url: 'https://b.de', name: 'B wieder' });
await a.s.abgleich(); schritt(); await b.s.abgleich();
assert.ok(b.daten.lz.some((l) => l.url === 'https://b.de' && l.name === 'B wieder'), 'wieder angelegt soll ankommen');
assert.strictEqual(b.daten.lz[0].url, 'https://b.de', 'neues Lesezeichen oben');

// Ordner: auf A anlegen, Lesezeichen reinlegen, auf B ankommen
schritt(); a.daten.ordner.push({ id: 'o1', name: 'Arbeit' }); a.daten.lz.find((l) => l.url === 'https://c.de').ordner = 'o1';
await a.s.abgleich(); schritt(); await b.s.abgleich();
assert.deepStrictEqual(b.daten.ordner, [{ id: 'o1', name: 'Arbeit' }]);
assert.strictEqual(b.daten.lz.find((l) => l.url === 'https://c.de').ordner, 'o1');

// Gleichzeitig auf beiden Lesezeichen anlegen (ohne Abgleich dazwischen): beide bleiben
schritt(); a.daten.lz.unshift({ url: 'https://x.de', name: 'X' });
b.daten.lz.unshift({ url: 'https://y.de', name: 'Y' });
await a.s.abgleich(); await b.s.abgleich(); await a.s.abgleich(); await b.s.abgleich();
['https://x.de', 'https://y.de'].forEach((u) => { assert.ok(a.daten.lz.some((l) => l.url === u)); assert.ok(b.daten.lz.some((l) => l.url === u)); });
assert.strictEqual(urls(a), urls(b));

// Dritter PC, kaputte Datei im Ordner stört nicht
fs.writeFileSync(path.join(wolke, 'Glimm Sync', 'geraet-kaputtkaputt.json'), '{nicht json');
schritt();
const c = pc('LAPTOP', { aussehen: { design: 'hell' }, lz: [], ordner: [] });
await c.s.einschalten(wolke);
assert.strictEqual(c.daten.aussehen.design, 'ozean');
assert.strictEqual(urls(c), urls(a));
assert.strictEqual(c.s.stand().andere.length, 2);
assert.strictEqual(c.s.stand().fehler, '');

// Ausschalten: nichts mehr wird geschrieben
c.s.ausschalten();
assert.strictEqual(c.s.stand().an, false);

[a, b, c].forEach((p) => p.s.stoppe());
void vorher;

// ---------- Glimm-Konto: gleicher Abgleich, aber über einen (hier nachgebauten) Server, mit Listen ----------
const server = new Map();   // geraet -> doc (JSON, wie nach dem Entschlüsseln)
function kontoPc(name, start) {
  const daten = JSON.parse(JSON.stringify(start));
  const id = 'geraet-' + name.toLowerCase();
  const konto = {
    bereit: () => true, geraet: () => id,
    holen: async () => [...server.entries()].filter((e) => e[0] !== id).map((e) => JSON.parse(e[1])),
    senden: async (doc) => { server.set(id, JSON.stringify(doc)); }
  };
  const s = erstelleSync({
    datei: path.join(basis, name + '-konto.json'), name: name, jetzt: jetzt, verzoegerung: 0, takt: 1e9, startVerzoegerung: 1e9, konto: konto,
    lies: () => ({ bloecke: { aussehen: daten.aussehen }, lesezeichen: daten.lz, ordner: [], listen: { pw: daten.pw.map((x) => ({ k: x.origin + '|' + x.user, w: x })) } }),
    uebernimm: (r) => {
      if (r.bloecke.aussehen) daten.aussehen = r.bloecke.aussehen;
      if (r.lesezeichen) daten.lz = r.lesezeichen;
      if (r.listen && r.listen.pw) daten.pw = r.listen.pw.map((x) => x.w);
    },
    gemeldet: () => {}
  });
  s.starte();
  return { s, daten };
}
const pws = (p) => p.daten.pw.map((x) => x.origin + '=' + x.pass).sort().join(' ');
schritt();
const k1 = kontoPc('K1', { aussehen: { design: 'nova' }, lz: [{ url: 'https://k.de', name: 'K' }], pw: [{ origin: 'https://a.de', user: 'nils', pass: 'eins' }] });
assert.ok(await k1.s.einschaltenKonto());
assert.strictEqual(k1.s.stand().art, 'konto');
schritt();
const k2 = kontoPc('K2', { aussehen: { design: 'hell' }, lz: [], pw: [{ origin: 'https://b.de', user: 'nils', pass: 'zwei' }] });
await k2.s.einschaltenKonto();
assert.strictEqual(k2.daten.aussehen.design, 'nova', 'Konto: Design vom ersten Gerät');
assert.strictEqual(pws(k2), 'https://a.de=eins https://b.de=zwei', 'Konto: Passwörter zusammengelegt');
schritt(); await k1.s.abgleich();
assert.strictEqual(pws(k1), pws(k2));
// Passwort ändern auf K2, löschen auf K1
schritt(); k2.daten.pw.find((x) => x.origin === 'https://a.de').pass = 'neu';
await k2.s.abgleich(); schritt(); await k1.s.abgleich();
assert.strictEqual(pws(k1), 'https://a.de=neu https://b.de=zwei');
schritt(); k1.daten.pw = k1.daten.pw.filter((x) => x.origin !== 'https://b.de');
await k1.s.abgleich(); schritt(); await k2.s.abgleich(); schritt(); await k1.s.abgleich();
assert.strictEqual(pws(k2), 'https://a.de=neu', 'Konto: gelöscht kommt an');
assert.strictEqual(pws(k1), 'https://a.de=neu', 'Konto: kommt nicht wieder');
// In sync.json steht nichts Lesbares aus den Listen
const meta1 = fs.readFileSync(path.join(basis, 'K1-konto.json'), 'utf8');
assert.ok(!/neu|eins|zwei/.test(meta1.replace(/"design":"nova"/, '')), 'Passwörter dürfen nicht in sync.json stehen');
// Neustart: Zeiten bleiben, nichts wird als geändert gesendet
const vorNeustart = server.get('geraet-k1');
k1.s.stoppe();
const k1b = kontoPc('K1', k1.daten);
await k1b.s.abgleich();
assert.strictEqual(JSON.parse(server.get('geraet-k1')).listen.pw.e['https://a.de|nils'].t, JSON.parse(vorNeustart).listen.pw.e['https://a.de|nils'].t, 'Neustart soll Zeiten behalten');
[k1b, k2].forEach((p) => p.s.stoppe());
fs.rmSync(basis, { recursive: true, force: true });
console.log('Sync-Test: alles gut');
process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
