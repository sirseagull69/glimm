// Supabase-Funktion „glimm-bruecke“: Kern aus kern.mjs, Speicher in Postgres (Schema glimm).
// Ausgeliefert mit verify_jwt = false, weil die Brücke selbst prüft (siehe kern.mjs).
import postgres from 'npm:postgres@3.4.5';
import { erstelleBruecke } from './kern.mjs';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 4, prepare: false, idle_timeout: 20 });

const speicher = {
  async kanal(id: string) {
    const r = await sql`select id, glimm_hash, claude_hash, werkzeuge, gesehen from glimm.kanaele where id = ${id}`;
    return r[0] || null;
  },
  async kanalAnlegen(id: string, gh: string, ch: string, w: unknown) {
    await sql`insert into glimm.kanaele (id, glimm_hash, claude_hash, werkzeuge, gesehen) values (${id}, ${gh}, ${ch}, ${sql.json(w as any)}, now())`;
  },
  async kanalSetzen(id: string, f: Record<string, unknown>) {
    if ('claude_hash' in f) await sql`update glimm.kanaele set claude_hash = ${f.claude_hash as string}, werkzeuge = ${sql.json(f.werkzeuge as any)}, gesehen = now() where id = ${id}`;
    else await sql`update glimm.kanaele set gesehen = ${f.gesehen ? sql`now()` : null} where id = ${id}`;
  },
  async neueKanaeleHeute() {
    const r = await sql`select count(*)::int as n from glimm.kanaele where erstellt > now() - interval '1 day'`;
    return r[0].n;
  },
  async auftragNeu(kanal: string, n: unknown) {
    const r = await sql`insert into glimm.auftraege (kanal, nachricht) values (${kanal}, ${sql.json(n as any)}) returning id`;
    return Number(r[0].id);
  },
  async auftraegeHolen(kanal: string) {
    const r = await sql`update glimm.auftraege set abgeholt = true where kanal = ${kanal} and not abgeholt and nachricht is not null returning id, nachricht`;
    return r.map((a) => ({ id: Number(a.id), nachricht: a.nachricht }));
  },
  async antwortSetzen(kanal: string, id: number, antwort: unknown) {
    await sql`update glimm.auftraege set antwort = ${sql.json(antwort as any)} where id = ${id} and kanal = ${kanal} and nachricht is not null`;
  },
  async antwortHolen(kanal: string, id: number) {
    const r = await sql`select antwort from glimm.auftraege where id = ${id} and kanal = ${kanal}`;
    return r[0] ? r[0].antwort : null;
  },
  async auftragWeg(id: number) {
    await sql`update glimm.auftraege set nachricht = null, antwort = null, abgeholt = true where id = ${id}`;
  },
  async auftraegeLetzteMinute(kanal: string) {
    const r = await sql`select count(*)::int as n from glimm.auftraege where kanal = ${kanal} and erstellt > now() - interval '1 minute'`;
    return r[0].n;
  },
  async aufraeumen() {
    await sql`delete from glimm.auftraege where erstellt < now() - interval '10 minutes'`;
    await sql`delete from glimm.kanaele where coalesce(gesehen, erstellt) < now() - interval '90 days'`;
  }
};

const anfrage = erstelleBruecke(speicher);
Deno.serve((req: Request) => anfrage(req));
