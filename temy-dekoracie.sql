-- Záložka – 6 dekorácií k novým žánrovým témam (december 2026)
-- Spusti v Supabase: SQL Editor → New query → vlož celý súbor → Run. Dá sa spustiť aj viackrát.
insert into public.shop_items (id, name, category, price) values
  ('planeta', 'Planéta s prstencom', 'Podľa žánru', 1000),
  ('koruna', 'Kráľovská koruna', 'Podľa žánru', 1200),
  ('lampa-zelena', 'Zelená študovňová lampa', 'Podľa žánru', 1000),
  ('amfora', 'Grécka amfora', 'Podľa žánru', 900),
  ('fotoaparat', 'Instantný foťák', 'Podľa žánru', 800),
  ('kompas', 'Mosadzný kompas', 'Podľa žánru', 700)
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price, active = true;
