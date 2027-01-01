-- Moja polička – kredity za splnenú mesačnú výzvu
-- Spusti v Supabase: SQL Editor → New query → vlož celý súbor → Run. Potrebuje už spustené kredity.sql.
-- Bezpečné spustiť aj opakovane. Novú výzvu pridáš ďalším riadkom v zozname nižšie (id je rovnaké ako v app.js).

create table if not exists public.challenges (
  id text primary key,
  starts date not null,
  ends date not null,
  reward int not null check (reward between 0 and 5000)
);
alter table public.challenges enable row level security;
revoke all on public.challenges from anon, authenticated;

insert into public.challenges (id, starts, ends, reward) values
  ('2027-01', '2027-01-01', '2027-01-31', 150)
on conflict (id) do update set starts = excluded.starts, ends = excluded.ends, reward = excluded.reward;

-- nový druh záznamu v histórii kreditov: 'challenge', každá výzva sa vyplatí najviac raz na účet
alter table public.credit_ledger drop constraint if exists credit_ledger_kind_check;
alter table public.credit_ledger add constraint credit_ledger_kind_check
  check (kind in ('pages', 'finish', 'streak', 'starter', 'buy', 'admin', 'challenge'));
create unique index if not exists credit_ledger_challenge_once on public.credit_ledger (user_id, ref) where kind = 'challenge';

-- Odmena za výzvu. Kniha musí mať v databáze pokrok zapísaný počas výzvy.
-- 7 dní navyše je pre toho, kto dočítal na konci mesiaca a zapísal to neskôr.
create or replace function public.credit_challenge(p_id text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t date := public.credit_today(); c public.challenges; n int; bon jsonb := '[]'::jsonb;
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  select * into c from public.challenges where id = p_id;
  if not found then return jsonb_build_object('error', 'no_challenge'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  if not exists (select 1 from public.credit_ledger where user_id = uid and kind = 'challenge' and ref = p_id) then
    if t < c.starts or not exists (select 1 from public.credit_books
        where user_id = uid and book_key = p_key and day between c.starts and c.ends + 7) then
      return jsonb_build_object('error', 'not_finished');
    end if;
    insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, t, 'challenge', c.reward, p_id) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then bon := jsonb_build_array(jsonb_build_object('kind', 'challenge', 'amount', c.reward)); end if;
  end if;
  return public.credit_summary(uid, 0, bon);
end $$;

revoke all on function public.credit_challenge(text, text) from public, anon;
grant execute on function public.credit_challenge(text, text) to authenticated;
