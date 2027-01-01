-- Moja polička: všetko, čo treba pred verejným spustením.
-- Zmazanie účtu, nahlasovanie a blokovanie, automatické zálohy.
-- Najprv musia byť spustené: supabase.sql, odporucania.sql, statistiky.sql, priatelia.sql, chat.sql, databaza.sql, kredity.sql, navsteva.sql.
-- Supabase → SQL Editor → New query → vlož celý tento text → Run. Stačí raz, bezpečné spustiť aj opakovane.

/* ========== 1. zálohy ========== */

create table if not exists public.app_meta (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_meta enable row level security;
revoke all on public.app_meta from anon, authenticated;

create or replace function public.book_count(d jsonb)
returns int language sql immutable as $$
  select case when jsonb_typeof(d->'books') = 'array' then jsonb_array_length(d->'books') else 0 end;
$$;
revoke all on function public.book_count(jsonb) from public, anon, authenticated;

-- Staršie verzie knižnice. Zmažú sa spolu s účtom.
create table if not exists public.reading_backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  data_updated_at timestamptz not null,   -- z ktorej chvíle je táto verzia
  made_at timestamptz not null default now()
);
create index if not exists reading_backups_user on public.reading_backups (user_id, id desc);
alter table public.reading_backups enable row level security;
revoke all on public.reading_backups from anon, authenticated;

-- Poistka: keď z knižnice naraz zmizne viac ako polovica kníh, predošlá verzia sa odloží hneď.
create or replace function public.reading_data_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.book_count(old.data) >= 3 and public.book_count(new.data) * 2 < public.book_count(old.data)
     and not exists (select 1 from public.reading_backups where user_id = old.user_id and made_at > now() - interval '1 hour') then
    insert into public.reading_backups (user_id, data, data_updated_at) values (old.user_id, old.data, old.updated_at);
  end if;
  return new;
end $$;
revoke all on function public.reading_data_guard() from public, anon, authenticated;
drop trigger if exists reading_data_guard on public.reading_data;
create trigger reading_data_guard before update on public.reading_data for each row execute function public.reading_data_guard();

-- Nočná údržba: odloží zmenené knižnice a zmaže, čo už netreba.
create or replace function public.zalozka_nightly()
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.reading_backups (user_id, data, data_updated_at)
  select r.user_id, r.data, r.updated_at from public.reading_data r
  where public.book_count(r.data) > 0
    and not exists (select 1 from public.reading_backups b where b.user_id = r.user_id and b.data_updated_at >= r.updated_at);
  -- najviac 3 týždne dozadu: 14 posledných verzií a k tomu posledná z každého týždňa; 2 najnovšie ostanú vždy
  -- (keď databáza prerastie 300 MB z 500 MB zadarmo, ostanú len 2 posledné)
  delete from public.reading_backups b using (
    select id, row_number() over (partition by user_id order by id desc) as rn,
      row_number() over (partition by user_id, date_trunc('week', made_at) order by id desc) as wn, made_at
    from public.reading_backups) x
  where x.id = b.id and x.rn > 2
    and (pg_database_size(current_database()) > 300 * 1024 * 1024
      or x.made_at < now() - interval '21 days' or (x.rn > 14 and x.wn > 1));
  delete from public.visits where created_at < now() - interval '12 months';
  delete from public.content_reports where status = 'done' and resolved_at < now() - interval '6 months';
  insert into public.app_meta (key, value) values ('nightly', 'ok') on conflict (key) do update set updated_at = now();
end $$;
revoke all on function public.zalozka_nightly() from public, anon, authenticated;

-- Moje staršie verzie (Nastavenia → Záloha).
create or replace function public.my_backups()
returns table (id bigint, data_at timestamptz, books int)
language sql stable security definer set search_path = public as $$
  select b.id, b.data_updated_at, public.book_count(b.data) from public.reading_backups b where b.user_id = auth.uid() order by b.id desc;
