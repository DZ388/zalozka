-- Záložka – 10 nových dekorácií do obchodu (december 2026)
-- Spusti v Supabase: SQL Editor → New query → vlož celý súbor → Run. Dá sa spustiť aj viackrát.
insert into public.shop_items (id, name, category, price) values
  ('salka', 'Šálka čaju', 'Ostatné', 400),
  ('kalamar', 'Kalamár s brkom', 'Ostatné', 500),
  ('hodiny', 'Presýpacie hodiny', 'Ostatné', 600),
  ('gula', 'Snehová guľa', 'Ostatné', 700),
  ('globus', 'Starý glóbus', 'Ostatné', 900),
  ('macka-spiaca', 'Spiaca mačka', 'Zvieratká', 1300),
  ('vajce', 'Dračie vajce', 'Podľa žánru', 1200),
  ('lupa', 'Lupa a fajka', 'Podľa žánru', 800),
  ('lebka', 'Lebka so sviečkou', 'Podľa žánru', 900),
  ('ruza', 'Ruža pod sklom', 'Podľa žánru', 1100)
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price, active = true;
