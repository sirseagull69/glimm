// Supabase-Funktion „glimm-konto“: Kern aus kern.mjs, Speicher in Postgres (Schema glimm).
// Ausgeliefert mit verify_jwt = false, weil der Kern selbst prüft (eigene Sitzungen).
import postgres from 'npm:postgres@3.4.5';
import { erstelleKonto } from './kern.mjs';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 4, prepare: false, idle_timeout: 20 });

const speicher = {
  async kontoPerEmail(email: string) {
    const r = await sql`select id, email, salz, login_hash, schluessel, notfall_hash, notfall_schluessel, gesperrt_bis from glimm.konten where email = ${email}`;
    return r[0] || null;
  },
  async kontoAnlegen(k: Record<string, string>) {
    const r = await sql`insert into glimm.konten (email, salz, login_hash, schluessel, notfall_hash, notfall_schluessel, gesehen)
      values (${k.email}, ${k.salz}, ${k.login_hash}, ${k.schluessel}, ${k.notfall_hash}, ${k.notfall_schluessel}, now()) returning id`;
    return r[0].id;
  },
  async neueKontenHeute() {
    const r = await sql`select count(*)::int as n from glimm.konten where erstellt > now() - interval '1 day'`;
    return r[0].n;
  },
  async versuch(id: string, ok: boolean, max: number) {
    if (ok) await sql`update glimm.konten set fehlversuche = 0, gesperrt_bis = null, gesehen = now() where id = ${id}`;
    else await sql`update glimm.konten set
      gesperrt_bis = case when fehlversuche + 1 >= ${max} then now() + interval '15 minutes' else gesperrt_bis end,
      fehlversuche = case when fehlversuche + 1 >= ${max} then 0 else fehlversuche + 1 end where id = ${id}`;
  },
  async loginSetzen(id: string, hash: string, schluessel: string) {
    await sql`update glimm.konten set login_hash = ${hash}, schluessel = ${schluessel} where id = ${id}`;
  },
  async kontoWeg(id: string) {
    await sql`delete from glimm.konten where id = ${id}`;
  },
  async sitzungAnlegen(hash: string, konto: string, geraet: string) {
    await sql`insert into glimm.sitzungen (token_hash, konto, geraet) values (${hash}, ${konto}, ${geraet})`;
  },
  async sitzung(hash: string) {
    const r = await sql`update glimm.sitzungen s set gesehen = now() from glimm.konten k
      where s.token_hash = ${hash} and k.id = s.konto returning s.konto, s.geraet, k.email`;
    return r[0] || null;
  },
  async sitzungWeg(hash: string) {
    await sql`delete from glimm.sitzungen where token_hash = ${hash}`;
  },
  async sitzungenWeg(konto: string) {
    await sql`delete from glimm.sitzungen where konto = ${konto}`;
  },
  async ablageListe(konto: string, seit: number) {
    // Unveränderte Stände gar nicht erst aus der Datenbank holen
    return await sql`select geraet, zeit, case when zeit > to_timestamp(${seit / 1000}) then daten end as daten
      from glimm.ablage where konto = ${konto}`;
  },
  async ablageGeraete(konto: string) {
    const r = await sql`select geraet from glimm.ablage where konto = ${konto}`;
    return r.map((x) => x.geraet);
  },
  async ablageSetzen(konto: string, geraet: string, daten: string) {
    await sql`insert into glimm.ablage (konto, geraet, daten, zeit) values (${konto}, ${geraet}, ${daten}, now())
      on conflict (konto, geraet) do update set daten = excluded.daten, zeit = now()`;
  },
  async geraetWeg(konto: string, geraet: string) {
    await sql`delete from glimm.ablage where konto = ${konto} and geraet = ${geraet}`;
    await sql`delete from glimm.sitzungen where konto = ${konto} and geraet = ${geraet}`;
  },
  async berichteHeute(inst: string) {
    const r = await sql`select count(*) filter (where installation = ${inst})::int as eigene, count(*)::int as alle
      from glimm.absturz where erstellt > now() - interval '1 day'`;
    return r[0];
  },
  async berichteAnlegen(inst: string, version: string, plattform: string, liste: { art: string; text: string; anzahl: number }[]) {
    for (const b of liste) {
      await sql`insert into glimm.absturz (installation, version, plattform, art, text, anzahl) values (${inst}, ${version}, ${plattform}, ${b.art}, ${b.text}, ${b.anzahl})`;
    }
  },
  async aufraeumen() {
    await sql`delete from glimm.sitzungen where gesehen < now() - interval '400 days'`;
    await sql`delete from glimm.absturz where erstellt < now() - interval '90 days'`;
    await sql`delete from glimm.ablage where zeit < now() - interval '400 days'`;
  }
};

const anfrage = erstelleKonto(speicher);
Deno.serve((req: Request) => anfrage(req));
