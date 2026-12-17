-- Záložka: chat medzi priateľkami (správy naživo).
-- Najprv musí byť spustený priatelia.sql.
-- Supabase → SQL Editor → New query → vlož celý tento text → Run. Stačí raz.
-- Bezpečné spustiť aj opakovane.

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender uuid not null references auth.users(id) on delete cascade,
  recipient uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender <> recipient)
);
create index if not exists messages_pair on public.messages (least(sender, recipient), greatest(sender, recipient), created_at desc);
create index if not exists messages_unread on public.messages (recipient) where read_at is null;

alter table public.messages enable row level security;
-- Čítať môžeš len správy, ktoré si poslala alebo ktoré prišli tebe.
-- (Toto pravidlo používa aj živé doručovanie správ.)
drop policy if exists "messages - own" on public.messages;
create policy "messages - own" on public.messages for select to authenticated
  using (auth.uid() = sender or auth.uid() = recipient);
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

-- Poslať správu. Ide to len prijatej priateľke.
create or replace function public.send_message(to_user uuid, msg text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.messages; t text := btrim(coalesce(msg, ''));
begin
  if auth.uid() is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  if t = '' then return jsonb_build_object('error', 'empty'); end if;
  if char_length(t) > 2000 then return jsonb_build_object('error', 'too_long'); end if;
  if not public.are_friends(auth.uid(), to_user) then return jsonb_build_object('error', 'not_friends'); end if;
  if (select count(*) from public.messages where sender = auth.uid() and created_at > now() - interval '1 minute') >= 30 then
    return jsonb_build_object('error', 'too_fast');
  end if;
  insert into public.messages (sender, recipient, body) values (auth.uid(), to_user, t) returning * into m;
  return to_jsonb(m);
end $$;

-- Správy v rozhovore s priateľkou (najnovšie; staršie cez before_id).
create or replace function public.chat_messages(friend uuid, before_id bigint default null, max_rows int default 60)
returns setof public.messages language sql stable security definer set search_path = public as $$
  select * from (
    select * from public.messages
    where ((sender = auth.uid() and recipient = friend) or (sender = friend and recipient = auth.uid()))
      and (before_id is null or id < before_id)
    order by id desc limit least(greatest(coalesce(max_rows, 60), 1), 200)
  ) x order by id;
$$;

-- Označiť správy od priateľky ako prečítané.
create or replace function public.mark_chat_read(friend uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.messages set read_at = now() where recipient = auth.uid() and sender = friend and read_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Prehľad rozhovorov: posledná správa a počet neprečítaných s každou priateľkou.
create or replace function public.my_chats()
returns table (friend uuid, last_body text, last_at timestamptz, last_mine boolean, unread int)
language sql stable security definer set search_path = public as $$
  with mine as (
    select m.*, case when m.sender = auth.uid() then m.recipient else m.sender end as other
    from public.messages m where auth.uid() in (m.sender, m.recipient)
  ), last as (
    select distinct on (other) other, body, created_at, sender = auth.uid() as mine_flag from mine order by other, id desc
  )
  select l.other, left(l.body, 140), l.created_at, l.mine_flag,
    (select count(*)::int from mine u where u.other = l.other and u.recipient = auth.uid() and u.read_at is null)
  from last l
  where public.are_friends(auth.uid(), l.other)
  order by l.created_at desc;
$$;

revoke all on function public.send_message(uuid, text), public.chat_messages(uuid, bigint, int),
  public.mark_chat_read(uuid), public.my_chats() from public, anon;
grant execute on function public.send_message(uuid, text), public.chat_messages(uuid, bigint, int),
  public.mark_chat_read(uuid), public.my_chats() to authenticated;

-- Zapnúť živé doručovanie (Supabase Realtime) pre tabuľku správ.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
