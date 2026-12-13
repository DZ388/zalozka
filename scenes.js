/* Záložka – animated genre scenes, celebrations and theme swatches. Decorative only. */
(function () {
  const rnd = (a, b) => a + Math.random() * (b - a);

  const DRAGON = (id) => `
<svg class="dragon-svg" viewBox="0 0 320 140" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="db${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b2a9c"/><stop offset="1" stop-color="#1d0f3d"/></linearGradient>
    <linearGradient id="dw${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3fd0"/><stop offset="1" stop-color="#2b145a"/></linearGradient>
    <linearGradient id="df${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#ffb347"/><stop offset="1" stop-color="#ff3d00" stop-opacity="0"/></linearGradient>
  </defs>
  <path class="wing-a" fill="#24104d" d="M112 66C108 40 96 18 72 2c7 17 5 26-3 32-8-6-20-8-32-6 12 8 16 16 14 24-8-2-18 0-26 6 20 4 48 8 87 12z"/>
  <g class="tail"><path fill="url(#db${id})" d="M100 78C70 85 45 100 22 92c-8-3-14 3-18 10 10-5 18-2 24 2-6 2-10 7-12 13 8-6 16-8 24-6 30 2 55-10 64-25z"/></g>
  <path fill="url(#db${id})" stroke="#f5c451" stroke-opacity=".35" stroke-width="1" d="M88 74c10-14 40-16 62-12 10 2 18-4 26-10l6-2c6-4 14-4 20 0l10 4-8 4 6 4h-12c-8 2-14 6-20 10-10 8-28 16-50 16-18 0-32-4-40-14z"/>
  <path fill="#1d0f3d" d="M116 86l-4 16 6-2 2-12zM146 84l2 16 6-3-2-13z"/>
  <path fill="#f5c451" d="M194 47l-7-12 11 11zM200 46l-2-13 7 12z"/>
  <circle cx="200" cy="52" r="1.8" fill="#ffd84d"/>
  <path fill="#f5c451" fill-opacity=".55" d="M118 70l8-6 8 6 8-6 8 6 8-6 8 5"/>
  <path class="wing-b" fill="url(#dw${id})" stroke="#f5c451" stroke-opacity=".4" stroke-width="1" d="M118 68C122 40 140 16 168 4c-6 16-4 26 4 32 10-6 22-7 34-4-12 6-16 14-14 22 8-2 18 0 26 6-22 3-56 6-100 8z"/>
  <path fill="none" stroke="#f5c451" stroke-opacity=".35" stroke-width="1" d="M120 68L168 6M120 68l52 30M120 68l72-16M120 68l98 4"/>
  <path class="fire" fill="url(#df${id})" d="M212 55c18-10 38-6 58-16-8 12 10 16 30 14-18 8-38 6-50 16-8-8-24-6-38-11z"/>
</svg>`;

  const ROSE = (s) => {
    const petals = [];
    const layers = [
      { n: 6, r: 0, col: "#f48fb1", d: 0 },
      { n: 5, r: 30, col: "#ec6a95", d: .25 },
      { n: 4, r: 12, col: "#d6336c", d: .5 },
      { n: 3, r: 50, col: "#b0244f", d: .75 },
    ];
    layers.forEach((L, li) => {
      const len = 42 - li * 8;
      for (let i = 0; i < L.n; i++) {
        const a = L.r + i * (360 / L.n);
        petals.push(`<g transform="rotate(${a} 60 60)"><path class="p" style="animation-delay:${s + L.d + i * .05}s" fill="${L.col}" stroke="#8c1b3f" stroke-opacity=".25" d="M60 60C${60 - len * .55} ${60 - len * .5} ${60 - len * .35} ${60 - len} 60 ${60 - len}C${60 + len * .35} ${60 - len} ${60 + len * .55} ${60 - len * .5} 60 60z"/></g>`);
      }
    });
    return `<svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">
      <path d="M60 80 C58 105 62 125 60 150" stroke="#4c8a4f" stroke-width="4" fill="none"/>
      <path class="leaf" style="animation-delay:${s}s" fill="#5aa25e" d="M60 112c14-12 30-12 40-4-12 8-26 10-40 4z"/>
      <path class="leaf" style="animation-delay:${s + .1}s" fill="#4c8a4f" d="M60 124c-14-10-30-10-38-2 12 7 26 8 38 2z" transform="scale(-1 1) translate(-120 0)"/>
      ${petals.join("")}
      <circle class="p" style="animation-delay:${s + 1}s" cx="60" cy="58" r="7" fill="#8c1b3f"/>
    </svg>`;
  };

  const LENS = `<svg viewBox="0 0 150 150" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="lg" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffbe8" stop-opacity=".55"/><stop offset=".7" stop-color="#fff3c4" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <circle cx="60" cy="60" r="44" fill="url(#lg)" stroke="#3b2d1f" stroke-width="9" opacity=".55"/>
    <circle cx="60" cy="60" r="44" fill="none" stroke="#b08d57" stroke-width="3" opacity=".6"/>
    <path d="M44 38a26 26 0 0 1 22-8" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".5"/>
    <path d="M92 92l40 40" stroke="#3b2d1f" stroke-width="15" stroke-linecap="round" opacity=".55"/>
  </svg>`;

  const PRINT = `<svg viewBox="0 0 50 64" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#2a2118" stroke-width="2">
    ${[6, 11, 16, 21].map((r) => `<ellipse cx="25" cy="34" rx="${r}" ry="${r * 1.3}"/>`).join("")}
    <path d="M25 34v4"/></svg>`;

  const BAT = `<svg viewBox="0 0 56 28" xmlns="http://www.w3.org/2000/svg"><g class="w" fill="#050404">
    <path d="M28 10c-3-4-7-4-10-2-4-4-10-6-18-4 6 3 8 8 8 12 4-2 7-1 9 2 3-3 7-3 11-1 4-2 8-2 11 1 2-3 5-4 9-2 0-4 2-9 8-12-8-2-14 0-18 4-3-2-7-2-10 2z"/>
    <circle cx="25.5" cy="12" r=".9" fill="#ff2a1a"/><circle cx="30.5" cy="12" r=".9" fill="#ff2a1a"/></g></svg>`;

  const GHOST = `<svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg"><path fill="#f3ede6" fill-opacity=".9" d="M60 6C30 6 14 30 14 60v80l14-12 12 12 10-12 10 12 10-12 10 12 12-12 14 12V60C106 30 90 6 60 6z"/><ellipse cx="44" cy="58" rx="7" ry="10" fill="#120c0c"/><ellipse cx="76" cy="58" rx="7" ry="10" fill="#120c0c"/><ellipse cx="60" cy="86" rx="9" ry="12" fill="#120c0c"/></svg>`;

  function el(cls, style, html) {
    const d = document.createElement("div");
    d.className = cls;
    if (style) d.style.cssText = style;
    if (html) d.innerHTML = html;
    return d;
  }

  let roseTimer = null;

  function build(genre) {
    const s = document.getElementById("scene");
    if (!s) return;
    s.innerHTML = "";
    clearInterval(roseTimer);
    const W = window.innerWidth, H = window.innerHeight;
    const small = W < 600;

    if (genre === "fantasy") {
      s.appendChild(el("moon"));
      for (let i = 0; i < (small ? 40 : 90); i++)
        s.appendChild(el("star", `left:${rnd(0, 100)}%;top:${rnd(0, 100)}%;animation-delay:${rnd(0, 3)}s;opacity:${rnd(.2, .9)};transform:scale(${rnd(.6, 1.6)})`));
      const dragons = [
        { y: H * .2, s: small ? .6 : 1.05, dur: 24, delay: -4 },
        { y: H * .55, s: small ? .35 : .5, dur: 38, delay: -22 },
      ];
      if (!small) dragons.push({ y: H * .78, s: .32, dur: 47, delay: -35 });
      dragons.forEach((d, i) => {
        const dg = el("dragon", `--y0:${d.y}px;--s:${d.s};animation-duration:${d.dur}s;animation-delay:${d.delay}s;width:300px;height:132px`, DRAGON(i));
        s.appendChild(dg);
      });
      for (let i = 0; i < (small ? 10 : 22); i++)
        s.appendChild(el("ember", `left:${rnd(0, 100)}%;--dx:${rnd(-80, 80)}px;animation-duration:${rnd(8, 18)}s;animation-delay:${rnd(-18, 0)}s;transform:scale(${rnd(.5, 1.3)})`));
    }

    if (genre === "romance") {
      const spots = small
        ? [["left:-18px;bottom:60px", 0], ["right:-14px;top:70px", .6]]
        : [["left:-10px;bottom:20px", 0], ["right:2vw;top:80px", .5], ["right:-10px;bottom:30px", 1], ["left:30vw;bottom:-30px;transform:scale(.7)", 1.4]];
      const roses = spots.map(([pos, delay]) => {
        const r = el("rose", pos + (small ? ";width:90px;height:112px" : ";width:130px;height:162px"), ROSE(delay));
        s.appendChild(r);
        return r;
      });
      // re-bloom one rose every few seconds
      roseTimer = setInterval(() => {
        if (document.documentElement.classList.contains("calm")) return;
        const r = roses[Math.floor(Math.random() * roses.length)];
        r.innerHTML = ROSE(0);
      }, 9000);
      for (let i = 0; i < (small ? 10 : 20); i++)
        s.appendChild(el("petal", `left:${rnd(0, 100)}%;--dx:${rnd(-120, 120)}px;animation-duration:${rnd(10, 20)}s;animation-delay:${rnd(-20, 0)}s;transform:scale(${rnd(.7, 1.3)})`));
      for (let i = 0; i < (small ? 5 : 10); i++)
        s.appendChild(el("heart", `left:${rnd(0, 100)}%;--dx:${rnd(-60, 60)}px;font-size:${rnd(12, 26)}px;animation-duration:${rnd(14, 26)}s;animation-delay:${rnd(-26, 0)}s`, "♥"));
    }

    if (genre === "detective") {
      ["DÔVERNÉ", "DÔKAZ Č. 7", "SPIS UZAVRETÝ?"].forEach((t, i) =>
        s.appendChild(el("stamp", `left:${[8, 70, 40][i]}%;top:${[72, 18, 88][i]}%`, t)));
      for (let i = 0; i < 6; i++)
        s.appendChild(el("print", `left:${rnd(5, 90)}%;top:${rnd(10, 90)}%;animation-delay:${i * 1.5}s;transform:rotate(${rnd(-40, 40)}deg)`, PRINT));
      s.appendChild(el("lens", "", LENS));
    }

    if (genre === "horror") {
      [12, 45, 75].forEach((t, i) => s.appendChild(el("fog", `top:${t}%;animation-duration:${30 + i * 12}s;animation-direction:${i % 2 ? "reverse" : "normal"}`)));
      for (let i = 0; i < (small ? 3 : 6); i++)
        s.appendChild(el("bat", `--y0:${rnd(H * .08, H * .6)}px;animation-duration:${rnd(9, 18)}s;animation-delay:${rnd(-18, 0)}s;transform:scale(${rnd(.6, 1.2)})`, BAT));
      [[6, 80], [88, 62], [70, 90]].forEach(([l, t], i) => s.appendChild(el("eyes", `left:${l}%;top:${t}%;animation-delay:${i * 3.7}s`)));
      s.appendChild(el("flicker"));
    }

    if (genre === "neutral") {
      for (let i = 0; i < (small ? 6 : 12); i++)
        s.appendChild(el("dust", `left:${rnd(0, 100)}%;--dx:${rnd(-40, 40)}px;animation-duration:${rnd(30, 50)}s;animation-delay:${rnd(-50, 0)}s;transform:scale(${rnd(.6, 2)})`));
    }
  }

  function celebrate(genre) {
    const c = document.getElementById("celebrate");
    if (!c) return;
    const root = document.documentElement;
    if (root.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    c.innerHTML = "";
    // show above open dialogs (top layer) where the browser supports popovers
    try { if (c.showPopover) { if (c.matches(":popover-open")) c.hidePopover(); c.showPopover(); } } catch (e) {}
    if (genre === "fantasy") {
      const d = el("big-dragon", "", DRAGON("big"));
      d.querySelector(".fire").style.animation = "breath 1.6s ease-in 2";
      c.appendChild(d);
      for (let i = 0; i < 24; i++)
        c.appendChild(el("burst", `--dx:${rnd(-300, 300)}px;--dy:${rnd(-260, 200)}px;--r:${rnd(-90, 90)}deg;color:#f5c451;animation-delay:${rnd(0, .6)}s`, "✦"));
    } else if (genre === "romance") {
      c.appendChild(el("big-rose", "", ROSE(0)));
      for (let i = 0; i < 26; i++)
        c.appendChild(el("burst", `--dx:${rnd(-320, 320)}px;--dy:${rnd(-280, 220)}px;--r:${rnd(-60, 60)}deg;color:${["#d6336c", "#f48fb1", "#ff8fab"][i % 3]};animation-delay:${rnd(.6, 1.2)}s`, "♥"));
    } else if (genre === "detective") {
      c.appendChild(el("case-closed", "", "PRÍPAD UZAVRETÝ"));
    } else if (genre === "horror") {
      c.appendChild(el("spook", "", GHOST));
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
    fantasy: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#120d2b"/><circle cx="128" cy="22" r="13" fill="#f3d98a"/><g fill="#fff">${Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 37) % 160}" cy="${(i * 23) % 60}" r=".9"/>`).join("")}</g><g transform="translate(14 26) scale(.36)"><path fill="#7c3fd0" d="M118 68C122 40 140 16 168 4c-6 16-4 26 4 32 10-6 22-7 34-4-12 6-16 14-14 22 8-2 18 0 26 6-22 3-56 6-100 8z"/><path fill="#5b2a9c" d="M88 74c10-14 40-16 62-12 10 2 18-4 26-10l6-2c6-4 14-4 20 0l10 4-8 4 6 4h-12c-8 2-14 6-20 10-10 8-28 16-50 16-18 0-32-4-40-14zM100 78C70 85 45 100 22 92c-8-3-14 3-18 10 10-5 18-2 24 2 30 2 55-10 72-14z"/><path fill="#ffb347" d="M212 55c18-10 38-6 58-16-8 12 10 16 30 14-18 8-38 6-50 16-8-8-24-6-38-11z"/></g></svg>`,
    romance: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#ffeef2"/><g transform="translate(52 4) scale(.5)">${ROSE(0).replace(/<svg[^>]*>|<\/svg>/g, "").replace(/class="(p|leaf)"/g, "")}</g><text x="18" y="40" font-size="16" fill="#f48fb1">♥</text><text x="130" y="70" font-size="12" fill="#d6336c">♥</text></svg>`,
    detective: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#e9dfc8"/><rect x="14" y="14" width="60" height="58" fill="#f7f0df" stroke="#cdbb95"/><path d="M22 28h40M22 36h44M22 44h32" stroke="#6b5a44" stroke-width="2"/><text x="20" y="64" font-family="Special Elite,monospace" font-size="9" fill="#a8261d">DÔVERNÉ</text><circle cx="108" cy="38" r="20" fill="#fff8e0" fill-opacity=".6" stroke="#3b2d1f" stroke-width="5"/><path d="M122 52l18 18" stroke="#3b2d1f" stroke-width="7" stroke-linecap="round"/></svg>`,
    horror: `<svg viewBox="0 0 160 86" preserveAspectRatio="xMidYMid slice"><rect width="160" height="86" fill="#0a0909"/><ellipse cx="80" cy="96" rx="110" ry="40" fill="#3a0b0b"/><circle cx="124" cy="22" r="12" fill="#e8dccd" fill-opacity=".85"/><g transform="translate(24 18) scale(.8)" fill="#000">${BAT.replace(/<svg[^>]*>|<\/svg>/g, "")}</g><g transform="translate(70 40) scale(.5)">${BAT.replace(/<svg[^>]*>|<\/svg>/g, "")}</g><path d="M0 0h160v6c-8 0-8 10-12 10s-4-10-10-10-6 14-10 14-4-14-12-14-6 8-10 8-6-8-14-8-6 12-10 12-6-12-14-12-6 6-10 6-6-6-12-6-6 10-12 10S12 6 0 6z" fill="#d0201a"/></svg>`,
  };

  window.ZScenes = { build, celebrate, SWATCH };
})();
