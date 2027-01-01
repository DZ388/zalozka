/* Moja polička – spájanie zmien z viacerých zariadení. Čisté funkcie, bez siete a bez obrazovky.
   Appka si ku každej knižnici pamätá odtlačok poslednej verzie, ktorú mal účet aj zariadenie spoločnú.
   Podľa neho vie, čo sa zmenilo tu a čo inde, a spojí oboje namiesto toho, aby jedna verzia prepísala druhú. */
window.ZSync = (() => {
  "use strict";
  const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const idOf = (x) => (isObj(x) ? (x.id ?? x.d) : undefined); // denník čítania má namiesto id deň
  const keyed = (v) => { // zoznam, v ktorom má každá položka vlastné id
    if (!Array.isArray(v)) return false;
    const ids = v.map(idOf);
    return ids.every((i) => i != null) && new Set(ids.map(String)).size === v.length;
  };
  function hash(s) { // cyrb53
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  // databáza mení poradie kľúčov, preto sa vždy zoradia
  const canon = (v) => Array.isArray(v) ? v.map((x) => canon(x === undefined ? null : x))
    : isObj(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, canon(v[k])])) : v;

  // Odtlačok: objekty po poliach, zoznamy po položkách ("#" + id), ostatné ako krátky kód.
  function sig(v) {
    if (v === undefined) return undefined;
    if (keyed(v)) return Object.fromEntries([["#", 1], ...v.map((x) => ["#" + idOf(x), sig(x)]).sort((a, b) => (a[0] < b[0] ? -1 : 1))]);
    if (isObj(v)) return Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sig(v[k])]));
    return hash(JSON.stringify(canon(v)));
  }
  const str = (s) => JSON.stringify(canon(s));
  const same = (a, b) => str(sig(a)) === str(sig(b));
  const empty = (v) => v == null || v === "" || v === 0 || v === false || (Array.isArray(v) && !v.length);

  // base = odtlačok spoločnej verzie, mine = zmeny tu, theirs = druhá verzia. undefined = nie je tam.
  function merge(base, mine, theirs) {
    const b = str(base), m = str(sig(mine)), t = str(sig(theirs));
    if (m === t || t === b) return mine;
    if (m === b) return theirs;
    // zmenené na oboch stranách: čo jedna strana zmazala a druhá upravila, ostáva
    if (mine === undefined) return theirs;
    if (theirs === undefined) return mine;
    if (keyed(mine) && keyed(theirs)) return mergeList(base, mine, theirs);
    if (isObj(mine) && isObj(theirs)) return mergeObj(base, mine, theirs);
    return base === undefined && empty(mine) ? theirs : mine;
  }
  function mergeObj(base, mine, theirs) {
    const out = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const v = merge(isObj(base) ? base[k] : undefined, mine[k], theirs[k]);
      if (v !== undefined) out[k] = v;
    }
    return "shelf" in out && "title" in out ? fixBook(out) : out;
  }
  function mergeList(base, mine, theirs) {
    const m = new Map(mine.map((x) => [String(idOf(x)), x])), t = new Map(theirs.map((x) => [String(idOf(x)), x]));
    const one = (id) => merge(isObj(base) ? base["#" + id] : undefined, m.get(id), t.get(id));
    const out = [...[...t.keys()].filter((id) => !m.has(id)), ...m.keys()].map(one).filter((x) => x !== undefined);
    return out.length && out.every((x) => x.id == null && typeof x.d === "string") ? out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)) : out;
  }
  // polica z jedného zariadenia a pokrok z druhého si nesmú odporovať (rovnaké pravidlá ako setShelf)
  function fixBook(b) {
    if (b.shelf !== "dnf") delete b.dnf;
    if (b.shelf !== "read" && b.endDate) b.endDate = "";
    if (b.shelf === "read" && b.pages) b.currentPage = b.pages;
    return b;
  }

  // Prepíše cieľ podľa zdroja, ale nechá tie isté objekty: otvorené okná a tlačidlo Späť si na ne držia odkaz.
  function graft(to, from) {
    if (Array.isArray(to)) {
      const old = new Map(to.filter((x) => idOf(x) != null).map((x) => [String(idOf(x)), x]));
      to.splice(0, to.length, ...from.map((x) => { const o = old.get(String(idOf(x))); return isObj(x) && o ? graft(o, x) : x; }));
      return to;
    }
    for (const k of Object.keys(to)) if (!(k in from)) delete to[k];
    for (const k of Object.keys(from)) {
      const a = to[k], b = from[k];
      if (a === b) continue;
      to[k] = (isObj(a) && isObj(b)) || (keyed(a) && keyed(b)) ? graft(a, b) : b;
    }
    return to;
  }

  /* Záchrana zo starších verzií appky, ktoré si spoločnú verziu nepamätali: čo má kópia v zariadení navyše oproti účtu.
     Len pridáva a posúva dopredu, nikdy nič neuberá. */
  const RANK = { want: 0, dnf: 1, reading: 1, read: 2 };
  function rescue(copy, acc) {
    const out = JSON.parse(JSON.stringify(acc)), list = [], have = new Map(out.books.map((b) => [b.id, b]));
    for (const c of (copy && Array.isArray(copy.books) ? copy.books : [])) {
      if (!c || !c.id || !c.title) continue;
      const b = have.get(c.id);
      if (!b) { out.books.unshift(JSON.parse(JSON.stringify(c))); list.push({ id: c.id, title: c.title, missing: true }); continue; }
      const before = str(sig(b));
      if ((RANK[c.shelf] ?? 0) > (RANK[b.shelf] ?? 0)) { b.shelf = c.shelf; if (c.dnf) b.dnf = c.dnf; if (c.startDate) b.startDate = c.startDate; b.endDate = c.endDate || ""; }
      if ((c.currentPage || 0) > (b.currentPage || 0)) b.currentPage = c.currentPage;
      for (const k of ["startDate", "rating", "review", "cover", "spinePhoto", "pages"]) if (empty(b[k]) && !empty(c[k])) b[k] = c[k];
      const q = new Set((b.quotes || []).map((x) => x.id));
      const extra = (c.quotes || []).filter((x) => x && !q.has(x.id));
      if (extra.length) b.quotes = [...extra, ...(b.quotes || [])];
      const days = new Map((b.log || []).map((l) => [l.d, l]));
      for (const l of c.log || []) {
        const d = days.get(l.d);
        if (!d) { const n = { ...l }; days.set(l.d, n); (b.log ||= []).push(n); } else if ((l.p || 0) > (d.p || 0)) d.p = l.p;
      }
      (b.log || []).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
      if (str(sig(b)) !== before) { fixBook(b); list.push({ id: b.id, title: b.title, missing: false }); }
    }
    const mine = (copy && copy.settings) || {}, s = out.settings ||= {};
    const cs = new Set((s.cases || []).map((x) => x.id)), used = new Set(out.books.map((b) => b.caseId));
    const cases = (Array.isArray(mine.cases) ? mine.cases : []).filter((x) => x && !cs.has(x.id) && used.has(x.id));
    if (cases.length) s.cases = [...(s.cases || []), ...cases];
    return { data: out, list };
  }
  return { sig, same, merge, graft, rescue };
})();
