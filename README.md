# Záložka – čitateľský denník

Webová appka na zapisovanie kníh: vyhľadanie knihy aj s obálkou (Google Books, katalóg českých a slovenských knižníc knihovny.cz, obálky z obalkyknih.cz, Open Library),
skenovanie ISBN fotoaparátom, poličky Čítam / Prečítané / Chcem si prečítať, dátum začatia a dočítania,
pokrok po stranách, hodnotenie hviezdičkami aj slovne, citáty, streaky, ročný cieľ a štatistiky.
Vzhľad sa mení podľa obľúbeného žánru: Neutrálna, Fantasy, Romantika, Detektívka, Horor.

## 1. Vyskúšať hneď (bez účtu)
1. Rozbaľ `zalozka.zip`.
2. Otvor súbor `index.html` v prehliadači Chrome alebo Edge (dvojklik).
3. Knihy sa ukladajú v tomto prehliadači na tomto počítači.

## 2. Vlastný odkaz na internete (aby išla aj v mobile)
Najjednoduchšie cez GitHub Pages (zadarmo):
1. Pripoj GitHub v Claude: https://claude.ai/connect-github
2. Napíš Claudovi „zverejni appku“ – vytvorí repozitár a zapne GitHub Pages.
   Dostaneš odkaz typu `https://tvoje-meno.github.io/zalozka/`.

## 3. Prihlasovanie pre teba a kamošky (Supabase, zadarmo)
1. Zaregistruj sa na https://supabase.com a klikni **New project** (región napr. Frankfurt).
2. Vľavo **SQL Editor → New query**, vlož obsah súboru `supabase.sql` a klikni **Run**.
3. **Authentication → URL Configuration → Site URL**: vlož odkaz na appku z kroku 2.
4. **Project Settings → API**: skopíruj **Project URL** a kľúč **anon public**.
5. Vlož ich do súboru `config.js` (alebo ich pošli Claudovi, doplní ich za teba).
   Anon kľúč je verejný a je v poriadku ho tam mať; tabuľky chránia pravidlá zo `supabase.sql`.

Po zapnutí prihlasovania sa knihy z prehliadača pri prvom prihlásení presunú do tvojho účtu.
Každá kamoška si vytvorí vlastný účet a vidí iba svoje knihy.

## Odporučiť knihu kamarátke
V detaile knihy ťukni na **Odporučiť kamarátke**, dopíš pár slov a pošli odkaz (WhatsApp, Messenger, SMS…). Keď ho kamarátka otvorí, uvidí knihu aj tvoj odkaz a jedným ťuknutím si ju pridá na poličku. Netreba nič nastavovať v Supabase. Vlastná fotka obálky sa do odkazu nezmestí, posiela sa iba obálka z internetu.

## Súbory
- `index.html` – kostra stránky
- `styles.css` – vzhľad a témy
- `scenes.js` – animácie (draky, ruže, lupa, netopiere) a oslavy po dočítaní
- `app.js` – logika appky
- `config.js` – nastavenie prihlasovania
- `supabase.sql` – databáza pre prihlasovanie
