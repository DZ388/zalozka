-- Záložka – 5 dekorácií k prostrediam: chata, kaviareň, les, pláž, jeseň (december 2026)
-- Spusti v Supabase: SQL Editor → New query → vlož celý súbor → Run. Dá sa spustiť aj viackrát.
insert into public.shop_items (id, name, category, price) values
  ('kos-polienka', 'Kôš s polienkami', 'Podľa prostredia', 900),
  ('moka', 'Moka kanvička', 'Podľa prostredia', 800),
  ('muchotravky', 'Muchotrávky na machu', 'Podľa prostredia', 1000),
  ('majak', 'Drevený maják', 'Podľa prostredia', 1100),
  ('deka', 'Deka a hrnček čaju', 'Podľa prostredia', 900)
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price, active = true;
