/* Moja polička – čitateľský denník. Vanilla JS, no build step. */
{
"use strict";

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseD = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
const fmtD = (s) => s ? parseD(s).toLocaleDateString("sk-SK", { day: "numeric", month: "long", year: "numeric" }) : "";
const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);
const nKnih = (n) => `${n} ${plural(n, "kniha", "knihy", "kníh")}`;
const nDni = (n) => `${n} ${plural(n, "deň", "dni", "dní")}`;
const nStran = (n) => `${n.toLocaleString("sk-SK")} ${plural(n, "strana", "strany", "strán")}`;
const MONTHS = ["jan", "feb", "mar", "apr", "máj", "jún", "júl", "aug", "sep", "okt", "nov", "dec"];
const SHELVES = { reading: "Čítam", want: "Chcem si prečítať", read: "Prečítané", dnf: "Možno niekedy" };
const RATING_WORDS = ["", "Nič moc", "Dalo sa", "Dobrá", "Veľmi dobrá", "Srdcovka!"];
const GENRES = {
  neutral: { name: "Neutrálna", sub: "Pokojná knižnica" },
  fantasy: { name: "Fantasy", sub: "Hrad v hmle, draci a svetlušky" },
  romance: { name: "Romantika", sub: "Ruže, rosa a padajúce lupene" },
  darkromance: { name: "Dark romance", sub: "Tmavá ruža a svetlo sviečok" },
  detective: { name: "Detektívka", sub: "Nočná ulica, dážď a noir" },
  horror: { name: "Horor", sub: "Dom v hmle, zjavenia a búrka" },
  scifi: { name: "Sci-fi", sub: "Okno vesmírnej lode a hviezdy" },
  historical: { name: "Historický román", sub: "Zámocká knižnica a sviečky" },
  academia: { name: "Dark academia", sub: "Dážď na oknách, zelená lampa" },
  mythology: { name: "Mytológia", sub: "Chrám pri mori a západ slnka" },
  youngadult: { name: "Young adult", sub: "Svetielka, polaroidy, mesto" },
  adventure: { name: "Dobrodružné", sub: "Kajuta, mapy a lampáš" },
  chalet: { name: "Zimná chata", sub: "Krb a sneženie za oknom", place: true },
  cafe: { name: "Kaviareň v daždi", sub: "Para zo šálky, kvapky na skle", place: true },
  forest: { name: "Čarovný les", sub: "Machové police a svetlušky", place: true },
  beach: { name: "Letná pláž", sub: "Vlny a biele drevo", place: true },
  autumn: { name: "Jesenná záhrada", sub: "Padajúce lístie a deka", place: true },
};
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
const reduceMotion = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- storage ---------- */
const LS_KEY = "zalozka:v1", OWNER_KEY = "zalozka:owner", DEMO_KEY = "zalozka:ukazka", LOOK_KEY = "zalozka:vzhlad", TAB_KEY = "zalozka:okno", RESCUE_KEY = "zalozka:zachrana";
let lsKey = LS_KEY; // ukážka bez účtu má vlastné miesto, aby sa nezmiešala s knihami účtu
const defaults = () => ({ books: [], decor: [], settings: { genre: "neutral", name: "", goal: 12, dailyPages: 10, weekGoal: 5, joker: true, badges: {}, calm: false, mode: "auto", onboarded: false } });

const LocalStore = {
  kind: "local",
  async load() {
    try { const raw = localStorage.getItem(lsKey); return raw ? JSON.parse(raw) : null; } catch { return null; }
  },
  // Pri účte sa ku knihám uloží aj odtlačok spoločnej verzie (_sync), aby sa po zatvorení appky vedelo, čo ešte nie je online.
  save(data) {
    const cloud = store === CloudStore && !!user;
    if (cloud) absorbOtherWindow();
    const raw = JSON.stringify(cloud ? { ...data, _sync: { owner: user.id, at: base.at, sig: base.sig } } : data);
    try {
      try { localStorage.setItem(lsKey, raw); } catch (e) {
        if (!cloud) throw e;
        localStorage.removeItem(lsKey); // stará kópia by pri ďalšom otvorení vrátila staré hodnoty
        localStorage.setItem(lsKey, raw);
      }
      if (cloud) localStorage.setItem(TAB_KEY, TAB);
    } catch (e) { if (cloud) console.warn("Kópia v zariadení sa nezmestila", e); else toast("Prehliadač nedovolil uložiť dáta."); }
  },
};

const CFG = window.ZALOZKA_CONFIG || {};
/* Podpora cez Buy Me a Coffee: zámerne len obyčajný odkaz, nie ich widget (ten by načítal cudzí skript).
   Za podporu nie sú kredity ani výhody, tak to sľubujú pravidlá v sukromie.html. */
const COFFEE_URL = /^https:\/\/(www\.)?buymeacoffee\.com\/[\w.-]+\/?$/.test(CFG.coffeeUrl || "") ? CFG.coffeeUrl : "";
const coffeeHTML = (cls) => !COFFEE_URL ? "" : `<div class="${cls} card coffee">
  <div><h3>Páči sa ti Moja polička?</h3><p class="muted">Je zadarmo a bez reklám. Ak chceš, môžeš jej prevádzku podporiť kávou. Je to dobrovoľné a v appke sa tým nič nemení.</p></div>
  <a class="btn ghost" href="${COFFEE_URL}" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 8h13v1h1.5a3.5 3.5 0 0 1 0 7H16.6a6 6 0 0 1-5.1 3H9.5A5.5 5.5 0 0 1 4 13.5zm13 3v2.5l-.1.5h1.6a1.5 1.5 0 0 0 0-3zM7 2h1.800v4H7zm4.500 0h1.800v4h-1.800zM3 20.5h16V22H3z"/></svg>Kúpiť kávu<span class="sr"> cez Buy Me a Coffee, otvorí sa na novej karte</span></a>
</div>`;
/* Prihlásenie cez Google: prehliadač ide na Google a vráti sa s podpísaným potvrdením (ID token)
   priamo na adresu appky, to overí Supabase. Na obrazovke Google je preto naša doména.
   Tlačidlo sa ukáže, až keď je vyplnený googleClientId a Google je zapnutý v Supabase. */
const G_KEY = "zalozka:google";
const googleBack = (() => {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!/^g-/.test(q.get("state") || "") || !(q.has("id_token") || q.has("error"))) return null;
  history.replaceState(null, "", location.pathname + location.search);
  let sent = null;
  try { sent = JSON.parse(localStorage.getItem(G_KEY)); localStorage.removeItem(G_KEY); } catch { /* bez úložiska sa overiť nedá */ }
  return { token: q.get("id_token"), error: q.get("error"), nonce: sent && sent.state === q.get("state") && Date.now() - sent.at < 36e5 ? sent.nonce : null };
})();
let sb = null;
if (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase) {
  try { sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey); } catch (e) { console.error(e); }
}
let user = null;

const googleReady = !sb || !CFG.googleClientId || !isSecureContext ? Promise.resolve(false)
  : fetch(`${CFG.supabaseUrl}/auth/v1/settings`, { headers: { apikey: CFG.supabaseAnonKey } }).then((r) => r.json()).then((d) => !!(d.external && d.external.google)).catch(() => false);
// Google v okne vnútri Instagramu či Facebooku prihlásenie odmieta
const inAppBrowser = /Instagram|FBAN|FBAV|FB_IAB|Messenger|TikTok|musical_ly|BytedanceWebview|Pinterest|; wv\)/i.test(navigator.userAgent);
async function googleLogin() {
  const rnd = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const nonce = rnd(), state = "g-" + rnd();
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(G_KEY, JSON.stringify({ nonce, state, at: Date.now() }));
  location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: CFG.googleClientId, redirect_uri: location.origin + location.pathname.replace(/index\.html$/, ""),
    response_type: "id_token", scope: "openid email profile", nonce: hash, state, prompt: "select_account", hl: "sk",
  }));
}
const googleName = () => { const m = (user && user.user_metadata) || {}; return String(m.full_name || m.name || "").trim().split(/\s+/)[0]; }; // len predvyplnené, dá sa prepísať
const providers = () => ((user && user.app_metadata) || {}).providers || [];

/* Ukladanie do účtu. V účte je celá knižnica v jednom riadku, preto sa zapisuje, len keď tam je stále verzia,
   z ktorej toto zariadenie vychádza (updated_at). Ak medzitým uložilo niečo iné zariadenie, zmeny sa najprv spoja (sync.js). */
const normState = ({ _sync, ...d }) => ({ ...defaults(), ...d, settings: { ...defaults().settings, ...(d.settings || {}) } });
let base = { at: null, sig: undefined }; // posledná verzia spoločná s účtom
const CloudStore = {
  kind: "cloud",
  async load() {
    const { data, error } = await sb.from("reading_data").select("data, updated_at").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    return data ? { at: data.updated_at, data: normState(data.data || {}) } : null;
  },
  // vráti true, keď pri tom z účtu prišli zmeny z iného zariadenia
  async save() {
    let changed = false;
    for (let i = 0; i < 6; i++) {
      const snap = JSON.parse(JSON.stringify(state));
      const row = { data: snap, updated_at: new Date(Math.max(Date.now(), base.at ? Date.parse(base.at) + 1 : 0)).toISOString() };
      const t = sb.from("reading_data");
      const { data, error } = await (base.at ? t.update(row).eq("user_id", user.id).eq("updated_at", base.at) : t.insert({ user_id: user.id, ...row })).select("updated_at");
      if (error && error.code !== "23505") throw error; // 23505 = riadok už vytvorilo iné zariadenie
      if (!error && data && data.length) { base = { at: data[0].updated_at, sig: ZSync.sig(snap) }; LocalStore.save(state); return changed; }
      changed = (await pull()) || changed;
    }
    throw new Error("Účet sa stále mení z iného zariadenia");
  },
};
// stiahne verziu z účtu a pridá k nej, čo sa zmenilo tu
async function pull() {
  const r = await CloudStore.load();
  if (!r) { base = { at: null, sig: undefined }; return false; }
  const merged = ZSync.merge(base.sig, state, r.data);
  base = { at: r.at, sig: ZSync.sig(r.data) };
  const changed = !ZSync.same(merged, state);
  if (changed) ZSync.graft(state, merged);
  return changed;
}
// Prehliadač a nainštalovaná appka môžu mať spoločné úložisko: neprepísať, čo druhé okno ešte neposlalo.
const TAB = uid();
function absorbOtherWindow() {
  try {
    if (localStorage.getItem(TAB_KEY) === TAB) return;
    const o = JSON.parse(localStorage.getItem(lsKey) || "null"), y = o && o._sync;
    if (!y || y.owner !== user.id) return;
    const { _sync, ...other } = o;
    if (ZSync.same(ZSync.merge(y.sig, other, state), state)) return;
    ZSync.graft(state, ZSync.merge(base.sig, state, ZSync.merge(y.sig, other, state)));
  } catch (e) { console.warn(e); }
}

let store = LocalStore;
let state = defaults();
let saveTimer = null, unsaved = false, syncing = null, retryIn = 0, leaving = false;
// Naraz beží len jedno ukladanie, inak by pomalšia staršia požiadavka mohla prepísať novšiu. Vráti true, keď je všetko v účte.
function pushCloud() {
  clearTimeout(saveTimer);
  if (store !== CloudStore || !user || !ready) return Promise.resolve(false);
  return (syncing ||= (async () => {
    let changed = false;
    try {
      await null; // syncing sa musí nastaviť skôr, než ho finally vynuluje
      while (unsaved) { unsaved = false; changed = (await CloudStore.save()) || changed; }
      if (retryIn) toast("Zmeny sú už uložené online.");
      retryIn = 0;
      return true;
    } catch (e) {
      console.error(e); unsaved = true;
      if (!retryIn && !leaving) toast("Nepodarilo sa uložiť online. Zmeny sú v tomto zariadení a skúsim to znova.");
      retryIn = Math.min(60000, retryIn * 2 || 4000);
      clearTimeout(saveTimer); saveTimer = setTimeout(pushCloud, retryIn);
      return false;
    } finally { syncing = null; if (changed) refreshView(); }
  })());
}
function save() {
  if (!ready) return; // na prihlásení a počas načítavania nie je čo ukladať
  LocalStore.save(state); // always keep a local cache
  if (store === CloudStore) {
    unsaved = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(pushCloud, 600);
  }
}
// po návrate do appky načítať, čo sa medzitým zmenilo inde
let checkedAt = 0;
async function catchUp() {
  if (store !== CloudStore || !user || !ready || document.visibilityState !== "visible") return;
  if (unsaved || syncing) { pushCloud(); return; }
  if (Date.now() - checkedAt < 3000) return;
  checkedAt = Date.now();
  syncing = (async () => {
    let changed = false;
    try {
      const { data, error } = await sb.from("reading_data").select("updated_at").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      if (data && data.updated_at !== base.at) { changed = await pull(); LocalStore.save(state); }
      return true;
    } catch (e) { console.warn("Zmeny z účtu sa nenačítali", e); return false; }
    finally { syncing = null; if (changed) refreshView(); if (unsaved) pushCloud(); }
  })();
}
// prekresliť po zmenách z iného zariadenia, ale nevymazať, čo človek práve píše
function refreshView() {
  applyTheme();
  const a = document.activeElement;
  if (!visit && !(a && a.closest("#main") && a.matches("input, textarea, select"))) render();
}
// nečakať, keď človek zatvára appku alebo sa vráti internet
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") pushCloud(); else catchUp(); });
addEventListener("focus", catchUp);
addEventListener("online", () => pushCloud());
const book = (id) => state.books.find((b) => b.id === id);

/* ---------- theme ---------- */
function applyTheme() {
  const s = state.settings, root = document.documentElement;
  const genre = (visit && visit.genre) || s.genre; // na návšteve vidím tému kamarátky
  root.dataset.genre = genre;
  if (s.mode && s.mode !== "auto") root.dataset.mode = s.mode; else delete root.dataset.mode;
  root.classList.toggle("calm", !!s.calm);
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
  $('meta[name="theme-color"]').content = bg || "#f6f3ee";
  window.ZScenes && ZScenes.build(genre);
  // vzhľad pre ďalšie otvorenie: index.html ho použije hneď, skôr než sa načítajú knihy
  if (ready && user && !visit && s.onboarded) try { localStorage.setItem(LOOK_KEY, JSON.stringify({ genre, mode: s.mode, calm: !!s.calm, bg })); } catch { /* plné úložisko */ }
}
let resizeT;
addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => ZScenes.build(document.documentElement.dataset.genre), 400); });

/* ---------- toast ---------- */
let toastT;
function toast(msg, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
  if (action) t.querySelector("button").onclick = () => { action.fn(); t.classList.remove("show"); };
  t.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), action ? 6000 : 3200);
}

/* ---------- covers ---------- */
function hueOf(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function coverHTML(b, size = "") {
  const h = hueOf(b.title || "?");
  const ph = `<div class="ph" style="--c1:hsl(${h} 45% 32%);--c2:hsl(${(h + 40) % 360} 55% 55%)"><span>${esc(b.title)}</span><small>${esc((b.authors || []).join(", "))}</small></div>`;
  if (!b.cover) return `<div class="cover ${size}">${ph}</div>`;
  return `<div class="cover ${size}">${ph}<img src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" onload="if(this.naturalWidth<20)this.remove()"></div>`;
}
const starsStatic = (r) => r ? `<span class="stars-static" aria-label="${r} z 5 hviezdičiek">${"★".repeat(r)}${"☆".repeat(5 - r)}</span>` : "";
const pct = (b) => (b.pages ? Math.min(100, Math.round(((b.currentPage || 0) / b.pages) * 100)) : 0);

/* ---------- book search (Google Books + české a slovenské knižnice + Open Library) ---------- */
const cleanIsbn = (s) => String(s || "").replace(/[^0-9Xx]/g, "").toUpperCase();
const isIsbn = (s) => { const c = cleanIsbn(s); return (c.length === 13 && /^97[89]/.test(c)) || c.length === 10; };
// obálky z obalkyknih.cz (české a slovenské knihy); keď obálku nemajú, vrátia 1×1 obrázok a coverHTML ho skryje
const czCover = (isbn) => (isbn ? `https://www.obalkyknih.cz/api/cover?isbn=${encodeURIComponent(isbn)}&type=medium` : "");

const LANG = { sk: "SK", cs: "CZ", en: "EN" };
function fromGoogle(it) {
  const v = it.volumeInfo || {};
  const ids = v.industryIdentifiers || [];
  const isbn = (ids.find((i) => i.type === "ISBN_13") || ids.find((i) => i.type === "ISBN_10") || {}).identifier || "";
  let cover = (v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail)) || "";
  cover = cover.replace(/^http:/, "https:").replace("&edge=curl", "");
  const lang = (v.language || "").slice(0, 2);
  if (!cover && (lang === "sk" || lang === "cs")) cover = czCover(isbn);
  return { src: "google", key: "g:" + it.id, title: v.title + (v.subtitle && v.title.length < 30 ? ": " + v.subtitle : ""), authors: v.authors || [], cover, pages: v.pageCount || 0, year: (v.publishedDate || "").slice(0, 4), isbn, categories: v.categories || [], lang };
}
const OL_LANG = { slo: "sk", cze: "cs", eng: "en" };
function fromOL(d) {
  const langs = (d.language || []).map((l) => OL_LANG[l] || l);
  const lang = langs.includes("sk") && langs.length === 1 ? "sk" : langs.includes("cs") && langs.length === 1 ? "cs" : langs.length === 1 ? langs[0] : "";
  return { src: "openlibrary", key: "ol:" + d.key, title: d.title, authors: d.author_name || [], cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg?default=false` : (d.isbn && d.isbn[0] ? `https://covers.openlibrary.org/b/isbn/${d.isbn[0]}-M.jpg?default=false` : ""), pages: d.number_of_pages_median || 0, year: d.first_publish_year ? String(d.first_publish_year) : "", isbn: (d.isbn || []).find((x) => x.length === 13) || (d.isbn || [])[0] || "", categories: (d.subject || []).slice(0, 3), lang };
}
// Knihovny.cz: spoločný katalóg českých knižníc (aj Národná knižnica ČR), má veľa slovenských vydaní s ISBN a počtom strán
function fromKnihovny(r, lang) {
  const parts = String(r.title || "").replace(/\s*[/:;.,]\s*$/, "").split(" : ");
  const title = parts[0] + (parts[1] && parts[0].length < 30 && parts[1].length < 50 ? ": " + parts[1] : "");
  const authors = Object.keys((r.authors && r.authors.primary) || {}).map((a) => a.replace(/,\s*[\d?.\s-]*$/, "").trim().replace(/^([^,]+),\s*(.+)$/, "$2 $1"));
  const isbn = cleanIsbn(((r.isbns || [])[0] || "").split(" ")[0]);
  const pg = String((r.physicalDescriptions || [])[0] || "").match(/(\d{2,4})\s*(stran|strán|s\.|str)/i);
  const year = (String((r.publicationDates || [])[0] || "").match(/\d{4}/) || [""])[0];
  return { src: "knihovny", key: "kc:" + r.id, title, authors, cover: czCover(isbn), pages: pg ? Number(pg[1]) : 0, year, isbn, categories: [], lang };
}
async function getJSON(url, signal) {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
let googleDown = false;
function google(q, lang, signal) {
  const key = (window.ZALOZKA_CONFIG || {}).googleBooksKey;
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=20&printType=books${lang ? "&langRestrict=" + lang : ""}${key ? "&key=" + encodeURIComponent(key) : ""}`;
  return getJSON(url, signal).then((j) => (j.items || []).map(fromGoogle).filter((b) => !lang || b.lang === lang))
    .catch((e) => { if (e.name === "AbortError") throw e; googleDown = true; return []; });
}
const softOL = (p) => p.catch((e) => { if (e.name === "AbortError") throw e; return []; });
const FOLD_EXTRA = { "ø": "o", "ł": "l", "đ": "d", "ð": "d", "ß": "s", "æ": "a", "œ": "o" }; // písmená, ktoré sa nedajú rozložiť na základ + znamienko
const fold = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[øłđðßæœ]/g, (c) => FOLD_EXTRA[c]);
// slová z hľadania; porovnávame len ich začiatok, aby „vlaku“ našlo aj „vlak“
const queryWords = (q) => fold(q).split(/[^a-z0-9]+/).filter((w) => w.length > 1).map((w) => w.slice(0, Math.max(3, Math.min(5, w.length - 1))));
const matchShare = (words, b) => { if (!words.length) return 1; const hay = fold([b.title, b.orig || "", ...(b.authors || [])].join(" ")); return words.filter((w) => hay.includes(w)).length / words.length; };
// knihovny.cz býva pomalší: po 7 s ho vzdáme a ukážeme, čo prišlo z ostatných zdrojov
function knihovny(q, type, lang, signal) {
  const ctl = new AbortController(), stop = () => ctl.abort();
  signal.addEventListener("abort", stop);
  const t = setTimeout(stop, 7000);
  const langName = { sk: "Slovak", cs: "Czech" }[lang];
  const url = `https://www.knihovny.cz/api/v1/search?lookfor=${encodeURIComponent(q)}&type=${type}&limit=20` + (langName ? "&filter[]=" + encodeURIComponent(`language:"${langName}"`) : "") +
    ["title", "authors", "isbns", "physicalDescriptions", "publicationDates", "formats", "id"].map((f) => "&field[]=" + f).join("");
  const words = type === "ISN" ? [] : queryWords(q);
  return getJSON(url, ctl.signal)
    .then((j) => (j.records || []).filter((r) => (r.formats || []).includes("0/BOOKS/")).map((r) => fromKnihovny(r, lang))
      // katalóg hľadá aj v obsahu a poznámkach, preto necháme len knihy, kde sú všetky slová v názve alebo v mene autora
      .filter((b) => matchShare(words, b) === 1))
    .catch((e) => { if (signal.aborted) throw e; return []; })
    .finally(() => { clearTimeout(t); signal.removeEventListener("abort", stop); });
}
// Spoločná databáza: knihy, ktoré schválila administrátorka (len po prihlásení)
function fromCatalog(r) {
  const isbn = r.isbn || "", lang = r.lang || "";
  return { src: "zalozka", key: "z:" + r.id, catId: r.id, extKeys: r.ext_keys || [], title: r.title, orig: r.orig_title || "", authors: r.authors || [],
    cover: r.cover_url || (lang === "sk" || lang === "cs" ? czCover(isbn) : ""), pages: r.pages || 0, year: r.year || "", isbn, categories: [], lang };
}
function catalog(q, signal) {
  if (!sb || !user) return Promise.resolve([]);
  return sb.rpc("search_catalog", { q }).abortSignal(signal)
    .then(({ data, error }) => { if (signal.aborted) throw new DOMException("aborted", "AbortError"); return error ? [] : (data || []).map(fromCatalog); })
    .catch((e) => { if (signal.aborted) throw e; return []; });
}
// je výsledok tá istá kniha, ktorú už mám na poličke? (aj keď ju medzitým schválili do spoločnej databázy)
const sameBook = (b, r) => b.key === r.key || (r.isbn && b.isbn === r.isbn) || (r.extKeys || []).includes(b.key) || (b.catId && b.catId === r.catId);
// Slovak first, then Czech, then everything else
async function searchBooks(q, signal) {
  googleDown = false;
  const isbn = isIsbn(q) ? cleanIsbn(q) : "";
  const fields = "key,title,author_name,cover_i,number_of_pages_median,first_publish_year,isbn,subject,language";
  const jobs = isbn
    ? [catalog(isbn, signal), google("isbn:" + isbn, "", signal), knihovny(isbn, "ISN", "sk", signal), knihovny(isbn, "ISN", "cs", signal),
       softOL(getJSON(`https://openlibrary.org/search.json?isbn=${isbn}&limit=5&fields=${fields}`, signal).then((j) => (j.docs || []).map(fromOL)))]
    : [catalog(q, signal), google(q, "sk", signal), google(q, "cs", signal),
       knihovny(q, "AllFields", "sk", signal), knihovny(q, "Title", "cs", signal), knihovny(q, "Author", "sk", signal),
       google(q, "", signal),
       softOL(getJSON(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=12&fields=${fields}`, signal).then((j) => (j.docs || []).map(fromOL)))];
  const lists = await Promise.all(jobs);
  // schválené knihy zo spoločnej databázy majú prednosť: tú istú knihu z Google alebo knižníc už neukážeme
  const catKeys = new Map(), catIsbn = new Map();
  for (const c of lists[0]) { c.extKeys.forEach((k) => catKeys.set(k, c)); if (c.isbn) catIsbn.set(c.isbn, c); }
  for (let i = 1; i < lists.length; i++) lists[i] = lists[i].filter((b) => {
    const c = catKeys.get(b.key) || (b.isbn && catIsbn.get(b.isbn));
    if (c) { c.cover ||= b.cover; return false; }
    return true;
  });
  const seen = new Map(), out = [];
  const norm = (b) => fold(b.title).replace(/[^a-z0-9]/g, "").slice(0, 40) + "|" + (fold(b.authors[0]).split(/[\s,]+/).filter(Boolean).pop() || "") + "|" + (b.lang || "");
  for (const list of lists) for (const b of list) {
    if (!b || !b.title) continue;
    const k = norm(b);
    if (seen.has(k)) { const t = seen.get(k); t.cover ||= b.cover; t.pages ||= b.pages; t.isbn ||= b.isbn; t.year ||= b.year; if (!t.authors.length) t.authors = b.authors; continue; }
    seen.set(k, b); out.push(b);
  }
  // Google pri slovenčine rád pridá staré časopisy, ktoré s hľadaním nesúvisia: čo nemá v názve ani u autora
  // (skoro) žiadne hľadané slovo, vyhodíme, a knihy so všetkými slovami idú navrch (slovenské, potom české, potom ostatné)
  const words = isbn ? [] : queryWords(q);
  // poradie: najprv presná zhoda názvu (alebo mena autora), potom názov, ktorý hľadaním začína, potom všetky slová v názve,
  // potom slová rozdelené medzi názov a autora; v rámci toho slovenské, české, ostatné a knihy s obálkou skôr
  const flat = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
  const qf = flat(q);
  const fitTitle = (b, title) => {
    const t = flat(title), main = flat(String(title).split(/:\s/)[0]), au = (b.authors || []).map(flat);
    if (t === qf) return 0;
    if (main === qf || au.includes(qf)) return 0.3;
    if (main.startsWith(qf + " ") || t.startsWith(qf + " ")) return 1;
    if (matchShare(words, { title, authors: [] }) === 1) return 2;
    if (b.m === 1) return 3;
    return 10;
  };
  // slovenské vydanie nájdeme aj podľa pôvodného (anglického) názvu, ak ho spoločná databáza pozná
  const fit = (b) => isbn ? 0 : Math.min(fitTitle(b, b.title), b.orig ? fitTitle(b, b.orig) : 10);
  const rank = (b) => b.fit * 3 + (b.lang === "sk" ? 0 : b.lang === "cs" ? 1 : 2) + (b.cover ? 0 : .5) - (b.src === "zalozka" ? 2.5 : 0);
  out.forEach((b) => { b.m = matchShare(words, b); b.fit = fit(b); });
  const minShare = out.some((b) => b.m === 1) ? 0.5 : 0.01;
  return out.filter((b) => b.m >= minShare)
    .sort((a, b) => rank(a) - rank(b)).slice(0, 40).map(({ m, fit, ...b }) => b);
}

/* ---------- book operations ---------- */
// shelf "read" = kniha prečítaná v minulosti: bez kreditov, bez dňa v sérii (endDate je nepovinný dátum dočítania)
function addBook(r, shelf, endDate = "", extra = "") {
  const exists = state.books.find((b) => sameBook(b, r));
  const chal = shelf !== "read" && CHALLENGES.find((c) => c.id === pickAdded);
  if (exists && chal && exists.shelf !== "read") { setChallengeBook(chal, exists); $("#addDlg").close(); render(); toast(`„${exists.title}“ je tvoja kniha do výzvy.`); return null; }
  if (exists) { toast("Túto knihu už máš na poličke."); openBook(exists.id); return null; }
  const b = { id: uid(), key: r.key || "manual:" + uid(), src: r.src || "manual", title: r.title, authors: r.authors || [], cover: r.cover || "", pages: Number(r.pages) || 0, year: r.year || "", isbn: r.isbn || "", categories: r.categories || [],
    shelf, startDate: shelf === "reading" ? today() : "", endDate: "", currentPage: 0, rating: 0, review: "", quotes: [], log: [], addedAt: Date.now() };
  if (r.catId) b.catId = r.catId;
  if (shelf === "read") { b.pastRead = true; b.endDate = endDate; b.currentPage = b.pages; }
  state.books.unshift(b);
  if (chal) { setChallengeBook(chal, b); extra += " Je to tvoja kniha do výzvy."; }
  save();
  $("#addDlg").close();
  render();
  toast((shelf === "reading" ? `Začínaš čítať „${b.title}“. Veľa zábavy!` : shelf === "read" ? `„${b.title}“ je medzi prečítanými.` : `„${b.title}“ je na poličke Chcem si prečítať.`) + extra, { label: "Späť", fn: () => { state.books = state.books.filter((x) => x.id !== b.id); save(); render(); } });
  return b;
}

function setShelf(b, shelf) {
  const prev = b.shelf, prevPage = b.currentPage || 0;
  if (prev === "dnf" && shelf !== "dnf") delete b.dnf;
  b.shelf = shelf;
  if (shelf === "reading" && !b.startDate) b.startDate = today();
  if (shelf === "read") {
    if (!b.startDate) b.startDate = today();
    if (!b.endDate) b.endDate = today();
    if (b.pages) b.currentPage = b.pages;
    // knihy pridané ako už prečítané kredity nedostanú ani po presunutí medzi policami
    if (prev !== "read" && !b.pastRead) { logDay(b, b.currentPage, prevPage); ZScenes.celebrate(state.settings.genre); creditProgress(b, b.pages || b.currentPage || 0, true); }
  }
  if (shelf !== "read") b.endDate = "";
  save();
}
// one log entry per book per day: p = page at the end of the day, s = page at the start of the day
function logDay(b, page, from) {
  const d = today();
  const last = b.log[b.log.length - 1];
  const p = page ?? b.currentPage ?? 0;
  if (last && last.d === d) last.p = p;
  else b.log.push({ d, p, s: from ?? (last ? last.p : 0) });
}

/* ---------- stats & streaks ---------- */
const MILESTONES = [5, 7, 10, 20, 30, 60, 90, 100, 150, 200, 250, 365];
const weekStart = (d) => addDays(d, -((parseD(d).getDay() + 6) % 7)); // Monday
// per day: pages read (n), finished a book (fin), old entry without start page (old)
function dayInfo() {
  const m = {};
  const get = (d) => (m[d] ||= { n: 0, fin: false, old: false });
  for (const b of state.books) {
    for (const l of b.log || []) { const x = get(l.d); if (l.s == null) x.old = true; else x.n += Math.max(0, (l.p || 0) - l.s); }
    if (b.shelf === "read" && b.endDate && !b.pastRead) get(b.endDate).fin = true;
  }
  return m;
}
function readingDays() { return new Set(Object.keys(dayInfo())); }
function streaks() {
  const s = state.settings, min = Math.max(1, s.dailyPages || 10), info = dayInfo(), t = today();
  const ok = (d) => { const x = info[d]; return !!x && (x.old || x.fin || x.n >= min); };
  const okDays = Object.keys(info).filter(ok).sort();
  const jokerDays = new Set(), jokerWeeks = new Set();
  let run = 0, best = 0;
  if (okDays.length) for (let d = okDays[0]; d <= t; d = addDays(d, 1)) {
    if (ok(d)) run++;
    else if (d === t) { /* today is still open */ }
    else if (s.joker !== false && run > 0 && !jokerWeeks.has(weekStart(d))) { jokerWeeks.add(weekStart(d)); jokerDays.add(d); }
    else run = 0;
    best = Math.max(best, run);
  }
  // week
  const ws = weekStart(t), week = [];
  for (let i = 0; i < 7; i++) { const d = addDays(ws, i); week.push({ d, ok: ok(d), joker: jokerDays.has(d), future: d > t, today: d === t }); }
  const weekGoal = Math.min(7, Math.max(1, s.weekGoal || 5));
  const weekDone = week.filter((x) => x.ok).length;
  const weekOk = (start) => { let n = 0; for (let i = 0; i < 7; i++) if (ok(addDays(start, i))) n++; return n >= weekGoal; };
  let weeks = 0, w = weekOk(ws) ? ws : addDays(ws, -7);
  while (weekOk(w)) { weeks++; w = addDays(w, -7); }
  const next = MILESTONES.find((m) => m > run) || 0;
  return {
    cur: run, best, readToday: ok(t), todayPages: info[t]?.n || 0, min, ok, info, jokerDays,
    jokerLeft: s.joker !== false && !jokerWeeks.has(ws), jokerOn: s.joker !== false,
    week, weekGoal, weekDone, weeks, next,
  };
}
const badgeDate = (m, st) => state.settings.badges?.[m] || (st.best >= m ? "earned" : "");
// call after progress is saved; returns a newly reached milestone (and stores its date)
function checkMilestones() {
  const st = streaks(), b = (state.settings.badges ||= {});
  let hit = 0;
  for (const m of MILESTONES) if (st.best >= m && !b[m]) { b[m] = today(); hit = m; }
  if (hit) save();
  return hit;
}
const MS_NAMES = { 5: "Rozbeh", 7: "Týždeň", 10: "Desiatka", 20: "Dvadsiatka", 30: "Mesiac", 60: "Dva mesiace", 90: "Tri mesiace", 100: "Stovka", 150: "Stopäťdesiatka", 200: "Dvestovka", 250: "Dvestopäťdesiatka", 365: "Celý rok" };
function badgesHTML(st) {
  return `<ul class="badges" role="list">${MILESTONES.map((m) => {
    const got = badgeDate(m, st);
    const tier = m >= 150 ? "gold" : m >= 30 ? "silver" : "bronze";
    return `<li class="badge ${got ? tier : "locked"}" title="${got ? `Získané${got !== "earned" ? " " + fmtD(got) : ""}` : `Ešte nemáš: ${nDni(m)} v rade`}">
      <span class="medal" aria-hidden="true"><b>${m}</b><small>dní</small></span>
      <span class="b-name">${MS_NAMES[m]}</span><span class="sr">${got ? "získaný odznak" : "zatiaľ nezískaný odznak"}: ${nDni(m)} v rade</span></li>`;
  }).join("")}</ul>`;
}
const DOW = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];
function streakCard(st) {
  const left = Math.max(0, st.min - st.todayPages);
  const todayTxt = st.readToday ? "Dnešok máš splnený." : st.todayPages ? `Dnes ${nStran(st.todayPages)}, ešte ${left} do splnenia dňa.` : st.cur ? `Prečítaj dnes aspoň ${nStran(st.min)}, nech séria pokračuje.` : `Prečítaj dnes aspoň ${nStran(st.min)} a začni novú sériu.`;
  const prevM = [...MILESTONES].reverse().find((m) => m <= st.cur) || 0;
  const np = st.next ? Math.round(((st.cur - prevM) / (st.next - prevM)) * 100) : 100;
  return `<section class="section card streak" aria-labelledby="h-streak">
    <div class="streak-main">
      <div class="flame-big ${st.readToday ? "lit" : st.cur ? "" : "out"}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2c1 3.5-1.6 5.2-3 7.6C7.6 12 7.5 14 8.3 15.6 6.6 15 5.6 13.4 5.7 11.6 4 13.4 3.8 16 4.7 18c1.4 3 4.4 4.4 7.3 4.4 4.4 0 8-3.1 8-7.6 0-3.6-2-5.4-3.4-7.3-.4 1.7-1.2 2.8-2.4 3.4C15.4 7.6 14.6 4.3 12 2z"/></svg></div>
      <div>
        <h2 id="h-streak">${st.cur ? `${nDni(st.cur)} v rade` : "Séria čítania"}</h2>
        <p class="muted">${todayTxt}</p>
        ${st.next ? `<div class="bar" role="progressbar" aria-valuenow="${st.cur}" aria-valuemin="${prevM}" aria-valuemax="${st.next}" aria-label="Do ďalšieho odznaku"><i style="width:${np}%"></i></div>
          <div class="prog-label"><span>Ďalší odznak: ${MS_NAMES[st.next]} (${nDni(st.next)})</span><b>ešte ${st.next - st.cur}</b></div>` : `<p><b>Máš všetky odznaky. Klobúk dole!</b></p>`}
      </div>
    </div>
    <div class="week">
      <div class="week-head"><b>Tento týždeň: ${st.weekDone} z ${st.weekGoal} dní</b>${st.weekDone >= st.weekGoal ? '<span class="chip">Cieľ splnený</span>' : ""}</div>
      <ol class="week-days">${st.week.map((x, i) => `<li class="${x.ok ? "ok" : x.joker ? "joker" : ""}${x.today ? " today" : ""}${x.future ? " future" : ""}"><span class="dot" aria-hidden="true"></span><span>${DOW[i]}</span><span class="sr">${x.ok ? "splnené" : x.joker ? "žolík" : x.future ? "ešte len príde" : x.today ? "dnes zatiaľ nie" : "bez čítania"}</span></li>`).join("")}</ol>
      <p class="hint">${st.weeks ? `Týždenný cieľ máš splnený ${st.weeks}× za sebou. ` : ""}${st.jokerOn ? (st.jokerLeft ? "Žolík na tento týždeň máš: jeden vynechaný deň sériu nepreruší." : "Žolík je na tento týždeň minutý, v pondelok dostaneš nový.") : ""}</p>
    </div>
  </section>`;
}

/* ---------- mesačné výzvy ----------
   Nová výzva = nový riadok tu. Na Domove je len vo svojom mesiaci, získaný odznak ostáva navždy.
   credits je len na zobrazenie, vypláca databáza (tabuľka challenges vo vyzvy.sql).
   settings.challenges[id] = { bookId, done: dátum dočítania, title, seen: pozvánka videná, paid: kredity vybavené }. Splnená je, keď je vybraná kniha dočítaná v danom mesiaci. */
const CHALLENGES = [
  { id: "2027-01", month: "Januárová výzva", name: "Kniha, ktorá čaká najdlhšie", badge: "Trpezlivá kniha", medal: ["JAN", "2027"], credits: 150,
    text: "Vyber si knihu, ktorú máš doma najdlhšie neprečítanú, a dočítaj ju do 31. januára.", until: "do 31. januára" },
];
const challengeNow = () => CHALLENGES.find((c) => today().startsWith(c.id));
// kredity sú len s účtom, v ukážke ich nesľubovať
const challengeReward = (c) => `odznak ${c.badge}${store === CloudStore && c.credits ? ` a ${nKreditov(c.credits)}` : ""}`;
const challengeState = (c) => state.settings.challenges?.[c.id] || {};
let pickAdded = ""; // výzva, do ktorej pôjde práve pridávaná kniha
// volá sa pri každom vykreslení, aby platila každá cesta k dočítaniu (tlačidlo, presun na policu, oprava dátumu)
function checkChallenges() {
  for (const c of CHALLENGES) {
    const x = state.settings.challenges?.[c.id], b = x && book(x.bookId);
    if (!b) continue;
    const ok = b.shelf === "read" && !b.pastRead && (b.endDate || "").startsWith(c.id);
    if (ok && !x.done) {
      x.done = b.endDate; x.title = b.title; save();
      whenQuiet(() => { if (!challengeState(c).done) return; toast(`Výzva splnená! Máš odznak ${c.badge}.`); claimChallenges(); });
    } else if (!ok && x.done && challengeNow() === c) { delete x.done; delete x.title; save(); } // omylom dočítaná; po skončení mesiaca odznak ostáva
  }
}
// počká, kým zmizne predošlá hláška
function whenQuiet(fn) { setTimeout(() => ($("#toast").classList.contains("show") ? whenQuiet(fn) : fn()), 700); }
function setChallengeBook(c, b) {
  const { done, title, ...x } = challengeState(c);
  (state.settings.challenges ||= {})[c.id] = { ...x, bookId: b.id };
  save();
}
const challengeMedal = (c, cls) => `<div class="badge ${cls} ch-medal" aria-hidden="true"><span class="medal"><b>${c.medal[0]}</b><small>${c.medal[1]}</small></span></div>`;
function challengeCard() {
  const c = challengeNow(); if (!c) return "";
  const x = challengeState(c), b = book(x.bookId);
  const end = new Date(+c.id.slice(0, 4), +c.id.slice(5), 0).getDate(), left = end - +today().slice(8);
  const leftTxt = left ? `${plural(left, "Ostáva", "Ostávajú", "Ostáva")} ${nDni(left)}` : "Dnes je posledný deň";
  const head = `<p class="eyebrow">${c.month}</p><h2 id="h-chal">${c.name}</h2>`;
  if (x.done) return `<section class="section card challenge" aria-labelledby="h-chal">${challengeMedal(c, "gold")}
    <div>${head}<p><b>Splnené!</b> „${esc(x.title)}“ sa konečne dočkala a odznak ${c.badge} je tvoj.${x.paid === true ? ` Pribudlo ti aj ${nKreditov(c.credits)}.` : ""}</p>
    <div class="row"><a class="btn ghost small" href="#odznaky">Pozrieť odznaky</a></div></div></section>`;
  if (!b) return `<section class="section card challenge" aria-labelledby="h-chal">${challengeMedal(c, "locked")}
    <div>${head}<p>${c.text} Získaš ${challengeReward(c)}.</p>
    <div class="row"><button type="button" class="btn small" data-chal="pick">Vybrať knihu</button><span class="hint">${leftTxt}</span></div></div></section>`;
  const p = pct(b);
  return `<section class="section card challenge" aria-labelledby="h-chal">
    <button type="button" class="book-tile ch-cover" data-open="${b.id}" aria-label="Otvoriť ${esc(b.title)}">${coverHTML(b)}</button>
    <div>${head}<p><b>${esc(b.title)}</b>${b.authors.length ? ` <span class="muted">${esc(b.authors.join(", "))}</span>` : ""}</p>
    ${b.pages && b.shelf === "reading" ? `<div class="bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Pokrok vo výzve"><i style="width:${p}%"></i></div>` : ""}
    <p class="hint">${b.shelf === "read" ? "Táto kniha nebola dočítaná v januári cez appku, vyber si inú." : `Dočítaj ju ${c.until}. ${leftTxt}.`}</p>
    <div class="row">${b.shelf === "reading" ? `<button type="button" class="btn small" data-progress="${b.id}">Zapísať pokrok</button>` : b.shelf === "read" ? "" : `<button type="button" class="btn small" data-chal="start">Začať čítať</button>`}
      <button type="button" class="btn quiet small" data-chal="pick">Zmeniť knihu</button></div></div></section>`;
}
// pozvánka hneď po otvorení appky: raz za výzvu na účet, len kto ešte nemá vybranú knihu (nie v ukážke ani pri prvom nastavení)
let appOpened = false;
function inviteToChallenge() {
  const c = challengeNow(), x = c && challengeState(c);
  if (!c || demo || x.seen || x.bookId || $("dialog[open]")) return;
  (state.settings.challenges ||= {})[c.id] = { ...x, seen: today() };
  save();
  const d = $("#miniDlg");
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>${c.month}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body ch-invite">
      ${challengeMedal(c, "gold")}
      <h3>${c.name}</h3>
      <p>${c.text} Získaš ${challengeReward(c)}.</p>
      <button type="button" class="btn" data-chal="pick" autofocus>Zapojiť sa</button>
      <form method="dialog"><button class="btn quiet small">Teraz nie</button></form>
      <p class="hint">Výzvu nájdeš celý mesiac aj na Domove.</p>
    </div>`;
  d.showModal();
}
function openChallengePick() {
  const c = challengeNow(); if (!c) { render(); return; }
  const d = $("#miniDlg"), cur = challengeState(c).bookId;
  const list = state.books.filter((b) => b.shelf !== "read").sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>Ktorá čaká najdlhšie?</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body">
      <p class="muted">${list.length ? "Navrchu sú knihy, ktoré máš v appke najdlhšie." : "Na poličke zatiaľ nemáš žiadnu neprečítanú knihu. Pridaj tú, ktorá ti doma čaká najdlhšie."}</p>
      <button type="button" class="btn ${list.length ? "ghost" : ""}" data-chal="add" style="width:100%;margin:12px 0">Pridať knihu, ktorá tu nie je</button>
      ${list.length > 10 ? `<label class="sr" for="chQ">Hľadať v mojich knihách</label><input id="chQ" type="search" placeholder="Hľadať v mojich knihách…" style="margin-bottom:12px">` : ""}
      <ul class="ch-list">${list.map((b) => `<li><button type="button" data-chal="book" data-chbook="${b.id}" aria-pressed="${b.id === cur}">${coverHTML(b)}
        <span><b>${esc(b.title)}</b><span class="muted">${esc(b.authors.join(", "))}</span><span class="hint">${SHELVES[b.shelf]} · pridané ${fmtD(ymd(new Date(b.addedAt)))}</span></span></button></li>`).join("")}</ul>
    </div>`;
  const q = $("#chQ", d);
  if (q) q.oninput = () => { const f = q.value.trim().toLowerCase(); $$(".ch-list li", d).forEach((li) => (li.hidden = !li.textContent.toLowerCase().includes(f))); };
  if (!d.open) d.showModal();
}
function challengeAct(act, id) {
  const c = challengeNow(); if (!c) { render(); return; }
  if (act === "pick") openChallengePick();
  else if (act === "add") { $("#miniDlg").close(); openAdd(); pickAdded = c.id; }
  else if (act === "book") { const b = book(id); if (!b) return; setChallengeBook(c, b); $("#miniDlg").close(); render(); toast(`„${b.title}“ je tvoja kniha do výzvy.`); }
  else if (act === "start") { const b = book(challengeState(c).bookId); if (!b) return; setShelf(b, "reading"); render(); toast(`Začínaš čítať „${b.title}“. Veľa zábavy!`); }
}
const finishedIn = (y) => state.books.filter((b) => b.shelf === "read" && b.endDate && b.endDate.startsWith(String(y)));

/* ---------- router ---------- */
const ROUTES = { domov: renderHome, kniznica: renderLibrary, priatelia: renderFriends, statistiky: renderStats, odznaky: renderBadges, citaty: renderQuotes, navrhy: () => renderAdmin(), navsteva: () => renderVisit() };
let libShelf = "all", libFilter = "", libSort = "manual", statYear = new Date().getFullYear(), quoteFilter = "";
function route() { const h = location.hash.slice(1).split("/")[0], r = h === "priatelky" ? "priatelia" : h; return ROUTES[r] ? r : "domov"; }
// kým nie je načítaná knižnica prihláseného človeka, žiadna adresa s # (ani logo či Späť) nesmie otvoriť appku
let ready = false;
function render() {
  if (!ready) { if ($("#main .welcome, #main #authForm")) renderAuth(); return; }
  const opening = !appOpened; appOpened = true;
  document.body.classList.toggle("bare", !state.settings.onboarded);
  if (!state.settings.onboarded) return renderOnboarding();
  const r = route();
  if (visit && r !== "navsteva") leaveVisit();
  const tab = r === "navsteva" ? "priatelia" : r;
  $$(".tabs a").forEach((a) => (a.dataset.route === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  checkChallenges();
  ROUTES[r]();
  showIncomingRec();
  if (opening) inviteToChallenge();
}
addEventListener("hashchange", () => { render(); $("#main").focus({ preventScroll: true }); scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }); });

/* ---------- views ---------- */
function greeting() {
  const h = new Date().getHours();
  const g = h < 10 ? "Dobré ráno" : h < 18 ? "Ahoj" : "Dobrý večer";
  return state.settings.name ? `${g}, ${esc(state.settings.name)}` : g;
}
const TAGLINES = {
  neutral: "Kam ťa dnes zavedie ďalšia kapitola?",
  fantasy: "Draci čakajú. Ktorý svet dnes otvoríš?",
  romance: "Ktorý príbeh ti dnes rozbúši srdce?",
  detective: "Stopy vedú k ďalšej kapitole. Pokračujeme vo vyšetrovaní?",
  horror: "Zhasni svetlo… a čítaj ďalej, ak sa odvážiš.",
  darkromance: "Niektoré lásky bolia. A práve tie sa najlepšie čítajú.",
  scifi: "Kurz je nastavený. Na ktorú planétu dnes pristaneme?",
  historical: "Sviečky horia. Do ktorého storočia sa dnes vrátime?",
  academia: "Vonku prší, lampa svieti. Ideálny večer na ďalšiu kapitolu.",
  mythology: "Bohovia majú svoje príbehy. Ktorý si vypočuješ dnes?",
  youngadult: "Ešte jedna kapitola a ideš spať. Sľubuješ?",
  adventure: "Mapa je rozprestretá, vietor fúka. Vyplávame?",
  chalet: "Vonku sneží, v krbe praská. Ešte jednu kapitolu?",
  cafe: "Káva je horúca a vonku leje. Netreba sa nikam ponáhľať.",
  forest: "Svetlušky už svietia. Kam ťa dnes zavedie cestička?",
  beach: "Vlny šumia, slnko hreje. Ideálny deň na knihu.",
  autumn: "Zabaľ sa do deky, lístie padá. Ktorý príbeh otvoríš?",
};

function renderHome() {
  const reading = state.books.filter((b) => b.shelf === "reading");
  const recd = state.books.filter((b) => b.shelf === "want" && b.recBy);
  const want = state.books.filter((b) => b.shelf === "want" && !b.recBy);
  const y = new Date().getFullYear();
  const done = finishedIn(y);
  const pages = done.reduce((s, b) => s + (b.pages || 0), 0);
  const st = streaks();
  const goal = state.settings.goal || 0;
  const gp = goal ? Math.min(100, Math.round((done.length / goal) * 100)) : 0;
  const allQ = state.books.flatMap((b) => (b.quotes || []).map((q) => ({ ...q, book: b })));
  const q = allQ.length ? allQ[Math.floor(Math.random() * allQ.length)] : null;

  $("#main").innerHTML = `
  <section class="hero">
    <div class="hello">
      <h1>${greeting()}</h1>
      <p>${TAGLINES[state.settings.genre]}</p>
      <div class="stats-mini">
        <div class="stat flame"><b>${st.cur}</b><span>${plural(st.cur, "deň", "dni", "dní")} v rade${st.cur && !st.readToday ? " – dnes ešte nie" : ""}</span></div>
        <div class="stat"><b>${done.length}</b><span>${plural(done.length, "kniha", "knihy", "kníh")} v roku ${y}</span></div>
        <div class="stat"><b>${pages.toLocaleString("sk-SK")}</b><span>${plural(pages, "strana", "strany", "strán")} v roku ${y}</span></div>
      </div>
    </div>
    <div class="card goal">
      <div class="ring" style="--p:${gp}" role="img" aria-label="Ročný cieľ: ${done.length} z ${goal}"><div><b>${done.length}/${goal}</b><small>ročný cieľ</small></div></div>
      <div>
        <h3>Čitateľská výzva ${y}</h3>
        <p class="muted">${goal ? (done.length >= goal ? "Cieľ splnený, klobúk dole! Zvýšiš si ho?" : `Ešte ${nKnih(goal - done.length)} do cieľa.`) : "Nastav si, koľko kníh chceš tento rok prečítať."}</p>
        <button class="btn ghost small" data-act="goal">Upraviť cieľ</button>
      </div>
    </div>
  </section>

  ${rescueHTML()}

  ${streakCard(st)}

  ${challengeCard()}

  ${requestsHTML()}

  ${isAdmin && adminPending ? `<section class="section"><a class="card admin-note" href="#navrhy"><b>${adminPending === 1 ? "1 návrh knihy čaká" : adminPending < 5 ? adminPending + " návrhy kníh čakajú" : adminPending + " návrhov kníh čaká"} na schválenie</b><span class="muted">Skontroluj ich a pridaj do spoločnej databázy.</span></a></section>` : ""}

  ${adminNotesHTML()}

  ${mutedHTML()}

  ${notesHTML(true)}

  ${inboxHTML()}

  <section class="section" aria-labelledby="h-reading">
    <div class="section-head"><h2 id="h-reading">Práve čítam</h2>${reading.length ? `<a class="btn quiet small" href="#kniznica" data-shelf="reading">Všetky (${reading.length})</a>` : ""}</div>
    ${reading.length ? `<div class="reading-list">${reading.slice(0, 6).map(readingCard).join("")}</div>` : `
      <div class="empty"><h3>${state.books.length ? "Momentálne nič nečítaš" : "Tvoja polička je zatiaľ prázdna"}</h3>
      <p>${state.books.length ? "Vyber si niečo z poličky Chcem si prečítať, alebo pridaj novú knihu." : "Vyhľadaj prvú knihu podľa názvu alebo naskenuj čiarový kód."}</p>
      <div class="row" style="justify-content:center"><button class="btn" data-act="add">Pridať knihu</button>${state.books.length ? "" : `<button class="btn ghost" data-act="goodreads">Preniesť z Goodreads</button>`}</div></div>`}
  </section>

  ${q ? `<section class="section" aria-labelledby="h-q"><h2 id="h-q" class="sr">Citát dňa</h2>
    <blockquote class="card quote-card">${esc(q.text)}<cite>— ${esc(q.book.title)}${q.page ? `, s. ${esc(q.page)}` : ""}</cite></blockquote></section>` : ""}

  ${recd.length ? `<section class="section" aria-labelledby="h-rec">
    <div class="section-head"><h2 id="h-rec">Odporúčania od priateľov</h2></div>
    <div class="card book-grid">${recd.slice(0, 6).map(tile).join("")}</div></section>` : ""}

  ${want.length ? `<section class="section" aria-labelledby="h-want">
    <div class="section-head"><h2 id="h-want">Ďalšie na rade</h2><a class="btn quiet small" href="#kniznica" data-shelf="want">Všetky (${want.length + recd.length})</a></div>
    <div class="card book-grid">${want.slice(0, 6).map(tile).join("")}</div></section>` : ""}
  `;
}

function readingCard(b) {
  const p = pct(b);
  return `<article class="card reading">
    <button class="book-tile" data-open="${b.id}" aria-label="Otvoriť ${esc(b.title)}">${coverHTML(b)}</button>
    <div>
      <h3>${esc(b.title)}</h3>
      <div class="author">${esc(b.authors.join(", ") || "Neznámy autor")}</div>
      ${b.pages ? `<div class="bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Pokrok"><i style="width:${p}%"></i></div>
      <div class="prog-label"><span>Strana ${b.currentPage || 0} z ${b.pages}</span><b>${p} %</b></div>` : `<p class="muted">Strana ${b.currentPage || 0}</p>`}
      <div class="row" style="margin-top:12px"><button class="btn small" data-progress="${b.id}">Zapísať pokrok</button><button class="btn ghost small" data-finish="${b.id}">Dočítané</button></div>
    </div>
  </article>`;
}

function tile(b) {
  return `<button class="book-tile" data-open="${b.id}">
    ${coverHTML(b)}
    <span class="t">${esc(b.title)}</span>
    <span class="a">${esc(b.authors.join(", "))}</span>
    ${b.shelf === "reading" && b.pages ? `<span class="mini-bar" aria-label="${pct(b)} % prečítané"><i style="width:${pct(b)}%"></i></span>` : ""}
    ${b.shelf === "read" ? starsStatic(b.rating) : ""}
    ${b.recBy && b.shelf === "want" ? `<span class="rec-tag">odporúča ${esc(b.recBy.from || "niekto z priateľov")}</span>` : ""}
  </button>`;
}

/* ---------- fotenie obálok a chrbtov: fotoaparát v appke, orezanie bez pozadia ----------
   Fotka sa oreže podľa štyroch rohov (vyrovná sa aj sklon a perspektíva) a uloží ku knihe ako malý JPEG:
   b.spinePhoto = { src: "data:image/jpeg;base64,…", r: šírka / výška }. */
const SPINE_H = 480;                 // výška uloženej fotky v bodoch (polica má na výšku najviac 166 px)
const SPINE_R = [0.035, 0.6];        // rozumný pomer šírka / výška chrbta
const CAM = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" fill="currentColor"/></svg>';
// čo sa fotí: povolený pomer šírka / výška, predvolený rámik a texty
const SHOTS = {
  spine: { R: SPINE_R, auto: [0.035, 0.26], def: 0.15, cam: "Odfoť chrbát", crop: "Orež chrbát", of: "chrbta", tip: "Zarovnaj chrbát do rámika a foť zblízka. Kniha môže stáť medzi ostatnými.", bad: "chrbát má byť na výšku", ok: "Postaviť na poličku", prev: "Na poličke" },
  cover: { R: [0.4, 1.45], auto: [0.5, 1.15], def: 0.66, cam: "Odfoť obálku", crop: "Orež obálku", of: "obálky", tip: "Zarovnaj obálku do rámika. Pozadie potom odrežem.", bad: "obálka má byť celá vo výreze", ok: "Použiť obálku", prev: "Výsledok" },
};
const SPINE_SRC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

// overená fotka chrbta alebo null (záloha či cudzie dáta môžu obsahovať čokoľvek)
function spinePhoto(b) {
  const p = b && b.spinePhoto;
  if (!p || typeof p.src !== "string" || p.src.length > 200000 || !SPINE_SRC.test(p.src)) return null;
  const r = Number(p.r);
  return r > 0 ? { src: p.src, r: Math.min(SPINE_R[1], Math.max(SPINE_R[0], r)) } : null;
}
const spinePhotoHTML = (p) => `<span class="sb-body spine photo" style="--r:${p.r.toFixed(4)}"><img src="${p.src}" alt="" draggable="false"></span>`;

// blok v detaile knihy
function spineBlockHTML(b) {
  const p = spinePhoto(b);
  return `<div class="spine-block">${p ? `<span class="spine-thumb" style="--r:${p.r.toFixed(4)}"><img src="${p.src}" alt="Chrbát knihy z tvojej fotky"></span>` : ""}
    <button type="button" class="btn ghost small" data-spine="${esc(b.id)}">${CAM}${p ? "Zmeniť chrbát" : "Odfotiť chrbát"}</button></div>`;
}

/* ---------- geometria ---------- */
// zobrazenie jednotkového štvorca na štvoruholník [ľavý horný, pravý horný, pravý dolný, ľavý dolný]
function quadMap(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; };
}
const quadDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function quadRatio(q) {
  const w = (quadDist(q[0], q[1]) + quadDist(q[3], q[2])) / 2, h = (quadDist(q[0], q[3]) + quadDist(q[1], q[2])) / 2;
  return w / h;
}
// rohy musia tvoriť vypuklý štvoruholník v správnom poradí a dosť veľký na čitateľnú fotku
function quadOk(q, R = SPINE_R) {
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 0) return false;
  }
  const r = quadRatio(q);
  return r >= R[0] && r <= R[1] && quadDist(q[0], q[3]) >= 60 && quadDist(q[0], q[1]) >= 6 && quadDist(q[3], q[2]) >= 6;
}
// vyrovnaný výrez ako canvas vysoký h bodov
function warpQuad(px, q, h) {
  const w = Math.max(4, Math.round(h * quadRatio(q))), map = quadMap(q);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d"), out = ctx.createImageData(w, h), o = out.data, s = px.data, W = px.width, H = px.height;
  let k = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    const p = map((x + 0.5) / w, (y + 0.5) / h);
    const fx = Math.min(W - 1.001, Math.max(0, p[0] - 0.5)), fy = Math.min(H - 1.001, Math.max(0, p[1] - 0.5));
    const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, i = (iy * W + ix) * 4, j = i + W * 4;
    for (let n = 0; n < 3; n++) o[k + n] = (s[i + n] * (1 - tx) + s[i + 4 + n] * tx) * (1 - ty) + (s[j + n] * (1 - tx) + s[j + 4 + n] * tx) * ty;
    o[k + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return c;
}
function cutPhoto(px, q) {
  const big = warpQuad(px, q, SPINE_H * 2), c = document.createElement("canvas");
  c.height = SPINE_H; c.width = Math.max(4, Math.round(big.width / 2));
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(big, 0, 0, c.width, c.height);
  let src, k = 0.86; // spolu najviac 60 000 znakov, dlhšie fotky by návšteva kamarátky nenačítala
  do { src = c.toDataURL("image/jpeg", k); k -= 0.12; } while (src.length > 60000 && k > 0.2);
  return { src, r: +quadRatio(q).toFixed(4) };
}
// fotka (už správne otočená podľa mobilu) zmenšená na najviac 1600 bodov
function photoCanvas(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("image")); };
    img.src = url;
  });
}
function turnCanvas(c) {
  const t = document.createElement("canvas"); t.width = c.height; t.height = c.width;
  const x = t.getContext("2d"); x.translate(t.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0);
  return t;
}

// nájde na fotke knihu na inak zafarbenom pozadí; keď si nie je istá, vráti null a ostane predvolený rámik
function findQuad(canvas, R) {
  const k = 220 / Math.max(canvas.width, canvas.height), w = Math.round(canvas.width * k), h = Math.round(canvas.height * k), n = w * h;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(canvas, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  // farby pozadia = farby pri okraji fotky
  const bg = []; let total = 0;
  for (let i = 0; i < n; i++) {
    const X = i % w, Y = (i / w) | 0;
    if (X > 3 && X < w - 4 && Y > 3 && Y < h - 4) continue;
    total++;
    const p = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
    const g = bg.find((b) => Math.hypot(b.c[0] - p[0], b.c[1] - p[1], b.c[2] - p[2]) < 34);
    if (g) { g.n++; for (let j = 0; j < 3; j++) g.c[j] += (p[j] - g.c[j]) / g.n; } else bg.push({ c: p, n: 1 });
  }
  const cols = bg.filter((b) => b.n > total * 0.03).map((b) => b.c);
  const like = new Uint8Array(n);
  for (let i = 0; i < n; i++) like[i] = cols.some((b) => Math.hypot(b[0] - d[i * 4], b[1] - d[i * 4 + 1], b[2] - d[i * 4 + 2]) < 42) ? 1 : 0;
  // pozadie sa rozlieva od okraja, takže podobná farba uprostred obálky neprekáža
  const out = new Uint8Array(n), st = [];
  const flood = (i) => { if (!out[i] && like[i]) { out[i] = 1; st.push(i); } };
  for (let X = 0; X < w; X++) { flood(X); flood((h - 1) * w + X); }
  for (let Y = 0; Y < h; Y++) { flood(Y * w); flood(Y * w + w - 1); }
  while (st.length) { const i = st.pop(), X = i % w; if (X) flood(i - 1); if (X < w - 1) flood(i + 1); if (i >= w) flood(i - w); if (i < n - w) flood(i + w); }
  // dva kroky zúženia odstránia drobné šmuhy a tenké prepojenia
  let m = out.map((v) => 1 - v);
  const T = 2;
  for (let t = 0; t < T; t++) { const e = new Uint8Array(n); for (let i = w; i < n - w; i++) { const X = i % w; if (X && X < w - 1) e[i] = m[i] & m[i - 1] & m[i + 1] & m[i - w] & m[i + w]; } m = e; }
  let best = null;
  const seen = new Uint8Array(n);
  for (let s0 = 0; s0 < n; s0++) {
    if (!m[s0] || seen[s0]) continue;
    const list = [s0]; seen[s0] = 1;
    for (let j = 0; j < list.length; j++) { const i = list[j]; for (const v of [i - 1, i + 1, i - w, i + w]) if (m[v] && !seen[v]) { seen[v] = 1; list.push(v); } }
    if (!best || list.length > best.length) best = list;
  }
  if (!best || best.length < n * 0.04) return null;
  const ext = [null, null, null, null], val = [1e9, -1e9, -1e9, 1e9];
  best.forEach((i) => {
    const X = i % w, Y = (i / w) | 0, a = X + Y, b = X - Y;
    if (a < val[0]) { val[0] = a; ext[0] = [X, Y]; } if (b > val[1]) { val[1] = b; ext[1] = [X, Y]; }
    if (a > val[2]) { val[2] = a; ext[2] = [X, Y]; } if (b < val[3]) { val[3] = b; ext[3] = [X, Y]; }
  });
  const area = Math.abs(ext.reduce((t, p, i) => { const q = ext[(i + 1) % 4]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const fill = best.length / (area || 1);
  if (fill < 0.9 || fill > 1.12) return null;
  // späť o zúženie, mínus kúsok, aby na kraji neostal prúžok pozadia
  const g = T - 0.6, sg = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const q = ext.map((p, i) => [Math.min(canvas.width, Math.max(0, (p[0] + 0.5 + sg[i][0] * g) / k)), Math.min(canvas.height, Math.max(0, (p[1] + 0.5 + sg[i][1] * g) / k))]);
  return quadOk(q, R) ? q : null;
}
// predvolený rámik uprostred fotky W × H, rovnaký ako vidno vo fotoaparáte
function guideQuad(W, H, def) {
  const h = Math.min(H * 0.86, (W * 0.86) / def), w = h * def, x = (W - w) / 2, y = (H - h) / 2;
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}

/* ---------- dialóg: fotoaparát → orezanie ---------- */
// o = { kind: "cover" | "spine", title, onSave({ src, r }), onDelete? }
const CORNERS = ["Ľavý horný roh", "Pravý horný roh", "Pravý dolný roh", "Ľavý dolný roh"];
const spineHead = (t) => `<form method="dialog" class="sheet-head"><h2 id="spineTitle">${t}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>`;
const pickBtn = (cls) => `<label class="btn ghost ${cls}">Vybrať z fotiek<input type="file" accept="image/*" class="sr" data-shot-file></label>`;
let camStream = null, camRun = 0;
function stopCam() { camRun++; if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; } }
$("#spineDlg").addEventListener("close", stopCam);

async function openPhoto(o) {
  stopCam();
  const d = $("#spineDlg"), k = SHOTS[o.kind], run = camRun;
  d.innerHTML = `${spineHead(k.cam)}<div class="sheet-body">
    <p class="spine-how" data-cam-tip>${o.title ? `<b>${esc(o.title)}</b>. ` : ""}${k.tip}</p>
    <div class="cam-stage" data-cam hidden><video playsinline muted autoplay></video>
      <svg aria-hidden="true" preserveAspectRatio="none"><path class="dim" fill-rule="evenodd"/><polygon class="edge"/></svg></div>
    <p class="hint" role="status" data-cam-msg>Spúšťam fotoaparát…</p>
    <div class="row cam-acts"><button type="button" class="btn" data-shoot hidden>${CAM}Odfotiť</button>
      <label class="btn" data-native hidden>${CAM}Otvoriť fotoaparát<input type="file" accept="image/*" capture="environment" class="sr" data-shot-file></label>${pickBtn("")}</div>
    <p class="hint warn" role="alert" data-spine-err></p>
    ${o.onDelete ? `<div class="block"><button type="button" class="btn quiet small" data-spine-del>Vrátiť pôvodný chrbát</button></div>` : ""}</div>`;
  bindShotFiles(d, o);
  const del = $("[data-spine-del]", d);
  if (del) del.onclick = () => { d.close(); o.onDelete(); };
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  const msg = $("[data-cam-msg]", d), stage = $("[data-cam]", d), video = $("video", d), shoot = $("[data-shoot]", d);
  const fallback = (text) => { stage.hidden = shoot.hidden = true; msg.hidden = false; msg.textContent = text; $("[data-native]", d).hidden = false; };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fallback("Tento prehliadač nepustí fotoaparát priamo do appky. Otvor fotoaparát telefónu alebo vyber hotovú fotku.");
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    // dialóg sa medzitým zavrel alebo prešiel na orezanie
    if (run !== camRun || !d.open) { st.getTracks().forEach((t) => t.stop()); return; }
    camStream = st; video.srcObject = st;
    const frame = () => {
      const W = video.videoWidth, H = video.videoHeight; if (!W) return;
      stage.style.setProperty("--ar", W / H);
      const svg = $("svg", stage), pts = guideQuad(W, H, k.def).map((p) => p.map((v) => v.toFixed(1)).join(","));
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      $(".edge", svg).setAttribute("points", pts.join(" "));
      $(".dim", svg).setAttribute("d", `M0 0H${W}V${H}H0ZM${pts.join("L")}Z`);
    };
    video.onloadedmetadata = video.onresize = frame;
    await video.play();
    if (run !== camRun) return;
    frame(); stage.hidden = false; msg.hidden = true; shoot.hidden = false; shoot.focus({ preventScroll: true });
    shoot.onclick = () => {
      const W = video.videoWidth, H = video.videoHeight; if (!W) return;
      const z = Math.min(1, 1600 / Math.max(W, H)), c = document.createElement("canvas");
      c.width = Math.round(W * z); c.height = Math.round(H * z);
      c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
      stopCam(); cropPhoto(o, c);
    };
  } catch (e) {
    if (run !== camRun) return;
    stopCam();
    console.warn(e);
    fallback(e && e.name === "NotAllowedError" ? "Fotoaparát nie je povolený. Povoľ ho v prehliadači, otvor fotoaparát telefónu alebo vyber hotovú fotku." : "Fotoaparát sa nepodarilo spustiť. Otvor fotoaparát telefónu alebo vyber hotovú fotku.");
  }
}
function bindShotFiles(d, o) {
  $$("[data-shot-file]", d).forEach((inp) => (inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try { const c = await photoCanvas(f); if (d.open) { stopCam(); cropPhoto(o, c); } }
    catch { $("[data-spine-err]", d).textContent = "Túto fotku sa nepodarilo otvoriť. Skús ju odfotiť znova alebo vyber fotku JPG."; inp.value = ""; }
  }));
}
function openSpine(id) {
  const b = book(id); if (!b) return;
  openPhoto({ kind: "spine", title: b.title,
    onSave: (p) => { const old = b.spinePhoto; b.spinePhoto = p; save(); showSpine(b, old); },
    onDelete: spinePhoto(b) && (() => {
      const old = b.spinePhoto; delete b.spinePhoto; save();
      if ($("#bookDlg").open) $("#bookDlg").close();
      render();
      toast("Na poličke je zasa pôvodný chrbát.", { label: "Späť", fn: () => { b.spinePhoto = old; save(); render(); } });
    }) });
}
function openCoverPhoto(id) {
  const b = book(id); if (!b) return;
  openPhoto({ kind: "cover", title: b.title, onSave: (p) => {
    b.cover = p.src; save(); openBook(b.id); render();
    toast("Obálka uložená.", canSuggest() ? { label: "Poslať do databázy", fn: () => openSuggest(b.id) } : undefined);
  } });
}

function cropPhoto(o, canvas) {
  const d = $("#spineDlg"), k = SHOTS[o.kind];
  d.innerHTML = `${spineHead(k.crop)}<div class="sheet-body">
    <p class="spine-how"><span data-found></span>Potiahni štyri body na rohy ${k.of}. Ťahaním vnútri posunieš celý výrez.</p>
    <div class="spine-work is-${o.kind}">
      <div class="spine-stage"><canvas data-photo></canvas>
        <svg aria-hidden="true" preserveAspectRatio="none"><path class="dim" fill-rule="evenodd"/><polygon class="edge"/></svg>
        ${CORNERS.map((n, i) => `<button type="button" class="spine-dot c${i}" data-dot="${i}" aria-label="${n}, posúvaj šípkami"></button>`).join("")}
        <canvas class="spine-loupe" width="240" height="240" hidden aria-hidden="true"></canvas></div>
      <figure class="spine-prev"><canvas data-prev></canvas><figcaption>${k.prev}</figcaption></figure>
    </div>
    <p class="hint warn" role="alert" data-spine-err></p>
    <div class="row spine-acts"><button type="button" class="btn" data-spine-ok>${k.ok}</button><button type="button" class="btn ghost" data-spine-turn>Otočiť fotku</button></div>
    <div class="row spine-again"><button type="button" class="btn quiet small" data-again>${CAM}Odfotiť znova</button>${pickBtn("quiet small")}</div></div>`;
  bindShotFiles(d, o);
  $("[data-again]", d).onclick = () => openPhoto(o);
  const stage = $(".spine-stage", d), view = $("[data-photo]", d), svg = $("svg", stage), loupe = $(".spine-loupe", d), prev = $("[data-prev]", d);
  const dots = $$("[data-dot]", d), err = $("[data-spine-err]", d), ok = $("[data-spine-ok]", d);
  let W, H, px, q, raf = 0;

  const setPhoto = (c) => {
    canvas = c; W = c.width; H = c.height;
    px = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H);
    view.width = W; view.height = H; view.getContext("2d").drawImage(c, 0, 0);
    stage.style.setProperty("--ar", W / H);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const found = findQuad(c, k.auto);
    q = found || guideQuad(W, H, k.def);
    $("[data-found]", d).textContent = found ? "Okraje sa našli automaticky, skontroluj ich. " : "";
    paint();
  };
  const paint = () => {
    const pts = q.map((p) => p.map((v) => v.toFixed(1)).join(","));
    $(".edge", svg).setAttribute("points", pts.join(" "));
    $(".dim", svg).setAttribute("d", `M0 0H${W}V${H}H0ZM${pts.join("L")}Z`);
    dots.forEach((el, i) => { el.style.left = (q[i][0] / W) * 100 + "%"; el.style.top = (q[i][1] / H) * 100 + "%"; });
    const good = quadOk(q, k.R);
    ok.disabled = !good;
    err.textContent = good ? "" : `Takto výrez nevyjde. Daj každý bod na svoj roh ${k.of}, ${k.bad}.`;
    cancelAnimationFrame(raf);
    if (good) raf = requestAnimationFrame(() => {
      const c = warpQuad(px, q, 332); prev.width = c.width; prev.height = c.height; prev.getContext("2d").drawImage(c, 0, 0);
    });
  };
  const zoom = (i) => {
    loupe.hidden = i < 0; if (i < 0) return;
    const r = stage.getBoundingClientRect(), half = (W / r.width) * 22, x = loupe.getContext("2d"), [cx, cy] = q[i], z = 120 / half;
    x.fillStyle = "#111"; x.fillRect(0, 0, 240, 240);
    x.drawImage(canvas, (0 - cx) * z + 120, (0 - cy) * z + 120, W * z, H * z);
    x.lineWidth = 3; x.strokeStyle = "#ffd54a"; x.beginPath();
    q.forEach((p, n) => x[n ? "lineTo" : "moveTo"]((p[0] - cx) * z + 120, (p[1] - cy) * z + 120)); x.closePath(); x.stroke();
    // lupa je vždy na opačnej strane ako prst
    loupe.classList.toggle("right", cx < W / 2);
    loupe.classList.toggle("low", cy < H / 2);
  };
  const clampPt = (p) => [Math.min(W, Math.max(0, p[0])), Math.min(H, Math.max(0, p[1]))];

  let drag = null;
  const at = (e) => { const r = stage.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H, W / r.width]; };
  stage.onpointerdown = (e) => {
    if (drag || (e.pointerType === "mouse" && e.button)) return;
    const [x, y, u] = at(e), dot = e.target.closest("[data-dot]");
    let i = dot ? +dot.dataset.dot : -1;
    if (i < 0) {
      // ťuknutie blízko rohu chytí najbližší roh, inak sa hýbe celý výrez
      const near = q.map((p, n) => [Math.hypot(p[0] - x, p[1] - y) / u, n]).sort((a, z) => a[0] - z[0])[0];
      if (near[0] < 30) i = near[1];
    }
    drag = { id: e.pointerId, i, x, y, q: q.map((p) => [...p]) };
    stage.setPointerCapture(e.pointerId);
    e.preventDefault();
    if (i >= 0) { dots[i].focus({ preventScroll: true }); zoom(i); }
  };
  stage.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = at(e); let dx = x - drag.x, dy = y - drag.y;
    if (drag.i >= 0) q[drag.i] = clampPt([drag.q[drag.i][0] + dx, drag.q[drag.i][1] + dy]);
    else {
      const xs = drag.q.map((p) => p[0]), ys = drag.q.map((p) => p[1]);
      dx = Math.min(W - Math.max(...xs), Math.max(-Math.min(...xs), dx)); dy = Math.min(H - Math.max(...ys), Math.max(-Math.min(...ys), dy));
      q = drag.q.map((p) => [p[0] + dx, p[1] + dy]);
    }
    paint(); if (drag.i >= 0) zoom(drag.i);
  };
  stage.onpointerup = stage.onpointercancel = (e) => { if (drag && e.pointerId === drag.id) { drag = null; zoom(-1); } };
  dots.forEach((el, i) => {
    el.onkeydown = (e) => {
      const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!v) return;
      e.preventDefault();
      const n = (e.shiftKey ? 20 : 4) * (H / 1000);
      q[i] = clampPt([q[i][0] + v[0] * n, q[i][1] + v[1] * n]); paint(); zoom(i);
    };
    el.onblur = () => { if (!drag) zoom(-1); };
  });
  $("[data-spine-turn]", d).onclick = () => setPhoto(turnCanvas(canvas));
  ok.onclick = () => {
    if (!quadOk(q, k.R)) return;
    const p = cutPhoto(px, q);
    d.close(); o.onSave(p);
  };
  setPhoto(canvas);
  d.scrollTop = 0;
}
// po uložení knihu rovno ukážem na poličke
function showSpine(b, old) {
  const undo = { label: "Späť", fn: () => { if (old) b.spinePhoto = old; else delete b.spinePhoto; save(); render(); } };
  if ($("#bookDlg").open) $("#bookDlg").close();
  shelfView = "spines"; localStorage.setItem("zalozka:shelfView", shelfView);
  libShelf = "all"; libFilter = "";
  const wait = route() !== "kniznica";
  if (wait) location.hash = "#kniznica"; else renderLibrary();
  setTimeout(() => {
    const el = $(`.sb[data-id="${b.id}"]`) || (b.shelf === "dnf" && $(".dnf-box")); if (!el) return;
    el.scrollIntoView({ block: "center", behavior: reduceMotion() ? "auto" : "smooth" });
    if (!reduceMotion()) el.animate([{ transform: "translateY(-46px)", opacity: 0 }, { transform: "translateY(4px)", opacity: 1, offset: 0.75 }, { transform: "none" }], { duration: 560, delay: 250, easing: "ease-out", fill: "backwards" });
    el.focus({ preventScroll: true });
  }, wait ? 400 : 0);
  toast(`„${b.title}“ má na poličke svoj skutočný chrbát.`, undo);
}

/* ---------- library: virtual bookcase with drag & drop ---------- */
const SHELF_ORDER = ["reading", "want", "read"];
const manualKey = (b) => (typeof b.order === "number" ? b.order : -(b.addedAt || 0));
const LIB_SORTERS = {
  manual: (a, b) => manualKey(a) - manualKey(b),
  added: (a, b) => b.addedAt - a.addedAt,
  title: (a, b) => a.title.localeCompare(b.title, "sk"),
  author: (a, b) => (a.authors[0] || "").localeCompare(b.authors[0] || "", "sk"),
  rating: (a, b) => (b.rating || 0) - (a.rating || 0),
  finished: (a, b) => (b.endDate || "").localeCompare(a.endDate || ""),
};
let shelfView = localStorage.getItem("zalozka:shelfView") || "spines";
const shelfBooks = (shelf, sorter = LIB_SORTERS.manual) => state.books.filter((b) => b.shelf === shelf).sort(sorter);
// zóna = polica hlavnej skrinky (reading/want/read) alebo vlastná skrinka „c:<id>“
const inCase = (b) => !!(b.caseId && caseById(b.caseId));
function zoneBooks(zone, sorter = LIB_SORTERS.manual) {
  if (zone.startsWith("c:")) { const id = zone.slice(2); return state.books.filter((b) => b.caseId === id).sort(sorter); }
  return state.books.filter((b) => b.shelf === zone && (libShelf !== "all" || !inCase(b))).sort(sorter);
}
const bookZone = (b) => (inCase(b) ? "c:" + b.caseId : b.shelf);

/* čitateľnosť chrbtov: krátky názov (bez podtitulu), trieda podľa dĺžky, svetlý chrbát, autor sa zmestí na šírku */
const spineTitle = (t) => { const x = String(t).split(/\s[:–—-]\s|:\s/)[0].trim(); return x.length >= 3 ? x : t; };
const isLightInk = (ink) => /^#1f1a16$/i.test(ink) || /^#[0-4]/.test(ink);
function spineCls(title, w, ink) {
  const n = title.length;
  return `${w < 36 ? " thin" : ""}${n > 30 ? " xlong" : n > 16 ? " long" : ""}${isLightInk(ink) ? " lt" : ""}`;
}
const authorFit = (a, w) => (a ? Math.min(7.5, Math.max(5.2, (w - 5) / (a.length * 0.78))).toFixed(2) : 7.5);

// visit = kniha na návšteve u kamarátky: dá sa len pozrieť
function shelfBook(b, visit) {
  const h = hueOf(b.id + b.title);
  const label = `${b.title}${b.authors.length ? ", " + b.authors.join(", ") : ""}${b.shelf === "reading" && b.pages ? `, prečítané ${pct(b)} %` : ""}${b.shelf === "read" && b.rating ? `, ${b.rating} z 5 hviezdičiek` : ""}`;
  const mark = b.shelf === "reading" ? `<span class="bm" aria-hidden="true"></span>` : "";
  let body, hfStyle = "";
  if (shelfView === "covers") {
    body = `<span class="sb-body face">${coverHTML(b)}</span>`;
  } else if (spinePhoto(b)) {
    hfStyle = ` style="--hf:${(0.9 + (hueOf(b.id) % 11) / 100).toFixed(2)}"`;
    body = spinePhotoHTML(spinePhoto(b));
  } else {
    const w = Math.round(Math.max(26, Math.min(60, 18 + (b.pages || 260) / 15)));
    const hf = (0.8 + (hueOf(b.id) % 21) / 100).toFixed(2);
    hfStyle = ` style="--hf:${hf}"`;
    const [bg, ink] = spineColors(b);
    const v = hueOf(b.title + "v") % 3;
    const author = (b.authors[0] || "").split(" ").pop();
    const title = spineTitle(b.title);
    body = `<span class="sb-body spine v${v}${spineCls(title, w, ink)}" style="--w:${w};--c:${bg};--ink:${ink};--af:${authorFit(author, w)}"><span class="sp-t"><span>${esc(title)}</span></span>${author ? `<span class="sp-a">${esc(author)}</span>` : ""}<span class="sp-logo"></span></span>`;
  }
  return `<button type="button" class="sb" ${visit ? `data-vbook="${esc(b.id)}"` : `data-open="${b.id}" data-id="${b.id}" aria-describedby="dndHelp"`} title="${esc(b.title)}" aria-label="${esc(label)}"${hfStyle}>${mark}${body}</button>`;
}

/* farba chrbta: z obálky (ak to server obrázka dovolí), inak klasická farba knižnej väzby */
const BINDINGS = [["#5b1a1e", "#f0dcae"], ["#1d2e4a", "#e9d8a6"], ["#21402f", "#eadbb0"], ["#c9a24a", "#2a1d0c"], ["#e8dfcc", "#3a2a1a"], ["#151515", "#e3c36f"], ["#2f5d62", "#f4ead2"], ["#7a3b1d", "#f3e2bd"], ["#40304f", "#eadcc0"], ["#8c1c13", "#f6e7c1"], ["#d8c3a5", "#4a2c18"], ["#3c3c3c", "#f1e6cf"]];
function spineColors(b) {
  if (b.spine && b.spine.bg) return [b.spine.bg, b.spine.ink];
  return BINDINGS[hueOf(b.title + (b.authors[0] || "")) % BINDINGS.length];
}
const spineTried = new Set();
let spineSaveT;
function paintSpines() {
  state.books.filter((b) => b.cover && !(b.spine && b.spine.src === b.cover) && !spineTried.has(b.cover)).forEach((b) => {
    spineTried.add(b.cover);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.onload = () => {
      try {
        if (img.naturalWidth < 20) return;
        const c = document.createElement("canvas"); c.width = 24; c.height = 36;
        const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 24, 36);
        const d = x.getImageData(0, 0, 24, 36).data;
        const buckets = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], bl = d[i + 2];
          const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
          const key = (r >> 5) * 64 + (g >> 5) * 8 + (bl >> 5);
          const e = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0, w: 0 };
          const wgt = 1 + ((mx - mn) / 255) * 1.5; // farebnejšie pixely majú väčšiu váhu
          e.n++; e.w += wgt; e.r += r; e.g += g; e.b += bl; buckets.set(key, e);
        }
        const top = [...buckets.values()].sort((a, z) => z.w - a.w)[0];
        let r = top.r / top.n, g = top.g / top.n, bl = top.b / top.n;
        const lum = (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
        const ink = lum > 0.58 ? "#1f1a16" : "#f6ecd6";
        const hex = "#" + [r, g, bl].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
        b.spine = { bg: hex, ink, src: b.cover };
        clearTimeout(spineSaveT); spineSaveT = setTimeout(save, 1500);
        $$(`.sb[data-id="${b.id}"] .spine`).forEach((el) => { el.style.setProperty("--c", hex); el.style.setProperty("--ink", ink); });
      } catch (e) { /* server obrázka nedovolil čítať farby */ }
    };
    img.src = b.cover + (b.cover.includes("?") ? "&" : "?") + "zf=1";
  });
}

function renderLibrary() {
  const counts = { reading: 0, want: 0, read: 0, dnf: 0 };
  state.books.forEach((b) => counts[b.shelf] !== undefined && counts[b.shelf]++);
  const f = libFilter.toLowerCase();
  const all = libShelf === "all";
  const zones = all ? SHELF_ORDER : [libShelf];
  const showDecor = !f && all;
  const tabs = [["all", "Celá knižnica", state.books.length - counts.dnf], ...SHELF_ORDER.map((k) => [k, SHELVES[k], counts[k]])];
  const sorter = LIB_SORTERS[libSort] || LIB_SORTERS.manual;
  const filt = (list) => (f ? list.filter((b) => (b.title + " " + b.authors.join(" ")).toLowerCase().includes(f)) : list);
  const empty = f ? "Nič sa tu nenašlo" : "Prázdna polica – pretiahni sem knihu";
  const cases = all ? caseList() : [];
  $("#main").innerHTML = `
    <div class="lib-top">
      <h1>Moja knižnica</h1>
      <div class="lib-shop">${state.books.length ? `<button type="button" class="btn ghost small" data-act="share">${SHAREICO} Zdieľať poličku</button>` : ""}<button type="button" class="btn small" data-act="shop">Obchod s dekoráciami</button></div>
    </div>
    ${creditsNote()}
    <div class="shelf-tabs" role="group" aria-label="Polička">
      ${tabs.map(([k, v, n]) => `<button type="button" data-shelftab="${k}" aria-pressed="${k === libShelf}">${v}<span class="count">${n}</span></button>`).join("")}
    </div>
    <div class="lib-tools">
      <label class="sr" for="libq">Hľadať v knižnici</label>
      <input id="libq" type="search" placeholder="Hľadať v knižnici…" value="${esc(libFilter)}">
      <label class="sr" for="libsort">Zoradiť</label>
      <select id="libsort">
        ${[["manual", "Moje poradie"], ["added", "Naposledy pridané"], ["title", "Podľa názvu"], ["author", "Podľa autora"], ["rating", "Podľa hodnotenia"], ["finished", "Podľa dočítania"]].map(([k, v]) => `<option value="${k}" ${k === libSort ? "selected" : ""}>${v}</option>`).join("")}
      </select>
      <div class="seg" role="group" aria-label="Ako sú knihy uložené">
        <button type="button" data-view="spines" aria-pressed="${shelfView === "spines"}">Chrbtom</button>
        <button type="button" data-view="covers" aria-pressed="${shelfView === "covers"}">Obálkou</button>
      </div>
    </div>
    <p class="hint dnd-hint" id="dndHelp">Knihy aj dekorácie môžeš preskladať: myšou ich chyť a potiahni, na mobile podrž prst a potom ťahaj. Presunom na inú policu zmeníš, či knihu čítaš, chceš čítať alebo máš prečítanú. Klávesnicou: Alt + šípky.</p>
    <div class="case view-${shelfView}" data-wood="${esc(state.settings.mainWood || "auto")}">
      ${all ? `<button type="button" class="case-edit" data-case-edit="main" aria-label="Drevo a farba hlavnej skrinky">${PENCIL}</button>` : ""}
      ${zones.map((z) => `<section class="case-sec" aria-label="${SHELVES[z]}">
          <div class="case-head"><span class="plate">${SHELVES[z]}<small>${counts[z]}</small></span></div>
          ${zoneHTML(z, filt(zoneBooks(z, sorter)), empty, showDecor)}
        </section>`).join("")}
    </div>
    ${cases.map((c) => `<div class="case view-${shelfView}" data-wood="${esc(c.wood || "dub")}">
      <button type="button" class="case-edit" data-case-edit="${c.id}" aria-label="Upraviť skrinku ${esc(c.name)}">${PENCIL}</button>
      <section class="case-sec" aria-label="${esc(c.name)}">
        <div class="case-head"><span class="plate">${esc(c.name)}<small>${zoneBooks("c:" + c.id).length}</small></span></div>
        ${zoneHTML("c:" + c.id, filt(zoneBooks("c:" + c.id, sorter)), f ? "Nič sa tu nenašlo" : "Prázdna skrinka – pretiahni sem knihy alebo dekorácie", showDecor)}
      </section></div>`).join("")}
    ${all && !f ? `<div class="add-case"><button type="button" class="btn ghost" data-act="case-new">${PLUS} Pridať skrinku</button><span class="muted">Skrinky sú zadarmo. Môžeš si do nich uložiť napríklad srdcovky alebo celú sériu.</span></div>` : ""}
    ${state.books.length ? "" : `<div class="empty"><h3>Knižnica je zatiaľ prázdna</h3><p>Pridaj prvú knihu a postaví sa na policu.</p><div class="row" style="justify-content:center"><button class="btn" data-act="add">Pridať knihu</button><button class="btn ghost" data-act="goodreads">Preniesť z Goodreads</button></div></div>`}
    ${all && !f ? notesHTML(false) : ""}
    <div id="dndLive" class="sr" aria-live="polite"></div>`;
  const inp = $("#libq");
  inp.oninput = () => { libFilter = inp.value; const pos = inp.selectionStart; renderLibrary(); const n = $("#libq"); n.focus(); n.setSelectionRange(pos, pos); };
  $("#libsort").onchange = (e) => { libSort = e.target.value; renderLibrary(); $("#libsort").focus(); };
  $$("[data-view]").forEach((btn) => (btn.onclick = () => { shelfView = btn.dataset.view; localStorage.setItem("zalozka:shelfView", shelfView); renderLibrary(); $(`[data-view="${shelfView}"]`).focus(); }));
  $$(".sb img").forEach((i) => (i.draggable = false));
  if (shelfView === "spines") paintSpines();
}

// pred prvým presunom zapamätá aktuálne zoradenie ako „moje poradie“
function freezeOrder() {
  if (libSort === "manual") return;
  const sorter = LIB_SORTERS[libSort] || LIB_SORTERS.manual;
  [...SHELF_ORDER, ...caseList().map((c) => "c:" + c.id)].forEach((z) => zoneBooks(z, sorter).forEach((b, i) => (b.order = i)));
  libSort = "manual";
  const sel = $("#libsort"); if (sel) sel.value = "manual";
}

// uloží nové poradie podľa toho, kde v DOM-e stojí kniha (alebo dekorácia) `id`
function commitMove(id, zoneEl, fromZone) {
  const zone = zoneEl.dataset.zone;
  const fromEl = fromZone && fromZone !== zone ? $(`.books[data-zone="${fromZone}"]`) : null;
  const live = $("#dndLive");
  if (id[0] === "d") {
    const d = decorById(id.slice(1)); if (!d) return;
    d.zone = zone;
    syncDecor(zoneEl); if (fromEl) syncDecor(fromEl);
    save();
    if (live) live.textContent = `${DECOR[d.item].n}: ${zoneName(zone)}.`;
    return;
  }
  const b = book(id); if (!b) return;
  const ids = $$(".sb:not(.deco)", zoneEl).map((e) => e.dataset.id);
  const at = ids.indexOf(id);
  const full = zoneBooks(zone).filter((x) => x.id !== id);
  const next = ids.slice(at + 1).map(book).find(Boolean), prev = ids.slice(0, at).reverse().map(book).find(Boolean);
  let pos = next ? full.indexOf(next) : prev ? full.indexOf(prev) + 1 : full.length;
  if (pos < 0) pos = full.length;
  const snap = JSON.stringify(b), from = fromZone || bookZone(b);
  full.splice(pos, 0, b);
  full.forEach((x, i) => (x.order = i));
  syncDecor(zoneEl); if (fromEl) syncDecor(fromEl);
  if (from !== zone) {
    const undo = { label: "Späť", fn: () => { Object.keys(b).forEach((k) => delete b[k]); Object.assign(b, JSON.parse(snap)); save(); render(); } };
    if (zone.startsWith("c:")) { b.caseId = zone.slice(2); save(); toast(`„${b.title}“ je teraz v skrinke ${zoneName(zone)}.`, undo); }
    else {
      delete b.caseId;
      if (b.shelf !== zone) setShelf(b, zone); else save();
      toast(`„${b.title}“ je teraz na polici ${SHELVES[zone]}.`, undo);
    }
  } else save();
  if (live) live.textContent = `${b.title}: ${zoneName(zone)}, ${pos + 1}. miesto.`;
}

(function bookDrag() {
  let drag = null, pending = null, swallowClick = false, raf = 0;

  // knihy sa presunú až po pustení: v rade sa odsunú nabok, na inej doske sa objavia (neprelietajú cez celú poličku)
  function flip(zones, mutate) {
    const els = zones.flatMap((z) => $$(".sb", z)).filter((e) => e !== (drag && drag.el));
    const before = new Map(els.map((e) => [e, e.getBoundingClientRect()]));
    mutate();
    if (reduceMotion()) return;
    els.forEach((e) => {
      const a = before.get(e), b = e.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dy) > 2) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
      else if (dx) e.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 200, easing: "ease-out" });
    });
  }

  function start(el, x, y) {
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.removeAttribute("data-open"); ghost.removeAttribute("id");
    ghost.classList.add("sb-ghost");
    ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    el.closest(".case").appendChild(ghost);
    el.classList.add("sb-hole");
    document.body.classList.add("dragging");
    drag = { el, ghost, dx: x - r.left, dy: y - r.top, w: r.width, h: r.height, x, y, zone: el.parentElement, spot: null, dirty: true };
    if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
    move(x, y);
    loop();
  }

  function loop() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function tick() {
      if (!drag) return;
      const edge = 70, y = drag.y;
      const v = y < edge ? -(edge - y) / 4 : y > innerHeight - edge ? (y - (innerHeight - edge)) / 4 : 0;
      if (v) { scrollBy(0, v); drag.dirty = true; }
      if (drag.dirty) { drag.dirty = false; place(drag.x, drag.y); }
      raf = requestAnimationFrame(tick);
    });
  }

  function move(x, y) {
    drag.x = x; drag.y = y;
    drag.ghost.style.transform = `translate(${x - drag.dx - parseFloat(drag.ghost.style.left)}px,${y - drag.dy - parseFloat(drag.ghost.style.top)}px) rotate(-3deg) scale(1.06)`;
    drag.dirty = true;
  }

  function place(x, y) {
    const hit = document.elementFromPoint(x, y);
    const overBox = !!(hit && hit.closest(".dnf-box")) && drag.el.dataset.id[0] !== "d";
    $$(".dnf-box").forEach((bx) => bx.classList.toggle("drop", overBox));
    if (overBox) { mark(null); return; }
    // rozhoduje stred ťahanej veci, nie prst: ten býva na jej okraji
    const cx = x - drag.dx + drag.w / 2, cy = y - drag.dy + drag.h / 2;
    const at = document.elementFromPoint(cx, cy), zone = (at && at.closest(".books")) || (hit && hit.closest(".books"));
    if (zone && zone.closest(".case:not(.visit)")) mark(findSpot(zone, cx, cy));
  }

  // Miesto medzi dvoma knihami. Počas ťahania sa polička nemení, preto sa pri tej istej polohe nájde vždy to isté miesto.
  // (offsetLeft/offsetTop nezávisia od práve bežiacich animácií)
  function findSpot(zone, cx, cy) {
    const items = $$(".sb", zone), z = zone.getBoundingClientRect();
    if (!items.length) return { zone, empty: true, prev: null, right: null, next: $(".dnf-box", zone), top: 0, left: zone.clientWidth / 2 };
    const tops = [...new Set(items.map((e) => e.offsetTop))], h = items[0].offsetHeight;
    const far = (t) => Math.abs(cy - z.top - t - h / 2);
    const top = tops.reduce((a, t) => (far(t) < far(a) ? t : a));
    const row = items.filter((e) => e.offsetTop === top);
    const i = row.findIndex((e) => cx - z.left < e.offsetLeft + e.offsetWidth / 2);
    const right = i < 0 ? null : row[i], prev = i < 0 ? row[row.length - 1] : row[i - 1] || null;
    return { zone, top, right, prev, left: right ? right.offsetLeft : prev.offsetLeft + prev.offsetWidth, next: right || items[items.indexOf(prev) + 1] || $(".dnf-box", zone) };
  }

  // ukáže, kam sa vec postaví: svetlá čiara a susedné knihy sa trochu rozostúpia
  function mark(spot) {
    const old = drag.spot;
    if (old && spot && old.zone === spot.zone && old.next === spot.next && old.top === spot.top) return;
    unmark();
    drag.spot = spot;
    if (!spot || spot.prev === drag.el || spot.right === drag.el) return; // tam už stojí
    if (spot.prev) spot.prev.classList.add("sb-left");
    if (spot.right) spot.right.classList.add("sb-right");
    const line = document.createElement("span");
    line.className = "sb-line"; line.style.left = spot.left + "px"; line.style.top = spot.top + "px";
    spot.zone.appendChild(line);
  }
  function unmark() {
    $$(".sb-line").forEach((e) => e.remove());
    $$(".sb-left,.sb-right").forEach((e) => e.classList.remove("sb-left", "sb-right"));
  }

  // dekorácia má stáť na tej doske, kam ju človek položil, aj keď sa tam kvôli nej musí posunúť kniha
  function keepRow(el, spot) {
    const zone = spot.zone, next = el.nextSibling, dir = Math.sign(spot.top - el.offsetTop);
    for (let i = 0; dir && i < 8 && Math.sign(spot.top - el.offsetTop) === dir; i++) {
      const sib = dir < 0 ? el.previousElementSibling : el.nextElementSibling;
      if (!sib || !sib.classList.contains("sb")) break;
      zone.insertBefore(el, dir < 0 ? sib : sib.nextSibling);
    }
    if (el.offsetTop !== spot.top) zone.insertBefore(el, next);
  }

  function end(cancel) {
    cancelAnimationFrame(raf);
    if (!drag) return;
    if (!cancel) place(drag.x, drag.y);
    const { el, ghost, spot } = drag, id = el.dataset.id, fromZone = drag.zone.dataset.zone;
    unmark();
    document.body.classList.remove("dragging");
    $$(".dnf-box.drop").forEach((bx) => bx.classList.remove("drop"));
    swallowClick = true; setTimeout(() => (swallowClick = false), 50);
    const hitBox = !cancel && id[0] !== "d" && document.elementFromPoint(drag.x, drag.y);
    if (hitBox && hitBox.closest(".dnf-box")) {
      const gr = ghost.getBoundingClientRect();
      ghost.remove(); drag = null;
      tossToBox(id, { from: gr });
      return;
    }
    const moved = !cancel && spot && spot.prev !== el && spot.right !== el;
    if (moved) flip([...new Set([drag.zone, spot.zone])], () => {
      spot.zone.insertBefore(el, spot.next);
      if (id[0] === "d" && !spot.empty) keepRow(el, spot);
    });
    drag = null;
    const r = el.getBoundingClientRect();
    const done = () => { ghost.remove(); el.classList.remove("sb-hole"); };
    if (reduceMotion()) done();
    else {
      const a = ghost.animate([{ transform: ghost.style.transform }, { transform: `translate(${r.left - parseFloat(ghost.style.left)}px,${r.top - parseFloat(ghost.style.top)}px)` }], { duration: 180, easing: "ease-out", fill: "forwards" });
      a.onfinish = done;
    }
    if (!moved) return;
    freezeOrder(); commitMove(id, spot.zone, fromZone);
    setTimeout(() => { if (route() === "kniznica" && !drag) { renderLibrary(); const n = $(`.sb[data-id="${id}"]`); n && n.focus({ preventScroll: true }); } }, reduceMotion() ? 0 : 210);
  }

  // myš
  document.addEventListener("mousedown", (e) => {
    const el = e.button === 0 && e.target.closest(".case:not(.visit) .books .sb"); if (!el) return;
    e.preventDefault();
    pending = { el, x: e.clientX, y: e.clientY };
  });
  document.addEventListener("mousemove", (e) => {
    if (drag) { move(e.clientX, e.clientY); return; }
    if (pending && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > 6) { start(pending.el, e.clientX, e.clientY); pending = null; }
  });
  document.addEventListener("mouseup", () => {
    if (drag) end(false);
    else if (pending) { pending.el.focus(); }
    pending = null;
  });

  // prst: podržať a potom ťahať (krátke ťuknutie otvorí knihu, potiahnutie hneď posúva stránku)
  let timer = 0;
  document.addEventListener("touchstart", (e) => {
    const el = e.target.closest(".case:not(.visit) .books .sb"); if (!el || e.touches.length > 1) return;
    const t = e.touches[0];
    pending = { el, x: t.clientX, y: t.clientY };
    el.classList.add("sb-press");
    timer = setTimeout(() => { if (pending) { el.classList.remove("sb-press"); start(pending.el, pending.x, pending.y); pending = null; } }, 380);
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    if (drag) { e.preventDefault(); move(t.clientX, t.clientY); return; }
    if (pending && Math.hypot(t.clientX - pending.x, t.clientY - pending.y) > 10) { clearTimeout(timer); pending.el.classList.remove("sb-press"); pending = null; }
  }, { passive: false });
  const touchEnd = (cancel) => (e) => {
    clearTimeout(timer);
    if (pending) { pending.el.classList.remove("sb-press"); pending = null; }
    if (drag) { e.preventDefault(); end(cancel); }
  };
  document.addEventListener("touchend", touchEnd(false), { passive: false });
  document.addEventListener("touchcancel", touchEnd(true), { passive: false });
  document.addEventListener("contextmenu", (e) => { if (e.target.closest(".books .sb")) e.preventDefault(); });
  document.addEventListener("click", (e) => { if (swallowClick && e.target.closest(".sb")) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && drag) end(true); });

  // klávesnica: Alt + ←/→ posúva v rámci police, Alt + ↑/↓ na inú policu
  document.addEventListener("keydown", (e) => {
    const el = e.altKey && e.target.closest && e.target.closest(".case:not(.visit) .books .sb"); if (!el) return;
    const zone = el.parentElement, zs = $$(".books"), fromZone = zone.dataset.zone;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault(); freezeOrder();
      const sib = e.key === "ArrowLeft" ? el.previousElementSibling : el.nextElementSibling; if (!sib) return;
      zone.insertBefore(el, e.key === "ArrowLeft" ? sib : sib.nextSibling);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault(); freezeOrder();
      const to = zs[zs.indexOf(zone) + (e.key === "ArrowUp" ? -1 : 1)]; if (!to) return;
      to.appendChild(el);
    } else return;
    const id = el.dataset.id;
    commitMove(id, el.parentElement, fromZone);
    renderLibrary();
    const n = $(`.sb[data-id="${id}"]`); n && n.focus();
  });
})();

/* ---------- skrinky, dekorácie a kredity ---------- */
const PENCIL = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M4 17.2V20h2.8l8.3-8.3-2.8-2.8zm15.7-9.5a1 1 0 0 0 0-1.4l-2-2a1 1 0 0 0-1.4 0l-1.6 1.6 2.8 2.8z" fill="currentColor"/></svg>';
const SHAREICO = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M12 2l5 5-1.4 1.4L13 5.8V15h-2V5.8L8.4 8.4 7 7zM5 11h3v2H6v7h12v-7h-2v-2h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" fill="currentColor"/></svg>';
const PLUS = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z" fill="currentColor"/></svg>';
// drevo a farby skriniek (fotky dreva Poly Haven CC0; farebné = natreté bielené drevo)
const WOODS = [["auto", "Podľa témy"], ["dub", "Dub"], ["orech", "Orech"], ["stare", "Staré drevo"], ["mahagon", "Mahagón"], ["spalene", "Opálené drevo"], ["biele", "Bielené drevo"], ["salvia", "Šalviová"], ["modra", "Tmavomodrá"], ["cierna", "Čierna"], ["ruzova", "Staroružová"], ["zamocke", "Zámocké drevo"], ["zelena", "Tmavozelená"], ["breza", "Svetlá breza"], ["lodne", "Lodné dosky"], ["kov", "Tmavý kov"], ["mramor", "Mramor"], ["zrub", "Zrubové drevo"], ["kaviaren", "Kaviarenské drevo"], ["machove", "Machové drevo"], ["naplavene", "Biele naplavené drevo"], ["medove", "Medové drevo"]];
// dekorácie: fotorealistické rendery 3D skenov Poly Haven (CC0) v img/dekor/
// n = názov, c = kategória, p = cena (platí cenník v databáze), h = výška voči knihe, a = pomer šírka/výška obrázka
const DECOR = {
  "zarazka-mosadz": { n: "Mosadzná zarážka", c: "Zarážky", p: 150, h: 0.72, a: 0.82 },
  "zarazka-orech": { n: "Orechová zarážka", c: "Zarážky", p: 150, h: 0.72, a: 0.777 },
  "svietnik-drevo": { n: "Drevený svietnik", c: "Sviečky", p: 150, h: 0.9, a: 0.413 },
  "svietnik-mosadz": { n: "Mosadzný svietnik", c: "Sviečky", p: 200, h: 1.06, a: 0.253 },
  "svietnik-trojramenny": { n: "Trojramenný svietnik", c: "Sviečky", p: 250, h: 1.0, a: 0.633 },
  "kandelaber": { n: "Kandelábr", c: "Sviečky", p: 300, h: 1.1, a: 0.48 },
  "aloe": { n: "Aloe v kvetináči", c: "Rastlinky", p: 300, h: 0.78, a: 0.62 },
  "stromcek": { n: "Stromček v terakote", c: "Rastlinky", p: 450, h: 1.08, a: 0.427 },
  "kvetina-listy": { n: "Veľká izbová rastlina", c: "Rastlinky", p: 600, h: 0.95, a: 0.833 },
  "vaza-biela": { n: "Biela váza", c: "Vázy", p: 350, h: 0.9, a: 0.487 },
  "vaza-mosadz": { n: "Mosadzná váza", c: "Vázy", p: 400, h: 0.82, a: 0.397 },
  "vaza-porcelan": { n: "Porcelánová váza", c: "Vázy", p: 500, h: 1.0, a: 0.553 },
  "petrolejka": { n: "Petrolejka", c: "Lampičky", p: 600, h: 0.95, a: 0.373 },
  "lampas-drevo": { n: "Drevený lampáš", c: "Lampičky", p: 700, h: 1.04, a: 0.523 },
  "olejova-lampa": { n: "Olejová lampa s ružami", c: "Lampičky", p: 800, h: 1.1, a: 0.39 },
  "stolova-lampa": { n: "Stolová lampa", c: "Lampičky", p: 900, h: 0.98, a: 0.627 },
  "svetielka": { n: "Svetielka", c: "Svetielka", p: 800, h: 0, a: 7.143, top: true },
  "slon": { n: "Vyrezávaný slon", c: "Sošky", p: 1000, h: 0.55, a: 1.163 },
  "macka": { n: "Kamenná mačka", c: "Sošky", p: 1100, h: 0.9, a: 0.467 },
  "kon": { n: "Porcelánový kôň", c: "Sošky", p: 1200, h: 0.82, a: 0.697 },
  "busta": { n: "Mramorová busta", c: "Sošky", p: 1500, h: 1.04, a: 0.503 },
  "lod": { n: "Model plachetnice", c: "Sošky", p: 1500, h: 0.92, a: 0.98 },
  "budik": { n: "Starý budík", c: "Ostatné", p: 500, h: 0.62, a: 0.753 },
  "truhlica": { n: "Kovaná truhlica", c: "Ostatné", p: 700, h: 0.6, a: 1.447 },
  "salka": { n: "Šálka čaju", c: "Ostatné", p: 400, h: 0.42, a: 1.573, fx: "steam" },
  "kalamar": { n: "Kalamár s brkom", c: "Ostatné", p: 500, h: 0.92, a: 0.45 },
  "hodiny": { n: "Presýpacie hodiny", c: "Ostatné", p: 600, h: 0.82, a: 0.68 },
  "gula": { n: "Snehová guľa", c: "Ostatné", p: 700, h: 0.72, a: 0.72 },
  "globus": { n: "Starý glóbus", c: "Ostatné", p: 900, h: 1.0, a: 0.723 },
  "macka-spiaca": { n: "Spiaca mačka", c: "Zvieratká", p: 1300, h: 0.46, a: 1.72, fx: "breathe" },
  "vajce": { n: "Dračie vajce", c: "Podľa žánru", p: 1200, h: 0.78, a: 0.623, g: "fantasy" },
  "lupa": { n: "Lupa a fajka", c: "Podľa žánru", p: 800, h: 0.36, a: 1.98, g: "detektívka" },
  "lebka": { n: "Lebka so sviečkou", c: "Podľa žánru", p: 900, h: 0.78, a: 0.903, fx: "flame", g: "horor" },
  "ruza": { n: "Ruža pod sklom", c: "Podľa žánru", p: 1100, h: 1.0, a: 0.607, g: "romantika" },
  "planeta": { n: "Planéta s prstencom", c: "Podľa žánru", p: 1000, h: 0.86, a: 1.177, g: "sci-fi" },
  "koruna": { n: "Kráľovská koruna", c: "Podľa žánru", p: 1200, h: 0.6, a: 1.24, g: "historický román" },
  "lampa-zelena": { n: "Zelená študovňová lampa", c: "Podľa žánru", p: 1000, h: 0.84, a: 1.037, g: "dark academia" },
  "amfora": { n: "Grécka amfora", c: "Podľa žánru", p: 900, h: 1.0, a: 0.547, g: "mytológia" },
  "fotoaparat": { n: "Instantný foťák", c: "Podľa žánru", p: 800, h: 0.6, a: 1.133, g: "young adult" },
  "kompas": { n: "Mosadzný kompas", c: "Podľa žánru", p: 700, h: 0.62, a: 0.673, g: "dobrodružné" },
  "kos-polienka": { n: "Kôš s polienkami", c: "Podľa prostredia", p: 900, h: 0.7, a: 1.2, g: "zimná chata" },
  "moka": { n: "Moka kanvička", c: "Podľa prostredia", p: 800, h: 0.72, a: 0.85, fx: "steam", g: "kaviareň" },
  "muchotravky": { n: "Muchotrávky na machu", c: "Podľa prostredia", p: 1000, h: 0.74, a: 1.267, g: "čarovný les" },
  "majak": { n: "Drevený maják", c: "Podľa prostredia", p: 1100, h: 1.06, a: 0.543, g: "letná pláž" },
  "deka": { n: "Deka a hrnček čaju", c: "Podľa prostredia", p: 900, h: 0.6, a: 1.533, g: "jesenná záhrada" },
};
const DECOR_CATS = ["Zarážky", "Sviečky", "Rastlinky", "Vázy", "Lampičky", "Svetielka", "Sošky", "Zvieratká", "Podľa žánru", "Podľa prostredia", "Ostatné"];
const decorImg = (item) => `img/dekor/${item}.webp?v=1`;
const caseList = () => (state.settings.cases ||= []);
const caseById = (id) => caseList().find((c) => c.id === id);
const decorList = () => (state.decor ||= []);
const decorById = (id) => decorList().find((d) => String(d.id) === String(id));
const zoneName = (z) => (z && z.startsWith("c:") ? (caseById(z.slice(2)) || {}).name || "Skrinka" : SHELVES[z] || "sklad");
const allZones = () => [...SHELF_ORDER, ...caseList().map((c) => "c:" + c.id)];
const nKreditov = (n) => `${n.toLocaleString("sk-SK")} ${plural(Math.abs(n), "kredit", "kredity", "kreditov")}`;

// prvá polica, kam sa dekorácia hodí (svetielka visia hore, na každej polici len jedny)
const freeZone = (item) => (!DECOR[item].top ? "reading" : allZones().find((z) => !decorList().some((o) => o.zone === z && DECOR[o.item] && DECOR[o.item].top)) || null);

// visit = knižnica kamarátky (jej dekorácie, nič sa nedá presúvať)
function zoneHTML(z, list, empty, showDecor, visit) {
  const decos = showDecor ? (visit ? visit.decor : decorList()).filter((d) => d.zone === z && DECOR[d.item]) : [];
  const flow = decos.filter((d) => !DECOR[d.item].top).sort((a, b) => (a.pos ?? 1e9) - (b.pos ?? 1e9));
  let html = "", j = 0;
  list.forEach((b, i) => { while (j < flow.length && (flow[j].pos ?? 1e9) <= i) html += decoHTML(flow[j++], visit); html += shelfBook(b, visit); });
  while (j < flow.length) html += decoHTML(flow[j++], visit);
  if (showDecor && !visit && z === "read") html += dnfBoxHTML();
  const top = decos.filter((d) => DECOR[d.item].top).slice(0, 1).map((d) => visit ? `<div class="deco-lights" role="img" aria-label="${esc(DECOR[d.item].n)}"></div>` : `<button type="button" class="deco-lights" data-deco="${d.id}" aria-label="${esc(DECOR[d.item].n)} – dekorácia, otvoriť možnosti"><img src="${decorImg(d.item)}" alt="" draggable="false"></button>`).join("");
  return `<div class="books" data-zone="${z}" data-empty="${esc(empty)}">${top}${html}</div>`;
}
function decoHTML(d, visit) {
  const it = DECOR[d.item];
  const body = `<span class="sb-body deco-body${it.fx ? " fx-" + it.fx : ""}" style="--src:url('${decorImg(d.item)}')"><img src="${decorImg(d.item)}" alt="" draggable="false" loading="lazy">${it.fx === "steam" ? '<i class="steam" aria-hidden="true"></i><i class="steam s2" aria-hidden="true"></i>' : it.fx === "flame" ? '<i class="glow" aria-hidden="true"></i>' : ""}</span>`;
  if (visit) return `<div class="sb deco" role="img" title="${esc(it.n)}" aria-label="${esc(it.n)}" style="--dh:${it.h};--da:${it.a}">${body}</div>`;
  return `<button type="button" class="sb deco" data-id="d${d.id}" data-deco="${d.id}" title="${esc(it.n)}" aria-label="${esc(it.n)} – dekorácia" aria-describedby="dndHelp" style="--dh:${it.h};--da:${it.a}">${body}</button>`;
}
// pozícia dekorácie = počet kníh pred ňou na tej istej polici
function syncDecor(zoneEl) {
  if (!zoneEl || libFilter || libShelf !== "all") return;
  let n = 0;
  $$(".sb", zoneEl).forEach((el) => {
    if (el.classList.contains("deco")) { const d = decorById(el.dataset.deco); if (d) { d.zone = zoneEl.dataset.zone; d.pos = n; } }
    else n++;
  });
}

/* ---------- nedočítané knihy: krabica „Možno niekedy“ ---------- */
// krabica: Poly Haven „wooden_crate_02“ (CC0), vyrenderovaná s otvoreným vekom v dvoch vrstvách (zadok + predná stena), knihy stoja medzi nimi
const dnfBooks = () => state.books.filter((b) => b.shelf === "dnf").sort((a, z) => ((z.dnf && z.dnf.ts) || 0) - ((a.dnf && a.dnf.ts) || 0));
const dnfBack = (b) => (b.dnf && SHELF_ORDER.includes(b.dnf.prev) && b.dnf.prev !== "read" ? b.dnf.prev : "reading");
function dnfLine(b) {
  const x = b.dnf || {};
  const when = x.at ? `Odložená ${fmtD(x.at)}` : "Odložená";
  const where = x.page ? `, na strane ${x.page}${b.pages ? ` z ${b.pages}` : ""}.` : ".";
  return when + where;
}
function dnfBoxHTML() {
  const list = dnfBooks();
  const shown = list.slice(0, 9);
  const spines = shown.map((b, i) => {
    const [bg, ink] = spineColors(b);
    const w = Math.round(Math.max(11, Math.min(20, 7 + (b.pages || 260) / 40)));
    const h = 80 + (hueOf(b.id) % 21);
    const tilt = ((hueOf(b.title + "t") % 13) - 6) + (i === shown.length - 1 && shown.length > 2 ? 9 : 0);
    const ph = spinePhoto(b);
    return `<i class="bx-sp${ph ? " photo" : ""}" data-id="${b.id}" style="${ph ? `--ph:url(${ph.src});` : ""}--c:${bg};--ink:${ink};--bw:${w};--bh:${h};--rot:${tilt}deg"></i>`;
  }).join("");
  const n = list.length;
  const label = `Krabica Možno niekedy – ${n ? nKnih(n) : "zatiaľ prázdna"}. Otvoriť.`;
  return `<button type="button" class="dnf-box" data-act="dnfbox" aria-label="${label}" title="Možno niekedy">
    <span class="bx">
      <img class="bx-back" src="img/dekor/krabica-zadok.webp?v=1" alt="" draggable="false">
      <span class="bx-books">${spines}</span>
      <img class="bx-front" src="img/dekor/krabica-predok.webp?v=1" alt="" draggable="false">
      <span class="bx-tag"><span>Možno niekedy</span>${n ? `<small>${n}</small>` : ""}</span>
    </span>
  </button>`;
}
function setDnf(b) {
  const snap = JSON.stringify(b);
  const prev = b.shelf;
  b.dnf = { at: today(), ts: Date.now(), page: b.currentPage || 0, prev, caseId: b.caseId || "" };
  delete b.caseId;
  b.shelf = "dnf"; b.endDate = "";
  save();
  return () => { Object.keys(b).forEach((k) => delete b[k]); Object.assign(b, JSON.parse(snap)); save(); render(); };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tossToBox(id, opt = {}) {
  const b = book(id); if (!b || b.shelf === "dnf") return;
  const dlg = $("#bookDlg"); if (dlg.open) dlg.close();
  const calm = reduceMotion();
  if (route() !== "kniznica" || libShelf !== "all" || libFilter) {
    libShelf = "all"; libFilter = "";
    if (route() !== "kniznica") { location.hash = "#kniznica"; await sleep(calm ? 30 : 380); } else renderLibrary();
  }
  let el = $(`.sb[data-id="${id}"]`), box = $(".dnf-box");
  let from = opt.from;
  if (!calm && box && (el || from)) {
    let ghost;
    if (!from) {
      el.scrollIntoView({ block: "center", behavior: "smooth" }); await sleep(380);
      // 1. kniha sa vysunie z police a nakloní
      const body = $(".sb-body", el);
      await body.animate([{ transform: "none" }, { transform: "translateY(-22px)", offset: 0.45 }, { transform: "translate(6px,-30px) rotate(-11deg)" }],
        { duration: 520, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" }).finished;
      from = body.getBoundingClientRect();
      ghost = body.cloneNode(true);
      el.classList.add("sb-gone");
    } else {
      ghost = $(`.sb[data-id="${id}"] .sb-body`)?.cloneNode(true) || document.createElement("span");
      if (el) el.classList.add("sb-gone");
    }
    ghost.classList.add("bx-fly");
    ghost.style.cssText += `;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;transform:rotate(-11deg)`;
    $("#main").appendChild(ghost);
    // 2. ak je krabica mimo obrazovky, posunieme sa k nej (kniha je „fixed“, letí s nami)
    const r0 = box.getBoundingClientRect();
    if (r0.top < 60 || r0.bottom > innerHeight - 20) { box.scrollIntoView({ block: "center", behavior: "smooth" }); await sleep(560); }
    // 3. oblúk nad krabicu a pád dovnútra
    const br = $(".bx-books", box).getBoundingClientRect();
    const sy = (br.height * 0.85) / from.height, sx = Math.max(sy * 0.8, Math.min(sy, 16 / from.width));
    const dx = br.left + br.width / 2 - (from.left + from.width / 2);
    const dy = br.top - (from.top + from.height / 2);
    const up = Math.min(dy, 0) - 110;
    await ghost.animate([
      { transform: "translate(0,0) rotate(-11deg) scale(1)" },
      { transform: `translate(${dx * 0.55}px,${up}px) rotate(-75deg) scale(${(1 + sx) / 2},${(1 + sy) / 2})`, offset: 0.5 },
      { transform: `translate(${dx}px,${dy}px) rotate(-3deg) scale(${sx},${sy})`, opacity: 1, offset: 0.9 },
      { transform: `translate(${dx}px,${dy + br.height * 0.3}px) rotate(-2deg) scale(${sx},${sy})`, opacity: 0 },
    ], { duration: 780, easing: "cubic-bezier(.45,.05,.55,.95)", fill: "forwards" }).finished;
    ghost.remove();
  }
  const undo = setDnf(b);
  if (route() === "kniznica") renderLibrary(); else render();
  const sp = $(`.dnf-box .bx-sp[data-id="${id}"]`);
  if (sp && !calm) {
    sp.animate([{ transform: "translateY(-120%) rotate(-4deg)", opacity: 0.6 }, { transform: "translateY(4%) rotate(var(--rot))", opacity: 1, offset: 0.7 }, { transform: "rotate(var(--rot))" }],
      { duration: 420, easing: "cubic-bezier(.5,0,.75,0)" });
    setTimeout(() => $(".dnf-box .bx")?.animate([{ transform: "none" }, { transform: "translateY(2px) scaleY(.985)" }, { transform: "rotate(-.6deg)" }, { transform: "rotate(.4deg)" }, { transform: "none" }], { duration: 380, easing: "ease-out" }), 300);
  }
  toast(`„${b.title}“ je v krabici Možno niekedy. Kredity za prečítané strany ti ostávajú.`, { label: "Späť", fn: undo });
}
function returnFromBox(id) {
  const b = book(id); if (!b || b.shelf !== "dnf") return;
  const x = b.dnf || {}, to = dnfBack(b);
  setShelf(b, to);
  if (x.caseId && caseById(x.caseId)) b.caseId = x.caseId;
  delete b.order; save();
  ["#bookDlg", "#miniDlg"].forEach((s) => $(s).open && $(s).close());
  libShelf = "all"; libFilter = "";
  if (route() !== "kniznica") location.hash = "#kniznica"; else renderLibrary();
  setTimeout(() => {
    const el = $(`.sb[data-id="${id}"]`); if (!el) return;
    el.scrollIntoView({ block: "center", behavior: reduceMotion() ? "auto" : "smooth" });
    if (!reduceMotion()) el.animate([{ transform: "translateY(-40px) scale(.7)", opacity: 0 }, { transform: "translateY(6px)", opacity: 1, offset: 0.7 }, { transform: "none" }], { duration: 520, delay: 250, easing: "ease-out", fill: "backwards" });
    el.focus({ preventScroll: true });
  }, route() === "kniznica" ? 0 : 400);
  toast(`„${b.title}“ je späť na polici ${SHELVES[to]}.`);
}
function openDnfBox() {
  const d = $("#miniDlg"), list = dnfBooks();
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>Možno niekedy</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body">
      ${list.length ? `<p class="muted" style="margin-bottom:12px">Odložené knihy. Hocikedy sa k nim môžeš vrátiť – postavia sa späť na policu a pokračuješ na rovnakej strane.</p>
      <ul class="dnf-list">${list.map((b) => `<li>
        <button type="button" class="dnf-cov" data-open="${b.id}" aria-label="Otvoriť ${esc(b.title)}">${coverHTML(b)}</button>
        <div class="dnf-info"><b>${esc(b.title)}</b><span class="muted">${esc(b.authors.join(", "))}</span><span class="hint">${dnfLine(b)}${b.pages && b.dnf && b.dnf.page ? ` (${Math.round((b.dnf.page / b.pages) * 100)} %)` : ""}</span>
          <button type="button" class="btn small" data-undnf="${b.id}">Vrátiť na policu</button></div>
      </li>`).join("")}</ul>`
      : `<div class="empty" style="padding:18px 6px"><h3>Krabica je prázdna</h3><p>Keď ťa kniha nebaví, v jej detaile ťukni na „Nedočítam“ alebo ju sem potiahni z police. Kredity za prečítané strany ti ostanú.</p></div>`}
    </div>`;
  if (!d.open) d.showModal();
}

/* skrinky: pridať, premenovať, drevo, odstrániť */
function woodPicker(cur, withAuto) {
  return `<fieldset class="woods"><legend>Drevo alebo farba</legend>${WOODS.filter(([k]) => withAuto || k !== "auto").map(([k, v]) => `
    <label class="wood-opt"><input type="radio" name="wood" value="${k}" ${k === cur ? "checked" : ""}><span class="sw" data-wood="${k}"></span><span>${v}</span></label>`).join("")}</fieldset>`;
}
function openCaseEdit(id) {
  const d = $("#miniDlg"), main = id === "main", isNew = id === "new";
  const c = main || isNew ? null : caseById(id); if (!main && !isNew && !c) return;
  const name = isNew ? `Skrinka ${caseList().length + 2}` : c ? c.name : "";
  const cur = main ? state.settings.mainWood || "auto" : c ? c.wood || "dub" : "dub";
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>${isNew ? "Nová skrinka" : main ? "Hlavná skrinka" : "Upraviť skrinku"}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body" id="caseForm">
      ${main ? `<p class="muted" style="margin-bottom:12px">V hlavnej skrinke sú police Čítam, Chcem si prečítať a Prečítané.</p>` : `<label>Názov skrinky<input id="caseName" maxlength="40" required value="${esc(name)}"></label>`}
      ${woodPicker(cur, main)}
      <button class="btn" style="width:100%;margin-top:14px">${isNew ? "Pridať skrinku" : "Uložiť"}</button>
      ${c ? `<button type="button" class="btn quiet" id="caseDel" style="width:100%;margin-top:8px">Odstrániť skrinku</button><p class="hint">Knihy sa vrátia na svoje police v hlavnej skrinke a dekorácie do skladu.</p>` : ""}
    </form>`;
  $("#caseForm", d).onsubmit = (e) => {
    e.preventDefault();
    const wood = ($('input[name="wood"]:checked', d) || {}).value || "dub";
    if (main) state.settings.mainWood = wood;
    else if (isNew) caseList().push({ id: uid(), name: $("#caseName", d).value.trim() || name, wood });
    else { c.name = $("#caseName", d).value.trim() || c.name; c.wood = wood; }
    save(); d.close(); libShelf = "all"; render();
    if (isNew) toast("Nová skrinka stojí v knižnici. Pretiahni do nej knihy alebo dekorácie.");
  };
  const del = $("#caseDel", d);
  if (del) del.onclick = () => {
    const snap = JSON.stringify({ cases: caseList(), books: state.books.filter((b) => b.caseId === c.id).map((b) => b.id), decor: decorList().filter((x) => x.zone === "c:" + c.id).map((x) => x.id) });
    state.settings.cases = caseList().filter((x) => x.id !== c.id);
    state.books.forEach((b) => { if (b.caseId === c.id) delete b.caseId; });
    decorList().forEach((x) => { if (x.zone === "c:" + c.id) x.zone = null; });
    save(); d.close(); render();
    toast(`Skrinka „${c.name}“ je preč.`, { label: "Späť", fn: () => { const o = JSON.parse(snap); state.settings.cases = o.cases; o.books.forEach((id) => { const b = book(id); if (b) b.caseId = c.id; }); o.decor.forEach((id) => { const x = decorById(id); if (x) x.zone = "c:" + c.id; }); save(); render(); } });
  };
  d.showModal();
}

/* dekorácia: presunúť alebo odložiť do skladu */
function openDeco(id) {
  const x = decorById(id); if (!x || !DECOR[x.item]) return;
  const it = DECOR[x.item], d = $("#miniDlg"), gift = notes.find((n) => String(n.inventory_id) === String(x.id));
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>${esc(it.n)}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body" id="decoForm">
      <div class="deco-preview"><img src="${decorImg(x.item)}" alt=""></div>
      ${gift ? `<p class="muted">Darček od: ${esc(gift.author_name || "niekto z priateľov")}.${gift.body ? ` „${esc(gift.body)}“` : ""}</p>` : ""}
      <label>Kde stojí<select id="decoZone">
        ${allZones().map((z) => `<option value="${z}" ${z === x.zone ? "selected" : ""}>${esc(z.startsWith("c:") ? "Skrinka " + zoneName(z) : "Polica " + zoneName(z))}</option>`).join("")}
        <option value="" ${!x.zone ? "selected" : ""}>V sklade (nevidno ju)</option>
      </select></label>
      <button class="btn" style="width:100%;margin-top:14px">Uložiť</button>
      <p class="hint">${it.top ? "Svetielka visia hore na polici." : "Na polici ju posunieš aj ťahaním, ako knihu."}</p>
    </form>`;
  $("#decoForm", d).onsubmit = (e) => {
    e.preventDefault();
    const z = $("#decoZone", d).value || null;
    if (z !== x.zone) { x.zone = z; x.pos = 1e9; }
    save(); d.close(); libShelf = "all"; render();
  };
  d.showModal();
}

/* kredity (počíta ich databáza, appka iba zobrazuje) */
let credits = null; // { balance, pending, today, starter, inventory, shop } alebo { missing: true }
const creditsOn = () => !!(store === CloudStore && user && credits && !credits.missing);
const normKey = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().slice(0, 120);
function creditKey(b) {
  const i = cleanIsbn(b.isbn);
  return i.length >= 10 ? "isbn:" + i : "t:" + normKey(b.title) + "|" + normKey((b.authors || [])[0]);
}
const fnMissing = (e) => e && (e.code === "PGRST202" || e.code === "42883" || /could not find the function|does not exist/i.test(e.message || ""));
function coinsHTML() {
  if (!creditsOn()) return "";
  return `<span class="coins" title="Tvoje kredity"><span class="coin" aria-hidden="true"></span><b class="coins-n">${credits.balance.toLocaleString("sk-SK")}</b><span class="sr">kreditov</span></span>`;
}
function creditsNote() {
  if (store !== CloudStore || !user) return `<p class="hint credits-note">Kredity za čítanie a obchod s dekoráciami fungujú po prihlásení.</p>`;
  if (credits && credits.missing) return `<p class="hint credits-note">Kredity a obchod teraz nefungujú. Skús to neskôr.</p>`;
  return "";
}
function updateCoins() {
  const chip = $("#coinChip");
  if (chip) {
    chip.hidden = !creditsOn();
    if (creditsOn()) { $(".coins-n", chip).textContent = credits.balance.toLocaleString("sk-SK"); chip.setAttribute("aria-label", `Kredity: ${nKreditov(credits.balance)}. Otvoriť obchod.`); }
  }
  $$("#main .coins-n").forEach((n) => (n.textContent = creditsOn() ? credits.balance.toLocaleString("sk-SK") : ""));
}
function applyCredits(data) {
  if (!data || data.error) return;
  credits = { ...(credits && !credits.missing ? credits : {}), ...data };
  if (data.inventory) syncInventory();
  updateCoins();
  if ($("#shopDlg").open) paintShop();
}
// čo mám kúpené (databáza) ↔ kde to stojí (moje dáta)
function syncInventory() {
  const inv = credits.inventory || [], ids = new Set(inv.map((i) => String(i.id)));
  const before = JSON.stringify(decorList());
  state.decor = decorList().filter((d) => ids.has(String(d.id)));
  inv.forEach((i) => { if (!decorById(i.id)) state.decor.push({ id: i.id, item: i.item, zone: null }); });
  if (JSON.stringify(state.decor) !== before) {
    save();
    if (route() === "kniznica" && state.settings.onboarded) renderLibrary();
    else if (notes.some((n) => !n.seen && n.inventory_id)) refreshNotes(); // na úvode čaká darček
  }
}
let creditToastAt = 0;
function creditToast(msg) {
  const wait = Math.max(0, creditToastAt - Date.now());
  creditToastAt = Date.now() + wait + 3400;
  setTimeout(() => toast(msg), wait + ($("#toast").classList.contains("show") && !wait ? 3300 : 0));
}
function coinPop(n) {
  if (!n) return;
  const chip = $("#coinChip"); if (!chip || chip.hidden) return;
  const el = document.createElement("span");
  el.className = "coin-pop" + (n < 0 ? " neg" : ""); el.textContent = (n > 0 ? "+" : "") + n.toLocaleString("sk-SK");
  el.setAttribute("aria-hidden", "true");
  chip.appendChild(el); setTimeout(() => el.remove(), 1700);
  chip.classList.remove("bump"); void chip.offsetWidth; chip.classList.add("bump");
}
let limitToldOn = "";
function celebrateCredits(gained, bonuses, data) {
  const total = gained + bonuses.reduce((s, x) => s + (x.amount || 0), 0);
  coinPop(total);
  for (const x of bonuses) {
    if (x.kind === "finish") creditToast(`Dočítaná kniha: +${nKreditov(x.amount)}.`);
    else if (x.kind === "streak" && x.amount) creditToast(`Séria ${nDni(x.days)}: +${nKreditov(x.amount)}!`);
  }
  if (data.pending > 0 && data.today >= 300 && limitToldOn !== today()) {
    limitToldOn = today();
    creditToast(`Dnešný limit 300 kreditov za strany je plný. Zvyšných ${data.pending.toLocaleString("sk-SK")} sa pripíše v ďalších dňoch.`);
  }
}
async function creditProgress(b, page, finish) {
  if (!creditsOn()) return;
  try {
    const key = creditKey(b);
    let { data, error } = await sb.rpc("credit_progress", { p_key: key, p_total: b.pages || 0, p_page: Math.round(page || 0) });
    if (error) throw error;
    if (data.error) return;
    const gained = data.gained || 0; let bon = data.bonuses || [];
    if (finish) {
      const r = await sb.rpc("credit_finish", { p_key: key });
      if (r.error) throw r.error;
      if (!r.data.error) { data = r.data; bon = bon.concat(r.data.bonuses || []); }
    }
    applyCredits(data);
    celebrateCredits(gained, bon, data);
    if (finish) claimChallenges();
  } catch (e) { console.warn("Kredity sa nepripísali", e); }
}
// Kredity za splnenú výzvu. Volá sa až po zapísaní dočítania; čo sa nepodarí, skúsi sa pri ďalšom otvorení appky.
// Raz na účet to stráži databáza, paid len šetrí zbytočné volania.
let claiming = false;
async function claimChallenges() {
  if (claiming || !creditsOn()) return;
  claiming = true;
  try {
    for (const c of CHALLENGES) {
      const x = challengeState(c), b = book(x.bookId);
      if (!c.credits || !x.done || x.paid || !b) continue;
      const { data, error } = await sb.rpc("credit_challenge", { p_id: c.id, p_key: creditKey(b) });
      if (error) throw error;
      if (data.error) continue;
      challengeState(c).paid = true; save();
      applyCredits(data);
      const won = (data.bonuses || []).reduce((s, y) => s + (y.amount || 0), 0);
      if (won) { coinPop(won); whenQuiet(() => toast(`${c.month}: +${nKreditov(won)}!`)); }
      if (route() === "domov" && state.settings.onboarded) renderHome();
    }
  } catch (e) { console.warn("Kredity za výzvu", e); }
  finally { claiming = false; }
}
// dni doterajšej série (bez dneška), aby séria pre kredity pokračovala
function currentRunDays() {
  const st = streaks(), out = [];
  let d = addDays(today(), -1);
  for (let i = 0; i < 366; i++) { if (st.ok(d)) out.push(d); else if (!st.jokerDays.has(d)) break; d = addDays(d, -1); }
  return out;
}
let creditsLoading = false;
async function loadCredits() {
  if (store !== CloudStore || !user || creditsLoading) return;
  creditsLoading = true;
  try {
    const { data, error } = await sb.rpc("credit_state");
    if (error) { if (fnMissing(error)) { credits = { missing: true }; if (route() === "kniznica" && state.settings.onboarded) renderLibrary(); } else console.warn("Kredity", error); return; }
    if (data.error) return;
    const first = !credits || credits.missing;
    credits = data; syncInventory(); updateCoins();
    if ($("#shopDlg").open) paintShop();
    if (data.gained > 0) { coinPop(data.gained); creditToast(`Pripísané strany zo včera: +${nKreditov(data.gained)}.`); }
    if (!data.starter) {
      const read = state.books.filter((b) => b.shelf === "read").length;
      const r = await sb.rpc("credit_starter", { p_read: read, p_days: currentRunDays() });
      if (!r.error && !r.data.error) {
        applyCredits(r.data);
        coinPop(r.data.gained);
        creditToast(r.data.gained ? `Kredity sú zapnuté! Štartovací balík za ${nKnih(Math.min(read, 50))}: +${nKreditov(r.data.gained)}.` : "Kredity sú zapnuté! Za každú prečítanú stranu dostaneš 1 kredit.");
      }
    }
    if (first && route() === "kniznica" && state.settings.onboarded) renderLibrary();
    claimChallenges();
  } catch (e) { console.warn("Kredity", e); }
  finally { creditsLoading = false; }
}

/* obchod */
const shopPrice = (id) => { const s = (credits && credits.shop || []).find((x) => x.id === id); return s ? s.price : DECOR[id].p; };
function openShop() {
  const d = $("#shopDlg");
  paintShop(); d.showModal();
  if (store === CloudStore && user) loadCredits();
}
function paintShop() {
  const d = $("#shopDlg"), on = creditsOn(), bal = on ? credits.balance : 0;
  const owned = {}; decorList().forEach((x) => (owned[x.item] = (owned[x.item] || 0) + 1));
  const stored = decorList().filter((x) => !x.zone && DECOR[x.item]);
  const items = Object.keys(DECOR).filter((id) => !on || !credits.shop || credits.shop.some((s) => s.id === id));
  const focusId = document.activeElement && d.contains(document.activeElement) ? document.activeElement.dataset.buy : null;
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2 id="shopTitle">Obchod s dekoráciami</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body">
      <div class="shop-bal">${on ? `<span class="coin big" aria-hidden="true"></span><div><b>${nKreditov(bal)}</b><small>${credits.pending ? `+ ${credits.pending.toLocaleString("sk-SK")} čaká na ďalšie dni · ` : ""}dnes za strany ${credits.today || 0} z 300</small></div>` : `<div>${creditsNote().replace(/<\/?p[^>]*>/g, "")}</div>`}</div>
      <details class="shop-how"><summary>Ako získať kredity</summary>
        <ul>
          <li>1 prečítaná strana = 1 kredit (najviac 300 za deň, zvyšok sa pripíše v ďalších dňoch).</li>
          <li>Dočítaná kniha: 50 kreditov + 1 za každých 10 strán, najviac 100.</li>
          <li>Séria čítania: 5 dní 25 · 7 dní 50 · 10 dní 75 · 20 dní 150 · 30 dní 250 · 60 dní 500 · 90 dní 750 · 100 dní 1 000 · 150 dní 1 500 · 200 dní 2 000 · 250 dní 2 500 · 365 dní 5 000.</li>
          <li>Strany, ktoré vrátiš späť a znova pridáš, sa nepočítajú dvakrát. Preklep v ten istý deň sa dá opraviť.</li>
          <li>Skrinky a ich drevo či farba sú zadarmo.</li>
        </ul>
      </details>
      ${stored.length ? `<section class="shop-store"><h3>V sklade</h3><div class="store-row">${stored.map((x) => `
        <div class="store-item"><img src="${decorImg(x.item)}" alt=""><span>${esc(DECOR[x.item].n)}</span><button type="button" class="btn small ghost" data-place="${x.id}">Postaviť do knižnice</button></div>`).join("")}</div></section>` : ""}
      ${DECOR_CATS.map((cat) => {
        const list = items.filter((id) => DECOR[id].c === cat).sort((a, b) => shopPrice(a) - shopPrice(b));
        if (!list.length) return "";
        return `<section class="shop-cat"><h3>${cat}</h3><div class="shop-grid">${list.map((id) => {
          const pr = shopPrice(id), lack = pr - bal;
          return `<article class="shop-item">
            <div class="shop-img${DECOR[id].top ? " wide" : ""}"><img src="${decorImg(id)}" alt="" loading="lazy"></div>
            <h4>${esc(DECOR[id].n)}${DECOR[id].g ? `<small class="shop-genre">${DECOR[id].g}</small>` : ""}</h4>
            <p class="price"><span class="coin" aria-hidden="true"></span>${pr.toLocaleString("sk-SK")}<span class="sr"> kreditov</span>${owned[id] ? `<small>máš ${owned[id]}</small>` : ""}</p>
            <button type="button" class="btn small" data-buy="${id}" ${!on || lack > 0 ? "disabled" : ""} ${on ? `aria-label="${lack > 0 ? `${esc(DECOR[id].n)}: chýba ${nKreditov(lack)}` : `Kúpiť ${esc(DECOR[id].n)} za ${nKreditov(pr)}`}"` : ""}>${!on ? "Kúpiť" : lack > 0 ? `Chýba ${lack.toLocaleString("sk-SK")}` : "Kúpiť"}</button>
          </article>`;
        }).join("")}</div></section>`;
      }).join("")}
      <p class="hint">Dekorácie sú fotorealistické 3D skeny z Poly Haven (CC0).</p>
    </div>`;
  if (focusId) { const b = $(`[data-buy="${focusId}"]`, d); b && b.focus(); }
}
async function buyItem(id, btn) {
  if (!creditsOn() || !DECOR[id]) return;
  if (btn.dataset.confirm !== "1") {
    $$("[data-confirm]", $("#shopDlg")).forEach((b) => { b.dataset.confirm = ""; b.textContent = "Kúpiť"; });
    btn.dataset.confirm = "1"; btn.textContent = `Kúpiť za ${shopPrice(id).toLocaleString("sk-SK")}?`;
    return;
  }
  btn.disabled = true; btn.textContent = "Kupujem…";
  try {
    const { data, error } = await sb.rpc("buy_item", { p_item: id });
    if (error) throw error;
    if (data.error) { toast(data.error === "not_enough" ? "Na túto dekoráciu ešte nemáš dosť kreditov." : "Túto dekoráciu sa nepodarilo kúpiť."); applyCredits({ balance: data.balance ?? credits.balance }); return; }
    const it = DECOR[id], x = { id: data.inventory_id, item: id, zone: freeZone(id), pos: 1e9 };
    decorList().push(x);
    credits.inventory = [...(credits.inventory || []), { id: data.inventory_id, item: id }];
    save();
    applyCredits(data); coinPop(-shopPrice(id));
    if (route() === "kniznica") renderLibrary();
    toast(x.zone ? `${it.n} stojí v knižnici na polici ${zoneName(x.zone)}. Presunúť sa dá ťahaním.` : `${it.n} je v sklade.`);
  } catch (e) { console.error(e); toast("Nákup sa nepodaril. Skontroluj internet."); paintShop(); }
}

function renderStats() {
  const years = new Set([new Date().getFullYear()]);
  state.books.forEach((b) => b.endDate && years.add(+b.endDate.slice(0, 4)));
  const done = finishedIn(statYear);
  const pages = done.reduce((s, b) => s + (b.pages || 0), 0);
  const rated = done.filter((b) => b.rating);
  const avg = rated.length ? (rated.reduce((s, b) => s + b.rating, 0) / rated.length) : 0;
  const durs = done.filter((b) => b.startDate && b.endDate).map((b) => Math.max(1, daysBetween(b.startDate, b.endDate) + 1));
  const avgDur = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0;
  const st = streaks();
  const perMonth = Array(12).fill(0);
  done.forEach((b) => perMonth[+b.endDate.slice(5, 7) - 1]++);
  const maxM = Math.max(1, ...perMonth);
  const dist = [5, 4, 3, 2, 1].map((r) => ({ r, n: rated.filter((b) => b.rating === r).length }));
  const maxD = Math.max(1, ...dist.map((d) => d.n));
  const authors = {};
  state.books.filter((b) => b.shelf === "read").forEach((b) => b.authors.slice(0, 1).forEach((a) => (authors[a] = (authors[a] || 0) + 1)));
  const topA = Object.entries(authors).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxA = Math.max(1, ...topA.map((a) => a[1]));
  // heatmap: last 26 weeks
  const t = today();
  const dow = (parseD(t).getDay() + 6) % 7; // Monday = 0
  const start = addDays(t, -(25 * 7 + dow));
  const cells = [];
  for (let d = start; d <= t; d = addDays(d, 1)) {
    const x = st.info[d], ok = st.ok(d), jk = st.jokerDays.has(d);
    const lvl = ok ? (x.n >= st.min * 5 ? "l3" : x.n >= st.min * 2 ? "l2" : "l1") : jk ? "jk" : x ? "l0" : "";
    cells.push(`<i class="${lvl}${d === t ? " today" : ""}" title="${fmtD(d)}${x && x.n ? ` – ${nStran(x.n)}` : ok ? " – splnené" : ""}${jk ? " – žolík" : ""}"></i>`);
  }
  const fastest = done.filter((b) => b.startDate && b.endDate).sort((a, b) => daysBetween(a.startDate, a.endDate) - daysBetween(b.startDate, b.endDate))[0];
  const longest = [...done].sort((a, b) => (b.pages || 0) - (a.pages || 0))[0];

  $("#main").innerHTML = `
    <div class="section-head"><h1 style="margin:0">Štatistiky</h1>
      <div class="row">${done.length ? `<button type="button" class="btn small" data-act="share-year">${SHAREICO} Zdieľať rok ${statYear}</button>` : ""}<label class="row" style="font-weight:600">Rok <select id="yearSel" style="width:auto">${[...years].sort((a, b) => b - a).map((y) => `<option ${y === statYear ? "selected" : ""}>${y}</option>`).join("")}</select></label></div></div>
    <div class="kpis">
      <div class="stat"><b>${done.length}</b><span>${plural(done.length, "prečítaná kniha", "prečítané knihy", "prečítaných kníh")}</span></div>
      <div class="stat"><b>${pages.toLocaleString("sk-SK")}</b><span>prečítaných strán</span></div>
      <div class="stat"><b>${avg ? avg.toFixed(1).replace(".", ",") : "–"}</b><span>priemerné hodnotenie</span></div>
      <div class="stat"><b>${avgDur || "–"}</b><span>${avgDur ? plural(avgDur, "deň", "dni", "dní") : "dní"} priemerne na knihu</span></div>
      <div class="stat flame"><b>${st.cur}</b><span>${plural(st.cur, "deň", "dni", "dní")} v rade teraz</span></div>
      <div class="stat"><b>${st.best}</b><span>najdlhšia séria</span></div>
    </div>
    <section class="section card" aria-labelledby="h-m"><h2 id="h-m">Knihy po mesiacoch</h2>
      <div class="months">${perMonth.map((n, i) => `<div class="m ${n ? "" : "zero"}"><b>${n || ""}</b><i style="height:${(n / maxM) * 100}%"></i><span>${MONTHS[i]}</span></div>`).join("")}</div>
    </section>
    <section class="section card" aria-labelledby="h-h"><h2 id="h-h">Dni čítania</h2>
      <p class="muted">Posledných 26 týždňov. Deň sa počíta, keď prečítaš aspoň ${nStran(st.min)} alebo dočítaš knihu. Najdlhšia séria: ${nDni(st.best)}.</p>
      <div class="heat" role="img" aria-label="Kalendár dní čítania">${cells.join("")}</div>
      <div class="heat-legend" aria-hidden="true"><span><i class="l0"></i>menej ako ${st.min} strán</span><span><i class="l1"></i>splnený deň</span><span><i class="l3"></i>${st.min * 5}+ strán</span>${st.jokerOn ? '<span><i class="jk"></i>žolík</span>' : ""}</div>
    </section>
    <div class="two section">
      <section class="card" aria-labelledby="h-r"><h2 id="h-r">Hodnotenia</h2>
        ${rated.length ? `<div class="hbars">${dist.map((d) => `<div class="hbar"><span>${"★".repeat(d.r)}</span><span class="track"><i style="width:${(d.n / maxD) * 100}%"></i></span><b>${d.n}</b></div>`).join("")}</div>` : '<p class="muted">Keď dočítaš a ohodnotíš knihu, uvidíš tu rozdelenie.</p>'}
      </section>
      <section class="card" aria-labelledby="h-a"><h2 id="h-a">Obľúbení autori</h2>
        ${topA.length ? `<div class="hbars">${topA.map(([a, n]) => `<div class="hbar"><span title="${esc(a)}">${esc(a)}</span><span class="track"><i style="width:${(n / maxA) * 100}%"></i></span><b>${n}</b></div>`).join("")}</div>` : '<p class="muted">Zatiaľ žiadni. Prvá dočítaná kniha to zmení.</p>'}
      </section>
    </div>
    ${fastest || longest ? `<div class="two section">
      ${fastest ? `<div class="card"><h3>Najrýchlejšie dočítaná</h3><p><b>${esc(fastest.title)}</b><br><span class="muted">za ${nDni(daysBetween(fastest.startDate, fastest.endDate) + 1)}</span></p></div>` : ""}
      ${longest && longest.pages ? `<div class="card"><h3>Najhrubšia kniha</h3><p><b>${esc(longest.title)}</b><br><span class="muted">${nStran(longest.pages)}</span></p></div>` : ""}
    </div>` : ""}
    ${coffeeHTML("section")}`;
  $("#yearSel").onchange = (e) => { statYear = +e.target.value; renderStats(); $("#yearSel").focus(); };
}

/* ---------- obrázok na zdieľanie (kreslí share.js) ---------- */
function shareTheme() {
  const root = document.documentElement, cs = getComputedStyle(root), v = (n) => cs.getPropertyValue(n).trim();
  return { bg: v("--bg"), ink: v("--ink"), accent: v("--accent"), brand: v("--brand"), head: v("--font-head"), body: v("--font-body"), light: cs.colorScheme === "light" };
}
// drevo skrinky podľa CSS, aby obrázok vyzeral ako knižnica v appke
function shareWood(wood) {
  const el = document.createElement("div");
  el.className = "case"; el.dataset.wood = wood; el.hidden = true;
  document.body.append(el);
  const cs = getComputedStyle(el), src = (cs.getPropertyValue("--tex").match(/img\/[\w.-]+/) || [""])[0], dim = cs.getPropertyValue("--dim").trim();
  el.remove();
  return { src, dim, light: /biele|ruzova|mramor|breza|naplavene/.test(src) };
}
function shareBook(b, view) {
  const ph = spinePhoto(b), [bg, ink] = spineColors(b);
  return {
    kind: "book", title: view === "covers" ? b.title : spineTitle(b.title), author: view === "covers" ? b.authors[0] || "" : (b.authors[0] || "").split(" ").pop(),
    cover: b.cover || "", hue: hueOf(b.title || "?"), bg, ink, lt: isLightInk(ink), v: hueOf(b.title + "v") % 3, reading: b.shelf === "reading",
    w: Math.round(Math.max(26, Math.min(60, 18 + (b.pages || 260) / 15))),
    hf: ph ? 0.9 + (hueOf(b.id) % 11) / 100 : 0.8 + (hueOf(b.id) % 21) / 100,
    photoSrc: ph ? ph.src : "", r: ph ? ph.r : 0,
  };
}
// jedna polica aj s dekoráciami, v rovnakom poradí ako v knižnici
function shareZone(z, label, view) {
  const decos = decorList().filter((d) => d.zone === z && DECOR[d.item]);
  const flow = decos.filter((d) => !DECOR[d.item].top).sort((a, b) => (a.pos ?? 1e9) - (b.pos ?? 1e9));
  const deco = (d) => ({ kind: "deco", title: "", author: "", src: decorImg(d.item), h: DECOR[d.item].h, a: DECOR[d.item].a });
  const items = []; let j = 0;
  zoneBooks(z, LIB_SORTERS[libSort] || LIB_SORTERS.manual).forEach((b, i) => { while (j < flow.length && (flow[j].pos ?? 1e9) <= i) items.push(deco(flow[j++])); items.push(shareBook(b, view)); });
  while (j < flow.length) items.push(deco(flow[j++]));
  const top = decos.find((d) => DECOR[d.item].top);
  return { label, items, lightsSrc: top ? decorImg(top.item) : "" };
}
const SHARE_TITLES = { all: "Moja knižnica", reading: "Práve čítam", want: "Chcem si prečítať", read: "Prečítané" };
function shareShelfData(which, view) {
  const c = which.startsWith("c:") ? caseById(which.slice(2)) : null;
  const zones = which === "all" ? SHELF_ORDER.map((z) => shareZone(z, SHELVES[z], view)).filter((z) => z.items.length) : [shareZone(which, "", view)];
  const count = zones.reduce((s, z) => s + z.items.filter((i) => i.kind === "book").length, 0);
  return { kind: "shelf", view, zones, count, title: c ? c.name : SHARE_TITLES[which], sub: nKnih(count), genre: state.settings.genre, theme: shareTheme(), wood: shareWood(c ? c.wood || "dub" : state.settings.mainWood || "auto") };
}
function shareYearData(y, view) {
  const done = finishedIn(y).sort((a, b) => (b.rating || 0) - (a.rating || 0) || b.endDate.localeCompare(a.endDate));
  const pages = done.reduce((s, b) => s + (b.pages || 0), 0), rated = done.filter((b) => b.rating);
  const st = streaks(), days = Object.keys(st.info).filter((d) => d.startsWith(String(y)) && st.ok(d)).length;
  const authors = {};
  done.forEach((b) => b.authors[0] && (authors[b.authors[0]] = (authors[b.authors[0]] || 0) + 1));
  const topA = Object.entries(authors).sort((a, b) => b[1] - a[1])[0];
  const longest = [...done].sort((a, b) => (b.pages || 0) - (a.pages || 0))[0];
  const best = rated[0];
  const facts = [];
  if (best && best.rating >= 4) facts.push([`Najlepšia kniha ${"★".repeat(best.rating)}`, spineTitle(best.title)]);
  if (topA && topA[1] > 1) facts.push([`Najčítanejší autor / autorka (${topA[1]}×)`, topA[0]]);
  if (facts.length < 2 && longest && longest.pages && longest !== best) facts.push([`Najhrubšia kniha (${nStran(longest.pages)})`, spineTitle(longest.title)]);
  const stats = [[String(done.length), plural(done.length, "kniha", "knihy", "kníh")]];
  if (pages) stats.push([pages.toLocaleString("sk-SK"), plural(pages, "strana", "strany", "strán")]);
  if (days > 1) stats.push([String(days), `${plural(days, "deň", "dni", "dní")} s knihou`]);
  if (rated.length) stats.push([(rated.reduce((s, b) => s + b.rating, 0) / rated.length).toFixed(1).replace(".", ",") + " ★", "priemer"]);
  return { kind: "year", view, year: String(y), title: "Môj čitateľský rok", sub: "", count: done.length, zones: [{ label: "", items: done.map((b) => shareBook(b, view)) }], stats: stats.slice(0, 4), facts, genre: state.settings.genre, theme: shareTheme(), wood: shareWood(state.settings.mainWood || "auto") };
}
function openShare(kind) {
  const d = $("#shareDlg");
  const years = [...new Set(state.books.filter((b) => b.shelf === "read" && b.endDate).map((b) => +b.endDate.slice(0, 4)))].sort((a, b) => b - a);
  const has = (z) => zoneBooks(z).length;
  const shelves = [["all", "Celá knižnica"], ...SHELF_ORDER.map((z) => [z, SHELVES[z]]), ...caseList().map((c) => ["c:" + c.id, c.name])].filter(([z]) => (z === "all" ? SHELF_ORDER.some(has) : has(z)));
  const opts = [...shelves.map(([z, n]) => ["s:" + z, n]), ...years.map((y) => ["y:" + y, `Zhrnutie roka ${y}`])];
  if (!opts.length) { toast("Najprv pridaj na poličku aspoň jednu knihu."); return; }
  let what = kind === "year" ? "y:" + statYear : "s:" + libShelf;
  if (!opts.some(([v]) => v === what)) {
    if (kind === "year") { toast(`V roku ${statYear} zatiaľ nemáš dočítanú knihu s dátumom.`); return; }
    what = opts[0][0];
  }
  let view = kind === "year" ? "covers" : shelfView, run = 0, file = null, url = "";
  const group = (p, label) => { const g = opts.filter(([v]) => v.startsWith(p)); return g.length ? `<optgroup label="${label}">${g.map(([v, n]) => `<option value="${esc(v)}"${v === what ? " selected" : ""}>${esc(n)}</option>`).join("")}</optgroup>` : ""; };
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2 id="shareTitle">Obrázok na zdieľanie</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body share-body">
      <div class="share-prev" aria-busy="true"><img alt="" hidden><p class="muted" role="status"></p></div>
      <div class="share-side">
        <label>Čo má byť na obrázku<select id="shareWhat">${group("s:", "Poličky")}${group("y:", "Zhrnutie roka")}</select></label>
        <div class="seg" role="group" aria-label="Ako sú knihy uložené">
          <button type="button" data-sview="spines">Chrbtom</button><button type="button" data-sview="covers">Obálkou</button>
        </div>
        <button type="button" class="btn" id="shareGo" disabled hidden>Zdieľať</button>
        <a class="btn" id="shareSave" aria-disabled="true">Uložiť obrázok</a>
        <p class="hint">Obrázok má veľkosť na Instagram stories a farby tvojej témy. Vidia ho len tí, ktorým ho pošleš.</p>
      </div>
    </div>`;
  const prev = $(".share-prev", d), img = $("img", prev), msg = $("p", prev), go = $("#shareGo", d), dl = $("#shareSave", d);
  const free = () => { if (url) URL.revokeObjectURL(url); url = ""; file = null; };
  const paint = async () => {
    const me = ++run;
    $$("[data-sview]", d).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sview === view)));
    prev.setAttribute("aria-busy", "true"); msg.hidden = false; msg.textContent = "Kreslím obrázok…";
    go.disabled = true; dl.removeAttribute("href"); dl.setAttribute("aria-disabled", "true");
    try {
      const id = what.slice(2), year = what.startsWith("y:");
      const data = year ? shareYearData(+id, view) : shareShelfData(id, view);
      const blob = await ZShare.toBlob(await ZShare.draw(data));
      if (me !== run || !d.open) return;
      free();
      const name = `moja-policka-${year ? id : fold(data.title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "policka"}.jpg`;
      file = new File([blob], name, { type: "image/jpeg" }); url = URL.createObjectURL(blob);
      img.src = url; img.hidden = false; img.alt = `Náhľad obrázka: ${year ? `čitateľský rok ${id}` : data.title}, ${nKnih(data.count)}`;
      msg.hidden = true; msg.textContent = "";
      dl.href = url; dl.download = name; dl.removeAttribute("aria-disabled");
      const can = !!(navigator.canShare && navigator.canShare({ files: [file] }));
      go.hidden = !can; go.disabled = !can; dl.classList.toggle("ghost", can);
    } catch (e) {
      console.error(e);
      if (me === run) { img.hidden = true; msg.hidden = false; msg.textContent = "Obrázok sa nepodarilo nakresliť. Skús to znova."; }
    }
    if (me === run) prev.setAttribute("aria-busy", "false");
  };
  $("#shareWhat", d).onchange = (e) => {
    const was = what[0]; what = e.target.value;
    if (was !== what[0]) view = what[0] === "y" ? "covers" : shelfView; // zhrnutie roka vyzerá najlepšie s obálkami
    paint();
  };
  $$("[data-sview]", d).forEach((b) => (b.onclick = () => { view = b.dataset.sview; paint(); }));
  go.onclick = async () => {
    if (!file) return;
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (!e || e.name !== "AbortError") toast("Zdieľanie sa nepodarilo. Obrázok si ulož a pridaj ho ručne."); }
  };
  dl.onclick = () => { if (dl.href) toast("Obrázok je uložený v stiahnutých súboroch."); };
  d.onclose = () => { run++; free(); d.innerHTML = ""; };
  d.showModal();
  paint();
}

/* ---------- badges page ---------- */
const BOOK_MS = [1, 5, 10, 25, 50, 100, 200];
const BOOK_NAMES = { 1: "Prvá kniha", 5: "Päťka", 10: "Desať príbehov", 25: "Knihomoľka", 50: "Polstovka", 100: "Sto kníh", 200: "Knižná legenda" };
const PAGE_MS = [1000, 5000, 10000, 25000, 50000, 100000];
const PAGE_NAMES = { 1000: "Tisícka", 5000: "Päťtisíc", 10000: "Desaťtisíc", 25000: "Hora strán", 50000: "Oceán strán", 100000: "Stotisíc" };
const kShort = (n) => (n >= 1000 ? `${n / 1000}k` : String(n));
function badgeGroup(list, have, names, tierOf, label, unit) {
  const got = list.filter((m) => have >= m).length;
  return `<ul class="badges" role="list">${list.map((m) => {
    const ok = have >= m;
    return `<li class="badge ${ok ? tierOf(m) : "locked"}" title="${ok ? "Získané" : `Ešte ${(m - have).toLocaleString("sk-SK")} ${unit}`}">
      <span class="medal" aria-hidden="true"><b>${kShort(m)}</b><small>${label(m)}</small></span>
      <span class="b-name">${names[m]}</span><span class="sr">${ok ? "získaný odznak" : "zatiaľ nezískaný odznak"}: ${m.toLocaleString("sk-SK")} ${unit}</span></li>`;
  }).join("")}</ul>${got < list.length ? `<p class="hint">Ďalší: <b>${names[list[got]]}</b>, chýba ti ${(list[got] - have).toLocaleString("sk-SK")} ${unit}.</p>` : `<p class="hint"><b>Všetky máš. Klobúk dole!</b></p>`}`;
}
function renderBadges() {
  const st = streaks();
  const read = state.books.filter((b) => b.shelf === "read");
  const nBooks = read.length, nPages = read.reduce((s, b) => s + (b.pages || 0), 0);
  const sGot = MILESTONES.filter((m) => badgeDate(m, st)).length;
  const bGot = BOOK_MS.filter((m) => nBooks >= m).length, pGot = PAGE_MS.filter((m) => nPages >= m).length;
  const chals = CHALLENGES.filter((c) => challengeState(c).done || c === challengeNow()), cGot = chals.filter((c) => challengeState(c).done).length;
  const total = MILESTONES.length + BOOK_MS.length + PAGE_MS.length + chals.length, got = sGot + bGot + pGot + cGot;
  $("#main").innerHTML = `
    <div class="section-head"><h1 style="margin:0">Odznaky</h1><span class="chip">${got} z ${total}</span></div>
    <section class="section card" aria-labelledby="h-b"><h2 id="h-b">Séria čítania <small class="muted">${sGot}/${MILESTONES.length}</small></h2>
      <p class="muted">Za každý míľnik dní čítania v rade. Ostanú ti, aj keď sa séria preruší. Teraz: ${nDni(st.cur)} v rade, najdlhšia ${nDni(st.best)}.</p>
      ${badgesHTML(st)}
    </section>
    ${chals.length ? `<section class="section card" aria-labelledby="h-bc"><h2 id="h-bc">Mesačné výzvy <small class="muted">${cGot}/${chals.length}</small></h2>
      <p class="muted">Odznak za výzvu sa dá získať len v jej mesiaci. Keď ho máš, ostane ti.</p>
      <ul class="badges" role="list">${chals.map((c) => { const x = challengeState(c); return `<li class="badge ${x.done ? "gold" : "locked"}" title="${x.done ? `Získané ${fmtD(x.done)}: ${esc(x.title)}` : esc(c.text)}">
        <span class="medal" aria-hidden="true"><b>${c.medal[0]}</b><small>${c.medal[1]}</small></span>
        <span class="b-name">${c.badge}</span><span class="sr">${x.done ? "získaný odznak" : "zatiaľ nezískaný odznak"}: ${c.name}</span></li>`; }).join("")}</ul>
    </section>` : ""}
    <section class="section card" aria-labelledby="h-bb"><h2 id="h-bb">Prečítané knihy <small class="muted">${bGot}/${BOOK_MS.length}</small></h2>
      <p class="muted">Rátajú sa všetky knihy na polici Prečítané. Zatiaľ ${nBooks}.</p>
      ${badgeGroup(BOOK_MS, nBooks, BOOK_NAMES, (m) => (m >= 50 ? "gold" : m >= 10 ? "silver" : "bronze"), (m) => plural(m, "kniha", "knihy", "kníh"), "kníh")}
    </section>
    <section class="section card" aria-labelledby="h-bp"><h2 id="h-bp">Prečítané strany <small class="muted">${pGot}/${PAGE_MS.length}</small></h2>
      <p class="muted">Súčet strán dočítaných kníh. Zatiaľ ${nStran(nPages)}.</p>
      ${badgeGroup(PAGE_MS, nPages, PAGE_NAMES, (m) => (m >= 50000 ? "gold" : m >= 10000 ? "silver" : "bronze"), () => "strán", "strán")}
    </section>`;
}

function renderQuotes() {
  let all = state.books.flatMap((b) => (b.quotes || []).map((q) => ({ ...q, book: b })));
  if (quoteFilter) { const f = quoteFilter.toLowerCase(); all = all.filter((q) => (q.text + q.book.title).toLowerCase().includes(f)); }
  all.sort((a, b) => (b.at || 0) - (a.at || 0));
  $("#main").innerHTML = `
    <h1>Obľúbené citáty</h1>
    <p class="muted">Citát pridáš v detaile knihy, v časti Citáty.</p>
    <div class="lib-tools"><label class="sr" for="qq">Hľadať v citátoch</label><input id="qq" type="search" placeholder="Hľadať v citátoch…" value="${esc(quoteFilter)}"></div>
    ${all.length ? `<div class="quotes">${all.map((q) => `
      <figure class="quote" style="margin:0"><p>${esc(q.text)}</p>
        <figcaption class="q-meta"><span><button class="btn quiet small" data-open="${q.book.id}" style="padding:0 6px">${esc(q.book.title)}</button>${q.page ? ` · s. ${esc(q.page)}` : ""}</span>
        <button class="btn quiet small" data-copy="${esc(q.text)}">Kopírovať</button></figcaption></figure>`).join("")}</div>`
      : `<div class="empty"><h3>Zatiaľ žiadne citáty</h3><p>Otvor knihu, ktorú čítaš, a ulož si vetu, ktorá ťa chytila za srdce.</p></div>`}`;
  const inp = $("#qq");
  inp.oninput = () => { quoteFilter = inp.value; const p = inp.selectionStart; renderQuotes(); const n = $("#qq"); n.focus(); n.setSelectionRange(p, p); };
}

/* ---------- onboarding ---------- */
function themeCards(current) {
  return [["Žánre", false], ["Prostredia", true]].map(([title, place]) => `<h4 class="themes-h">${title}</h4><div class="themes" role="group" aria-label="${title}">${Object.entries(GENRES).filter(([, g]) => !!g.place === place).map(([k, g]) => `
    <button type="button" class="theme-card" data-genre="${k}" aria-pressed="${k === current}">
      <span class="sw">${ZScenes.SWATCH[k]}</span><span class="nm">${g.name}<small>${g.sub}</small></span>
    </button>`).join("")}</div>`).join("");
}
function renderOnboarding() {
  $$(".tabs a").forEach((a) => a.removeAttribute("aria-current"));
  $("#main").innerHTML = `
    <section class="auth" style="max-width:720px">
      <div class="card">
        <h1>Vitaj v Mojej poličke</h1>
        <p class="muted">Tvoj čitateľský denník. Najprv si ho prispôsob, potom pridáš prvú knihu.</p>
        <form id="onb">
          <label>Ako ťa mám oslovovať?<input name="name" autocomplete="given-name" placeholder="Tvoje meno" value="${esc(state.settings.name || googleName())}"></label>
          <h2 style="margin-top:22px;font-size:20px">Ktorý vzhľad sa ti páči?</h2>
          <p class="muted" style="font-size:14px">Vyber si podľa žánru alebo prostredia. Kedykoľvek to zmeníš v nastaveniach.</p>
          ${themeCards(state.settings.genre)}
          <label style="margin-top:22px">Koľko kníh chceš tento rok prečítať?<input name="goal" type="number" min="1" max="500" inputmode="numeric" value="${state.settings.goal}"></label>
          <button class="btn" style="margin-top:20px;width:100%">Začať čítať</button>
        </form>
      </div>
    </section>`;
  $("#onb").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.settings.name = String(f.get("name") || "").trim();
    state.settings.goal = Math.max(1, +f.get("goal") || 12);
    state.settings.onboarded = true;
    save();
    location.hash = "#domov";
    render();
  };
}

/* ---------- add / search dialog ---------- */
let searchCtl = null, searchT = null, lastResults = [], langFilter = "all";
function renderResults() {
  const box = $("#results");
  const shown = lastResults.map((r, i) => [r, i]).filter(([r]) => langFilter === "all" || r.lang === langFilter);
  const counts = { sk: lastResults.filter((r) => r.lang === "sk").length, cs: lastResults.filter((r) => r.lang === "cs").length };
  const chips = `<div class="lang-filter" role="group" aria-label="Jazyk vydania">${[["all", "Všetky", lastResults.length], ["sk", "Slovenské", counts.sk], ["cs", "České", counts.cs]].map(([k, l, n]) => `<button type="button" data-lang="${k}" aria-pressed="${langFilter === k}">${l} <span>${n}</span></button>`).join("")}</div>`;
  const warn = googleDown ? `<p class="hint warn">Slovenské vydania hľadám cez Google Books, ktorý teraz neodpovedá. Vidíš výsledky z českých a slovenských knižníc a z Open Library.</p>` : "";
  box.innerHTML = chips + warn + (shown.length ? `<p class="sr">Nájdených ${shown.length} výsledkov</p>` + shown.map(([r, i]) => resultHTML(r, i)).join("")
    : `<div class="empty"><h3>${lastResults.length ? "V tomto jazyku nič" : "Nič sa nenašlo"}</h3><p>Skús iný tvar názvu alebo meno autora. Knihu môžeš zadať aj ručne nižšie, aj s vlastnou fotkou obálky.</p></div>`);
  $$("[data-lang]", box).forEach((b) => (b.onclick = () => { langFilter = b.dataset.lang; renderResults(); $(`[data-lang="${langFilter}"]`, box).focus(); }));
}
function openAdd(prefill = "") {
  const d = $("#addDlg");
  $("#q").value = prefill;
  $("#results").innerHTML = "";
  d.showModal();
  $("#q").focus();
  if (prefill) runSearch(prefill);
}
function resultHTML(r, i) {
  const owned = state.books.find((b) => sameBook(b, r));
  return `<div class="result">
    ${coverHTML(r)}
    <div><h3>${r.lang && LANG[r.lang] ? `<span class="lang lang-${esc(r.lang)}">${LANG[r.lang]}</span> ` : ""}${r.src === "zalozka" ? `<span class="lang lang-z" title="Overené v spoločnej databáze Mojej poličky">Overená</span> ` : ""}${esc(r.title)}</h3><p>${esc(r.authors.join(", ") || "Neznámy autor")}${r.year ? " · " + esc(r.year) : ""}${r.pages ? " · " + nStran(r.pages) : ""}${r.orig ? `<br><small>Pôvodný názov: ${esc(r.orig)}</small>` : ""}</p></div>
    <div class="acts">${owned ? `<button class="btn ghost small" data-open="${owned.id}">Už ju máš · otvoriť</button>` :
      `<button class="btn ghost small" data-pick="${i}" data-shelf="want">Chcem čítať</button><button class="btn ghost small" data-pick="${i}" data-shelf="read">Už prečítaná</button><button class="btn small" data-pick="${i}" data-shelf="reading">Začínam čítať</button>`}</div>
  </div>`;
}
// „Už prečítaná“: ešte sa opýtame na dátum dočítania (nepovinný) priamo vo výsledku
function askReadDate(row, r) {
  const acts = $(".acts", row); if (!acts || !r) return;
  const old = acts.innerHTML, id = "rd" + uid();
  acts.classList.add("read-ask");
  acts.innerHTML = `<label for="${id}">Dátum dočítania <span class="muted">(nepovinný)</span></label>
    <input type="date" id="${id}" max="${today()}">
    <button type="button" class="btn small" data-readok>Pridať do Prečítaných</button><button type="button" class="btn ghost small" data-readno>Späť</button>`;
  const inp = $("input", acts);
  inp.focus();
  $("[data-readno]", acts).onclick = () => { acts.classList.remove("read-ask"); acts.innerHTML = old; $("[data-shelf=read]", acts)?.focus(); };
  $("[data-readok]", acts).onclick = () => {
    const d = inp.value && inp.value <= today() ? inp.value : "";
    addBook(r, "read", d);
  };
}
async function runSearch(q) {
  q = q.trim();
  const box = $("#results");
  if (searchCtl) searchCtl.abort();
  if (q.length < 2) { box.innerHTML = ""; return; }
  searchCtl = new AbortController();
  box.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  box.setAttribute("aria-busy", "true");
  try {
    lastResults = await searchBooks(q, searchCtl.signal);
    box.removeAttribute("aria-busy");
    renderResults();
  } catch (e) {
    if (e.name === "AbortError") return;
    box.removeAttribute("aria-busy");
    box.innerHTML = `<div class="empty"><h3>Vyhľadávanie teraz nefunguje</h3><p>Skontroluj internet. Knihu môžeš zatiaľ zadať ručne.</p></div>`;
  }
}
$("#q").addEventListener("input", (e) => { clearTimeout(searchT); searchT = setTimeout(() => runSearch(e.target.value), 380); });
$("#q").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(searchT); runSearch(e.target.value); } });
// fotky k ručne pridávanej knihe (už orezané)
let manualShots = {};
function paintManualShots() {
  const { cover, spine } = manualShots;
  $("#manualForm .manual-shots").innerHTML = `<legend>Fotky knihy (nepovinné)</legend>
    <span class="shot">${cover ? `<img class="shot-cover" src="${cover.src}" alt="Odfotená obálka">` : ""}<button type="button" class="btn ghost small" data-mshot="cover">${CAM}${cover ? "Zmeniť obálku" : "Odfotiť obálku"}</button></span>
    <span class="shot">${spine ? `<img class="shot-spine" src="${spine.src}" alt="Odfotený chrbát">` : ""}<button type="button" class="btn ghost small" data-mshot="spine">${CAM}${spine ? "Zmeniť chrbát" : "Odfotiť chrbát"}</button></span>`;
  $$("[data-mshot]").forEach((x) => (x.onclick = () => openPhoto({ kind: x.dataset.mshot, title: $("#manualForm [name=title]").value.trim(), onSave: (p) => { manualShots[x.dataset.mshot] = p; paintManualShots(); } })));
}
paintManualShots();
$("#manualForm").addEventListener("change", (e) => {
  if (e.target.name !== "shelf") return;
  const end = $("#manualForm .manual-end");
  end.hidden = e.target.value !== "read";
  $("input", end).max = today();
});
$("#manualForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const { cover: shotCover, spine: shotSpine } = manualShots, cover = shotCover ? shotCover.src : "";
  const shelf = ["want", "reading", "read"].includes(f.get("shelf")) ? f.get("shelf") : "reading";
  const share = canSuggest() && f.get("share") === "on";
  const nb = addBook({ title: String(f.get("title")).trim(), authors: String(f.get("author") || "").split(",").map((s) => s.trim()).filter(Boolean), pages: +f.get("pages") || 0, isbn: cleanIsbn(f.get("isbn")), cover, lang: "sk", src: "manual" }, shelf, shelf === "read" ? String(f.get("endDate") || "") : "",
    share ? " Návrh do spoločnej databázy čaká na schválenie." : "");
  if (nb && shotSpine) { nb.spinePhoto = shotSpine; save(); render(); }
  if (nb) { manualShots = {}; paintManualShots(); }
  if (nb && share) sendSuggestion(nb, { kind: "new" }).then((r) => { if (r !== "ok" && r !== "updated") toast(suggestError(r)); });
  e.target.reset();
  $("#manualForm .manual-end").hidden = true;
});

/* ---------- ISBN scanner ---------- */
let stream = null, scanLoop = null, zxReader = null;
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function getDetector() {
  if ("BarcodeDetector" in window) {
    try { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes("ean_13")) return new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a"] }); } catch {}
  }
  return null;
}
async function ensureZX() {
  if (!window.ZXing) await loadScript("vendor/zxing-0.21.3.min.js");
  return window.ZXing;
}
function stopScan() {
  clearInterval(scanLoop); scanLoop = null;
  if (zxReader) { try { zxReader.reset(); } catch {} zxReader = null; }
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
}
function onCode(code) {
  const c = cleanIsbn(code);
  if (!isIsbn(c)) { $("#scanMsg").textContent = `Kód ${c} nevyzerá ako ISBN. Skús kód s číslom začínajúcim 978 alebo 979.`; return false; }
  stopScan();
  $("#scanDlg").close();
  navigator.vibrate && navigator.vibrate(60);
  $("#q").value = c;
  runSearch(c);
  return true;
}
async function startScan() {
  const msg = $("#scanMsg"), video = $("#scanVideo");
  $("#scanDlg").showModal();
  msg.textContent = "Spúšťam fotoaparát…";
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    msg.textContent = "Tento prehliadač nepustí fotoaparát. Odfoť kód tlačidlom nižšie, alebo prepíš ISBN do vyhľadávania.";
    return;
  }
  try {
    const det = await getDetector();
    if (det) {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      video.srcObject = stream; await video.play();
      msg.textContent = "Namier fotoaparát na čiarový kód na zadnej strane knihy.";
      scanLoop = setInterval(async () => {
        if (video.readyState < 2) return;
        try { const r = await det.detect(video); if (r[0]) onCode(r[0].rawValue); } catch {}
      }, 220);
    } else {
      const ZX = await ensureZX();
      const hints = new Map([[ZX.DecodeHintType.POSSIBLE_FORMATS, [ZX.BarcodeFormat.EAN_13, ZX.BarcodeFormat.EAN_8, ZX.BarcodeFormat.UPC_A]]]);
      zxReader = new ZX.BrowserMultiFormatReader(hints);
      msg.textContent = "Namier fotoaparát na čiarový kód na zadnej strane knihy.";
      await zxReader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video, (res) => { if (res) onCode(res.getText()); });
      stream = video.srcObject;
    }
  } catch (e) {
    console.error(e);
    msg.textContent = e && e.name === "NotAllowedError" ? "Fotoaparát nie je povolený. Povoľ ho v prehliadači, alebo odfoť kód tlačidlom nižšie." : "Fotoaparát sa nepodarilo spustiť. Odfoť kód tlačidlom nižšie, alebo prepíš ISBN do vyhľadávania.";
  }
}
$("#scanBtn").onclick = startScan;
$("#scanDlg").addEventListener("close", stopScan);
$("#scanFile").addEventListener("change", async (e) => {
  const file = e.target.files[0]; if (!file) return;
  const msg = $("#scanMsg");
  msg.textContent = "Hľadám kód na fotke…";
  try {
    const det = await getDetector();
    if (det) {
      const bmp = await createImageBitmap(file);
      const r = await det.detect(bmp);
      if (r[0]) { onCode(r[0].rawValue); return; }
    }
    const ZX = await ensureZX();
    const reader = new ZX.BrowserMultiFormatReader();
    const url = URL.createObjectURL(file);
    const res = await reader.decodeFromImageUrl(url);
    URL.revokeObjectURL(url);
    onCode(res.getText());
  } catch {
    msg.textContent = "Na fotke sa kód nenašiel. Skús ostrejšiu fotku zblízka, alebo prepíš číslo pod čiarovým kódom.";
  }
  e.target.value = "";
});

/* ---------- book detail ---------- */
let openId = null;
function openBook(id, focusSel) {
  const b = book(id); if (!b) return;
  openId = id;
  const d = $("#bookDlg");
  d.setAttribute("aria-labelledby", "bookTitle"); // okno si požičiavajú aj priateľky a darčeky
  d.innerHTML = detailHTML(b);
  bindDetail(b);
  if (!d.open) d.showModal();
  if (focusSel) { const t = $(focusSel, d); t && (t.scrollIntoView({ block: "center" }), t.focus({ preventScroll: true })); }
}
function detailHTML(b) {
  const p = pct(b);
  return `
  <form method="dialog" class="sheet-head"><h2 id="bookTitle" class="sr">${esc(b.title)}</h2><span class="muted" style="font-weight:600">${SHELVES[b.shelf]}</span><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
  <div class="sheet-body">
    <div class="detail">
      <div class="cover-col">${coverHTML(b)}<button type="button" class="btn ghost small" style="margin-top:10px;width:100%" data-covershot="${esc(b.id)}">${CAM}${b.cover ? "Zmeniť obálku" : "Odfotiť obálku"}</button>${spineBlockHTML(b)}<div class="meta">
        ${b.pages ? `<span class="chip">${nStran(b.pages)}</span>` : ""}${b.year ? `<span class="chip">${esc(b.year)}</span>` : ""}${b.isbn ? `<span class="chip">ISBN ${esc(b.isbn)}</span>` : ""}
      </div></div>
      <div>
        <h2 aria-hidden="true">${esc(b.title)}</h2>
        <div class="by">${esc(b.authors.join(", ") || "Neznámy autor")}</div>
        ${b.recBy ? `<p class="rec-badge">Odporúča ${esc(b.recBy.from || "niekto z priateľov")}${b.recBy.note ? `: „${esc(b.recBy.note)}“` : ""}</p>` : ""}

        <div class="seg" role="group" aria-label="Polička">
          ${["want", "reading", "read"].map((k) => `<button type="button" data-setshelf="${k}" aria-pressed="${b.shelf === k}">${SHELVES[k]}</button>`).join("")}
        </div>

        ${b.shelf === "reading" ? `<div class="block">
          <h3>Pokrok</h3>
          ${b.pages ? `<div class="bar"><i style="width:${p}%"></i></div><div class="prog-label"><span>Strana ${b.currentPage || 0} z ${b.pages}</span><b>${p} %</b></div>` : ""}
          <div class="row" style="margin-top:10px"><button class="btn" data-progress="${b.id}">Zapísať pokrok</button><button class="btn ghost" data-finish="${b.id}">Dočítané</button><button class="btn quiet" data-dnf="${b.id}">Nedočítam</button></div>
        </div>` : ""}
        ${b.shelf === "want" ? `<div class="block row"><button class="btn quiet small" data-dnf="${b.id}">Odložiť do krabice Možno niekedy</button></div>` : ""}
        ${b.shelf === "dnf" ? `<div class="block dnf-note">
          <h3>Odložená v krabici Možno niekedy</h3>
          <p class="muted">${dnfLine(b)} Prečítané strany ti ostávajú v štatistikách aj v kredite.</p>
          <div class="row" style="margin-top:10px"><button class="btn" data-undnf="${b.id}">Vrátiť na policu ${SHELVES[dnfBack(b)]}</button></div>
        </div>` : ""}

        <div class="block grid2">
          <label>Začiatok čítania<input type="date" id="dStart" value="${esc(b.startDate)}" max="${today()}"></label>
          <label>Koniec čítania<input type="date" id="dEnd" value="${esc(b.endDate)}" max="${today()}" ${b.shelf === "read" ? "" : "disabled"}></label>
          ${!b.pages ? `<label>Počet strán<input type="number" id="dPages" min="1" inputmode="numeric" placeholder="napr. 320"></label>` : ""}
        </div>
        <p class="hint" id="dateErr" role="alert"></p>

        ${b.shelf === "read" ? `<div class="block" id="rateBlock">
          <h3>Moje hodnotenie</h3>
          <div class="row"><div class="stars" role="radiogroup" aria-label="Hodnotenie hviezdičkami">
            ${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-checked="${b.rating === n}" tabindex="${(b.rating || 1) === n ? 0 : -1}" aria-label="${n} z 5 – ${RATING_WORDS[n]}" data-rate="${n}" class="${n <= b.rating ? "on" : ""}">${STAR}</button>`).join("")}
          </div><span class="stars-label" id="rateWord">${b.rating ? RATING_WORDS[b.rating] : "Klikni na hviezdičku"}</span></div>
          <label style="margin-top:14px">Moja recenzia<textarea id="review" placeholder="Čo sa ti páčilo? Čo nie? Komu sa bude páčiť?">${esc(b.review)}</textarea></label>
          <p class="hint" id="revSaved" aria-live="polite"></p>
        </div>` : ""}

        <div class="block">
          <h3>Citáty <span class="muted" style="font:500 14px var(--font-body)">${(b.quotes || []).length || ""}</span></h3>
          <form id="qForm" class="grid2" style="grid-template-columns:minmax(0,1fr)">
            <label class="sr" for="qText">Citát</label>
            <textarea id="qText" placeholder="Veta, ktorá ťa zaujala…" style="min-height:80px" required></textarea>
            <div class="row"><label class="sr" for="qPage">Strana</label><input id="qPage" type="number" min="1" inputmode="numeric" placeholder="Strana" style="width:120px"><button class="btn small">Uložiť citát</button></div>
          </form>
          <div class="quotes">${(b.quotes || []).map((q) => `<figure class="quote" style="margin:0"><p>${esc(q.text)}</p><figcaption class="q-meta"><span>${q.page ? "s. " + esc(q.page) : ""}</span><span><button class="btn quiet small" data-copy="${esc(q.text)}">Kopírovať</button><button class="btn quiet small" data-delq="${q.id}" aria-label="Zmazať citát">Zmazať</button></span></figcaption></figure>`).join("")}</div>
        </div>

        <div class="block">
          ${canSuggest() ? `<button class="btn ghost" data-suggest="${b.id}">${PENCIL}Opraviť údaje knihy</button>` : ""}
          <button class="btn ghost" data-recommend="${b.id}"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z"/></svg>Odporučiť knihu</button>
        </div>

        <div class="block row" style="justify-content:space-between">
          <span class="hint">Pridané ${fmtD(ymd(new Date(b.addedAt)))}</span>
          <button class="btn danger small" data-delbook="${b.id}">Odstrániť knihu</button>
        </div>
      </div>
    </div>
  </div>`;
}
function bindDetail(b) {
  const d = $("#bookDlg");
  const err = $("#dateErr", d);
  const s = $("#dStart", d), e = $("#dEnd", d);
  const checkDates = () => {
    if (s.value && e.value && e.value < s.value) { err.textContent = "Dátum dočítania nemôže byť skôr ako začiatok."; return false; }
    err.textContent = ""; return true;
  };
  s.onchange = () => { if (checkDates()) { b.startDate = s.value; save(); render(); } };
  e.onchange = () => { if (checkDates()) { b.endDate = e.value; save(); render(); } };
  const pg = $("#dPages", d);
  if (pg) pg.onchange = () => { b.pages = Math.max(0, +pg.value || 0); save(); openBook(b.id); render(); };
  const stars = $$("[data-rate]", d);
  const setRate = (n) => {
    b.rating = b.rating === n ? 0 : n; save();
    stars.forEach((x, i) => { x.classList.toggle("on", i < b.rating); x.setAttribute("aria-checked", String(i + 1 === b.rating)); x.tabIndex = (b.rating || 1) === i + 1 ? 0 : -1; });
    $("#rateWord", d).textContent = b.rating ? RATING_WORDS[b.rating] : "Klikni na hviezdičku";
    render();
  };
  stars.forEach((x) => {
    x.onclick = () => setRate(+x.dataset.rate);
    x.onkeydown = (ev) => {
      const i = +x.dataset.rate;
      const n = ev.key === "ArrowRight" || ev.key === "ArrowUp" ? Math.min(5, i + 1) : ev.key === "ArrowLeft" || ev.key === "ArrowDown" ? Math.max(1, i - 1) : 0;
      if (n) { ev.preventDefault(); b.rating = 0; setRate(n); stars[n - 1].focus(); }
    };
  });
  const rev = $("#review", d);
  if (rev) { let t; rev.oninput = () => { clearTimeout(t); $("#revSaved", d).textContent = "Ukladám…"; t = setTimeout(() => { b.review = rev.value; save(); $("#revSaved", d).textContent = "Uložené"; }, 500); }; }
  $("#qForm", d).onsubmit = (ev) => {
    ev.preventDefault();
    const text = $("#qText", d).value.trim(); if (!text) return;
    b.quotes = b.quotes || [];
    b.quotes.unshift({ id: uid(), text, page: $("#qPage", d).value || "", at: Date.now() });
    save(); openBook(b.id, "#qText"); render(); toast("Citát uložený.");
  };
}

/* ---------- odporúčanie knihy kamarátke: priamo v appke (prihlásené) alebo odkazom ---------- */
const REC_KEY = "zalozka:odporucanie";
const APP_URL = location.origin + location.pathname;
const b64enc = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64dec = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
const clip = (v, n) => String(v ?? "").slice(0, n);
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
// krátky zápis knihy, ktorý sa posiela kamarátke
function bookPayload(b) {
  const r = { t: clip(b.title, 200), a: (b.authors || []).slice(0, 4).map((x) => clip(x, 80)), p: b.pages || 0, y: clip(b.year, 10), i: clip(b.isbn, 20), k: clip(b.key, 120), s: clip(b.src, 20) };
  // vlastná fotka obálky je priveľká, posielam iba obálky z internetu
  if (/^https:\/\//.test(b.cover || "") && b.cover.length < 400) r.c = b.cover;
  return r;
}
// prijatú knihu (od kohokoľvek) beriem ako cudzie dáta: orežem a skontrolujem
function normBook(r) {
  r = r || {};
  return { title: clip(r.t, 200), authors: Array.isArray(r.a) ? r.a.filter((x) => typeof x === "string").map((x) => clip(x, 80)) : [], cover: typeof r.c === "string" && /^https:\/\//.test(r.c) ? r.c : "",
    pages: Math.max(0, Math.min(20000, Number(r.p) || 0)), year: clip(r.y, 10), isbn: clip(r.i, 20), key: r.k ? clip(r.k, 120) : "", src: clip(r.s, 20) || "manual" };
}
const findSame = (rb) => state.books.find((b) => (rb.key && b.key === rb.key) || (rb.isbn && b.isbn === rb.isbn) || b.title.toLowerCase() === rb.title.toLowerCase());
function recLink(b, from, note) {
  return `${APP_URL}?odporuc=${b64enc(JSON.stringify({ ...bookPayload(b), f: clip(from, 40), n: clip(note, 300) }))}`;
}
function readRecFromUrl() {
  const u = new URL(location.href), raw = u.searchParams.get("odporuc");
  if (!raw) return;
  try {
    const r = JSON.parse(b64dec(raw));
    if (r && typeof r.t === "string" && r.t.trim()) localStorage.setItem(REC_KEY, JSON.stringify(r));
  } catch (e) { console.warn("Zlý odkaz na odporúčanie", e); }
  u.searchParams.delete("odporuc");
  history.replaceState(null, "", u.pathname + u.search + u.hash);
}
function pendingRec() { try { return JSON.parse(localStorage.getItem(REC_KEY) || "null"); } catch { return null; } }

// pridať odporúčanú knihu na poličku a zapamätať si, kto ju odporučil
function acceptRec(rb, shelf, recBy) {
  const same = findSame(rb);
  if (same) { if (!same.recBy) { same.recBy = recBy; save(); } render(); toast(`„${same.title}“ už máš na poličke ${SHELVES[same.shelf]}.`); return; }
  addBook(rb, shelf);
  const nb = state.books[0];
  if (nb && nb.title === rb.title) { nb.recBy = recBy; save(); render(); }
}

function openRecommend(id) {
  const b = book(id); if (!b) return;
  const d = $("#miniDlg"), s = state.settings;
  const cloud = store === CloudStore;
  const saved = Array.isArray(s.friends) ? s.friends : [];
  const fromDb = accepted().map((f) => ({ email: (f.email || "").toLowerCase(), name: friendName(f) }));
  const friends = [...fromDb, ...saved.filter((x) => !fromDb.some((f) => f.email === x.email))];
  const suggested = b.shelf === "read" && b.review ? b.review.slice(0, 300) : "";
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>Odporučiť knihu</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body" id="recForm">
      <p class="muted" style="margin-bottom:14px">${esc(b.title)}${b.authors.length ? ` · ${esc(b.authors.join(", "))}` : ""}</p>
      ${cloud ? `
        ${friends.length ? `<fieldset class="friends"><legend>Komu?</legend><div class="row">${friends.map((f, i) => `<button type="button" class="chip-btn" data-friend="${i}" aria-pressed="false">${esc(f.name || f.email)}</button>`).join("")}</div></fieldset>` : ""}
        <label${friends.length ? ' style="margin-top:10px"' : ""}>${friends.length ? "alebo iný e-mail" : "E-mail"}<input id="recTo" type="email" autocomplete="off" placeholder="ten, ktorým sa prihlasuje do Mojej poličky"></label>
        <label style="margin-top:12px" id="recToNameL" hidden>Ako sa volá? <span class="muted" style="font-weight:400">(nabudúce tu bude na výber)</span><input id="recToName" maxlength="40"></label>` : ""}
      <label style="margin-top:12px">Tvoje meno<input id="recFrom" value="${esc(s.name)}" autocomplete="given-name" required maxlength="40" placeholder="Aby bolo jasné, od koho to je"></label>
      <label style="margin-top:12px">Prečo práve táto kniha? <span class="muted" style="font-weight:400">(nepovinné)</span><textarea id="recNote" maxlength="300" placeholder="Toto si musíš prečítať! Nedá sa od nej odtrhnúť…">${esc(suggested)}</textarea></label>
      <p class="hint" id="recMsg" role="alert"></p>
      ${cloud ? `<button class="btn" style="width:100%;margin-top:12px" id="recSend">Poslať priamo v appke</button>
        <button type="button" class="btn quiet small" style="margin-top:8px" id="recLinkBtn">Ešte nemá účet? Poslať odkazom</button>
        <p class="hint">Kniha sa ukáže na úvode appky hneď po prihlásení.</p>`
      : `<button class="btn" style="width:100%;margin-top:12px" id="recLinkBtn" type="button">${navigator.share ? "Poslať odkaz" : "Kopírovať odkaz"}</button>
        <p class="hint">Po otvorení odkazu sa ukáže kniha aj tvoje slová a jedným ťuknutím sa dá pridať na poličku Chcem si prečítať.</p>`}
      <div id="recOut" hidden style="margin-top:12px"><label>Odkaz na poslanie<input id="recUrl" readonly></label></div>
    </form>`;
  const msg = $("#recMsg", d), to = $("#recTo", d), toNameL = $("#recToNameL", d);
  let picked = null;
  const fields = () => {
    const from = $("#recFrom", d).value.trim(), note = $("#recNote", d).value.trim();
    if (from && !s.name) { s.name = from; save(); }
    return { from, note };
  };
  $$("[data-friend]", d).forEach((x) => (x.onclick = () => {
    const f = friends[+x.dataset.friend];
    picked = picked === f ? null : f;
    $$("[data-friend]", d).forEach((y) => y.setAttribute("aria-pressed", String(picked && y === x)));
    if (picked) { to.value = ""; toNameL.hidden = true; }
  }));
  if (to) to.oninput = () => {
    if (to.value) { picked = null; $$("[data-friend]", d).forEach((y) => y.setAttribute("aria-pressed", "false")); }
    toNameL.hidden = !isEmail(to.value.trim()) || friends.some((f) => f.email === to.value.trim().toLowerCase());
  };
  $("#recLinkBtn", d).onclick = async () => {
    const { from, note } = fields();
    if (!from) { msg.textContent = "Napíš svoje meno, aby bolo jasné, od koho to je."; $("#recFrom", d).focus(); return; }
    const url = recLink(b, from, note);
    const text = `${from} ti odporúča knihu „${b.title}“${b.authors.length ? ` (${b.authors.join(", ")})` : ""}. 📚${note ? `\n„${note}“` : ""}\nPridaj si ju v appke Moja polička:`;
    if (navigator.share) {
      try { await navigator.share({ title: `Prečítaj si „${b.title}“`, text, url }); d.close(); toast("Odporúčanie odoslané."); return; }
      catch (err) { if (err && err.name === "AbortError") return; }
    }
    $("#recOut", d).hidden = false;
    const inp = $("#recUrl", d); inp.value = url; inp.select();
    try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Odkaz skopírovaný. Vlož ho do správy."); }
    catch { toast("Skopíruj odkaz z políčka a pošli ho v správe."); }
  };
  $("#recForm", d).onsubmit = async (e) => {
    e.preventDefault();
    if (!cloud) return $("#recLinkBtn", d).click();
    const { from, note } = fields();
    const email = picked ? picked.email : to.value.trim().toLowerCase();
    if (!email) { msg.textContent = "Vyber niekoho z priateľov alebo napíš e-mail."; to.focus(); return; }
    if (!isEmail(email)) { msg.textContent = "Toto nevyzerá ako e-mail."; to.focus(); return; }
    const btn = $("#recSend", d); btn.disabled = true; msg.textContent = "Posielam…";
    try {
      const { data, error } = await sb.rpc("send_recommendation", { to_email: email, from_name: from, book: bookPayload(b), note });
      if (error) throw error;
      if (data === "ok") {
        if (!friends.some((f) => f.email === email)) { s.friends = [...saved, { email, name: ($("#recToName", d).value || "").trim() }]; save(); }
        const name = picked ? picked.name : ($("#recToName", d).value || "").trim();
        d.close(); toast(`Odporúčanie poslané${name ? ` (${name})` : ""}.`); return;
      }
      msg.textContent = data === "no_account" ? "S týmto e-mailom ešte nikto nemá v Mojej poličke účet. Pošli radšej odkaz (tlačidlo nižšie)."
        : data === "self" ? "To je tvoj vlastný e-mail 🙂 Napíš iný." : data === "too_many" ? "Na dnes je odporúčaní dosť. Skús zajtra." : "Nepodarilo sa poslať. Skús to znova.";
    } catch (err) {
      console.error(err);
      msg.textContent = isMuted(err) ? MUTED_MSG : /function|schema|does not exist|404/i.test(String(err.message || err.code || "")) ? "Posielanie v appke teraz nefunguje. Zatiaľ pošli odkaz." : "Nepodarilo sa spojiť so serverom. Skontroluj internet.";
    }
    btn.disabled = false;
  };
  d.showModal();
  (cloud && !friends.length ? to : s.name ? $("#recNote", d) : $("#recFrom", d)).focus();
}

// schránka: odporúčania, ktoré mi poslali kamarátky v appke
let inbox = [];
async function loadInbox(announce) {
  if (store !== CloudStore || !user) return;
  try {
    const { data, error } = await sb.from("recommendations").select("id, from_user, from_name, book, note, created_at").eq("to_user", user.id).eq("status", "new").order("created_at", { ascending: false }).limit(30);
    if (error) throw error;
    const before = inbox.map((r) => r.id).join();
    inbox = data || [];
    if (inbox.map((r) => r.id).join() !== before) {
      if (route() === "domov" && state.settings.onboarded) renderHome();
      if (announce && inbox.length) toast(inbox.length === 1 ? `${inbox[0].from_name || "Niekto z priateľov"} ti odporúča knihu.` : `Máš ${inbox.length} nové odporúčania kníh.`);
    }
  } catch (e) { console.warn("Odporúčania sa nenačítali", e); }
}
addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  loadInbox(true); loadFriends(true); loadCredits(); loadNotes(true);
  if (safetyOn) loadSafety();
  if (typeof loadChats === "function" && chatState !== "off") { loadChats(!chatWith); if (chatWith) refreshChat(); }
});
function inboxHTML() {
  if (!inbox.length) return "";
  return `<section class="section" aria-labelledby="h-inbox">
    <div class="section-head"><h2 id="h-inbox">Odporúčania pre teba</h2></div>
    <div class="inbox">${inbox.map((r) => { const rb = normBook(r.book); return `<article class="card inbox-item">
      ${coverHTML(rb)}
      <div>
        <p class="muted" style="margin:0 0 4px;font-size:14px"><b>${esc(r.from_name || "Niekto z priateľov")}</b> ti odporúča</p>
        <h3>${esc(rb.title)}</h3>
        <div class="author">${esc(rb.authors.join(", ") || "Neznámy autor")}</div>
        ${r.note ? `<blockquote class="rec-note">„${esc(r.note)}“</blockquote>` : ""}
        <div class="row" style="margin-top:12px"><button class="btn small" data-inbox-add="${r.id}">Chcem si prečítať</button><button class="btn quiet small" data-inbox-no="${r.id}">Nie, ďakujem</button>${safetyOn ? `<button class="btn quiet small" data-report="rec:${r.id}">Nahlásiť</button>` : ""}</div>
      </div></article>`; }).join("")}</div></section>`;
}
async function answerInbox(id, add) {
  const r = inbox.find((x) => String(x.id) === String(id)); if (!r) return;
  inbox = inbox.filter((x) => x !== r);
  if (add) acceptRec(normBook(r.book), "want", { from: clip(r.from_name, 40), note: clip(r.note, 300), at: Date.now() });
  else { renderHome(); toast("Odporúčanie skryté."); }
  try { const { error } = await sb.from("recommendations").update({ status: add ? "added" : "dismissed" }).eq("id", r.id); if (error) throw error; }
  catch (e) { console.error(e); }
}

// odporúčanie, ktoré prišlo odkazom
function showIncomingRec() {
  const r = pendingRec(); if (!r) return;
  const d = $("#miniDlg"); if (d.open || $("dialog[open]")) return;
  localStorage.removeItem(REC_KEY);
  const rb = normBook(r);
  const from = clip(r.f, 40), note = clip(r.n, 300);
  const exists = findSame(rb);
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>${from ? `${esc(from)} ti odporúča knihu` : "Odporúčanie knihy"}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body">
      <div class="rec-in">${coverHTML(rb, "sm")}<div><h3>${esc(rb.title)}</h3><div class="muted">${esc(rb.authors.join(", ") || "Neznámy autor")}</div>${rb.pages ? `<span class="chip" style="margin-top:8px">${nStran(rb.pages)}</span>` : ""}</div></div>
      ${note ? `<blockquote class="rec-note">„${esc(note)}“${from ? `<cite>— ${esc(from)}</cite>` : ""}</blockquote>` : ""}
      ${exists ? `<p class="hint">Túto knihu už máš na poličke ${esc(SHELVES[exists.shelf])}.</p><button class="btn" style="width:100%;margin-top:14px" id="recOpen">Otvoriť knihu</button>`
        : `<div class="row" style="margin-top:16px"><button class="btn" id="recWant">Chcem si ju prečítať</button><button class="btn ghost" id="recRead">Začnem čítať hneď</button></div>`}
      <button class="btn quiet small" style="margin-top:10px" id="recLater">Teraz nie</button>
    </div>`;
  const recBy = { from, note, at: Date.now() };
  if (exists) $("#recOpen", d).onclick = () => { if (!exists.recBy) { exists.recBy = recBy; save(); } d.close(); openBook(exists.id); };
  else { $("#recWant", d).onclick = () => { d.close(); acceptRec(rb, "want", recBy); }; $("#recRead", d).onclick = () => { d.close(); acceptRec(rb, "reading", recBy); }; }
  $("#recLater", d).onclick = () => d.close();
  d.showModal();
}

/* ---------- priateľky: žiadosť podľa e-mailu, prijatie, čo čítajú ---------- */
let friendsList = [];           // z my_friends(): { id, friend, name, email, status, incoming }
let friendsState = "off";       // off | loading | ready | missing (chýba priatelia.sql) | error
const friendBooks = {};         // friend uuid -> { books } alebo { error }
const friendName = (f) => f.name || (f.email || "").split("@")[0] || "Bez mena";
const accepted = () => friendsList.filter((f) => f.status === "accepted");
const incomingReq = () => friendsList.filter((f) => f.status === "pending" && f.incoming);
const sqlMissing = (err) => /function|schema|does not exist|404|PGRST202/i.test(String((err && (err.message || err.code)) || ""));

async function syncProfile() {
  if (store !== CloudStore || !user || friendsState === "missing") return;
  try {
    const { error } = await sb.from("profiles").upsert({ user_id: user.id, name: clip(state.settings.name, 40), share: state.settings.shareFriends !== false, updated_at: new Date().toISOString() });
    if (error) throw error;
  } catch (e) { console.warn("Profil sa neuložil", e); }
}
async function loadFriends(announce) {
  if (store !== CloudStore || !user) return;
  if (friendsState === "off") friendsState = "loading";
  try {
    const { data, error } = await sb.rpc("my_friends");
    if (error) throw error;
    const before = JSON.stringify(friendsList.map((f) => [f.id, f.status]));
    const knownIn = new Set(incomingReq().map((f) => f.id));
    friendsList = data || [];
    const changed = friendsState !== "ready" || JSON.stringify(friendsList.map((f) => [f.id, f.status])) !== before;
    friendsState = "ready";
    const fresh = incomingReq().filter((f) => !knownIn.has(f.id));
    if (announce && fresh.length) toast(fresh.length === 1 ? `${friendName(fresh[0])} si ťa chce pridať do priateľov.` : `Máš ${fresh.length} nové žiadosti o priateľstvo.`);
    const incChanged = [...knownIn].join() !== incomingReq().map((f) => f.id).join();
    if (changed) { updateFriendsBadge(); const r = route(); if (state.settings.onboarded && (r === "priatelia" || r === "navsteva" || (r === "domov" && incChanged))) render(); }
  } catch (e) {
    friendsState = sqlMissing(e) ? "missing" : "error";
    console.warn("Priateľky sa nenačítali", e);
    if (route() === "priatelia" || route() === "navsteva") render();
  }
}
function updateFriendsBadge() {
  const r = incomingReq().length, m = typeof unreadTotal === "function" ? unreadTotal() : 0, n = r + m;
  const a = $('.tabs a[data-route="priatelia"]'); if (!a) return;
  let bd = a.querySelector(".tab-badge");
  if (!n) { if (bd) bd.remove(); a.removeAttribute("aria-description"); return; }
  if (!bd) { bd = document.createElement("i"); bd.className = "tab-badge"; bd.setAttribute("aria-hidden", "true"); a.appendChild(bd); }
  bd.textContent = n > 99 ? "99+" : n;
  a.setAttribute("aria-description", [r ? `${r} ${plural(r, "nová žiadosť", "nové žiadosti", "nových žiadostí")}` : "", m ? `${m} ${plural(m, "neprečítaná správa", "neprečítané správy", "neprečítaných správ")}` : ""].filter(Boolean).join(", "));
}

function requestsHTML() {
  const inc = incomingReq(); if (!inc.length) return "";
  return `<section class="section" aria-labelledby="h-freq">
    <div class="section-head"><h2 id="h-freq">Žiadosti o priateľstvo</h2></div>
    <div class="friends-grid">${inc.map((f) => `<article class="card friend-req">
      <span class="avatar" style="--h:${hueOf(f.email || f.name)}" aria-hidden="true">${esc(friendName(f).slice(0, 1).toUpperCase())}</span>
      <div><h3>${esc(friendName(f))}</h3><p class="muted">${esc(f.email)} si ťa chce pridať do priateľov.</p>
      <div class="row"><button class="btn small" data-freq-yes="${f.id}">Prijať</button><button class="btn quiet small" data-freq-no="${f.id}">Odmietnuť</button></div></div>
    </article>`).join("")}</div></section>`;
}
async function answerFriend(id, yes) {
  const f = friendsList.find((x) => String(x.id) === String(id)); if (!f) return;
  try {
    const { data, error } = await sb.rpc("answer_friend_request", { request_id: f.id, accept: yes });
    if (error) throw error;
    if (yes) { f.status = "accepted"; f.incoming = true; toast(`Ty a ${friendName(f)} ste teraz priatelia.`); }
    else { friendsList = friendsList.filter((x) => x !== f); toast("Žiadosť odmietnutá."); }
    if (data !== "ok") loadFriends();
  } catch (e) { console.error(e); toast("Nepodarilo sa spojiť so serverom. Skús znova."); }
  updateFriendsBadge(); render();
}

async function getFriendBooks(f, force) {
  if (!force && friendBooks[f.friend]) return friendBooks[f.friend];
  try {
    const { data, error } = await sb.rpc("friend_books", { friend: f.friend });
    if (error) throw error;
    const books = Array.isArray(data && data.books) ? data.books.map(friendBook) : null;
    friendBooks[f.friend] = books ? { books } : { error: (data && data.error) || "error" };
  } catch (e) { console.warn(e); return { error: "network" }; }
  return friendBooks[f.friend];
}
// knihy priateľky beriem ako cudzie dáta: orežem a skontrolujem
function friendBook(r) {
  r = r || {};
  const cover = typeof r.cover === "string" && (/^https:\/\//.test(r.cover) || /^data:image\/(jpeg|png|webp);base64,/.test(r.cover)) ? r.cover : "";
  return { title: clip(r.title, 200) || "Bez názvu", authors: Array.isArray(r.authors) ? r.authors.filter((x) => typeof x === "string").map((x) => clip(x, 80)) : [], cover,
    pages: Math.max(0, Math.min(20000, Number(r.pages) || 0)), currentPage: Math.max(0, Math.min(20000, Number(r.currentPage) || 0)), rating: Math.max(0, Math.min(5, Math.round(Number(r.rating) || 0))),
    shelf: r.shelf === "read" ? "read" : "reading", startDate: /^\d{4}-\d\d-\d\d$/.test(r.startDate) ? r.startDate : "", endDate: /^\d{4}-\d\d-\d\d$/.test(r.endDate) ? r.endDate : "" };
}
const nowReadingLine = (fb) => {
  if (!fb) return `<span class="muted">Načítavam…</span>`;
  if (fb.error === "private") return `<span class="muted">Svoje knihy nezdieľa.</span>`;
  if (fb.error) return "";
  const r = fb.books.filter((b) => b.shelf === "reading");
  return r.length ? `Číta: <b>${esc(r[0].title)}</b>${r[0].pages ? ` · ${pct(r[0])} %` : ""}${r.length > 1 ? ` a ešte ${r.length - 1}` : ""}` : `<span class="muted">Práve nič nečíta.</span>`;
};

const byLastChat = (a, b) => ((chats[b.friend] && chats[b.friend].last_at) || "").localeCompare((chats[a.friend] && chats[a.friend].last_at) || "");
function renderFriends() {
  const s = state.settings;
  const main = $("#main");
  if (store !== CloudStore) {
    main.innerHTML = `<section class="section"><h1>Priatelia</h1><div class="empty"><h3>Priatelia fungujú po prihlásení</h3><p>S účtom si pridáš priateľov podľa e-mailu a uvidíte navzájom, čo čítate.</p></div></section>`;
    return;
  }
  const acc = accepted(), sent = friendsList.filter((f) => f.status === "pending" && !f.incoming);
  main.innerHTML = `
  <section class="section friends-page" aria-labelledby="h-friends">
    <div class="section-head"><h1 id="h-friends">Priatelia</h1></div>
    ${friendsState === "missing" ? `<div class="card block"><h3>Priatelia teraz nefungujú</h3><p>Skús to neskôr. Tvoje knihy sú v poriadku.</p></div>` : `
    <form class="card add-friend" id="friendForm">
      <h2>Pridať do priateľov</h2>
      <p class="muted">Napíš e-mail, ktorým sa tvoj priateľ alebo priateľka prihlasuje do Mojej poličky. Po prijatí žiadosti uvidíte navzájom, čo čítate.</p>
      <div class="search-row"><label for="friendEmail" class="sr">E-mail</label><input id="friendEmail" type="email" autocomplete="off" inputmode="email" placeholder="meno@gmail.com" required><button class="btn" id="friendSend">Poslať žiadosť</button></div>
      <p class="hint" id="friendMsg" role="status"></p>
      ${s.name ? "" : `<label style="margin-top:6px">Ako ťa majú vidieť priatelia?<input id="friendMyName" maxlength="40" autocomplete="given-name" placeholder="Tvoje meno (inak uvidia tvoj e-mail)"></label>`}
    </form>`}
    ${friendsState === "error" ? `<p class="hint">Priateľov sa nepodarilo načítať. Skontroluj internet.</p>` : ""}
  </section>
  ${requestsHTML()}
  ${friendsState === "ready" || friendsState === "loading" ? `
  <section class="section" aria-labelledby="h-flist">
    <div class="section-head"><h2 id="h-flist">Moji priatelia${acc.length ? ` (${acc.length})` : ""}</h2></div>
    ${chatState === "missing" && acc.length ? `<div class="card block chat-off"><h3>Chat teraz nefunguje</h3><p>Skús to neskôr.</p></div>` : ""}
    ${friendsState === "loading" ? `<p class="loading">Načítavam…</p>` : acc.length ? `<div class="friends-grid">${acc.sort(byLastChat).map((f) => `<article class="card friend-card">
      <span class="avatar" style="--h:${hueOf(f.email || f.name)}" aria-hidden="true">${esc(friendName(f).slice(0, 1).toUpperCase())}</span>
      <div class="fbody"><h3 class="fname">${esc(friendName(f))}</h3><span class="fnow" data-fnow="${f.friend}">${nowReadingLine(friendBooks[f.friend])}</span>
        ${chatState === "missing" ? "" : lastMsgLine(f)}
        <div class="row factions"><a class="btn small" href="${visitHash(f)}">Navštíviť</a>${chatState === "missing" ? "" : chatBtnHTML(f)}<button class="btn quiet small" data-friend-open="${f.id}">Knihy</button></div></div>
    </article>`).join("")}</div>` : `<div class="empty"><h3>Zatiaľ tu nikto nie je</h3><p>Pridaj si niekoho podľa e-mailu.</p></div>`}
  </section>
  ${sent.length ? `<section class="section" aria-labelledby="h-fsent"><div class="section-head"><h2 id="h-fsent">Čaká na prijatie</h2></div>
    <ul class="sent-list">${sent.map((f) => `<li class="card"><span>${esc(f.name || f.email)}${f.name ? ` <span class="muted">· ${esc(f.email)}</span>` : ""}</span><button class="btn quiet small" data-friend-cancel="${f.id}">Zrušiť žiadosť</button></li>`).join("")}</ul></section>` : ""}
  <section class="section"><div class="card">
    ${safetyListHTML()}<label class="switch"><span>Priatelia vidia, čo čítam<br><small class="muted" style="font-weight:400">Rozčítané a prečítané knihy s hodnotením a na návšteve aj tvoje skrinky, dekorácie a tému. Poznámky, citáty a polička Chcem si prečítať ostávajú súkromné.</small></span><input type="checkbox" id="shareSw" ${s.shareFriends !== false ? "checked" : ""}></label>
  </div></section>` : ""}`;

  const form = $("#friendForm");
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const msg = $("#friendMsg"), inp = $("#friendEmail"), btn = $("#friendSend");
    const email = inp.value.trim().toLowerCase();
    if (!isEmail(email)) { msg.textContent = "Toto nevyzerá ako e-mail."; inp.focus(); return; }
    const nm = $("#friendMyName"); if (nm && nm.value.trim()) { s.name = nm.value.trim(); save(); syncProfile(); }
    btn.disabled = true; msg.textContent = "Hľadám…";
    try {
      const { data, error } = await sb.rpc("send_friend_request", { to_email: email });
      if (error) throw error;
      const texts = {
        ok: "Žiadosť poslaná. Po prijatí sa ukáže medzi tvojimi priateľmi.",
        accepted: "Žiadosť už čakala aj na teba, takže ste rovno priatelia!",
        no_account: "S týmto e-mailom ešte nikto nemá v Mojej poličke účet. Pošli odkaz na appku a po registrácii skús žiadosť znova.",
        self: "To je tvoj vlastný e-mail 🙂 Napíš iný.", already_friends: "Už ste priatelia.", already_sent: "Žiadosť už je poslaná, čaká na prijatie.",
        too_many: "Na dnes je žiadostí dosť. Skús zajtra.",
      };
      msg.textContent = texts[data] || "Nepodarilo sa poslať. Skús to znova.";
      if (data === "ok" || data === "accepted") { inp.value = ""; await loadFriends(); $("#friendMsg").textContent = texts[data]; }
    } catch (err) {
      console.error(err);
      msg.textContent = isMuted(err) ? MUTED_MSG : sqlMissing(err) ? "Priatelia teraz nefungujú. Skús to neskôr." : "Nepodarilo sa spojiť so serverom. Skontroluj internet.";
    }
    const b2 = $("#friendSend"); if (b2) b2.disabled = false;
  };
  const sw = $("#shareSw"); if (sw) sw.onchange = () => { s.shareFriends = sw.checked; save(); syncProfile(); toast(sw.checked ? "Priatelia uvidia, čo čítaš." : "Tvoje knihy sú teraz pred priateľmi skryté."); };
  if (friendsState === "off") loadFriends();
  if (chatState === "off" || chatState === "error") loadChats();
  // načítať, čo práve čítajú
  acc.forEach(async (f) => {
    if (friendBooks[f.friend]) return;
    const fb = await getFriendBooks(f);
    const el = $(`[data-fnow="${f.friend}"]`); if (el) el.innerHTML = nowReadingLine(fb);
  });
}

async function cancelFriend(id) {
  const f = friendsList.find((x) => String(x.id) === String(id)); if (!f) return;
  try {
    const { error } = await sb.rpc("remove_friend", { request_id: f.id });
    if (error) throw error;
    friendsList = friendsList.filter((x) => x !== f); delete friendBooks[f.friend]; delete chats[f.friend];
    if (chatWith === f.friend && $("#chatDlg").open) $("#chatDlg").close();
    toast(f.status === "accepted" ? `${friendName(f)} už nie je medzi tvojimi priateľmi.` : "Žiadosť zrušená.");
  } catch (e) { console.error(e); toast("Nepodarilo sa spojiť so serverom. Skús znova."); }
  updateFriendsBadge(); render();
}

async function openFriend(id) {
  const f = friendsList.find((x) => String(x.id) === String(id)); if (!f) return;
  const d = $("#bookDlg");
  const head = `<form method="dialog" class="sheet-head"><h2 id="friendTitle">${esc(friendName(f))}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>`;
  d.setAttribute("aria-labelledby", "friendTitle");
  d.innerHTML = `${head}<div class="sheet-body"><p class="loading">Načítavam knihy…</p></div>`;
  if (!d.open) d.showModal();
  const fb = await getFriendBooks(f, true);
  if (!d.open) return;
  let body;
  if (fb.error) {
    body = `<div class="empty"><h3>${fb.error === "private" ? "Svoje knihy nezdieľa" : fb.error === "not_friends" ? "Už nie ste priatelia" : "Knihy sa nepodarilo načítať"}</h3><p>${fb.error === "private" ? "Zdieľanie kníh je vypnuté." : fb.error === "network" ? "Skontroluj internet a skús znova." : ""}</p></div>`;
  } else {
    const y = new Date().getFullYear();
    const reading = fb.books.filter((b) => b.shelf === "reading");
    const read = fb.books.filter((b) => b.shelf === "read").sort((a, b) => (b.endDate || "").localeCompare(a.endDate || ""));
    const yr = read.filter((b) => (b.endDate || "").startsWith(String(y)));
    const pages = yr.reduce((s, b) => s + (b.pages || 0), 0);
    const rated = read.filter((b) => b.rating);
    const avg = rated.length ? (rated.reduce((s, b) => s + b.rating, 0) / rated.length).toLocaleString("sk-SK", { maximumFractionDigits: 1 }) : "–";
    const ftile = (b) => `<div class="book-tile static">${coverHTML(b)}<span class="t">${esc(b.title)}</span><span class="a">${esc(b.authors.join(", "))}</span>${b.shelf === "read" ? starsStatic(b.rating) : b.pages ? `<span class="mini-bar" aria-label="${pct(b)} % prečítané"><i style="width:${pct(b)}%"></i></span>` : ""}</div>`;
    body = `
      <div class="stats-mini friend-stats">
        <div class="stat"><b>${yr.length}</b><span>${plural(yr.length, "kniha", "knihy", "kníh")} v roku ${y}</span></div>
        <div class="stat"><b>${pages.toLocaleString("sk-SK")}</b><span>${plural(pages, "strana", "strany", "strán")} v roku ${y}</span></div>
        <div class="stat"><b>${read.length}</b><span>prečítaných spolu</span></div>
        <div class="stat"><b>${avg}</b><span>priemerné hodnotenie</span></div>
      </div>
      <h3 class="block">Práve číta</h3>
      ${reading.length ? `<div class="book-grid">${reading.map(ftile).join("")}</div>` : `<p class="muted">Momentálne nič nečíta.</p>`}
      <h3 class="block">Prečítané</h3>
      ${read.length ? `<div class="book-grid">${read.map(ftile).join("")}</div>` : `<p class="muted">Zatiaľ žiadne prečítané knihy.</p>`}`;
  }
  d.innerHTML = `${head}<div class="sheet-body">${body}
    <div class="block row">${chatState === "missing" ? "" : `<button class="btn small" data-chat="${f.friend}">💬 Napísať správu</button>`}<button class="btn quiet small" id="friendRemove">Odobrať z priateľov</button>${safetyOn ? `<button class="btn quiet small" data-block="${f.friend}">Zablokovať</button>` : ""}</div></div>`;
  const rm = $("#friendRemove", d);
  rm.onclick = () => {
    if (rm.dataset.sure) { d.close(); cancelFriend(f.id); return; }
    rm.dataset.sure = "1"; rm.textContent = `Naozaj odobrať ${friendName(f)}?`; rm.classList.add("danger");
  };
  const el = $(`[data-fnow="${f.friend}"]`); if (el) el.innerHTML = nowReadingLine(fb);
}

/* ---------- návšteva knižnice kamarátky, odkazy a darčeky (navsteva.sql) ---------- */
let visit = null;               // { id, lib, error, genre } – knižnica, v ktorej som práve na návšteve
let notes = [];                 // odkazy a darčeky v mojej knižnici
let notesState = "off";         // off | ready | missing (chýba navsteva.sql) | error
const NOTE_MAX = 300;
const visitHash = (f) => `#navsteva/${f.friend}`;
const HEX = /^#[0-9a-f]{6}$/i;

// cudzie dáta: všetko, čo ide do stránky, najprv skontrolujem
function normLibrary(d) {
  const arr = (x) => (Array.isArray(x) ? x : []);
  const wood = (w, def) => (WOODS.some(([k]) => k === w) ? w : def);
  return {
    genre: GENRES[d.genre] ? d.genre : "neutral",
    mainWood: wood(d.mainWood, "auto"),
    cases: arr(d.cases).map((c) => ({ id: clip(c.id, 40), name: clip(c.name, 40) || "Skrinka", wood: wood(c.wood, "dub") })),
    decor: arr(d.decor).filter((x) => DECOR[x.item]).map((x) => ({ item: x.item, zone: clip(x.zone, 50), pos: Number(x.pos) || 0 })),
    books: arr(d.books).map((r, i) => {
      const b = { ...friendBook(r), id: clip(r.id, 40) || "k" + i, zone: clip(r.zone, 50) };
      if (r.spine && HEX.test(r.spine.bg) && HEX.test(r.spine.ink)) b.spine = { bg: r.spine.bg, ink: r.spine.ink };
      const p = r.spinePhoto;
      if (p && typeof p.src === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.src) && Number(p.r) > 0) b.spinePhoto = { src: p.src, r: Number(p.r) };
      return b;
    }),
    mine: arr(d.mine),
  };
}
function leaveVisit() {
  const themed = visit && visit.genre;
  visit = null;
  if (themed) applyTheme();
}
async function loadVisit(v) {
  try {
    const { data, error } = await sb.rpc("friend_library", { friend: v.id });
    if (error) throw error;
    if (!data || data.error) v.error = (data && data.error) || "error";
    else { v.lib = normLibrary(data); v.error = ""; }
  } catch (e) { console.warn("Návšteva", e); v.error = fnMissing(e) ? "missing" : "network"; }
  if (visit !== v) return; // medzitým odišla inam
  if (v.lib) { v.genre = v.lib.genre; applyTheme(); }
  renderVisit();
}
function renderVisit() {
  if (store !== CloudStore) return renderFriends();
  const main = $("#main"), id = location.hash.split("/")[1] || "", f = friendByUid(id);
  const back = `<a class="btn quiet small visit-back" href="#priatelia">← Priatelia</a>`;
  const empty = (h, p) => (main.innerHTML = `${back}<div class="empty"><h1>${h}</h1><p>${p}</p></div>`);
  if (!f) {
    if (visit) leaveVisit();
    if (friendsState === "off") loadFriends();
    if (friendsState === "off" || friendsState === "loading") main.innerHTML = `${back}<p class="loading">Klopem na dvere…</p>`;
    else empty("Sem sa nedá vojsť", friendsState === "error" ? "Priateľov sa nepodarilo načítať. Skontroluj internet." : "Navštíviť môžeš len knižnice svojich priateľov.");
    return;
  }
  if (!visit || visit.id !== id) { if (visit) leaveVisit(); visit = { id, lib: null, error: "", genre: null }; loadVisit(visit); }
  const v = visit, lib = v.lib, name = esc(friendName(f));
  if (!lib) {
    if (!v.error) main.innerHTML = `${back}<p class="loading">Klopem na dvere…</p>`;
    else if (v.error === "missing") empty("Návštevy teraz nefungujú", "Skús to neskôr.");
    else if (v.error === "private") empty("Dvere sú zatvorené", `${name} svoju knižnicu teraz nezdieľa.`);
    else if (v.error === "not_friends") empty("Už nie ste priatelia", "Navštíviť môžeš len knižnice svojich priateľov.");
    else empty("Knižnicu sa nepodarilo otvoriť", "Skontroluj internet a skús to znova.");
    return;
  }
  const zone = (z, empty) => zoneHTML(z, lib.books.filter((b) => b.zone === z), empty, true, lib);
  const count = (z) => lib.books.filter((b) => b.zone === z).length;
  main.innerHTML = `
    ${back}
    <div class="visit-top">
      <span class="avatar" style="--h:${hueOf(f.email || f.name)}" aria-hidden="true">${esc(friendName(f).slice(0, 1).toUpperCase())}</span>
      <div class="visit-who"><p class="muted">Si na návšteve v knižnici</p><h1>${name}</h1><p class="muted">Ťukni na knihu a pozri si ju zblízka.</p></div>
      <div class="row visit-acts"><button type="button" class="btn" data-leave="note">Nechať odkaz</button><button type="button" class="btn ghost" data-leave="gift">Darovať dekoráciu</button></div>
    </div>
    <div class="case visit view-${shelfView}" data-wood="${lib.mainWood}">
      ${["reading", "read"].map((z) => `<section class="case-sec" aria-label="${z === "reading" ? "Číta" : SHELVES[z]}">
        <div class="case-head"><span class="plate">${z === "reading" ? "Číta" : SHELVES[z]}<small>${count(z)}</small></span></div>
        ${zone(z, z === "reading" ? "Práve nič nečíta" : "Zatiaľ tu nič nestojí")}</section>`).join("")}
    </div>
    ${lib.cases.map((c) => `<div class="case visit view-${shelfView}" data-wood="${c.wood}"><section class="case-sec" aria-label="${esc(c.name)}">
        <div class="case-head"><span class="plate">${esc(c.name)}<small>${count("c:" + c.id)}</small></span></div>
        ${zone("c:" + c.id, "Zatiaľ tu nič nestojí")}</section></div>`).join("")}
    ${lib.mine.length ? `<section class="section" aria-labelledby="h-mine"><div class="section-head"><h2 id="h-mine">Tvoje odkazy a darčeky</h2></div>
      <div class="slips">${lib.mine.map((n) => slipHTML(n, "", `<button type="button" class="btn quiet small" data-notedel="${n.id}">Zmazať</button>`)).join("")}</div></section>` : ""}`;
}

// kniha z návštevy zblízka
function openVisitBook(id) {
  const b = visit && visit.lib && visit.lib.books.find((x) => x.id === id); if (!b) return;
  const d = $("#miniDlg"), p = pct(b), have = findSame(b);
  d.innerHTML = `<form method="dialog" class="sheet-head"><h2>${esc(b.title)}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body visit-book">${coverHTML(b)}<div>
      <p>${esc(b.authors.join(", ") || "Neznámy autor")}</p>
      ${b.pages ? `<p class="muted">${nStran(b.pages)}</p>` : ""}
      ${b.shelf === "reading" ? `<p>${b.pages ? `Je na strane ${b.currentPage} z ${b.pages} (${p} %)` : `Je na strane ${b.currentPage}`}</p>${b.pages ? `<div class="bar" aria-hidden="true"><i style="width:${p}%"></i></div>` : ""}`
        : `${b.rating ? `<p class="visit-rate">${starsStatic(b.rating)}<br>${RATING_WORDS[b.rating]}</p>` : `<p class="muted">Zatiaľ bez hodnotenia.</p>`}${b.endDate ? `<p class="muted">Dočítaná ${fmtD(b.endDate)}</p>` : ""}`}
    </div>
    ${have ? `<p class="hint visit-want">Túto knihu už máš na poličke ${SHELVES[have.shelf]}.</p>` : `<button type="button" class="btn visit-want" id="visitWant">Chcem si prečítať</button>`}</div>`;
  // do mojej knižnice ide len kniha samotná, nie pokrok ani hodnotenie priateľa
  const want = $("#visitWant", d);
  if (want) want.onclick = () => { d.close(); addBook({ title: b.title, authors: b.authors, cover: b.cover, pages: b.pages }, "want"); };
  d.showModal();
}

/* nechať odkaz alebo darček */
function openLeave(gift) {
  const v = visit, f = v && friendByUid(v.id); if (!f || !v.lib) return;
  const d = $("#bookDlg"), on = creditsOn(), bal = on ? credits.balance : 0;
  const items = !gift ? [] : Object.keys(DECOR).filter((id) => !on || !credits.shop || credits.shop.some((s) => s.id === id)).sort((a, b) => shopPrice(a) - shopPrice(b));
  const has = new Set(v.lib.decor.map((x) => x.item));
  d.setAttribute("aria-labelledby", "leaveTitle");
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2 id="leaveTitle">${gift ? "Darovať dekoráciu" : "Nechať odkaz"}</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body" id="leaveForm">
      ${gift ? `<p class="muted">${esc(friendName(f))} dostane dekoráciu do svojej knižnice a postaví si ju, kam chce. Zaplatíš ju svojimi kreditmi.</p>
      ${on ? `<div class="shop-bal"><span class="coin big" aria-hidden="true"></span><div><b>${nKreditov(bal)}</b><small>najlacnejší darček stojí ${shopPrice(items[0])}</small></div></div>` : creditsNote() || `<p class="hint">Kredity sa ešte načítavajú. Skús to o chvíľu.</p>`}
      <fieldset class="gifts"><legend class="sr">Vyber darček</legend>${items.map((id) => {
        const pr = shopPrice(id), lack = pr - bal;
        return `<label class="gift${!on || lack > 0 ? " off" : ""}"><input type="radio" name="gift" value="${id}" ${!on || lack > 0 ? "disabled" : ""}>
          <span class="gift-img"><img src="${decorImg(id)}" alt="" loading="lazy"></span><b>${esc(DECOR[id].n)}</b>
          <small><span class="coin" aria-hidden="true"></span> ${pr.toLocaleString("sk-SK")}${on && lack > 0 ? ` · chýba ${lack.toLocaleString("sk-SK")}` : has.has(id) ? " · už má" : ""}</small></label>`;
      }).join("")}</fieldset>` : ""}
      <label>${gift ? "Pár slov k darčeku (nepovinné)" : "Tvoj odkaz"}<textarea id="leaveText" rows="3" maxlength="${NOTE_MAX}" ${gift ? "" : "required"} placeholder="${gift ? "Nech ti svieti pri čítaní…" : "Krásna polička! Tú tretiu si musím požičať."}"></textarea></label>
      <p class="hint">Uvidí to len ${esc(friendName(f))}.</p>
      <p class="hint warn" id="leaveMsg" role="alert"></p>
      <button class="btn" id="leaveSend" style="width:100%" ${gift ? "disabled" : ""}>${gift ? "Najprv vyber darček" : "Nechať odkaz"}</button>
    </form>`;
  const btn = $("#leaveSend", d), msg = $("#leaveMsg", d);
  const picked = () => (($("input[name=gift]:checked", d) || {}).value || null);
  let sure = false;
  const label = () => { sure = false; const g = picked(); btn.disabled = gift && !g; btn.textContent = !gift ? "Nechať odkaz" : g ? `Darovať za ${nKreditov(shopPrice(g))}` : "Najprv vyber darček"; };
  $$("input[name=gift]", d).forEach((r) => (r.onchange = label));
  $("#leaveForm", d).onsubmit = async (e) => {
    e.preventDefault();
    const item = picked(), text = $("#leaveText", d).value.trim();
    if (gift ? !item : !text) return;
    // darček sa nedá vziať späť, preto druhé ťuknutie
    if (gift && !sure) { sure = true; btn.textContent = `Naozaj darovať za ${nKreditov(shopPrice(item))}?`; return; }
    btn.disabled = true; msg.textContent = "";
    try {
      const { data, error } = await sb.rpc("leave_note", { friend: v.id, msg: text, gift: item });
      if (error) throw error;
      if (data.error) {
        msg.textContent = { too_many: "Na dnes je odkazov dosť. Skús to zajtra.", too_many_gifts: "Dnes už odišli 3 darčeky. Ďalší môžeš darovať zajtra.", not_enough: "Na tento darček nemáš dosť kreditov.",
          not_friends: "Už nie ste priatelia.", private: "Knižnica je medzitým zatvorená." }[data.error] || "Nepodarilo sa. Skús to znova.";
        if (data.error === "not_enough") applyCredits({ balance: data.balance });
        label(); return;
      }
      if (data.credits) { applyCredits(data.credits); coinPop(-shopPrice(item)); }
      v.lib.mine.unshift(data.note);
      d.close();
      if (visit === v) renderVisit();
      toast(gift ? `${DECOR[item].n}: darček už čaká v knižnici.` : "Odkaz je v knižnici.");
    } catch (err) { console.error(err); label(); msg.textContent = isMuted(err) ? MUTED_MSG : "Nepodarilo sa spojiť so serverom. Skontroluj internet a skús to znova."; }
  };
  d.showModal();
  if (!gift) $("#leaveText", d).focus();
}

/* lístok s odkazom (u mňa aj na návšteve) */
function slipHTML(n, from, buttons) {
  const it = DECOR[n.item], when = new Date(n.created_at);
  return `<article class="slip${it ? " has-gift" : ""}">
    ${it ? `<img src="${decorImg(n.item)}" alt="">` : ""}
    <div>${it ? `<h3>${from ? "Darček: " : ""}${esc(it.n)}</h3>` : ""}${n.body ? `<p class="slip-body">${esc(n.body)}</p>` : ""}
    <p class="slip-from">${from ? `${esc(from)} · ` : ""}${isNaN(when) ? "" : when.toLocaleDateString("sk-SK", { day: "numeric", month: "long" })}</p>
    <div class="row">${buttons}</div></div></article>`;
}
const noteById = (id) => notes.find((n) => String(n.id) === String(id));
const giftDecor = (n) => (n.inventory_id ? decorById(n.inventory_id) : null);
function noteButtons(n, home) {
  const x = giftDecor(n);
  return `${x && !x.zone ? `<button type="button" class="btn small" data-noteplace="${n.id}">Postaviť do knižnice</button>` : ""}
    ${chatState !== "missing" && (friendsState !== "ready" || friendByUid(n.author)) ? `<button type="button" class="btn ghost small" data-chat="${n.author}">Odpísať</button>` : ""}
    <button type="button" class="btn quiet small" ${home ? `data-noteseen="${n.id}">Odložiť` : `data-notedel="${n.id}">Zmazať`}</button>
    ${safetyOn && n.body ? `<button type="button" class="btn quiet small" data-report="note:${n.id}">Nahlásiť</button>` : ""}`;
}
function notesHTML(home) {
  const list = home ? notes.filter((n) => !n.seen) : notes;
  if (!list.length) return "";
  return `<section class="section" aria-labelledby="h-notes"><div class="section-head"><h2 id="h-notes">${home ? "Máš odkaz od návštevy" : "Odkazy od návštev"}</h2></div>
    <div class="slips">${list.map((n) => slipHTML(n, n.author_name || "Bez mena", noteButtons(n, home))).join("")}</div></section>`;
}
// prekreslí domov alebo knižnicu, ale nie pod rukami (písanie do hľadania, ťahanie knihy)
function refreshNotes() {
  if (!state.settings.onboarded || !["domov", "kniznica"].includes(route())) return;
  if (document.querySelector("#main input:focus") || document.body.classList.contains("dragging")) return;
  render();
}
async function loadNotes(announce) {
  if (store !== CloudStore || !user || notesState === "missing") return;
  try {
    const { data, error } = await sb.rpc("my_library_notes");
    if (error) throw error;
    const known = new Set(notes.map((n) => n.id)), before = JSON.stringify(notes);
    notes = data || []; notesState = "ready";
    const fresh = notes.filter((n) => !n.seen && !known.has(n.id));
    // darček pribudol v databáze až teraz: doplniť ho do skladu
    if (fresh.some((n) => n.inventory_id && !giftDecor(n))) await loadCredits();
    if (JSON.stringify(notes) !== before) refreshNotes();
    if (announce && fresh.length) toast(fresh.length === 1 ? `V knižnici máš nový ${fresh[0].item ? "darček" : "odkaz"}${fresh[0].author_name ? ` (${fresh[0].author_name})` : ""}.` : "V knižnici máš nové odkazy od návštev.", route() === "domov" ? null : { label: "Pozrieť", fn: () => { location.hash = "#domov"; } });
  } catch (e) { notesState = fnMissing(e) ? "missing" : "error"; if (notesState === "error") console.warn("Odkazy sa nenačítali", e); }
}
async function seenNote(id) {
  const n = noteById(id); if (!n || n.seen) return;
  n.seen = true;
  try { const { error } = await sb.rpc("mark_note_seen", { note_id: n.id }); if (error) throw error; } catch (e) { console.warn(e); }
}
function placeGift(id) {
  const n = noteById(id), x = n && giftDecor(n); if (!x) return;
  x.zone = freeZone(x.item); x.pos = 1e9; save();
  seenNote(id); render();
  toast(x.zone ? `${DECOR[x.item].n} stojí v knižnici na polici ${zoneName(x.zone)}.` : `${DECOR[x.item].n} čaká v sklade, na každej polici už niečo visí.`, route() === "kniznica" ? null : { label: "Ukázať", fn: () => { libShelf = "all"; libFilter = ""; location.hash = "#kniznica"; } });
}
async function deleteNote(id, btn) {
  if (!btn.dataset.sure) { btn.dataset.sure = "1"; btn.textContent = "Naozaj zmazať?"; return; }
  btn.disabled = true;
  try {
    const { error } = await sb.rpc("delete_library_note", { note_id: +id });
    if (error) throw error;
    const same = (n) => String(n.id) !== String(id);
    if (route() === "navsteva" && visit && visit.lib) visit.lib.mine = visit.lib.mine.filter(same); else notes = notes.filter(same);
    render(); toast("Odkaz je zmazaný.");
  } catch (e) { console.error(e); btn.disabled = false; toast("Nepodarilo sa spojiť so serverom. Skús znova."); }
}

/* ---------- chat s priateľkami (Supabase Realtime) ---------- */
let chatState = "off";          // off | ready | missing (chýba chat.sql) | error
let chats = {};                 // friend uuid -> { last_body, last_at, last_mine, unread }
const chatMsgs = {};            // friend uuid -> { list: [...], more: bool }
let chatWith = null;            // uuid priateľky, s ktorou je otvorený chat
let chatChannel = null, chatLive = false, chatPoll = null, tempSeq = 0;
const friendByUid = (u) => friendsList.find((f) => f.friend === u && f.status === "accepted");
const unreadTotal = () => Object.entries(chats).reduce((s, [u, c]) => s + (friendByUid(u) || friendsState !== "ready" ? c.unread || 0 : 0), 0);
const fmtTime = (iso) => new Date(iso).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
function fmtDay(iso) {
  const d = ymd(new Date(iso)), t = today();
  if (d === t) return "Dnes";
  if (d === addDays(t, -1)) return "Včera";
  return parseD(d).toLocaleDateString("sk-SK", { weekday: "long", day: "numeric", month: "long", ...(d.slice(0, 4) !== t.slice(0, 4) ? { year: "numeric" } : {}) });
}
function chatAgo(iso) {
  if (!iso) return "";
  const d = ymd(new Date(iso));
  if (d === today()) return fmtTime(iso);
  if (d === addDays(today(), -1)) return "včera";
  return parseD(d).toLocaleDateString("sk-SK", { day: "numeric", month: "numeric" });
}
// text správy: escapovať a z webových adries spraviť odkazy
function msgHTML(text) {
  return String(text).split(/(https?:\/\/[^\s<>"']+)/g).map((p, i) => {
    if (i % 2 === 0) return esc(p);
    let url = p.replace(/[.,!?;:]+$/, "");
    while (url.endsWith(")") && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length) url = url.slice(0, -1).replace(/[.,!?;:]+$/, "");
    const rest = p.slice(url.length);
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>${esc(rest)}`;
  }).join("");
}
function normMsg(m) {
  return { id: Number(m.id), sender: String(m.sender), recipient: String(m.recipient), body: clip(m.body, 2000), created_at: m.created_at, read_at: m.read_at || null };
}

async function loadChats(announce) {
  if (store !== CloudStore || !user || chatState === "missing") return;
  try {
    const { data, error } = await sb.rpc("my_chats");
    if (error) throw error;
    const before = JSON.stringify(chats), unreadBefore = unreadTotal();
    chats = {};
    (data || []).forEach((c) => (chats[c.friend] = { last_body: clip(c.last_body, 140), last_at: c.last_at, last_mine: !!c.last_mine, unread: Number(c.unread) || 0 }));
    if (chatWith && chats[chatWith] && chats[chatWith].unread) markChatRead(chatWith);
    const first = chatState !== "ready"; chatState = "ready";
    if (first) startChatLive();
    updateFriendsBadge();
    const n = unreadTotal();
    if (announce && n && n > unreadBefore) {
      const from = Object.keys(chats).filter((u) => chats[u].unread);
      const f = from.length === 1 && friendByUid(from[0]);
      toast(f ? `${friendName(f)} ti píše.` : `Máš ${n} ${plural(n, "neprečítanú správu", "neprečítané správy", "neprečítaných správ")}.`, f ? { label: "Otvoriť", fn: () => openChat(f.friend) } : { label: "Pozrieť", fn: () => (location.hash = "#priatelia") });
    }
    if ((first || JSON.stringify(chats) !== before) && route() === "priatelia" && state.settings.onboarded && !document.querySelector("#main :focus")) render();
  } catch (e) {
    chatState = sqlMissing(e) ? "missing" : "error";
    console.warn("Chat sa nenačítal", e);
    if (chatState === "missing" && route() === "priatelia") render();
  }
}

function startChatLive() {
  if (chatChannel || !sb || !user) return;
  const t = { schema: "public", table: "messages" };
  chatChannel = sb.channel(`chat-${user.id}`)
    .on("postgres_changes", { event: "INSERT", ...t, filter: `recipient=eq.${user.id}` }, (p) => onChatMsg(p.new))
    .on("postgres_changes", { event: "INSERT", ...t, filter: `sender=eq.${user.id}` }, (p) => onChatMsg(p.new))
    .on("postgres_changes", { event: "UPDATE", ...t, filter: `sender=eq.${user.id}` }, (p) => onChatRead(p.new))
    .subscribe((status) => {
      const was = chatLive;
      chatLive = status === "SUBSCRIBED";
      if (chatLive && !was && chatState === "ready") { loadChats(); if (chatWith) refreshChat(); } // dobehnúť, čo prišlo počas výpadku
    });
}

function onChatMsg(raw) {
  if (!raw || !raw.id) return;
  const m = normMsg(raw), mine = m.sender === user.id, other = mine ? m.recipient : m.sender;
  const box = chatMsgs[other];
  if (box) {
    if (box.list.some((x) => x.id === m.id)) return;
    // moja správa odoslaná z tohto zariadenia: nahradím dočasnú bublinu
    const tmp = mine && box.list.find((x) => x.temp && x.body === m.body && !x.failed);
    if (tmp) Object.assign(tmp, m, { temp: false }); else box.list.push(m);
  }
  const c = chats[other] || (chats[other] = { unread: 0 });
  Object.assign(c, { last_body: clip(m.body, 140), last_at: m.created_at, last_mine: mine });
  const seeing = chatWith === other && $("#chatDlg").open && document.visibilityState === "visible";
  if (!mine && !seeing) {
    c.unread = (c.unread || 0) + 1;
    const f = friendByUid(other);
    if (f || friendsState !== "ready") toast(`${f ? friendName(f) : "Nová správa"}: ${clip(m.body, 60)}${m.body.length > 60 ? "…" : ""}`, { label: "Odpovedať", fn: () => openChat(other) });
  }
  if (seeing) { if (!mine) markChatRead(other); paintChat(true); }
  updateFriendsBadge();
  refreshFriendCards();
}
function onChatRead(raw) {
  if (!raw || !raw.id) return;
  const box = chatMsgs[String(raw.recipient)]; if (!box) return;
  const m = box.list.find((x) => x.id === Number(raw.id)); if (!m) return;
  m.read_at = raw.read_at || null;
  if (chatWith === String(raw.recipient)) paintChat(false);
}

async function markChatRead(other) {
  if (chats[other]) chats[other].unread = 0;
  updateFriendsBadge(); refreshFriendCards();
  try { await sb.rpc("mark_chat_read", { friend: other }); } catch (e) { console.warn(e); }
}

// prepíše len riadky s poslednou správou na kartách priateliek (bez prekreslenia stránky)
function refreshFriendCards() {
  if (route() !== "priatelia") return;
  accepted().forEach((f) => {
    const el = $(`[data-flast="${f.friend}"]`); if (el) el.outerHTML = lastMsgLine(f);
    const b = $(`[data-chat="${f.friend}"]`); if (b) b.outerHTML = chatBtnHTML(f);
  });
}
function lastMsgLine(f) {
  const c = chats[f.friend];
  if (!c || !c.last_at) return `<span class="flast muted" data-flast="${f.friend}">Zatiaľ ste si nenapísali.</span>`;
  return `<span class="flast${c.unread ? " unread" : ""}" data-flast="${f.friend}">${c.last_mine ? "Ty: " : ""}${esc(c.last_body)} <span class="muted">· ${chatAgo(c.last_at)}</span></span>`;
}
function chatBtnHTML(f) {
  const n = (chats[f.friend] && chats[f.friend].unread) || 0;
  return `<button class="btn small" data-chat="${f.friend}"${n ? ` aria-label="Chat s ${esc(friendName(f))}, ${n} ${plural(n, "neprečítaná správa", "neprečítané správy", "neprečítaných správ")}"` : ""}>💬 ${n ? `Chat <i class="chat-count" aria-hidden="true">${n}</i>` : "Napísať"}</button>`;
}

async function fetchChat(other, beforeId) {
  const { data, error } = await sb.rpc("chat_messages", { friend: other, before_id: beforeId || null, max_rows: 60 });
  if (error) throw error;
  return (data || []).map(normMsg);
}
async function refreshChat() {
  const other = chatWith; if (!other) return;
  try {
    const fresh = await fetchChat(other);
    const box = chatMsgs[other] || (chatMsgs[other] = { list: [], more: fresh.length >= 60 });
    const pending = box.list.filter((x) => x.temp);
    const older = box.list.filter((x) => !x.temp && fresh.length && x.id < fresh[0].id);
    box.list = [...older, ...fresh, ...pending.filter((p) => !fresh.some((x) => x.sender === user.id && x.body === p.body))];
    if (chatWith === other) { paintChat(true); if (fresh.some((x) => x.recipient === user.id && !x.read_at)) markChatRead(other); }
  } catch (e) { console.warn(e); }
}

async function openChat(other) {
  const f = friendByUid(other);
  const d = $("#chatDlg");
  if ($("#bookDlg").open) $("#bookDlg").close();
  if (chatState === "missing") { toast("Chat teraz nefunguje. Skús to neskôr."); return; }
  chatWith = other;
  const name = f ? friendName(f) : "Bez mena";
  d.innerHTML = `<header class="sheet-head chat-head">
      <span class="avatar small" style="--h:${hueOf(f ? f.email || f.name : other)}" aria-hidden="true">${esc(name.slice(0, 1).toUpperCase())}</span>
      <h2 id="chatTitle">${esc(name)}</h2>
      ${safetyOn ? `<button type="button" class="btn quiet small" id="chatReport" aria-pressed="false">Nahlásiť</button>` : ""}
      <button type="button" class="icon-btn" id="chatClose" aria-label="Zavrieť chat">✕</button>
    </header>
    <p class="chat-report-hint" id="chatReportHint" role="status" hidden>Vyber správu, ktorú chceš nahlásiť. Správkyňa uvidí len tú jednu.</p>
    <div class="chat-list" id="chatList" role="log" aria-live="polite" aria-label="Správy s ${esc(name)}" tabindex="0"><p class="loading">Načítavam správy…</p></div>
    <form class="chat-form" id="chatForm">
      <label for="chatIn" class="sr">Správa pre ${esc(name)}</label>
      <textarea id="chatIn" rows="1" maxlength="2000" placeholder="Napíš správu…" enterkeyhint="send" autocomplete="off"></textarea>
      <button class="btn chat-send" id="chatSend" aria-label="Odoslať"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M3 20.5 21 12 3 3.5 3 10l12 2-12 2z"/></svg></button>
    </form>`;
  if (!d.open) d.showModal();
  $("#chatClose", d).onclick = () => d.close();
  chatReporting = false;
  const rep = $("#chatReport", d); if (rep) rep.onclick = () => setChatReporting(!chatReporting);
  const inp = $("#chatIn", d), form = $("#chatForm", d);
  const grow = () => { inp.style.height = "auto"; inp.style.height = Math.min(inp.scrollHeight, 140) + "px"; };
  inp.oninput = grow;
  inp.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer:fine)").matches) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = (e) => { e.preventDefault(); const t = inp.value.trim(); if (!t) { inp.focus(); return; } inp.value = ""; grow(); sendChat(other, t); inp.focus(); };
  inp.focus();
  if (chatMsgs[other]) paintChat(true);
  await refreshChat();
  if (chatWith !== other) return;
  if (!chatMsgs[other]) $("#chatList", d).innerHTML = `<p class="hint">Správy sa nepodarilo načítať. Skontroluj internet.</p>`;
  clearInterval(chatPoll);
  chatPoll = setInterval(() => { if (!chatLive && chatWith && document.visibilityState === "visible") refreshChat(); }, 15000);
}

function paintChat(toBottom) {
  const list = $("#chatList"), box = chatMsgs[chatWith]; if (!list || !box) return;
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  const f = friendByUid(chatWith);
  if (!box.list.length) {
    list.innerHTML = `<div class="chat-empty"><p>Toto je začiatok vášho rozhovoru.</p><p class="muted">Napíš, čo práve čítaš 📖</p></div>`;
    return;
  }
  const lastMine = [...box.list].reverse().find((m) => m.sender === user.id && !m.temp);
  let day = "", html = box.more ? `<button type="button" class="btn quiet small chat-more" id="chatMore">Staršie správy</button>` : "";
  box.list.forEach((m, i) => {
    const dd = ymd(new Date(m.created_at || Date.now()));
    if (dd !== day) { day = dd; html += `<p class="chat-day"><span>${esc(fmtDay(m.created_at || new Date().toISOString()))}</span></p>`; }
    const mine = m.sender === user.id, next = box.list[i + 1];
    const tail = !next || next.sender !== m.sender || ymd(new Date(next.created_at || Date.now())) !== dd;
    html += `<div class="msg ${mine ? "mine" : "theirs"}${tail ? " tail" : ""}${m.temp ? " sending" : ""}${m.failed ? " failed" : ""}">
      <p class="bubble"><span class="sr">${mine ? "Ty" : esc(f ? friendName(f) : "Bez mena")}: </span>${msgHTML(m.body)}<time datetime="${esc(m.created_at || "")}">${m.created_at ? fmtTime(m.created_at) : ""}</time></p>
      ${m.failed ? `<button type="button" class="btn quiet small" data-chat-retry="${m.id}">Neodoslané. Skúsiť znova</button>` : ""}
      ${chatReporting && !mine && !m.temp ? `<button type="button" class="btn ghost small" data-report="message:${m.id}">Nahlásiť túto správu</button>` : ""}
      ${m === lastMine && m.read_at ? `<span class="seen">Videné</span>` : ""}
    </div>`;
  });
  list.innerHTML = html;
  const more = $("#chatMore", list); if (more) more.onclick = loadOlderChat;
  $$("[data-chat-retry]", list).forEach((b) => (b.onclick = () => {
    const m = box.list.find((x) => String(x.id) === b.dataset.chatRetry); if (!m) return;
    box.list = box.list.filter((x) => x !== m); sendChat(chatWith, m.body);
  }));
  if (toBottom || nearBottom) list.scrollTop = list.scrollHeight;
}
async function loadOlderChat() {
  const other = chatWith, box = chatMsgs[other]; if (!box) return;
  const first = box.list.find((x) => !x.temp); if (!first) return;
  const list = $("#chatList"), h = list.scrollHeight;
  try {
    const older = await fetchChat(other, first.id);
    box.more = older.length >= 60;
    box.list = [...older, ...box.list];
    if (chatWith !== other) return;
    paintChat(false);
    list.scrollTop = list.scrollHeight - h;
  } catch (e) { toast("Staršie správy sa nepodarilo načítať."); }
}

async function sendChat(other, text) {
  const box = chatMsgs[other] || (chatMsgs[other] = { list: [], more: false });
  const tmp = { id: `t${++tempSeq}`, temp: true, sender: user.id, recipient: other, body: clip(text, 2000), created_at: new Date().toISOString() };
  box.list.push(tmp);
  if (chatWith === other) paintChat(true);
  try {
    const { data, error } = await sb.rpc("send_message", { to_user: other, msg: tmp.body });
    if (error) throw error;
    if (!data || data.error) {
      const why = { not_friends: "Správu sa nepodarilo poslať, už nie ste priatelia.", too_fast: "Píšeš veľmi rýchlo, chvíľu počkaj.", too_long: "Správa je príliš dlhá." }[data && data.error];
      toast(why || "Správu sa nepodarilo poslať.");
      tmp.failed = true;
    } else {
      const m = normMsg(data);
      if (tmp.temp) {
        if (box.list.some((x) => x !== tmp && x.id === m.id)) box.list = box.list.filter((x) => x !== tmp); // už ju doručil Realtime
        else Object.assign(tmp, m, { temp: false });
      }
      const c = chats[other] || (chats[other] = { unread: 0 });
      Object.assign(c, { last_body: clip(m.body, 140), last_at: m.created_at, last_mine: true });
      refreshFriendCards();
    }
  } catch (e) {
    console.error(e);
    tmp.failed = true;
    if (isMuted(e)) toast(MUTED_MSG);
    else if (sqlMissing(e)) { chatState = "missing"; toast("Chat teraz nefunguje. Skús to neskôr."); }
  }
  if (chatWith === other) paintChat(true);
}

/* ---------- progress mini-dialog ---------- */
function openProgress(id) {
  const b = book(id); if (!b) return;
  const d = $("#miniDlg");
  const max = b.pages || 9999;
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>Na ktorej si strane?</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body" id="progForm">
      <p class="muted" style="margin-bottom:14px">${esc(b.title)}</p>
      <label>Strana${b.pages ? ` (z ${b.pages})` : ""}<input id="pgIn" type="number" min="0" max="${max}" inputmode="numeric" value="${b.currentPage || 0}"></label>
      ${b.pages ? `<input id="pgRange" type="range" min="0" max="${b.pages}" value="${b.currentPage || 0}" aria-label="Posuvník strany" style="width:100%;margin:16px 0 4px;accent-color:var(--accent);min-height:32px">` : ""}
      <div class="row" style="margin:10px 0 18px">${[10, 25, 50].map((n) => `<button type="button" class="btn ghost small" data-plus="${n}">+${n}</button>`).join("")}</div>
      <button class="btn" style="width:100%">Uložiť</button>
      <p class="hint" id="pgHint"></p>
    </form>`;
  const inp = $("#pgIn", d), rng = $("#pgRange", d), hint = $("#pgHint", d);
  const st0 = streaks(), startP = (b.log.at(-1)?.d === today() ? b.log.at(-1).s : b.currentPage) || 0;
  const others = st0.todayPages - (b.log.at(-1)?.d === today() && b.log.at(-1).s != null ? Math.max(0, b.log.at(-1).p - b.log.at(-1).s) : 0);
  const upd = () => {
    const tot = others + Math.max(0, (+inp.value || 0) - startP);
    hint.textContent = st0.readToday ? `Dnešok máš splnený (${nStran(Math.max(tot, st0.todayPages))} dnes).` : tot >= st0.min ? `S týmto máš dnes ${nStran(tot)}, deň sa počíta do série.` : `Dnes ${nStran(tot)}. Do série sa deň počíta od ${nStran(st0.min)}.`;
  };
  if (rng) rng.addEventListener("input", () => (inp.value = rng.value));
  inp.addEventListener("input", () => { if (rng) rng.value = inp.value; upd(); });
  rng && rng.addEventListener("input", upd);
  $$("[data-plus]", d).forEach((x) => (x.onclick = () => { inp.value = Math.min(max, (+inp.value || 0) + +x.dataset.plus); if (rng) rng.value = inp.value; }));
  $("#progForm", d).onsubmit = (e) => {
    e.preventDefault();
    const before = streaks().readToday;
    const p = Math.max(0, Math.min(max, Math.round(+inp.value || 0)));
    const prevP = b.currentPage || 0;
    b.currentPage = p;
    logDay(b, p, prevP);
    save(); d.close();
    if (b.pages && p >= b.pages) { finishBook(b.id); return; }
    creditProgress(b, p);
    render(); if ($("#bookDlg").open && openId === b.id) openBook(b.id);
    const st = streaks(), m = checkMilestones();
    if (m) { ZScenes.celebrate(state.settings.genre); toast(`Nový odznak: ${MS_NAMES[m]}! ${nDni(m)} čítania v rade.`); }
    else toast(!before && st.readToday ? `Super! Séria: ${nDni(st.cur)} v rade.` : !st.readToday ? `Uložené. Dnes ešte ${nStran(st.min - st.todayPages)} do splnenia dňa.` : "Pokrok uložený.");
  };
  upd(); d.showModal(); inp.select();
}
function finishBook(id) {
  const b = book(id); if (!b) return;
  setShelf(b, "read");
  const m = checkMilestones();
  render();
  if (m) setTimeout(() => toast(`Nový odznak: ${MS_NAMES[m]}! ${nDni(m)} čítania v rade.`), 2600);
  openBook(id, "#rateBlock [data-rate]");
  toast(`Dočítané! Ako sa ti „${b.title}“ páčila?`);
}

/* ---------- settings ---------- */
function openSettings() {
  const d = $("#setDlg"), s = state.settings;
  const cloud = store === CloudStore;
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2 id="setTitle">Nastavenia</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <div class="sheet-body">
      <h3>Vzhľad appky</h3>
      ${themeCards(s.genre)}
      ${s.genre === "neutral" ? `<label style="margin-top:14px">Svetlý alebo tmavý režim<select id="modeSel">
        <option value="auto" ${s.mode === "auto" ? "selected" : ""}>Podľa zariadenia</option><option value="light" ${s.mode === "light" ? "selected" : ""}>Svetlý</option><option value="dark" ${s.mode === "dark" ? "selected" : ""}>Tmavý</option></select></label>` : ""}
      <label class="switch" style="margin-top:12px"><span>Animácie (hmla, dážď, svetlušky, lupene…)<br><small class="muted" style="font-weight:400">Ak ťa pohyb ruší, vypni ich. Rešpektujem aj nastavenie zariadenia „obmedziť pohyb“.</small></span><input type="checkbox" id="animSw" ${s.calm ? "" : "checked"}></label>
      <div class="grid2 block">
        <label>Meno<input id="nmIn" value="${esc(s.name)}" autocomplete="given-name"></label>
        <label>Ročný cieľ (počet kníh)<input id="goalIn" type="number" min="1" max="500" inputmode="numeric" value="${s.goal}"></label>
      </div>
      <div class="block card">
        <h3>Séria čítania</h3>
        <div class="grid2" style="margin-top:0">
          <label>Koľko strán denne sa počíta<input id="dpIn" type="number" min="1" max="300" inputmode="numeric" value="${s.dailyPages || 10}"></label>
          <label>Týždenný cieľ (dní z 7)<input id="wgIn" type="number" min="1" max="7" inputmode="numeric" value="${s.weekGoal || 5}"></label>
        </div>
        <label class="switch" style="margin-top:12px"><span>Žolík<br><small class="muted" style="font-weight:400">Jeden vynechaný deň v týždni sériu nepreruší.</small></span><input type="checkbox" id="jkSw" ${s.joker !== false ? "checked" : ""}></label>
      </div>
      <div class="block card">
        <h3>Účet</h3>
        ${cloud ? `<p>Účet: <b>${esc(user.email)}</b>${providers().includes("google") ? " (aj cez Google)" : ""}. Knihy sa ukladajú online, uvidíš ich na každom zariadení.</p>${backupNoteHTML()}<div class="row">${isAdmin ? `<a class="btn ghost" href="#navrhy" data-closeset>Správa appky${adminPending + adminOpenReports ? ` (${adminPending + adminOpenReports})` : ""}</a>` : ""}<button class="btn ghost" id="logoutBtn">Odhlásiť sa</button>${safetyOn ? `<button class="btn quiet" id="delAccBtn">Zmazať účet</button>` : ""}</div>${isAdmin ? `
        <div class="admin-credits"><h4>Testovacie kredity <small class="muted">(vidí len správkyňa)</small></h4>
          <div class="row"><button class="btn ghost" data-grant="1000">+1 000</button><button class="btn ghost" data-grant="5000">+5 000</button><button class="btn ghost" data-grant="20000">+20 000</button><button class="btn ghost" data-grant="-100000">Vynulovať</button></div>
          <p class="hint" id="grantMsg">${credits && !credits.missing ? `Teraz máš ${nKreditov(credits.balance || 0)}.` : ""}</p></div>` : ""}`
          : `<p class="muted">${demo ? "Toto je ukážka. Keď si vytvoríš účet, knihy, ktoré si tu pridáš, sa doň presunú. Ukážkové knihy zmiznú." : "Bez účtu. Knihy sú uložené iba v tomto prehliadači."}</p>${demo ? `<div class="row"><button type="button" class="btn" data-demoout="signup">Vytvoriť účet</button><button type="button" class="btn ghost" data-demoout="login">Prihlásiť sa</button></div>` : ""}`}
      </div>
      <div class="block card">
        <h3>Knihy z Goodreads</h3>
        <p class="muted">Máš už zoznam kníh na Goodreads? Prenes si ho aj s hodnoteniami.</p>
        <div class="row"><button class="btn ghost" data-act="goodreads">Import z Goodreads</button></div>
      </div>
      <div class="block card">
        <h3>Záloha</h3>
        <p class="muted">Ulož si všetky knihy do súboru, alebo ich obnov zo zálohy.</p>
        <div class="row"><button class="btn ghost" id="expBtn">Stiahnuť zálohu</button><button class="btn ghost" id="copyBtn">Kopírovať ako text</button>
        <label class="btn ghost">Obnoviť zo zálohy<input type="file" accept="application/json,.json" id="impIn" class="sr"></label></div>
        ${cloud && safetyOn ? `<div id="oldVers" class="old-vers"><button class="btn quiet small" id="oldVersBtn">Vrátiť staršiu verziu knižnice</button></div>` : ""}
      </div>
      ${coffeeHTML("block")}
      <p class="hint"><a href="sukromie.html" target="_blank" rel="noopener">Ochrana osobných údajov a pravidlá</a></p>
      <p class="hint">Fotky pozadia: <a href="${ZScenes.PHOTOS[s.genre].page}" target="_blank" rel="noopener">${ZScenes.PHOTOS[s.genre].desc}</a>${ZScenes.PHOTOS[s.genre].more ? `, <a href="${ZScenes.PHOTOS[s.genre].more.page}" target="_blank" rel="noopener">${ZScenes.PHOTOS[s.genre].more.desc}</a>` : ""}, Unsplash (licencia Unsplash).</p>
    </div>`;
  $$(".theme-card", d).forEach((c) => (c.onclick = () => { s.genre = c.dataset.genre; if (visit) visit.genre = null; save(); applyTheme(); openSettings(); render(); }));
  const ms = $("#modeSel", d); if (ms) ms.onchange = () => { s.mode = ms.value; save(); applyTheme(); };
  $("#animSw", d).onchange = (e) => { s.calm = !e.target.checked; save(); applyTheme(); };
  $("#nmIn", d).onchange = (e) => { s.name = e.target.value.trim(); save(); render(); syncProfile(); };
  $("#goalIn", d).onchange = (e) => { s.goal = Math.max(1, +e.target.value || 1); save(); render(); };
  $("#dpIn", d).onchange = (e) => { s.dailyPages = Math.min(300, Math.max(1, Math.round(+e.target.value || 10))); e.target.value = s.dailyPages; save(); render(); };
  $("#wgIn", d).onchange = (e) => { s.weekGoal = Math.min(7, Math.max(1, Math.round(+e.target.value || 5))); e.target.value = s.weekGoal; save(); render(); };
  $("#jkSw", d).onchange = (e) => { s.joker = e.target.checked; save(); render(); };
  $$("[data-closeset]", d).forEach((a) => a.addEventListener("click", () => { d.close(); if (route() === "navrhy") setTimeout(render); }));
  const lo = $("#logoutBtn", d); if (lo) lo.onclick = () => logout(lo);
  const da = $("#delAccBtn", d); if (da) da.onclick = openDeleteAccount;
  const ov = $("#oldVersBtn", d); if (ov) ov.onclick = () => loadOldVersions(d);
  $$("[data-grant]", d).forEach((bt) => (bt.onclick = async () => {
    const msg = $("#grantMsg", d);
    bt.disabled = true;
    try {
      const { data, error } = await sb.rpc("admin_grant_credits", { p_amount: +bt.dataset.grant });
      if (error) { msg.textContent = fnMissing(error) ? "Najprv spusti v Supabase súbor admin-kredity.sql." : "Nepodarilo sa: " + error.message; return; }
      if (data.error) { msg.textContent = data.error === "not_admin" ? "Tento účet nie je správkyňa." : "Nepodarilo sa (" + data.error + ")."; return; }
      applyCredits(data); updateCoins(); if ($("#shopDlg").open) paintShop();
      msg.textContent = `Hotovo. Teraz máš ${nKreditov(data.balance || 0)}.`;
    } catch (e) { msg.textContent = "Nepodarilo sa spojiť so serverom."; }
    finally { bt.disabled = false; }
  }));
  const json = () => JSON.stringify({ app: "zalozka", version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2);
  $("#expBtn", d).onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json()], { type: "application/json" }));
    a.download = `moja-policka-zaloha-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $("#copyBtn", d).onclick = async () => { try { await navigator.clipboard.writeText(json()); toast("Záloha skopírovaná."); } catch { toast("Kopírovanie nepovolené."); } };
  $("#impIn", d).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.books)) throw 0;
      const prev = JSON.parse(JSON.stringify(state));
      state.books = data.books; state.settings = { ...state.settings, ...(data.settings || {}) };
      save(); applyTheme(); render(); d.close();
      toast(`Obnovených ${nKnih(state.books.length)}.`, { label: "Späť", fn: () => { state = prev; save(); applyTheme(); render(); } });
    } catch { toast("Tento súbor nie je záloha z Mojej poličky."); }
  };
  if (!d.open) d.showModal();
}

/* ---------- import z Goodreads (súbor goodreads_library_export.csv) ----------
   Prečítané knihy sú pastRead: bez kreditov a bez dňa v sérii. Súkromné poznámky (Private Notes) sa neprenášajú.
   Goodreads obálky neposiela, preto majú knihy b.findCover = 1 a obálky sa dohľadajú na pozadí (aj po ďalšom otvorení appky). */
const GR_URL = "https://www.goodreads.com/review/import";
const GR_SHELVES = [["read", "Prečítané"], ["reading", "Čítam"], ["want", "Chcem si prečítať"], ["dnf", "Možno niekedy (nedočítané)"]];
let gr = null; // { list, dup, bad, ids } – práve otvorený import

// CSV s úvodzovkami, čiarkami aj novými riadkami vnútri polí; Excel u nás ukladá s bodkočiarkou
function parseCSV(text) {
  const head = text.slice(0, (text.indexOf("\n") + 1) || text.length);
  const sep = [",", ";", "\t"].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
// Goodreads píše 2024/03/17, slovenský Excel z toho spraví 17. 3. 2024; čomu nerozumieme, to radšej vynecháme
function grDate(s) {
  s = String(s || "").trim();
  let m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/), y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/))) [, d, mo, y] = m;
  else return "";
  const out = `${y}-${pad(+mo)}-${pad(+d)}`;
  return ymd(parseD(out)) === out && out <= today() ? out : "";
}
function isbn13(s) {
  const c = cleanIsbn(s);
  if (c.length !== 10) return isIsbn(c) ? c : "";
  const x = "978" + c.slice(0, 9);
  const sum = [...x].reduce((a, n, i) => a + n * (i % 2 ? 3 : 1), 0);
  return x + ((10 - (sum % 10)) % 10);
}
// recenzie sú v HTML; DOMParser nič nespustí a my z neho vezmeme len text
const grText = (html) => (new DOMParser().parseFromString(String(html || "").replace(/<br\s*\/?>|<\/p>/gi, "\n"), "text/html").body.textContent || "").trim();
const titleKey = (title, author) => normKey(title) + "|" + (normKey(author).split(" ").pop() || "");
function grShelf(ex, all, dateRead) {
  const x = fold(ex).trim();
  if (x === "read") return "read";
  if (x === "currently-reading") return "reading";
  if (x === "to-read") return "want";
  if (/dnf|not-finish|unfinish|abandon|gave-up|nedocit|paus|on-hold/.test(x)) return "dnf";
  if (!x) return /(^|,\s*)currently-reading/.test(all) ? "reading" : /(^|,\s*)to-read/.test(all) ? "want" : "read";
  return dateRead ? "read" : "want"; // vlastná polička, ktorú nepoznáme
}
function readGoodreads(text) {
  const rows = parseCSV(text.replace(/^\uFEFF/, ""));
  const cols = (rows.shift() || []).map((h) => h.trim().toLowerCase());
  if (!cols.includes("title") || !cols.includes("author") || !(cols.includes("exclusive shelf") || cols.includes("bookshelves"))) return null;
  const items = rows.map((r) => {
    const g = (n) => (r[cols.indexOf(n)] || "").trim();
    const full = g("title").replace(/\s+/g, " ");
    if (!full) return null;
    const end = grDate(g("date read"));
    const isbn = isbn13(g("isbn13")) || isbn13(g("isbn"));
    const author = g("author").replace(/\s+/g, " ");
    return { full, title: full.replace(/\s*\([^()]*#[^()]*\)$/, "") || full, authors: author ? [author] : [], isbn, end, added: grDate(g("date added")),
      key: "gr:" + (g("book id") || isbn || titleKey(full, author)), pages: Math.max(0, Math.min(20000, Math.round(+g("number of pages")) || 0)),
      year: (g("year published") || g("original publication year")).slice(0, 5), rating: Math.max(0, Math.min(5, Math.round(+g("my rating")) || 0)),
      review: grText(g("my review")), shelf: grShelf(g("exclusive shelf"), g("bookshelves"), end) };
  });
  const ok = items.filter(Boolean);
  // sériu „(Séria, #2)“ z názvu vynecháme, len ak by sa potom dve knihy volali rovnako
  const n = {};
  ok.forEach((b) => { const k = titleKey(b.title, b.authors[0]); n[k] = (n[k] || 0) + 1; });
  ok.forEach((b) => { if (n[titleKey(b.title, b.authors[0])] > 1) b.title = b.full; });
  // čo už na poličkách je, preskočíme a nemeníme
  const keys = new Set(), isbns = new Set(), titles = new Set();
  state.books.forEach((b) => { keys.add(b.key); const i = isbn13(b.isbn); if (i) isbns.add(i); titles.add(titleKey(b.title, (b.authors || [])[0])); });
  const list = ok.filter((b) => {
    if (keys.has(b.key) || (b.isbn && isbns.has(b.isbn)) || titles.has(titleKey(b.title, b.authors[0])) || titles.has(titleKey(b.full, b.authors[0]))) return false;
    keys.add(b.key); if (b.isbn) isbns.add(b.isbn);
    return true;
  });
  return { list, dup: ok.length - list.length, bad: items.length - ok.length, total: ok.length };
}
function openGoodreads() {
  gr = null;
  const d = $("#grDlg");
  paintGoodreads(`
    <p>Prenesiem ti knihy, poličky, hodnotenia, recenzie aj dátumy dočítania. Knihy, ktoré už v appke máš, ostanú tak, ako sú.</p>
    <ol class="gr-steps">
      <li><b>Otvor Goodreads v prehliadači</b> a prihlás sa. V ich mobilnej appke export nie je, najľahšie to pôjde na počítači.
        <a class="btn ghost small" href="${GR_URL}" target="_blank" rel="noopener">Otvoriť export na Goodreads</a></li>
      <li><b>Klikni na Export Library</b> a chvíľu počkaj. Objaví sa odkaz na súbor, stiahni ho.</li>
      <li><b>Vyber ten súbor tu.</b> Volá sa goodreads_library_export.csv. Neotváraj ho predtým v Exceli, vedel by pokaziť čísla ISBN.</li>
    </ol>
    <p class="hint warn" id="grErr" role="alert"></p>
    <label class="btn gr-file">Vybrať súbor z Goodreads<input type="file" id="grIn" class="sr" accept=".csv,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel,text/plain"></label>`);
  $("#grIn", d).onchange = async (e) => {
    const f = e.target.files[0], err = $("#grErr", d); if (!f) return;
    e.target.value = ""; err.textContent = "";
    try {
      if (f.size > 30e6) throw 0;
      const buf = await f.arrayBuffer();
      let text;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { text = new TextDecoder("windows-1250").decode(buf); }
      const res = readGoodreads(text);
      if (!res) throw 0;
      gr = res; previewGoodreads();
    } catch (x) { if (x) console.warn(x); err.textContent = "Toto nevyzerá ako súbor z Goodreads. Vyber súbor goodreads_library_export.csv, ktorý sa stiahol cez Export Library."; }
  };
  if (!d.open) d.showModal();
}
function paintGoodreads(body) {
  $("#grDlg").innerHTML = `<form method="dialog" class="sheet-head"><h2 id="grTitle" tabindex="-1">Import z Goodreads</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form><div class="sheet-body gr">${body}</div>`;
  $("#grDlg").scrollTop = 0;
}
function previewGoodreads() {
  const d = $("#grDlg"), { list, dup, bad, total } = gr;
  const skip = dup ? `<p class="muted">${nKnih(dup)} už v appke ${plural(dup, "je", "sú", "je")}, ${plural(dup, "tú preskočím", "tie preskočím", "tie preskočím")}.</p>` : "";
  if (!list.length) {
    paintGoodreads(`<div class="empty"><h3>${total ? "Všetko už tu máš" : "V súbore nie sú žiadne knihy"}</h3><p>${total ? "Všetky knihy z tohto súboru už v appke sú." : "Skús export na Goodreads spustiť ešte raz."}</p><button class="btn" id="grBack">Vybrať iný súbor</button></div>`);
    $("#grBack", d).onclick = openGoodreads; $("#grTitle", d).focus();
    return;
  }
  const rated = list.filter((b) => b.rating).length, revs = list.filter((b) => b.review).length;
  paintGoodreads(`
    <p>V súbore je <b>${total === 1 ? "1 knihu" : nKnih(total)}</b>. Čo z toho chceš preniesť?</p>
    ${skip}
    <div class="gr-shelves">${GR_SHELVES.map(([k, name]) => { const n = list.filter((b) => b.shelf === k).length; return n ? `<label class="switch"><span>${name}<br><small class="muted" style="font-weight:400">${nKnih(n)}</small></span><input type="checkbox" value="${k}" checked></label>` : ""; }).join("")}</div>
    ${rated || revs ? `<p class="hint">Spolu s knihami prídu aj hodnotenia (${rated}) a recenzie (${revs}).</p>` : ""}
    ${bad ? `<p class="hint">Vynechané riadky bez názvu knihy: ${bad}.</p>` : ""}
    <p class="hint">Prečítané knihy sa započítajú do štatistík a odznakov za knihy. Kredity a dni v sérii za ne nie sú, tie sú len za čítanie zapísané v appke.</p>
    <div class="row gr-acts"><button class="btn" id="grGo"></button><button class="btn ghost" id="grBack">Vybrať iný súbor</button></div>`);
  const picked = () => { const on = new Set($$(".gr-shelves input:checked", d).map((x) => x.value)); return list.filter((b) => on.has(b.shelf)); };
  const go = $("#grGo", d);
  const upd = () => { const n = picked().length; go.textContent = n ? `Preniesť ${n === 1 ? "1 knihu" : nKnih(n)}` : "Vyber aspoň jednu poličku"; go.disabled = !n; };
  $$(".gr-shelves input", d).forEach((x) => (x.onchange = upd));
  upd();
  $("#grBack", d).onclick = openGoodreads;
  go.onclick = () => importGoodreads(picked());
  $("#grTitle", d).focus();
}
function importGoodreads(items) {
  const d = $("#grDlg"), now = Date.now();
  const books = items.map((r, i) => {
    const b = { id: uid(), key: r.key, src: "goodreads", title: r.title, authors: r.authors, cover: "", pages: r.pages, year: r.year, isbn: r.isbn, categories: [], shelf: r.shelf,
      startDate: r.shelf === "reading" ? today() : "", endDate: "", currentPage: 0, rating: r.rating, review: r.review, quotes: [], log: [],
      addedAt: (r.added ? parseD(r.added).getTime() : now) - i, findCover: 1 };
    if (r.shelf === "read") { b.pastRead = true; b.endDate = r.end; b.currentPage = b.pages; }
    if (r.shelf === "dnf") b.dnf = { at: r.end, ts: b.addedAt, page: 0, prev: "want", caseId: "" };
    return b;
  });
  const ids = new Set(books.map((b) => b.id));
  state.books.push(...books);
  save(); render();
  const reading = books.filter((b) => b.shelf === "reading").length;
  paintGoodreads(`
    <div class="gr-done"><h3>Hotovo, ${books.length === 1 ? "pribudla 1 kniha" : books.length < 5 ? `pribudli ${books.length} knihy` : `pribudlo ${books.length} kníh`}</h3>
      <p class="muted" id="grCovers" aria-live="polite"></p>
      ${reading ? `<p>Goodreads neposiela stranu, na ktorej si. Pri ${reading === 1 ? "rozčítanej knihe si ju" : "rozčítaných knihách si ju"} nastav cez <b>Zapísať pokrok</b>.</p>` : ""}
    </div>
    <div class="row gr-acts"><button class="btn" id="grLib">Pozrieť knižnicu</button><button class="btn ghost" id="grUndo">Vrátiť import späť</button></div>`);
  $("#grLib", d).onclick = () => { libShelf = "all"; libFilter = ""; d.close(); if (route() === "kniznica") renderLibrary(); else location.hash = "#kniznica"; };
  $("#grUndo", d).onclick = () => {
    state.books = state.books.filter((b) => !ids.has(b.id));
    save(); render(); d.close(); toast("Import je zrušený, knižnica je ako predtým.");
  };
  $("#grTitle", d).focus();
  findCovers();
}

/* obálky (a chýbajúci počet strán) na pozadí: české a slovenské z obalkyknih.cz, ostatné podľa ISBN po 40 naraz
   z Open Library, zvyšok podľa názvu a autora pomaly po jednom, aby nás Open Library neodmietla */
const imgWidth = (src) => new Promise((res) => { const i = new Image(); i.referrerPolicy = "no-referrer"; i.onload = () => res(i.naturalWidth); i.onerror = () => res(0); i.src = src; });
let coversOn = false;
async function findCovers() {
  if (coversOn) return;
  const need = () => state.books.filter((b) => b.findCover);
  if (!need().length) return;
  coversOn = true;
  let hits = 0, broke = false;
  const total = need().length;
  const say = () => { const el = $("#grCovers"); if (el) el.textContent = `Hľadám obálky, zostáva ${need().length} z ${total}. Okno môžeš zavrieť, dohľadám ich na pozadí.`; };
  const done = (b, cover) => { delete b.findCover; if (cover && !b.cover) { b.cover = cover; hits++; } };
  say();
  try {
    need().filter((b) => b.cover).forEach((b) => done(b)); // medzičasom má vlastnú fotku
    const cz = need().filter((b) => /^97880/.test(b.isbn));
    for (let i = 0; i < cz.length; i += 6) {
      await Promise.all(cz.slice(i, i + 6).map(async (b) => { const u = czCover(b.isbn); if (await imgWidth(u) >= 20) done(b, u); }));
      say();
    }
    const withIsbn = need().filter((b) => b.isbn);
    for (let i = 0; i < withIsbn.length; i += 40) {
      const part = withIsbn.slice(i, i + 40);
      const j = await getJSON("https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=" + part.map((b) => "ISBN:" + encodeURIComponent(b.isbn)).join(","));
      part.forEach((b) => {
        const x = j["ISBN:" + b.isbn]; if (!x) return;
        if (!b.pages && x.number_of_pages > 0) { b.pages = Math.round(x.number_of_pages); if (b.shelf === "read") b.currentPage = b.pages; }
        const c = x.cover && x.cover.medium;
        if (/^https:\/\/covers\.openlibrary\.org\//.test(c || "")) done(b, c + "?default=false");
      });
      save(); say();
    }
    if (hits) refreshCovers();
    let n = 0;
    for (const { id } of need()) {
      const b = book(id); if (!b) continue; // medzičasom odstránená
      const main = b.title.split(/:\s/)[0].replace(/\s*\([^()]*\)$/, "");
      const j = await getJSON(`https://openlibrary.org/search.json?limit=5&fields=title,author_name,cover_i&title=${encodeURIComponent(main)}${b.authors[0] ? "&author=" + encodeURIComponent(b.authors[0]) : ""}`);
      const hit = (j.docs || []).find((x) => x.cover_i && normKey(String(x.title).split(/:\s/)[0]) === normKey(main));
      done(b, hit ? `https://covers.openlibrary.org/b/id/${hit.cover_i}-M.jpg?default=false` : "");
      say();
      if (++n % 10 === 0) save();
      await sleep(1100);
    }
  } catch (e) { broke = true; console.warn("Obálky", e); } // zvyšok skúsime pri ďalšom otvorení
  coversOn = false;
  save();
  const el = $("#grCovers");
  if (el) el.textContent = broke ? "Obálky sa teraz nedajú dohľadať. Skúsim to znova, keď appku otvoríš nabudúce." : `Obálky sú dohľadané. Kde chýbajú, môžeš v detaile knihy pridať vlastnú fotku.`;
  if (hits) refreshCovers();
}
// prekreslíme, až keď nič nie je otvorené, neťahá sa kniha a nikto nepíše
function refreshCovers() {
  if (!["domov", "kniznica"].includes(route())) return;
  if ($("dialog[open]") || document.body.classList.contains("dragging") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { clearTimeout(refreshCovers.t); refreshCovers.t = setTimeout(refreshCovers, 2000); return; }
  render();
}

/* ---------- spoločná databáza kníh: návrhy od používateliek, schvaľuje administrátorka ---------- */
let isAdmin = false, adminPending = 0;
const canSuggest = () => !!(sb && user && store === CloudStore);
const SUGGEST_ERR = { too_many: "Na dnes je návrhov dosť. Skús to zajtra.", no_title: "Kniha musí mať názov.", not_logged_in: "Návrhy do databázy fungujú po prihlásení.", missing: "Spoločná databáza teraz nefunguje. Skús to neskôr." };
const suggestError = (r) => SUGGEST_ERR[r] || "Návrh do spoločnej databázy sa nepodarilo poslať. Skús to neskôr.";
async function imageBlob(src) { const r = await fetch(src); if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); }
// vlastná fotka obálky (data: URL) ide do súkromného úložiska návrhov, kým ju administrátorka neschváli
async function uploadSuggestCover(dataUrl) {
  const path = `${user.id}/${uid()}.jpg`;
  const { error } = await sb.storage.from("navrhy-obalok").upload(path, await imageBlob(dataUrl), { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}
// b = údaje knihy; kind "new" (kniha, ktorá v databáze nie je) alebo "fix" (oprava knihy z databázy alebo z internetu)
async function sendSuggestion(b, { kind = "new", note = "", sourceKey } = {}) {
  if (!canSuggest()) return "not_logged_in";
  try {
    let cover_path = "", cover_url = "";
    if (/^data:image\//.test(b.cover || "")) { try { cover_path = await uploadSuggestCover(b.cover); } catch (e) { console.warn(e); } }
    else if (/^https:\/\//.test(b.cover || "")) cover_url = b.cover;
    const p = { kind, catalog_id: b.catId || null, source_key: sourceKey ?? b.key ?? "", title: b.title, authors: b.authors || [], pages: b.pages || 0,
      year: b.year || "", isbn: b.isbn || "", lang: b.lang || (b.src === "manual" ? "sk" : ""), cover_path, cover_url, note };
    const { data, error } = await sb.rpc("suggest_book", { p });
    if (error) { console.warn(error); return sqlMissing(error) ? "missing" : "error"; }
    return data;
  } catch (e) { console.warn(e); return "error"; }
}
// dialóg: opraviť údaje knihy (u mňa hneď, ostatným po schválení)
function openSuggest(id) {
  const b = book(id); if (!b) return;
  const d = $("#miniDlg");
  let cover = b.cover || "";
  const kind = b.catId || (b.src && b.src !== "manual") ? "fix" : "new";
  d.innerHTML = `
    <form method="dialog" class="sheet-head"><h2>Opraviť údaje knihy</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body" id="sugForm">
      <p class="muted" style="margin:0 0 12px">U teba sa zmena prejaví hneď. Do spoločnej databázy ju pošlem ako návrh, ostatným sa ukáže po schválení.</p>
      <div class="sug-edit">
        <div class="sug-cover">${coverHTML({ ...b, cover })}<button type="button" class="btn ghost small" id="sugCov">${CAM}Iná fotka</button></div>
        <div class="grid2" style="margin:0">
          <label style="grid-column:1/-1">Názov<input name="title" required maxlength="300" value="${esc(b.title)}"></label>
          <label style="grid-column:1/-1">Autor (viacerí oddelení čiarkou)<input name="authors" value="${esc((b.authors || []).join(", "))}"></label>
          <label>Počet strán<input name="pages" type="number" min="0" max="20000" inputmode="numeric" value="${b.pages || ""}"></label>
          <label>Rok vydania<input name="year" inputmode="numeric" maxlength="4" value="${esc(b.year || "")}"></label>
          <label style="grid-column:1/-1">ISBN<input name="isbn" inputmode="numeric" value="${esc(b.isbn || "")}"></label>
          <label style="grid-column:1/-1">Poznámka pre správkyňu (nepovinné)<input name="note" maxlength="500" placeholder="napr. obálka je zo slovenského vydania"></label>
        </div>
      </div>
      <p class="hint warn" id="sugErr" role="alert"></p>
      <button class="btn" style="width:100%;margin-top:6px">Uložiť a poslať na schválenie</button>
    </form>`;
  $("#sugCov", d).onclick = () => openPhoto({ kind: "cover", title: b.title, onSave: (p) => { cover = p.src; $(".sug-cover .cover", d).outerHTML = coverHTML({ ...b, cover }); } });
  $("#sugForm", d).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), btn = $("button.btn", e.target);
    const isbn = cleanIsbn(f.get("isbn"));
    if (isbn && !isIsbn(isbn)) { $("#sugErr", d).textContent = "ISBN nevyzerá správne (10 alebo 13 číslic)."; return; }
    Object.assign(b, { title: String(f.get("title")).trim() || b.title, authors: String(f.get("authors") || "").split(",").map((s) => s.trim()).filter(Boolean),
      pages: Math.max(0, Math.min(20000, Math.round(+f.get("pages") || 0))), year: String(f.get("year") || "").replace(/\D/g, "").slice(0, 4), isbn, cover });
    save(); render(); if ($("#bookDlg").open && openId === b.id) openBook(b.id);
    btn.disabled = true;
    const r = await sendSuggestion(b, { kind, note: String(f.get("note") || "").trim() });
    btn.disabled = false;
    if (r === "ok" || r === "updated") { d.close(); toast("Uložené. Návrh čaká na schválenie."); if (isAdmin) loadAdminCount(); }
    else $("#sugErr", d).textContent = suggestError(r);
  };
  d.showModal();
}
async function loadAdmin() {
  isAdmin = false;
  if (!canSuggest()) return;
  try {
    const { data, error } = await sb.rpc("is_admin");
    isAdmin = !error && data === true;
  } catch { isAdmin = false; }
  if (isAdmin) { await loadAdminCount(); await loadAdminSafety(); }
}
async function loadAdminCount() {
  try {
    const { data, error } = await sb.rpc("admin_suggestions");
    if (!error) { adminSugs = data || []; adminPending = adminSugs.length; }
  } catch (e) { console.warn(e); }
  if (route() === "domov" || route() === "navrhy") render();
}

/* ---------- obrazovka pre administrátorku: #navrhy ---------- */
let adminSugs = [], adminTab = "navrhy", adminQ = "", adminBooks = null;
const LANG_OPTS = [["", "—"], ["sk", "slovenčina"], ["cs", "čeština"], ["en", "angličtina"], ["de", "nemčina"], ["pl", "poľština"], ["hu", "maďarčina"], ["other", "iný"]];
const sugDiff = (a, b) => (String(a ?? "") !== String(b ?? "") ? " changed" : "");
function bookFields(x, cur) {
  cur = cur || {};
  const au = (x.authors || []).join(", ");
  return `<div class="grid2" style="margin:0">
    <label style="grid-column:1/-1" class="${sugDiff(x.title, cur.title ?? x.title)}">Názov<input name="title" required maxlength="300" value="${esc(x.title)}"></label>
    <label style="grid-column:1/-1" class="${sugDiff(au, cur.authors ? cur.authors.join(", ") : au)}">Autor<input name="authors" value="${esc(au)}"></label>
    <label class="${sugDiff(x.pages || "", cur.pages ?? (x.pages || ""))}">Počet strán<input name="pages" type="number" min="0" max="20000" value="${x.pages || ""}"></label>
    <label class="${sugDiff(x.year, cur.year ?? x.year)}">Rok<input name="year" maxlength="4" value="${esc(x.year || "")}"></label>
    <label class="${sugDiff(x.isbn, cur.isbn ?? x.isbn)}">ISBN<input name="isbn" value="${esc(x.isbn || "")}"></label>
    <label>Jazyk<select name="lang">${LANG_OPTS.map(([k, v]) => `<option value="${k}" ${k === (x.lang || "") ? "selected" : ""}>${v}</option>`).join("")}</select></label>
  </div>`;
}
const formBook = (form) => { const f = new FormData(form); return { title: String(f.get("title") || "").trim(), authors: String(f.get("authors") || "").split(",").map((s) => s.trim()).filter(Boolean), pages: +f.get("pages") || 0, year: String(f.get("year") || ""), isbn: cleanIsbn(f.get("isbn")), lang: String(f.get("lang") || "") }; };
const sugWhen = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("sk-SK", { day: "numeric", month: "numeric", year: "numeric" }); };
function sugCard(s) {
  const cur = s.current;
  return `<article class="card sug" data-sug="${s.id}">
    <header class="sug-head"><span class="chip">${s.kind === "fix" ? "Oprava údajov" : "Nová kniha"}</span>
      <span class="muted">Návrh od: ${esc(s.by_name || s.by_email || "neznáme")}${s.by_name && s.by_email ? ` (${esc(s.by_email)})` : ""} · ${sugWhen(s.created_at)}</span></header>
    ${s.note ? `<p class="sug-note">„${esc(s.note)}“</p>` : ""}
    ${cur ? `<p class="hint">Teraz v databáze: <b>${esc(cur.title)}</b>, ${esc((cur.authors || []).join(", ") || "bez autora")}${cur.pages ? ", " + nStran(cur.pages) : ""}${cur.isbn ? ", ISBN " + esc(cur.isbn) : ""}. Zmenené polia sú zvýraznené.</p>` : ""}
    ${s.same_isbn ? `<p class="hint warn">Kniha s týmto ISBN už v databáze je. Schválením ju aktualizuješ, duplikát nevznikne.</p>` : ""}
    <form class="sug-edit">
      <div class="sug-cover"><div class="sug-img" data-cov>${coverHTML({ title: s.title, authors: s.authors, cover: s.cover_url })}</div>
        <label class="switch sug-use" ${s.cover_path || s.cover_url ? "" : "hidden"}><span>Použiť túto obálku</span><input type="checkbox" name="useCover" checked></label>
        <button type="button" class="btn ghost small" data-own>${CAM}Iná fotka</button></div>
      <div>${bookFields(s, cur)}
        <div class="row" style="margin-top:12px"><button class="btn" data-approve>Schváliť</button><button type="button" class="btn ghost" data-reject>Zamietnuť</button></div>
        <p class="hint warn" data-err role="alert"></p></div>
    </form>
  </article>`;
}
function catRow(b) {
  return `<article class="card sug" data-cat="${b.id}"><form class="sug-edit">
    <div class="sug-cover"><div class="sug-img" data-cov>${coverHTML({ title: b.title, authors: b.authors, cover: b.cover_url })}</div>
      <button type="button" class="btn ghost small" data-own>${CAM}Iná fotka</button>
      ${b.cover_url ? `<label class="switch sug-use"><span>Bez obálky</span><input type="checkbox" name="noCover"></label>` : ""}</div>
    <div>${bookFields(b)}
      <div class="row" style="margin-top:12px"><button class="btn" data-catsave>Uložiť zmeny</button><button type="button" class="btn danger small" data-catdel>Zmazať z databázy</button></div>
      <p class="hint warn" data-err role="alert"></p></div>
  </form></article>`;
}
async function publicCover(blob) {
  const path = `${Date.now().toString(36)}-${uid()}.jpg`;
  const { error } = await sb.storage.from("obalky").upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
  if (error) throw error;
  return sb.storage.from("obalky").getPublicUrl(path).data.publicUrl;
}
function renderAdmin() {
  const main = $("#main");
  if (!isAdmin) { main.innerHTML = `<section class="section"><h1>Návrhy kníh</h1><div class="empty"><h3>Sem má prístup len správkyňa databázy</h3></div></section>`; return; }
  main.innerHTML = `<section class="section admin">
    <h1>Správa appky</h1>
    <p class="muted">${adminTab === "nahlasenia" ? "Texty, ktoré niekto nahlásil. Vidíš len nahlásený text, nie celý rozhovor." : adminTab === "zalohy" ? "Zálohy všetkých knižníc." : "Knihy a opravy, ktoré poslali ostatní. Ostatným sa zobrazia vo vyhľadávaní až po schválení. Pred schválením môžeš údaje opraviť."}</p>
    <div class="lang-filter" role="group" aria-label="Zobraziť">
      <button type="button" data-atab="navrhy" aria-pressed="${adminTab === "navrhy"}">Čakajú na schválenie <span>${adminSugs.length}</span></button>
      <button type="button" data-atab="kniznica" aria-pressed="${adminTab === "kniznica"}">Schválené knihy</button>
      ${safetyOn ? `<button type="button" data-atab="nahlasenia" aria-pressed="${adminTab === "nahlasenia"}">Nahlásenia <span>${adminOpenReports}</span></button>
      <button type="button" data-atab="zalohy" aria-pressed="${adminTab === "zalohy"}">Zálohy</button>` : ""}
    </div>
    <div id="adminBody">${adminTab === "nahlasenia" ? adminReportsHTML() : adminTab === "zalohy" ? adminBackupHTML() : adminTab === "navrhy"
      ? (adminSugs.length ? adminSugs.map(sugCard).join("") : `<div class="empty"><h3>Všetko vybavené</h3><p>Nový návrh sa tu objaví, keď niekto pridá knihu ručne alebo opraví jej údaje.</p></div>`)
      : `<div class="search-row" role="search"><label for="aq" class="sr">Hľadať v databáze</label><input id="aq" type="search" placeholder="Názov, autor alebo ISBN…" value="${esc(adminQ)}"></div>
         <div id="catList">${adminBooks ? (adminBooks.length ? adminBooks.map(catRow).join("") : `<div class="empty"><h3>Nič sa nenašlo</h3></div>`) : '<div class="skeleton"></div>'}</div>`}</div>
  </section>`;
  $$("[data-atab]", main).forEach((x) => (x.onclick = () => { adminTab = x.dataset.atab; renderAdmin(); if (adminTab === "kniznica" && !adminBooks) loadAdminBooks(); }));
  const aq = $("#aq", main);
  if (aq) { let t; aq.oninput = () => { clearTimeout(t); t = setTimeout(() => { adminQ = aq.value; loadAdminBooks(); }, 350); }; }
  // náhľady navrhnutých fotiek zo súkromného úložiska
  adminSugs.forEach(async (s) => {
    if (!s.cover_path) return;
    try {
      const { data } = await sb.storage.from("navrhy-obalok").createSignedUrl(s.cover_path, 3600);
      const box = $(`[data-sug="${s.id}"] [data-cov]`, main);
      if (data && box) box.innerHTML = coverHTML({ title: s.title, authors: s.authors, cover: data.signedUrl });
    } catch (e) { console.warn(e); }
  });
  $$(".sug-edit", main).forEach(bindAdminForm);
  bindAdminSafety(main);
}
function bindAdminForm(form) {
  const card = form.closest("[data-sug], [data-cat]");
  let own = null;
  $("[data-own]", form).onclick = () => openPhoto({ kind: "cover", onSave: (p) => {
    own = p.src; $("[data-cov]", form).innerHTML = coverHTML({ title: "", cover: own });
    const u = $("[name=useCover]", form); if (u) { u.checked = true; u.closest("label").hidden = false; }
  } });
  const err = $("[data-err]", form);
  const busy = (on) => $$("button", form).forEach((x) => (x.disabled = on));
  if (card.dataset.sug) {
    const s = adminSugs.find((x) => String(x.id) === card.dataset.sug);
    const done = (msg) => {
      adminSugs = adminSugs.filter((x) => x !== s); adminPending = adminSugs.length; adminBooks = null;
      if (s.cover_path) sb.storage.from("navrhy-obalok").remove([s.cover_path]).catch(() => {});
      renderAdmin(); toast(msg);
    };
    form.onsubmit = async (e) => {
      e.preventDefault(); err.textContent = "";
      const bk = formBook(form);
      if (!bk.title) { err.textContent = "Chýba názov."; return; }
      if (bk.isbn && !isIsbn(bk.isbn)) { err.textContent = "ISBN nevyzerá správne."; return; }
      busy(true);
      try {
        const use = $("[name=useCover]", form);
        bk.cover_url = "";
        if (own) bk.cover_url = await publicCover(await imageBlob(own));
        else if (use && use.checked && s.cover_path) {
          const { data, error } = await sb.storage.from("navrhy-obalok").download(s.cover_path);
          if (error) throw error;
          bk.cover_url = await publicCover(data);
        } else if (use && use.checked) bk.cover_url = s.cover_url || "";
        const { data, error } = await sb.rpc("admin_review", { p_id: s.id, p_approve: true, p_book: bk });
        if (error) throw error;
        if (data && data.result === "approved") done(`„${bk.title}“ je v databáze.`);
        else { err.textContent = data && data.result === "not_found" ? "Tento návrh už niekto vybavil." : "Nepodarilo sa schváliť."; busy(false); }
      } catch (e2) { console.warn(e2); err.textContent = "Nepodarilo sa schváliť: " + (e2.message || e2); busy(false); }
    };
    $("[data-reject]", form).onclick = async () => {
      busy(true);
      const { error } = await sb.rpc("admin_review", { p_id: s.id, p_approve: false, p_book: {} });
      if (error) { err.textContent = "Nepodarilo sa zamietnuť."; busy(false); return; }
      done("Návrh zamietnutý.");
    };
  } else {
    const id = +card.dataset.cat, b = (adminBooks || []).find((x) => x.id === id);
    form.onsubmit = async (e) => {
      e.preventDefault(); err.textContent = "";
      const bk = formBook(form);
      if (!bk.title) { err.textContent = "Chýba názov."; return; }
      if (bk.isbn && !isIsbn(bk.isbn)) { err.textContent = "ISBN nevyzerá správne."; return; }
      busy(true);
      try {
        const no = $("[name=noCover]", form);
        bk.cover_url = own ? await publicCover(await imageBlob(own)) : no && no.checked ? "" : b.cover_url;
        const { error } = await sb.rpc("admin_save_book", { p_id: id, p_book: bk });
        if (error) throw error;
        Object.assign(b, bk); toast("Uložené."); renderAdmin();
      } catch (e2) { console.warn(e2); err.textContent = "Nepodarilo sa uložiť."; busy(false); }
    };
    const del = $("[data-catdel]", form);
    del.onclick = async () => {
      if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "Naozaj zmazať?"; return; }
      busy(true);
      const { error } = await sb.rpc("admin_delete_book", { p_id: id });
      if (error) { err.textContent = "Nepodarilo sa zmazať."; busy(false); return; }
      adminBooks = adminBooks.filter((x) => x.id !== id); renderAdmin(); toast(`„${b.title}“ zmazaná z databázy.`);
    };
  }
}
async function loadAdminBooks() {
  try {
    const { data, error } = await sb.rpc("admin_catalog", { q: adminQ });
    adminBooks = error ? [] : data || [];
  } catch { adminBooks = []; }
  if (route() !== "navrhy" || adminTab !== "kniznica") return;
  const list = $("#catList");
  if (list) { list.innerHTML = adminBooks.length ? adminBooks.map(catRow).join("") : `<div class="empty"><h3>Nič sa nenašlo</h3></div>`; $$(".sug-edit", list).forEach(bindAdminForm); }
}

/* ---------- bezpečie: nahlasovanie, blokovanie, zmazanie účtu, zálohy (spustenie.sql) ---------- */
let safetyOn = false;           // je spustený spustenie.sql?
let mutedWhy = null, blocks = [], reports = [];
let chatReporting = false;
let adminReps = [], adminOpenReports = 0, backupInfo = null;
const REPORT_REASONS = { harassment: "Obťažovanie alebo urážky", threat: "Vyhrážky alebo nenávisť", sexual: "Sexuálny obsah", spam: "Spam alebo podvod", illegal: "Niečo nezákonné", other: "Iný dôvod" };
const REPORT_KIND = { message: "Správa v chate", note: "Odkaz v knižnici", rec: "Text pri odporúčaní" };
const MUTED_MSG = "Písanie ostatným máš pozastavené. Dôvod nájdeš na Domove.";
const isMuted = (e) => /zalozka_muted/.test(String((e && e.message) || ""));
const OFFLINE_MSG = "Nepodarilo sa spojiť so serverom. Skús znova.";

async function loadSafety() {
  if (store !== CloudStore || !user) return;
  try {
    const [m, b, r] = await Promise.all([sb.rpc("my_mute"), sb.rpc("my_blocks"), sb.rpc("my_reports")]);
    if (m.error || b.error || r.error) throw m.error || b.error || r.error;
    safetyOn = true; mutedWhy = m.data ?? null; blocks = b.data || []; reports = r.data || [];
    if (state.settings.onboarded && (route() === "priatelia" || route() === "kniznica" || (route() === "domov" && (mutedWhy !== null || inbox.length || notes.length))) && !document.querySelector("#main :focus") && !document.body.classList.contains("dragging")) render();
  } catch (e) { if (!fnMissing(e)) console.warn("Bezpečie sa nenačítalo", e); }
}
function mutedHTML() {
  return mutedWhy === null ? "" : `<section class="section"><div class="card admin-note"><b>Písanie ostatným máš pozastavené</b><span>${esc(mutedWhy)}</span><span class="muted">Knihy, police aj štatistiky fungujú ďalej. Ak nesúhlasíš, <a href="sukromie.html#kontakt" target="_blank" rel="noopener">napíš nám</a>.</span></div></section>`;
}
const reportResult = (r) => (r.status !== "done" ? "čaká na kontrolu" : r.action === "none" ? `skontrolované, text ostal${r.reply ? ": " + r.reply : ""}` : r.action === "mute" ? "text zmazaný, písanie pozastavené" : "text zmazaný");
function safetyListHTML() {
  if (!blocks.length && !reports.length) return "";
  return `<details class="safety-list"><summary>Zablokované a nahlásenia</summary>
    ${blocks.length ? `<ul>${blocks.map((b) => `<li><span>${esc(b.name || "Bez mena")}</span><button type="button" class="btn quiet small" data-unblock="${esc(b.blocked)}">Odblokovať</button></li>`).join("")}</ul>` : ""}
    ${reports.length ? `<ul>${reports.map((r) => `<li><span>${REPORT_KIND[r.kind] || "Text"} „${esc(clip(r.body, 60))}“<br><small class="muted">${esc(reportResult(r))}</small></span></li>`).join("")}</ul>` : ""}</details>`;
}

function setChatReporting(on) {
  chatReporting = on;
  const btn = $("#chatReport"), hint = $("#chatReportHint"); if (!btn) return;
  btn.setAttribute("aria-pressed", String(on)); btn.textContent = on ? "Hotovo" : "Nahlásiť";
  const any = ((chatMsgs[chatWith] || {}).list || []).some((m) => m.sender !== user.id);
  hint.textContent = any ? "Vyber správu, ktorú chceš nahlásiť. Správkyňa uvidí len tú jednu." : "Zatiaľ ti tu nič neprišlo, nie je čo nahlásiť.";
  hint.hidden = !on; paintChat(false);
}
function openReport(kind, id) {
  const src = kind === "message" ? Object.values(chatMsgs).flatMap((b) => b.list).find((m) => String(m.id) === id)
    : kind === "note" ? noteById(id) : inbox.find((r) => String(r.id) === id);
  if (!src) return;
  const who = kind === "message" ? src.sender : kind === "note" ? src.author : src.from_user;
  const d = $("#miniDlg");
  d.setAttribute("aria-label", "Nahlásiť");
  d.innerHTML = `<form method="dialog" class="sheet-head"><h2>Nahlásiť</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body report-form" id="repForm">
      <blockquote class="rep-text">${esc(clip(src.body || src.note || "Odporúčanie knihy", 300))}</blockquote>
      <fieldset><legend>Čo je zle?</legend>${Object.entries(REPORT_REASONS).map(([k, v]) => `<label class="agree"><input type="radio" name="reason" value="${k}" required><span>${v}</span></label>`).join("")}</fieldset>
      <label>Chceš niečo dodať? (nepovinné)<textarea name="note" maxlength="500" rows="2"></textarea></label>
      ${who ? `<label class="agree"><input type="checkbox" name="block"><span>Zároveň zablokovať, kto to napísal<br><small class="muted">Zmizne z tvojich priateľov a už ti nenapíše. Nedozvie sa o tom.</small></span></label>` : ""}
      <p class="hint">Správkyňa uvidí tento text, tvoje meno a dôvod. Druhej strane nič nepríde.</p>
      <button class="btn" style="width:100%">Poslať nahlásenie</button><p class="hint warn" role="alert" id="repMsg"></p>
    </form>`;
  d.showModal();
  $("#repForm", d).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), msg = $("#repMsg", d), btn = e.target.querySelector("button");
    btn.disabled = true; msg.textContent = "";
    try {
      const { data, error } = await sb.rpc("report_content", { p_kind: kind, p_id: +id, p_reason: f.get("reason"), p_note: String(f.get("note") || "") });
      if (error) throw error;
      if (data !== "ok" && data !== "already") { msg.textContent = { too_many: "Na dnes je nahlásení dosť. Skús zajtra.", not_found: "Tento text už neexistuje." }[data] || "Nahlásenie sa nepodarilo poslať."; btn.disabled = false; return; }
      let blocked = false;
      if (who && f.get("block")) blocked = await doBlock(who);
      d.close();
      if (chatReporting) setChatReporting(false);
      toast(who && f.get("block") && !blocked ? "Nahlásené, ale zablokovať sa nepodarilo. Skús to na karte medzi priateľmi." : data === "already" ? "Toto je už nahlásené, čaká na kontrolu." : blocked ? "Nahlásené a zablokované." : "Ďakujem, nahlásenie skontroluje správkyňa.");
      loadSafety();
    } catch (err) { console.error(err); msg.textContent = OFFLINE_MSG; btn.disabled = false; }
  };
}
async function doBlock(who) {
  try {
    const { data, error } = await sb.rpc("block_user", { p_user: who });
    if (error || data !== "ok") throw error || data;
  } catch (e) { console.error(e); return false; }
  friendsList = friendsList.filter((f) => f.friend !== who); delete friendBooks[who]; delete chats[who];
  inbox = inbox.filter((r) => r.from_user !== who);
  if (chatWith === who && $("#chatDlg").open) $("#chatDlg").close();
  updateFriendsBadge();
  await loadSafety(); render();
  return true;
}
async function blockUser(who, btn) {
  if (!btn.dataset.sure) { btn.dataset.sure = "1"; btn.textContent = "Naozaj zablokovať?"; btn.classList.add("danger"); return; }
  btn.disabled = true;
  if (await doBlock(who)) { if ($("#bookDlg").open) $("#bookDlg").close(); toast("Zablokované. Už ti nenapíše ani nepošle žiadosť."); }
  else { btn.disabled = false; toast(OFFLINE_MSG); }
}
async function unblockUser(who) {
  try {
    const { error } = await sb.rpc("unblock_user", { p_user: who });
    if (error) throw error;
    blocks = blocks.filter((b) => b.blocked !== who); render(); toast("Odblokované. Ak chcete byť znova priatelia, pošli novú žiadosť.");
  } catch (e) { console.error(e); toast(OFFLINE_MSG); }
}

/* odhlásenie a zmazanie účtu: knihy nenechať v prehliadači ďalšiemu človeku */
function clearLocal() {
  clearTimeout(saveTimer);
  [LS_KEY, OWNER_KEY, REC_KEY, DEMO_KEY, TAB_KEY, RESCUE_KEY, LOOK_KEY].forEach((k) => localStorage.removeItem(k));
}
async function logout(btn) {
  btn.disabled = true;
  leaving = true; LocalStore.save(state); unsaved = true;
  if (syncing) await syncing;
  if (!(await pushCloud())) {
    leaving = false; btn.disabled = false;
    toast("Posledné zmeny sa nepodarilo uložiť. Skontroluj internet a odhlás sa znova."); return;
  }
  ready = false;
  clearLocal();
  await sb.auth.signOut({ scope: "local" });
  location.reload();
}
async function removeMyFiles() {
  const box = sb.storage.from("navrhy-obalok");
  for (let i = 0; i < 50; i++) {
    const { data, error } = await box.list(user.id, { limit: 100 });
    if (error) throw error;
    if (!data || !data.length) return;
    const r = await box.remove(data.map((f) => `${user.id}/${f.name}`));
    if (r.error) throw r.error;
  }
}
function openDeleteAccount() {
  const d = $("#miniDlg"), email = user.email;
  // účet len cez Google heslo nemá: potvrdí sa napísaním slova
  const provs = (user.app_metadata || {}).providers || [], noPw = provs.length > 0 && !provs.includes("email");
  $("#setDlg").close();
  d.setAttribute("aria-label", "Zmazať účet");
  d.innerHTML = `<form method="dialog" class="sheet-head"><h2>Zmazať účet</h2><button class="icon-btn" value="close" aria-label="Zavrieť">✕</button></form>
    <form class="sheet-body report-form" id="delForm">
      <p>Natrvalo sa zmaže <b>${nKnih(state.books.length)}</b>, poznámky, citáty, kredity, dekorácie, priatelia aj správy. Správy zmiznú aj ľuďom, ktorým prišli. <b>Vrátiť sa to nedá.</b></p>
      <p class="hint">Ak si knihy chceš nechať, najprv si ich stiahni v Nastavenia → Záloha.</p>
      <input type="email" value="${esc(email)}" autocomplete="username" hidden>
      ${noPw ? `<label>Na potvrdenie napíš ZMAZAŤ<input name="word" autocomplete="off" autocapitalize="characters" required></label>` : `<label>Potvrď heslom<input type="password" name="pw" autocomplete="current-password" required></label>`}
      <button class="btn danger" style="width:100%">Natrvalo zmazať účet</button><p class="hint warn" role="alert" id="delMsg"></p>
    </form>`;
  d.showModal();
  $("#delForm", d).onsubmit = async (e) => {
    e.preventDefault();
    const msg = $("#delMsg", d), btn = e.target.querySelector("button");
    btn.disabled = true; msg.textContent = "Chvíľku…";
    try {
      const f = new FormData(e.target);
      if (noPw && fold(String(f.get("word")).trim()) !== "zmazat") { msg.textContent = "Napíš presne slovo ZMAZAŤ."; btn.disabled = false; return; }
      const { error: bad } = noPw ? {} : await sb.auth.signInWithPassword({ email, password: String(f.get("pw")) });
      if (bad) { msg.textContent = /Invalid login/i.test(bad.message) ? "Nesprávne heslo." : OFFLINE_MSG; btn.disabled = false; return; }
      clearTimeout(saveTimer);
      await removeMyFiles();
      const { data, error } = await sb.rpc("delete_my_account");
      if (error) throw error;
      if (data !== "ok") { msg.textContent = data === "admin" ? "Účet správkyne sa odtiaľto zmazať nedá, appka by ostala bez správy." : "Účet sa nepodarilo zmazať. Skús to znova."; btn.disabled = false; return; }
    } catch (err) { console.error(err); msg.textContent = "Účet sa nepodarilo zmazať. Skontroluj internet a skús to znova."; btn.disabled = false; return; }
    clearLocal(); ready = false; store = LocalStore; state = defaults();
    clearInterval(chatPoll);
    try { await sb.auth.signOut({ scope: "local" }); } catch { /* účet už neexistuje */ }
    d.close(); document.body.classList.add("bare"); document.body.classList.remove("cloud"); applyTheme();
    $("#main").innerHTML = `<div class="empty" style="margin-top:10vh"><h1>Účet je zmazaný</h1><p>Tvoje knihy a údaje sú preč. Ďakujeme za spoločné čítanie.</p><button class="btn" id="byeBtn">Na úvod</button></div>`;
    $("#byeBtn").onclick = () => { location.hash = ""; location.reload(); };
  };
}

/* staršie verzie knižnice, ktoré sa odkladajú samy */
async function loadOldVersions(d) {
  const box = $("#oldVers", d);
  box.innerHTML = `<p class="hint">Hľadám staršie verzie…</p>`;
  try {
    const { data, error } = await sb.rpc("my_backups");
    if (error) throw error;
    const when = (iso) => new Date(iso).toLocaleString("sk-SK", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    box.innerHTML = (data || []).length ? `<p class="hint">Teraz máš ${nKnih(state.books.length)}. Knižnica sa odkladá každú noc, keď sa v nej niečo zmení.</p><ul>${data.map((b) => `<li><span>${when(b.data_at)}<br><small class="muted">${nKnih(b.books)}</small></span><button class="btn ghost small" data-ver="${b.id}">Vrátiť</button></li>`).join("")}</ul>`
      : `<p class="hint">Zatiaľ tu nič nie je. Prvá verzia sa odloží dnes v noci.</p>`;
    $$("[data-ver]", box).forEach((bt) => (bt.onclick = async () => {
      bt.disabled = true;
      try {
        const r = await sb.rpc("my_backup", { p_id: +bt.dataset.ver });
        if (r.error || !r.data || !Array.isArray(r.data.books)) throw r.error || "empty";
        const prev = JSON.parse(JSON.stringify(state));
        state = { ...defaults(), ...r.data, settings: { ...defaults().settings, ...(r.data.settings || {}) } };
        if (credits && !credits.missing) syncInventory();
        save(); applyTheme(); render(); d.close();
        toast(`Vrátená staršia verzia, ${nKnih(state.books.length)}.`, { label: "Späť", fn: () => { state = prev; save(); applyTheme(); render(); } });
      } catch (e) { console.error(e); bt.disabled = false; toast(OFFLINE_MSG); }
    }));
  } catch (e) { console.error(e); box.innerHTML = `<p class="hint">${OFFLINE_MSG}</p>`; }
}

/* správkyňa: nahlásenia a zálohy */
async function loadAdminSafety() {
  if (!isAdmin || !safetyOn) return;
  try {
    const [r, b] = await Promise.all([sb.rpc("admin_reports"), sb.rpc("admin_backup_status")]);
    if (!r.error) { adminReps = r.data || []; adminOpenReports = adminReps.filter((x) => x.status === "open").length; }
    if (!b.error) backupInfo = b.data;
  } catch (e) { console.warn(e); }
  if (route() === "domov" || route() === "navrhy") render();
}
const daysAgo = (iso) => (iso ? Math.floor((Date.now() - new Date(iso)) / 864e5) : Infinity);
const agoText = (iso) => { const n = daysAgo(iso); return n === Infinity ? "ešte nikdy" : n < 1 ? "za posledných 24 hodín" : `pred ${n} ${n === 1 ? "dňom" : "dňami"}`; };
const adminNote = (tab, title, text) => `<section class="section"><a class="card admin-note" href="#navrhy" data-admintab="${tab}"><b>${title}</b><span class="muted">${text}</span></a></section>`;
function adminNotesHTML() {
  if (!isAdmin || !safetyOn) return "";
  const n = adminOpenReports;
  return (n ? adminNote("nahlasenia", n === 1 ? "1 nahlásenie čaká na kontrolu" : n < 5 ? `${n} nahlásenia čakajú na kontrolu` : `${n} nahlásení čaká na kontrolu`, "Niekto nahlásil správu alebo odkaz.") : "");
}
// pripomienky k zálohám patria do nastavení, nie na Domov
function backupNoteHTML() {
  if (!isAdmin || !safetyOn || !backupInfo) return "";
  const note = (title, text) => `<a class="card admin-note set-note" href="#navrhy" data-admintab="zalohy" data-closeset><b>${title}</b><span class="muted">${text}</span></a>`;
  return (backupInfo && daysAgo(backupInfo.nightly_at) > 2 ? note("Nočné zálohy nebežia", "Pozri, čo s tým.") : "")
    + (backupInfo && daysAgo(backupInfo.download_at) >= 7 ? note("Čas stiahnuť zálohu", "Raz za týždeň si ulož kópiu knižníc mimo Supabase.") : "");
}
document.addEventListener("click", (e) => { const a = e.target.closest("[data-admintab]"); if (a) adminTab = a.dataset.admintab; }, true);

function adminReportsHTML() {
  if (!adminReps.length) return `<div class="empty"><h3>Nič nahlásené</h3><p>Keď niekto nahlási správu alebo odkaz, objaví sa tu.</p></div>`;
  const who = (n, m) => (n || m ? `${esc(n || m)}${n && m ? ` (${esc(m)})` : ""}` : "zmazaný účet");
  return adminReps.map((r) => `<article class="card sug" data-rep="${r.id}">
    <header class="sug-head"><span class="chip">${REPORT_REASONS[r.reason] || "Iný dôvod"}</span><span class="muted">${REPORT_KIND[r.kind]} · nahlásené ${sugWhen(r.created_at)}</span></header>
    <blockquote class="rep-text">${esc(r.body) || "<i>bez textu</i>"}</blockquote>
    <p>Text napísal účet: <b>${who(r.reported_name, r.reported_email)}</b>${r.reports_total > 1 ? `, nahlásené ${r.reports_total}×` : ""}<br><span class="muted">Nahlásil účet: ${who(r.reporter_name, r.reporter_email)}</span></p>
    ${r.note ? `<p class="sug-note">„${esc(r.note)}“</p>` : ""}
    ${r.status === "open" ? `<form><label>Vysvetlenie<textarea name="reply" rows="2" maxlength="500" placeholder="Prečo tak rozhoduješ"></textarea></label>
      <p class="hint">Pri pozastavení ho uvidí, kto text napísal. Keď text necháš, uvidí ho, kto nahlásil.</p>
      <div class="row"><button type="button" class="btn ghost small" data-repact="none">Nechať tak</button><button type="button" class="btn small" data-repact="delete">Zmazať text</button><button type="button" class="btn danger small" data-repact="mute">Zmazať a pozastaviť písanie</button></div><p class="hint warn" data-err role="alert"></p></form>`
    : `<p class="hint">Vybavené: ${{ none: "text ostal", delete: "text zmazaný", mute: "text zmazaný, písanie pozastavené" }[r.action] || ""}${r.reply ? `. „${esc(r.reply)}“` : ""}</p>`}
    ${r.muted ? `<button type="button" class="btn ghost small" data-unmute="${esc(r.reported)}">Znova povoliť písanie</button>` : ""}
  </article>`).join("");
}
function adminBackupHTML() {
  const b = backupInfo;
  if (!b) return `<div class="empty"><h3>Stav záloh sa nepodarilo načítať</h3></div>`;
  const mb = Math.round(b.db_bytes / 1048576), late = daysAgo(b.nightly_at) > 2;
  return `<div class="card sug"><h3>Automaticky každú noc</h3>
      <p>Naposledy ${agoText(b.nightly_at)}. ${late ? "<b>Zálohovanie nebeží.</b> V Supabase otvor Database → Extensions, zapni <b>pg_cron</b> a znova spusti súbor spustenie.sql." : "Staršiu verziu si každý vráti v Nastavenia → Záloha."}</p>
      <p class="hint">Účtov: ${b.users}. Databáza zaberá ${mb} MB z 500 MB, ktoré sú zadarmo.</p></div>
    <div class="card sug"><h3>Kópia u teba</h3>
      <p>Naposledy stiahnutá ${agoText(b.download_at)}. Chráni pred tým, že by sa stratil celý projekt v Supabase, preto si ju stiahni raz za týždeň.</p>
      <p class="hint">V súbore sú e-maily, knihy, poznámky a citáty všetkých. Nikomu ho neposielaj, ulož ho len u seba a súbory staršie ako 30 dní maž. Súkromné správy a heslá v ňom nie sú.</p>
      <div class="row"><button type="button" class="btn" id="bkDown">Stiahnuť zálohu</button><label class="btn ghost">Obnoviť zo súboru<input type="file" accept="application/json,.json" id="bkUp" class="sr"></label></div>
      <p class="hint" id="bkMsg" role="status"></p></div>`;
}
function bindAdminSafety(main) {
  $$("[data-rep]", main).forEach((card) => {
    const err = $("[data-err]", card), id = +card.dataset.rep;
    $$("[data-repact]", card).forEach((bt) => (bt.onclick = async () => {
      const reply = $("[name=reply]", card).value.trim(), act = bt.dataset.repact;
      if (act === "mute" && !reply) { err.textContent = "Napíš dôvod, prečo je písanie pozastavené."; $("[name=reply]", card).focus(); return; }
      if (act !== "none" && !bt.dataset.sure) { bt.dataset.sure = "1"; bt.textContent = "Naozaj?"; return; }
      $$("button", card).forEach((x) => (x.disabled = true));
      const { data, error } = await sb.rpc("admin_resolve_report", { p_id: id, p_action: act, p_reply: reply });
      if (error || (data !== "ok" && data !== "not_found")) { err.textContent = data === "is_admin" ? "Správkyni sa písanie pozastaviť nedá." : "Nepodarilo sa uložiť. Skús znova."; $$("button", card).forEach((x) => (x.disabled = false)); return; }
      toast("Vybavené."); loadAdminSafety();
    }));
    const un = $("[data-unmute]", card);
    if (un) un.onclick = async () => { un.disabled = true; const { error } = await sb.rpc("admin_unmute", { p_user: un.dataset.unmute }); toast(error ? OFFLINE_MSG : "Písanie je znova povolené."); loadAdminSafety(); };
  });
  const down = $("#bkDown", main), up = $("#bkUp", main);
  if (down) down.onclick = async () => {
    down.disabled = true;
    try { await downloadBackup((t) => { $("#bkMsg").textContent = t; }); toast("Záloha je stiahnutá."); await loadAdminSafety(); }
    catch (e) { console.error(e); const m = $("#bkMsg"); if (m) m.textContent = "Zálohu sa nepodarilo stiahnuť. Skús znova."; down.disabled = false; }
  };
  if (up) up.onchange = () => {
    const f = up.files[0]; if (!f) return;
    const m = $("#bkMsg");
    m.innerHTML = `Obnoviť zo súboru ${esc(f.name)}? Doplnia sa len účty, ktoré teraz nemajú žiadne knihy, nič sa neprepíše. <button type="button" class="btn small" id="bkGo">Obnoviť</button>`;
    $("#bkGo").onclick = async () => {
      try { m.textContent = "Obnovujem…"; m.textContent = await restoreBackup(f, (t) => { m.textContent = t; }); }
      catch (e) { console.error(e); m.textContent = e === "format" ? "Toto nie je záloha celej appky." : "Obnova sa prerušila. Môžeš ju spustiť znova, nič sa nezdvojí."; }
      up.value = "";
    };
  };
}
async function downloadBackup(say) {
  const shared = await sb.rpc("admin_backup_shared");
  if (shared.error) throw shared.error;
  const users = [];
  for (let after = null; ;) {
    const { data, error } = await sb.rpc("admin_backup_users", { p_after: after, p_n: 10 });
    if (error) throw error;
    if (!data || !data.length) break;
    users.push(...data); after = data[data.length - 1].id;
    say(`Sťahujem… ${users.length} z ${backupInfo.users} účtov`);
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "zalozka-vsetko", version: 1, made_at: new Date().toISOString(), ...shared.data, users })], { type: "application/json" }));
  a.download = `moja-policka-vsetky-kniznice-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  const done = await sb.rpc("admin_backup_done"); if (done.error) throw done.error;
}
async function restoreBackup(file, say) {
  let d; try { d = JSON.parse(await file.text()); } catch { throw "format"; }
  if (d.app !== "zalozka-vsetko" || !Array.isArray(d.users)) throw "format";
  const n = { ok: 0, skipped: 0, no_account: 0 }; let failed = 0;
  for (const u of d.users) {
    const { data, error } = await sb.rpc("admin_restore_user", { p: u });
    if (error) { console.error(error); failed++; } else n[data] = (n[data] || 0) + 1;
    say(`Obnovujem… ${n.ok + n.skipped + n.no_account + failed} z ${d.users.length}`);
  }
  const { data: sh, error } = await sb.rpc("admin_restore_shared", { p: { catalog: d.catalog, friendships: d.friendships, blocks: d.blocks, users: d.users.map((u) => ({ id: u.id, email: u.email })) } });
  if (error) throw error;
  return `Hotovo. Obnovené knižnice: ${n.ok}. Bez zmeny (už majú knihy alebo boli prázdne): ${n.skipped}. Zatiaľ bez účtu: ${n.no_account}${failed ? `. Nepodarilo sa: ${failed}` : ""}. Doplnené knihy v databáze: ${sh.catalog}, priateľstvá: ${sh.friendships}.`;
}

/* ---------- ukážka bez účtu ---------- */
let demo = false;
const DEMO_TAB = "zalozka:ukazka-bezi"; // po obnovení stránky ukážka v tej istej karte pokračuje
const demoData = () => { try { const d = JSON.parse(localStorage.getItem(DEMO_KEY)); return d && Array.isArray(d.books) ? d : null; } catch { return null; } };
// ukážkové knihy majú demo: true a do účtu sa nikdy neprenesú
function demoState() {
  const ago = (n) => addDays(today(), -n);
  const b = (title, author, isbn, pages, shelf, x = {}) => ({ id: uid(), demo: true, key: "demo:" + isbn, src: "manual", title, authors: [author], cover: czCover(isbn), pages, year: "", isbn, categories: [],
    shelf, startDate: "", endDate: "", currentPage: shelf === "read" ? pages : 0, rating: 0, review: "", quotes: [], log: [], addedAt: Date.now(), ...x });
  const books = [
    b("Hobit", "J. R. R. Tolkien", "9788055606361", 228, "reading", { startDate: ago(4), currentPage: 96, log: [[4, 0, 22], [3, 22, 41], [2, 41, 70], [1, 70, 96]].map(([n, from, p]) => ({ d: ago(n), p, s: from })) }),
    b("1984", "George Orwell", "9788089465422", 397, "want"),
    b("Frankenstein", "Mary Shelley", "8022203068", 154, "want"),
    b("Pýcha a predsudok", "Jane Austen", "8080851638", 405, "read", { startDate: ago(40), endDate: ago(22), rating: 5, quotes: [{ id: uid(), text: "Všeobecne uznávaná pravda znie, že slobodný muž s pekným majetkom nevyhnutne potrebuje ženu.", page: 1 }] }),
    b("Malý princ", "Antoine de Saint-Exupéry", "9788074514265", 96, "read", { startDate: ago(60), endDate: ago(58), rating: 5 }),
    b("Alica v krajine zázrakov", "Lewis Carroll", "9788020616241", 77, "read", { startDate: ago(75), endDate: ago(71), rating: 4 }),
  ];
  const decor = [["svetielka", "reading"], ["aloe", "reading", 0], ["salka", "reading", 9], ["zarazka-mosadz", "want", 9], ["svietnik-mosadz", "read", 9]].map(([item, zone, pos]) => ({ id: uid(), item, zone, pos }));
  const d = defaults();
  return { ...d, books, decor, settings: { ...d.settings, onboarded: true } };
}
function startDemo() {
  const kept = demoData();
  demo = true; lsKey = DEMO_KEY; store = LocalStore;
  state = kept ? { ...defaults(), ...kept, settings: { ...defaults().settings, ...kept.settings, onboarded: true } } : demoState();
  try { sessionStorage.setItem(DEMO_TAB, "1"); } catch { /* bez úložiska ukážka po obnovení skončí */ }
  const bar = document.createElement("div");
  bar.className = "demo-bar"; bar.id = "demoBar"; bar.setAttribute("role", "note");
  bar.innerHTML = `<span><b>Toto je ukážka.</b> <span class="demo-more">Pokojne všetko skúšaj, natrvalo</span><span class="demo-less">Natrvalo</span> sa uloží až s účtom.</span><button type="button" class="btn small" data-demoout="signup">Vytvoriť účet</button>`;
  $("#main").before(bar);
  new ResizeObserver(([e]) => document.documentElement.style.setProperty("--topbar-h", Math.round(e.target.offsetHeight) + "px")).observe($(".topbar"));
  ready = true; save();
  applyTheme(); render(); scrollTo(0, 0);
  findCovers();
}
function endDemo() {
  if (!demo) return;
  demo = false; ready = false; lsKey = LS_KEY; state = defaults();
  try { sessionStorage.removeItem(DEMO_TAB); } catch { /* nič */ }
  $("#demoBar")?.remove();
  $$("dialog[open]").forEach((d) => d.close());
}

/* ---------- auth screen ---------- */
/* ukážka zariadenej poličky pre nových návštevníkov (len na pozretie) */
const DEMO_SHELF = [
  ["deco", "aloe"],
  ["book", "Pýcha a predsudok", "Austen", 44, 0.94, "#5b1a1e", "#f0dcae", 0],
  ["book", "Hobit", "Tolkien", 38, 0.86, "#21402f", "#eadbb0", 1, true],
  ["book", "Malý princ", "Exupéry", 30, 0.8, "#1d2e4a", "#e9d8a6", 2],
  ["deco", "zarazka-mosadz"],
  ["deco", "svietnik-mosadz"],
];
function demoShelfHTML() {
  const items = DEMO_SHELF.map(([kind, ...a]) => {
    if (kind === "deco") { const it = DECOR[a[0]]; return `<div class="sb deco" style="--dh:${it.h};--da:${it.a}"><span class="sb-body deco-body" style="--src:url('${decorImg(a[0])}')"><img src="${decorImg(a[0])}" alt=""></span></div>`; }
    const [title, author, w, hf, bg, ink, v, reading] = a;
    return `<div class="sb" style="--hf:${hf}">${reading ? `<span class="bm"></span>` : ""}<span class="sb-body spine v${v}${spineCls(title, w, ink)}" style="--w:${w};--c:${bg};--ink:${ink};--af:${authorFit(author, w)}"><span class="sp-t"><span>${esc(title)}</span></span><span class="sp-a">${esc(author)}</span><span class="sp-logo"></span></span></div>`;
  }).join("");
  return `<figure class="demo-shelf">
      <div class="case view-spines" data-wood="dub" aria-hidden="true" inert>
        <div class="case-sec"><div class="books"><div class="deco-lights"></div>${items}</div></div>
      </div>
      <span class="demo-coin" aria-hidden="true"><span class="coin"></span>+24</span>
      <figcaption class="sr">Ukážka knižnice v Mojej poličke: tri knihy, rastlinka, zarážka a svietnik na drevenej poličke.</figcaption>
    </figure>`;
}

const agreeHTML = () => `<label class="agree"><input type="checkbox" name="agree" required><span>Mám aspoň 16 rokov a súhlasím s <a href="sukromie.html#pravidla" target="_blank" rel="noopener">pravidlami</a>. Čo sa deje s mojimi údajmi, je v <a href="sukromie.html" target="_blank" rel="noopener">zásadách ochrany údajov</a>.</span></label>`;
let looseNote = ""; // knihy zapísané v prehliadači ešte bez účtu
const G_FAIL = "Prihlásenie cez Google sa nepodarilo. Skús to znova.";
addEventListener("pageshow", (e) => { const b = $("#gBtn"); if (e.persisted && b) b.disabled = false; }); // späť z Google
function renderAuth(mode = "welcome", note = "") {
  localStorage.removeItem(LOOK_KEY); document.body.classList.remove("cloud");
  document.body.classList.add("bare");
  if (mode === "welcome") {
    $("#main").innerHTML = `
    <section class="welcome">
      <div class="card welcome-card">
        <div class="welcome-text">
          <p class="eyebrow">Čitateľský denník</p>
          <h1>Kniha za knihou si postavíš vlastnú knižnicu</h1>
          <p class="lead">Zapisuj si, čo čítaš, a za každú prečítanú stranu si postupne zariaďuj vlastnú knižnicu.</p>
          <ul class="welcome-points">
            <li>Za strany dostaneš kredity a kúpiš si za ne rastlinky, lampičky či sošky na poličku.</li>
            <li>Priatelia ti môžu poslať knižný tip priamo do appky.</li>
            <li>Nájdeš slovenské a české vydania, stačí aj naskenovať ISBN.</li>
          </ul>
          <div class="welcome-actions">
            <button class="btn" data-auth="signup">Vytvoriť účet</button>
            <button class="btn ghost" data-auth="login">Prihlásiť sa</button>
          </div>
          <button type="button" class="btn quiet demo-try" data-demo>${demoData() ? "Pokračovať v ukážke" : "Vyskúšať bez účtu"} →</button>
          ${looseNote ? `<p class="hint">${esc(looseNote)}</p>` : ""}
        </div>
        ${demoShelfHTML()}
      </div>
      <p class="welcome-foot"><a href="sukromie.html">Ochrana osobných údajov a pravidlá</a></p>
    </section>`;
    $$("[data-auth]").forEach((b) => (b.onclick = () => renderAuth(b.dataset.auth)));
    return;
  }
  $("#main").innerHTML = `
    <section class="auth">
      <div class="card">
        <h1>${mode === "login" ? "Vitaj späť" : mode === "signup" ? "Nový účet" : "Zabudnuté heslo"}</h1>
        <p class="muted">${mode === "reset" ? "Pošlem ti e-mail s odkazom na nové heslo." : "Tvoje knihy budú v bezpečí a uvidíš ich na každom zariadení."}</p>
        <div id="gBox" hidden></div>
        <form id="authForm" class="grid2" style="grid-template-columns:minmax(0,1fr)">
          <label>E-mail<input type="email" name="email" autocomplete="email" required></label>
          ${mode !== "reset" ? `<label>Heslo<input type="password" name="pw" autocomplete="${mode === "login" ? "current-password" : "new-password"}" minlength="6" required></label>` : ""}
          ${mode === "signup" ? agreeHTML() : ""}
          <button class="btn">${mode === "login" ? "Prihlásiť sa" : mode === "signup" ? "Vytvoriť účet" : "Poslať odkaz"}</button>
          <p class="hint" role="alert" id="authMsg">${esc(note)}</p>
        </form>
        <div class="row" style="justify-content:space-between;margin-top:8px">
          ${mode === "login" ? `<button class="btn quiet small" data-auth="signup">Nemám účet</button><button class="btn quiet small" data-auth="reset">Zabudnuté heslo</button>` : mode === "signup" ? `<button class="btn quiet small" data-auth="login">Už mám účet</button>` : `<button class="btn quiet small" data-auth="login">Späť na prihlásenie</button>`}
        </div>
        <button type="button" class="btn quiet small auth-back" data-demo>Najprv si to vyskúšam bez účtu</button>
        <button class="btn quiet small auth-back" data-auth="welcome">← Čo je Moja polička</button>
      </div>
    </section>`;
  $$("[data-auth]").forEach((b) => (b.onclick = () => renderAuth(b.dataset.auth)));
  if (mode !== "reset") googleReady.then((on) => {
    const box = $("#gBox"); if (!on || !box) return;
    box.innerHTML = (inAppBrowser ? `<p class="hint">Prihlásenie cez Google v tomto okne nefunguje. Otvor <b>${esc(location.host)}</b> v Safari alebo v Chrome.</p>`
      : `<button type="button" class="g-btn" id="gBtn"><svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Pokračovať cez Google</span></button>`)
      + `<p class="g-or"><span>alebo e-mailom</span></p>`;
    box.hidden = false;
    const b = $("#gBtn"); if (b) b.onclick = () => { b.disabled = true; googleLogin().catch((e) => { console.error(e); b.disabled = false; $("#authMsg").textContent = G_FAIL; }); };
  });
  $("#authForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), msg = $("#authMsg"), btn = e.target.querySelector("button");
    const email = String(f.get("email")).trim(), password = String(f.get("pw") || "");
    btn.disabled = true; msg.textContent = "Chvíľku…";
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split("#")[0], data: { terms_at: new Date().toISOString() } } });
        if (error) throw error;
        if (!data.session) { renderAuth("login", "Skontroluj e-mail a potvrď účet. Potom sa prihlás. Ak nič nepríde, tento e-mail už možno účet má, skús sa prihlásiť alebo si nastav nové heslo."); return; }
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] });
        if (error) throw error;
        renderAuth("login", "E-mail s odkazom je na ceste.");
        return;
      }
    } catch (err) {
      const m = String(err.message || err);
      msg.textContent = /Invalid login/i.test(m) ? "Nesprávny e-mail alebo heslo." + ($("#gBtn") ? " Ak máš účet cez Google, použi tlačidlo hore." : "") : /registered/i.test(m) ? "Tento e-mail už má účet. Prihlás sa." : /confirm/i.test(m) ? "Najprv potvrď e-mail (odkaz ti prišiel do schránky)." : /fetch|network/i.test(m) ? "Nepodarilo sa spojiť so serverom. Skontroluj internet a skús znova." : /rate limit/i.test(m) ? "Priveľa pokusov naraz. Skús to o chvíľu." : "Niečo sa pokazilo: " + m;
      btn.disabled = false;
    }
  };
}

/* ---------- global events ---------- */
document.addEventListener("click", async (e) => {
  const t = e.target.closest("button, a"); if (!t) return;
  const ds = t.dataset;
  if (ds.open) { e.preventDefault(); $("#addDlg").open && $("#addDlg").close(); openBook(ds.open); }
  else if (ds.demo !== undefined) startDemo();
  else if (ds.demoout) { endDemo(); applyTheme(); renderAuth(ds.demoout); scrollTo(0, 0); }
  else if (ds.recommend) openRecommend(ds.recommend);
  else if (ds.suggest) openSuggest(ds.suggest);
  else if (ds.spine) openSpine(ds.spine);
  else if (ds.covershot) openCoverPhoto(ds.covershot);
  else if (ds.inboxAdd) answerInbox(ds.inboxAdd, true);
  else if (ds.inboxNo) answerInbox(ds.inboxNo, false);
  else if (ds.freqYes) answerFriend(ds.freqYes, true);
  else if (ds.freqNo) answerFriend(ds.freqNo, false);
  else if (ds.friendOpen) openFriend(ds.friendOpen);
  else if (ds.vbook) openVisitBook(ds.vbook);
  else if (ds.leave) openLeave(ds.leave === "gift");
  else if (ds.noteplace) placeGift(ds.noteplace);
  else if (ds.noteseen) { seenNote(ds.noteseen); render(); }
  else if (ds.notedel) deleteNote(ds.notedel, t);
  else if (ds.report) openReport(...ds.report.split(":"));
  else if (ds.block) blockUser(ds.block, t);
  else if (ds.unblock) unblockUser(ds.unblock);
  else if (ds.chat) openChat(ds.chat);
  else if (ds.friendCancel) cancelFriend(ds.friendCancel);
  else if (ds.progress) openProgress(ds.progress);
  else if (ds.finish) finishBook(ds.finish);
  else if (ds.dnf) tossToBox(ds.dnf);
  else if (ds.undnf) returnFromBox(ds.undnf);
  else if (ds.act === "dnfbox") openDnfBox();
  else if (ds.pick !== undefined && ds.shelf === "read") askReadDate(t.closest(".result"), lastResults[+ds.pick]);
  else if (ds.pick !== undefined && ds.shelf) addBook(lastResults[+ds.pick], ds.shelf);
  else if (ds.shelftab) { libShelf = ds.shelftab; renderLibrary(); $(`[data-shelftab="${libShelf}"]`).focus(); }
  else if (ds.shelf && t.tagName === "A") { libShelf = ds.shelf; }
  else if (ds.setshelf) { const b = book(openId); setShelf(b, ds.setshelf); render(); openBook(b.id, ds.setshelf === "read" ? "#rateBlock [data-rate]" : null); }
  else if (ds.copy) { try { await navigator.clipboard.writeText(ds.copy); toast("Skopírované."); } catch { toast("Kopírovanie nepovolené."); } }
  else if (ds.delq) { const b = book(openId); const i = b.quotes.findIndex((q) => q.id === ds.delq); const [q] = b.quotes.splice(i, 1); save(); openBook(b.id); render(); toast("Citát zmazaný.", { label: "Späť", fn: () => { b.quotes.splice(i, 0, q); save(); openBook(b.id); render(); } }); }
  else if (ds.delbook) {
    const i = state.books.findIndex((b) => b.id === ds.delbook); const [b] = state.books.splice(i, 1);
    save(); $("#bookDlg").close(); render();
    toast(`„${b.title}“ odstránená.`, { label: "Späť", fn: () => { state.books.splice(i, 0, b); save(); render(); } });
  }
  else if (ds.chal) challengeAct(ds.chal, ds.chbook);
  else if (ds.act === "add") openAdd();
  else if (ds.act === "goodreads") { ["#addDlg", "#setDlg"].forEach((x) => $(x).open && $(x).close()); openGoodreads(); }
  else if (ds.act === "shop") openShop();
  else if (ds.act === "share") openShare("shelf");
  else if (ds.act === "share-year") openShare("year");
  else if (ds.act === "case-new") openCaseEdit("new");
  else if (ds.caseEdit) openCaseEdit(ds.caseEdit);
  else if (ds.deco) openDeco(ds.deco);
  else if (ds.buy) buyItem(ds.buy, t);
  else if (ds.place) { const x = decorById(ds.place); if (x) { x.zone = "reading"; x.pos = 1e9; save(); paintShop(); if (route() === "kniznica") renderLibrary(); toast(`${DECOR[x.item].n} stojí na polici ${SHELVES.reading}.`); } }
  else if (ds.act === "rescue" || ds.act === "rescueno") endRescue(ds.act === "rescue");
  else if (ds.act === "goal") { openSettings(); setTimeout(() => $("#goalIn").focus(), 50); }
  else if (ds.genre && t.closest("#onb")) { state.settings.genre = ds.genre; applyTheme(); $$("#onb .theme-card").forEach((c) => c.setAttribute("aria-pressed", String(c === t))); }
});
$("#addDlg").addEventListener("close", () => { pickAdded = ""; });
$("#addBtn").onclick = () => openAdd();
$("#settingsBtn").onclick = openSettings;
$(".brand").addEventListener("click", () => { if (!ready) render(); }); // z prihlásenia späť na úvod, aj keď sa adresa nezmení
$("#coinChip").onclick = (e) => { e.preventDefault(); openShop(); };
// close dialogs by clicking the backdrop
$$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));
$("#chatDlg").addEventListener("close", () => { chatWith = null; clearInterval(chatPoll); if (route() === "priatelia") refreshFriendCards(); });
// keyboard shortcut: "/" opens search
addEventListener("keydown", (e) => {
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$("dialog[open]") && state.settings.onboarded) { e.preventDefault(); openAdd(); }
});

/* ---------- visit counter (own Supabase table, no IPs, nothing stored in the browser) ---------- */
async function logVisit() {
  if (!sb) return;
  try {
    ["zalozka:visitor"].forEach((k) => localStorage.removeItem(k)); // staršie verzie si tu pamätali číslo prehliadača
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav && nav.type === "reload") return;
    await sb.from("visits").insert({ visitor: user ? user.id : uid() + uid(), user_id: user ? user.id : null });
  } catch (e) { /* counting must never break the app */ }
}

// má kópia v zariadení zmeny, ktoré sa nestihli poslať do účtu?
function pendingIn(local) {
  if (!local || !local._sync) return false;
  const { _sync, ...d } = local;
  return JSON.stringify(ZSync.sig(d)) !== JSON.stringify(_sync.sig);
}
/* Kópia zo staršej verzie appky, v ktorej sú knihy alebo pokrok, čo v účte chýbajú. O doplnení rozhodne človek na Domove. */
let rescueCopy = null;
function keepRescue(local) {
  try { const k = JSON.parse(localStorage.getItem(RESCUE_KEY) || "null"); if (k && k.owner === user.id) rescueCopy = k; } catch { /* poškodená kópia */ }
  if (!local || local._sync || !Array.isArray(local.books)) return;
  const ids = new Set(ZSync.rescue(local, state).list.map((x) => x.id));
  if (!ids.size) return;
  rescueCopy = { owner: user.id, books: local.books.filter((b) => b && ids.has(b.id)), settings: { cases: (local.settings || {}).cases } };
  try { localStorage.setItem(RESCUE_KEY, JSON.stringify(rescueCopy)); } catch (e) { console.warn(e); } // ostane aspoň do zatvorenia
}
function rescueHTML() {
  if (!rescueCopy || store !== CloudStore) return "";
  const { list } = ZSync.rescue(rescueCopy, state);
  if (!list.length) return "";
  const names = (l) => l.slice(0, 6).map((x) => `„${esc(x.title)}“`).join(", ") + (l.length > 6 ? ` a ďalšie (${l.length - 6})` : "");
  const miss = list.filter((x) => x.missing), more = list.filter((x) => !x.missing);
  return `<section class="section card" aria-labelledby="h-rescue" id="rescue">
    <h2 id="h-rescue">V tomto zariadení sú zmeny, ktoré v účte chýbajú</h2>
    ${miss.length ? `<p><b>Chýbajúce knihy:</b> ${names(miss)}</p>` : ""}
    ${more.length ? `<p><b>Ďalší pokrok alebo poznámky:</b> ${names(more)}</p>` : ""}
    <p class="muted">Doplnením sa nič nezmaže. Ak je tu kniha, ktorú už na poličke nechceš, po doplnení ju môžeš odstrániť.</p>
    <div class="row"><button type="button" class="btn" data-act="rescue">Doplniť do účtu</button><button type="button" class="btn ghost" data-act="rescueno">Nechať tak</button></div>
  </section>`;
}
function endRescue(add) {
  const copy = rescueCopy, prev = JSON.parse(JSON.stringify(state));
  const back = () => { rescueCopy = copy; try { localStorage.setItem(RESCUE_KEY, JSON.stringify(copy)); } catch { /* plné úložisko */ } if (add) { ZSync.graft(state, prev); save(); } render(); };
  if (add) { ZSync.graft(state, ZSync.rescue(copy, state).data); save(); }
  rescueCopy = null; localStorage.removeItem(RESCUE_KEY); render();
  toast(add ? "Zmeny sú doplnené." : "Dobre, nič sa nemení.", { label: "Späť", fn: back });
}

/* ---------- boot ---------- */
async function boot() {
  readRecFromUrl();
  const local = await LocalStore.load();
  if (sb) {
    let gNote = "";
    if (googleBack) {
      if (googleBack.token && googleBack.nonce) {
        const { error } = await sb.auth.signInWithIdToken({ provider: "google", token: googleBack.token, nonce: googleBack.nonce }).catch((e) => ({ error: e }));
        if (error) { console.error(error); gNote = G_FAIL; }
      } else gNote = googleBack.error === "access_denied" ? "Prihlásenie cez Google bolo zrušené." : G_FAIL;
    }
    try {
      const { data } = await sb.auth.getSession();
      user = data.session && data.session.user;
    } catch (e) { console.error(e); user = null; }
    sb.auth.onAuthStateChange((ev, session) => {
      const had = !!user; user = session && session.user;
      if (ev === "PASSWORD_RECOVERY") { setNewPassword(); return; }
      // odhlásené inde alebo vypršalo: bez účtu sa nedá ukladať, preto hneď ukázať prihlásenie (zmeny ostávajú v zariadení)
      if (ev === "SIGNED_OUT" && had && ready && !leaving) { ready = false; location.reload(); return; }
      if (!had && user) startCloud();
    });
    logVisit();
    if (!user) {
      applyTheme();
      const loose = (localStorage.getItem(OWNER_KEY) ? 0 : ((local && local.books) || []).length) + ((demoData() || {}).books || []).filter((b) => b && !b.demo).length;
      if (loose) looseNote = `V tomto prehliadači ${plural(loose, "je", "sú", "je")} ${nKnih(loose)} bez účtu. Po prihlásení ${plural(loose, "sa presunie", "sa presunú", "sa presunie")} do tvojho účtu.`;
      else if (pendingIn(local)) looseNote = "V tomto zariadení sú zmeny, ktoré ešte nie sú v účte. Uložia sa po prihlásení.";
      let running = false; try { running = !!sessionStorage.getItem(DEMO_TAB); } catch { /* nič */ }
      if (running && !googleBack) { startDemo(); return; }
      renderAuth(gNote ? "login" : "welcome", gNote); return;
    }
    return startCloud();
  }
  // prihlasovanie je nastavené, ale nespustilo sa: nenechať nikoho potichu bez účtu
  if (CFG.supabaseUrl) throw new Error("Prihlasovanie sa nenačítalo");
  ready = true;
  state = { ...defaults(), ...(local || {}), settings: { ...defaults().settings, ...((local || {}).settings || {}) } };
  applyTheme(); render();
  findCovers();
}
/* Nový účet bez zaznamenaného súhlasu (vzniká pri prvom prihlásení cez Google). Kým nesúhlasí, nič sa neuloží. */
function askConsent() {
  document.body.classList.add("bare");
  return new Promise((done) => {
    $("#main").innerHTML = `<section class="auth"><div class="card">
      <h1>Ešte jedna vec</h1>
      <p>Pre <b>${esc(user.email)}</b> tu zatiaľ žiadna knižnica nie je. Vytvoríme ti novú.</p>
      <form id="okForm" class="grid2" style="grid-template-columns:minmax(0,1fr)">
        ${agreeHTML()}
        <button class="btn">Vytvoriť účet</button>
        <p class="hint" role="alert" id="okMsg"></p>
      </form>
      <p class="hint">Už v appke knihy máš? Potom je tvoj účet na inom e-maile. Vráť sa a prihlás sa ním.</p>
      <button type="button" class="btn quiet small auth-back" id="okNo">← Späť, účet nevytvárať</button>
    </div></section>`;
    $("#okForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector("button"); btn.disabled = true;
      const { error } = await sb.auth.updateUser({ data: { terms_at: new Date().toISOString() } }).catch((x) => ({ error: x }));
      if (error) { console.error(error); btn.disabled = false; $("#okMsg").textContent = OFFLINE_MSG; return; }
      done(true);
    };
    $("#okNo").onclick = async (e) => {
      e.target.disabled = true;
      // prázdny účet, ktorý práve vznikol cez Google, po sebe nenechať; starší účet s heslom sa iba odhlási
      if (!providers().includes("email")) { const { error } = await sb.rpc("delete_my_account"); if (error) console.warn(error); }
      try { await sb.auth.signOut({ scope: "local" }); } catch { /* účet už neexistuje */ }
      done(false);
    };
  });
}
let cloudStarted = false;
async function startCloud() {
  if (cloudStarted) return; cloudStarted = true;
  endDemo();
  store = CloudStore;
  let local = await LocalStore.load();
  // knihy v tomto prehliadači patria inému účtu: neprenášať ich do tohto
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== user.id) local = null;
  const tried = demoData(); // z ukážky idú do účtu len knihy, ktoré človek pridal sám
  const own = ((tried && tried.books) || []).filter((b) => b && b.title && !b.demo).map(({ caseId, ...b }) => b);
  $("#main").innerHTML = '<p class="loading">Otváram knižnicu…</p>';
  try {
    const row = await CloudStore.load();
    let remote = row && row.data, created = false;
    if (!remote) {
      if (!(user.user_metadata || {}).terms_at && !(await askConsent())) {
        store = LocalStore; user = null; cloudStarted = false;
        renderAuth("login", "Účet sme nevytvorili."); return;
      }
      $("#main").innerHTML = '<p class="loading">Otváram knižnicu…</p>';
      remote = local && local.books && local.books.length ? local : defaults();
      if (tried && remote !== local) { const { genre, mode, calm } = tried.settings || {}; remote.settings = { ...remote.settings, genre: GENRES[genre] ? genre : "neutral", mode: mode || "auto", calm: !!calm }; }
      state = normState(remote); base = { at: null, sig: undefined }; created = true;
      await CloudStore.save();
      if (local && local.books && local.books.length) toast("Knihy z tohto prehliadača sú už v tvojom účte.");
    } else {
      state = remote; base = { at: row.at, sig: ZSync.sig(remote) };
      // zmeny, ktoré sa pred zatvorením appky nestihli poslať
      if (local && local._sync && local._sync.owner === user.id) {
        const { _sync, ...mine } = local;
        state = normState(JSON.parse(JSON.stringify(ZSync.merge(_sync.sig, mine, remote))));
        unsaved = !ZSync.same(state, remote);
      } else if (owner) keepRescue(local);
    }
    if (!rescueCopy) keepRescue(null);
    // knihy zapísané v tomto prehliadači ešte bez účtu pridať k tým, ktoré v účte už sú
    const loose = owner || created ? [] : ((local && local.books) || []).filter((b) => b && b.title);
    const extra = [...loose, ...own.filter((b) => !loose.some((x) => x.title.toLowerCase() === b.title.toLowerCase()))].filter((b) => !findSame(b));
    if (extra.length) {
      state.books = [...extra, ...state.books]; unsaved = true;
      toast("Knihy z tohto prehliadača sú už v tvojom účte.");
    }
  } catch (e) {
    // nepokračovať s prázdnou knižnicou: prvé uloženie by prepísalo knihy v účte
    console.error(e);
    store = LocalStore;
    document.body.classList.add("bare");
    $("#main").innerHTML = '<div class="empty" style="margin-top:10vh"><h3>Knihy sa nepodarilo načítať</h3><p>Sú v bezpečí v tvojom účte. Skontroluj internet a skús to znova.</p><button class="btn" id="retryLoad">Skúsiť znova</button></div>';
    $("#retryLoad").onclick = () => location.reload();
    return;
  }
  // odteraz je v zariadení kópia aj s tým, čo ešte nie je online
  LocalStore.save(state);
  try { localStorage.setItem(OWNER_KEY, user.id); } catch { /* plné úložisko */ }
  document.body.classList.add("cloud");
  ready = true;
  pushCloud().then((ok) => { if (ok) localStorage.removeItem(DEMO_KEY); }); // z ukážky až potom, keď sú jej knihy naozaj v účte
  applyTheme(); render();
  loadInbox(true);
  loadFriends(true).then(() => { syncProfile(); loadChats(true); });
  loadCredits();
  loadNotes(true);
  loadSafety().then(loadAdmin);
  findCovers();
}
function setNewPassword() {
  const d = $("#miniDlg");
  d.innerHTML = `<form method="dialog" class="sheet-head"><h2>Nové heslo</h2></form><form class="sheet-body" id="npForm"><label>Nové heslo<input type="password" id="npIn" minlength="6" autocomplete="new-password" required></label><button class="btn" style="margin-top:14px;width:100%">Uložiť heslo</button></form>`;
  $("#npForm", d).onsubmit = async (e) => { e.preventDefault(); const { error } = await sb.auth.updateUser({ password: $("#npIn", d).value }); d.close(); toast(error ? "Heslo sa nepodarilo zmeniť." : "Heslo zmenené."); };
  d.showModal();
}
boot().catch((e) => {
  console.error(e);
  $("#main").innerHTML = '<div class="empty" style="margin-top:10vh"><h3>Appku sa nepodarilo otvoriť</h3><p>Skontroluj internet a skús to znova. Ak to nepomôže, vypni na tejto stránke blokovanie reklám alebo skús iný prehliadač.</p><button class="btn" onclick="location.reload()">Skúsiť znova</button></div>';
});
}
