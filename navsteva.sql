-- Záložka: návšteva knižnice kamarátky, odkazy a darčeky.
-- Najprv musia byť spustené priatelia.sql a kredity.sql.
-- Supabase → SQL Editor → New query → vlož celý tento text → Run. Stačí raz.
-- Bezpečné spustiť aj opakovane.

-- Odkaz alebo darček, ktorý niekto nechal v knižnici (owner = čia je knižnica).
create table if not exists public.library_notes (
  id bigint generated always as identity primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 300),
  item_id text references public.shop_items(id),          -- darček (dekorácia z obchodu)
  inventory_id bigint references public.inventory(id) on delete set null,  -- konkrétny kus v sklade majiteľky
  created_at timestamptz not null default now(),
  seen boolean not null default false,
  hidden boolean not null default false,                  -- zmazaný odkaz (text sa vymaže, záznam ostane kvôli denným limitom)
  check (owner <> author)
);
create index if not exists library_notes_owner on public.library_notes (owner, id desc);
create index if not exists library_notes_author on public.library_notes (author, created_at desc);
alter table public.library_notes enable row level security;
-- Priamy prístup do tabuľky appka nepotrebuje, všetko ide cez funkcie nižšie.
revoke all on public.library_notes from anon, authenticated;

-- Zdieľa táto osoba svoju knižnicu s priateľkami?
create or replace function public.shares_library(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select share from public.profiles where user_id = p), true);
$$;
revoke all on function public.shares_library(uuid) from public, anon, authenticated;

-- Knižnica kamarátky: rozčítané a prečítané knihy v jej poradí, skrinky, dekorácie a téma.
-- Poznámky, recenzie, citáty, polička „Chcem si prečítať“ a krabica „Možno niekedy“ ostávajú súkromné,
-- aj keď takú knihu má vo vlastnej skrinke.
create or replace function public.friend_library(friend uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d jsonb; s jsonb; res jsonb;
begin
  if auth.uid() is null or not public.are_friends(auth.uid(), friend) then return jsonb_build_object('error', 'not_friends'); end if;
  if not public.shares_library(friend) then return jsonb_build_object('error', 'private'); end if;
  select data into d from public.reading_data where user_id = friend;
  s := coalesce(d->'settings', '{}'::jsonb);
  with cases as (
    select c, n from jsonb_array_elements(case when jsonb_typeof(s->'cases') = 'array' then s->'cases' else '[]'::jsonb end) with ordinality x(c, n)
  ), books as (
    select b, b->>'shelf' in ('reading', 'read') as vis, z.zone,
      row_number() over (partition by z.zone order by
        case when jsonb_typeof(b->'order') = 'number' then (b->>'order')::numeric
             when jsonb_typeof(b->'addedAt') = 'number' then -(b->>'addedAt')::numeric else 0 end, n) as rn
    from jsonb_array_elements(case when jsonb_typeof(d->'books') = 'array' then d->'books' else '[]'::jsonb end) with ordinality x(b, n)
    cross join lateral (select case when exists (select 1 from cases where c->>'id' = b->>'caseId') then 'c:' || (b->>'caseId') else b->>'shelf' end as zone) z
  ), decor as (
    select i.item_id as item, x->>'zone' as zone,
      -- pozícia = počet viditeľných kníh pred dekoráciou
      (select count(*) from books k where k.vis and k.zone = x->>'zone'
        and k.rn <= case when jsonb_typeof(x->'pos') = 'number' then (x->>'pos')::numeric else 1e9 end) as pos,
      n
    from jsonb_array_elements(case when jsonb_typeof(d->'decor') = 'array' then d->'decor' else '[]'::jsonb end) with ordinality y(x, n)
    join public.inventory i on i.user_id = friend and i.id::text = x->>'id'
    where x->>'zone' in ('reading', 'read') or exists (select 1 from cases where 'c:' || (c->>'id') = x->>'zone')
  )
  select jsonb_build_object(
    'genre', s->'genre',
    'mainWood', s->'mainWood',
    'cases', coalesce((select jsonb_agg(jsonb_build_object('id', c->'id', 'name', c->'name', 'wood', c->'wood') order by n) from cases
      where exists (select 1 from books k where k.vis and k.zone = 'c:' || (c->>'id'))
         or exists (select 1 from decor k where k.zone = 'c:' || (c->>'id'))), '[]'::jsonb),
    'decor', coalesce((select jsonb_agg(jsonb_build_object('item', item, 'zone', zone, 'pos', pos) order by zone, pos, n) from decor), '[]'::jsonb),
    'books', coalesce((select jsonb_agg(jsonb_build_object(
      'id', b->'id', 'zone', zone, 'title', b->'title', 'authors', b->'authors', 'pages', b->'pages', 'currentPage', b->'currentPage',
      'rating', b->'rating', 'shelf', b->'shelf', 'startDate', b->'startDate', 'endDate', b->'endDate',
      'spine', jsonb_build_object('bg', b->'spine'->'bg', 'ink', b->'spine'->'ink'),
      'spinePhoto', case when length(coalesce(b->'spinePhoto'->>'src', '')) between 1 and 60000
        then jsonb_build_object('src', b->'spinePhoto'->'src', 'r', b->'spinePhoto'->'r') end,
      'cover', case when length(coalesce(b->>'cover', '')) < 120000 then b->'cover' else '""'::jsonb end) order by zone, rn)
      from books where vis), '[]'::jsonb)
  ) into res;
  -- čo som jej tu nechala ja
  return res || jsonb_build_object('mine', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'item', m.item_id, 'created_at', m.created_at) order by m.id desc)
    from (select * from public.library_notes where owner = friend and author = auth.uid() and not hidden order by id desc limit 20) m), '[]'::jsonb));
