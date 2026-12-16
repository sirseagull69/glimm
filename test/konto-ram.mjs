// Speicher für den Glimm-Konto-Kern im Arbeitsspeicher (Tests, konto-lokal.mjs).
// mitMail: E-Mails landen in sp._.post (und auf Wunsch in postDatei), statt verschickt zu werden.
import fs from 'node:fs';

export function speicherImRAM(o = {}) {
  const konten = new Map(), sitz = new Map(), ablage = new Map(), ber = [], bekannt = new Set(), codes = new Map(), codeLog = [], post = [];
  const sp = {
    mailBereit: () => !!o.mitMail,
    async mail(an, betreff, html, text) {
      post.push({ an, betreff, text });
      if (o.postDatei) fs.writeFileSync(o.postDatei, JSON.stringify(post));
    },
    async kontoPerEmail(e) { return [...konten.values()].find((k) => k.email === e) || null; },
    async kontoAnlegen(k) { const id = 'id' + Math.random().toString(16).slice(2); konten.set(id, { ...k, id, bestaetigt: false }); return id; },
    async neueKontenHeute() { return 0; },
    async versuch(id, ok, max) {
      const k = konten.get(id);
      if (ok) { k.f = 0; k.gesperrt_bis = null; } else { k.f = (k.f || 0) + 1; if (k.f >= max) { k.f = 0; k.gesperrt_bis = new Date(Date.now() + 9e5); } }
    },
    async loginSetzen(id, h, s) { Object.assign(konten.get(id), { login_hash: h, schluessel: s }); },
    async kontoWeg(id) { konten.delete(id); },
    async bestaetigt(id) { konten.get(id).bestaetigt = true; },
    async bekannt(k, g) { return bekannt.has(k + '|' + g); },
    async bekanntSetzen(k, g) { bekannt.add(k + '|' + g); },
    async bekannteWeg(k) { [...bekannt].forEach((x) => { if (x.startsWith(k + '|')) bekannt.delete(x); }); },
    async codeSetzen(k, g, hash, min) { codes.set(k + '|' + g, { code_hash: hash, ablauf: new Date(Date.now() + min * 60000), versuche: 0 }); codeLog.push({ k, zeit: Date.now() }); },
    async code(k, g) { return codes.get(k + '|' + g) || null; },
    async codeVersuch(k, g) { const c = codes.get(k + '|' + g); if (c) c.versuche++; },
    async codeWeg(k, g) { codes.delete(k + '|' + g); },
    async codesLetzteStunde(k) { return codeLog.filter((x) => x.k === k && Date.now() - x.zeit < 3600000).length; },
    async sitzungAnlegen(h, konto, geraet) { sitz.set(h, { konto, geraet }); },
    async sitzung(h) { const s = sitz.get(h); if (!s || !konten.get(s.konto)) return null; return { ...s, email: konten.get(s.konto).email }; },
    async sitzungWeg(h) { sitz.delete(h); },
    async sitzungenWeg(k) { for (const [h, s] of sitz) if (s.konto === k) sitz.delete(h); },
    async ablageListe(k) { return [...ablage.entries()].filter((e) => e[0].startsWith(k + '|')).map((e) => ({ geraet: e[0].split('|')[1], ...e[1] })); },
    async ablageGeraete(k) { return (await this.ablageListe(k)).map((x) => x.geraet); },
    async ablageSetzen(k, g, d) { ablage.set(k + '|' + g, { daten: d, zeit: new Date() }); },
    async geraetWeg(k, g) { ablage.delete(k + '|' + g); bekannt.delete(k + '|' + g); },
    async berichteHeute() { return { eigene: ber.length, alle: ber.length }; },
    async berichteAnlegen(i, v, p, l) { ber.push(...l); },
    async aufraeumen() {}
  };
  sp._ = { konten, sitz, ablage, ber, post };
  return sp;
}
