-- Moja polička: hľadanie slovenského vydania podľa pôvodného (anglického) názvu.
-- Supabase → SQL Editor → vlož celé → Run. Treba mať spustené databaza.sql, dá sa spustiť aj opakovane.
alter table public.catalog_books add column if not exists orig_title text not null default '';

create or replace function public.catalog_books_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.search := public.zalozka_fold(new.title || ' ' || coalesce(new.orig_title, '') || ' ' || array_to_string(new.authors, ' '));
  new.updated_at := now();
  return new;
end $$;

drop function if exists public.search_catalog(text);
create function public.search_catalog(q text)
returns table (id bigint, title text, authors text[], pages int, year text, isbn text, lang text, cover_url text, ext_keys text[], orig_title text)
language plpgsql stable security definer set search_path = public as $$
declare c text; words text[];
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
  return query select b.id, b.title, b.authors, b.pages, b.year, b.isbn, b.lang, b.cover_url, b.ext_keys, b.orig_title
    from public.catalog_books b
    where (select bool_and(strpos(b.search, w) > 0) from unnest(words) w)
    order by b.updated_at desc limit 20;
end $$;

revoke all on function public.search_catalog(text) from public, anon;
grant execute on function public.search_catalog(text) to authenticated;
notify pgrst, 'reload schema';
