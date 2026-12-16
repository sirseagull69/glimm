// Passkeys in Glimm: Glimm ist selbst der „Authenticator“, wie ein Passwortmanager.
// Hier nur die reine Technik (Schlüssel, CBOR, Antworten nach WebAuthn Level 3), ohne Electron.
// Den geheimen Schlüssel verschlüsselt main.js mit safeStorage, wie die Passwörter.
//
// Was eine Seite bekommt:
//  - beim Anlegen: clientDataJSON + attestationObject (Format „none“, keine Herstellerbescheinigung)
//  - beim Anmelden: clientDataJSON + authenticatorData + ECDSA-Signatur (ES256) + userHandle
// clientDataJSON baut immer Glimm mit der echten Adresse der Seite, nie die Seite selbst.
const crypto = require('crypto');

// AAGUID: Kennung „Glimm“ (zufällig gewählt, fest). Seiten zeigen damit evtl. „Glimm“ als Speicherort an.
const AAGUID = Buffer.from('6c1d3f9a2e4b4f0c9a7e5b8d2c1f4e3a', 'hex');
const ES256 = -7;

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const vonB64u = (s) => Buffer.from(String(s || ''), 'base64url');

/* ---------- CBOR (nur was WebAuthn braucht) ---------- */
function cborKopf(typ, n) {
  if (n < 24) return Buffer.from([(typ << 5) | n]);
  if (n < 0x100) return Buffer.from([(typ << 5) | 24, n]);
  if (n < 0x10000) { const b = Buffer.alloc(3); b[0] = (typ << 5) | 25; b.writeUInt16BE(n, 1); return b; }
  const b = Buffer.alloc(5); b[0] = (typ << 5) | 26; b.writeUInt32BE(n, 1); return b;
}
function cbor(wert) {
  if (Buffer.isBuffer(wert)) return Buffer.concat([cborKopf(2, wert.length), wert]);
  if (typeof wert === 'number') return wert >= 0 ? cborKopf(0, wert) : cborKopf(1, -1 - wert);
  if (typeof wert === 'string') { const b = Buffer.from(wert, 'utf8'); return Buffer.concat([cborKopf(3, b.length), b]); }
  if (wert instanceof Map) {
    const teile = [cborKopf(5, wert.size)];
    for (const [k, v] of wert) teile.push(cbor(k), cbor(v));
    return Buffer.concat(teile);
  }
  throw new Error('CBOR: Typ nicht unterstützt');
}

/* ---------- Prüfen, ob die Seite diese RP-ID benutzen darf ---------- */
// Ursprung muss https sein (oder http://localhost zum Entwickeln), die RP-ID gleich dem Host
// oder ein übergeordneter Name davon (login.example.com -> example.com), aber keine reine Endung.
function rpIdErlaubt(origin, rpId) {
  let u;
  try { u = new URL(origin); } catch (e) { return false; }
  const host = u.hostname.toLowerCase();
  const lokal = host === 'localhost' || host.endsWith('.localhost');
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && lokal)) return false;
  rpId = String(rpId || '').toLowerCase();
  if (!rpId) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) return host === rpId;
  if (host !== rpId && !host.endsWith('.' + rpId)) return false;
  if (rpId === 'localhost') return true;
  if (!rpId.includes('.')) return false;
  // grobe Sperre für zweiteilige Endungen wie co.uk, com.au (ohne ganze Public-Suffix-Liste)
  if (/^(co|com|net|org|gov|ac|edu)\.[a-z]{2}$/.test(rpId)) return false;
  return true;
}

function clientData(art, challenge, origin) {
  // Reihenfolge wie Chrome: type, challenge, origin, crossOrigin
  return Buffer.from(JSON.stringify({ type: art, challenge: b64u(vonB64u(challenge)), origin: origin, crossOrigin: false }), 'utf8');
}

// Flags: UP (Mensch war da) + UV (bestätigt im Glimm-Dialog) + BE (kann gesynct werden)
const FLAG_UP = 0x01, FLAG_UV = 0x04, FLAG_BE = 0x08, FLAG_BS = 0x10, FLAG_AT = 0x40;
function authData(rpId, flags, angehaengt) {
  const zaehler = Buffer.alloc(4);   // immer 0, wie bei synchronisierten Passkeys üblich
  return Buffer.concat([crypto.createHash('sha256').update(rpId).digest(), Buffer.from([flags]), zaehler, angehaengt || Buffer.alloc(0)]);
}

