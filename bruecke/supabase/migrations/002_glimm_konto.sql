-- Glimm-Konto: Sync-Speicher (Ende-zu-Ende verschlüsselt) und Absturzberichte.
-- Wie die Brücke im eigenen Schema „glimm“, nicht über die Supabase-API erreichbar;
-- nur die Funktion glimm-konto spricht direkt mit Postgres.
create schema if not exists glimm;
revoke all on schema glimm from public, anon, authenticated;

-- Ein Konto. Der Server kennt weder Passwort noch Datenschlüssel:
-- login_hash  = SHA-256(salz + Login-Geheimnis), das Glimm aus dem Passwort ableitet
-- schluessel  = Datenschlüssel, verschlüsselt mit dem Passwort (kann nur Glimm öffnen)
-- notfall_*   = dasselbe für den Wiederherstellungsschlüssel
create table if not exists glimm.konten (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  salz text not null,
  login_hash text not null,
  schluessel text not null,
  notfall_hash text not null,
  notfall_schluessel text not null,
  fehlversuche int not null default 0,
  gesperrt_bis timestamptz,
  erstellt timestamptz not null default now(),
  gesehen timestamptz
);
create table if not exists glimm.sitzungen (
  token_hash text primary key,
  konto uuid not null references glimm.konten(id) on delete cascade,
  geraet text not null,
  erstellt timestamptz not null default now(),
  gesehen timestamptz not null default now()
);
create index if not exists sitzungen_konto on glimm.sitzungen (konto);
-- Je Gerät ein verschlüsselter Stand (der Server sieht nur Größe und Zeit)
create table if not exists glimm.ablage (
  konto uuid not null references glimm.konten(id) on delete cascade,
  geraet text not null,
  daten text not null,
  zeit timestamptz not null default now(),
  primary key (konto, geraet)
);
-- Absturzberichte, nur wenn in Glimm eingeschaltet. Ohne Konto, ohne Adressen, ohne Namen.
create table if not exists glimm.absturz (
  id bigserial primary key,
  installation text not null,
  version text,
  plattform text,
  art text,
  text text,
  anzahl int not null default 1,
  erstellt timestamptz not null default now()
);
create index if not exists absturz_inst on glimm.absturz (installation, erstellt);
create index if not exists absturz_zeit on glimm.absturz (erstellt);
alter table glimm.konten enable row level security;
alter table glimm.sitzungen enable row level security;
alter table glimm.ablage enable row level security;
alter table glimm.absturz enable row level security;
revoke all on all tables in schema glimm from public, anon, authenticated;

-- E-Mails (16.12.): Codes beim Anlegen und auf neuen Geräten
alter table glimm.konten add column if not exists bestaetigt boolean not null default false;
create table if not exists glimm.bekannt (
  konto uuid not null references glimm.konten(id) on delete cascade,
  geraet text not null,
  erstellt timestamptz not null default now(),
  primary key (konto, geraet)
);
create table if not exists glimm.codes (
  konto uuid not null references glimm.konten(id) on delete cascade,
  geraet text not null,
  code_hash text not null,
  ablauf timestamptz not null,
  versuche int not null default 0,
  erstellt timestamptz not null default now(),
  primary key (konto, geraet)
);
create table if not exists glimm.code_log (
  konto uuid not null references glimm.konten(id) on delete cascade,
  zeit timestamptz not null default now()
);
create index if not exists code_log_konto on glimm.code_log (konto, zeit);
alter table glimm.bekannt enable row level security;
alter table glimm.codes enable row level security;
alter table glimm.code_log enable row level security;
revoke all on all tables in schema glimm from public, anon, authenticated;
