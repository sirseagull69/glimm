// Glimm-Konto-Server zum Testen auf 127.0.0.1 (Kern aus bruecke/, Speicher im Arbeitsspeicher).
// Aufruf: node test/konto-lokal.mjs <port>
import http from 'node:http';
import { erstelleKonto } from '../bruecke/supabase/functions/glimm-konto/kern.mjs';
import { speicherImRAM } from './konto-ram.mjs';

const port = Number(process.argv[2] || 8798);
// GLIMM_KONTO_POST=<datei>: mit E-Mail-Codes, die Mails landen als JSON in der Datei
const konto = erstelleKonto(speicherImRAM({ mitMail: !!process.env.GLIMM_KONTO_POST, postDatei: process.env.GLIMM_KONTO_POST }));
http.createServer(async (req, res) => {
  const teile = [];
  for await (const d of req) teile.push(d);
  const antwort = await konto(new Request('http://127.0.0.1:' + port + '/glimm-konto' + req.url, { method: req.method, headers: req.headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(teile) }));
  res.writeHead(antwort.status, Object.fromEntries(antwort.headers));
  res.end(Buffer.from(await antwort.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('KONTO bereit', port));
