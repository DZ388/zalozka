# Moja polička – čitateľský denník

Webová appka na zapisovanie kníh: vyhľadanie knihy aj s obálkou (Google Books, katalóg českých a slovenských knižníc knihovny.cz, obálky z obalkyknih.cz, Open Library),
skenovanie ISBN fotoaparátom, poličky Čítam / Prečítané / Chcem si prečítať, dátum začatia a dočítania,
pokrok po stranách, hodnotenie hviezdičkami aj slovne, citáty, streaky, ročný cieľ a štatistiky.
Vzhľad sa mení podľa obľúbeného žánru: Neutrálna, Fantasy, Romantika, Dark romance, Detektívka, Horor, Sci-fi, Historický román, Dark academia, Mytológia, Young adult, Dobrodružné.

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

## Prihlásenie cez Google
Tlačidlo **Pokračovať cez Google** sa ukáže, až keď platí oboje: v `config.js` je vyplnený `googleClientId` a v Supabase je zapnutý provider Google.
- Kto už má účet s heslom na tej istej adrese, dostane sa do toho istého účtu so svojimi knihami a heslo mu ostane. S inou adresou by vznikol nový účet, appka na to pred vytvorením upozorní.
- Nový človek najprv potvrdí vek a pravidlá, dovtedy sa mu nič neuloží.
- V Google Cloud (Google Auth Platform → Clients, typ Web application) musí byť medzi **Authorized redirect URIs** presne `https://mojapolicka.sk/`. Client secret appka nepoužíva, patrí len do Supabase.
- V okne vnútri Instagramu či Facebooku Google prihlásenie nedovolí, appka tam poradí otvoriť stránku v prehliadači.

## Podpora cez Buy Me a Coffee
Do `config.js` daj do `coffeeUrl` adresu svojej stránky (`https://buymeacoffee.com/meno`). Tlačidlo **Kúpiť kávu** sa potom ukáže v Nastaveniach a dole v Štatistikách. Kým je `coffeeUrl` prázdne, v appke nič nepribudne. Je to obyčajný odkaz, žiadny cudzí skript.

## Import z Goodreads
**Nastavenia → Import z Goodreads** (alebo dole v okne Pridať knihu). Na Goodreads klikni v prehliadači na **Export Library**, stiahni súbor a vyber ho v appke. Prenesú sa poličky, hodnotenia, recenzie a dátumy dočítania. Knihy, ktoré už v appke sú, sa preskočia, a celý import sa dá hneď vrátiť.
- Prečítané knihy sa rátajú do štatistík a odznakov za knihy, kredity ani dni v sérii za ne nie sú. Súkromné poznámky z Goodreads sa neprenášajú.
- Obálky Goodreads neposiela, appka ich dohľadá na pozadí. V Supabase netreba nič spúšťať.

## Fotenie obálok
V detaile knihy ťukni na **Odfotiť obálku** (pri ručnom pridaní sú tlačidlá pre obálku aj chrbát). Fotoaparát sa otvorí priamo v appke, dá sa vybrať aj hotová fotka. Uloží sa len orezaná obálka bez pozadia: appka okraje skúsi nájsť sama a štyrmi bodmi ich doladíš.

## Skutočné chrbty kníh z fotky
V detaile knihy ťukni na **Odfotiť chrbát**, odfoť ho (alebo vyber fotku) a potiahni štyri body na jeho rohy. Appka fotku vyrovná a kniha stojí na poličke s ozajstným chrbtom. Tlačidlom **Zmeniť chrbát → Vrátiť pôvodný chrbát** sa dá kedykoľvek vrátiť nakreslený.
Fotka sa ukladá zmenšená priamo ku knihám v tvojom účte, v Supabase netreba nič spúšťať.

## Obrázok na zdieľanie
V Knižnici ťukni na **Zdieľať poličku**, v Štatistikách na **Zdieľať rok**. Appka nakreslí obrázok 1080 × 1920 (Instagram stories) v tvojej téme, aj s dekoráciami. Môžeš si vybrať poličku, skrinku alebo rok a či majú byť knihy chrbtom alebo obálkou.
- Na mobile sa obrázok pošle tlačidlom **Zdieľať** priamo do Instagramu či WhatsAppu, na počítači sa uloží.
- Kreslí sa v prehliadači (`share.js`), v Supabase netreba nič spúšťať. Obálky z Google Books a obalkyknih.cz idú cez verejný prevodník obrázkov wsrv.nl, lebo ich servery inak nedovolia obálku do obrázka vložiť. Prevodník dostane len adresu obálky. Keď nefunguje, kniha má nakreslenú obálku s názvom.