$$;
create or replace function public.my_backup(p_id bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select data from public.reading_backups where id = p_id and user_id = auth.uid();
$$;

/* ========== 2. blokovanie ========== */

create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;

create or replace function public.block_user(p_user uuid)
returns text language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then return 'not_logged_in'; end if;
  if p_user is null or p_user = auth.uid() or not exists (select 1 from auth.users where id = p_user) then return 'not_found'; end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
  delete from public.friendships where (requester = auth.uid() and addressee = p_user) or (requester = p_user and addressee = auth.uid());
  update public.recommendations set status = 'dismissed' where to_user = auth.uid() and from_user = p_user and status = 'new';
  return 'ok';
end $$;

create or replace function public.unblock_user(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  delete from public.blocks where blocker = auth.uid() and blocked = p_user;
  return case when found then 'ok' else 'not_found' end;
end $$;

create or replace function public.my_blocks()
returns table (blocked uuid, name text, created_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  select b.blocked, coalesce(nullif(p.name, ''), split_part(u.email::text, '@', 1)), b.created_at
  from public.blocks b join auth.users u on u.id = b.blocked left join public.profiles p on p.user_id = b.blocked
  where b.blocker = auth.uid() order by b.created_at desc;
$$;

/* ========== 3. nahlasovanie ========== */

-- Komu správkyňa pozastavila písanie ostatným.
create table if not exists public.muted_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null default '',
  created_at timestamptz not null default now()
);
alter table public.muted_users enable row level security;
revoke all on public.muted_users from anon, authenticated;

-- Text sa odloží v podobe, v akej bol nahlásený. Správkyňa vidí len nahlásený text, nie celý rozhovor.
create table if not exists public.content_reports (
  id bigint generated always as identity primary key,
  reporter uuid references auth.users(id) on delete set null,
  reported uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('message', 'note', 'rec')),
  content_id bigint not null,
  body text not null default '',
  content_at timestamptz,
  reason text not null check (reason in ('harassment', 'threat', 'sexual', 'spam', 'illegal', 'other')),
  note text not null default '',
  status text not null default 'open' check (status in ('open', 'done')),
  action text not null default '' check (action in ('', 'none', 'delete', 'mute')),
  reply text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists content_reports_once on public.content_reports (reporter, kind, content_id);
create index if not exists content_reports_open on public.content_reports (created_at) where status = 'open';
alter table public.content_reports enable row level security;
revoke all on public.content_reports from anon, authenticated;

-- Nahlásiť môžeš len to, čo prišlo tebe: správu v chate, odkaz v knižnici alebo text pri odporúčaní.
create or replace function public.report_content(p_kind text, p_id bigint, p_reason text, p_note text default '')
returns text language plpgsql security definer set search_path = public as $$
declare who uuid; txt text; at timestamptz;
begin
  if auth.uid() is null then return 'not_logged_in'; end if;
  if coalesce(p_reason, '') not in ('harassment', 'threat', 'sexual', 'spam', 'illegal', 'other') then return 'bad_reason'; end if;
  if p_kind = 'message' then
    select sender, body, created_at into who, txt, at from public.messages where id = p_id and recipient = auth.uid();
  elsif p_kind = 'note' then
    select author, body, created_at into who, txt, at from public.library_notes where id = p_id and owner = auth.uid() and not hidden;
  elsif p_kind = 'rec' then
    select from_user, concat_ws(' · ', nullif(note, ''), book->>'t', book->>'title'), created_at into who, txt, at
      from public.recommendations where id = p_id and to_user = auth.uid();
  end if;
  if who is null then return 'not_found'; end if;
  if exists (select 1 from public.content_reports where reporter = auth.uid() and kind = p_kind and content_id = p_id) then return 'already'; end if;
  if (select count(*) from public.content_reports where reporter = auth.uid() and created_at > now() - interval '1 day') >= 20 then return 'too_many'; end if;
  insert into public.content_reports (reporter, reported, kind, content_id, body, content_at, reason, note)
  values (auth.uid(), who, p_kind, p_id, left(coalesce(txt, ''), 2000), at, p_reason, left(btrim(coalesce(p_note, '')), 500))
  on conflict do nothing;
  return 'ok';
end $$;

create or replace function public.my_reports()
returns table (id bigint, kind text, body text, status text, action text, reply text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.kind, left(r.body, 80), r.status, r.action, case when r.action = 'none' then r.reply else '' end, r.created_at
  from public.content_reports r where r.reporter = auth.uid() order by r.id desc limit 20;
$$;

-- Mám pozastavené písanie? (dôvod, inak null)
create or replace function public.my_mute()
returns text language sql stable security definer set search_path = public as $$
  select reason from public.muted_users where user_id = auth.uid();
$$;

-- Zablokovaná už nepošle žiadosť ani odporúčanie (nedozvie sa o tom) a komu je pozastavené písanie, tá nepíše nikomu.
create or replace function public.contact_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid; b uuid;
begin
  case tg_table_name
    when 'friendships' then a := new.requester; b := new.addressee;
    when 'recommendations' then a := new.from_user; b := new.to_user;
    when 'library_notes' then a := new.author; b := new.owner;
    else a := new.sender; b := new.recipient;
  end case;
  -- správa databázy (obnova zo zálohy) nie je písanie
  if auth.uid() is distinct from a then return new; end if;
  if exists (select 1 from public.muted_users where user_id = a) then raise exception 'zalozka_muted'; end if;
  if exists (select 1 from public.blocks where blocker = b and blocked = a) then return null; end if;
  if tg_table_name = 'friendships' then delete from public.blocks where blocker = a and blocked = b; end if;
  return new;
end $$;
revoke all on function public.contact_guard() from public, anon, authenticated;
drop trigger if exists contact_guard on public.friendships;
create trigger contact_guard before insert on public.friendships for each row execute function public.contact_guard();
drop trigger if exists contact_guard on public.recommendations;
create trigger contact_guard before insert on public.recommendations for each row execute function public.contact_guard();
drop trigger if exists contact_guard on public.library_notes;
create trigger contact_guard before insert on public.library_notes for each row execute function public.contact_guard();
drop trigger if exists contact_guard on public.messages;
create trigger contact_guard before insert on public.messages for each row execute function public.contact_guard();

/* ========== 4. zmazanie účtu ========== */

-- Vlastné fotky k návrhom si môže zmazať aj autorka (appka to robí pri mazaní účtu).
drop policy if exists "navrhy-obalok: mazat vlastne" on storage.objects;
create policy "navrhy-obalok: mazat vlastne" on storage.objects for delete to authenticated
  using (bucket_id = 'navrhy-obalok' and (storage.foldername(name))[1] = auth.uid()::text);

-- Zmaže prihlásenú používateľku a všetko jej: knihy, zálohy, správy, priateľstvá, odkazy, kredity.
-- Schválené knihy v spoločnej databáze ostanú, ale už bez väzby na ňu.
create or replace function public.delete_my_account()
returns text language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'not_logged_in'; end if;
  if public.is_admin() then return 'admin'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'navrhy-obalok' and split_part(name, '/', 1) = me::text) then return 'has_files'; end if;
  delete from public.visits where user_id = me;
  delete from public.book_suggestions where user_id = me and status <> 'approved';
  update public.book_suggestions set note = '', cover_path = '' where user_id = me;
  delete from auth.users where id = me;
  return 'ok';
end $$;

/* ========== 5. len pre správkyňu ========== */

create or replace function public.admin_reports()
returns table (id bigint, kind text, body text, content_at timestamptz, reason text, note text, status text, action text, reply text, created_at timestamptz,
  reported uuid, reported_name text, reported_email text, reporter_name text, reporter_email text, reports_total int, muted boolean)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select r.id, r.kind, r.body, r.content_at, r.reason, r.note, r.status, r.action, r.reply, r.created_at,
      r.reported, coalesce(p1.name, ''), coalesce(u1.email::text, ''), coalesce(p2.name, ''), coalesce(u2.email::text, ''),
      (select count(*)::int from public.content_reports x where x.reported = r.reported),
      exists (select 1 from public.muted_users m where m.user_id = r.reported)
    from public.content_reports r
    left join auth.users u1 on u1.id = r.reported left join public.profiles p1 on p1.user_id = r.reported
    left join auth.users u2 on u2.id = r.reporter left join public.profiles p2 on p2.user_id = r.reporter
    order by (r.status = 'open') desc, case when r.status = 'open' then r.id else -r.id end limit 100;
end $$;

-- none = nič sa nestalo, delete = zmazať text, mute = zmazať text a pozastaviť písanie.
create or replace function public.admin_resolve_report(p_id bigint, p_action text, p_reply text default '')
returns text language plpgsql security definer set search_path = public as $$
declare r public.content_reports; t text := left(btrim(coalesce(p_reply, '')), 500);
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if coalesce(p_action, '') not in ('none', 'delete', 'mute') then return 'bad_action'; end if;
  select * into r from public.content_reports where id = p_id and status = 'open' for update;
  if not found then return 'not_found'; end if;
  if p_action = 'mute' and t = '' then return 'no_reason'; end if;
  if p_action = 'mute' and exists (select 1 from public.admins where user_id = r.reported) then return 'is_admin'; end if;
  if p_action in ('delete', 'mute') then
    if r.kind = 'message' then delete from public.messages where id = r.content_id;
    elsif r.kind = 'note' then update public.library_notes set body = '', hidden = true, seen = true where id = r.content_id;
    else update public.recommendations set note = '', status = 'dismissed' where id = r.content_id; end if;
  end if;
  if p_action = 'mute' then
    insert into public.muted_users (user_id, reason) values (r.reported, t) on conflict (user_id) do update set reason = excluded.reason;
  end if;
  update public.content_reports set status = 'done', action = p_action, reply = t, resolved_at = now() where id = p_id;
  return 'ok';
end $$;

create or replace function public.admin_unmute(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from public.muted_users where user_id = p_user;
  return case when found then 'ok' else 'not_found' end;
end $$;

create or replace function public.admin_backup_status()
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'db_bytes', pg_database_size(current_database()),
    'nightly_at', (select updated_at from public.app_meta where key = 'nightly'),
    'download_at', (select updated_at from public.app_meta where key = 'download'));
end $$;

-- Záloha na stiahnutie, po častiach. Súkromné správy, odkazy a nahlásenia v nej zámerne nie sú.
create or replace function public.admin_backup_users(p_after uuid default null, p_n int default 10)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email,
      'data', (select data from public.reading_data where user_id = u.id),
      'profile', (select jsonb_build_object('name', name, 'share', share) from public.profiles where user_id = u.id),
      'pending', (select pending from public.credit_wallet where user_id = u.id),
      'credit_books', (select jsonb_agg(to_jsonb(c) - 'user_id') from public.credit_books c where c.user_id = u.id),
      'credit_days', (select jsonb_agg(to_jsonb(c) - 'user_id') from public.credit_days c where c.user_id = u.id),
      'ledger', (select jsonb_agg(to_jsonb(c) - 'user_id' - 'id' order by c.id) from public.credit_ledger c where c.user_id = u.id),
      'inventory', (select jsonb_agg(to_jsonb(c) - 'user_id' order by c.id) from public.inventory c where c.user_id = u.id)) order by u.id)
    from (select id, email from auth.users where p_after is null or id > p_after order by id limit least(greatest(p_n, 1), 50)) u), '[]'::jsonb);
