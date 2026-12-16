-- Záložka: odporúčania kníh priamo v appke (kamarátka ich uvidí po prihlásení).
-- Supabase → SQL Editor → New query → vlož celý tento text → Run. Stačí raz.

create table if not exists public.recommendations (
  id bigint generated always as identity primary key,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  from_name text not null default '',
  book jsonb not null,
  note text not null default '',
  status text not null default 'new' check (status in ('new', 'added', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists recommendations_to_user on public.recommendations (to_user, status);
alter table public.recommendations enable row level security;

-- Vidíš iba odporúčania, ktoré si poslala alebo dostala.
drop policy if exists "rec - select own" on public.recommendations;
create policy "rec - select own" on public.recommendations for select to authenticated
  using (auth.uid() = to_user or auth.uid() = from_user);
-- Odpovedať (pridať / odmietnuť) môže iba tá, ktorej prišlo.
drop policy if exists "rec - update received" on public.recommendations;
create policy "rec - update received" on public.recommendations for update to authenticated
  using (auth.uid() = to_user) with check (auth.uid() = to_user);
grant select, update (status) on public.recommendations to authenticated;

-- Poslanie odporúčania podľa e-mailu kamarátky. E-maily ostatných appka nikdy nevidí.
create or replace function public.send_recommendation(to_email text, from_name text, book jsonb, note text)
returns text language plpgsql security definer set search_path = public, auth as $$
declare target uuid;
begin
  if auth.uid() is null then return 'not_logged_in'; end if;
  select id into target from auth.users where lower(email) = lower(trim(to_email)) limit 1;
  if target is null then return 'no_account'; end if;
  if target = auth.uid() then return 'self'; end if;
  if (select count(*) from public.recommendations where from_user = auth.uid() and created_at > now() - interval '1 day') >= 50 then
    return 'too_many';
  end if;
  insert into public.recommendations (from_user, to_user, from_name, book, note)
  values (auth.uid(), target, left(coalesce(from_name, ''), 40), book, left(coalesce(note, ''), 300));
  return 'ok';
end $$;
revoke all on function public.send_recommendation(text, text, jsonb, text) from public, anon;
grant execute on function public.send_recommendation(text, text, jsonb, text) to authenticated;
