-- Záložka: priateľky (žiadosť o priateľstvo podľa e-mailu, prijatie, čo vidia priateľky).
-- Supabase → SQL Editor → New query → vlož celý tento text → Run. Stačí raz.
-- Bezpečné spustiť aj opakovane.

-- Meno, ktoré uvidia priateľky, a či chceš zdieľať knihy.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  share boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profile - own" on public.profiles;
create policy "profile - own" on public.profiles for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.profiles to authenticated;

-- Priateľstvá: najprv 'pending' (žiadosť), po prijatí 'accepted'.
create table if not exists public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null references auth.users(id) on delete cascade,
  addressee uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
alter table public.friendships enable row level security;
-- Priamy prístup do tabuľky appka nepotrebuje, všetko ide cez funkcie nižšie.
revoke all on public.friendships from anon, authenticated;

-- Je táto osoba moja prijatá priateľka?
create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)));
$$;
revoke all on function public.are_friends(uuid, uuid) from public, anon, authenticated;

-- Poslať žiadosť podľa e-mailu. E-maily ostatných appka nevidí, kým sa nespriatelíte.
create or replace function public.send_friend_request(to_email text)
returns text language plpgsql security definer set search_path = public, auth as $$
declare target uuid; existing public.friendships;
begin
  if auth.uid() is null then return 'not_logged_in'; end if;
  select id into target from auth.users where lower(email) = lower(trim(to_email)) limit 1;
  if target is null then return 'no_account'; end if;
  if target = auth.uid() then return 'self'; end if;
  select * into existing from public.friendships
    where least(requester, addressee) = least(auth.uid(), target) and greatest(requester, addressee) = greatest(auth.uid(), target);
  if found then
    if existing.status = 'accepted' then return 'already_friends'; end if;
    if existing.requester = auth.uid() then return 'already_sent'; end if;
    -- ona už poslala žiadosť tebe: rovno ju prijmem
    update public.friendships set status = 'accepted' where id = existing.id;
    return 'accepted';
  end if;
  if (select count(*) from public.friendships where requester = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    return 'too_many';
  end if;
  insert into public.friendships (requester, addressee) values (auth.uid(), target);
  return 'ok';
end $$;

-- Prijať alebo odmietnuť žiadosť, ktorá prišla tebe.
create or replace function public.answer_friend_request(request_id bigint, accept boolean)
returns text language plpgsql security definer set search_path = public as $$
begin
  if accept then
    update public.friendships set status = 'accepted' where id = request_id and addressee = auth.uid() and status = 'pending';
  else
    delete from public.friendships where id = request_id and addressee = auth.uid() and status = 'pending';
  end if;
  return case when found then 'ok' else 'not_found' end;
end $$;

-- Odobrať priateľku alebo zrušiť žiadosť, ktorú si poslala.
create or replace function public.remove_friend(request_id bigint)
returns text language plpgsql security definer set search_path = public as $$
begin
  delete from public.friendships where id = request_id and (requester = auth.uid() or addressee = auth.uid());
  return case when found then 'ok' else 'not_found' end;
end $$;

-- Zoznam: priateľky, žiadosti pre mňa a žiadosti, ktoré som poslala.
create or replace function public.my_friends()
returns table (id bigint, friend uuid, name text, email text, status text, incoming boolean, created_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  select f.id, o.uid, coalesce(nullif(p.name, ''), ''), u.email::text, f.status, f.addressee = auth.uid(), f.created_at
  from public.friendships f
  cross join lateral (select case when f.requester = auth.uid() then f.addressee else f.requester end as uid) o
  join auth.users u on u.id = o.uid
  left join public.profiles p on p.user_id = o.uid
  where auth.uid() in (f.requester, f.addressee)
  order by f.status desc, f.created_at desc;
$$;

-- Čo uvidí priateľka: rozčítané a prečítané knihy (názov, autor, obálka, strany, hodnotenie, dátumy).
-- Poznámky, recenzie, citáty a polička „Chcem si prečítať“ ostávajú súkromné.
create or replace function public.friend_books(friend uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d jsonb; sh boolean;
begin
  if auth.uid() is null or not public.are_friends(auth.uid(), friend) then return jsonb_build_object('error', 'not_friends'); end if;
  select coalesce(p.share, true) into sh from (select 1) x left join public.profiles p on p.user_id = friend;
  if not sh then return jsonb_build_object('error', 'private'); end if;
  select data into d from public.reading_data where user_id = friend;
  return jsonb_build_object('books', coalesce((
    select jsonb_agg(jsonb_build_object(
      'title', b->'title', 'authors', b->'authors', 'pages', b->'pages', 'currentPage', b->'currentPage',
      'rating', b->'rating', 'shelf', b->'shelf', 'startDate', b->'startDate', 'endDate', b->'endDate',
      'cover', case when length(coalesce(b->>'cover', '')) < 120000 then b->'cover' else '""'::jsonb end))
    from jsonb_array_elements(coalesce(d->'books', '[]'::jsonb)) b
    where b->>'shelf' in ('reading', 'read')), '[]'::jsonb));
end $$;

revoke all on function public.send_friend_request(text), public.answer_friend_request(bigint, boolean), public.remove_friend(bigint),
  public.my_friends(), public.friend_books(uuid) from public, anon;
grant execute on function public.send_friend_request(text), public.answer_friend_request(bigint, boolean), public.remove_friend(bigint),
  public.my_friends(), public.friend_books(uuid) to authenticated;
