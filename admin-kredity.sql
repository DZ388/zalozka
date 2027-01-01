-- Záložka – testovacie kredity pre správkyňu
-- Spusti v Supabase: SQL Editor → New query → vlož celý súbor → Run.
-- Potrebuje už spustené kredity.sql a databaza.sql (tabuľka admins a funkcia is_admin).
-- Potom v appke: Nastavenia → Účet → „Testovacie kredity“. Funguje len pre účet v tabuľke admins.

-- nový druh záznamu v histórii kreditov: 'admin'
alter table public.credit_ledger drop constraint if exists credit_ledger_kind_check;
alter table public.credit_ledger add constraint credit_ledger_kind_check
  check (kind in ('pages', 'finish', 'streak', 'starter', 'buy', 'admin', 'challenge'));

-- Pripíše (kladné číslo) alebo uberie (záporné číslo) kredity prihlásenej správkyni.
create or replace function public.admin_grant_credits(p_amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); bal int;
begin
  if uid is null then return jsonb_build_object('error', 'not_logged_in'); end if;
  if not public.is_admin() then return jsonb_build_object('error', 'not_admin'); end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000 then return jsonb_build_object('error', 'bad_amount'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || uid::text));
  select coalesce(sum(amount), 0) into bal from public.credit_ledger where user_id = uid;
  if bal + p_amount < 0 then p_amount := -bal; end if;
  if p_amount <> 0 then
    insert into public.credit_ledger (user_id, day, kind, amount, ref) values (uid, public.credit_today(), 'admin', p_amount, 'test');
  end if;
  return public.credit_summary(uid, 0, '[]'::jsonb);
end $$;

revoke all on function public.admin_grant_credits(int) from public, anon;
grant execute on function public.admin_grant_credits(int) to authenticated;