## Ukážka bez účtu
Na úvode aj na prihlásení je **Vyskúšať bez účtu**. Otvorí appku so 6 ukážkovými knihami a dekoráciami a hore stále drží pásik, že ide o ukážku. Inak sa bez prihlásenia dnu nedá dostať.
- Ukážka je uložená len v prehliadači (`zalozka:ukazka`). Po prihlásení sa do účtu presunú iba knihy, ktoré si človek pridal sám. Ukážkové knihy, dekorácie a odznaky sa neprenášajú.
- Ukážkové knihy sú v `app.js`, funkcia `demoState`.

## Mesačné výzvy

- Výzvy sú v `app.js` v zozname `CHALLENGES`, novú pridáš ďalším riadkom (mesiac, názov, text, odznak). Prvá je január 2027: Kniha, ktorá čaká najdlhšie.
- Na Domove je výzva len vo svojom mesiaci. Splní sa, keď je vybraná kniha dočítaná v tom mesiaci. Odznak ostáva.
- Po otvorení appky sa raz za výzvu ukáže okno s pozvánkou tomu, kto ešte nemá vybranú knihu. V ukážke bez účtu a pri prvom nastavení sa neukáže.
- Za splnenie je 150 kreditov, raz na účet, navyše k bežným kreditom za čítanie. Raz treba v Supabase spustiť `vyzvy.sql`. Kto výzvu splní skôr, dostane kredity pri ďalšom otvorení appky.
- Novú výzvu s kreditmi treba pridať aj do zoznamu vo `vyzvy.sql` a súbor spustiť znova. Vybraná kniha a odznak sú v `settings.challenges`.

## Odporučiť knihu
V detaile knihy ťukni na **Odporučiť knihu**.
- **Priamo v appke** (obaja máte účet): vyber niekoho z priateľov alebo napíš jeho prihlasovací e-mail. Kniha sa ukáže na úvode v časti „Odporúčania pre teba“. Appka si e-mail zapamätá, nabudúce stačí ťuknúť.
  Raz treba zapnúť v Supabase: **SQL Editor → New query →** vlož celý obsah súboru `odporucania.sql` **→ Run**.
- **Odkazom** (ak druhá strana ešte nemá účet): pošleš odkaz cez WhatsApp, Messenger či SMS. Vlastná fotka obálky sa do odkazu nezmestí.

## Priatelia
V hornom menu (v mobile dole) je **Priatelia**. Napíš prihlasovací e-mail a appka pošle žiadosť. Tá sa ukáže na úvode a v časti Priatelia, kde sa dá prijať alebo odmietnuť.
- Priatelia navzájom vidia rozčítané a prečítané knihy s hodnotením a pár čísel. Poznámky, citáty a polička Chcem si prečítať ostávajú súkromné. Zdieľanie sa dá vypnúť prepínačom na stránke Priatelia.
- Pri odporúčaní knihy sa priatelia ukážu ako tlačidlá s menom.
- Raz treba zapnúť v Supabase: **SQL Editor → New query →** vlož celý obsah súboru `priatelia.sql` **→ Run**.

## Chat s priateľmi
Na karte v Priateľoch je tlačidlo **Napísať** (alebo **Chat** s počtom nových správ). Správy prichádzajú naživo, nové správy ukazuje číslo pri Priateľoch a krátke upozornenie. Písať sa dá len prijatým priateľom a správy vidíte len vy dvaja.
- Raz treba zapnúť v Supabase (až po `priatelia.sql`): **SQL Editor → New query →** vlož celý obsah súboru `chat.sql` **→ Run**.

