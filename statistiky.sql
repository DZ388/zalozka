-- Záložka: počítadlo návštev (bez cudzích služieb, bez IP adries).
-- Supabase → SQL Editor → New query → vlož celý tento text → Run.

create table if not exists public.visits (
  id bigint generated always as identity primary key,
  visitor text not null,          -- náhodné anonymné ID prehliadača
  user_id uuid,                   -- vyplnené, ak je návštevníčka prihlásená
  created_at timestamptz not null default now()
);
alter table public.visits enable row level security;

-- Appka môže návštevu iba zapísať, nikto cez appku nemôže návštevy čítať.
create policy "anyone can log a visit" on public.visits for insert to anon, authenticated with check (true);
grant insert on public.visits to anon, authenticated;

-- Prehľad po dňoch (uvidíš ho v Table Editor).
create or replace view public.navstevy_po_dnoch as
select (created_at at time zone 'Europe/Bratislava')::date as den,
       count(*) as otvorenia_appky,
       count(distinct visitor) as roznych_navstevnikov,
       count(distinct user_id) as prihlasenych
from public.visits group by 1 order by 1 desc;

-- Celkový súhrn.
create or replace view public.navstevy_spolu as
select count(distinct visitor) as roznych_navstevnikov_spolu,
       count(distinct user_id) as prihlasenych_spolu,
       count(*) as otvorenia_appky_spolu,
       count(distinct visitor) filter (where created_at > now() - interval '7 days') as navstevnikov_za_7_dni
from public.visits;

revoke all on public.navstevy_po_dnoch, public.navstevy_spolu from anon, authenticated;
