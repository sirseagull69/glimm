// Glimm-Brücke zum Testen auf 127.0.0.1 (Kern aus bruecke/, Speicher im Arbeitsspeicher).
// Aufruf: node test/bruecke-lokal.mjs <port>
import http from 'node:http';
import { erstelleBruecke, speicherImRAM } from '../bruecke/supabase/functions/glimm-bruecke/kern.mjs';

const port = Number(process.argv[2] || 8799);
const bruecke = erstelleBruecke(speicherImRAM(), { wartenGlimm: 3000, wartenClaude: 30000, takt: 60 });
http.createServer(async (req, res) => {
  const teile = [];
  for await (const d of req) teile.push(d);
  const koerper = Buffer.concat(teile);
  const antwort = await bruecke(new Request('http://127.0.0.1:' + port + req.url, { method: req.method, headers: req.headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : koerper }));
  res.writeHead(antwort.status, Object.fromEntries(antwort.headers));
  res.end(Buffer.from(await antwort.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('BRUECKE bereit', port));
