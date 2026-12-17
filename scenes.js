/* Záložka – realistic genre backdrops (free Unsplash photos) with subtle atmospheric effects.
   Decorative only; everything stops under "reduce motion" or the in-app switch. */
(function () {
  const rnd = (a, b) => a + Math.random() * (b - a);

  // Photos: Unsplash License (free to use). Hotlinked from images.unsplash.com as Unsplash recommends.
  const PHOTOS = {
    fantasy: { id: "photo-1514539079130-25950c84af65", page: "https://unsplash.com/photos/burg-eltz-castle-in-wierschem-21DP3hytVHw", desc: "Hrad Eltz v hmle" },
    romance: { id: "photo-1658446130258-1af2e3aa2feb", page: "https://unsplash.com/photos/a-pink-rose-with-water-droplets-on-it-7A0rc5YKjJI", desc: "Ružová ruža s kvapkami rosy" },
    darkromance: { id: "photo-1725610382544-c04518022d12", page: "https://unsplash.com/photos/a-person-holding-a-red-rose-in-their-hand-ysPuy59N-eM", desc: "Tmavočervená ruža" },
    detective: { id: "photo-1759423743841-16e619f3b419", page: "https://unsplash.com/photos/cobblestone-street-with-dramatic-shadows-at-night-v0A1Zn8iDDs", desc: "Mokrá dláždená ulica v noci" },
    horror: { id: "photo-1481018085669-2bc6e4f00eed", page: "https://unsplash.com/photos/person-walking-towards-house-z9hvkSDWMIM", desc: "Dom v nočnej hmle" },
    neutral: { id: "photo-1524995997946-a1c2e315a42f", page: "https://unsplash.com/photos/books-on-brown-wooden-shelf-2JIvboGLeho", desc: "Knižnica plná kníh" },
  };
  const photoUrl = (g, w) => `https://images.unsplash.com/${PHOTOS[g].id}?auto=format&fit=crop&w=${w}&q=72`;

  // Realistic dragon: 3D render (CC0 model by Grab3D) baked into an 8-frame wing-beat sprite (img/drak.webp)
  const DRAGON = `<div class="drake"></div>`;

  function el(cls, style, html) {
    const d = document.createElement("div");
    d.className = cls;
    if (style) d.style.cssText = style;
    if (html) d.innerHTML = html;
    return d;
  }
  const calm = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0;

  function build(genre) {
    const s = document.getElementById("scene");
    if (!s || !PHOTOS[genre]) return;
    s.innerHTML = "";
    cancelAnimationFrame(raf);
    const W = innerWidth, H = innerHeight, small = W < 600;
    const w = small ? 1000 : Math.min(2400, Math.ceil(W * (devicePixelRatio || 1) / 200) * 200);
    const photo = el("photo");
    const img = new Image();
    img.onload = () => photo.classList.add("ready");
    img.referrerPolicy = "no-referrer";
    img.src = photoUrl(genre, w);
    photo.style.backgroundImage = `url("${img.src}")`;
    s.appendChild(photo);
    s.appendChild(el("shade"));

    const fog = (n, op) => { for (let i = 0; i < n; i++) s.appendChild(el("mist", `top:${rnd(10, 75)}%;opacity:${op};animation-duration:${rnd(50, 90)}s;animation-delay:-${rnd(0, 60)}s;animation-direction:${i % 2 ? "reverse" : "normal"}`)); };

    if (genre === "fantasy") {
      fog(small ? 2 : 4, .55);
      for (let i = 0; i < (small ? 14 : 30); i++)
        s.appendChild(el("firefly", `left:${rnd(0, 100)}%;top:${rnd(35, 98)}%;--dx:${rnd(-80, 80)}px;--dy:${rnd(-120, -20)}px;animation-duration:${rnd(6, 14)}s,${rnd(2, 4)}s;animation-delay:-${rnd(0, 14)}s,-${rnd(0, 4)}s;--sz:${rnd(3, 7)}px`));
      s.appendChild(el("dragon far", `--y0:${H * .16}px;--s:${small ? .4 : .62};animation-duration:38s;animation-delay:-${rnd(0, 30)}s`, DRAGON));
      s.appendChild(el("dragon far", `--y0:${H * .34}px;--s:${small ? .22 : .3};animation-duration:55s;animation-delay:-${rnd(0, 50)}s;opacity:.55;filter:blur(1.4px)`, DRAGON));
    }

    if (genre === "romance" || genre === "darkromance") {
      const dark = genre === "darkromance";
      for (let i = 0; i < (small ? 8 : 16); i++)
        s.appendChild(el("bokeh" + (dark ? " dark" : ""), `left:${rnd(-5, 100)}%;top:${rnd(-5, 100)}%;--sz:${rnd(40, 150)}px;--dx:${rnd(-60, 60)}px;--dy:${rnd(-60, 60)}px;animation-duration:${rnd(14, 26)}s;animation-delay:-${rnd(0, 26)}s`));
      for (let i = 0; i < (small ? 8 : 16); i++)
        s.appendChild(el("petal real" + (dark ? " dark" : ""), `left:${rnd(0, 100)}%;--dx:${rnd(-140, 140)}px;animation-duration:${rnd(12, 22)}s;animation-delay:${rnd(-22, 0)}s;--sz:${rnd(12, 22)}px`));
      if (dark) { s.appendChild(el("candlelight")); fog(2, .3); }
    }

    if (genre === "detective") {
      s.appendChild(el("blinds"));
      for (let i = 0; i < (small ? 40 : 90); i++)
        s.appendChild(el("rain", `left:${rnd(-10, 110)}%;height:${rnd(40, 90)}px;opacity:${rnd(.12, .35)};animation-duration:${rnd(.5, .9)}s;animation-delay:-${rnd(0, 1)}s`));
      fog(2, .25);
      const spot = el("spot");
      s.appendChild(spot);
      if (!calm()) {
        const t0 = performance.now();
        const tick = (t) => {
          const k = (t - t0) / 1000;
          spot.style.setProperty("--x", W * (.5 + .4 * Math.sin(k * .17)) + "px");
          spot.style.setProperty("--y", H * (.55 + .3 * Math.sin(k * .29 + 1)) + "px");
          if (!calm()) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }
    }

    if (genre === "horror") {
      fog(small ? 3 : 5, .5);
      for (let i = 0; i < (small ? 30 : 60); i++)
        s.appendChild(el("rain soft", `left:${rnd(-10, 110)}%;height:${rnd(30, 70)}px;opacity:${rnd(.08, .2)};animation-duration:${rnd(.6, 1)}s;animation-delay:-${rnd(0, 1)}s`));
      for (let i = 0; i < (small ? 1 : 2); i++)
        s.appendChild(el("apparition", `left:${rnd(10, 80)}%;top:${rnd(30, 55)}%;--dx:${rnd(-160, 160)}px;animation-duration:${rnd(18, 26)}s;animation-delay:-${rnd(0, 20)}s`));
      s.appendChild(el("tape real", "", "<span>" + "MIESTO ČINU · NEVSTUPOVAŤ · ".repeat(10) + "</span>"));
      s.appendChild(el("lightning"));
    }

    if (genre === "neutral") {
      s.appendChild(el("sunbeam"));
      for (let i = 0; i < (small ? 12 : 26); i++)
        s.appendChild(el("mote", `left:${rnd(0, 100)}%;top:${rnd(0, 100)}%;--dx:${rnd(-50, 50)}px;--dy:${rnd(-80, 0)}px;animation-duration:${rnd(10, 20)}s;animation-delay:-${rnd(0, 20)}s`));
    }
  }

  function celebrate(genre) {
    const c = document.getElementById("celebrate");
    if (!c || calm()) return;
    c.innerHTML = "";
    try { if (c.showPopover) { if (c.matches(":popover-open")) c.hidePopover(); c.showPopover(); } } catch (e) {}
    const W = innerWidth;
    if (genre === "fantasy") {
      c.appendChild(el("glowflash gold"));
      for (let i = 0; i < 70; i++) c.appendChild(el("spark", `left:${rnd(30, 70)}%;top:${rnd(40, 60)}%;--dx:${rnd(-W * .5, W * .5)}px;--dy:${rnd(-400, 200)}px;animation-delay:${rnd(0, .5)}s;--sz:${rnd(3, 7)}px`));
      c.appendChild(el("dragon pass", "", DRAGON));
    } else if (genre === "romance" || genre === "darkromance") {
      for (let i = 0; i < 70; i++) c.appendChild(el("petal real shower" + (genre === "darkromance" ? " dark" : ""), `left:${rnd(0, 100)}%;--dx:${rnd(-160, 160)}px;animation-duration:${rnd(2.5, 4)}s;animation-delay:${rnd(0, 1)}s;--sz:${rnd(14, 26)}px`));
    } else if (genre === "detective") {
      c.appendChild(el("case-closed", "", "PRÍPAD UZAVRETÝ"));
    } else if (genre === "horror") {
      c.appendChild(el("glowflash white"));
      c.appendChild(el("apparition big"));
    } else {
      const cols = ["#e8483b", "#263b5e", "#f2a516", "#3fa37a", "#6c8ee0"];
      for (let i = 0; i < 60; i++)
        c.appendChild(el("confetti", `left:${rnd(0, 100)}%;background:${cols[i % 5]};--dx:${rnd(-120, 120)}px;animation-delay:${rnd(0, .8)}s;border-radius:${i % 2 ? "50%" : "2px"}`));
    }
    clearTimeout(celebrate.t);
    celebrate.t = setTimeout(() => { c.innerHTML = ""; try { c.hidePopover && c.hidePopover(); } catch (e) {} }, 4400);
  }

  const SWATCH = Object.fromEntries(Object.keys(PHOTOS).map((g) => [g, `<img src="${photoUrl(g, 420)}" alt="" loading="lazy" referrerpolicy="no-referrer">`]));

  window.ZScenes = { build, celebrate, SWATCH, PHOTOS };
})();
