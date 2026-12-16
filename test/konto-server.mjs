// Kern des Glimm-Konto-Servers ohne Netz testen (mit und ohne E-Mail-Codes).
// Aufruf: node test/konto-server.mjs
import assert from 'node:assert';
import { erstelleKonto } from '../bruecke/supabase/functions/glimm-konto/kern.mjs';
import { speicherImRAM } from './konto-ram.mjs';

const h = (c) => c.repeat(64);
const sch = 'A'.repeat(60);
const neu = { email: 'Nils@X.de', login: h('a'), notfall: h('b'), schluessel: sch, notfall_schluessel: sch, geraet: 'geraet1' };

async function lauf(mitMail) {
  const sp = speicherImRAM({ mitMail });
  const a = erstelleKonto(sp);
  const r = async (m, p, b, t) => {
    const res = await a(new Request('http://x/functions/v1/glimm-konto' + p, { method: m, body: b ? JSON.stringify(b) : undefined, headers: t ? { authorization: 'Bearer ' + t } : {} }));
    return [res.status, await res.json()];
  };
  const code = () => /\b(\d{6})\b/.exec(sp._.post[sp._.post.length - 1].text)[1];

  let [s, d] = await r('POST', '/registrieren', neu);
  let token;
  if (mitMail) {
    assert.strictEqual(s, 403); assert.ok(d.code_noetig, 'Anlegen braucht Code');
    assert.strictEqual(sp._.post.length, 1); assert.match(sp._.post[0].betreff, /Glimm-Code/);
    [s, d] = await r('POST', '/anmelden', { email: 'nils@x.de', login: h('a'), geraet: 'geraet1', code: '000000' });
    assert.strictEqual(s, 401, 'falscher Code');
    [s, d] = await r('POST', '/anmelden', { email: 'nils@x.de', login: h('a'), geraet: 'geraet1', code: code() });
    assert.strictEqual(s, 200, 'richtiger Code'); token = d.token;
    // Nochmal anlegen geht nicht mehr (bestätigt)
    assert.strictEqual((await r('POST', '/registrieren', neu))[0], 409);
    // Gleiches Gerät: kein Code mehr
    assert.strictEqual((await r('POST', '/anmelden', { email: 'nils@x.de', login: h('a'), geraet: 'geraet1' }))[0], 200);
    // Neues Gerät: Code
    [s, d] = await r('POST', '/anmelden', { email: 'nils@x.de', login: h('a'), geraet: 'geraet2' });
    assert.strictEqual(s, 403); assert.match(sp._.post[sp._.post.length - 1].text, /neuen Gerät/);
    // Falsches Passwort verschickt keinen Code
    const vorher = sp._.post.length;
    assert.strictEqual((await r('POST', '/anmelden', { email: 'nils@x.de', login: h('c'), geraet: 'geraet3' }))[0], 401);
    assert.strictEqual(sp._.post.length, vorher);
    [s, d] = await r('POST', '/anmelden', { email: 'nils@x.de', login: h('a'), geraet: 'geraet2', code: code() });
    assert.strictEqual(s, 200);
  } else {
    assert.strictEqual(s, 200); token = d.token;
    assert.strictEqual((await r('POST', '/registrieren', neu))[0], 409);
  }
  [s, d] = await r('POST', '/anmelden', { email: 'nils@x.de', login: h('a'), geraet: 'geraet1' });
  assert.strictEqual(s, 200); token = d.token;
  assert.strictEqual((await r('PUT', '/ablage', { daten: 'QUJD' }, token))[0], 200);
  [s, d] = await r('GET', '/ablage?seit=0', null, token);
  assert.strictEqual(d.geraete[0].daten, 'QUJD');
  [s, d] = await r('POST', '/notfall/holen', { email: 'nils@x.de', notfall: h('b') });
  assert.strictEqual(d.notfall_schluessel, sch);
  [s, d] = await r('POST', '/notfall/setzen', { email: 'nils@x.de', notfall: h('b'), login: h('d'), schluessel: sch, geraet: 'geraet1' });
  assert.strictEqual(s, 200);
  if (mitMail) {
    assert.match(sp._.post[sp._.post.length - 1].betreff, /zurückgesetzt/);
    // Nach dem Zurücksetzen braucht geraet2 wieder einen Code
    assert.strictEqual((await r('POST', '/anmelden', { email: 'nils@x.de', login: h('d'), geraet: 'geraet2' }))[0], 403);
  }
  assert.strictEqual((await r('POST', '/absturz', { installation: 'inst123', version: '0.2.1', berichte: [{ art: 'x', text: 'y' }] }))[0], 200);
  assert.strictEqual((await r('POST', '/loeschen', { login: h('d') }, d.token))[0], 200);
  assert.strictEqual(sp._.konten.size, 0);
  console.log('Konto-Server ' + (mitMail ? 'mit' : 'ohne') + ' E-Mail: alles gut');
}
await lauf(false);
await lauf(true);