## Návšteva knižnice, odkazy a darčeky
Na karte v Priateľoch je tlačidlo **Navštíviť**. Otvorí sa knižnica s policami, skrinkami, dekoráciami aj témou, ktorá je v nej nastavená. Ťuknutím na knihu si ju pozrieš zblízka.
- **Nechať odkaz**: krátky lístok (najviac 300 znakov). Uvidí ho na úvode a dole vo svojej knižnici, nikto iný ho nevidí.
- **Darovať dekoráciu**: vyberieš dekoráciu z obchodu a zaplatíš ju svojimi kreditmi. Obdarovaný človek si ju postaví, kam chce. Najviac 3 darčeky a 20 odkazov za deň. Darček sa nedá vziať späť.
- Polička Chcem si prečítať, krabica Možno niekedy, poznámky a citáty ostávajú súkromné. Kto vypne zdieľanie na stránke Priatelia, toho sa nedá navštíviť.
- Raz treba zapnúť v Supabase (až po `priatelia.sql` a `kredity.sql`): **SQL Editor → New query →** vlož celý obsah súboru `navsteva.sql` **→ Run**.

## Kredity, obchod a skrinky
Za čítanie dostávaš kredity a v Knižnici za ne kupuješ dekorácie (rastlinky, lampičky, svietniky, sošky, zarážky, svetielka).
- 1 prečítaná strana = 1 kredit, najviac 300 za deň (zvyšok sa pripíše v ďalších dňoch).
- Dočítaná kniha: 50 + 1 kredit za každých 10 strán, najviac 100. Míľniky série čítania: 25 až 5 000 kreditov.
- Strany vrátené späť a znova pridané sa nepočítajú dvakrát. Preklep sa dá opraviť v ten istý deň.
- Pri zapnutí dostaneš štartovací balík: 20 kreditov za každú už dočítanú knihu (najviac 1 000).
- Skrinky a ich drevo či farba sú zadarmo (ceruzka v rohu skrinky, tlačidlo **Pridať skrinku**). Dekorácie aj knihy presúvaš ťahaním.
- Raz treba zapnúť v Supabase: **SQL Editor → New query →** vlož celý obsah súboru `kredity.sql` **→ Run**. Ceny dekorácií sa dajú zmeniť v tom istom súbore.
- Testovanie obchodu (len správkyňa): spusti aj `admin-kredity.sql`. Potom v **Nastavenia → Účet → Testovacie kredity** si pripíšeš +1 000 / +5 000 / +20 000 kreditov alebo ich vynuluješ.

## Pred verejným spustením: súkromie, bezpečie a zálohy
- Raz treba zapnúť v Supabase (až po všetkých ostatných súboroch): **SQL Editor → New query →** vlož celý obsah súboru `spustenie.sql` **→ Run**.
- **Zmazanie účtu:** Nastavenia → Účet → Zmazať účet. Potvrdzuje sa heslom (pri účte cez Google slovom ZMAZAŤ) a zmaže všetko vrátane správ a záloh. Schválené knihy v spoločnej databáze ostanú bez väzby na účet.
- **Nahlasovanie:** v chate, pri odkazoch v knižnici a pri odporúčaniach. Správkyňa vidí nahlásený text v **Nastavenia → Správa appky → Nahlásenia** a rozhodne, či ostane, zmaže sa, alebo sa autorke pozastaví písanie.
- **Blokovanie:** zablokovaná sa odoberie z priateliek a jej ďalšie žiadosti a odporúčania sa potichu zahodia.
- **Nočné zálohy:** databáza si odkladá zmenené knižnice (14 posledných verzií a jednu z každého týždňa, najviac 3 týždne; ak spustenie.sql bežal pred januárom 2027, treba raz spustiť aj ukladanie.sql). Každá si staršiu verziu vráti v **Nastavenia → Záloha**.
- **Kópia mimo Supabase:** správkyňa si ju raz za týždeň stiahne v **Správa appky → Zálohy**, appka to pripomenie v Nastaveniach. Súbor obsahuje osobné údaje, **nikdy ho nenahrávaj do tohto repozitára**. Súkromné správy v ňom nie sú. Obrázky schválených obálok sa nezálohujú.
- **Keď sa stratí celý projekt:** v novom projekte spusti všetky SQL súbory, zapíš sa medzi správkyne, nechaj ostatné znova sa zaregistrovať tým istým e-mailom a v Zálohách daj **Obnoviť zo súboru**. Dá sa to opakovať, existujúce knihy sa neprepíšu.
- Zásady a pravidlá sú na stránke `sukromie.html`. Keď pribudne nová služba alebo sa začnú ukladať nové údaje, treba ich tam dopísať.

