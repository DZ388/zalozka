/* Záložka – animated genre scenes, celebrations and theme swatches. Decorative only. */
(function () {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const strip = (svg) => svg.replace(/<svg[^>]*>|<\/svg>/g, "");

  /* ---------------- FANTASY ---------------- */
  const DRAGON = (id) => `
<svg viewBox="0 0 400 200" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="db${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b2a8f"/><stop offset=".55" stop-color="#26125a"/><stop offset="1" stop-color="#140a33"/></linearGradient>
    <linearGradient id="dw${id}" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6d3fc4"/><stop offset=".6" stop-color="#9b5de5" stop-opacity=".9"/><stop offset="1" stop-color="#f5c451" stop-opacity=".7"/></linearGradient>
    <linearGradient id="dwf${id}" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#2c1563"/><stop offset="1" stop-color="#4a2a8a"/></linearGradient>
    <linearGradient id="df${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffc857"/><stop offset=".7" stop-color="#ff6a00"/><stop offset="1" stop-color="#ff2d00" stop-opacity="0"/></linearGradient>
  </defs>
  <path class="wing-a" fill="url(#dwf${id})" d="M215 100C200 60 172 30 128 8c12 22 10 36 0 46-10-12-30-18-52-18 16 14 18 28 10 38-12-6-28-6-44-2 32 16 104 30 173 32z"/>
  <path fill="url(#db${id})" d="M345 74c-10-8-22-14-35-14-10-2-18 2-24 8-10 10-18 24-34 30-20 6-42 0-62 2-30 4-60 18-90 22-30 4-60-4-82-14l-10 4c28 16 64 26 96 22 34-4 66-10 92-12 26 0 48-4 66-16 14-10 26-20 38-24 12-2 24 0 36-2z"/>
  <path fill="#140a33" d="M18 108 0 98l6 14-6 12 20-8z"/>
  <path fill="#f5c451" fill-opacity=".35" d="M104 134c34-4 66-10 92-12 26 0 48-4 66-16 14-10 26-20 38-24l2 3c-12 4-24 14-38 24-18 12-42 16-68 17-26 2-58 8-92 12z"/>
  <path fill="#f5c451" fill-opacity=".7" d="M150 114l6-9 4 8 8-10 3 9 9-9 2 9 10-8 1 8 11-6v7l11-5"/>
  <path fill="#1d0e44" d="M236 116c2 14-4 24 4 30h8c-4-8 2-18 0-30zM150 122c-2 16-10 24 0 30l8-2c-4-8 4-18 4-30z"/>
  <path fill="#f5c451" d="M300 62l-18-20 12 19zM309 60l-10-22 6 22z"/>
  <circle cx="318" cy="68" r="2.4" fill="#ffe680"/><circle cx="318" cy="68" r="5" fill="#ffd84d" opacity=".25"/>
  <path class="wing-b" fill="url(#dw${id})" stroke="#f5c451" stroke-opacity=".55" stroke-width="1.2" d="M228 102c8-40 2-72-14-98-6 20-16 30-32 34 2 16-4 26-16 30 2 12-4 20-14 26 26 6 50 8 76 8z"/>
  <path class="wing-b" fill="none" stroke="#f5c451" stroke-opacity=".5" stroke-width="1.2" d="M228 102L214 4M228 102l-46-64M228 102l-62-34M228 102l-76-10"/>
  <path class="fire" fill="url(#df${id})" d="M345 74c18-10 34-4 52-14-6 10 6 14 3 22 0 0-14-6-24 0-10 4-22 0-31-8z"/>
</svg>`;

  const CASTLE = `<svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="hill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20164a"/><stop offset="1" stop-color="#0d0a22"/></linearGradient>
    <linearGradient id="hill2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140f33"/><stop offset="1" stop-color="#07061a"/></linearGradient></defs>
    <path fill="url(#hill1)" d="M0 220C150 170 300 190 420 200s260-40 400-30 280 40 380 20v110H0z"/>
    <g fill="#241a52" stroke="#f5c451" stroke-opacity=".18" stroke-width="1.5">
      <rect x="760" y="120" width="200" height="90"/>
      <rect x="740" y="80" width="40" height="130"/><path d="M736 80l24-46 24 46z"/>
      <rect x="940" y="70" width="44" height="140"/><path d="M936 70l26-52 26 52z"/>
      <rect x="830" y="50" width="60" height="160"/><path d="M824 50l36-70 36 70z"/>
      <rect x="790" y="104" width="30" height="20"/><rect x="900" y="104" width="30" height="20"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${762 + i * 25}" y="112" width="12" height="10"/>`).join("")}
    </g>
    <g class="flag"><path d="M860 -20v-18" stroke="#241a52" stroke-width="3"/><path class="flagcloth" d="M861 -38l24 6-24 6z" fill="#f5c451"/></g>
    <g fill="#ffd86b" class="windows">
      <rect class="win" x="852" y="80" width="8" height="14" rx="4"/><rect class="win" x="866" y="80" width="8" height="14" rx="4" style="animation-delay:1.3s"/>
      <rect class="win" x="955" y="100" width="8" height="12" rx="4" style="animation-delay:2.1s"/><rect class="win" x="754" y="110" width="8" height="12" rx="4" style="animation-delay:.6s"/>
      <rect class="win" x="800" y="150" width="7" height="10" rx="3.5" style="animation-delay:3s"/><rect class="win" x="910" y="150" width="7" height="10" rx="3.5" style="animation-delay:1.8s"/>
      <path d="M848 210v-26a12 12 0 0 1 24 0v26z" fill="#2a1b10"/>
    </g>
    <path fill="url(#hill2)" d="M0 250c120-30 260-20 380 0s240 20 360-6 300-30 460 0v60H0z"/>
    <g fill="#07061a">${[60, 110, 150, 1080, 1130].map((x, i) => `<path d="M${x} ${250 - (i % 2) * 6}l14-44 14 44z"/>`).join("")}</g>
  </svg>`;

  const UNICORN = `<svg viewBox="0 0 140 100" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="mane" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9ad5"/><stop offset=".5" stop-color="#b892ff"/><stop offset="1" stop-color="#7ee0ff"/></linearGradient></defs>
    <g class="leg l1"><rect x="44" y="52" width="6" height="34" rx="3" fill="#e9e4ff"/></g>
    <g class="leg l2"><rect x="88" y="52" width="6" height="34" rx="3" fill="#e9e4ff"/></g>
    <path class="utail" d="M34 46c-14 0-22 10-28 22 10-4 18-6 24-2-4-8 0-14 8-16z" fill="url(#mane)"/>
    <ellipse cx="66" cy="50" rx="36" ry="16" fill="#fff"/>
    <path d="M92 44c4-12 10-22 16-28l10 4c2 8-2 16-8 22z" fill="#fff"/>
    <path d="M106 16c6-2 14 0 20 6 3 4 2 8-2 9l-14-2z" fill="#fff"/>
    <path d="M112 14l10-16-3 18z" fill="#f5c451"/>
    <path d="M100 18c-6 6-10 16-10 26 4-6 6-10 12-12-2-4 0-10 4-14z" fill="url(#mane)"/>
    <circle cx="117" cy="20" r="1.6" fill="#2b145a"/>
    <g class="leg l3"><rect x="50" y="52" width="6" height="34" rx="3" fill="#fff"/></g>
    <g class="leg l4"><rect x="82" y="52" width="6" height="34" rx="3" fill="#fff"/></g>
  </svg>`;

  const FAIRY = (h) => `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="fg${h}"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="hsl(${h} 100% 75%)"/><stop offset="1" stop-color="hsl(${h} 100% 70%)" stop-opacity="0"/></radialGradient></defs>
    <circle cx="20" cy="20" r="18" fill="url(#fg${h})"/>
    <g class="fwing"><ellipse cx="14" cy="15" rx="7" ry="4" fill="#fff" opacity=".7" transform="rotate(-30 14 15)"/><ellipse cx="26" cy="15" rx="7" ry="4" fill="#fff" opacity=".7" transform="rotate(30 26 15)"/></g>
    <circle cx="20" cy="20" r="2.4" fill="#fff"/>
  </svg>`;

  const PHOENIX = `<svg viewBox="0 0 220 90" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="pf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff2d00" stop-opacity="0"/><stop offset=".4" stop-color="#ff6a00"/><stop offset="1" stop-color="#ffd166"/></linearGradient>
    <linearGradient id="pw" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff6a00"/><stop offset="1" stop-color="#ffe08a"/></linearGradient></defs>
    <path d="M0 50c40-6 70 6 100 0-30 14-60 14-100 10z" fill="url(#pf)"/>
    <path d="M10 62c40 0 64-6 92-10-26 16-56 20-92 16z" fill="url(#pf)" opacity=".7"/>
    <path class="pwing" d="M140 46c-10-24-34-40-66-44 18 12 22 22 20 30-10-6-24-6-36-2 20 8 50 18 82 18z" fill="url(#pw)"/>
    <path d="M98 50c20-10 48-12 70-6l20-8 14 6-12 4c-8 8-24 14-42 14-20 0-38-4-50-10z" fill="#ff8c1a"/>
    <circle cx="196" cy="40" r="1.8" fill="#3a0a00"/>
  </svg>`;

  /* ---------------- ROMANCE ---------------- */
  const ROSE = (s, pal) => {
    const P = pal || ["#f48fb1", "#ec6a95", "#d6336c", "#b0244f", "#8c1b3f", "#4c8a4f", "#5aa25e"];
    const petals = [];
    [{ n: 6, r: 0, d: 0 }, { n: 5, r: 30, d: .25 }, { n: 4, r: 12, d: .5 }, { n: 3, r: 50, d: .75 }].forEach((L, li) => {
      const len = 42 - li * 8;
      for (let i = 0; i < L.n; i++) {
        const a = L.r + i * (360 / L.n);
        petals.push(`<g transform="rotate(${a} 60 60)"><path class="p" style="animation-delay:${s + L.d + i * .05}s" fill="${P[li]}" stroke="${P[4]}" stroke-opacity=".3" d="M60 60C${60 - len * .55} ${60 - len * .5} ${60 - len * .35} ${60 - len} 60 ${60 - len}C${60 + len * .35} ${60 - len} ${60 + len * .55} ${60 - len * .5} 60 60z"/></g>`);
      }
    });
    return `<svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">
      <path d="M60 80 C58 105 62 125 60 150" stroke="${P[5]}" stroke-width="4" fill="none"/>
      <path class="leaf" style="animation-delay:${s}s" fill="${P[6]}" d="M60 112c14-12 30-12 40-4-12 8-26 10-40 4z"/>
      <path class="leaf" style="animation-delay:${s + .1}s" fill="${P[5]}" d="M60 124c-14-10-30-10-38-2 12 7 26 8 38 2z" transform="scale(-1 1) translate(-120 0)"/>
      ${petals.join("")}
      <circle class="p" style="animation-delay:${s + 1}s" cx="60" cy="58" r="7" fill="${P[4]}"/>
    </svg>`;
  };
  const DARK_ROSE = ["#5a0a1e", "#7a0f2a", "#9b1236", "#3d0612", "#1a0207", "#2b1a1d", "#3a2226"];

  /* ---------------- DETECTIVE ---------------- */
  const LENS = `<svg viewBox="0 0 150 150" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="lg" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffbe8" stop-opacity=".6"/><stop offset=".7" stop-color="#fff3c4" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <circle cx="60" cy="60" r="44" fill="url(#lg)" stroke="#3b2d1f" stroke-width="9"/>
    <circle cx="60" cy="60" r="44" fill="none" stroke="#b08d57" stroke-width="3"/>
    <path d="M44 38a26 26 0 0 1 22-8" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
    <path d="M92 92l12 12" stroke="#b08d57" stroke-width="12" stroke-linecap="round"/>
    <path d="M102 102l32 32" stroke="#3b2d1f" stroke-width="15" stroke-linecap="round"/>
  </svg>`;
  const PRINT = `<svg viewBox="0 0 50 64" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#2a2118" stroke-width="2">
    ${[6, 11, 16, 21].map((r) => `<ellipse cx="25" cy="34" rx="${r}" ry="${r * 1.3}"/>`).join("")}<path d="M25 34v4"/></svg>`;
  const SHOE = `<svg viewBox="0 0 20 44" xmlns="http://www.w3.org/2000/svg" fill="#2a2118"><path d="M10 0c6 0 9 6 9 14s-3 12-4 14H5C4 26 1 22 1 14S4 0 10 0z"/><rect x="4" y="32" width="12" height="11" rx="5"/></svg>`;
  const POLAROID = (label, kind) => {
    const fig = {
      man: `<circle cx="40" cy="30" r="11" fill="#3b2d1f"/><path d="M18 66c2-16 10-24 22-24s20 8 22 24z" fill="#3b2d1f"/><path d="M26 22h28l-4-8H30z" fill="#2a2118"/><rect x="22" y="21" width="36" height="4" fill="#2a2118"/>`,
      house: `<path d="M16 66V40l24-18 24 18v26z" fill="#3b2d1f"/><rect x="34" y="48" width="12" height="18" fill="#e6d7b4"/>`,
      key: `<circle cx="28" cy="40" r="10" fill="none" stroke="#3b2d1f" stroke-width="5"/><path d="M38 40h26M56 40v8M62 40v6" stroke="#3b2d1f" stroke-width="5"/>`,
      q: `<text x="40" y="58" text-anchor="middle" font-family="Special Elite,monospace" font-size="44" fill="#3b2d1f">?</text>`,
    }[kind];
    return `<svg viewBox="0 0 80 96" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="96" fill="#fbf7ee"/><rect x="6" y="6" width="68" height="64" fill="#cdbb95"/>${fig}<text x="40" y="86" text-anchor="middle" font-family="Special Elite,monospace" font-size="9" fill="#2a2118">${label}</text></svg>`;
  };

  /* ---------------- HORROR ---------------- */
  const BAT = `<svg viewBox="0 0 56 28" xmlns="http://www.w3.org/2000/svg"><g class="w" fill="#050404">
    <path d="M28 10c-3-4-7-4-10-2-4-4-10-6-18-4 6 3 8 8 8 12 4-2 7-1 9 2 3-3 7-3 11-1 4-2 8-2 11 1 2-3 5-4 9-2 0-4 2-9 8-12-8-2-14 0-18 4-3-2-7-2-10 2z"/>
    <circle cx="25.5" cy="12" r=".9" fill="#ff2a1a"/><circle cx="30.5" cy="12" r=".9" fill="#ff2a1a"/></g></svg>`;
  const GHOST = (id = "g") => `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f1ea" stop-opacity=".95"/><stop offset=".7" stop-color="#d9d2cc" stop-opacity=".6"/><stop offset="1" stop-color="#d9d2cc" stop-opacity="0"/></linearGradient></defs>
    <path class="gbody" fill="url(#${id})" d="M60 6C30 6 14 30 14 60v70c8-6 12 8 20 2s10 10 18 4 10 12 18 4 12 8 18-2 8 8 18 2V60C106 30 90 6 60 6z"/>
    <path d="M14 70c-10 4-16 14-14 24 6-8 10-10 16-10zM106 70c10 4 16 14 14 24-6-8-10-10-16-10z" fill="url(#${id})"/>
    <ellipse cx="44" cy="56" rx="8" ry="12" fill="#120c0c"/><ellipse cx="76" cy="56" rx="8" ry="12" fill="#120c0c"/>
    <ellipse cx="60" cy="88" rx="9" ry="13" fill="#120c0c"/>
  </svg>`;
  const HAND = `<svg viewBox="0 0 60 80" xmlns="http://www.w3.org/2000/svg" fill="#7a0b08"><path d="M14 78c-6-10-12-24-12-34 0-6 6-6 8 0l4 10V12c0-6 8-6 8 0v26-32c0-6 8-6 8 0v32-28c0-6 8-6 8 0v30-20c0-6 8-6 8 0v34c0 14-6 24-12 28z"/><path d="M20 78v2M36 78c0 6 2 10 0 14" stroke="#7a0b08" stroke-width="3"/></svg>`;
  const CHALK = `<svg viewBox="0 0 260 140" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#efe9e2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 3">
    <circle cx="40" cy="50" r="20"/><path d="M58 60c10 2 22-8 34-6l40 4c10-16 24-30 40-30M132 58c18 4 34 0 50 10M92 54c-4 18 6 34 4 50 2 8 14 8 14 0l4-40M132 70c10 8 8 30 26 38 6 4 14-4 8-10l-18-28c20 8 40 20 60 18 8 0 8-10 0-12l-48-10"/></svg>`;
  const TREE = `<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#050404" stroke-linecap="round"><path d="M110 300c-6-60-4-110 4-150" stroke-width="16"/><path d="M114 160c-20-30-50-40-80-46M112 190c20-34 50-44 76-46M114 130c4-40 -8-70-30-96M82 120c-10-24-30-32-50-30M150 150c20-18 30-40 30-60M60 112c-16 10-30 10-44 4M98 66c8-20 24-30 40-34" stroke-width="7"/><path d="M36 114c-8-6-18-4-24 2M180 90c4-10 2-20-6-26M84 34c-6-10-14-14-24-12" stroke-width="4"/></svg>`;

  /* ---------------- DARK ROMANCE ---------------- */
  const VINE = (flip) => `<svg viewBox="0 0 260 420" xmlns="http://www.w3.org/2000/svg" ${flip ? 'style="transform:scaleX(-1)"' : ""}>
    <path class="vine" d="M0 420C40 360 20 300 60 250s100-40 110-110c6-50-30-80-10-130" fill="none" stroke="#4a1a26" stroke-width="5" stroke-linecap="round"/>
    <path class="vine" style="animation-delay:.8s" d="M60 250c-30-20-40-50-30-80M110 200c30 0 50-20 60-40M160 120c-30-10-40-40-30-60" fill="none" stroke="#4a1a26" stroke-width="3" stroke-linecap="round"/>
    <g fill="#4a1a26" class="thorns">${[[30, 330], [52, 268], [96, 222], [150, 176], [168, 110], [158, 52]].map(([x, y]) => `<path d="M${x} ${y}l10-6-4 10z"/>`).join("")}</g>
    <g class="leafs" fill="#3a2226">${[[40, 300], [120, 200], [165, 140]].map(([x, y]) => `<path d="M${x} ${y}c14-10 30-8 36 2-12 8-26 8-36-2z"/>`).join("")}</g>
  </svg>`;
  const CANDLE = `<svg viewBox="0 0 60 160" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="cg"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>
    <linearGradient id="cw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a0c12"/><stop offset=".5" stop-color="#5a1422"/><stop offset="1" stop-color="#2a0c12"/></linearGradient></defs>
    <circle class="glow" cx="30" cy="40" r="30" fill="url(#cg)"/>
    <path class="flame" d="M30 22c7 10 8 18 0 26-8-8-7-16 0-26z" fill="#ffc46b"/>
    <path class="flame" d="M30 32c3 5 4 9 0 13-4-4-3-8 0-13z" fill="#fff4d6"/>
    <path d="M30 48v6" stroke="#111" stroke-width="2"/>
    <path d="M14 56c0-4 32-4 32 0v104H14z" fill="url(#cw)"/>
    <path d="M14 56c0 6 4 10 6 22 2-12 4-14 4-20 2 8 4 12 6 16 2-6 4-10 4-16 4 4 6 10 6 14 2-8 4-12 6-16z" fill="#7a1a2c"/>
  </svg>`;

  function el(cls, style, html) {
    const d = document.createElement("div");
    d.className = cls;
    if (style) d.style.cssText = style;
    if (html) d.innerHTML = html;
    return d;
  }

  let timers = [], raf = 0;
  const calm = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  function every(ms, fn) { timers.push(setInterval(() => { if (!calm() && !document.hidden) fn(); }, ms)); }

  function wanderPath(W, H) {
    let x = rnd(0, W), y = rnd(H * .1, H * .8), d = `M${x | 0} ${y | 0}`;
    for (let i = 0; i < 4; i++) {
      const nx = rnd(0, W), ny = rnd(H * .05, H * .85);
      d += ` C${rnd(0, W) | 0} ${rnd(0, H) | 0} ${rnd(0, W) | 0} ${rnd(0, H) | 0} ${nx | 0} ${ny | 0}`;
    }
    return d;
  }

  function build(genre) {
    const s = document.getElementById("scene");
    if (!s) return;
    s.innerHTML = "";
    timers.forEach(clearInterval); timers = [];
    cancelAnimationFrame(raf);
    const W = window.innerWidth, H = window.innerHeight;
    const small = W < 600;

    if (genre === "fantasy") {
      s.appendChild(el("moon"));
      for (let i = 0; i < (small ? 40 : 90); i++)
        s.appendChild(el("star", `left:${rnd(0, 100)}%;top:${rnd(0, 70)}%;animation-delay:${rnd(0, 3)}s;opacity:${rnd(.2, .9)}`));
      for (let i = 0; i < 2; i++) s.appendChild(el("shoot", `top:${rnd(5, 35)}%;left:${rnd(20, 90)}%;animation-delay:${i * 7 + rnd(0, 4)}s`));
      s.appendChild(el("castle", "", CASTLE));
      const dragons = [
        { y: H * .14, s: small ? .55 : .95, dur: 26, delay: -6 },
        { y: H * .42, s: small ? .32 : .45, dur: 40, delay: -24 },
      ];
      dragons.forEach((d, i) => s.appendChild(el("dragon", `--y0:${d.y}px;--s:${d.s};animation-duration:${d.dur}s;animation-delay:${d.delay}s`, DRAGON(i))));
      s.appendChild(el("phoenix", `--y0:${H * .3}px;animation-delay:-${rnd(5, 30)}s`, PHOENIX));
      s.appendChild(el("unicorn", `animation-delay:-${rnd(0, 20)}s`, UNICORN));
      for (let i = 0; i < (small ? 4 : 8); i++) {
        const f = el("fairy", `offset-path:path('${wanderPath(W, H)}');animation-duration:${rnd(22, 40)}s;animation-delay:-${rnd(0, 40)}s`, FAIRY(pick([300, 190, 50, 140, 260])));
        s.appendChild(f);
      }
      for (let i = 0; i < (small ? 8 : 18); i++)
        s.appendChild(el("ember", `left:${rnd(0, 100)}%;--dx:${rnd(-80, 80)}px;animation-duration:${rnd(9, 18)}s;animation-delay:${rnd(-18, 0)}s`));
    }

    if (genre === "romance" || genre === "darkromance") {
      const dark = genre === "darkromance";
      if (dark) {
        s.appendChild(el("dr-moon"));
        s.appendChild(el("vine-wrap left", "", VINE(false)));
        s.appendChild(el("vine-wrap right", "", VINE(true)));
        s.appendChild(el("candle c1", "", CANDLE));
        if (!small) s.appendChild(el("candle c2", "", CANDLE));
        s.appendChild(el("lace"));
      }
      const spots = small
        ? [["left:-18px;bottom:60px", 0], ["right:-14px;top:70px", .6]]
        : dark ? [["left:110px;top:28vh", 2.2], ["right:130px;top:18vh", 2.6], ["left:40px;bottom:30vh", 3]]
          : [["left:-10px;bottom:20px", 0], ["right:2vw;top:80px", .5], ["right:-10px;bottom:30px", 1], ["left:30vw;bottom:-30px;transform:scale(.7)", 1.4]];
      const roses = spots.map(([pos, delay]) => {
        const r = el("rose", pos + (small ? ";width:90px;height:112px" : dark ? ";width:110px;height:138px" : ";width:130px;height:162px"), ROSE(delay, dark && DARK_ROSE));
        s.appendChild(r);
        return r;
      });
      every(9000, () => { const r = pick(roses); r.innerHTML = ROSE(0, dark && DARK_ROSE); });
      for (let i = 0; i < (small ? 10 : 20); i++)
        s.appendChild(el("petal" + (dark ? " dark" : ""), `left:${rnd(0, 100)}%;--dx:${rnd(-120, 120)}px;animation-duration:${rnd(10, 20)}s;animation-delay:${rnd(-20, 0)}s`));
      if (!dark) for (let i = 0; i < (small ? 5 : 10); i++)
        s.appendChild(el("heart", `left:${rnd(0, 100)}%;--dx:${rnd(-60, 60)}px;font-size:${rnd(12, 26)}px;animation-duration:${rnd(14, 26)}s;animation-delay:${rnd(-26, 0)}s`, "♥"));
    }

    if (genre === "detective") {
      s.appendChild(el("blinds"));
      if (!small) {
        const board = el("board");
        const items = [["PODOZRIVÝ", "man", 4, 16, -6], ["ADRESA", "house", 12, 52, 5], ["KĽÚČ?", "key", 86, 22, 7], ["KTO?", "q", 80, 60, -4]];
        board.innerHTML = `<svg class="strings" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M8 22L16 58M8 22L84 28M16 58L84 66M84 28L84 66" stroke="#a8261d" stroke-width=".25" fill="none" vector-effect="non-scaling-stroke"/></svg>` +
          items.map(([l, k, x, y, r]) => `<div class="pol" style="left:${x}%;top:${y}%;transform:rotate(${r}deg)">${POLAROID(l, k)}<i></i></div>`).join("") +
          `<div class="note" style="left:3%;top:76%;transform:rotate(-3deg)">Kde bol o 21:00?</div><div class="note" style="left:84%;top:84%;transform:rotate(4deg)">Alibi nesedí!</div>`;
        s.appendChild(board);
      }
      ["DÔVERNÉ", "DÔKAZ Č. 7", "SPIS UZAVRETÝ?"].forEach((t, i) => s.appendChild(el("stamp", `left:${[30, 58, 40][i]}%;top:${[70, 12, 90][i]}%`, t)));
      for (let i = 0; i < 4; i++) s.appendChild(el("print", `left:${rnd(25, 75)}%;top:${rnd(20, 90)}%;animation-delay:${i * 2}s;transform:rotate(${rnd(-40, 40)}deg)`, PRINT));
      // footprints walking along the bottom
      const steps = small ? 8 : 14;
      for (let i = 0; i < steps; i++)
        s.appendChild(el("shoe", `left:${4 + i * (92 / steps)}%;bottom:${6 + (i % 2) * 3}vh;animation-delay:${i * .6}s;transform:rotate(${80 + rnd(-6, 6)}deg)`, SHOE));
      const spot = el("spot"); const lens = el("lens", "", LENS);
      s.appendChild(spot); s.appendChild(lens);
      if (!calm()) {
        const t0 = performance.now();
        const tick = (t) => {
          const k = (t - t0) / 1000;
          const x = W * (.5 + .38 * Math.sin(k * .23)), y = H * (.5 + .32 * Math.sin(k * .37 + 1));
          lens.style.transform = `translate(${x - 60}px,${y - 60}px) rotate(${Math.sin(k * .5) * 12}deg)`;
          spot.style.setProperty("--x", x + "px"); spot.style.setProperty("--y", y + "px");
          if (!calm()) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } else lens.style.transform = `translate(${W * .7}px,${H * .6}px)`;
    }

    if (genre === "horror") {
      s.appendChild(el("h-moon"));
      if (!small) s.appendChild(el("tree", "", TREE));
      [12, 45, 75].forEach((t, i) => s.appendChild(el("fog", `top:${t}%;animation-duration:${30 + i * 12}s;animation-direction:${i % 2 ? "reverse" : "normal"}`)));
      s.appendChild(el("chalk", "", CHALK));
      s.appendChild(el("tape t1", "", "<span>" + "MIESTO ČINU · NEVSTUPOVAŤ · ".repeat(8) + "</span>"));
      if (!small) s.appendChild(el("tape t2", "", "<span>" + "POLÍCIA · NEVSTUPOVAŤ · ".repeat(8) + "</span>"));
      [[3, 30, -14], [92, 44, 18], [6, 64, 8]].slice(0, small ? 1 : 3).forEach(([l, t, r], i) => s.appendChild(el("hand", `left:${l}%;top:${t}%;transform:rotate(${r}deg);animation-delay:${i * 4}s`, HAND)));
      for (let i = 0; i < (small ? 2 : 4); i++)
        s.appendChild(el("ghost", `left:${rnd(5, 85)}%;top:${rnd(10, 60)}%;--dx:${rnd(-120, 120)}px;animation-duration:${rnd(14, 22)}s;animation-delay:-${rnd(0, 20)}s;width:${small ? 70 : rnd(80, 130)}px`, GHOST("gh" + i)));
      for (let i = 0; i < (small ? 3 : 6); i++)
        s.appendChild(el("bat", `--y0:${rnd(H * .08, H * .6)}px;animation-duration:${rnd(9, 18)}s;animation-delay:${rnd(-18, 0)}s`, BAT));
      [[6, 80], [88, 62], [70, 90]].forEach(([l, t], i) => s.appendChild(el("eyes", `left:${l}%;top:${t}%;animation-delay:${i * 3.7}s`)));
      for (let i = 0; i < (small ? 3 : 7); i++) s.appendChild(el("drip", `left:${rnd(2, 98)}%;animation-delay:${rnd(0, 12)}s;animation-duration:${rnd(6, 12)}s`));
      s.appendChild(el("flicker"));
    }

    if (genre === "neutral") {
      for (let i = 0; i < (small ? 6 : 12); i++)
        s.appendChild(el("dust", `left:${rnd(0, 100)}%;--dx:${rnd(-40, 40)}px;animation-duration:${rnd(30, 50)}s;animation-delay:${rnd(-50, 0)}s`));
    }
  }

  function celebrate(genre) {
    const c = document.getElementById("celebrate");
    if (!c || calm()) return;
    c.innerHTML = "";
    try { if (c.showPopover) { if (c.matches(":popover-open")) c.hidePopover(); c.showPopover(); } } catch (e) {}
    const burst = (n, ch, cols, delay = 0) => { for (let i = 0; i < n; i++) c.appendChild(el("burst", `--dx:${rnd(-320, 320)}px;--dy:${rnd(-280, 220)}px;--r:${rnd(-90, 90)}deg;color:${pick(cols)};animation-delay:${delay + rnd(0, .6)}s`, ch)); };
    if (genre === "fantasy") {
      const d = el("big-dragon", "", DRAGON("big"));
      d.querySelector(".fire").style.animation = "breath 1.4s ease-in 2";
      c.appendChild(d);
      burst(24, "✦", ["#f5c451", "#ffe08a", "#c9a7ff"]);
    } else if (genre === "romance") {
      c.appendChild(el("big-rose", "", ROSE(0)));
      burst(26, "♥", ["#d6336c", "#f48fb1", "#ff8fab"], .6);
    } else if (genre === "darkromance") {
      c.appendChild(el("big-rose", "", ROSE(0, DARK_ROSE)));
      for (let i = 0; i < 40; i++) c.appendChild(el("confetti petalc", `left:${rnd(0, 100)}%;--dx:${rnd(-120, 120)}px;animation-delay:${rnd(.5, 1.5)}s`));
    } else if (genre === "detective") {
      c.appendChild(el("case-closed", "", "PRÍPAD UZAVRETÝ"));
    } else if (genre === "horror") {
      c.appendChild(el("spook", "", GHOST("cg")));
    } else {
      const cols = ["#e8483b", "#263b5e", "#f2a516", "#3fa37a", "#6c8ee0"];
      for (let i = 0; i < 60; i++)
        c.appendChild(el("confetti", `left:${rnd(0, 100)}%;background:${cols[i % 5]};--dx:${rnd(-120, 120)}px;animation-delay:${rnd(0, .8)}s;border-radius:${i % 2 ? "50%" : "2px"}`));
    }
    clearTimeout(celebrate.t);
    celebrate.t = setTimeout(() => { c.innerHTML = ""; try { c.hidePopover && c.hidePopover(); } catch (e) {} }, 4200);
  }

  const SWATCH = {
    neutral: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#f6f3ee"/><rect x="18" y="16" width="34" height="54" rx="3" fill="#263b5e"/><rect x="56" y="22" width="30" height="48" rx="3" fill="#c9bfae"/><rect x="90" y="12" width="32" height="58" rx="3" fill="#e8dfd0"/><path d="M40 16v18l5-4 5 4V16z" fill="#e8483b"/><rect x="10" y="70" width="140" height="4" fill="#d8cfbf"/></svg>`,
    fantasy: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#120d2b"/><circle cx="134" cy="18" r="10" fill="#f3d98a"/><g fill="#fff">${Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 37) % 160}" cy="${(i * 23) % 50}" r=".9"/>`).join("")}</g><g transform="translate(0 30) scale(.135 .19)">${strip(CASTLE)}</g><g transform="translate(8 10) scale(.3)">${strip(DRAGON("sw"))}</g></svg>`,
    romance: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#ffeef2"/><g transform="translate(52 4) scale(.5)">${strip(ROSE(0)).replace(/class="(p|leaf)"/g, "")}</g><text x="18" y="40" font-size="16" fill="#f48fb1">♥</text><text x="130" y="70" font-size="12" fill="#d6336c">♥</text></svg>`,
    darkromance: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#0d0709"/><circle cx="128" cy="20" r="11" fill="#c7a3a8" opacity=".6"/><g transform="translate(-6 -6) scale(.24)">${strip(VINE(false)).replace(/class="vine"/g, "")}</g><g transform="translate(56 6) scale(.48)">${strip(ROSE(0, DARK_ROSE)).replace(/class="(p|leaf)"/g, "")}</g><g transform="translate(120 34) scale(.3)">${strip(CANDLE).replace(/class="(flame|glow)"/g, "")}</g></svg>`,
    detective: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#e9dfc8"/><g opacity=".25">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${-20 + i * 34} 0l40 86h-14l-40-86z" fill="#2a2118"/>`).join("")}</g><g transform="translate(14 10) rotate(-6) scale(.5)">${strip(POLAROID("PODOZRIVÝ", "man"))}</g><path d="M40 30L110 40" stroke="#a8261d" stroke-width="1"/><circle cx="108" cy="40" r="20" fill="#fff8e0" fill-opacity=".6" stroke="#3b2d1f" stroke-width="5"/><path d="M122 54l18 18" stroke="#3b2d1f" stroke-width="7" stroke-linecap="round"/></svg>`,
    horror: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#0a0909"/><ellipse cx="80" cy="96" rx="110" ry="40" fill="#3a0b0b"/><circle cx="128" cy="24" r="11" fill="#e8dccd" fill-opacity=".85"/><g transform="translate(18 18) scale(.32)">${strip(GHOST("sg"))}</g><g transform="translate(70 30) scale(.6)" fill="#000">${strip(BAT)}</g><path d="M60 86l100-40v12L72 86z" fill="#f2c200"/><path d="M0 0h160v6c-8 0-8 10-12 10s-4-10-10-10-6 14-10 14-4-14-12-14-6 8-10 8-6-8-14-8-6 12-10 12-6-12-14-12-6 6-10 6-6-6-12-6-6 10-12 10S12 6 0 6z" fill="#b0150f"/></svg>`,
  };

  window.ZScenes = { build, celebrate, SWATCH };
})();