end $$;

create or replace function public.admin_backup_shared()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'catalog', coalesce((select jsonb_agg(to_jsonb(c) - 'id' - 'search' - 'created_by' - 'approved_by' order by c.id) from public.catalog_books c), '[]'::jsonb),
    'friendships', coalesce((select jsonb_agg(jsonb_build_object('a', requester, 'b', addressee, 'status', status)) from public.friendships), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('a', blocker, 'b', blocked)) from public.blocks), '[]'::jsonb));
end $$;

create or replace function public.admin_backup_done()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  insert into public.app_meta (key, value) values ('download', 'ok') on conflict (key) do update set updated_at = now();
end $$;

-- Obnova jednej používateľky (podľa e-mailu). Knižnicu, v ktorej už nejaké knihy sú, nikdy neprepíše.
create or replace function public.admin_restore_user(p jsonb)
returns text language plpgsql security definer set search_path = public, auth as $$
declare me uuid; d jsonb := p->'data'; it jsonb; nid bigint; ids jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select id into me from auth.users where lower(email) = lower(p->>'email') limit 1;
  if me is null then return 'no_account'; end if;
  if public.book_count(d) = 0 or coalesce((select public.book_count(data) from public.reading_data where user_id = me), 0) > 0 then return 'skipped'; end if;
  delete from public.credit_books where user_id = me;
  delete from public.credit_days where user_id = me;
  delete from public.credit_wallet where user_id = me;
  delete from public.credit_ledger where user_id = me;
  delete from public.inventory where user_id = me;
  insert into public.credit_books (user_id, book_key, max_page, day, day_start)
    select me, x.book_key, x.max_page, x.day, x.day_start from jsonb_to_recordset(coalesce(nullif(p->'credit_books', 'null'), '[]')) x(book_key text, max_page int, day date, day_start int);
  insert into public.credit_days (user_id, day, pages, finished)
    select me, x.day, x.pages, x.finished from jsonb_to_recordset(coalesce(nullif(p->'credit_days', 'null'), '[]')) x(day date, pages int, finished boolean);
  insert into public.credit_ledger (user_id, day, kind, amount, ref, created_at)
    select me, x.day, x.kind, x.amount, x.ref, x.created_at from jsonb_to_recordset(coalesce(nullif(p->'ledger', 'null'), '[]')) x(day date, kind text, amount int, ref text, created_at timestamptz);
  if p->>'pending' is not null then insert into public.credit_wallet (user_id, pending) values (me, (p->>'pending')::int); end if;
  -- dekorácie dostanú nové čísla, preto ich treba prepísať aj na policiach
  for it in select * from jsonb_array_elements(coalesce(nullif(p->'inventory', 'null'), '[]')) loop
    if exists (select 1 from public.shop_items where id = it->>'item_id') then
      insert into public.inventory (user_id, item_id, bought_at) values (me, it->>'item_id', (it->>'bought_at')::timestamptz) returning id into nid;
      ids := ids || jsonb_build_object(it->>'id', nid);
    end if;
  end loop;
  if jsonb_typeof(d->'decor') = 'array' then
    d := jsonb_set(d, '{decor}', coalesce((select jsonb_agg(jsonb_set(x, '{id}', ids->(x->>'id')) order by n)
      from jsonb_array_elements(d->'decor') with ordinality y(x, n) where ids ? (x->>'id')), '[]'::jsonb));
  end if;
  insert into public.reading_data (user_id, data) values (me, d) on conflict (user_id) do update set data = excluded.data, updated_at = now();
  if jsonb_typeof(p->'profile') = 'object' then
    insert into public.profiles (user_id, name, share) values (me, coalesce(p->'profile'->>'name', ''), coalesce((p->'profile'->>'share')::boolean, true))
    on conflict (user_id) do update set name = excluded.name, share = excluded.share;
  end if;
  return 'ok';
