-- Záložka: kredity za čítanie a obchod s dekoráciami do knižnice.
-- Supabase → SQL Editor → New query → vlož celý tento text → Run. Stačí raz.
-- Bezpečné spustiť aj opakovane (napr. keď pribudnú nové dekorácie v cenníku).
--
-- Pravidlá (všetko počíta databáza, nie prehliadač):
--  * 1 prečítaná strana = 1 kredit. Za každú knihu sa pamätá najvyššia strana, za ktorú už boli kredity,
--    takže vrátiť stranu späť a znova ju posunúť nič nedá (ani po zmazaní a novom pridaní knihy).
--  * Keď stranu znížiš v ten istý deň (preklep), kredity za ten deň sa vrátia.
--  * Najviac 300 kreditov za strany za deň. Čo je navyše, čaká a pripíše sa v ďalších dňoch.
--  * Dočítaná kniha: 50 + 1 kredit za každých 10 strán, najviac 100 (kratšia ako 30 strán: 20). Raz za knihu, najviac 3 za deň.
--  * Míľniky série (raz za život). Deň sa pre kredity počíta od 10 strán alebo dočítanej knihy, 1 vynechaný deň za týždeň (žolík) nevadí.
--  * Štartovací balík: 20 kreditov za každú už dočítanú knihu, najviac 1 000.

create table if not exists public.credit_books (
  user_id uuid not null references auth.users(id) on delete cascade,
  book_key text not null,
  max_page int not null default 0,      -- najvyššia strana, za ktorú už boli kredity
  day date not null,                    -- deň poslednej zmeny
  day_start int not null default 0,     -- max_page na začiatku toho dňa (oprava preklepu nejde nižšie)
  primary key (user_id, book_key)
);

create table if not exists public.credit_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  pages int not null default 0,
  finished boolean not null default false,
  primary key (user_id, day)
);

create table if not exists public.credit_wallet (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pending int not null default 0        -- strany nad denný limit, pripíšu sa neskôr
);

create table if not exists public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('pages', 'finish', 'streak', 'starter', 'buy', 'admin', 'challenge')),
  amount int not null,
  ref text,
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user on public.credit_ledger (user_id, day);
create unique index if not exists credit_ledger_once on public.credit_ledger (user_id, kind, ref) where kind in ('finish', 'streak', 'starter');

create table if not exists public.shop_items (
  id text primary key,
  name text not null,
  category text not null,
  price int not null check (price >= 0),
  active boolean not null default true
);

create table if not exists public.inventory (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null references public.shop_items(id),
  bought_at timestamptz not null default now()
);
create index if not exists inventory_user on public.inventory (user_id);

-- Cenník (ceny a názvy sa dajú neskôr zmeniť tu a súbor spustiť znova).
insert into public.shop_items (id, name, category, price) values
  ('zarazka-mosadz', 'Mosadzná zarážka', 'Zarážky', 150),
  ('zarazka-orech', 'Orechová zarážka', 'Zarážky', 150),
  ('svietnik-drevo', 'Drevený svietnik', 'Sviečky', 150),
  ('svietnik-mosadz', 'Mosadzný svietnik', 'Sviečky', 200),
  ('svietnik-trojramenny', 'Trojramenný svietnik', 'Sviečky', 250),
  ('kandelaber', 'Kandelábr', 'Sviečky', 300),
  ('aloe', 'Aloe v kvetináči', 'Rastlinky', 300),
  ('vaza-biela', 'Biela váza', 'Vázy', 350),
  ('vaza-mosadz', 'Mosadzná váza', 'Vázy', 400),
  ('stromcek', 'Stromček v terakote', 'Rastlinky', 450),
  ('vaza-porcelan', 'Porcelánová váza', 'Vázy', 500),
  ('budik', 'Starý budík', 'Ostatné', 500),
  ('kvetina-listy', 'Veľká izbová rastlina', 'Rastlinky', 600),
  ('petrolejka', 'Petrolejka', 'Lampičky', 600),
  ('lampas-drevo', 'Drevený lampáš', 'Lampičky', 700),
  ('truhlica', 'Kovaná truhlica', 'Ostatné', 700),
  ('olejova-lampa', 'Olejová lampa s ružami', 'Lampičky', 800),
  ('svetielka', 'Svetielka', 'Svetielka', 800),
  ('stolova-lampa', 'Stolová lampa', 'Lampičky', 900),
  ('slon', 'Vyrezávaný slon', 'Sošky', 1000),
  ('macka', 'Kamenná mačka', 'Sošky', 1100),
  ('kon', 'Porcelánový kôň', 'Sošky', 1200),
  ('busta', 'Mramorová busta', 'Sošky', 1500),
  ('lod', 'Model plachetnice', 'Sošky', 1500),
  ('salka', 'Šálka čaju', 'Ostatné', 400),
  ('kalamar', 'Kalamár s brkom', 'Ostatné', 500),
  ('hodiny', 'Presýpacie hodiny', 'Ostatné', 600),
  ('gula', 'Snehová guľa', 'Ostatné', 700),
  ('globus', 'Starý glóbus', 'Ostatné', 900),
  ('macka-spiaca', 'Spiaca mačka', 'Zvieratká', 1300),
  ('vajce', 'Dračie vajce', 'Podľa žánru', 1200),
  ('lupa', 'Lupa a fajka', 'Podľa žánru', 800),
  ('lebka', 'Lebka so sviečkou', 'Podľa žánru', 900),
  ('ruza', 'Ruža pod sklom', 'Podľa žánru', 1100)
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price, active = true;