function coseVon(publicKey) {
  const jwk = publicKey.export({ format: 'jwk' });
  return cbor(new Map([[1, 2], [3, ES256], [-1, 1], [-2, vonB64u(jwk.x)], [-3, vonB64u(jwk.y)]]));
}

/* ---------- Anlegen ----------
   opts: rp {id,name}, user {id (b64u), name, displayName}, challenge (b64u), pubKeyCredParams [{alg}]
   Gibt { eintrag, antwort } zurück: eintrag kommt (mit verschlüsseltem Schlüssel) in passkeys.json,
   antwort geht an die Seite. */
function kannAnlegen(opts) {
  const p = Array.isArray(opts.pubKeyCredParams) ? opts.pubKeyCredParams : [];
  // leere Liste heißt laut Standard: ES256 und RS256 sind ok
  return !p.length || p.some((x) => x && x.alg === ES256 && (!x.type || x.type === 'public-key'));
}
function anlegen(opts, origin, rpId, gesynct) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = crypto.randomBytes(16);
  const angehaengt = Buffer.concat([AAGUID, Buffer.from([0, id.length]), id, coseVon(publicKey)]);
  const flags = FLAG_UP | FLAG_UV | FLAG_BE | (gesynct ? FLAG_BS : 0) | FLAG_AT;
  const ad = authData(rpId, flags, angehaengt);
  const cd = clientData('webauthn.create', opts.challenge, origin);
  const att = cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', ad]]));
  const user = opts.user || {};
  return {
    eintrag: {
      id: b64u(id),
      rpId: rpId,
      rpName: String((opts.rp && opts.rp.name) || rpId).slice(0, 200),
      userId: b64u(vonB64u(user.id)),
      name: String(user.name || '').slice(0, 200),
      anzeige: String(user.displayName || '').slice(0, 200),
      schluessel: privateKey.export({ format: 'pem', type: 'pkcs8' }),
      zeit: Date.now()
    },
    antwort: {
      id: b64u(id),
      clientDataJSON: b64u(cd),
      attestationObject: b64u(att),
      authenticatorData: b64u(ad),
      publicKey: b64u(publicKey.export({ format: 'der', type: 'spki' })),
      publicKeyAlgorithm: ES256,
      transports: ['hybrid', 'internal']
    }
  };
}

/* ---------- Anmelden ---------- */
function anmelden(eintrag, schluesselPem, challenge, origin, gesynct) {
  const ad = authData(eintrag.rpId, FLAG_UP | FLAG_UV | FLAG_BE | (gesynct ? FLAG_BS : 0));
  const cd = clientData('webauthn.get', challenge, origin);
  const zuSignieren = Buffer.concat([ad, crypto.createHash('sha256').update(cd).digest()]);
  const sig = crypto.sign('sha256', zuSignieren, crypto.createPrivateKey(schluesselPem));   // DER, wie WebAuthn es will
  return {
    id: eintrag.id,
    clientDataJSON: b64u(cd),
    authenticatorData: b64u(ad),
    signature: b64u(sig),
    userHandle: eintrag.userId || null
  };
}

// Zum Prüfen in den Tests: Signatur mit dem öffentlichen Schlüssel aus dem Anlegen nachrechnen
function pruefeAnmeldung(antwort, publicKeyDerB64u) {
  const ad = vonB64u(antwort.authenticatorData);
  const cdHash = crypto.createHash('sha256').update(vonB64u(antwort.clientDataJSON)).digest();
  const key = crypto.createPublicKey({ key: vonB64u(publicKeyDerB64u), format: 'der', type: 'spki' });
  return crypto.verify('sha256', Buffer.concat([ad, cdHash]), key, vonB64u(antwort.signature));
}

module.exports = { anlegen, anmelden, kannAnlegen, rpIdErlaubt, pruefeAnmeldung, b64u, vonB64u, cbor, AAGUID };