end $$;

-- Obnova spoločných vecí: schválené knihy, priateľstvá a zablokovania, ktoré teraz chýbajú. p.users = [{id, email}] zo zálohy.
create or replace function public.admin_restore_shared(p jsonb)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare c int; f int;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  insert into public.catalog_books (title, authors, pages, year, isbn, lang, cover_url, ext_keys)
    select b->>'title', array(select jsonb_array_elements_text(b->'authors')), (b->>'pages')::int, b->>'year', b->>'isbn', b->>'lang', b->>'cover_url',
      array(select jsonb_array_elements_text(b->'ext_keys'))
    from jsonb_array_elements(coalesce(p->'catalog', '[]')) b
    where not exists (select 1 from public.catalog_books k where (k.isbn <> '' and k.isbn = b->>'isbn') or (k.title = b->>'title' and to_jsonb(k.authors) = b->'authors'));
  get diagnostics c = row_count;
  with u as (select (x->>'id') as old, a.id as new from jsonb_array_elements(coalesce(p->'users', '[]')) x join auth.users a on lower(a.email) = lower(x->>'email'))
  insert into public.blocks (blocker, blocked)
    select a.new, b.new from jsonb_array_elements(coalesce(p->'blocks', '[]')) k join u a on a.old = k->>'a' join u b on b.old = k->>'b' on conflict do nothing;
  with u as (select (x->>'id') as old, a.id as new from jsonb_array_elements(coalesce(p->'users', '[]')) x join auth.users a on lower(a.email) = lower(x->>'email'))
  insert into public.friendships (requester, addressee, status)
    select a.new, b.new, k->>'status' from jsonb_array_elements(coalesce(p->'friendships', '[]')) k join u a on a.old = k->>'a' join u b on b.old = k->>'b'
    where not exists (select 1 from public.blocks z where (z.blocker = a.new and z.blocked = b.new) or (z.blocker = b.new and z.blocked = a.new))
    on conflict do nothing;
  get diagnostics f = row_count;
  return jsonb_build_object('catalog', c, 'friendships', f);
end $$;

/* ========== prístup ========== */
do $$
declare f text;
begin
  foreach f in array array['my_backups()', 'my_backup(bigint)', 'block_user(uuid)', 'unblock_user(uuid)', 'my_blocks()',
    'report_content(text, bigint, text, text)', 'my_reports()', 'my_mute()', 'delete_my_account()',
    'admin_reports()', 'admin_resolve_report(bigint, text, text)', 'admin_unmute(uuid)', 'admin_backup_status()',
    'admin_backup_users(uuid, int)', 'admin_backup_shared()', 'admin_backup_done()', 'admin_restore_user(jsonb)', 'admin_restore_shared(jsonb)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- Prvá záloha hneď, potom každú noc o 2:30 (UTC).
select public.zalozka_nightly();
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('zalozka-nightly', '30 2 * * *', 'select public.zalozka_nightly()');
exception when others then
  raise warning 'Nočné zálohy sa nepodarilo zapnúť (%). Zvyšok funguje. Zapni rozšírenie pg_cron v Database → Extensions a spusti súbor znova.', sqlerrm;
end $$;