-- Prístup: vlastné záznamy len na čítanie, zapisujú iba funkcie nižšie.
alter table public.credit_books enable row level security;
alter table public.credit_days enable row level security;
alter table public.credit_wallet enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.shop_items enable row level security;
alter table public.inventory enable row level security;
revoke all on public.credit_books, public.credit_days, public.credit_wallet, public.credit_ledger, public.shop_items, public.inventory from anon, authenticated;
drop policy if exists "ledger - own" on public.credit_ledger;
create policy "ledger - own" on public.credit_ledger for select to authenticated using (auth.uid() = user_id);
drop policy if exists "inventory - own" on public.inventory;
create policy "inventory - own" on public.inventory for select to authenticated using (auth.uid() = user_id);
drop policy if exists "shop - all" on public.shop_items;
create policy "shop - all" on public.shop_items for select to authenticated using (true);
grant select on public.credit_ledger, public.inventory, public.shop_items to authenticated;

-- ===== pomocné funkcie (appka ich priamo nevolá) =====
create or replace function public.credit_today() returns date language sql stable as $$
  select (now() at time zone 'Europe/Bratislava')::date;
$$;

-- Pripíše čakajúce strany, koľko dnešný limit dovolí.
create or replace function public.credit_release(uid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare t date := public.credit_today(); used int; room int; pend int; give int;
begin
  insert into public.credit_wallet (user_id) values (uid) on conflict do nothing;
  select pending into pend from public.credit_wallet where user_id = uid for update;
  if pend <= 0 then return 0; end if;
  select coalesce(sum(amount), 0) into used from public.credit_ledger where user_id = uid and kind = 'pages' and day = t;
  room := greatest(0, 300 - used);
  give := least(pend, room);
  if give > 0 then
    insert into public.credit_ledger (user_id, day, kind, amount) values (uid, t, 'pages', give);
    update public.credit_wallet set pending = pending - give where user_id = uid;
  end if;
  return give;
end $$;

-- Najdlhšia séria (so žolíkom: 1 vynechaný deň za týždeň, ak séria už beží).
create or replace function public.credit_best_streak(uid uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare t date := public.credit_today(); d date; run int := 0; best int := 0; ok boolean; jw date[] := '{}'; wk date;
begin
  select min(day) into d from public.credit_days where user_id = uid and (pages >= 10 or finished) and day > t - 800;
  if d is null then return 0; end if;
  while d <= t loop
    ok := exists (select 1 from public.credit_days where user_id = uid and day = d and (pages >= 10 or finished));
    wk := date_trunc('week', d)::date;
    if ok then run := run + 1;
    elsif d = t then null;  -- dnešok ešte nie je uzavretý
    elsif run > 0 and not (wk = any (jw)) then jw := jw || wk;
    else run := 0;
    end if;
    best := greatest(best, run);
    d := d + 1;
  end loop;
  return best;
end $$;

-- Vyplatí míľniky série, ktoré ešte neboli vyplatené.
create or replace function public.credit_streak_bonus(uid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare best int := public.credit_best_streak(uid); m int; amt int; won jsonb := '[]'::jsonb; n int;
  ms int[] := array[5, 7, 10, 20, 30, 60, 90, 100, 150, 200, 250, 365];
  pay int[] := array[25, 50, 75, 150, 250, 500, 750, 1000, 1500, 2000, 2500, 5000];
begin
  for i in 1 .. array_length(ms, 1) loop
    m := ms[i]; amt := pay[i];
    if best >= m then
      insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, public.credit_today(), 'streak', amt, 'm' || m)
        on conflict do nothing;
      get diagnostics n = row_count;
      if n > 0 then won := won || jsonb_build_object('kind', 'streak', 'days', m, 'amount', amt); end if;
    end if;
  end loop;
  return won;
end $$;

create or replace function public.credit_summary(uid uuid, gained int, bonuses jsonb) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'balance', (select coalesce(sum(amount), 0) from public.credit_ledger where user_id = uid),
    'pending', (select coalesce(max(pending), 0) from public.credit_wallet where user_id = uid),
    'today', (select coalesce(sum(amount), 0) from public.credit_ledger where user_id = uid and kind = 'pages' and day = public.credit_today()),
    'starter', exists (select 1 from public.credit_ledger where user_id = uid and kind = 'starter'),
    'gained', gained,
    'bonuses', coalesce(bonuses, '[]'::jsonb));
$$;

revoke all on function public.credit_today(), public.credit_release(uuid), public.credit_best_streak(uuid),
  public.credit_streak_bonus(uuid), public.credit_summary(uuid, int, jsonb) from public, anon, authenticated;

-- ===== funkcie pre appku =====

-- Zapísaný pokrok v knihe: p_key = ISBN alebo názov|autor, p_total = počet strán knihy (0 = nevieme), p_page = aktuálna strana.
create or replace function public.credit_progress(p_key text, p_total int, p_page int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t date := public.credit_today(); r public.credit_books; cap int; page int;
  delta int; used int; room int; give int; back int; newmax int; pend int; take int; gained int := 0; bon jsonb;
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  if p_key is null or length(p_key) < 1 or length(p_key) > 300 then return jsonb_build_object('error', 'bad_key'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  cap := case when coalesce(p_total, 0) between 1 and 5000 then p_total else 2000 end;
  page := greatest(0, least(coalesce(p_page, 0), cap));
  insert into public.credit_wallet (user_id) values (uid) on conflict do nothing;
  gained := public.credit_release(uid);

  select * into r from public.credit_books where user_id = uid and book_key = p_key for update;
  if not found then
    insert into public.credit_books (user_id, book_key, max_page, day, day_start) values (uid, p_key, 0, t, 0) returning * into r;
  end if;
  if r.day <> t then r.day := t; r.day_start := r.max_page; end if;

  if page > r.max_page then
    delta := page - r.max_page;
    r.max_page := page;
    insert into public.credit_days (user_id, day, pages) values (uid, t, delta)
      on conflict (user_id, day) do update set pages = public.credit_days.pages + excluded.pages;
    select coalesce(sum(amount), 0) into used from public.credit_ledger where user_id = uid and kind = 'pages' and day = t;
    room := greatest(0, 300 - used);
    give := least(delta, room);
    if give > 0 then insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, t, 'pages', give, p_key); end if;
    if delta > give then update public.credit_wallet set pending = pending + (delta - give) where user_id = uid; end if;
    gained := gained + give;
  elsif page < r.max_page then
    -- oprava v ten istý deň: vrátiť kredity, ale nie pod stav zo začiatku dňa
    newmax := greatest(page, r.day_start);
    back := r.max_page - newmax;
    if back > 0 then
      r.max_page := newmax;
      update public.credit_days set pages = greatest(0, pages - back) where user_id = uid and day = t;
      select pending into pend from public.credit_wallet where user_id = uid for update;
      take := least(pend, back);
      update public.credit_wallet set pending = pending - take where user_id = uid;
      if back - take > 0 then
        insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, t, 'pages', -(back - take), p_key);
        gained := gained - (back - take);
      end if;
    end if;
  end if;
  update public.credit_books set max_page = r.max_page, day = r.day, day_start = r.day_start where user_id = uid and book_key = p_key;

  bon := public.credit_streak_bonus(uid);
  return public.credit_summary(uid, gained, bon);
end $$;

-- Dočítaná kniha (appka predtým zavolá credit_progress s poslednou stranou).
create or replace function public.credit_finish(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t date := public.credit_today(); mp int; amt int; n int; bon jsonb := '[]'::jsonb;
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  if p_key is null or length(p_key) < 1 or length(p_key) > 300 then return jsonb_build_object('error', 'bad_key'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  insert into public.credit_days (user_id, day, finished) values (uid, t, true)
    on conflict (user_id, day) do update set finished = true;
  if (select count(*) from public.credit_ledger where user_id = uid and kind = 'finish' and day = t) < 3 then
    select max_page into mp from public.credit_books where user_id = uid and book_key = p_key;
    amt := case when coalesce(mp, 0) >= 30 then least(100, 50 + mp / 10) else 20 end;
    insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, t, 'finish', amt, p_key) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then bon := bon || jsonb_build_object('kind', 'finish', 'amount', amt); end if;
  end if;
  bon := bon || public.credit_streak_bonus(uid);
  return public.credit_summary(uid, 0, bon);
end $$;

-- Štartovací balík (raz): p_read = počet už dočítaných kníh, p_days = dni doterajšej série (aby séria pokračovala).
-- Míľniky, ktoré už séria dosiahla pred kreditmi, sa označia ako vybavené bez vyplatenia.
create or replace function public.credit_starter(p_read int, p_days date[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t date := public.credit_today(); amt int; best int; n int;
  ms int[] := array[5, 7, 10, 20, 30, 60, 90, 100, 150, 200, 250, 365];
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  if exists (select 1 from public.credit_ledger where user_id = uid and kind = 'starter') then
    return public.credit_summary(uid, 0, '[]'::jsonb);
  end if;
  amt := 20 * least(greatest(coalesce(p_read, 0), 0), 50);
  insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, t, 'starter', amt, 'starter') on conflict do nothing;
  insert into public.credit_days (user_id, day, pages)
    select uid, d, 10 from unnest(coalesce(p_days, '{}')) d where d < t and d >= t - 366
    on conflict (user_id, day) do update set pages = greatest(public.credit_days.pages, 10);
  best := public.credit_best_streak(uid);
  foreach n in array ms loop
    if best >= n then
      insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, t, 'streak', 0, 'm' || n) on conflict do nothing;
    end if;
  end loop;
  return public.credit_summary(uid, amt, jsonb_build_array(jsonb_build_object('kind', 'starter', 'amount', amt)));
end $$;

-- Stav kreditov + čo mám kúpené.
create or replace function public.credit_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g int;
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  g := public.credit_release(uid);
  return public.credit_summary(uid, g, '[]'::jsonb) || jsonb_build_object(
    'inventory', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'item', i.item_id) order by i.id) from public.inventory i where i.user_id = uid), '[]'::jsonb),
    'shop', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category', s.category, 'price', s.price) order by s.price, s.id) from public.shop_items s where s.active), '[]'::jsonb));
end $$;

-- Kúpiť dekoráciu.
create or replace function public.buy_item(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); price int; bal int; inv bigint;
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  select s.price into price from public.shop_items s where s.id = p_item and s.active;
  if price is null then return jsonb_build_object('error', 'no_item'); end if;
  select coalesce(sum(amount), 0) into bal from public.credit_ledger where user_id = uid;
  if bal < price then return jsonb_build_object('error', 'not_enough', 'balance', bal); end if;
  insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, public.credit_today(), 'buy', -price, p_item);
  insert into public.inventory (user_id, item_id) values (uid, p_item) returning id into inv;
  return public.credit_summary(uid, 0, '[]'::jsonb) || jsonb_build_object('inventory_id', inv, 'item', p_item);
end $$;

revoke all on function public.credit_progress(text, int, int), public.credit_finish(text), public.credit_starter(int, date[]),
  public.credit_state(), public.buy_item(text) from public, anon;
grant execute on function public.credit_progress(text, int, int), public.credit_finish(text), public.credit_starter(int, date[]),
  public.credit_state(), public.buy_item(text) to authenticated;
