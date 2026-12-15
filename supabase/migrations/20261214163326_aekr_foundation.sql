create schema aekr;
revoke all on schema aekr from public, anon, authenticated;
alter default privileges in schema aekr revoke execute on functions from public;

create table aekr.banks (
 id bigint generated always as identity primary key,
 name text unique not null, name_en text, city text not null, city_en text, contact text,
 direction text not null check (direction in ('in','out')),
 fee bigint not null check (fee between 0 and 999999999),
 active boolean not null default true
);
create table aekr.profiles (
 id uuid primary key references auth.users(id) on delete restrict,
 name text not null, role text not null default 'member' check (role in ('member','coordinator','finance','bank','admin')),
 bank bigint references aekr.banks(id), active boolean not null default true,
 check ((role='bank')=(bank is not null))
);
create index profiles_bank on aekr.profiles(bank);
create table aekr.orders (
 id bigint generated always as identity primary key,
 owner uuid not null references aekr.profiles(id), bank bigint not null references aekr.banks(id),
 hospital text not null, blood text not null check (blood in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
 units integer not null check (units between 1 and 999),
 status text not null default 'waiting' check (status in ('waiting','accepted','declined','done','cancelled')),
 direction text not null check (direction in ('in','out')), fee bigint not null check (fee between 0 and 999999999),
 created timestamptz not null default now(), version integer not null default 1 check (version>0)
);
create index orders_owner on aekr.orders(owner,created desc);
create index orders_bank on aekr.orders(bank,status);
create table aekr.payments (
 id bigint generated always as identity primary key,
 oid bigint not null references aekr.orders(id),
 amount bigint not null check (amount>0), method text not null check(method in ('cash','bank_transfer','wallet')),
 ref text not null check(length(trim(ref))>0), author uuid not null references aekr.profiles(id),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewer uuid references aekr.profiles(id), created timestamptz not null default now(), reviewed timestamptz,
 check (author<>reviewer),
 check ((status='pending' and reviewer is null and reviewed is null) or (status<>'pending' and reviewer is not null and reviewed is not null)),
 unique (id,oid,amount)
);
create unique index payment_ref on aekr.payments(method,lower(trim(ref))) where status<>'rejected';
create index payments_order on aekr.payments(oid);
create index payments_author on aekr.payments(author);
create index payments_reviewer on aekr.payments(reviewer);
create table aekr.ledger (
 id bigint generated always as identity primary key, oid bigint not null references aekr.orders(id),
 payment bigint unique, debit text not null, credit text not null, amount bigint not null check(amount>0),
 created timestamptz not null default now(), check(debit<>credit),
 foreign key(payment,oid,amount) references aekr.payments(id,oid,amount)
);
create unique index ledger_accrual on aekr.ledger(oid) where payment is null;
create index ledger_order on aekr.ledger(oid);
create table aekr.audit (
 id bigint generated always as identity primary key, actor uuid references aekr.profiles(id),
 act text not null, target text, detail jsonb not null default '{}', created timestamptz not null default now()
);
create index audit_actor on aekr.audit(actor,created desc);
create table aekr.inquiries (
 id bigint generated always as identity primary key, owner uuid not null references aekr.profiles(id),
 service text not null, done boolean not null default false, created timestamptz not null default now()
);
create index inquiries_owner on aekr.inquiries(owner);
create table aekr.settings(name text primary key,value text not null);
revoke all on all tables in schema aekr from public, anon, authenticated;
revoke all on all sequences in schema aekr from public, anon, authenticated;
alter table aekr.banks enable row level security;
alter table aekr.profiles enable row level security;
alter table aekr.orders enable row level security;
alter table aekr.payments enable row level security;
alter table aekr.ledger enable row level security;
alter table aekr.audit enable row level security;
alter table aekr.inquiries enable row level security;
alter table aekr.settings enable row level security;
