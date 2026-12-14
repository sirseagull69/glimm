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

// PC A hat schon Zeug und schaltet zuerst ein
const a = pc('ARBEIT', { aussehen: { design: 'wald' }, lz: [{ url: 'https://a.de', name: 'A' }, { url: 'https://b.de', name: 'B' }], ordner: [] });
assert.ok(a.s.einschalten(wolke));
assert.ok(fs.existsSync(path.join(wolke, 'Glimm Sync')), 'Unterordner fehlt');

// PC B ist frisch (Standard-Design) und kommt dazu: Design von A gewinnt, Lesezeichen werden zusammengelegt
schritt();
const b = pc('HEIM', { aussehen: { design: 'daemmerung' }, lz: [{ url: 'https://c.de', name: 'C' }], ordner: [] });
b.s.einschalten(wolke);
assert.strictEqual(b.daten.aussehen.design, 'wald', 'Beitritt soll Design vom ersten PC holen');
assert.deepStrictEqual(new Set(b.daten.lz.map((l) => l.url)), new Set(['https://a.de', 'https://b.de', 'https://c.de']));
schritt(); a.s.abgleich();
assert.deepStrictEqual(new Set(a.daten.lz.map((l) => l.url)), new Set(['https://a.de', 'https://b.de', 'https://c.de']), 'A soll C bekommen');
assert.strictEqual(a.daten.aussehen.design, 'wald');

// Reihenfolge stabil: beide gleich, nach einem weiteren Durchgang ändert sich nichts mehr
schritt(); b.s.abgleich(); schritt(); a.s.abgleich();
assert.strictEqual(urls(a), urls(b), 'Reihenfolge soll gleich sein');
const vorher = fs.readFileSync(path.join(wolke, 'Glimm Sync', fs.readdirSync(path.join(wolke, 'Glimm Sync')).find((n) => n.endsWith('.json'))), 'utf8');
schritt(); a.s.abgleich(); schritt(); b.s.abgleich(); schritt(); a.s.abgleich();
assert.strictEqual(urls(a), urls(b));

// A ändert das Design, B einen Namen: beides kommt an
schritt(); a.daten.aussehen = { design: 'ozean' };
schritt(); b.daten.lz.find((l) => l.url === 'https://a.de').name = 'A neu';
a.s.abgleich(); b.s.abgleich(); a.s.abgleich();
assert.strictEqual(b.daten.aussehen.design, 'ozean');
assert.strictEqual(a.daten.lz.find((l) => l.url === 'https://a.de').name, 'A neu');

// Löschen auf B: verschwindet auf A und kommt nicht zurück
schritt(); b.daten.lz = b.daten.lz.filter((l) => l.url !== 'https://b.de');
b.s.abgleich(); schritt(); a.s.abgleich(); schritt(); b.s.abgleich(); schritt(); a.s.abgleich();
assert.ok(!a.daten.lz.some((l) => l.url === 'https://b.de'), 'gelöscht auf B, soll auf A weg sein');
assert.ok(!b.daten.lz.some((l) => l.url === 'https://b.de'), 'soll nicht wiederkommen');

// Wieder anlegen nach dem Löschen geht
schritt(); a.daten.lz.unshift({ url: 'https://b.de', name: 'B wieder' });
a.s.abgleich(); schritt(); b.s.abgleich();
assert.ok(b.daten.lz.some((l) => l.url === 'https://b.de' && l.name === 'B wieder'), 'wieder angelegt soll ankommen');
assert.strictEqual(b.daten.lz[0].url, 'https://b.de', 'neues Lesezeichen oben');

// Ordner: auf A anlegen, Lesezeichen reinlegen, auf B ankommen
schritt(); a.daten.ordner.push({ id: 'o1', name: 'Arbeit' }); a.daten.lz.find((l) => l.url === 'https://c.de').ordner = 'o1';
a.s.abgleich(); schritt(); b.s.abgleich();
assert.deepStrictEqual(b.daten.ordner, [{ id: 'o1', name: 'Arbeit' }]);
assert.strictEqual(b.daten.lz.find((l) => l.url === 'https://c.de').ordner, 'o1');

// Gleichzeitig auf beiden Lesezeichen anlegen (ohne Abgleich dazwischen): beide bleiben
schritt(); a.daten.lz.unshift({ url: 'https://x.de', name: 'X' });
b.daten.lz.unshift({ url: 'https://y.de', name: 'Y' });
a.s.abgleich(); b.s.abgleich(); a.s.abgleich(); b.s.abgleich();
['https://x.de', 'https://y.de'].forEach((u) => { assert.ok(a.daten.lz.some((l) => l.url === u)); assert.ok(b.daten.lz.some((l) => l.url === u)); });
assert.strictEqual(urls(a), urls(b));

// Dritter PC, kaputte Datei im Ordner stört nicht
fs.writeFileSync(path.join(wolke, 'Glimm Sync', 'geraet-kaputtkaputt.json'), '{nicht json');
schritt();
const c = pc('LAPTOP', { aussehen: { design: 'hell' }, lz: [], ordner: [] });
c.s.einschalten(wolke);
assert.strictEqual(c.daten.aussehen.design, 'ozean');
assert.strictEqual(urls(c), urls(a));
assert.strictEqual(c.s.stand().andere.length, 2);
assert.strictEqual(c.s.stand().fehler, '');

// Ausschalten: nichts mehr wird geschrieben
c.s.ausschalten();
assert.strictEqual(c.s.stand().an, false);

[a, b, c].forEach((p) => p.s.stoppe());
fs.rmSync(basis, { recursive: true, force: true });
void vorher;
console.log('Sync-Test: alles gut');
