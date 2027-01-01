-- Moja polička: hľadanie slovenského vydania podľa pôvodného (anglického) názvu.
-- Supabase → SQL Editor → vlož celé → Run. Treba mať spustené databaza.sql, dá sa spustiť aj opakovane.
alter table public.catalog_books add column if not exists orig_title text not null default '';

-- bez mäkčeňov a dĺžňov, aj cudzie písmená (Nesbø sa nájde ako „nesbo“)
create or replace function public.zalozka_fold(s text)
returns text language sql immutable parallel safe as $$
  select translate(lower(coalesce(s, '')),
    'áäčďéěíĺľňóôŕřšťúůýžöüőűłńśźżęąçàèìòùñâêîûœøåæđðßãõïğşșțćāēīōū',
    'aacdeeillnoorrstuuyzououlnszzeacaeiounaeiuooaaddsaoigsstcaeiou');
$$;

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

revoke all on function public.search_catalog(text) from public, anon;
grant execute on function public.search_catalog(text) to authenticated;
-- prepočítať hľadanie pri knihách, ktoré sú už uložené
update public.catalog_books set title = title
  where search is distinct from public.zalozka_fold(title || ' ' || orig_title || ' ' || array_to_string(authors, ' '));
notify pgrst, 'reload schema';
