// Glimm-Konnektor: Brücke für Claude Desktop
// Claude Desktop startet lokale Konnektoren als Programm und spricht über stdin/stdout.
// Diese Brücke leitet jede Nachricht an den Konnektor im laufenden Glimm weiter
// (http://127.0.0.1:<port>/mcp). Glimm legt sie beim Einschalten in seinen Datenordner,
// zusammen mit konnektor.json (Port und Schlüssel). Gestartet wird sie von Glimm.exe
// selbst mit ELECTRON_RUN_AS_NODE=1, deshalb braucht es kein eigenes Node.js.
const fs = require('fs');
const path = require('path');
const http = require('http');
const readline = require('readline');

function einstellungen() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'konnektor.json'), 'utf8')); } catch (e) { return null; }
}

function schreibe(n) { process.stdout.write(JSON.stringify(n) + '\n'); }

function fehlerFuer(n, text) {
  if (!n || n.id === undefined || n.id === null) return;
  schreibe({ jsonrpc: '2.0', id: n.id, error: { code: -32000, message: text } });
}

function weiter(zeile) {
  let n = null;
  try { n = JSON.parse(zeile); } catch (e) { schreibe({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Kein gültiges JSON' } }); return; }
  const e = einstellungen();
  if (!e || !e.port || !e.schluessel) { fehlerFuer(n, 'Der Glimm-Konnektor ist ausgeschaltet. In Glimm unter Einstellungen › Claude einschalten.'); return; }
  const koerper = Buffer.from(zeile, 'utf8');
  const req = http.request({
    host: '127.0.0.1', port: e.port, path: '/mcp', method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Content-Length': koerper.length, Authorization: 'Bearer ' + e.schluessel }
  }, (res) => {
    const teile = [];
    res.on('data', (d) => teile.push(d));
    res.on('end', () => {
      const text = Buffer.concat(teile).toString('utf8');
      if (res.statusCode === 202 || !text) return;
      if (res.statusCode === 401) { fehlerFuer(n, 'Glimm hat den Schlüssel abgelehnt. In Glimm unter Einstellungen › Claude neu eintragen.'); return; }
      try {
        const a = JSON.parse(text);
        (Array.isArray(a) ? a : [a]).forEach(schreibe);
      } catch (err) { fehlerFuer(n, 'Unerwartete Antwort von Glimm.'); }
    });
  });
  req.on('error', () => fehlerFuer(n, 'Glimm läuft gerade nicht. Starte Glimm und versuch es nochmal.'));
  req.end(koerper);
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (zeile) => { if (zeile.trim()) weiter(zeile); });
rl.on('close', () => process.exit(0));
