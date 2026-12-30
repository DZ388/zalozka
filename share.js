/* Moja polička – obrázok na zdieľanie (1080 × 1920, Instagram stories).
   Len kreslí: app.js pošle hotové údaje, ZShare.draw vráti plátno. Nič sa nikam neodosiela. */
(function () {
  const W = 1080, H = 1920;
  const SAFE_TOP = 250, SAFE_BOTTOM = 1590; // mimo toho Instagram kreslí meno, odpoveď a tlačidlá
  const NAME = "Moja polička";
  // adresa, na ktorej appka práve beží, aby na obrázku nikdy nebola nefunkčná
  const LINK = (location.host + location.pathname).replace(/^www\./, "").replace(/index\.html$/, "").replace(/\/$/, "") || "mojapolicka.sk";

  /* ---------- obrázky ---------- */
  // Google Books a obalkyknih.cz nedovolia obálku prekresliť do obrázka, preto ide cez verejný prevodník wsrv.nl
  // (dostane len adresu obálky). Ak zlyhá, kniha dostane nakreslenú obálku s názvom.
  const viaProxy = (u) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=400&output=jpg`;
  const NO_CORS = /(^|\.)(google\.[a-z]+|googleusercontent\.com|obalkyknih\.cz)$/i;
  const cache = new Map();
  function loadImg(src, ms = 9000) {
    if (!cache.has(src)) {
      cache.set(src, new Promise((res) => {
        const img = new Image();
        const t = setTimeout(() => done(null), ms);
        const done = (v) => { clearTimeout(t); if (!v) cache.delete(src); res(v); };
        if (/^https?:/.test(src)) { img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer"; }
        img.onload = () => done(img.naturalWidth >= 20 ? img : null);
        img.onerror = () => done(null);
        img.src = src;
      }));
    }
    return cache.get(src);
  }
  async function loadCover(src) {
    if (!src) return null;
    if (!/^https?:/.test(src)) return loadImg(src);
    let host = "";
    try { host = new URL(src).hostname; } catch { return null; }
    if (NO_CORS.test(host)) return loadImg(viaProxy(src));
    const big = src.replace(/(covers\.openlibrary\.org\/.+)-M\.jpg/, "$1-L.jpg");
    // iná adresa než v appke, aby prehliadač nepoužil uloženú kópiu bez povolenia na kreslenie
    return (await loadImg(big + (big.includes("?") ? "&" : "?") + "zi=1")) || loadImg(viaProxy(src));
  }

  /* ---------- pomôcky ---------- */
  function rgb(c) {
    const x = document.createElement("canvas").getContext("2d");
    x.fillStyle = "#000"; x.fillStyle = c;
    const m = /^#(..)(..)(..)$/.exec(x.fillStyle);
    return m ? m.slice(1).map((v) => parseInt(v, 16)) : x.fillStyle.match(/[\d.]+/g).slice(0, 3).map(Number);
  }
  const alpha = (c, a) => `rgba(${rgb(c).join(",")},${a})`;
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v * t + q[i] * (1 - t))).join(",")})`; };
  function grad(x, x0, y0, x1, y1, stops) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([p, c]) => g.addColorStop(p, c));
    return g;
  }
  function rect(x, l, t, w, h, fill) { x.fillStyle = fill; x.fillRect(l, t, w, h); }
  function rr(x, l, t, w, h, r) {
    x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
  }
  function cover(x, img, l, t, w, h, fx = 0.5, fy = 0.5) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k;
    x.drawImage(img, (img.naturalWidth - sw) * fx, (img.naturalHeight - sh) * fy, sw, sh, l, t, w, h);
  }
  const space = (x, v) => { if ("letterSpacing" in x) x.letterSpacing = v + "px"; };
  function ellipsis(x, s, max) {
    if (x.measureText(s).width <= max) return s;
    while (s.length > 1 && x.measureText(s + "…").width > max) s = s.slice(0, -1);
    return s.trimEnd() + "…";
  }
  function wrap(x, s, max) {
    const out = []; let line = "";
    for (const w of s.split(/\s+/)) {
      const n = line ? line + " " + w : w;
      if (line && x.measureText(n).width > max) { out.push(line); line = w; } else line = n;
    }
    if (line) out.push(line);
    return out;
  }
  // najväčšie písmo, s ktorým sa text zmestí do obdĺžnika (max. lines riadkov); inak skráti
  function fit(x, s, w, h, o) {
    for (let px = o.max; ; px = Math.max(o.min, px * 0.93)) {
      x.font = o.font(px);
      const lh = px * (o.lh || 1.1), maxL = Math.max(1, Math.min(o.lines || 9, Math.floor(h / lh)));
      const ls = wrap(x, s, w);
      if (ls.length <= maxL && ls.every((l) => x.measureText(l).width <= w)) return { px, lh, ls };
      if (px <= o.min) {
        const cut = ls.slice(0, maxL);
        if (ls.length > maxL) cut[maxL - 1] += " " + ls.slice(maxL).join(" ");
        return { px, lh, ls: cut.map((l) => ellipsis(x, l, w)) };
      }
    }
  }
  function lines(x, f, cx, cy) {
    x.textAlign = "center"; x.textBaseline = "middle";
    f.ls.forEach((l, i) => x.fillText(l, cx, cy + (i - (f.ls.length - 1) / 2) * f.lh));
  }

  /* ---------- pozadie témy ---------- */
  // fotky v appke stmavujú CSS filtre; tu to isté vrstvami, lebo Safari filtre na plátne nevie
  const LOOK = { detective: { gray: 1 }, horror: { gray: 0.3 }, adventure: { dark: 0.3 }, chalet: { dark: 0.2 }, cafe: { dark: 0.12 }, academia: { dark: 0.12, gray: 0.15 }, autumn: { dark: 0.12 } };
  async function backdrop(x, d) {
    const t = d.theme, P = window.ZScenes && ZScenes.PHOTOS[d.genre];
    rect(x, 0, 0, W, H, grad(x, 0, 0, W, H, [[0, mix(t.bg, t.brand, 0.86)], [0.5, t.bg], [1, mix(t.bg, t.accent, 0.86)]]));
    const img = P && (await loadImg(`https://images.unsplash.com/${P.id}?auto=format&h=${H}&q=72&zi=1`));
    if (img) {
      const l = LOOK[d.genre] || {};
      cover(x, img, 0, 0, W, H, P.x ?? 0.5, P.y ?? 0.5);
      if (l.gray) { x.save(); x.globalCompositeOperation = "saturation"; rect(x, 0, 0, W, H, `rgba(128,128,128,${l.gray})`); x.restore(); }
      if (l.dark) rect(x, 0, 0, W, H, `rgba(0,0,0,${l.dark})`);
    }
    // stmavené len tam, kde je text; inde nech je tému vidno
    const s = t.light ? [0.5, 0.74, 0.2, 0.74, 0.45] : [0.3, 0.62, 0.12, 0.64, 0.3];
    rect(x, 0, 0, W, H, grad(x, 0, 0, 0, H, [0, d.kind === "year" ? 0.24 : 0.17, 0.5, 0.8, 1].map((p, i) => [p, alpha(t.bg, s[i])])));
  }

  /* ---------- skrinka ---------- */
  function woodFill(x, tex, scale, dx = 0, dy = 0) {
    if (!tex) return "#6b4a2c";
    const p = x.createPattern(tex, "repeat");
    const k = (512 / tex.naturalWidth) * scale;
    if (p.setTransform) p.setTransform(new DOMMatrix([k, 0, 0, k, dx, dy]));
    return p;
  }
  let noise;
  function grain() {
    if (noise) return noise;
    noise = document.createElement("canvas"); noise.width = noise.height = 160;
    const g = noise.getContext("2d"), d = g.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 20; }
    g.putImageData(d, 0, 0);
    return noise;
  }
  function plate(x, text, cx, cy, k) {
    x.save();
    x.font = `700 ${11.5 * k}px ${BODY}`; space(x, 1.6 * k);
    const w = x.measureText(text).width + 34 * k, h = 21 * k, l = cx - w / 2, t = cy - h / 2;
    x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 5 * k; x.shadowOffsetY = 2 * k;
    rr(x, l, t, w, h, 2.5 * k); x.fillStyle = grad(x, 0, t, 0, t + h, [[0, "#f6e3a6"], [0.4, "#d5b260"], [0.6, "#b08a36"], [1, "#e6cc83"]]); x.fill();
    x.shadowColor = "transparent"; x.lineWidth = k; x.strokeStyle = "rgba(80,55,10,.5)"; x.stroke();
    x.fillStyle = "#6e4c10";
    [l + 8 * k, l + w - 8 * k].forEach((px) => { x.beginPath(); x.arc(px, cy, 1.9 * k, 0, 7); x.fill(); });
    x.fillStyle = "#3a2a0e"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, cx + 0.8 * k, cy + 0.6 * k);
    x.restore();
  }

  function spine(x, b, l, base, w, h, k) {
    const t = base - h;
    x.save();
    x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 9 * k; x.shadowOffsetX = 3 * k;
    rr(x, l, t, w, h, 2.5 * k); x.fillStyle = b.photo ? "#2a2320" : b.bg; x.fill();
    x.restore();
    x.save(); rr(x, l, t, w, h, 2.5 * k); x.clip();
    if (b.photo) x.drawImage(b.photo, l, t, w, h);
    else { x.fillStyle = x.createPattern(grain(), "repeat"); x.fillRect(l, t, w, h); }
    rect(x, l, t, w, h, grad(x, l, 0, l + w, 0, b.photo
      ? [[0, "rgba(0,0,0,.34)"], [0.09, "rgba(0,0,0,.06)"], [0.24, "rgba(255,255,255,.12)"], [0.45, "rgba(255,255,255,0)"], [0.78, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.34)"]]
      : [[0, "rgba(0,0,0,.5)"], [0.07, "rgba(0,0,0,.12)"], [0.22, "rgba(255,255,255,.22)"], [0.38, "rgba(255,255,255,.06)"], [0.55, "rgba(0,0,0,0)"], [0.8, "rgba(0,0,0,.12)"], [1, "rgba(0,0,0,.48)"]]));
    rect(x, l, t, w, k, "rgba(255,255,255,.2)"); rect(x, l, base - k, w, k, "rgba(0,0,0,.35)");
    if (!b.photo) {
      const thin = b.w < 36, gold = mix(b.ink, b.lt ? "#8a6a2a" : "#e4c272", b.lt ? 0.88 : 0.35);
      let top = 0.15, bot = 0.19, pad = 0.09, font = HEAD, ink = b.ink, weight = 600, style = "", up = false;
      if (b.v === 0) {
        [0.11, 0.85].forEach((p) => { rect(x, l, t + h * p, w, 1.5 * k, mix(b.ink, "#d4ab55", 0.45)); rect(x, l, t + h * p + 4 * k, w, k, mix(b.ink, "#d4ab55", 0.45)); });
        ink = gold; style = "italic ";
      } else if (b.v === 1) {
        top = 0.08; bot = 0.17; font = BODY; weight = 800; up = true;
        x.fillStyle = b.ink; x.globalAlpha = 0.7; x.beginPath(); x.arc(l + w / 2, base - h * 0.075, 3 * k, 0, 7); x.fill(); x.globalAlpha = 1;
      } else {
        top = 0.16; bot = 0.2;
        rr(x, l + w * 0.09, t + h * top, w * 0.82, h * (1 - top - bot), 2 * k); x.fillStyle = b.ink; x.fill();
        ink = mix(b.bg, b.lt ? "#ffffff" : "#000000", b.lt ? 0.75 : 0.62); weight = 700; pad = 0.13;
        x.save(); x.translate(l + w / 2, t + h * 0.09); x.rotate(Math.PI / 4); x.strokeStyle = b.ink; x.globalAlpha = 0.55; x.lineWidth = k; x.strokeRect(-3 * k, -3 * k, 6 * k, 6 * k); x.restore();
      }
      const len = h * (1 - top - bot) - 8 * k, thick = w * (1 - 2 * pad);
      const title = up ? b.title.toLocaleUpperCase("sk") : b.title;
      const f = fit(x, title, len, thick, { max: 14.5 * k, min: 7.5 * k, lines: thin ? 1 : 3, lh: 1.08, font: (px) => `${style}${weight} ${px}px ${font}` });
      x.save(); x.translate(l + w / 2, t + h * top + h * (1 - top - bot) / 2); x.rotate(Math.PI / 2);
      x.fillStyle = ink;
      if (b.v !== 2 && !b.lt) { x.shadowColor = "rgba(0,0,0,.4)"; x.shadowBlur = 1.5 * k; x.shadowOffsetY = k; }
      lines(x, f, 0, 0); x.restore();
      if (b.author && !thin && b.v !== 1) {
        const a = fit(x, b.author.toLocaleUpperCase("sk"), w - 5 * k, 12 * k, { max: 7.5 * k, min: 5 * k, lines: 1, font: (px) => `700 ${px}px ${BODY}` });
        x.fillStyle = b.v === 0 ? gold : b.ink; x.globalAlpha = 0.9; lines(x, a, l + w / 2, base - h * 0.08);
      }
    }
    x.restore();
  }

  function face(x, b, l, base, w, h, k) {
    const t = base - h;
    x.save();
    x.shadowColor = "rgba(0,0,0,.65)"; x.shadowBlur = 14 * k; x.shadowOffsetX = 4 * k; x.shadowOffsetY = -k;
    rr(x, l, t, w, h, 3 * k); x.fillStyle = "#e9e2d3"; x.fill();
    x.restore();
    x.save(); rr(x, l, t, w, h, 3 * k); x.clip();
    if (b.img) cover(x, b.img, l, t, w, h, 0.5, 0.5);
    else {
      rect(x, l, t, w, h, grad(x, l, t, l + w, t + h, [[0, `hsl(${b.hue},45%,30%)`], [1, `hsl(${(b.hue + 40) % 360},50%,46%)`]]));
      x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = k; x.strokeRect(l + 6 * k, t + 6 * k, w - 12 * k, h - 12 * k);
      x.fillStyle = "#fff";
      lines(x, fit(x, b.title, w - 24 * k, h * 0.5, { max: 17 * k, min: 8 * k, lines: 5, lh: 1.15, font: (px) => `600 ${px}px ${HEAD}` }), l + w / 2, t + h * 0.4);
      if (b.author) { x.globalAlpha = 0.85; lines(x, fit(x, b.author, w - 24 * k, 26 * k, { max: 9.5 * k, min: 7 * k, lines: 1, font: (px) => `600 ${px}px ${BODY}` }), l + w / 2, t + h * 0.84); x.globalAlpha = 1; }
    }
    rect(x, l, t, w, h, grad(x, l, 0, l + w, 0, [[0, "rgba(0,0,0,.28)"], [0.03, "rgba(255,255,255,.22)"], [0.07, "rgba(0,0,0,.12)"], [0.12, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.08)"]]));
    x.restore();
  }

  function deco(x, d, l, base, w, h, k) {
    const cx = l + w / 2;
    x.save(); x.translate(cx, base); x.scale(w * 0.48, 6 * k);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
    if (!d.img) return;
    x.save(); x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 9 * k; x.shadowOffsetX = -4 * k;
    const s = Math.min(w / d.img.naturalWidth, h / d.img.naturalHeight), dw = d.img.naturalWidth * s, dh = d.img.naturalHeight * s;
    x.drawImage(d.img, cx - dw / 2, base - dh, dw, dh); x.restore();
  }

  const MARGIN = 52, PLANK = 0.115; // okraj obrázka; hrúbka dosky ako podiel výšky riadka
  const sizeOf = (it, max, k, view) => {
    if (it.kind === "deco") return [max * it.h * it.a + 8 * k, max * it.h];
    if (view === "covers") return [max * 0.667, max];
    if (it.photo) { const h = max * it.hf; return [Math.max(16 * k, h * it.r * 1.2), h]; }
    return [it.w * k, max * it.hf];
  };
  function pack(zones, rowH, view) {
    const max = rowH * 0.785, k = max / 166, side = 20 * k, room = W - 2 * MARGIN - 2 * side - 26 * k;
    const gap = view === "covers" ? 14 * k : k, rows = [];
    zones.forEach((z) => {
      let row = null;
      z.items.forEach((it) => {
        const [w, h] = sizeOf(it, max, k, view);
        if (!row || row.w + w > room) { row = { items: [], w: 0, label: row ? "" : z.label, lights: row ? null : z.lights }; rows.push(row); }
        row.items.push({ it, w, h, x: row.w }); row.w += w + gap;
      });
      if (!z.items.length) rows.push({ items: [], w: 0, label: z.label, lights: z.lights, empty: z.empty });
    });
    return { rows, max, k, side, room, gap, rowH };
  }
  // čo najväčšie knihy, ktoré sa ešte zmestia; keď je ich priveľa, polica s najviac riadkami sa skráti a zvyšok sa spočíta
  function layout(zones, height, view, maxRowH) {
    let p, hidden = 0;
    const most = 6;
    zones = zones.map((z) => ({ ...z, items: [...z.items] }));
    const min = height / (most + 0.2);
    for (let r = maxRowH; r > min; r *= 0.98) {
      p = pack(zones, r, view);
      if (p.rows.length * r + p.side * 1.6 <= height) return { ...p, hidden };
    }
    p = pack(zones, min, view);
    while (p.rows.length > most) {
      const n = zones.map((z) => pack([z], min, view).rows.length), z = zones[n.indexOf(Math.max(...n))];
      if (z.items.pop().kind !== "deco") hidden++;
      p = pack(zones, min, view);
    }
    return { ...p, hidden };
  }

  function bookcase(x, d, p, top) {
    const { k, side, rowH, rows } = p, l = MARGIN, w = W - 2 * MARGIN, h = rows.length * rowH + side * 1.6;
    const wood = d.wood, tk = k * 0.9, fill = (dy = 0) => woodFill(x, wood.img, tk, l, top + dy);
    x.save(); x.shadowColor = "rgba(0,0,0,.65)"; x.shadowBlur = 60; x.shadowOffsetY = 26; rect(x, l, top, w, h, "#2a1c10"); x.restore();
    rect(x, l, top, w, h, fill());
    rect(x, l, top, w, h, grad(x, l, 0, l + w, 0, [[0, "rgba(0,0,0,.35)"], [0.012, "rgba(255,255,255,.08)"], [0.025, "rgba(255,255,255,0)"], [0.975, "rgba(255,255,255,0)"], [0.988, "rgba(255,255,255,.05)"], [1, "rgba(0,0,0,.4)"]]));
    rect(x, l, top, w, side, grad(x, 0, top, 0, top + side, [[0, "rgba(255,255,255,.22)"], [0.25, "rgba(255,255,255,.04)"], [1, "rgba(0,0,0,.25)"]]));
    const il = l + side, iw = w - 2 * side;
    rows.forEach((r, i) => {
      const t = top + side + i * rowH, pl = rowH * PLANK, base = t + rowH - pl;
      // zadná stena
      rect(x, il, t, iw, rowH - pl, fill(37)); rect(x, il, t, iw, rowH - pl, wood.dim);
      rect(x, il, t, iw, rowH - pl, grad(x, 0, t, 0, base, [[0, "rgba(0,0,0,.55)"], [0.16, "rgba(0,0,0,.18)"], [0.42, "rgba(0,0,0,0)"], [0.78, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.35)"]]));
      const e = 24 * k;
      rect(x, il, t, e, rowH - pl, grad(x, il, 0, il + e, 0, [[0, "rgba(0,0,0,.6)"], [1, "rgba(0,0,0,0)"]]));
      rect(x, il + iw - e, t, e, rowH - pl, grad(x, il + iw - e, 0, il + iw, 0, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.6)"]]));
      // doska
      rect(x, il, base, iw, pl, fill(11 + i * 53));
      rect(x, il, base, iw, pl, grad(x, 0, base, 0, base + pl, [[0, "rgba(255,255,255,.3)"], [0.25, "rgba(255,255,255,.1)"], [0.26, "rgba(0,0,0,.2)"], [0.42, "rgba(0,0,0,0)"], [0.8, "rgba(0,0,0,0)"], [0.82, "rgba(0,0,0,.45)"], [1, "rgba(0,0,0,.5)"]]));
      if (r.lights && r.lights.img) {
        const lh = 44 * k, lw = lh * 7.143, y = t + 3 * k;
        x.save(); x.beginPath(); x.rect(il, t, iw, lh * 1.3); x.clip();
        for (let q = il; q < il + iw; q += lw) x.drawImage(r.lights.img, q, y, lw, lh);
        x.restore();
      }
      const free = p.room - (r.w - p.gap);
      const start = il + 13 * k + (view(d) === "covers" ? Math.max(0, free / 2) : 0);
      r.items.forEach((o, n) => {
        const bx = start + o.x, by = base + 2.5 * k, it = o.it;
        if (it.kind === "deco") return deco(x, it, bx + 4 * k, by, o.w - 8 * k, o.h, k);
        const prev = r.items[n - 1];
        // posledná kniha neplnej police sa opiera o susednú
        const lean = view(d) !== "covers" && n === r.items.length - 1 && n > 2 && prev.it.kind !== "deco" && free > 90 * k && prev.h > o.h * 0.9;
        x.save();
        if (lean) { const a = 0.12; x.translate(bx + Math.sin(a) * o.h, by); x.rotate(-a); x.translate(-bx, -by); }
        if (it.reading) {
          const bw = 9 * k, bxx = bx + o.w * (view(d) === "covers" ? 0.78 : 0.58);
          rect(x, bxx, by - o.h - 12 * k, bw, 34 * k, grad(x, bxx, 0, bxx + bw, 0, [[0, mix(d.theme.accent, "#000000", 0.8)], [1, d.theme.accent]]));
        }
        (view(d) === "covers" ? face : spine)(x, it, bx, by, o.w, o.h, k);
        x.restore();
      });
      if (r.empty) {
        x.fillStyle = wood.light ? "rgba(60,36,30,.72)" : "rgba(255,245,230,.6)"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `italic 500 ${15 * k}px ${HEAD}`;
        x.fillText(r.empty, il + iw / 2, t + (rowH - pl) / 2);
      }
      if (r.label) plate(x, r.label.toLocaleUpperCase("sk"), il + iw / 2, base + pl * 0.52, Math.min(1.9, Math.max(1.45, k)));
    });
    const by = top + side + rows.length * rowH;
    rect(x, l, by, w, top + h - by, grad(x, 0, by, 0, top + h, [[0, "rgba(0,0,0,.5)"], [0.2, "rgba(0,0,0,.08)"], [0.3, "rgba(255,255,255,.1)"], [0.4, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.35)"]]));
    return h;
  }
  const view = (d) => d.view || "spines";

  /* ---------- texty ---------- */
  let HEAD = "Georgia, serif", BODY = "sans-serif";
  function halo(x, t, on = true) { x.shadowColor = on ? alpha(t.bg, 0.95) : "transparent"; x.shadowBlur = on ? 26 : 0; }
  function brand(x, t, y) {
    x.save(); halo(x, t);
    x.font = `700 40px ${HEAD}`; const a = x.measureText(NAME).width, s = 46, l = (W - a - s - 14) / 2;
    x.fillStyle = t.brand; rr(x, l + 5, y - s / 2, s * 0.72, s * 0.92, 5); x.fill();
    x.shadowColor = "transparent";
    x.fillStyle = t.accent; x.beginPath(); const q = l + 5 + s * 0.42, z = s * 0.22; x.moveTo(q, y - s / 2); x.lineTo(q, y + 2); x.lineTo(q + z / 2, y - 4); x.lineTo(q + z, y + 2); x.lineTo(q + z, y - s / 2); x.fill();
    halo(x, t); x.fillStyle = t.ink; x.textAlign = "left"; x.textBaseline = "middle"; x.fillText(NAME, l + s + 14, y - 2);
    x.font = `600 27px ${BODY}`; x.textAlign = "center"; x.fillStyle = t.ink; x.fillText(LINK, W / 2, y + 48);
    x.restore();
  }

  async function prepare(d) {
    HEAD = d.theme.head; BODY = d.theme.body;
    const items = d.zones.flatMap((z) => z.items);
    const text = [d.title, d.sub, NAME + " 0123456789 " + LINK, ...items.map((i) => i.title + " " + i.author), ...d.zones.map((z) => z.label), ...(d.facts || []).flat()].join(" ");
    const all = text + text.toLocaleUpperCase("sk");
    const jobs = document.fonts ? [`600 40px ${HEAD}`, `700 40px ${HEAD}`, `italic 600 40px ${HEAD}`, `600 40px ${BODY}`, `700 40px ${BODY}`].map((f) => Promise.race([document.fonts.load(f, all), new Promise((r) => setTimeout(r, 4000))]).catch(() => {})) : [];
    jobs.push(d.wood.src && loadImg(d.wood.src).then((i) => (d.wood.img = i)));
    d.zones.forEach((z) => { if (z.lightsSrc) jobs.push(loadImg(z.lightsSrc).then((i) => (z.lights.img = i))); });
    items.forEach((it) => {
      if (it.kind === "deco") jobs.push(loadImg(it.src).then((i) => (it.img = i)));
      else if (view(d) === "covers") jobs.push(loadCover(it.cover).then((i) => (it.img = i)));
      else if (it.photoSrc) jobs.push(loadImg(it.photoSrc).then((i) => (it.photo = i)));
    });
    await Promise.all(jobs);
  }

  async function draw(d) {
    // načítaj len knihy, ktoré sa naozaj zmestia (pri veľkej knižnici by sa inak sťahovali stovky obálok)
    const box = d.kind === "year" ? 660 : 1060;
    d.zones.forEach((z) => { z.lights = z.lightsSrc ? {} : null; z.items.forEach((i) => { if (i.photoSrc) i.photo = true; }); });
    const p = layout(d.zones, box, view(d), d.kind === "year" ? 330 : 470);
    const used = new Set(p.rows.flatMap((r) => r.items.map((o) => o.it)));
    d = { ...d, zones: d.zones.map((z) => ({ ...z, items: z.items.filter((i) => used.has(i)) })) };
    d.zones.forEach((z) => z.items.forEach((i) => delete i.photo));
    await prepare(d);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), t = d.theme;
    x.imageSmoothingQuality = "high";
    await backdrop(x, d);
    x.fillStyle = t.ink; halo(x, t);
    if (d.kind === "year") {
      x.fillStyle = t.ink; lines(x, fit(x, d.title, W - 160, 70, { max: 54, min: 34, lines: 1, font: (px) => `600 ${px}px ${HEAD}` }), W / 2, SAFE_TOP + 34);
      x.fillStyle = t.accent; x.font = `700 210px ${HEAD}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(d.year, W / 2, SAFE_TOP + 172);
      const n = d.stats.length, cw = (W - 2 * MARGIN) / n;
      d.stats.forEach(([v, lab], i) => {
        const cx = MARGIN + cw * (i + 0.5);
        x.fillStyle = t.ink; lines(x, fit(x, v, cw - 20, 90, { max: 74, min: 40, lines: 1, font: (px) => `700 ${px}px ${HEAD}` }), cx, SAFE_TOP + 330);
        lines(x, fit(x, lab, cw - 20, 40, { max: 27, min: 20, lines: 1, font: (px) => `600 ${px}px ${BODY}` }), cx, SAFE_TOP + 386);
      });
      const top = SAFE_TOP + 440, room = 660, ch = p.rows.length * p.rowH + p.side * 1.6;
      x.save(); halo(x, t, false); bookcase(x, d, p, top + Math.max(0, (room - ch) / 2)); x.restore();
      halo(x, t);
      const fy = top + room + 46;
      d.facts.slice(0, 2).forEach(([lab, val], i, a) => {
        const fw = (W - 2 * MARGIN) / a.length, cx = MARGIN + fw * (i + 0.5);
        x.fillStyle = t.ink; x.globalAlpha = 0.9; lines(x, fit(x, lab, fw - 30, 36, { max: 25, min: 18, lines: 1, font: (px) => `600 ${px}px ${BODY}` }), cx, fy); x.globalAlpha = 1;
        lines(x, fit(x, val, fw - 40, 92, { max: 38, min: 25, lines: 2, lh: 1.12, font: (px) => `700 ${px}px ${HEAD}` }), cx, fy + 62);
      });
    } else {
      const ch = p.rows.length * p.rowH + p.side * 1.6, top = SAFE_TOP + 176 + Math.max(0, (1060 - ch) / 2);
      const ty = top - 176 + 50;
      lines(x, fit(x, d.title, W - 150, 110, { max: 94, min: 44, lines: 1, font: (px) => `700 ${px}px ${HEAD}` }), W / 2, ty);
      const sub = d.sub + (p.hidden ? ` · na obrázku ${d.count - p.hidden}` : "");
      lines(x, fit(x, sub, W - 150, 50, { max: 34, min: 24, lines: 1, font: (px) => `600 ${px}px ${BODY}` }), W / 2, ty + 80);
      x.save(); halo(x, t, false); bookcase(x, d, p, top); x.restore();
    }
    halo(x, t, false);
    brand(x, t, d.kind === "year" ? SAFE_BOTTOM - 14 : SAFE_BOTTOM - 56);
    return c;
  }
  const toBlob = (c) => new Promise((res, rej) => { try { c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/jpeg", 0.92); } catch (e) { rej(e); } });

  window.ZShare = { draw, toBlob };
})();
