-- Glimm-Brücke: eigener Bereich (Schema „glimm“), nicht über die Supabase-API erreichbar,
-- nur die Funktion glimm-bruecke spricht direkt mit Postgres.
create schema if not exists glimm;
revoke all on schema glimm from public, anon, authenticated;

create table if not exists glimm.kanaele (
  id text primary key,
  glimm_hash text not null,
  claude_hash text not null,
  werkzeuge jsonb not null default '[]',
  gesehen timestamptz,
  erstellt timestamptz not null default now()
);
create table if not exists glimm.auftraege (
  id bigserial primary key,
  kanal text not null references glimm.kanaele(id) on delete cascade,
  nachricht jsonb,
  antwort jsonb,
  abgeholt boolean not null default false,
  erstellt timestamptz not null default now()
);
create index if not exists auftraege_offen on glimm.auftraege (kanal) where not abgeholt;
create index if not exists auftraege_zeit on glimm.auftraege (kanal, erstellt);
alter table glimm.kanaele enable row level security;
alter table glimm.auftraege enable row level security;
revoke all on all tables in schema glimm from public, anon, authenticated;
