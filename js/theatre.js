/* ═══════════════════════════════════════════════════════════
   寰宇时序 · Map Theatre
   Event dynamics drawn directly in geographic space, not in a
   detached stage: fronts, armies, fleets, caravans, fire, fallout.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const A = window.WORLD_ATLAS;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) / 4294967295;
  }
  function rng(seed) {
    let s = Math.floor(seed * 233280) || 17;
    return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function pointAt(pts, t) {
    if (!pts || !pts.length) return [0, 0];
    if (pts.length === 1) return pts[0];
    const total = [];
    let sum = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
      total.push(d); sum += d;
    }
    let target = clamp(t, 0, 1) * sum;
    for (let i = 0; i < total.length; i++) {
      if (target <= total[i]) {
        const r = total[i] ? target / total[i] : 0;
        return [lerp(pts[i][0], pts[i + 1][0], r), lerp(pts[i][1], pts[i + 1][1], r)];
      }
      target -= total[i];
    }
    return pts[pts.length - 1];
  }
  function unwrapPts(pts) {
    const out = [];
    for (const p of pts) {
      let lon = p[1];
      if (out.length) {
        const prev = out[out.length - 1][1];
        while (lon - prev > 180) lon -= 360;
        while (lon - prev < -180) lon += 360;
      }
      out.push([p[0], lon]);
    }
    return out;
  }
  function bearing(a, b) {
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  function nameOf(arr) {
    if (!arr) return "";
    if (Array.isArray(arr)) return T.lang === "zh" ? arr[0] : (arr[1] || arr[0]);
    return arr[T.lang] || arr.en || arr.zh || "";
  }
  function evTitleLocal(ev) {
    if (!ev || !ev.t) return "";
    if (T.lang === "zh") return ev.t[0];
    return (ev.tx && ev.tx[T.lang]) || ev.t[1] || ev.t[0];
  }
  function buildScreenSegs(spts, bowed) {
    const n = spts ? spts.length : 0;
    if (n < 2) return [];
    if (n === 2) {
      const a = spts[0], b = spts[1], dx = b.x - a.x, dy = b.y - a.y;
      const c = { x: (a.x + b.x) / 2 + (bowed ? dy * 0.14 : 0), y: (a.y + b.y) / 2 - (bowed ? dx * 0.14 : 0) };
      return [{ a, c, b }];
    }
    const mids = [];
    for (let i = 0; i < n - 1; i++) mids.push({ x: (spts[i].x + spts[i + 1].x) / 2, y: (spts[i].y + spts[i + 1].y) / 2 });
    const segs = [{ a: spts[0], c: { x: (spts[0].x + mids[0].x) / 2, y: (spts[0].y + mids[0].y) / 2 }, b: mids[0] }];
    for (let i = 1; i < n - 1; i++) {
      let cx = spts[i].x, cy = spts[i].y;
      if (bowed) {
        const dx = mids[i].x - mids[i - 1].x, dy = mids[i].y - mids[i - 1].y;
        cx += dy * 0.08; cy -= dx * 0.08;
      }
      segs.push({ a: mids[i - 1], c: { x: cx, y: cy }, b: mids[i] });
    }
    segs.push({ a: mids[n - 2], c: { x: (mids[n - 2].x + spts[n - 1].x) / 2, y: (mids[n - 2].y + spts[n - 1].y) / 2 }, b: spts[n - 1] });
    return segs;
  }
  function quadAt(seg, u) {
    const k = 1 - u;
    return {
      x: k * k * seg.a.x + 2 * k * u * seg.c.x + u * u * seg.b.x,
      y: k * k * seg.a.y + 2 * k * u * seg.c.y + u * u * seg.b.y,
      dx: 2 * k * (seg.c.x - seg.a.x) + 2 * u * (seg.b.x - seg.c.x),
      dy: 2 * k * (seg.c.y - seg.a.y) + 2 * u * (seg.b.y - seg.c.y),
    };
  }
  function segLens(segs) {
    const lens = [];
    let total = 0;
    for (const s of segs) {
      const l = (Math.hypot(s.c.x - s.a.x, s.c.y - s.a.y) + Math.hypot(s.b.x - s.c.x, s.b.y - s.c.y) + Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)) * 0.5;
      lens.push(l); total += l;
    }
    return { lens, total };
  }
  function sampleSegs(segs, t) {
    if (!segs.length) return { x: 0, y: 0, dx: 1, dy: 0 };
    const { lens, total } = segLens(segs);
    let target = clamp(t, 0, 1) * (total || 1);
    for (let i = 0; i < segs.length; i++) {
      if (target <= lens[i] || i === segs.length - 1) {
        const u = lens[i] > 0.001 ? clamp(target / lens[i], 0, 1) : 1;
        return quadAt(segs[i], u);
      }
      target -= lens[i];
    }
    return quadAt(segs[segs.length - 1], 1);
  }
  function traceSegs(ctx, segs, frac) {
    if (!segs.length) return null;
    const f = clamp(frac == null ? 1 : frac, 0, 1);
    if (f <= 0.002) return segs[0].a;
    const { lens, total } = segLens(segs);
    let target = f * (total || 1);
    let tip = segs[segs.length - 1].b;
    ctx.beginPath();
    ctx.moveTo(segs[0].a.x, segs[0].a.y);
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (f >= 0.999 || target >= lens[i]) {
        ctx.quadraticCurveTo(s.c.x, s.c.y, s.b.x, s.b.y);
        target -= lens[i];
      } else {
        const u = lens[i] > 0.001 ? clamp(target / lens[i], 0, 1) : 1;
        const qx = lerp(s.a.x, s.c.x, u), qy = lerp(s.a.y, s.c.y, u);
        const p = quadAt(s, u);
        ctx.quadraticCurveTo(qx, qy, p.x, p.y);
        tip = { x: p.x, y: p.y };
        break;
      }
    }
    return tip;
  }

  const T = (window.MapTheatre = {
    map: null,
    active: false,
    ev: null,
    data: null,
    mode: null,
    style: null,
    hero: null,
    variant: null,
    countryMode: false,
    lang: "zh",
    started: 0,
    paused: false,
    frozen: 0,
    sides: [],
    fronts: [],
    battles: [],
    routes: [],
    units: [],
    end: null,
    atomic: null,
    disaster: null,
    founding: null,
    craft: null,
    city: null,
    monument: null,
    revolution: null,
    byIso: null,
    lastP: 0,
    /* ── unified stage / motion state (P2-1) ──────────
       alpha: 0→1 on entry, 1→0 on exit.
       phase: idle | in | settle | out.
       still: the last frame of a finished scene, drawn statically so the
       map never "blanks" while the reader is still in the panel. */
    alpha: 0,
    phase: "idle",
    introAt: 0,
    outroAt: 0,
    outFrom: 1,
    stage: null,
    still: null,
    settled: false,
    frozenP: 0,
    reduceMotion: false,

    init(map) {
      this.map = map;
      this.reduceMotion = !!(map && map.reduceMotion);
    },
    setLang(lang) { this.lang = lang; },

    /* Shared geometry for every scene. The main visual should read as the
       subject of the map, not as a sticker: ~33% of the map width on
       desktop, floored so phones still get a legible scene. */
    sceneTargetW(map) { return clamp((map || this.map).W * 0.33, 230, 520); },
    iconScale(map) { return clamp(this.sceneTargetW(map) / 112, 1.2, 4.4); },
    heroScale(map) { return clamp(this.sceneTargetW(map) / 120, 0.7, 5.2); },
    stageR(map) {
      return clamp(this.sceneTargetW(map) * 0.62 + 26, 150, Math.min(map.W, map.H) * 0.55);
    },
    stagePos(map) {
      if (!this.stage) return null;
      const p = map.project(this.stage.lon, this.stage.lat);
      return { x: p.x, y: p.y, r: this.stageR(map), seed: this.stage.seed || 0.5 };
    },

    /* How strongly a map label survives while the theatre is open. The
       current event and its neighbours stay; distant names recede. */
    labelWeight(x, y) {
      if (!this.active && !this.still) return 1;
      const st = this.stagePos(this.map);
      if (!st) return 1;
      const d = Math.hypot(x - st.x, y - st.y);
      if (d < st.r * 1.02) return 0.46;
      if (d < st.r * 1.9) return 0.3;
      return 0.14;
    },

    clearStill() { this.still = null; },

    currentAlpha(now) {
      if (this.phase === "in") {
        const t = clamp((now - this.introAt) / 280, 0, 1);
        return ease(t);
      }
      if (this.phase === "out") {
        const t = clamp((now - this.outroAt) / 520, 0, 1);
        return this.outFrom * (1 - ease(t));
      }
      return this.alpha;
    },

    beginSettle() {
      if (!this.active) return;
      this.settled = true;
      this.frozenP = this.lastP || 14.2;
      this.phase = "settle";
      this.alpha = 1;
      clearTimeout(this._settleTimer);
      this._settleTimer = setTimeout(() => this.freezeToStill(), 260);
    },

    freezeToStill() {
      if (!this.active) return;
      const s = {
        ev: this.ev, data: this.data, mode: this.mode, style: this.style,
        hero: this.hero, variant: this.variant, countryMode: this.countryMode, sides: this.sides,
        fronts: this.fronts, battles: this.battles, routes: this.routes,
        units: this.units, end: this.end, atomic: this.atomic, airlift: this.airlift,
        disaster: this.disaster, founding: this.founding, craft: this.craft,
        city: this.city, monument: this.monument, revolution: this.revolution,
        stage: this.stage, p: this.frozenP, alpha: 1,
      };
      this.hardClear();
      this.still = s;
      window.dispatchEvent(new CustomEvent("theatrestill", { detail: { id: s.ev && s.ev.id } }));
    },

    playEvent(ev) {
      if (!this.map || !ev) return;
      this.cancelExit();
      this.clearStill();
      const data = (A.theatres && A.theatres[ev.id]) || this.defaultTheatre(ev);
      this.ev = ev;
      this.data = data;
      this.style = (window.Scenes && window.Scenes.styleFor) ? window.Scenes.styleFor(ev) : ev.s;
      const sm = this.style;
      this.mode = data.mode || (sm === "paper" || sm === "printing" ? "craft" : sm === "mughal-tomb" || sm === "monument" ? "monument" : sm === "revolution" ? "revolution" : this.modeFor(ev));
      this.hero = (window.HeroScenes && window.HeroScenes.has(ev.id)) ? ev.id : null;
      this.variant = (window.VariantScenes && window.VariantScenes.has(ev.id)) ? ev.id : null;
      const hasPlate = !!(window.AtlasPlates && (window.AtlasPlates.hasVisual ? window.AtlasPlates.hasVisual(ev) : window.AtlasPlates.has(ev.id)));
      if (hasPlate) window.AtlasPlates.preload(ev, () => { if (this.map) this.map.wakeFX(); });
      if (window.AtlasWargame) window.AtlasWargame.onPlayEvent(ev);
      this.countryMode = false;
      this.sides = data.sides || this.defaultSides(ev);
      this.fronts = (data.fronts || []).map((f) => f.pts ? Object.assign({}, f, { pts: unwrapPts(f.pts) }) : f);
      this.battles = data.battles || [];
      this.routes = (data.routes || []).map((r) => r.pts ? Object.assign({}, r, { pts: unwrapPts(r.pts) }) : r);
      this.end = data.end || null;
      this.atomic = data.atomic || null;
      if (this.mode === "atomic" && !this.atomic) {
        this.atomic = { lat: ev.lat, lon: ev.lon, city: [ev.t[0], ev.t[1]], date: String(ev.y) };
      }
      this.airlift = data.airlift || null;
      if (this.mode === "airlift" && !this.airlift) {
        this.airlift = {
          hub: [ev.lat, ev.lon],
          hubLabel: [ev.t[0], ev.t[1]],
          date: String(ev.y),
          corridors: [
            { pts: [[ev.lat + 1.1, ev.lon - 3.6], [ev.lat + 0.55, ev.lon - 1.8], [ev.lat, ev.lon]] },
            { pts: [[ev.lat - 0.1, ev.lon - 3.8], [ev.lat - 0.05, ev.lon - 1.9], [ev.lat, ev.lon]] },
            { pts: [[ev.lat - 1.9, ev.lon - 3.4], [ev.lat - 0.9, ev.lon - 1.7], [ev.lat, ev.lon]] },
          ],
        };
      }
      this.disaster = data.disaster || null;
      this.founding = data.founding || null;
      if (this.mode === "founding" && !this.founding) {
        this.founding = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
      }
      this.craft = data.craft || null;
      if (this.mode === "craft" && !this.craft) {
        this.craft = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
      }
      this.city = data.city || null;
      if (this.mode === "city" && !this.city) {
        this.city = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
      }
      this.monument = data.monument || null;
      if (this.mode === "monument" && !this.monument) {
        this.monument = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
      }
      this.revolution = data.revolution || null;
      if (this.mode === "revolution" && !this.revolution) {
        this.revolution = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
      }
      this.started = performance.now();
      this.paused = false;
      this.frozen = 0;
      this.settled = false;
      this.byIso = this.byIso || this.buildIso();
      this.units = this.buildUnits(ev, data);
      this.active = true;
      if (!this._t1 && !this._t1P) {
        this._t1P = fetch("data/t1_tracks.json").then((r) => (r.ok ? r.json() : null)).then((d) => { this._t1 = (d && d.tracks) || {}; }).catch(() => { this._t1 = {}; });
      }
      this.map.setTheatreActive(true);
      const c = data.center || [ev.lat, ev.lon];
      // Hero / Variant scenes anchor at ev.lat/ev.lon so the parchment stage wraps the illustration.
      const stCoord = (this.hero || this.variant || hasPlate) ? [ev.lat, ev.lon] : c;
      this.stage = { lat: stCoord[0], lon: stCoord[1], seed: hash(ev.id || "ev") };
      this.phase = "in";
      this.introAt = this.started + (this.reduceMotion ? 0 : 520);
      this.alpha = this.reduceMotion ? 1 : 0;
      clearTimeout(this._stopTimer);
      clearTimeout(this._settleTimer);
      this._stopTimer = setTimeout(() => this.beginSettle(), 16000);
      const wrappedAntimeridian = Math.abs(c[1] - stCoord[1]) > 90;
      const flyCoord = wrappedAntimeridian ? stCoord : c;
      const baseZ = data.zoom || this.defaultZoom(this.mode, ev);
      const z = wrappedAntimeridian ? Math.max(baseZ, 2.4) : baseZ;
      this.map.flyTo(flyCoord[0], flyCoord[1], z, 620);
    },

    playCountry(f) {
      if (!this.map || !f) return false;
      const year = this.map.year;
      const iso = f.properties.iso2;
      const routes = (A.tradeRoutes || []).filter((r) => {
        if (r.era && (year < r.era[0] || year > r.era[1])) return false;
        if (r.countries && iso && r.countries.indexOf(iso) >= 0) return true;
        return r.pts.some((p) => this.inBBox(p[1], p[0], f._rawBBox));
      });
      if (!routes.length) { this.cancelExit(); this.clearStill(); this.hardClear(); return false; }
      this.cancelExit();
      this.clearStill();
      this.ev = null;
      this.data = null;
      this.mode = "trade";
      this.hero = null;
      this.variant = null;
      this.countryMode = true;
      if (window.AtlasWargame) window.AtlasWargame.onClear();
      this.sides = [];
      this.fronts = [];
      this.battles = [];
      this.end = null;
      this.atomic = null;
      this.airlift = null;
      this.disaster = null;
      this.founding = null;
      this.craft = null;
      this.city = null;
      this.monument = null;
      this.revolution = null;
      this.started = performance.now();
      this.paused = false;
      this.frozen = 0;
      this.settled = false;
      this.routes = routes.map((r) => ({ mode: r.mode, label: r.name, pts: unwrapPts(r.pts) }));
      this.units = this.buildUnits(null, { routes: this.routes, mode: "trade" });
      this.active = true;
      if (!this._t1 && !this._t1P) {
        this._t1P = fetch("data/t1_tracks.json").then((r) => (r.ok ? r.json() : null)).then((d) => { this._t1 = (d && d.tracks) || {}; }).catch(() => { this._t1 = {}; });
      }
      this.map.setTheatreActive(true);
      this.stage = { lat: f.properties.ly, lon: f.properties.lx, seed: hash(iso || f.properties.n || "port"), country: f.properties.n };
      this.phase = "in";
      this.introAt = this.started + (this.reduceMotion ? 0 : 420);
      this.alpha = this.reduceMotion ? 1 : 0;
      clearTimeout(this._stopTimer);
      this._stopTimer = setTimeout(() => this.beginSettle(), 16000);
      return true;
    },

    cancelExit() {
      clearTimeout(this._finalizeTimer);
      clearTimeout(this._settleTimer);
      if (this.phase === "out" || this.phase === "settle") this.phase = "idle";
    },

    /* Public close. Fades out (400–600ms) unless the caller asks for an
       immediate teardown; a still thumbnail is dropped. */
    clear(opts) {
      opts = opts || {};
      clearTimeout(this._stopTimer);
      clearTimeout(this._settleTimer);
      this.settled = false;
      if (!opts.keepStill) this.still = null;
      if (opts.immediate || !this.active || this.reduceMotion) { this.hardClear(); return; }
      if (this.phase !== "out") {
        const now = performance.now();
        this.phase = "out";
        this.outroAt = now;
        this.outFrom = this.currentAlpha(now) || this.alpha || 1;
        this.alpha = this.outFrom;
      }
      clearTimeout(this._finalizeTimer);
      this._finalizeTimer = setTimeout(() => this.hardClear(), 540);
    },

    hardClear() {
      this.active = false;
      this.phase = "idle";
      this.alpha = 0;
      this.ev = null;
      this.units = [];
      this.fronts = [];
      this.routes = [];
      this.battles = [];
      this.atomic = null;
      this.airlift = null;
      this.founding = null;
      this.craft = null;
      this.city = null;
      this.monument = null;
      this.revolution = null;
      this.style = null;
      this.hero = null;
      this.variant = null;
      this.countryMode = false;
      this.stage = null;
      this.settled = false;
      clearTimeout(this._stopTimer);
      if (this.map) this.map.setTheatreActive(false);
    },

    togglePause() {
      if (!this.active) return this.paused;
      const now = performance.now();
      if (this.paused) {
        this.introAt = now - this.frozen * 1000;
        this.started = this.introAt;
        this.paused = false;
      } else {
        this.frozen = this.elapsed(now);
        this.paused = true;
      }
      window.dispatchEvent(new CustomEvent("theatrepause", { detail: { paused: this.paused } }));
      return this.paused;
    },

    elapsed(now) {
      if (this.settled) return this.frozenP;
      if (this.reduceMotion) return 4.2;
      if (this.paused) return this.frozen;
      const t0 = this.introAt || this.started;
      return Math.max(0, (now - t0) / 1000);
    },

    inBBox(lon, lat, b) {
      if (!b) return false;
      return lon >= b[0] - 1 && lon <= b[2] + 1 && lat >= b[1] - 1 && lat <= b[3] + 1;
    },

    buildIso() {
      const m = {};
      if (this.map && this.map.features) {
        for (const f of this.map.features) {
          if (f.properties.iso2 && f.properties.iso2 !== "-99") m[f.properties.iso2] = f;
          if (f.properties.iso3 && f.properties.iso3 !== "-99") m[f.properties.iso3] = f;
          m[f.properties.n] = f;
        }
        const aliases = { FR: "France", NO: "Norway", TO: "Tonga", PF: "French Polynesia", MH: "Marshall Islands", HK: "Hong Kong", TW: "Taiwan", PS: "Palestine", XK: "Kosovo" };
        for (const k in aliases) if (m[aliases[k]]) m[k] = m[aliases[k]];
      }
      return m;
    },

    modeFor(ev) {
      const s = ev.s;
      const st = (window.Scenes && window.Scenes.styleFor) ? window.Scenes.styleFor(ev) : s;
      const title = ((ev.t && ev.t[0]) || "") + " " + ((ev.t && ev.t[1]) || "");
      if (s === "atomic") return "atomic";
      if (/空运|airlift/i.test(title) || (s === "air" && ev.k !== "war")) return "airlift";
      if (st.endsWith("-founding")) return "founding";
      if (st === "paper" || st === "printing" || st === "treaty" || st === "script") return "craft";
      if (["mughal-tomb", "monument", "pyramid", "ziggurat", "stupa", "mosque", "church", "palace", "megalith"].includes(st)) return "monument";
      if (st === "revolution") return "revolution";
      if (st === "city" || st.startsWith("city-") || s === "industry") return "city";
      if (["steppe-founding", "south-asian-founding", "sea-founding", "african-founding", "american-founding"].includes(st)) return "founding";
      if (st === "galleon") return "trade";
      const ending = /灭亡|崩溃|终结|陷落|战败|沦陷|fall of|collapse|end of|sack of/i.test(title);
      if (!ending && /建立|建国|开国|成立|加冕|王朝|帝国|统一|独立|founded|founding|coronation|dynasty|empire|unification|independence|declares/i.test(title)) return "founding";
      if (["chariot", "phalanx", "siege", "cavalry", "naval", "cannon", "musket", "trench", "air"].indexOf(s) >= 0) return "war";
      if (s === "camel" || s === "ship") return ev.k === "trade" || ev.k === "exploration" ? "trade" : "war";
      if (s === "disaster" || s === "plague") return "disaster";
      if (s === "revolution" || s === "protest") return "civic";
      if (s === "march") return "march";
      if (s === "pilgrim") return "pilgrim";
      return "civic";
    },

    defaultSides(ev) {
      const mine = (ev._country && ev._country.properties.iso2 && ev._country.properties.iso2 !== "-99") ? ev._country.properties.iso2 : (ev.c || "");
      const evName = ev.t ? (this.lang === "zh" ? ev.t[0] : ev.t[1]) : (this.lang === "zh" ? "此地" : "This place");
      if (["founding", "city", "monument", "craft", "revolution", "civic", "airlift"].includes(this.mode)) {
        return [{ key: "a", name: [evName, evName], color: this.mode === "founding" ? "#b8872f" : "#a83e2c", members: mine ? [mine] : [] }];
      }
      return [
        { key: "a", name: [evName, evName], color: "#a83e2c", members: mine ? [mine] : [] },
        { key: "b", name: ["对手", "Rivals"], color: "#3f6278", members: [] },
      ];
    },

    defaultZoom(mode, ev) {
      if (mode === "atomic") return 4.0;
      if (mode === "airlift") return 4.1;
      if (mode === "founding") return ["PH", "ID", "JP", "GB", "NZ", "CU", "TW"].includes(ev && ev.c) ? 4.0 : 3.4;
      if (mode === "trade") return 2.2;
      if (mode === "disaster") return 3.4;
      if (mode === "march") return 3.2;
      if (mode === "war") return ev.link && ev.link.length > 4 ? 2.1 : 4;
      return 3.8;
    },

    defaultTheatre(ev) {
      const mode = this.modeFor(ev);
      const links = ev.link || [];
      const data = { mode, center: [ev.lat, ev.lon], zoom: this.defaultZoom(mode, ev) };
      if (mode === "war" || mode === "march" || mode === "pilgrim") {
        data.battles = [{ lat: ev.lat, lon: ev.lon, name: [ev.t[0], ev.t[1]], side: "a", kind: mode === "war" ? "land" : "camp" }];
        if (mode === "pilgrim") {
          data.routes = [{ mode: "pilgrim", side: "a", label: [ev.t[0], ev.t[1]], pts: [[ev.lat, ev.lon]].concat(links) }];
        } else if (links.length) {
          data.fronts = links.slice(0, 6).map((l) => ({ side: "b", pts: [[ev.lat, ev.lon], [l[0], l[1]]] }));
        }
      } else if (mode === "trade") {
        const pts = [[ev.lat, ev.lon]].concat(links);
        data.routes = [{ mode: ev.s === "camel" ? "camel" : "ship", pts, label: [ev.t[0], ev.t[1]] }];
        if (pts.length > 1) {
          // Routes that cross the antimeridian must not average to Greenwich.
          const lats = pts.map((p) => p[0]);
          const lon0 = ev.lon;
          const unwrapped = pts.map((p) => lon0 + ((((p[1] - lon0 + 540) % 360) - 180)));
          let midLon = unwrapped.reduce((a, b) => a + b, 0) / unwrapped.length;
          while (midLon > 180) midLon -= 360;
          while (midLon < -180) midLon += 360;
          data.center = [(Math.min(...lats) + Math.max(...lats)) / 2, midLon];
          const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...unwrapped) - Math.min(...unwrapped));
          data.zoom = span > 100 ? 1.5 : span > 50 ? 1.9 : span > 20 ? 2.4 : 3.2;
        }
      } else if (mode === "atomic") {
        data.atomic = { lat: ev.lat, lon: ev.lon, city: [ev.t[0], ev.t[1]], date: String(ev.y) };
      } else if (mode === "disaster") {
        data.disaster = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]] };
      } else if (mode === "founding") {
        data.founding = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
        data.zoom = 3.35;
      } else if (mode === "city") {
        data.city = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
        data.zoom = 3.1;
      } else if (mode === "craft") {
        data.craft = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
        data.zoom = 3.25;
      } else if (mode === "monument") {
        data.monument = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
        data.zoom = 3.0;
      } else if (mode === "revolution") {
        data.revolution = { lat: ev.lat, lon: ev.lon, label: [ev.t[0], ev.t[1]], date: String(ev.y) };
        data.zoom = 3.2;
      } else if (mode === "civic") {
        data.battles = [{ lat: ev.lat, lon: ev.lon, name: [ev.t[0], ev.t[1]], side: "a", kind: "crowd" }];
      }
      return data;
    },

    unitKind(ev) {
      const s = ev ? ev.s : "march";
      if (s === "chariot") return "chariot";
      if (s === "cavalry") return "horse";
      if (s === "siege" || s === "cannon" || s === "musket") return "soldier";
      if (s === "naval" || s === "ship") return "ship";
      if (s === "trench") return "soldier";
      if (s === "air") return "plane";
      if (s === "camel") return "camel";
      if (s === "march") return "march";
      if (s === "pilgrim") return "monk";
      return "soldier";
    },

    buildUnits(ev, data) {
      const units = [];
      const rand = rng(hash((ev && ev.id) || "country") + 0.13);
      const bases = this.sides.length ? this.sides : [{ key: "a", color: "#a83e2c" }];
      const kind = this.unitKind(ev || { s: "march" });
      // battles: two sides eddying around the point
      (data.battles || []).slice(0, 4).forEach((b) => {
        if (b.kind === "crowd") return; // crowds are drawn as a gathering, not orbiting units
        bases.forEach((side) => {
          const n = b.kind === "crowd" ? 2 : 2;
          for (let i = 0; i < n; i++) {
            if (units.length >= 16) break;
            units.push({
              type: b.kind === "crowd" ? "crowd" : kind,
              side: side.key,
              color: side.color,
              lat: b.lat, lon: b.lon,
              battle: true,
              r: 0.38 + (i / n) * 0.42 + rand() * 0.18,
              a: (i / n) * TAU + rand() * 0.5,
              speed: 0.12 + rand() * 0.12,
              phase: rand(),
              size: 0.72 + rand() * 0.18,
            });
          }
        });
      });
      // front patrols
      (data.fronts || []).slice(0, 8).forEach((f) => {
        bases.forEach((side) => {
          const cnt = kind === "plane" ? 1 : 2;
          for (let i = 0; i < cnt; i++) {
            units.push({
              type: kind, side: side.key, color: side.color, path: f.pts,
              phase: rand(), speed: 0.018 + rand() * 0.02, size: kind === "plane" ? 0.72 : (0.9 + rand() * 0.3),
            });
          }
        });
      });
      // route traffic
      (data.routes || []).forEach((r) => {
        const n = r.mode === "march" ? 3 : 1;
        const once = !!r.dur;
        for (let i = 0; i < n; i++) {
          const u = {
            type: r.mode === "camel" ? "camel" : r.mode === "ship" ? "ship" : r.mode === "air" ? "plane" : r.mode === "rail" ? "rail" : r.mode === "pilgrim" ? "monk" : "march",
            side: r.side || "trade",
            color: r.color || (r.side ? (this.sideColor(r.side) || "#b98a34") : "#b98a34"),
            path: r.pts,
            bowed: true,
            phase: i / n + rand() * 0.05,
            speed: r.mode === "rail" ? 0.022 + rand() * 0.01 : 0.012 + rand() * 0.01,
            size: 1,
          };
          if (once) {
            u.once = true;
            u.delay = r.delay || 0;
            u.dur = r.dur;
          }
          units.push(u);
        }
      });
      return units;
    },

    sideColor(key) {
      const s = this.sides.find((x) => x.key === key);
      return s ? s.color : null;
    },

    /* ── main draw ─────────────────────────────────── */
    draw(ctx, map, now) {
      if (this.still) this.drawStill(ctx, map);
      if (!this.active) return;
      if (this.phase === "in") this.alpha = this.currentAlpha(now);
      else if (this.phase === "out") this.alpha = this.currentAlpha(now);
      else if (this.phase === "settle") this.alpha = 1;
      if (this.alpha <= 0.004) return;
      const p = this.elapsed(now);
      this.lastP = p;
      this.drawScene(ctx, map, p, this.alpha);
    },

    drawStill(ctx, map) {
      const s = this.still;
      if (!s) return;
      const keys = ["ev", "data", "mode", "style", "hero", "variant", "countryMode", "sides", "fronts", "battles", "routes", "units", "end", "atomic", "airlift", "disaster", "founding", "craft", "city", "monument", "revolution", "stage"];
      const bak = {};
      keys.forEach((k) => { bak[k] = this[k]; this[k] = s[k]; });
      this.drawScene(ctx, map, s.p, s.alpha);
      keys.forEach((k) => { this[k] = bak[k]; });
    },

    drawScene(ctx, map, p, alpha) {
      ctx.save();
      ctx.setTransform(map.dpr, 0, 0, map.dpr, 0, 0);
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = "source-over";
      ctx.setLineDash([]);

      const wg = window.AtlasWargame;
      const isWar = !!(wg && this.ev && (this.ev.k === "war" || this.ev.k === "naval") && this.mode !== "atomic");
      const wgGlobal = !!(isWar && wg.globalMode);
      const wgCamp = !!(isWar && wg.hasCampaign(this.ev));

      // The unified stage sits under every scene: soft cartographic wash +
      // subtle vignette + engraved compass rim — keeps real coastlines crisp.
      if (!wgGlobal) this.drawStage(ctx, map, p);

      const plate = (this.ev && window.AtlasPlates && window.AtlasPlates.resolve) ? window.AtlasPlates.resolve(this.ev) : null;
      const hasPlateAsset = !!(plate && plate.asset);
      const st = this.stagePos(map);
      const still = this.reduceMotion || !!this.still;
      const geoPrimary = isWar || this.mode === "atomic" || this.mode === "airlift" || this.mode === "founding" || this.mode === "disaster" || this.mode === "pilgrim" || wgCamp;

      if (!wgGlobal) {
        if (hasPlateAsset && geoPrimary) {
          // Tactical / geo-primary modes: softly blend copperplate UNDERNEATH live geographic overlays
          if (st) window.AtlasPlates.drawMap(ctx, this.ev, st.x, st.y, st.r * 0.84, p, still, { alpha: this.mode === "pilgrim" ? 0.40 : 0.50, showRim: true });
          if (this.mode !== "founding" && this.mode !== "airlift" && this.mode !== "pilgrim") this.drawSideTints(ctx, map, p);
          if (!wgCamp && this.mode !== "airlift") {
            this.drawRoutes(ctx, map, p);
            this.drawFronts(ctx, map, p);
            if (this.mode !== "founding" && this.mode !== "atomic") {
              this.drawBattles(ctx, map, p);
              this.drawUnits(ctx, map, p);
            }
          }
          if (this.mode === "atomic") this.drawAtomic(ctx, map, p);
          else if (this.mode === "airlift") this.drawAirlift(ctx, map, p);
          else if (this.mode === "founding") this.drawSovereignFounding(ctx, map, p);
          else if (this.mode === "disaster") { this.drawDisaster(ctx, map, p); this.drawDisasterEmblem(ctx, map, p); }
          if ((this.mode === "war" || this.mode === "march") && !wgCamp) this.drawTacticalEmblem(ctx, map, p);
          this.drawEnd(ctx, map, p);
        } else if (hasPlateAsset && !geoPrimary) {
          // Calm architectural / scenic / cultural showcase: let the copperplate shine unobstructed
          const hasGeo = !!(this.sides.some((s) => s.members && s.members.length) || this.fronts.length || this.routes.length || this.battles.length || this.end);
          if (hasGeo) {
            if (this.mode !== "founding") this.drawSideTints(ctx, map, p);
            this.drawRoutes(ctx, map, p);
            this.drawFronts(ctx, map, p);
            this.drawEnd(ctx, map, p);
          }
          const plated = !!(st && window.AtlasPlates.drawMap(ctx, this.ev, st.x, st.y, st.r * (hasGeo ? 0.80 : 0.90), p, still, { alpha: 0.95, showRim: true }));
          if (!plated) {
            if (this.hero) this.drawHeroScene(ctx, map, p, hasGeo ? 0.8 : 1);
            else if (this.variant) this.drawVariantScene(ctx, map, p, hasGeo ? 0.8 : 1);
            else if (this.mode === "craft" || this.mode === "city" || this.mode === "monument" || this.mode === "revolution" || this.mode === "civic") this.drawEraOverlay(ctx, map, p);
            else if (this.mode === "trade" && !this.countryMode) this.drawPortBadge(ctx, map, p);
          }
        } else if (!geoPrimary && (this.hero || this.variant)) {
          const hasGeo = !!(this.sides.some((s) => s.members && s.members.length) || this.fronts.length || this.routes.length || this.battles.length || this.end);
          if (hasGeo) {
            this.drawSideTints(ctx, map, p);
            this.drawRoutes(ctx, map, p);
            this.drawFronts(ctx, map, p);
            this.drawBattles(ctx, map, p);
            this.drawUnits(ctx, map, p);
            this.drawEnd(ctx, map, p);
          }
          if (this.hero) this.drawHeroScene(ctx, map, p, hasGeo ? 0.8 : 1);
          else if (this.variant) this.drawVariantScene(ctx, map, p, hasGeo ? 0.8 : 1);
          if (plate && plate.fx && st && window.AtlasPlates.drawFXOnMap) {
            window.AtlasPlates.drawFXOnMap(ctx, plate.fx, st.x, st.y, st.r * 0.88, p, still, 0.55);
          }
        } else {
          // Shader-only fallback (modern/hazard slots awaiting fresh WebPs): Phase 1 strategy-game map engine + 2.5D FX
          if (this.mode !== "founding" && this.mode !== "airlift") this.drawSideTints(ctx, map, p);
          if (!wgCamp && this.mode !== "airlift") {
            this.drawRoutes(ctx, map, p);
            this.drawFronts(ctx, map, p);
            if (this.mode !== "founding" && this.mode !== "craft" && this.mode !== "city" && this.mode !== "monument" && this.mode !== "revolution" && this.mode !== "atomic") {
              this.drawBattles(ctx, map, p);
              this.drawUnits(ctx, map, p);
            }
          }
          if (plate && plate.fx && st && window.AtlasPlates.drawFXOnMap) {
            window.AtlasPlates.drawFXOnMap(ctx, plate.fx, st.x, st.y, st.r * 0.88, p, still, 0.72);
          }
          if (this.mode === "atomic") {
            this.drawAtomic(ctx, map, p);
          } else if (this.mode === "airlift") {
            this.drawAirlift(ctx, map, p);
          } else if (this.mode === "founding") {
            this.drawSovereignFounding(ctx, map, p);
          } else if (this.mode === "craft" || this.mode === "city" || this.mode === "monument" || this.mode === "revolution" || this.mode === "civic") {
            this.drawEraOverlay(ctx, map, p);
          } else if (this.mode === "disaster") {
            this.drawDisaster(ctx, map, p);
            this.drawDisasterEmblem(ctx, map, p);
          }
          if (this.mode === "trade" && !this.countryMode) this.drawPortBadge(ctx, map, p);
          else if (this.countryMode) this.drawCountryCompass(ctx, map, p);
          if ((this.mode === "war" || this.mode === "march") && !wgCamp) {
            this.drawTacticalEmblem(ctx, map, p);
          }
          this.drawEnd(ctx, map, p);
        }
      }
      if (isWar) {
        wg.drawTheatre(ctx, map, this.ev, p, this.reduceMotion || !!this.still);
      }
      if (!wgGlobal) this.drawLabels(ctx, map, p);
      if (this.ev && this._t1 && this._t1[this.ev.id] && !(window.SandboxTracks && window.SandboxTracks.active)) {
        this._drawT1Track(ctx, map, this._t1[this.ev.id], p, still);
      }
      if (this.active && !this.settled && !this.reduceMotion && this.phase !== "out") {
        this.drawProgressLine(ctx, map, p);
      }
      ctx.restore();
    },

    _drawT1Track(ctx, map, tr, p, still) {
      const pts = tr.pts || [];
      if (pts.length < 2) return;
      const prog = still ? 1 : clamp(p / 11, 0, 1);
      const prj = pts.map(([lat, lon]) => map.project(lon, lat));
      const drawPath = (col, w, dash, endT) => {
        ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round";
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        const segs = prj.length - 1;
        const maxU = endT * segs;
        ctx.moveTo(prj[0].x, prj[0].y);
        let tip = prj[0];
        for (let i = 0; i < segs; i++) {
          if (maxU <= i) break;
          const a = prj[i], b = prj[i + 1];
          const f = clamp(maxU - i, 0, 1);
          if (Math.abs(b.x - a.x) > map.W * 0.45) { ctx.stroke(); ctx.beginPath(); ctx.moveTo(b.x, b.y); tip = b; continue; }
          const nx = lerp(a.x, b.x, f), ny = lerp(a.y, b.y, f);
          ctx.lineTo(nx, ny); tip = { x: nx, y: ny };
        }
        ctx.stroke(); ctx.restore();
        return tip;
      };
      const dash = tr.certainty === "confirmed" ? null : tr.certainty === "probable" ? [6, 4] : [2, 4];
      drawPath("rgba(251,244,230,0.68)", 4.6, null, prog);
      const tip = drawPath(tr.color || "#a83e2c", 2.4, dash, prog);
      ctx.save();
      ctx.fillStyle = "#fbf4e6"; ctx.strokeStyle = tr.color || "#a83e2c"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(prj[0].x, prj[0].y, 4, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = tr.color || "#a83e2c"; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(tip.x, tip.y, 9.5, 0, TAU); ctx.fill(); ctx.stroke();
      const gly = tr.mode === "naval" ? "⚓" : tr.mode === "air" ? "✈" : tr.mode === "cavalry" ? "♞" : tr.mode === "artillery" ? "◎" : "▸";
      ctx.fillStyle = "#fbf4e6"; ctx.font = "700 9.5px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(gly, tip.x, tip.y + 0.5);
      const lbl = "T1 · " + (this.lang === "zh" ? tr.unit.zh : tr.unit.en);
      ctx.font = "600 9.5px 'PingFang SC',sans-serif";
      const tw = ctx.measureText(lbl).width + 12;
      const lx = clamp(tip.x - tw / 2, 12, map.W - tw - 12), ly = clamp(tip.y - 28, 52, map.H - 42);
      ctx.fillStyle = "rgba(250,246,238,0.92)"; ctx.strokeStyle = hexA(tr.color || "#a83e2c", 0.58); ctx.lineWidth = 0.9;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx, ly, tw, 17, 3); else ctx.rect(lx, ly, tw, 17); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#322416"; ctx.textAlign = "left"; ctx.fillText(lbl, lx + 6, ly + 8.5);
      ctx.restore();
    },

    drawProgressLine(ctx, map, p) {
      const usableW = Math.max(120, map.W - map.reservedRight);
      const cx = usableW * 0.5, y = 12, w = Math.min(116, usableW * 0.28);
      const prog = clamp(p / 15.5, 0, 1);
      ctx.save();
      ctx.fillStyle = "rgba(120,96,64,0.18)";
      ctx.fillRect(cx - w / 2, y, w, 1.8);
      ctx.fillStyle = "rgba(168,62,40,0.72)";
      ctx.fillRect(cx - w / 2, y, w * prog, 1.8);
      const dx = cx - w / 2 + w * prog;
      ctx.beginPath();
      ctx.moveTo(dx, y - 2.4); ctx.lineTo(dx + 2.8, y + 0.9); ctx.lineTo(dx, y + 4.2); ctx.lineTo(dx - 2.8, y + 0.9);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    },

    /* Soft parchment wash + vignette + a jittered, torn-paper ink edge. */
    drawStage(ctx, map, p) {
      const st = this.stagePos(map);
      if (!st) return;
      const R = st.r;
      const g = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, R);
      g.addColorStop(0, "rgba(251,245,230,0.40)");
      g.addColorStop(0.45, "rgba(248,238,216,0.28)");
      g.addColorStop(0.76, "rgba(242,228,199,0.12)");
      g.addColorStop(1, "rgba(240,224,194,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(st.x, st.y, R, 0, TAU); ctx.fill();

      // vignette: quietly darkens the rim so the eye stays on the scene
      const v = ctx.createRadialGradient(st.x, st.y, R * 0.6, st.x, st.y, R);
      v.addColorStop(0, "rgba(96,72,44,0)");
      v.addColorStop(0.78, "rgba(96,72,44,0.045)");
      v.addColorStop(1, "rgba(96,72,44,0.115)");
      ctx.fillStyle = v;
      ctx.beginPath(); ctx.arc(st.x, st.y, R, 0, TAU); ctx.fill();

      // torn outer edge
      this._stagePath(ctx, st, 1);
      ctx.strokeStyle = "rgba(104,78,48,0.17)";
      ctx.lineWidth = 1;
      ctx.stroke();
      this._stagePath(ctx, st, 0.982);
      ctx.strokeStyle = "rgba(140,110,70,0.12)";
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // deckle hairlines along the rim
      const rand = rng(st.seed + 0.31);
      ctx.strokeStyle = "rgba(116,88,56,0.13)";
      ctx.lineWidth = 0.7;
      for (let i = 0; i < 34; i++) {
        const a = rand() * TAU;
        const r0 = R * (0.972 + rand() * 0.02);
        const r1 = r0 - 2 - rand() * 5;
        ctx.beginPath();
        ctx.moveTo(st.x + Math.cos(a) * r0, st.y + Math.sin(a) * r0);
        ctx.lineTo(st.x + Math.cos(a) * r1, st.y + Math.sin(a) * r1);
        ctx.stroke();
      }
    },

    _stagePath(ctx, st, k) {
      const rand = rng(st.seed + 0.07);
      const ph = rand() * TAU;
      const N = 108;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU;
        const n = Math.sin(a * 7 + ph) * 0.017 + Math.sin(a * 15 + ph * 1.7) * 0.011 + (rand() - 0.5) * 0.006;
        const r = st.r * k * (1 + n);
        const x = st.x + Math.cos(a) * r;
        const y = st.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    },

    drawHeroScene(ctx, map, p, k) {
      if (!this.hero || !this.ev || !window.HeroScenes) return;
      const pos = map.project(this.ev.lon, this.ev.lat);
      if (pos.x < -240 || pos.x > map.W + 240 || pos.y < -120 || pos.y > map.H + 260) return;
      const s = this.heroScale(map) * (k || 1);
      window.HeroScenes.drawMap(ctx, this.hero, pos.x, pos.y + 7 * s, s, p);
    },

    drawVariantScene(ctx, map, p, k) {
      if (!this.variant || !this.ev || !window.VariantScenes) return;
      const pos = map.project(this.ev.lon, this.ev.lat);
      if (pos.x < -240 || pos.x > map.W + 240 || pos.y < -120 || pos.y > map.H + 260) return;
      const s = this.heroScale(map) * (k || 1);
      window.VariantScenes.drawMap(ctx, this.variant, pos.x, pos.y + 7 * s, s, p);
    },

    drawSideTints(ctx, map, p) {
      if (!this.sides.length || !map.features) return;
      const pulse = 0.5 + 0.5 * Math.sin(p * 1.6);
      for (const side of this.sides) {
        if (!side.members || !side.members.length) continue;
        for (const iso of side.members) {
          const f = this.byIso && (this.byIso[iso] || this.byIso[iso.replace(/^SU$/, "RU")]);
          if (!f) continue;
          map._trace(ctx, f);
          ctx.fillStyle = hexA(side.color, 0.13 + pulse * 0.03);
          ctx.fill("evenodd");
          ctx.strokeStyle = hexA(side.color, 0.62 + pulse * 0.15);
          ctx.lineWidth = 1.1;
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = -p * 7;
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    },

    drawFronts(ctx, map, p) {
      const grow = this.reduceMotion ? 1 : ease(clamp(p / 1.6, 0, 1));
      for (const front of this.fronts) {
        if (!front.pts || front.pts.length < 2) continue;
        const spts = front.pts.map((q) => map.project(q[1], q[0]));
        const segs = buildScreenSegs(spts, false);
        const col = this.sideColor(front.side) || "#a83e2c";
        const tip = traceSegs(ctx, segs, grow);
        ctx.strokeStyle = hexA(col, 0.13);
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = hexA(col, 0.82);
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 5]);
        ctx.lineDashOffset = -p * 12;
        ctx.stroke();
        ctx.setLineDash([]);
        if (tip && grow > 0.05 && grow < 0.99) {
          glow(ctx, tip.x, tip.y, 9, "#ff9a45", 0.55);
        }
        // embers along the active part of the line
        const rand = rng(hash((front.label && front.label[1]) || "front"));
        for (let i = 0; i < 10; i++) {
          const sp = sampleSegs(segs, ((i / 10 + p * 0.02) % 1) * grow);
          const fl = 0.4 + 0.6 * Math.abs(Math.sin(p * 3 + i + rand()));
          ctx.beginPath();
          ctx.arc(sp.x + Math.sin(p * 2 + i) * 3, sp.y + Math.cos(p * 3 + i) * 2, 1.2 + fl * 1.6, 0, TAU);
          ctx.fillStyle = "rgba(255,150,60," + (0.5 * fl) + ")";
          ctx.fill();
        }
      }
    },

    drawRoutes(ctx, map, p) {
      for (const route of this.routes) {
        if (!route.pts || route.pts.length < 2) continue;
        const grow = route.dur
          ? (this.reduceMotion ? 1 : ease(clamp((p - (route.delay || 0)) / route.dur, 0, 1)))
          : (this.reduceMotion ? 1 : ease(clamp(p / 1.8, 0, 1)));
        if (grow <= 0) continue;
        const spts = route.pts.map((q) => map.project(q[1], q[0]));
        const segs = buildScreenSegs(spts, true);
        const col = route.color || (route.mode === "ship" ? "#3f7a83" : route.mode === "rail" ? "#6d5238" : route.mode === "camel" || route.mode === "pilgrim" ? "#b98a34" : "#8a6a3f");
        const tip = traceSegs(ctx, segs, grow);
        ctx.strokeStyle = hexA(col, 0.16);
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = hexA(col, 0.72);
        ctx.lineWidth = route.mode === "rail" ? 1.6 : 1.3;
        ctx.setLineDash(route.mode === "rail" ? [5, 3] : [3, 6]);
        ctx.lineDashOffset = -p * 8;
        ctx.stroke();
        ctx.setLineDash([]);
        if (tip && grow > 0.05 && grow < 0.99) {
          glow(ctx, tip.x, tip.y, 8, col, 0.5);
        }
      }
    },

    drawBattles(ctx, map, p) {
      const mk = clamp(this.iconScale(map) / 2.9, 0.85, 1.7);
      for (const b of this.battles) {
        const pos = map.project(b.lon, b.lat);
        if (pos.x < -80 || pos.x > map.W + 80 || pos.y < -80 || pos.y > map.H + 80) continue;
        const col = this.sideColor(b.side) || "#a83e2c";
        const kind = b.kind || "land";
        if (kind === "outbreak" || kind === "wave" || kind === "atomic") continue;
        const isStation = kind === "camp" && this.mode === "pilgrim";
        const pulse = (p * 0.35 + hash(b.name ? b.name[1] : "b")) % 1;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, (isStation ? (6 + pulse * 10) : (10 + pulse * 26)) * mk, 0, TAU);
        ctx.strokeStyle = hexA(col, (isStation ? 0.32 : 0.4) * (1 - pulse));
        ctx.lineWidth = 1.2;
        ctx.stroke();
        if (isStation) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 7 * mk, 0, TAU);
          ctx.strokeStyle = hexA(col, 0.55);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 4.2 * mk, 0, TAU);
          ctx.fillStyle = hexA(col, 0.92);
          ctx.fill();
          ctx.strokeStyle = "rgba(246,236,214,0.95)";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (kind === "air" || kind === "naval") this.drawAir(ctx, pos.x, pos.y, 0.85 * mk, p, col);
        else if (kind === "urban" || kind === "artillery" || kind === "siege") this.drawFire(ctx, pos.x, pos.y, 0.9 * mk, p, col);
        else if (kind === "cavalry") this._drawCorpsCounter(ctx, "cavalry", pos.x, pos.y, 0.95 * mk, col);
        else if (kind === "crowd") this._drawCorpsCounter(ctx, "civic", pos.x, pos.y, 0.95 * mk, col);
        else this.drawCrossed(ctx, pos.x, pos.y, 0.95 * mk, col);
      }
    },

    drawUnits(ctx, map, p) {
      const scale = clamp(this.iconScale(map) * 0.42, 0.85, 1.9);
      const yr = this.ev ? this.ev.y : map.year;
      for (const u of this.units) {
        let sx, sy, flipX = false, tilt = 0, ang = 0;
        if (u.path) {
          if (u.once && !this.reduceMotion && p < u.delay) continue;
          const t = u.once
            ? (this.reduceMotion ? 1 : clamp((p - u.delay) / u.dur, 0, 1))
            : (u.phase + p * u.speed) % 1;
          const spts = u.path.map((q) => map.project(q[1], q[0]));
          const segs = buildScreenSegs(spts, !!u.bowed);
          const samp = sampleSegs(segs, t);
          sx = samp.x; sy = samp.y;
          flipX = samp.dx < -0.04;
          tilt = clamp(Math.atan2(samp.dy, Math.abs(samp.dx) || 1) * 0.32, -0.18, 0.18);
          ang = Math.atan2(samp.dy, samp.dx);
        } else {
          // hold formation and sway in place instead of orbiting the point
          const sway = Math.sin(p * 0.9 + (u.phase || 0) * 6) * 0.05;
          const a = u.a + sway;
          const rr = u.r * (1 + Math.sin(p * 0.7 + (u.phase || 0) * 5) * 0.05);
          const sp = map.project(u.lon + Math.cos(a) * rr * 1.4, u.lat + Math.sin(a) * rr);
          sx = sp.x; sy = sp.y;
          flipX = Math.cos(a) < 0;
          ang = -a;
        }
        if (sx < -30 || sx > map.W + 30 || sy < -30 || sy > map.H + 30) continue;
        if (this.mode === "trade" && (u.type === "ship" || u.type === "camel" || u.type === "rail")) {
          this.drawTradeUnit(ctx, u.type, sx, sy, scale * 1.18, p, u.color, flipX, tilt, yr);
        } else {
          const us = u.type === "plane" ? clamp(scale * 0.68, 0.56, 0.85) : scale * (u.size || 1);
          this.drawUnit(ctx, u.type, sx, sy, us, p, u.color, ang, u.side, flipX, tilt);
        }
      }
    },

    drawTradeUnit(ctx, type, x, y, s, p, color, flipX, tilt, year) {
      ctx.save();
      ctx.translate(x, y);
      if (flipX) ctx.scale(-1, 1);
      if (tilt) ctx.rotate(tilt * (flipX ? -1 : 1));
      ctx.scale(s, s);
      if (type === "camel") {
        ctx.strokeStyle = "rgba(92,66,43,0.95)"; ctx.fillStyle = "rgba(126,92,58,0.95)"; ctx.lineCap = "round";
        ctx.lineWidth = 1.4;
        const g = Math.sin(p * 5 + x);
        ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-5 + g, 0); ctx.moveTo(-1, -4); ctx.lineTo(-g, 0); ctx.moveTo(3, -4); ctx.lineTo(4 - g, 0); ctx.moveTo(5, -4); ctx.lineTo(6 + g, 0); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -7, 6, 3, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(-2, -10, 2.2, Math.PI, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(2, -10, 2, Math.PI, TAU); ctx.fill();
        ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(5, -7); ctx.quadraticCurveTo(8, -12, 9, -14); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(10, -14, 2, 1.2, 0.3, 0, TAU); ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-5, -7); ctx.lineTo(-9, -2); ctx.stroke();
      } else if (type === "rail") {
        // modern freight train: locomotive + two carriages, facing right before flipX
        ctx.fillStyle = "rgba(56,74,84,0.95)";
        ctx.fillRect(-15, -6, 9, 4.5);
        ctx.fillRect(-5, -6, 9, 4.5);
        ctx.fillStyle = color || "#b98a34";
        ctx.beginPath(); ctx.moveTo(5, -1.5); ctx.lineTo(5, -7); ctx.lineTo(13, -7); ctx.lineTo(16, -3.5); ctx.lineTo(16, -1.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(246,236,214,0.92)";
        ctx.fillRect(10, -6, 3.5, 2.2);
        ctx.fillStyle = "rgba(255,214,130,0.65)";
        ctx.beginPath(); ctx.arc(17, -2.8, 2.2, 0, TAU); ctx.fill();
      } else if ((year || 0) >= 1950) {
        // modern container ship
        ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(13, 0); ctx.lineTo(17, -3.5); ctx.lineTo(-14, -3.5); ctx.closePath();
        ctx.fillStyle = "rgba(64,78,86,0.96)"; ctx.fill();
        ctx.fillStyle = "#b0432c"; ctx.fillRect(-13, -1.4, 25, 1.4);
        ctx.fillStyle = "rgba(244,236,220,0.95)"; ctx.fillRect(-11, -9, 5, 5.5);
        ctx.fillStyle = color || "#3f7a83"; ctx.fillRect(-4, -7.2, 6, 3.6);
        ctx.fillStyle = "#b98a34"; ctx.fillRect(3, -7.2, 6, 3.6);
        ctx.strokeStyle = "rgba(230,220,200,0.55)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-19, 2.2); ctx.quadraticCurveTo(0, 5, 18, 2); ctx.stroke();
      } else if ((year || 0) >= 1830) {
        // steamship: hull + twin funnels + smoke
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(0, 4.5, 15, 0); ctx.lineTo(18, -3.5); ctx.lineTo(-13, -3.5); ctx.closePath();
        ctx.fillStyle = "rgba(74,58,46,0.96)"; ctx.fill();
        ctx.fillStyle = "rgba(242,230,205,0.92)"; ctx.fillRect(-7, -6.5, 14, 3);
        ctx.fillStyle = color || "#a83e2c"; ctx.fillRect(-4, -12, 3, 5.5); ctx.fillRect(2, -12, 3, 5.5);
        for (let i = 0; i < 2; i++) {
          const q = (p * 0.6 + i * 0.5) % 1;
          ctx.beginPath(); ctx.arc(-2.5 + i * 6 - q * 7, -14 - q * 6, 1.8 + q * 2, 0, TAU);
          ctx.fillStyle = "rgba(130,118,104," + (0.35 * (1 - q)) + ")"; ctx.fill();
        }
        ctx.strokeStyle = "rgba(230,220,200,0.55)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-18, 2.5); ctx.quadraticCurveTo(0, 6, 18, 2.5); ctx.stroke();
      } else {
        // sailing ship: upright cartographic hull, flipped horizontally when sailing west
        const bob = Math.sin(p * 2.4 + x * 0.04) * 0.6;
        ctx.translate(0, bob);
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-4, 5, 12, 1); ctx.lineTo(17, -3); ctx.lineTo(10, -1); ctx.quadraticCurveTo(0, 2, -11, -3); ctx.closePath();
        ctx.fillStyle = "rgba(148,106,64,0.95)"; ctx.fill(); ctx.strokeStyle = "rgba(74,54,36,0.9)"; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, -18); ctx.strokeStyle = "rgba(74,54,36,0.9)"; ctx.lineWidth = 1; ctx.stroke();
        const wave = Math.sin(p * 2 + x) * 1;
        ctx.beginPath(); ctx.moveTo(-7, -17); ctx.quadraticCurveTo(0, -19 + wave, 7, -17); ctx.lineTo(6, -7); ctx.quadraticCurveTo(0, -5 + wave, -6, -7); ctx.closePath();
        ctx.fillStyle = "rgba(242,230,205,0.95)"; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 0.8; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(5, -15); ctx.lineTo(0, -12); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
        ctx.strokeStyle = "rgba(230,220,200,0.55)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-18, 3); ctx.quadraticCurveTo(0, 7, 18, 3); ctx.stroke();
      }
      ctx.restore();
    },

    drawUnit(ctx, type, x, y, s, p, color, ang, side, flipX, tilt) {
      const col = color || "#a83e2c";
      ctx.save();
      ctx.translate(x, y);
      if (type === "plane" || type === "ship") {
        ctx.rotate(ang || 0);
      } else if (tilt) {
        ctx.rotate(clamp(tilt * 0.4, -0.15, 0.15));
      }
      ctx.scale(s, s);
      if (type === "plane") {
        this._drawAircraftGlyph(ctx, 1.0, col, true);
      } else if (type === "ship") {
        // Sleek top-down naval vessel silhouette strictly aligned along heading tangent
        ctx.fillStyle = "rgba(42,32,22,0.16)";
        ctx.beginPath(); ctx.ellipse(-1, 2.5, 11, 3.2, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = "rgba(250,246,238,0.55)";
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(-14, -2.5); ctx.lineTo(-4, 0); ctx.lineTo(-14, 2.5); ctx.stroke();
        ctx.fillStyle = "#3a2d21";
        ctx.beginPath();
        ctx.moveTo(11, 0); ctx.quadraticCurveTo(4, -3.4, -9, -2.8);
        ctx.lineTo(-10, 0); ctx.lineTo(-9, 2.8); ctx.quadraticCurveTo(4, 3.4, 11, 0);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-6, -1.6); ctx.lineTo(-6, 1.6); ctx.closePath(); ctx.fill();
      } else if (type === "camel") {
        // Caravan diamond bale convoy token along tangent
        for (let i = -1; i <= 1; i++) {
          const cx = i * 5.2, cy = Math.sin(p * 3 + i) * 0.5;
          ctx.fillStyle = i === 0 ? col : "#8a6234";
          ctx.beginPath(); ctx.moveTo(cx + 2.4, cy); ctx.lineTo(cx, cy - 2); ctx.lineTo(cx - 2.4, cy); ctx.lineTo(cx, cy + 2); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = "rgba(250,246,238,0.8)"; ctx.lineWidth = 0.5; ctx.stroke();
        }
      } else {
        // Strategy-game NATO/heraldic corps counter (zero stick figures)
        this._drawCorpsCounter(ctx, type === "chariot" || type === "horse" ? "cavalry" : type === "monk" ? "pilgrim" : type === "crowd" ? "civic" : "infantry", 0, 0, 1.0, col);
      }
      ctx.restore();
    },

    _drawAircraftGlyph(ctx, s, col, withTrail) {
      ctx.save();
      ctx.scale(s, s);
      if (withTrail) {
        const g = ctx.createLinearGradient(-4, 0, -26, 0);
        g.addColorStop(0, "rgba(250,246,238,0.75)");
        g.addColorStop(1, "rgba(250,246,238,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.15;
        ctx.beginPath(); ctx.moveTo(-2, -3.5); ctx.lineTo(-26, -3.5); ctx.moveTo(-2, 3.5); ctx.lineTo(-26, 3.5); ctx.stroke();
      }
      // Subtle altitude drop shadow
      ctx.save(); ctx.translate(2.5, 4.5);
      ctx.fillStyle = "rgba(38,28,20,0.18)";
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(2, -1.6); ctx.lineTo(-1, -10.5); ctx.lineTo(-3.6, -10.5); ctx.lineTo(-2.6, -1.6);
      ctx.lineTo(-7.5, -1.2); ctx.lineTo(-9.5, -4.4); ctx.lineTo(-11, -4.4); ctx.lineTo(-9.8, 0);
      ctx.lineTo(-11, 4.4); ctx.lineTo(-9.5, 4.4); ctx.lineTo(-7.5, 1.2); ctx.lineTo(-2.6, 1.6);
      ctx.lineTo(-3.6, 10.5); ctx.lineTo(-1, 10.5); ctx.lineTo(2, 1.6); ctx.closePath(); ctx.fill();
      ctx.restore();
      // Main fuselage & wings
      ctx.fillStyle = col || "#2f5a78";
      ctx.strokeStyle = "rgba(250,246,238,0.9)";
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(2, -1.6); ctx.lineTo(-1, -10.5); ctx.lineTo(-3.6, -10.5); ctx.lineTo(-2.6, -1.6);
      ctx.lineTo(-7.5, -1.2); ctx.lineTo(-9.5, -4.4); ctx.lineTo(-11, -4.4); ctx.lineTo(-9.8, 0);
      ctx.lineTo(-11, 4.4); ctx.lineTo(-9.5, 4.4); ctx.lineTo(-7.5, 1.2); ctx.lineTo(-2.6, 1.6);
      ctx.lineTo(-3.6, 10.5); ctx.lineTo(-1, 10.5); ctx.lineTo(2, 1.6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    },

    _drawCorpsCounter(ctx, kind, x, y, s, col) {
      const c = col || "#a83e2c";
      const w = 13 * s, h = 8.8 * s;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = "rgba(38,28,18,0.18)";
      ctx.fillRect(-w / 2 + 1, -h / 2 + 1.4, w, h);
      ctx.fillStyle = "rgba(250,244,230,0.96)";
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = c; ctx.lineWidth = 1.25;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.lineWidth = 1.05;
      if (kind === "cavalry") {
        ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(w / 2, -h / 2); ctx.stroke();
      } else if (kind === "armor") {
        ctx.beginPath(); ctx.ellipse(0, 0, w * 0.3, h * 0.25, 0, 0, TAU); ctx.stroke();
      } else if (kind === "air") {
        ctx.beginPath(); ctx.moveTo(-w * 0.32, h * 0.16); ctx.lineTo(0, -h * 0.18); ctx.lineTo(w * 0.32, h * 0.16); ctx.stroke();
      } else if (kind === "artillery") {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, h * 0.2, 0, TAU); ctx.fill();
      } else if (kind === "pilgrim" || kind === "civic") {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.moveTo(0, -h * 0.28); ctx.lineTo(w * 0.2, 0); ctx.lineTo(0, h * 0.28); ctx.lineTo(-w * 0.2, 0); ctx.closePath(); ctx.fill();
      } else {
        // Infantry crossed saltire
        ctx.beginPath();
        ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2);
        ctx.moveTo(w / 2, -h / 2); ctx.lineTo(-w / 2, h / 2);
        ctx.stroke();
      }
      ctx.restore();
    },

    drawCrossed(ctx, x, y, s, color) {
      this._drawCorpsCounter(ctx, "infantry", x, y, clamp(s, 0.85, 1.35), color);
    },

    drawFire(ctx, x, y, s, p, color) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      const f = 0.72 + 0.28 * Math.sin(p * 6 + x);
      glow(ctx, 0, 0, 18 * f, "#d05a30", 0.30);
      ctx.strokeStyle = hexA(color || "#a83e2c", 0.78);
      ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.arc(0, 0, 5.5 + f * 2.5, 0, TAU); ctx.stroke();
      ctx.fillStyle = "#e06a30";
      ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, TAU); ctx.fill();
      ctx.restore();
    },

    drawAir(ctx, x, y, s, p, color) {
      ctx.save(); ctx.translate(x, y);
      const a = (this.reduceMotion ? 0.6 : p * 1.1) % TAU;
      ctx.strokeStyle = hexA(color || "#2f5a78", 0.42); ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(0, 0, 13 * s, a, a + Math.PI * 0.9); ctx.stroke();
      ctx.rotate(a + Math.PI * 0.45);
      this._drawAircraftGlyph(ctx, 0.62 * s, color || "#2f5a78", false);
      ctx.restore();
    },

    /* ── Helper: era heraldic palette for founding/sovereignty ── */
    _sovereignColors() {
      const ev = this.ev || {};
      const st = this.style || "";
      if (st === "islamic-founding" || ev.rg === "me") return { fill: "#2e7360", edge: "#c79a42", seal: "#2e7360" };
      if (st === "modern-founding" || ev.y >= 1800) return { fill: "#b8872f", edge: "#d4a948", seal: "#2f5a78" };
      if (st === "sea-founding" || ev.rg === "sea") return { fill: "#3c7a74", edge: "#cfa046", seal: "#2f6b66" };
      if (st === "cn-founding" || ev.rg === "ea") return { fill: "#a83e2c", edge: "#d8a848", seal: "#a83e2c" };
      if (st === "roman-founding") return { fill: "#9e3b2e", edge: "#d4a442", seal: "#9e3b2e" };
      return { fill: "#a66d32", edge: "#d6ab4c", seal: "#8e5a28" };
    },

    /* ── Helper: animated curved staff arrow ───────────────────── */
    _drawVectorArrow(ctx, spts, frac, col, opts) {
      if (!spts || spts.length < 2 || frac <= 0.01) return null;
      opts = opts || {};
      const segs = buildScreenSegs(spts, opts.bowed !== false);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      traceSegs(ctx, segs, frac);
      ctx.strokeStyle = "rgba(250,246,238,0.68)";
      ctx.lineWidth = (opts.width || 2.1) + 2.2;
      ctx.setLineDash([]);
      ctx.stroke();

      const tip = traceSegs(ctx, segs, frac);
      ctx.strokeStyle = col;
      ctx.lineWidth = opts.width || 2.1;
      if (opts.dashed) ctx.setLineDash(opts.dash || [5, 4]);
      if (opts.dashOffset) ctx.lineDashOffset = opts.dashOffset;
      ctx.stroke();
      ctx.setLineDash([]);

      if (tip && opts.arrow !== false) {
        const samp = sampleSegs(segs, clamp(frac, 0.01, 1));
        const ang = Math.atan2(samp.dy, samp.dx);
        const hs = opts.head || 7.5;
        ctx.translate(tip.x, tip.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(hs * 0.55, 0);
        ctx.lineTo(-hs * 0.9, -hs * 0.52);
        ctx.lineTo(-hs * 0.52, 0);
        ctx.lineTo(-hs * 0.9, hs * 0.52);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = "#faf6ee";
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
      ctx.restore();
      return tip;
    },

    /* ── Helper: strategic heavy bomber silhouette (B-29) ─────── */
    _drawBomberGlyph(ctx, s, col) {
      ctx.save();
      ctx.scale(s, s);
      // Twin wingtip contrails
      const cg = ctx.createLinearGradient(-4, 0, -48, 0);
      cg.addColorStop(0, "rgba(250,246,238,0.82)");
      cg.addColorStop(0.5, "rgba(250,246,238,0.34)");
      cg.addColorStop(1, "rgba(250,246,238,0)");
      ctx.strokeStyle = cg;
      ctx.lineWidth = 1.25;
      for (const yOff of [-8.5, -4.5, 4.5, 8.5]) {
        ctx.beginPath(); ctx.moveTo(-2, yOff); ctx.lineTo(-48, yOff); ctx.stroke();
      }
      // Altitude shadow
      ctx.save(); ctx.translate(4, 7);
      ctx.fillStyle = "rgba(38,28,20,0.20)";
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(3, -1.7); ctx.lineTo(1.2, -16); ctx.lineTo(-2.2, -16);
      ctx.lineTo(-2.8, -1.7); ctx.lineTo(-10.5, -1.3); ctx.lineTo(-12.2, -6.2); ctx.lineTo(-14.2, -6.2);
      ctx.lineTo(-13.2, 0); ctx.lineTo(-14.2, 6.2); ctx.lineTo(-12.2, 6.2); ctx.lineTo(-10.5, 1.3);
      ctx.lineTo(-2.8, 1.7); ctx.lineTo(-2.2, 16); ctx.lineTo(1.2, 16); ctx.lineTo(3, 1.7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      // Airframe
      ctx.fillStyle = col || "#364c5e";
      ctx.strokeStyle = "#faf6ee";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(3, -1.7); ctx.lineTo(1.2, -16); ctx.lineTo(-2.2, -16);
      ctx.lineTo(-2.8, -1.7); ctx.lineTo(-10.5, -1.3); ctx.lineTo(-12.2, -6.2); ctx.lineTo(-14.2, -6.2);
      ctx.lineTo(-13.2, 0); ctx.lineTo(-14.2, 6.2); ctx.lineTo(-12.2, 6.2); ctx.lineTo(-10.5, 1.3);
      ctx.lineTo(-2.8, 1.7); ctx.lineTo(-2.2, 16); ctx.lineTo(1.2, 16); ctx.lineTo(3, 1.7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    },

    /* ── 1. Sovereign Founding / Independence Illumination ─────── */
    drawSovereignFounding(ctx, map, p) {
      const f = this.founding;
      if (!f) return;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 8.5 : p;
      const pal = this._sovereignColors();
      const isoList = [];
      for (const s of this.sides || []) for (const m of s.members || []) if (m && isoList.indexOf(m) < 0) isoList.push(m);
      if (!isoList.length && this.ev && this.ev.c) isoList.push(this.ev.c);

      // Subtle sovereign illumination across real GeoJSON polygon(s)
      const pulse = still ? 0.65 : (0.5 + 0.5 * Math.sin(pp * 1.45));
      const sweep = still ? 1 : ease(clamp(pp / 1.9, 0, 1));
      ctx.save();
      for (const iso of isoList) {
        const feat = this.byIso && (this.byIso[iso] || this.byIso[String(iso).replace(/^SU$/, "RU")]);
        if (!feat) continue;
        // Soft outer luminous halo
        map._trace(ctx, feat);
        ctx.strokeStyle = hexA(pal.edge, (0.28 + pulse * 0.10) * sweep);
        ctx.lineWidth = 10.5;
        ctx.lineJoin = "round";
        ctx.stroke();

        // Warm translucent sovereignty fill wash
        map._trace(ctx, feat);
        ctx.fillStyle = hexA(pal.fill, (0.34 + pulse * 0.12) * sweep);
        ctx.fill("evenodd");

        // Crisp engraved gold border
        map._trace(ctx, feat);
        ctx.strokeStyle = hexA(pal.edge, 0.94 * sweep);
        ctx.lineWidth = 1.9;
        ctx.stroke();

        // Animated marching liquid-gold glint tracing coastlines/archipelago
        map._trace(ctx, feat);
        ctx.strokeStyle = "rgba(255,244,198," + (0.78 * sweep) + ")";
        ctx.lineWidth = 1.35;
        ctx.setLineDash([14, 24]);
        ctx.lineDashOffset = still ? -12 : -pp * 26;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // Optional diplomatic / origin link arcs
      if (this.ev && this.ev.link && this.ev.link.length) {
        const origin = map.project(f.lon, f.lat);
        this.ev.link.slice(0, 4).forEach((l, i) => {
          const dst = map.project(l[1], l[0]);
          const prog = still ? 1 : ease(clamp((pp - 0.6 - i * 0.25) / 1.8, 0, 1));
          this._drawVectorArrow(ctx, [dst, origin], prog, hexA(pal.seal, 0.65), { dashed: true, dash: [4, 4], width: 1.35, head: 5.5 });
        });
      }

      // Compact brass sovereignty compass seal at the capital / event point
      const pos = map.project(f.lon, f.lat);
      if (pos.x < -60 || pos.x > map.W + 60 || pos.y < -60 || pos.y > map.H + 60) return;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      const scaleIn = still ? 1 : ease(clamp(pp / 0.9, 0, 1));
      ctx.scale(scaleIn, scaleIn);

      // Expanding proclamation ripples
      for (let i = 0; i < 3; i++) {
        const q = still ? (0.28 + i * 0.26) : ((pp * 0.26 + i * 0.33) % 1);
        ctx.beginPath();
        ctx.arc(0, 0, 16 + q * 48, 0, TAU);
        ctx.strokeStyle = hexA(pal.edge, 0.50 * (1 - q));
        ctx.lineWidth = 1.25 * (1 - q) + 0.4;
        ctx.stroke();
      }
      glow(ctx, 0, 0, 46, pal.edge, 0.24 + pulse * 0.08);

      // Outer engraved azimuth ring with tick marks
      ctx.strokeStyle = hexA(pal.seal, 0.72);
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.stroke();
      ctx.strokeStyle = hexA(pal.edge, 0.62);
      ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.arc(0, 0, 19.5, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + (still ? 0 : pp * 0.06);
        const r0 = i % 3 === 0 ? 15.5 : 17.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
        ctx.strokeStyle = hexA(pal.seal, i % 3 === 0 ? 0.78 : 0.42);
        ctx.lineWidth = i % 3 === 0 ? 1.1 : 0.7;
        ctx.stroke();
      }

      // 8-point brass sovereign starburst (Philippines / republic heraldry vibe)
      ctx.fillStyle = "rgba(252,246,232,0.92)";
      ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, TAU); ctx.fill();
      ctx.save();
      ctx.rotate(still ? 0 : pp * 0.08);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const len = i % 2 === 0 ? 13 : 8.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.lineTo(Math.cos(a + 0.22) * 3.8, Math.sin(a + 0.22) * 3.8);
        ctx.lineTo(Math.cos(a - 0.22) * 3.8, Math.sin(a - 0.22) * 3.8);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? pal.edge : pal.seal;
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "#faf6ee";
      ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = pal.fill;
      ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fill();

      // Subtle rising golden light motes
      for (let i = 0; i < 7; i++) {
        const q = still ? ((i * 0.17 + 0.2) % 1) : ((pp * 0.22 + i * 0.143) % 1);
        const mx = Math.sin(i * 2.1 + q * 4) * (10 + (i % 3) * 7);
        const my = -8 - q * 38;
        ctx.beginPath(); ctx.arc(mx, my, 1.3 * (1 - q * 0.4), 0, TAU);
        ctx.fillStyle = hexA(pal.edge, 0.72 * (1 - q));
        ctx.fill();
      }
      ctx.restore();
    },

    /* ── 2. Cold War / Modern Airlift Corridor Theatre ────────── */
    drawAirlift(ctx, map, p) {
      const al = this.airlift;
      if (!al || !al.hub) return;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 7.5 : p;
      const hub = map.project(al.hub[1], al.hub[0]);
      const blue = "#2f5a78", sky = "#5386a6", red = "#a83e2c", gold = "#c29238";

      // Soft geopolitical tint: muted steel-blue West Allies vs restrained crimson East
      if (map.features && this.sides.length) {
        for (const side of this.sides) {
          for (const iso of side.members || []) {
            const f = this.byIso && (this.byIso[iso] || this.byIso[String(iso).replace(/^SU$/, "RU")]);
            if (!f) continue;
            map._trace(ctx, f);
            ctx.fillStyle = hexA(side.color, 0.08);
            ctx.fill("evenodd");
          }
        }
      }

      // Soviet blockade cordon ring wrapping North/East/South of West Berlin (open to west corridors!)
      if (al.blockadeRing !== false) {
        const br = clamp(map.W * 0.036, 30, 48);
        ctx.save();
        ctx.translate(hub.x, hub.y);
        glow(ctx, 0, 0, br * 1.45, red, 0.14);
        // Cordon arc on eastern 220° flank
        ctx.strokeStyle = "rgba(250,246,238,0.65)";
        ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.arc(0, 0, br, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
        ctx.strokeStyle = hexA(red, 0.85);
        ctx.lineWidth = 2.0;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = still ? 0 : -pp * 10;
        ctx.beginPath(); ctx.arc(0, 0, br, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
        ctx.setLineDash([]);
        // Bastion blockade tick marks along arc
        for (let i = 0; i <= 10; i++) {
          const a = -Math.PI * 0.6 + (i / 10) * Math.PI * 1.2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (br - 4), Math.sin(a) * (br - 4));
          ctx.lineTo(Math.cos(a) * (br + 4), Math.sin(a) * (br + 4));
          ctx.strokeStyle = hexA(red, 0.72);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Three-lane illuminated Allied air corridors + cargo plane formations
      const corridors = al.corridors || [];
      const laneGrow = still ? 1 : ease(clamp(pp / 1.5, 0, 1));
      corridors.forEach((cor, idx) => {
        const spts = (cor.pts || []).map((q) => map.project(q[1], q[0]));
        if (spts.length < 2) return;
        const segs = buildScreenSegs(spts, false);

        // Wide translucent flight corridor ribbon
        ctx.save();
        traceSegs(ctx, segs, laneGrow);
        ctx.strokeStyle = hexA(sky, 0.16);
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.stroke();
        // Crisp corridor guide borders
        traceSegs(ctx, segs, laneGrow);
        ctx.strokeStyle = "rgba(250,246,238,0.62)";
        ctx.lineWidth = 3.2;
        ctx.stroke();
        traceSegs(ctx, segs, laneGrow);
        ctx.strokeStyle = hexA(blue, 0.85);
        ctx.lineWidth = 1.55;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = still ? 0 : -pp * 24;
        ctx.stroke();
        ctx.setLineDash([]);

        // Origin airfield marker
        const orig = spts[0];
        ctx.fillStyle = "#faf6ee";
        ctx.beginPath(); ctx.arc(orig.x, orig.y, 4.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = blue; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(orig.x, orig.y, 4.5, 0, TAU); ctx.stroke();
        ctx.fillStyle = blue;
        ctx.beginPath(); ctx.arc(orig.x, orig.y, 2, 0, TAU); ctx.fill();

        // Formation chevrons flowing into Berlin
        if (laneGrow > 0.2) {
          const nPlanes = 3;
          for (let k = 0; k < nPlanes; k++) {
            const t = still ? (0.24 + k * 0.28 + idx * 0.04) % 0.92 : ((pp * 0.145 + k / nPlanes + idx * 0.17) % 1);
            if (t > laneGrow) continue;
            const samp = sampleSegs(segs, t);
            const ang = Math.atan2(samp.dy, samp.dx);
            ctx.save();
            ctx.translate(samp.x, samp.y);
            ctx.rotate(ang);
            this._drawAircraftGlyph(ctx, 0.86, blue, true);
            ctx.restore();
          }
        }
        ctx.restore();
      });

      // West Berlin supply hub: radar sweep + runway crosshair + cargo arrival pulses
      ctx.save();
      ctx.translate(hub.x, hub.y);
      const rad = clamp(map.W * 0.022, 18, 28);
      for (let i = 0; i < 3; i++) {
        const q = still ? (0.2 + i * 0.28) : ((pp * 0.34 + i * 0.33) % 1);
        ctx.beginPath(); ctx.arc(0, 0, 8 + q * 34, 0, TAU);
        ctx.strokeStyle = hexA(gold, 0.56 * (1 - q));
        ctx.lineWidth = 1.3 * (1 - q) + 0.4;
        ctx.stroke();
      }
      // Subtle rotating radar sweep cone
      const swAng = still ? -0.9 : (pp * 1.15) % TAU;
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rad * 1.8);
      rg.addColorStop(0, hexA(blue, 0.22));
      rg.addColorStop(1, hexA(blue, 0));
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rad * 1.8, swAng - 0.55, swAng); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = hexA(blue, 0.55); ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(swAng) * rad * 1.8, Math.sin(swAng) * rad * 1.8); ctx.stroke();

      // Engraved airfield hub ring + cross runways
      ctx.fillStyle = "rgba(250,246,238,0.94)";
      ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = blue; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.stroke();
      ctx.strokeStyle = gold; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "#2b2118"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(6, -1); ctx.moveTo(-2, -6); ctx.lineTo(2, 6); ctx.stroke();
      ctx.restore();
    },

    /* ── 3. Cartographic Nuclear Strike & Shockwave Engine ────── */
    drawAtomic(ctx, map, p) {
      const a = this.atomic;
      if (!a) return;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 9.5 : p;
      const target = map.project(a.lon, a.lat);
      const origLatLon = a.origin || [a.lat - 3.2, a.lon + 7.6];
      const origin = map.project(origLatLon[1], origLatLon[0]);
      const flashAt = 1.8;

      // Dashed high-altitude bomber ingress vector
      const flightProg = still ? 1 : ease(clamp(pp / flashAt, 0, 1));
      const spts = [origin, target];
      const segs = buildScreenSegs(spts, true);
      ctx.save();
      traceSegs(ctx, segs, flightProg);
      ctx.strokeStyle = "rgba(250,246,238,0.58)"; ctx.lineWidth = 3.2; ctx.stroke();
      traceSegs(ctx, segs, flightProg);
      ctx.strokeStyle = "rgba(47,90,120,0.75)";
      ctx.lineWidth = 1.45;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Origin launch dot
      ctx.fillStyle = "#2f5a78";
      ctx.beginPath(); ctx.arc(origin.x, origin.y, 3.2, 0, TAU); ctx.fill();

      // Approaching B-29 bomber (or departing bank after release)
      if (!still && pp < flashAt + 2.8) {
        if (pp < flashAt) {
          const samp = sampleSegs(segs, flightProg);
          const ang = Math.atan2(samp.dy, samp.dx);
          ctx.save(); ctx.translate(samp.x, samp.y); ctx.rotate(ang);
          this._drawBomberGlyph(ctx, 1.05, "#2f4454");
          ctx.restore();
        } else {
          // Sharp banking turn departing northeast/west
          const dt = (pp - flashAt) / 2.8;
          const bx = target.x - dt * 62 - Math.sin(dt * 1.4) * 26;
          const by = target.y - dt * 54 + dt * dt * 16;
          ctx.save();
          ctx.globalAlpha *= (1 - dt * 0.85);
          ctx.translate(bx, by);
          ctx.rotate(-2.35 + dt * 0.45);
          this._drawBomberGlyph(ctx, 0.92, "#2f4454");
          ctx.restore();
        }
      }

      if (pp >= flashAt || still) {
        const since = still ? 6.0 : (pp - flashAt);

        // Restrained local radial thermal flash (no harsh whiteout!)
        if (!still && since < 0.65) {
          const f = clamp(1 - since / 0.65, 0, 1);
          const fg = ctx.createRadialGradient(target.x, target.y, 0, target.x, target.y, Math.max(map.W, map.H) * 0.42);
          fg.addColorStop(0, "rgba(255,248,224," + (0.92 * f) + ")");
          fg.addColorStop(0.28, "rgba(246,188,108," + (0.52 * f) + ")");
          fg.addColorStop(1, "rgba(246,188,108,0)");
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, map.W, map.H);
        }

        const blastScale = clamp(Math.min(map.W, map.H) / 760, 0.72, 1.25);
        const grow = still ? 1 : ease(clamp(since / 2.2, 0, 1));

        ctx.save();
        ctx.translate(target.x, target.y);

        // Leeward semi-transparent fallout / thermal ash contour plume (no brown mushroom cartoon!)
        const plumeAngle = -0.45;
        ctx.save();
        ctx.rotate(plumeAngle);
        for (let i = 0; i < 6; i++) {
          const dist = (14 + i * 24) * blastScale * grow;
          const pr = (22 + i * 16) * blastScale * grow;
          const drift = still ? 0 : Math.sin(pp * 0.7 + i * 1.1) * 3;
          const pg = ctx.createRadialGradient(dist, drift, 0, dist, drift, pr);
          pg.addColorStop(0, "rgba(92,68,54," + ((0.18 - i * 0.022) * grow) + ")");
          pg.addColorStop(0.55, "rgba(138,102,76," + ((0.10 - i * 0.012) * grow) + ")");
          pg.addColorStop(1, "rgba(138,102,76,0)");
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.ellipse(dist, drift, pr * 1.25, pr * 0.78, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();

        // Concentric calibrated overpressure & thermal zones (cartographic contour map)
        const zones = [
          { r: 108 * blastScale, fill: "rgba(168,62,44,0.06)", stroke: "rgba(140,62,46,0.42)", dash: [4, 5] },
          { r: 68 * blastScale, fill: "rgba(196,94,48,0.10)", stroke: "rgba(168,62,44,0.62)", dash: [6, 3] },
          { r: 36 * blastScale, fill: "rgba(218,118,48,0.16)", stroke: "rgba(176,56,36,0.82)", dash: [] },
        ];
        zones.forEach((z) => {
          const zr = z.r * grow;
          ctx.beginPath(); ctx.arc(0, 0, zr, 0, TAU);
          ctx.fillStyle = z.fill; ctx.fill();
          ctx.strokeStyle = z.stroke;
          ctx.lineWidth = 1.15;
          ctx.setLineDash(z.dash);
          ctx.stroke();
          ctx.setLineDash([]);
        });

        // Continuous expanding shockwave pressure rings
        for (let i = 0; i < 3; i++) {
          const q = still ? (0.18 + i * 0.30) : ((since * 0.24 + i * 0.33) % 1);
          const rr = (14 + q * 165) * blastScale;
          ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU);
          ctx.strokeStyle = "rgba(210,92,48," + (0.56 * (1 - q)) + ")";
          ctx.lineWidth = 2.4 * (1 - q) + 0.5;
          ctx.stroke();
        }

        // Azimuth crosshair scale ticks (strategic target plot aesthetic)
        const maxR = 114 * blastScale * grow;
        ctx.strokeStyle = "rgba(116,58,42,0.34)";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(-maxR, 0); ctx.lineTo(-14, 0);
        ctx.moveTo(14, 0); ctx.lineTo(maxR, 0);
        ctx.moveTo(0, -maxR); ctx.lineTo(0, -14);
        ctx.moveTo(0, 14); ctx.lineTo(0, maxR);
        ctx.stroke();
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * TAU;
          const tIn = (i % 4 === 0 ? 100 : 105) * blastScale * grow;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * tIn, Math.sin(ang) * tIn);
          ctx.lineTo(Math.cos(ang) * maxR, Math.sin(ang) * maxR);
          ctx.stroke();
        }

        // Incandescent Ground Zero core
        const corePulse = still ? 0.85 : (0.76 + 0.24 * Math.sin(since * 3.8));
        glow(ctx, 0, 0, 42 * blastScale * corePulse, "#e87834", 0.42);
        glow(ctx, 0, 0, 18 * blastScale * corePulse, "#ffcf72", 0.65);
        ctx.fillStyle = "#fff6de";
        ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#a83e2c"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 8.8, 0, TAU); ctx.stroke();
        ctx.restore();

        // Endgame arc linking atomic strike to Japan's surrender (this.end)
        if (this.end && (still || since > 1.4)) {
          const endPt = map.project(this.end.lon, this.end.lat);
          const arcProg = still ? 1 : ease(clamp((since - 1.4) / 2.2, 0, 1));
          this._drawVectorArrow(ctx, [target, endPt], arcProg, "#3f6278", { dashed: true, dash: [5, 4], width: 1.5, head: 6.5 });
        }
      }
    },

    /* ── 4. Generic Era-Aware Staff-Map Tactical Overlay ──────── */
    drawTacticalEmblem(ctx, map, p) {
      const b = (this.battles && this.battles[0]) || null;
      const at = b || this.stage;
      if (!at) return;
      const pos = map.project(at.lon, at.lat);
      if (pos.x < -80 || pos.x > map.W + 80 || pos.y < -80 || pos.y > map.H + 80) return;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 10 : p;
      const s = this.ev ? this.ev.s : "march";
      const y = (this.ev && this.ev.y) || 0;
      const red = (this.sides[0] && this.sides[0].color) || "#a83e2c";
      const blue = (this.sides[1] && this.sides[1].color) || "#2f5a78";
      const gold = "#b8872f";
      const act1 = still ? 1 : ease(clamp(pp / 2.4, 0, 1));
      const act2 = still ? 1 : ease(clamp((pp - 1.6) / 2.8, 0, 1));
      const R = clamp(Math.min(map.W, map.H) * 0.085, 52, 84);
      const rot = (hash((this.ev && this.ev.id) || "tac") - 0.5) * 1.1;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(rot);

      // Subtle tactical perimeter compass ring
      ctx.strokeStyle = "rgba(116,88,56,0.28)";
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);

      if (s === "air" || y >= 1946) {
        // Modern air-strike / radar interdiction overlay
        const sw = still ? 0.5 : (pp * 0.9) % TAU;
        ctx.strokeStyle = hexA(blue, 0.45); ctx.lineWidth = 1.15;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.72, sw, sw + Math.PI * 0.75); ctx.stroke();
        this._drawVectorArrow(ctx, [{ x: -R, y: -R * 0.45 }, { x: -R * 0.15, y: -R * 0.1 }], act1, red, { dashed: true, head: 7.5, width: 1.9 });
        this._drawVectorArrow(ctx, [{ x: -R * 0.9, y: R * 0.5 }, { x: -R * 0.08, y: R * 0.12 }], act2, blue, { dashed: true, head: 7, width: 1.7 });
        this._drawCorpsCounter(ctx, "air", -R * 0.55, -R * 0.34, 1.0, red);
        this._drawCorpsCounter(ctx, "armor", R * 0.38, 0, 1.0, blue);
      } else if (s === "naval" || s === "ship" || this.style === "greek-naval") {
        // Opposing curved fleet lines + top-down vessel silhouettes
        this._drawVectorArrow(ctx, [{ x: -R, y: -R * 0.45 }, { x: -R * 0.1, y: -R * 0.16 }, { x: R * 0.78, y: -R * 0.36 }], act1, red, { dashed: true, dash: [6, 3], head: 7.5 });
        this._drawVectorArrow(ctx, [{ x: R, y: R * 0.42 }, { x: R * 0.1, y: R * 0.16 }, { x: -R * 0.78, y: R * 0.36 }], act2, blue, { dashed: true, dash: [6, 3], head: 7.5 });
        this._drawCorpsCounter(ctx, "infantry", -R * 0.25, -R * 0.22, 0.92, red);
        this._drawCorpsCounter(ctx, "infantry", R * 0.25, R * 0.22, 0.92, blue);
      } else if (s === "trench") {
        // Facing sawtooth trench lines + artillery impact pulses
        for (const [tx, col] of [[-R * 0.42, red], [R * 0.42, blue]]) {
          ctx.beginPath();
          for (let i = -3; i <= 3; i++) {
            const xx = tx + (i % 2 === 0 ? -4 : 4), yy = i * (R * 0.21);
            if (i === -3) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
          }
          ctx.strokeStyle = col; ctx.lineWidth = 2.0; ctx.stroke();
        }
        this._drawVectorArrow(ctx, [{ x: -R * 0.3, y: -R * 0.16 }, { x: R * 0.16, y: -R * 0.14 }], act1, red, { head: 6.5, width: 1.7 });
        this._drawCorpsCounter(ctx, "artillery", -R * 0.65, 0, 0.95, red);
        this._drawCorpsCounter(ctx, "infantry", R * 0.65, 0, 0.95, blue);
      } else if (this.mode === "march") {
        // Strategic migration / march route arrow + pennant counter
        this._drawVectorArrow(ctx, [{ x: -R * 0.95, y: R * 0.25 }, { x: 0, y: -R * 0.18 }, { x: R * 0.85, y: -R * 0.05 }], act1, gold, { head: 8.5, width: 2.3 });
        this._drawCorpsCounter(ctx, "infantry", -R * 0.2, -R * 0.05, 0.95, red);
      } else {
        // Classic/early-modern staff-map pincer or double-line battle diagram
        const isCav = s === "cavalry" || s === "chariot" || this.style === "cn-cavalry";
        this._drawVectorArrow(ctx, [{ x: -R * 0.95, y: -R * 0.38 }, { x: -R * 0.1, y: -R * 0.56 }, { x: R * 0.45, y: -R * 0.14 }], act1, red, { head: 7.5, width: 2.0 });
        this._drawVectorArrow(ctx, [{ x: -R * 0.95, y: R * 0.38 }, { x: -R * 0.1, y: R * 0.56 }, { x: R * 0.45, y: R * 0.14 }], act1, isCav ? gold : red, { head: 7.5, width: 2.0 });
        if (act2 > 0.1) this._drawVectorArrow(ctx, [{ x: R * 0.35, y: 0 }, { x: -R * 0.18, y: 0 }], act2, blue, { dashed: true, head: 6.5, width: 1.6 });
        this._drawCorpsCounter(ctx, isCav ? "cavalry" : (y >= 1500 ? "artillery" : "infantry"), -R * 0.62, 0, 1.0, red);
        this._drawCorpsCounter(ctx, "infantry", R * 0.32, 0, 1.0, blue);
      }

      // Central engagement pulse dot
      const pulse = still ? 0.5 : (pp * 0.45) % 1;
      ctx.strokeStyle = hexA(red, 0.52 * (1 - pulse)); ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(0, 0, 5 + pulse * 18, 0, TAU); ctx.stroke();
      ctx.restore();
    },

    /* ── 5. Cartographic Overlays (City / Monument / Craft / Rev / Civic / Rocket / Digital) ── */
    drawEraOverlay(ctx, map, p) {
      const obj = this.craft || this.city || this.monument || this.revolution || this.stage;
      if (!obj) return;
      const lat = obj.lat != null ? obj.lat : this.ev.lat;
      const lon = obj.lon != null ? obj.lon : this.ev.lon;
      const pos = map.project(lon, lat);
      if (pos.x < -80 || pos.x > map.W + 80 || pos.y < -80 || pos.y > map.H + 80) return;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 8.5 : p;
      const pulse = still ? 0.65 : (0.5 + 0.5 * Math.sin(pp * 1.6));
      const s = (this.ev && this.ev.s) || "";
      const ink = "rgba(74,54,36,0.72)", gold = "#b8872f", red = "#a83e2c", blue = "#2f5a78", teal = "#3f7a83", violet = "#5c4f8a";

      ctx.save();
      ctx.translate(pos.x, pos.y);

      if (s === "rocket") {
        // Parabolic launch trajectory + telemetry rings + rocket silhouette
        glow(ctx, 0, 0, 44, blue, 0.16);
        for (let i = 0; i < 3; i++) {
          const q = still ? (0.2 + i * 0.28) : ((pp * 0.28 + i * 0.33) % 1);
          ctx.beginPath(); ctx.arc(0, 0, 10 + q * 48, 0, TAU);
          ctx.strokeStyle = hexA(blue, 0.48 * (1 - q)); ctx.lineWidth = 1.05; ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(-4, 4); ctx.quadraticCurveTo(32, -34, 86, -78);
        ctx.strokeStyle = hexA(gold, 0.85); ctx.lineWidth = 1.7; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        const t = still ? 0.72 : (pp * 0.18) % 1;
        const rx = (1 - t) * (1 - t) * -4 + 2 * (1 - t) * t * 32 + t * t * 86;
        const ry = (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * -34 + t * t * -78;
        ctx.fillStyle = red; ctx.beginPath(); ctx.arc(rx, ry, 3.8, 0, TAU); ctx.fill();
        ctx.fillStyle = "#faf6ee"; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = blue; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.stroke();
      } else if (s === "digital") {
        // Fiber-optic constellation mesh radiating outward with pulsing nodes
        glow(ctx, 0, 0, 52, violet, 0.16);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.2;
          const r = 34 + (i % 2) * 18;
          const nx = Math.cos(a) * r, ny = Math.sin(a) * r;
          ctx.strokeStyle = hexA(violet, 0.42); ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(nx, ny); ctx.stroke();
          const pkt = still ? 0.55 : ((pp * 0.4 + i * 0.13) % 1);
          ctx.fillStyle = hexA(gold, 0.88);
          ctx.beginPath(); ctx.arc(nx * pkt, ny * pkt, 1.8, 0, TAU); ctx.fill();
          ctx.fillStyle = "#faf6ee"; ctx.beginPath(); ctx.arc(nx, ny, 3.0, 0, TAU); ctx.fill();
          ctx.strokeStyle = violet; ctx.lineWidth = 1.1; ctx.stroke();
        }
        ctx.fillStyle = violet; ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, TAU); ctx.fill();
      } else if (this.mode === "revolution" || this.mode === "civic") {
        // Radiating civic shockwave rings + compass pennant ribbon (zero stick crowd!)
        glow(ctx, 0, 0, 52, red, 0.18 + pulse * 0.06);
        for (let i = 0; i < 3; i++) {
          const q = still ? (0.18 + i * 0.28) : ((pp * 0.30 + i * 0.33) % 1);
          ctx.beginPath(); ctx.arc(0, 0, 12 + q * 54, 0, TAU);
          ctx.strokeStyle = hexA(red, 0.52 * (1 - q)); ctx.lineWidth = 1.4 * (1 - q) + 0.4; ctx.stroke();
        }
        ctx.strokeStyle = hexA(gold, 0.72); ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.stroke();
        // Heraldic rosette
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + (still ? 0 : pp * 0.12);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
          ctx.lineTo(Math.cos(a + 0.35) * 6, Math.sin(a + 0.35) * 6);
          ctx.lineTo(Math.cos(a - 0.35) * 6, Math.sin(a - 0.35) * 6);
          ctx.closePath();
          ctx.fillStyle = i % 2 === 0 ? hexA(red, 0.85) : hexA(gold, 0.85); ctx.fill();
        }
        ctx.fillStyle = "#faf6ee"; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, TAU); ctx.fill();
      } else if (this.mode === "monument") {
        // Museum-grade architectural top-down blueprint plan (zero box houses!)
        glow(ctx, 0, 0, 50, gold, 0.18);
        ctx.strokeStyle = hexA(gold, 0.58); ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.arc(0, 0, 32, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.stroke();
        // Axial cardinal survey lines
        ctx.strokeStyle = hexA(ink, 0.35); ctx.lineWidth = 0.75;
        ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, 0); ctx.moveTo(0, -40); ctx.lineTo(0, 40); ctx.stroke();
        // Stepped octagonal blueprint plan
        ctx.save();
        for (const [r, fill] of [[18, "rgba(218,194,148,0.42)"], [11, "rgba(244,230,198,0.68)"], [5, hexA(gold, 0.88)]]) {
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + Math.PI / 8;
            if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
          ctx.strokeStyle = ink; ctx.lineWidth = 0.8; ctx.stroke();
        }
        ctx.restore();
      } else if (this.mode === "city") {
        // Top-down cartographic urban radial grid rosette (Anno/Civ atlas feel)
        glow(ctx, 0, 0, 50, gold, 0.16);
        for (const r of [14, 24, 34]) {
          ctx.strokeStyle = r === 34 ? hexA(ink, 0.45) : hexA(gold, 0.55);
          ctx.lineWidth = r === 34 ? 1.1 : 0.9;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          ctx.strokeStyle = hexA(ink, 0.34); ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38); ctx.stroke();
        }
        ctx.fillStyle = "#faf6ee"; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = red; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, TAU); ctx.stroke();
      } else {
        // Craft / Treaty / Printing / Script: wax seal pulse + diffusion rings
        glow(ctx, 0, 0, 48, gold, 0.18);
        for (let i = 0; i < 3; i++) {
          const q = still ? (0.22 + i * 0.25) : ((pp * 0.25 + i * 0.33) % 1);
          ctx.beginPath(); ctx.arc(0, 0, 12 + q * 46, 0, TAU);
          ctx.strokeStyle = hexA(gold, 0.50 * (1 - q)); ctx.lineWidth = 1.1; ctx.stroke();
        }
        // Scalloped wax seal
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          const r = i % 2 === 0 ? 14.5 : 12.2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fillStyle = hexA(red, 0.88); ctx.fill();
        ctx.strokeStyle = "#faf6ee"; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.strokeStyle = hexA(gold, 0.9); ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(0, 0, 8.2, 0, TAU); ctx.stroke();
      }
      ctx.restore();

      // Radiating link arcs for connected cities/treaties
      if (this.ev && this.ev.link && this.ev.link.length) {
        const col = this.mode === "city" ? teal : s === "digital" ? violet : gold;
        this.ev.link.slice(0, 5).forEach((l, i) => {
          const dst = map.project(l[1], l[0]);
          const prog = still ? 1 : ease(clamp((pp - 0.5 - i * 0.2) / 1.8, 0, 1));
          this._drawVectorArrow(ctx, [pos, dst], prog, hexA(col, 0.62), { dashed: true, dash: [3, 4], width: 1.25, head: 5.0 });
        });
      }
    },

    drawCountryCompass(ctx, map, p) {
      const st = this.stagePos(map);
      if (!st) return;
      const s = clamp(this.iconScale(map) * 0.46, 0.85, 1.35);
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.scale(s, s);
      glow(ctx, 0, 0, 46, "#b98a3e", 0.14);
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU);
      ctx.strokeStyle = "rgba(140,108,66,0.34)"; ctx.lineWidth = 0.9;
      ctx.setLineDash([3, 4]); ctx.lineDashOffset = -p * 5; ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU);
      ctx.strokeStyle = "rgba(168,62,40,0.32)"; ctx.lineWidth = 0.8; ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(2.4, -4); ctx.lineTo(0, 0); ctx.lineTo(-2.4, -4); ctx.closePath();
        ctx.fillStyle = i === 0 ? "rgba(168,62,40,0.72)" : "rgba(140,108,66,0.45)"; ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    },

    /* ── 6. Refined Nautical Harbour Rose (Trade / Voyage) ────── */
    drawPortBadge(ctx, map, p) {
      const st = this.stagePos(map);
      if (!st) return;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 6 : p;
      const gold = "#b8872f", sea = "#3f7a83";
      ctx.save();
      ctx.translate(st.x, st.y);
      glow(ctx, 0, 0, 48, gold, 0.16);
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, TAU);
      ctx.strokeStyle = hexA(sea, 0.45); ctx.lineWidth = 1.0;
      ctx.setLineDash([3, 4]); ctx.lineDashOffset = still ? 0 : -pp * 6; ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU);
      ctx.strokeStyle = hexA(gold, 0.65); ctx.lineWidth = 0.9; ctx.stroke();
      for (let i = 0; i < 8; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 4);
        const len = i % 2 === 0 ? 18 : 11;
        ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(2.6, -4); ctx.lineTo(0, 0); ctx.lineTo(-2.6, -4); ctx.closePath();
        ctx.fillStyle = i === 0 ? "#a83e2c" : i % 2 === 0 ? gold : sea; ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#faf6ee"; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, TAU); ctx.fill();
      ctx.restore();
    },

    /* ── 7. Cartographic Hazard Maps (Disaster / Volcano / Plague) ── */
    drawDisaster(ctx, map, p) {
      const d = this.disaster;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 7.5 : p;
      const epic = d ? map.project(d.lon, d.lat) : null;
      const col = this.style === "wave" ? "#3f7a83" : "#a83e2c";
      if (epic) {
        for (let i = 0; i < 4; i++) {
          const q = still ? (0.16 + i * 0.22) : ((pp * 0.18 + i * 0.25) % 1);
          ctx.beginPath();
          ctx.arc(epic.x, epic.y, 10 + q * Math.max(map.W, map.H) * 0.22, 0, TAU);
          ctx.strokeStyle = hexA(col, 0.42 * (1 - q));
          ctx.lineWidth = 1.6 * (1 - q) + 0.4;
          ctx.stroke();
        }
        glow(ctx, epic.x, epic.y, 70, col, 0.18);
      }
      for (const b of this.battles) {
        const pos = map.project(b.lon, b.lat);
        const k = b.kind || "outbreak";
        const bcol = k === "wave" ? "#3f7a83" : "#a83e2c";
        for (let i = 0; i < 2; i++) {
          const q = still ? (0.3 + i * 0.35) : ((pp * 0.28 + i * 0.5 + hash(b.name ? b.name[1] : "x")) % 1);
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 6 + q * 48, 0, TAU);
          ctx.strokeStyle = hexA(bcol, 0.34 * (1 - q));
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(pos.x, pos.y, 3.2, 0, TAU); ctx.fillStyle = hexA(bcol, 0.9); ctx.fill();
      }
    },

    drawDisasterEmblem(ctx, map, p) {
      const d = this.disaster;
      if (!d) return;
      const pos = map.project(d.lon, d.lat);
      if (pos.x < -80 || pos.x > map.W + 80 || pos.y < -80 || pos.y > map.H + 80) return;
      const still = this.reduceMotion || !!this.still;
      const pp = still ? 7.5 : p;
      const title = ((this.ev && this.ev.t && (this.ev.t[0] + " " + this.ev.t[1])) || "").toLowerCase();
      const volcano = /火山|喷发|erupt|volcan/.test(title);
      const plague = this.style === "plague";
      ctx.save(); ctx.translate(pos.x, pos.y);
      if (volcano) {
        // Wind-blown volcanic ash contour plume wedge + incandescent crater dot
        ctx.save(); ctx.rotate(-0.55);
        for (let i = 0; i < 5; i++) {
          const dist = 12 + i * 20;
          const r = 14 + i * 11;
          const pg = ctx.createRadialGradient(dist, 0, 0, dist, 0, r);
          pg.addColorStop(0, "rgba(96,82,72," + (0.22 - i * 0.032) + ")");
          pg.addColorStop(1, "rgba(96,82,72,0)");
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.ellipse(dist, 0, r * 1.2, r * 0.72, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
        glow(ctx, 0, 0, 22, "#d86430", 0.42);
        ctx.fillStyle = "#d86430"; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#faf6ee"; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (plague) {
        // Contagion quarantine dashed contour + radiating vector arcs
        for (const r of [16, 28, 42]) {
          ctx.strokeStyle = "rgba(126,56,48," + (0.58 - r * 0.008) + ")";
          ctx.lineWidth = 1.1; ctx.setLineDash([4, 4]); ctx.lineDashOffset = still ? 0 : -pp * 6;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = "#8a3630"; ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, TAU); ctx.fill();
      } else {
        // Seismic fault-line contour vectors + epicenter crosshair
        ctx.strokeStyle = "rgba(138,54,48,0.68)"; ctx.lineWidth = 1.25;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + 0.25;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
          ctx.lineTo(Math.cos(a + 0.14) * 20, Math.sin(a + 0.14) * 20);
          ctx.lineTo(Math.cos(a - 0.04) * 38, Math.sin(a - 0.04) * 38);
          ctx.stroke();
        }
        ctx.fillStyle = "#a83e2c"; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#faf6ee"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.restore();
    },

    drawEnd(ctx, map, p) {
      if (!this.end) return;
      const pos = map.project(this.end.lon, this.end.lat);
      if (pos.x < -40 || pos.x > map.W + 40 || pos.y < -40 || pos.y > map.H + 40) return;
      const pulse = this.reduceMotion || this.still ? 0.65 : (0.6 + 0.4 * Math.sin(p * 2));
      ctx.beginPath(); ctx.arc(pos.x, pos.y, 9 + pulse * 4, 0, TAU);
      ctx.strokeStyle = "rgba(63,98,120," + (0.6 * pulse) + ")";
      ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(pos.x, pos.y, 3.2, 0, TAU);
      ctx.fillStyle = "#3f6278"; ctx.fill();
    },

    /* ── 8. Deduplicated Cartographic Labels (zero double chips!) ── */
    drawLabels(ctx, map, p) {
      const placed = [];
      const seenLabels = new Set();
      const normKey = (text) => String(text || "")
        .replace(/\s*[·•—-]\s*\d{3,4}(?:[.\-/–—]\d{1,4})*.*$/, "")
        .replace(/[\s·•.,;:!?()（）「」]/g, "")
        .toLowerCase();
      const evKey = this.ev ? normKey(evTitleLocal(this.ev)) : "";

      const chip = (lat, lon, text, color, dx, dy, size, allowEventKey) => {
        const clean = String(text || "").replace(/\s+/g, " ").trim();
        const key = normKey(clean);
        if (!clean || !key || seenLabels.has(key)) return;
        if (!allowEventKey && evKey && key === evKey) return;
        seenLabels.add(key);
        const pos = map.project(lon, lat);
        if (pos.x < 24 || pos.x > map.W - Math.max(24, (map.reservedRight || 0) + 12) || pos.y < 24 || pos.y > map.H - 24) return;
        size = size || 9.5;
        ctx.font = "500 " + size + "px " + (this.lang === "zh" ? "'PingFang SC','Noto Sans SC',sans-serif" : "Georgia,serif");
        const w = ctx.measureText(clean).width;
        const x = pos.x + (dx || 0), y = pos.y + (dy || 0);
        const r = [x - w / 2 - 5, y - size - 2, x + w / 2 + 5, y + 3];
        for (const q of placed) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) return;
        placed.push(r);
        ctx.fillStyle = "rgba(250,246,238,0.92)";
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 3); ctx.fill(); }
        else ctx.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
        ctx.strokeStyle = hexA(color || "#8a6a3f", 0.50); ctx.lineWidth = 0.85; ctx.stroke();
        ctx.fillStyle = "rgba(44,34,24,0.92)";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(clean, x, (r[1] + r[3]) / 2);
      };

      if (this.mode === "airlift" && this.airlift) {
        const al = this.airlift;
        const hubTxt = (al.hubLabel ? nameOf(al.hubLabel) : evTitleLocal(this.ev)) + (al.date ? " · " + al.date : "");
        chip(al.hub[0], al.hub[1], hubTxt, "#2f5a78", 54, -26, 9.5, true);
        (al.corridors || []).forEach((cor, i) => {
          if (!cor.label || !cor.pts || !cor.pts.length) return;
          const orig = cor.pts[0];
          const dx = i === 0 ? -52 : i === 1 ? -58 : -44;
          const dy = i === 0 ? -18 : i === 1 ? 2 : 20;
          chip(orig[0], orig[1], nameOf(cor.label), "#2f5a78", dx, dy, 9);
        });
        return;
      }

      if (this.hero && this.mode !== "atomic") {
        const ev = this.ev;
        chip(ev.lat, ev.lon, evTitleLocal(ev), "#a83e2c", 0, 54, 10, true);
        for (const front of this.fronts) {
          if (!front.label || !front.pts) continue;
          const q = pointAt(front.pts, 0.5);
          chip(q[0], q[1], nameOf(front.label), this.sideColor(front.side), 0, -14, 9.5);
        }
        for (const route of this.routes) {
          if (!route.label || !route.pts) continue;
          if (route.dur && !this.reduceMotion && p < (route.delay || 0) + 0.6) continue;
          const q = pointAt(route.pts, 0.5);
          chip(q[0], q[1], nameOf(route.label), route.color || "#b98a34", 0, -12, 9.5);
        }
        if (this.end && this.end.label) {
          chip(this.end.lat, this.end.lon, nameOf(this.end.label) + " · " + this.end.year, "#3f6278", 0, 18, 9);
        }
        return;
      }

      if (!["founding", "craft", "city", "monument", "revolution", "civic", "airlift"].includes(this.mode)) {
        for (const side of this.sides) {
          if (!side.members || !side.members.length) continue;
          const f = this.byIso && this.byIso[side.members[0]];
          if (!f || f.properties.lx == null) continue;
          chip(f.properties.ly, f.properties.lx, nameOf(side.name), side.color, 0, -28, 10);
        }
      }
      for (const front of this.fronts) {
        if (!front.label || !front.pts) continue;
        const q = pointAt(front.pts, 0.5);
        chip(q[0], q[1], nameOf(front.label), this.sideColor(front.side), 0, -14, 9.5);
      }
      for (const route of this.routes) {
        if (!route.label || !route.pts) continue;
        if (route.dur && !this.reduceMotion && p < (route.delay || 0) + 0.6) continue;
        const q = pointAt(route.pts, 0.5);
        chip(q[0], q[1], nameOf(route.label), route.color || "#b98a34", 0, -12, 9.5);
      }
      if (this.mode !== "civic") {
        for (const b of this.battles.slice(0, 8)) {
          if (!b.name) continue;
          chip(b.lat, b.lon, nameOf(b.name), this.sideColor(b.side), 0, 18, 8.5, true);
        }
      }
      if (this.end && this.end.label) {
        chip(this.end.lat, this.end.lon, nameOf(this.end.label) + " · " + this.end.year, "#3f6278", 0, 22, 9);
      }
      if (this.atomic && this.atomic.city) {
        chip(this.atomic.lat, this.atomic.lon, nameOf(this.atomic.city) + " · " + this.atomic.date, "#a83e2c", 0, -34, 9.5, true);
      }
      if (this.founding && this.founding.label) {
        chip(this.founding.lat, this.founding.lon, nameOf(this.founding.label) + " · " + this.founding.date, "#9e6b24", 0, -38, 9.5, true);
      }
      if (this.mode === "civic" && this.ev) {
        chip(this.ev.lat, this.ev.lon, evTitleLocal(this.ev) + " · " + this.ev.y, "#2f5a78", 0, 48, 9.5, true);
      }
      if (this.craft && this.craft.label) chip(this.craft.lat, this.craft.lon, nameOf(this.craft.label) + " · " + this.craft.date, "#a83e2c", 0, -34, 9.5, true);
      if (this.city && this.city.label) chip(this.city.lat, this.city.lon, nameOf(this.city.label) + " · " + this.city.date, "#a83e2c", 0, -44, 9.5, true);
      if (this.monument && this.monument.label) chip(this.monument.lat, this.monument.lon, nameOf(this.monument.label) + " · " + this.monument.date, "#9e6b24", 0, -44, 9.5, true);
      if (this.revolution && this.revolution.label) chip(this.revolution.lat, this.revolution.lon, nameOf(this.revolution.label) + " · " + this.revolution.date, "#a83e2c", 0, -40, 9.5, true);
    },
  });

  function glow(ctx, x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(color, a));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  // expose for the app
  window.MapTheatre = T;
})();
