// Nastavenie prihlasovania (Supabase).
// Kým sú tieto dve hodnoty prázdne, appka ukladá knihy iba v tomto prehliadači.
// Hodnoty z supabase.com: Project URL a verejný kľúč (Publishable key alebo anon public).
// Tento kľúč je verejný, je v poriadku mať ho tu. Tajný (secret / service_role) sem nikdy nedávaj.
window.ZALOZKA_CONFIG = {
  supabaseUrl: "https://evzrmkiymsqafgxisfsg.supabase.co",
  supabaseAnonKey: "sb_publishable_npbTRI2QryrGAE32405jng_tLpMvG92",
  // Prihlásenie cez Google: Client ID (verejný, končí na .apps.googleusercontent.com). Prázdny = tlačidlo sa neukáže.
  // Client secret sem NIKDY nedávaj, patrí len do Supabase.
  googleClientId: "569637720903-icekiu4fpdmcj5bs55lpvrgo39s89ac2.apps.googleusercontent.com",
  // Stránka na Buy Me a Coffee, celá adresa: https://buymeacoffee.com/meno. Prázdna = v appke nie je nič o podpore.
  coffeeUrl: "https://buymeacoffee.com/mojapolicka",
  // Kľúč pre Google Books (verejný, obmedzený na adresu appky). Bez neho Google často odmietne hľadanie.
  googleBooksKey: "AIzaSyAOAgM2r6-fvkTn59m-rcEeRfuT5G738EE"
};
