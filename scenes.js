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
    // ar = výška/šírka fotky, x/y = na ktorú časť sa pozerať, keď sa fotka nezmestí celá (0–1)
    scifi: { id: "photo-1534996858221-380b92700493", ar: .625, x: .5, y: .5, page: "https://unsplash.com/photos/outer-space-photography-of-earth-t7EL2iG3jMc", desc: "Zem z obežnej dráhy", more: { page: "https://unsplash.com/photos/the-stars-and-galaxy-as-seen-from-rocky-mountain-national-park-4dpAqfTbvKA", desc: "Mliečna cesta" } },
    historical: { id: "photo-1521920592574-49e0b121c964", ar: .6667, x: .55, y: .3, page: "https://unsplash.com/photos/brown-and-blue-desk-globe-in-library-BpbkLACP64M", desc: "Baroková knižnica s glóbusmi" },
    academia: { id: "photo-1762857995550-1fc51c8fbf2d", ar: 1.5, x: .45, y: .4, page: "https://unsplash.com/photos/wooden-library-tables-and-chairs-with-green-lamps-_yMstyP_W9U", desc: "Študovňa so zelenými lampami" },
    mythology: { id: "photo-1520283451192-c3b05d7db25b", ar: .6667, x: .4, y: .35, page: "https://unsplash.com/photos/white-concrete-temple-frame-near-body-of-water-3qPfYTosbWE", desc: "Poseidónov chrám pri západe slnka" },
    youngadult: { id: "photo-1786520809454-f2a77271d908", ar: .5625, x: .5, y: .5, page: "https://unsplash.com/photos/city-skyline-view-through-window-Malq0qB8028", desc: "Izba s výhľadom na večerné mesto" },
    adventure: { id: "photo-1791192777011-787017bf3b72", ar: .625, x: .68, y: .5, page: "https://unsplash.com/photos/naval-cannon-and-desk-in-cabin-NBF32XEUiI8", desc: "Kajuta na starej lodi" },
    // prostredia
    chalet: { id: "photo-1698933787104-3f91cf25909c", ar: .6669, x: .64, y: .5, page: "https://unsplash.com/photos/a-wood-burning-stove-inside-of-a-wooden-cabin-DYMlVra-Tgw", desc: "Horská chata s krbom" },
    cafe: { id: "photo-1676483489320-534657bdb0f6", ar: .618, x: .3, y: .6, page: "https://unsplash.com/photos/a-cup-of-coffee-and-a-piece-of-bread-on-a-window-sill-igf2Wko-1M8", desc: "Šálka kávy pri okne v daždi" },
    forest: { id: "photo-1578255001019-50dd6f5ab2bd", ar: 1.2625, x: .5, y: .72, page: "https://unsplash.com/photos/green-trees-during-daytime-F-090HMWOw0", desc: "Machový les" },
    // pláž je zámerne o niečo nižšia než originál (1.5), aby sa na obrazovku zmestil obzor aj pena
    beach: { id: "photo-1491378630646-3440efa57c3b", ar: 1.2, x: .5, y: .3, page: "https://unsplash.com/photos/seashore-under-clear-blue-sky-during-daytime-g0Qdolm3K14", desc: "Morské pobrežie" },
    autumn: { id: "photo-1701905365018-da6f66042ee6", ar: 1.78125, x: .56, y: .64, page: "https://unsplash.com/photos/a-park-bench-surrounded-by-fallen-leaves-and-trees-wvx6-GPlWO8", desc: "Lavička v jesennom parku" },
  };
  const STARS = "photo-1465101162946-4377e57745c3";
  const fullUrl = (id, w) => `https://images.unsplash.com/${id}?auto=format&w=${w}&q=72`;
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

  // dlaždica s hviezdami, ktorá sa pomaly posúva za oknom lode
  function starTile(n, size) {
    const c = document.createElement("canvas"); c.width = c.height = 700;
    const g = c.getContext("2d");
    for (let i = 0; i < n; i++) {
      const x = rnd(12, 688), y = rnd(12, 688), r = rnd(.35, 1) * size, a = rnd(.45, 1);
      const q = g.createRadialGradient(x, y, 0, x, y, r * 4);
      q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.22, `rgba(${i % 3 ? "205,222,255" : "255,226,196"},${a * .6})`); q.addColorStop(1, "rgba(160,190,255,0)");
      g.fillStyle = q; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    }
    return c.toDataURL();
  }

  function build(genre) {
    const s = document.getElementById("scene");
    if (!s || !PHOTOS[genre]) return;
    s.innerHTML = "";
    cancelAnimationFrame(raf);
    const W = innerWidth, H = innerHeight, small = W < 600;
    const w = small ? 1000 : Math.min(2400, Math.ceil(W * (devicePixelRatio || 1) / 200) * 200);
    const P = PHOTOS[genre];
    let stage = null; // nové témy: fotka má pevný pomer strán, aby efekty sedeli presne na oknách a lampách
    const pic = (host, cls, url) => {
      const d = el(cls), img = new Image();
      img.onload = () => d.classList.add("ready");
      img.referrerPolicy = "no-referrer";
      img.src = url;
      d.style.backgroundImage = `url("${url}")`;
      host.appendChild(d);
      return d;
    };
    if (P.ar) {
      const sw = Math.ceil(Math.max(W * 1.06, (H * 1.06) / P.ar)), sh = Math.ceil(sw * P.ar);
      stage = el("stage", `width:${sw}px;height:${sh}px;left:${Math.round((W - sw) * P.x)}px;top:${Math.round((H - sh) * P.y)}px`);
      s.appendChild(stage);
      const pw = Math.min(2400, Math.max(1000, Math.ceil(sw * Math.min(2, devicePixelRatio || 1) / 200) * 200));
      if (genre === "scifi") {
        pic(stage, "photo sky", fullUrl(STARS, pw));
        const far = el("starfield"), near = el("starfield near");
        far.style.backgroundImage = `url(${starTile(90, .9)})`; near.style.backgroundImage = `url(${starTile(16, 1.7)})`;
        stage.append(far, near);
      }
      pic(stage, "photo", fullUrl(P.id, pw));
    } else pic(s, "photo", photoUrl(genre, w));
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
      s.appendChild(el("tape real", "", "<span>" + "MIESTO ČINU · NEVSTUPOVAŤ · ".repeat(24) + "</span>"));
      s.appendChild(el("lightning"));
    }

    const motes = (n, cls) => { for (let i = 0; i < n; i++) s.appendChild(el("mote " + cls, `left:${rnd(0, 100)}%;top:${rnd(0, 100)}%;--dx:${rnd(-70, 70)}px;--dy:${rnd(-90, 30)}px;--sz:${rnd(1.5, 4)}px;opacity:${rnd(.25, .8)};animation-duration:${rnd(12, 26)}s;animation-delay:-${rnd(0, 26)}s`)); };
    // svetlo presne na mieste fotky (v % javiska)
    const lamp = (x, y, sz, cls = "") => stage.appendChild(el("lampglow " + cls, `left:${x}%;top:${y}%;width:${sz}%;animation-delay:-${rnd(0, 5)}s`));

    if (genre === "scifi") {
      stage.appendChild(el("shooting"));
      stage.appendChild(el("shipframe"));
    }

    if (genre === "historical") {
      stage.appendChild(el("rays"));
      lamp(41.5, 8.5, 16); lamp(50, 24, 12); lamp(68, 16, 9); lamp(50.5, 46, 9);
      motes(small ? 26 : 60, "gold");
      s.appendChild(el("candles", "", "<i></i>"));
      s.appendChild(el("candlelight"));
    }

    if (genre === "academia") {
      for (const k of ["l", "r"]) {
        const win = el("rainwin " + k);
        for (let i = 0; i < (small ? 26 : 46); i++)
          win.appendChild(el("rain", `left:${rnd(-5, 112)}%;height:${rnd(30, 80)}px;opacity:${rnd(.25, .6)};animation-duration:${rnd(.55, 1)}s;animation-delay:-${rnd(0, 1)}s`));
        for (let i = 0; i < (small ? 7 : 14); i++)
          win.appendChild(el("trickle", `left:${rnd(2, 96)}%;--h:${rnd(18, 60)}px;animation-duration:${rnd(7, 16)}s;animation-delay:-${rnd(0, 16)}s`));
        stage.appendChild(win);
      }
      stage.appendChild(el("exitsign"));
      lamp(40.8, 55.6, 34, "desk"); lamp(71.8, 54.6, 26, "desk");
      motes(small ? 8 : 18, "gold");
    }

    if (genre === "mythology") {
      stage.appendChild(el("sunglow"));
      const sea = el("sea");
      for (let i = 0; i < (small ? 26 : 50); i++)
        sea.appendChild(el("glint", `left:${rnd(0, 100)}%;top:${rnd(0, 100)}%;width:${rnd(4, 16)}px;animation-duration:${rnd(1.6, 4)}s;animation-delay:-${rnd(0, 4)}s`));
      stage.appendChild(sea);
      motes(small ? 14 : 32, "gold");
    }

    if (genre === "youngadult") {
      const city = el("city");
      for (let i = 0; i < (small ? 22 : 40); i++)
        city.appendChild(el("citylight", `left:${rnd(0, 100)}%;top:${rnd(20, 100)}%;--sz:${rnd(1.5, 3.5)}px;animation-duration:${rnd(2.5, 7)}s;animation-delay:-${rnd(0, 7)}s${i % 5 ? "" : ";background:#ffc0d8"}`));
      stage.appendChild(city);
      s.appendChild(el("fairy"));
      const pics = [["mythology", -5], ["fantasy", 4], ["romance", -3], ["scifi", 5], ["neutral", -4], ["darkromance", 3]];
      ["left", "right"].forEach((side, k) => {
        const line = el("polaroids " + side);
        pics.slice(k * 3, k * 3 + 3).forEach(([g, r], i) => line.appendChild(el("polaroid", `--r:${r}deg;animation-delay:-${rnd(0, 6)}s;animation-duration:${rnd(5, 8)}s`, `<i></i><img src="${photoUrl(g, 240)}&h=240" alt="" referrerpolicy="no-referrer">`)));
        s.appendChild(line);
      });
      for (let i = 0; i < (small ? 6 : 12); i++)
        s.appendChild(el("bokeh warm", `left:${rnd(-5, 100)}%;top:${rnd(-5, 60)}%;--sz:${rnd(30, 90)}px;--dx:${rnd(-40, 40)}px;--dy:${rnd(-40, 40)}px;animation-duration:${rnd(14, 26)}s;animation-delay:-${rnd(0, 26)}s`));
    }

    if (genre === "adventure") {
      stage.classList.add("sway");
      lamp(75.7, 24.8, 22);
      stage.appendChild(el("caustics"));
      s.appendChild(el("lantern", "", "<i></i>"));
      motes(small ? 10 : 24, "gold");
    }

    if (genre === "chalet") {
      // na mobile sa okno nezmestí vedľa krbu, preto pohľad pomaly prejde od ohňa k oknu a späť
      if (W < stage.offsetWidth * .7) { stage.classList.add("pan"); stage.style.setProperty("--pan", `${W - stage.offsetWidth - stage.offsetLeft}px`); }
      const win = el("snowwin");
      for (let i = 0; i < (small ? 24 : 46); i++)
        win.appendChild(el("snow", `left:${rnd(-10, 105)}%;--sz:${rnd(2.5, 8)}px;--dx:${rnd(-30, 30)}px;opacity:${rnd(.65, 1)};animation-duration:${rnd(6, 13)}s;animation-delay:-${rnd(0, 13)}s`));
      stage.appendChild(win);
      stage.append(el("firelight"), el("firecore"));
      for (let i = 0; i < 9; i++)
        stage.appendChild(el("ember", `left:${rnd(55.5, 62.5)}%;top:${rnd(58, 64)}%;--dx:${rnd(-14, 14)}px;animation-duration:${rnd(1.8, 4)}s;animation-delay:-${rnd(0, 4)}s`));
      lamp(22.3, 48.5, 24); lamp(89, 85, 7);
      motes(small ? 8 : 18, "gold");
    }

    if (genre === "cafe") {
      stage.appendChild(el("cafewarm"));
      for (const k of ["up", "low"]) {
        const pane = el("pane " + k);
        for (let i = 0; i < (k === "low" ? 11 : 3); i++)
          pane.appendChild(el("cafelight", `left:${rnd(2, 92)}%;top:${rnd(5, 65)}%;--sz:${rnd(3, 10)}vmin;animation-duration:${rnd(5, 11)}s;animation-delay:-${rnd(0, 11)}s`));
        for (let i = 0; i < (small ? 12 : 24); i++)
          pane.appendChild(el("trickle", `left:${rnd(1, 98)}%;--h:${rnd(18, 70)}px;animation-duration:${rnd(7, 18)}s;animation-delay:-${rnd(0, 18)}s`));
        stage.appendChild(pane);
      }
      const st = el("cupsteam");
      for (let i = 0; i < 5; i++) st.appendChild(el("wisp", `left:${18 + i * 13}%;--dx:${rnd(-22, 26)}%;--sk:${rnd(-16, 16)}deg;animation-duration:${rnd(5, 8)}s;animation-delay:-${i * 1.4}s`));
      stage.appendChild(st);
    }

    if (genre === "forest") {
      stage.appendChild(el("forestlight"));
      fog(small ? 2 : 3, .28);
      for (let i = 0; i < (small ? 20 : 44); i++)
        s.appendChild(el("firefly", `left:${rnd(0, 100)}%;top:${rnd(20, 98)}%;--dx:${rnd(-90, 90)}px;--dy:${rnd(-110, 30)}px;animation-duration:${rnd(7, 16)}s,${rnd(2.2, 5)}s;animation-delay:-${rnd(0, 16)}s,-${rnd(0, 5)}s;--sz:${rnd(2.5, 6)}px`));
      motes(small ? 8 : 18, "gold");
    }

    if (genre === "beach") {
      const wave = (cls) => { const d = el("surf " + cls); d.style.backgroundImage = `url("${stage.querySelector(".photo").style.backgroundImage.slice(5, -2)}")`; stage.appendChild(d); };
      wave("far"); wave("near");
      const sea = el("beachsea");
      for (let i = 0; i < (small ? 26 : 60); i++)
        sea.appendChild(el("glint", `left:${rnd(0, 100)}%;top:${rnd(0, 100)}%;width:${rnd(5, 20)}px;animation-duration:${rnd(1.6, 4)}s;animation-delay:-${rnd(0, 4)}s`));
      stage.append(sea, el("beachsun"));
    }

    if (genre === "autumn") {
      s.appendChild(el("autumnsun"));
      for (let i = 0; i < (small ? 9 : 20); i++) {
        const z = rnd(0, 1); // vzdialenejšie listy sú menšie a pomalšie
        s.appendChild(el("leaf", `left:${rnd(-6, 100)}%;--i:${i % 4};--sz:${Math.round(16 + z * (small ? 22 : 34))}px;--dx:${rnd(-160, 160)}px;opacity:${.72 + z * .28};animation-duration:${rnd(19, 26) - z * 9}s;animation-delay:-${rnd(0, 26)}s`, `<i style="animation-duration:${rnd(3.4, 6.5)}s;animation-delay:-${rnd(0, 6)}s;--rz:${rnd(0, 360)}deg"></i>`));
      }
      s.appendChild(el("blanket"));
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
    } else if (genre === "scifi") {
      c.appendChild(el("glowflash white"));
      for (let i = 0; i < 90; i++) c.appendChild(el("warp", `--a:${rnd(0, 360)}deg;--l:${rnd(60, 220)}px;animation-delay:${rnd(0, .9)}s`));
    } else if (genre === "historical" || genre === "academia") {
      for (let i = 0; i < 34; i++) c.appendChild(el("page", `left:${rnd(0, 100)}%;--dx:${rnd(-160, 160)}px;--sz:${rnd(26, 52)}px;animation-duration:${rnd(2.6, 4)}s;animation-delay:${rnd(0, .9)}s`));
    } else if (genre === "autumn") {
      for (let i = 0; i < 60; i++) c.appendChild(el("leaf shower", `left:${rnd(-4, 100)}%;--i:${i % 4};--sz:${rnd(26, 60)}px;--dx:${rnd(-180, 180)}px;animation-duration:${rnd(2.5, 4)}s;animation-delay:${rnd(0, .9)}s`, `<i style="animation-duration:${rnd(1.2, 2.4)}s;--rz:${rnd(0, 360)}deg"></i>`));
    } else if (genre === "chalet") {
      for (let i = 0; i < 110; i++) c.appendChild(el("snow shower", `left:${rnd(0, 100)}%;--sz:${rnd(4, 13)}px;--dx:${rnd(-90, 90)}px;animation-duration:${rnd(2.4, 4)}s;animation-delay:${rnd(0, 1)}s`));
    } else if (genre === "mythology" || genre === "forest") {
      c.appendChild(el("glowflash gold"));
      for (let i = 0; i < 80; i++) c.appendChild(el("spark", `left:${rnd(20, 80)}%;top:${rnd(40, 70)}%;--dx:${rnd(-W * .5, W * .5)}px;--dy:${rnd(-460, 80)}px;animation-delay:${rnd(0, .6)}s;--sz:${rnd(3, 7)}px`));
    } else if (genre === "adventure") {
      for (let i = 0; i < 60; i++) c.appendChild(el("doubloon", `left:${rnd(0, 100)}%;--dx:${rnd(-90, 90)}px;--sz:${rnd(16, 30)}px;animation-delay:${rnd(0, .9)}s`));
    } else if (genre === "detective") {
      c.appendChild(el("case-closed", "", "PRÍPAD UZAVRETÝ"));
    } else if (genre === "horror") {
      c.appendChild(el("glowflash white"));
      c.appendChild(el("apparition big"));
    } else {
      const cols = genre === "youngadult" ? ["#ff9ec4", "#ffd48a", "#a9b8ff", "#9be3d2", "#fff3dc"] : genre === "cafe" ? ["#f3ddb8", "#c98a4b", "#8a5530", "#fff4e0", "#d9a867"] : genre === "beach" ? ["#fff", "#7cc7d2", "#f6d9a4", "#ff9b7d", "#2f8f9d"] : ["#e8483b", "#263b5e", "#f2a516", "#3fa37a", "#6c8ee0"];
      for (let i = 0; i < 60; i++)
        c.appendChild(el("confetti", `left:${rnd(0, 100)}%;background:${cols[i % 5]};--dx:${rnd(-120, 120)}px;animation-delay:${rnd(0, .8)}s;border-radius:${i % 2 ? "50%" : "2px"}`));
    }
    clearTimeout(celebrate.t);
    celebrate.t = setTimeout(() => { c.innerHTML = ""; try { c.hidePopover && c.hidePopover(); } catch (e) {} }, 4400);
  }

  const SWATCH = Object.fromEntries(Object.keys(PHOTOS).map((g) => [g, `<img src="${photoUrl(g, 420)}" alt="" loading="lazy" referrerpolicy="no-referrer">`]));

  window.ZScenes = { build, celebrate, SWATCH, PHOTOS };
})();