## Spoločná databáza kníh (so schvaľovaním)
- Keď niekto pridá knihu ručne (prepínač „Poslať knihu aj do spoločnej databázy“), nahrá vlastnú obálku alebo klikne v detaile knihy na **Opraviť údaje knihy**, uloží sa **návrh**. U neho sa zmena prejaví hneď, ostatným až po schválení.
- Schvaľuje správkyňa: **Nastavenia → Správa appky** (alebo upozornenie na Domove). Pri návrhu môže údaje opraviť, vybrať obálku, schváliť alebo zamietnuť. V záložke **Schválené knihy** sa dá kniha upraviť alebo zmazať.
- Schválené knihy sa vo vyhľadávaní ukazujú ako prvé (so štítkom **Overená**) a nahradia tú istú knihu z Google alebo z knižníc.
- Fotky z návrhov sú v súkromnom úložisku (vidí ich len ten, kto návrh poslal, a správkyňa). Až po schválení sa obálka skopíruje do verejného úložiska. Max. 500 kB na fotku, appka ich zmenšuje. Z jedného účtu sa dá poslať max. 30 návrhov za deň.
- Raz treba zapnúť v Supabase: **SQL Editor → New query →** vlož celý obsah súboru `databaza.sql` **→ Run**. Potom ešte jeden riadok, ktorý ťa urobí správkyňou (svoj prihlasovací e-mail):
  `insert into public.admins (user_id) select id from auth.users where lower(email) = lower('tvoj@email.sk') on conflict do nothing;`
  Správkyňu spoznáva databáza podľa tohto zoznamu, nie prehliadač, takže to nikto nemôže obísť.

## Súbory
- `databaza.sql` – spoločná databáza kníh, návrhy, správkyne a úložisko obálok
- `povodny-nazov.sql` – doplnok k `databaza.sql`: slovenské vydanie sa nájde aj podľa anglického názvu
- `kredity.sql` – databáza pre kredity, cenník a kúpené dekorácie
- `admin-kredity.sql` – testovacie kredity pre správkyňu (tlačidlá v nastaveniach)
- `vyzvy.sql` – kredity za splnené mesačné výzvy
- `nove-dekoracie.sql` – 10 nových dekorácií do obchodu (stačí spustiť raz)
- `temy-dekoracie.sql` – 6 dekorácií k novým žánrovým témam (stačí spustiť raz)
- `spustenie.sql` – zmazanie účtu, nahlasovanie, blokovanie a zálohy
- `sukromie.html` – ochrana osobných údajov a pravidlá
- `prostredia-dekoracie.sql` – 5 dekorácií k prostrediam: chata, kaviareň, les, pláž, jeseň (stačí spustiť raz)
- `navsteva.sql` – databáza pre návštevy knižnice, odkazy a darčeky
- `chat.sql` – databáza pre chat (správy, prečítané, živé doručovanie)
- `priatelia.sql` – databáza pre priateľov (žiadosti, mená, zdieľanie)
- `odporucania.sql` – databáza pre odporúčania v appke
- `index.html` – kostra stránky
- `styles.css` – vzhľad a témy
- `scenes.js` – animácie (draky, ruže, lupa, netopiere) a oslavy po dočítaní
- `app.js` – logika appky
- `sync.js` – spájanie zmien z viacerých zariadení pri ukladaní do účtu
- `config.js` – nastavenie prihlasovania
- `vendor/` – cudzie knižnice uložené priamo v appke: supabase-js 2.119.2 (prihlasovanie, MIT) a ZXing 0.21.3 (skenovanie ISBN, Apache 2.0)
- `supabase.sql` – databáza pre prihlasovanie

## Textúry dreva a dekorácie
Textúry v priečinku `img/` (drevo-*.jpg) sú z [Poly Haven](https://polyhaven.com) (CC0, voľné dielo), farebne upravené pre jednotlivé témy; farebné skrinky (šalviová, tmavomodrá, čierna, staroružová) sú natreté bielené drevo.
Dekorácie v `img/dekor/` sú rendery 3D skenov z Poly Haven (CC0). Zarážky a svetielka sú vymodelované s rovnakými materiálmi.
