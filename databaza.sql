-- Záložka: spoločná databáza kníh.
-- Keď niekto pridá knihu ručne, nahrá vlastnú obálku alebo navrhne opravu údajov, uloží sa NÁVRH.
-- Všetkým sa kniha zobrazí až po tom, čo ju schváli administrátorka (obrazovka „Návrhy kníh“ v appke).
--
-- Supabase → SQL Editor → New query → vlož celý tento text → Run. Stačí raz, bezpečné spustiť aj opakovane.
-- POTOM spusti ešte jeden riadok, ktorý ťa urobí administrátorkou (e-mail, ktorým sa prihlasuješ do Záložky):
--   insert into public.admins (user_id) select id from auth.users where lower(email) = lower('tvoj@email.sk') on conflict do nothing;
-- Administrátorku spoznáva databáza podľa tohto zoznamu, nie prehliadač, takže sa to nedá obísť.

-- Bez diakritiky a malými písmenami, aby „Cervena“ našlo aj „Červená“.
create or replace function public.zalozka_fold(s text)
returns text language sql immutable parallel safe as $$
  select translate(lower(coalesce(s, '')),
    'áäčďéěíĺľňóôŕřšťúůýžöüőűłńśźżęąçàèìòùñâêîûœøåæđðßãõïğşșțćāēīōū',
    'aacdeeillnoorrstuuyzououlnszzeacaeiounaeiuooaaddsaoigsstcaeiou');
$$;

-- Administrátorky (len ty). Appka do tejto tabuľky nevidí ani nezapisuje.
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Schválené knihy, ktoré vidia všetky vo vyhľadávaní.
create table if not exists public.catalog_books (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 300),
  authors text[] not null default '{}',
  pages int not null default 0 check (pages between 0 and 20000),
  year text not null default '' check (char_length(year) <= 10),
  isbn text not null default '' check (isbn ~ '^([0-9]{9}[0-9X]|97[89][0-9]{10})?$'),
  lang text not null default '' check (lang in ('', 'sk', 'cs', 'en', 'de', 'pl', 'hu', 'other')),
  cover_url text not null default '' check (char_length(cover_url) <= 600),
  ext_keys text[] not null default '{}',   -- knihy z Google/knižníc/ručné, ktoré tento záznam opravuje
  search text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- pôvodný (napr. anglický) názov, aby sa slovenské vydanie našlo aj podľa neho
alter table public.catalog_books add column if not exists orig_title text not null default '';
create index if not exists catalog_books_isbn on public.catalog_books (isbn) where isbn <> '';
create index if not exists catalog_books_keys on public.catalog_books using gin (ext_keys);
alter table public.catalog_books enable row level security;
revoke all on public.catalog_books from anon, authenticated;

create or replace function public.catalog_books_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.search := public.zalozka_fold(new.title || ' ' || coalesce(new.orig_title, '') || ' ' || array_to_string(new.authors, ' '));
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists catalog_books_touch on public.catalog_books;
create trigger catalog_books_touch before insert or update on public.catalog_books
  for each row execute function public.catalog_books_touch();

-- Návrhy od používateliek. Čakajú na schválenie.
create table if not exists public.book_suggestions (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('new', 'fix')),
  catalog_id bigint references public.catalog_books(id) on delete set null,
  source_key text not null default '',
  title text not null,
  authors text[] not null default '{}',
  pages int not null default 0,
  year text not null default '',
  isbn text not null default '',
  lang text not null default '',
  cover_path text not null default '',   -- fotka v súkromnom úložisku navrhy-obalok
  cover_url text not null default '',    -- alebo obálka z internetu
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);
create index if not exists book_suggestions_pending on public.book_suggestions (created_at) where status = 'pending';
create index if not exists book_suggestions_user on public.book_suggestions (user_id, created_at);
alter table public.book_suggestions enable row level security;
revoke all on public.book_suggestions from anon, authenticated;

