-- Záložka: databáza pre prihlásené používateľky.
-- Supabase → SQL Editor → New query → vlož celý tento text → Run.

create table if not exists public.reading_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.reading_data enable row level security;

-- Každá vidí a mení iba svoje vlastné knihy.
create policy "own data - select" on public.reading_data for select using (auth.uid() = user_id);
create policy "own data - insert" on public.reading_data for insert with check (auth.uid() = user_id);
create policy "own data - update" on public.reading_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own data - delete" on public.reading_data for delete using (auth.uid() = user_id);

-- Prístup pre prihlásené používateľky (nové Supabase projekty ho samy nedávajú).
grant select, insert, update, delete on public.reading_data to authenticated;