end $$;

-- Nechať odkaz (text) alebo darček (gift = dekorácia z obchodu, platí sa vlastnými kreditmi; text je potom nepovinný).
create or replace function public.leave_note(friend uuid, msg text, gift text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(coalesce(msg, '')); price int; bal int; inv bigint; m public.library_notes;
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  if t = '' and gift is null then return jsonb_build_object('error', 'empty'); end if;
  if char_length(t) > 300 then return jsonb_build_object('error', 'too_long'); end if;
  if not public.are_friends(uid, friend) then return jsonb_build_object('error', 'not_friends'); end if;
  if not public.shares_library(friend) then return jsonb_build_object('error', 'private'); end if;
  -- ten istý zámok ako pri nákupe, aby sa kredity nedali minúť dvakrát naraz
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  if (select count(*) from public.library_notes where author = uid and created_at > now() - interval '1 day') >= 20 then
    return jsonb_build_object('error', 'too_many');
  end if;
  if gift is not null then
    if (select count(*) from public.library_notes where author = uid and item_id is not null and created_at > now() - interval '1 day') >= 3 then
      return jsonb_build_object('error', 'too_many_gifts');
    end if;
    select s.price into price from public.shop_items s where s.id = gift and s.active;
    if price is null then return jsonb_build_object('error', 'no_item'); end if;
    select coalesce(sum(amount), 0) into bal from public.credit_ledger where user_id = uid;
    if bal < price then return jsonb_build_object('error', 'not_enough', 'balance', bal); end if;
    insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, public.credit_today(), 'buy', -price, 'gift:' || gift);
    insert into public.inventory (user_id, item_id) values (friend, gift) returning id into inv;
  end if;
  insert into public.library_notes (owner, author, body, item_id, inventory_id) values (friend, uid, t, gift, inv) returning * into m;
  return jsonb_build_object('note', jsonb_build_object('id', m.id, 'body', m.body, 'item', m.item_id, 'created_at', m.created_at))
    || case when gift is null then '{}'::jsonb else jsonb_build_object('credits', public.credit_summary(uid, 0, '[]'::jsonb)) end;
end $$;

-- Odkazy a darčeky v mojej knižnici.
create or replace function public.my_library_notes()
returns table (id bigint, author uuid, author_name text, body text, item text, inventory_id bigint, created_at timestamptz, seen boolean)
language sql stable security definer set search_path = public, auth as $$
  select n.id, n.author, coalesce(nullif(p.name, ''), split_part(u.email::text, '@', 1)), n.body, n.item_id, n.inventory_id, n.created_at, n.seen
  from public.library_notes n
  join auth.users u on u.id = n.author
  left join public.profiles p on p.user_id = n.author
  where n.owner = auth.uid() and not n.hidden
  order by n.id desc limit 60;
$$;

create or replace function public.mark_note_seen(note_id bigint)
returns void language sql security definer set search_path = public as $$
  update public.library_notes set seen = true where id = note_id and owner = auth.uid();
$$;

-- Zmazať odkaz môže majiteľka knižnice aj tá, ktorá ho napísala. Darovaná dekorácia ostáva.
create or replace function public.delete_library_note(note_id bigint)
returns text language plpgsql security definer set search_path = public as $$
begin
  update public.library_notes set hidden = true, seen = true, body = '' where id = note_id and auth.uid() in (owner, author) and not hidden;
  return case when found then 'ok' else 'not_found' end;
end $$;

revoke all on function public.friend_library(uuid), public.leave_note(uuid, text, text), public.my_library_notes(),
  public.mark_note_seen(bigint), public.delete_library_note(bigint) from public, anon;
grant execute on function public.friend_library(uuid), public.leave_note(uuid, text, text), public.my_library_notes(),
  public.mark_note_seen(bigint), public.delete_library_note(bigint) to authenticated;