-- Úložisko obálok: návrhy sú súkromné (vidí ich autorka návrhu a administrátorka),
-- schválené obálky sú verejné. Max. 500 kB na obrázok (appka ich zmenšuje na ~40 kB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('navrhy-obalok', 'navrhy-obalok', false, 512000, array['image/jpeg', 'image/webp', 'image/png']),
  ('obalky', 'obalky', true, 512000, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "navrhy-obalok: nahrat vlastne" on storage.objects;
create policy "navrhy-obalok: nahrat vlastne" on storage.objects for insert to authenticated
  with check (bucket_id = 'navrhy-obalok' and (storage.foldername(name))[1] = auth.uid()::text
    and (select count(*) from storage.objects o where o.bucket_id = 'navrhy-obalok'
         and (storage.foldername(o.name))[1] = auth.uid()::text and o.created_at > now() - interval '1 day') < 30);
drop policy if exists "navrhy-obalok: citat vlastne alebo admin" on storage.objects;
create policy "navrhy-obalok: citat vlastne alebo admin" on storage.objects for select to authenticated
  using (bucket_id = 'navrhy-obalok' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "navrhy-obalok: admin maze" on storage.objects;
create policy "navrhy-obalok: admin maze" on storage.objects for delete to authenticated
  using (bucket_id = 'navrhy-obalok' and public.is_admin());
drop policy if exists "obalky: admin nahrava" on storage.objects;
create policy "obalky: admin nahrava" on storage.objects for insert to authenticated
  with check (bucket_id = 'obalky' and public.is_admin());
drop policy if exists "obalky: admin cita" on storage.objects;
create policy "obalky: admin cita" on storage.objects for select to authenticated
  using (bucket_id = 'obalky' and public.is_admin());
drop policy if exists "obalky: admin maze" on storage.objects;
create policy "obalky: admin maze" on storage.objects for delete to authenticated
  using (bucket_id = 'obalky' and public.is_admin());

-- Pomocná: vyčistí údaje knihy z appky (jsonb) na bezpečné hodnoty.
create or replace function public.catalog_clean(b jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare isbn text; lang text; au text[]; cover text;
begin
  isbn := upper(regexp_replace(coalesce(b->>'isbn', ''), '[^0-9Xx]', '', 'g'));
  if not (isbn ~ '^([0-9]{9}[0-9X]|97[89][0-9]{10})$') then isbn := ''; end if;
  lang := coalesce(b->>'lang', '');
  if lang not in ('', 'sk', 'cs', 'en', 'de', 'pl', 'hu') then lang := 'other'; end if;
  select coalesce(array_agg(left(trim(a), 120)) filter (where trim(a) <> ''), '{}') into au
    from (select jsonb_array_elements_text(case when jsonb_typeof(b->'authors') = 'array' then b->'authors' else '[]'::jsonb end) a limit 6) x;
  cover := coalesce(b->>'cover_url', '');
  if cover !~ '^https://[^\s"''<>]+$' or char_length(cover) > 600 then cover := ''; end if;
  return jsonb_build_object(
    'title', left(trim(regexp_replace(coalesce(b->>'title', ''), '\s+', ' ', 'g')), 300),
    'authors', to_jsonb(au),
    'pages', greatest(0, least(20000, coalesce(nullif(regexp_replace(coalesce(b->>'pages', ''), '[^0-9]', '', 'g'), '')::bigint, 0)))::int,
    'year', left(regexp_replace(coalesce(b->>'year', ''), '[^0-9]', '', 'g'), 4),
    'isbn', isbn, 'lang', lang, 'cover_url', cover);
end $$;

-- Hľadanie v schválených knihách (podľa slov v názve a mene autora alebo podľa ISBN).
drop function if exists public.search_catalog(text);
create function public.search_catalog(q text)
returns table (id bigint, title text, authors text[], pages int, year text, isbn text, lang text, cover_url text, ext_keys text[], orig_title text)
language plpgsql stable security definer set search_path = public as $$
declare c text; words text[]; whole text[]; flat text;
begin
  c := upper(regexp_replace(coalesce(q, ''), '[^0-9Xx]', '', 'g'));
  if c ~ '^([0-9]{9}[0-9X]|97[89][0-9]{10})$' and char_length(regexp_replace(q, '[\s-]', '', 'g')) = char_length(c) then
    return query select b.id, b.title, b.authors, b.pages, b.year, b.isbn, b.lang, b.cover_url, b.ext_keys, b.orig_title
      from public.catalog_books b where b.isbn = c limit 10;
    return;
  end if;
  select array_agg(left(w, greatest(3, least(5, char_length(w) - 1)))) into words
    from (select w from regexp_split_to_table(public.zalozka_fold(left(q, 200)), '[^a-z0-9]+') w where char_length(w) > 1 limit 8) x;
  if words is null then return; end if;
  flat := trim(public.zalozka_fold(left(q, 200)));
  select array_agg(w) into whole from (select w from regexp_split_to_table(flat, '[^a-z0-9]+') w where char_length(w) > 1 limit 8) x;
  return query select b.id, b.title, b.authors, b.pages, b.year, b.isbn, b.lang, b.cover_url, b.ext_keys, b.orig_title
    from public.catalog_books b
    where (select bool_and(strpos(b.search, w) > 0) from unnest(words) w)
    -- najprv presná zhoda, potom čo najviac celých slov, slovenské vydania a kratšie názvy
    order by (strpos(b.search, flat) > 0) desc,
      (select count(*) from unnest(whole) w where strpos(' ' || b.search, ' ' || w) > 0) desc,
      (b.lang = 'sk') desc, char_length(b.search), b.updated_at desc
    limit 30;
end $$;

-- Poslať návrh: nová kniha (kind 'new') alebo oprava (kind 'fix', s catalog_id alebo source_key knihy z internetu).
create or replace function public.suggest_book(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare c jsonb; v_kind text; cat bigint; skey text; path text; v_note text; existing bigint;
begin
  if auth.uid() is null then return 'not_logged_in'; end if;
  c := public.catalog_clean(p);
  if c->>'title' = '' then return 'no_title'; end if;
  v_kind := case when p->>'kind' = 'fix' then 'fix' else 'new' end;
  cat := case when coalesce(p->>'catalog_id', '') ~ '^[0-9]{1,15}$' then (p->>'catalog_id')::bigint end;
  if cat is not null and not exists (select 1 from public.catalog_books where id = cat) then cat := null; end if;
  skey := left(coalesce(p->>'source_key', ''), 160);
  path := coalesce(p->>'cover_path', '');
  -- fotka musí byť v priečinku tej, ktorá návrh posiela
  if path <> '' and (path !~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' or split_part(path, '/', 1) <> auth.uid()::text) then path := ''; end if;
  v_note := left(coalesce(p->>'note', ''), 500);
  if (select count(*) from public.book_suggestions where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    return 'too_many';
  end if;
  -- ten istý návrh ešte čaká: iba ho prepíšeme novšími údajmi
  select s.id into existing from public.book_suggestions s
    where s.user_id = auth.uid() and s.status = 'pending' and s.source_key <> '' and s.source_key = skey limit 1;
  if existing is not null then
    update public.book_suggestions set kind = v_kind, catalog_id = coalesce(cat, catalog_id), title = c->>'title',
      authors = array(select jsonb_array_elements_text(c->'authors')), pages = (c->>'pages')::int, year = c->>'year',
      isbn = c->>'isbn', lang = c->>'lang', cover_path = case when path <> '' then path else cover_path end,
      cover_url = case when c->>'cover_url' <> '' then c->>'cover_url' else cover_url end, note = v_note, created_at = now()
    where id = existing;
    return 'updated';
  end if;
  insert into public.book_suggestions (user_id, kind, catalog_id, source_key, title, authors, pages, year, isbn, lang, cover_path, cover_url, note)
  values (auth.uid(), v_kind, cat, skey, c->>'title', array(select jsonb_array_elements_text(c->'authors')), (c->>'pages')::int,
    c->>'year', c->>'isbn', c->>'lang', path, c->>'cover_url', v_note);
  return 'ok';
end $$;

-- Moje návrhy (aby som videla, či čakajú alebo boli schválené).
create or replace function public.my_suggestions()
returns table (id bigint, kind text, title text, status text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.kind, s.title, s.status, s.created_at from public.book_suggestions s
  where s.user_id = auth.uid() order by s.created_at desc limit 50;
$$;

/* ---------- len pre administrátorku ---------- */

create or replace function public.admin_suggestions()
returns table (id bigint, kind text, catalog_id bigint, source_key text, title text, authors text[], pages int, year text, isbn text, lang text,
  cover_path text, cover_url text, note text, created_at timestamptz, by_name text, by_email text, current jsonb, same_isbn bigint)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select s.id, s.kind, s.catalog_id, s.source_key, s.title, s.authors, s.pages, s.year, s.isbn, s.lang,
      s.cover_path, s.cover_url, s.note, s.created_at, coalesce(p.name, ''), coalesce(u.email::text, ''),
      case when cb.id is not null then jsonb_build_object('title', cb.title, 'authors', cb.authors, 'pages', cb.pages, 'year', cb.year,
        'isbn', cb.isbn, 'lang', cb.lang, 'cover_url', cb.cover_url) end,
      (select b2.id from public.catalog_books b2 where s.catalog_id is null and s.isbn <> '' and b2.isbn = s.isbn limit 1)
    from public.book_suggestions s
    left join public.catalog_books cb on cb.id = s.catalog_id
    left join auth.users u on u.id = s.user_id
    left join public.profiles p on p.user_id = s.user_id
    where s.status = 'pending'
    order by s.created_at;
end $$;

-- Schváliť (s úpravami, ktoré urobila administrátorka) alebo zamietnuť návrh.
-- p_book: title, authors, pages, year, isbn, lang, cover_url (cover_url už je verejná adresa obálky alebo prázdne)
create or replace function public.admin_review(p_id bigint, p_approve boolean, p_book jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.book_suggestions; c jsonb; target bigint; keys text[];
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into s from public.book_suggestions where id = p_id and status = 'pending' for update;
  if not found then return jsonb_build_object('result', 'not_found'); end if;
  if not p_approve then
    update public.book_suggestions set status = 'rejected', reviewed_at = now(), reviewed_by = auth.uid() where id = p_id;
    return jsonb_build_object('result', 'rejected');
  end if;
  c := public.catalog_clean(p_book);
  if c->>'title' = '' then return jsonb_build_object('result', 'no_title'); end if;
  keys := case when s.source_key <> '' then array[s.source_key] else '{}' end;
  target := s.catalog_id;
  if target is null and c->>'isbn' <> '' then select id into target from public.catalog_books where isbn = c->>'isbn' limit 1; end if;
  if target is null and s.source_key <> '' then select id into target from public.catalog_books where ext_keys @> keys limit 1; end if;
  if target is null then
    insert into public.catalog_books (title, authors, pages, year, isbn, lang, cover_url, ext_keys, created_by, approved_by)
    values (c->>'title', array(select jsonb_array_elements_text(c->'authors')), (c->>'pages')::int, c->>'year', c->>'isbn', c->>'lang',
      c->>'cover_url', keys, s.user_id, auth.uid())
    returning id into target;
  else
    update public.catalog_books set title = c->>'title', authors = array(select jsonb_array_elements_text(c->'authors')),
      pages = (c->>'pages')::int, year = c->>'year', isbn = c->>'isbn', lang = c->>'lang',
      cover_url = case when c->>'cover_url' <> '' then c->>'cover_url' else cover_url end,
      ext_keys = array(select distinct k from unnest(ext_keys || keys) k), approved_by = auth.uid()
    where id = target;
  end if;
  update public.book_suggestions set status = 'approved', catalog_id = target, reviewed_at = now(), reviewed_by = auth.uid() where id = p_id;
  return jsonb_build_object('result', 'approved', 'id', target);
end $$;

-- Prehľad schválených kníh (najnovšie, alebo podľa hľadania).
create or replace function public.admin_catalog(q text default '')
returns table (id bigint, title text, authors text[], pages int, year text, isbn text, lang text, cover_url text, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if coalesce(trim(q), '') = '' then
    return query select b.id, b.title, b.authors, b.pages, b.year, b.isbn, b.lang, b.cover_url, b.updated_at
      from public.catalog_books b order by b.updated_at desc limit 60;
  else
    return query select b.id, b.title, b.authors, b.pages, b.year, b.isbn, b.lang, b.cover_url, b.updated_at
      from public.catalog_books b
      where b.search like '%' || public.zalozka_fold(trim(q)) || '%' or b.isbn = upper(regexp_replace(q, '[^0-9Xx]', '', 'g'))
      order by b.updated_at desc limit 60;
  end if;
end $$;

create or replace function public.admin_save_book(p_id bigint, p_book jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare c jsonb;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  c := public.catalog_clean(p_book);
  if c->>'title' = '' then return 'no_title'; end if;
  update public.catalog_books set title = c->>'title', authors = array(select jsonb_array_elements_text(c->'authors')),
    pages = (c->>'pages')::int, year = c->>'year', isbn = c->>'isbn', lang = c->>'lang', cover_url = c->>'cover_url', approved_by = auth.uid()
  where id = p_id;
  return case when found then 'ok' else 'not_found' end;
end $$;

create or replace function public.admin_delete_book(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from public.catalog_books where id = p_id;
  return case when found then 'ok' else 'not_found' end;
end $$;

revoke all on function public.is_admin(), public.search_catalog(text), public.suggest_book(jsonb), public.my_suggestions(),
  public.admin_suggestions(), public.admin_review(bigint, boolean, jsonb), public.admin_catalog(text),
  public.admin_save_book(bigint, jsonb), public.admin_delete_book(bigint), public.catalog_clean(jsonb) from public, anon;
grant execute on function public.is_admin(), public.search_catalog(text), public.suggest_book(jsonb), public.my_suggestions(),
  public.admin_suggestions(), public.admin_review(bigint, boolean, jsonb), public.admin_catalog(text),
  public.admin_save_book(bigint, jsonb), public.admin_delete_book(bigint) to authenticated;
