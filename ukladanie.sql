-- Moja polička: nočné zálohy nechávajú viac verzií.
-- Predtým ostali len 2 posledné a jedna z týždňa, takže dobrú verziu mohli do dvoch dní vytlačiť novšie.
-- Teraz ostane 14 posledných verzií každej knižnice (najviac 3 týždne dozadu). Samotné knižnice nemení.
-- Najprv musí byť spustený spustenie.sql. Supabase → SQL Editor → New query → vlož celý text → Run.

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
