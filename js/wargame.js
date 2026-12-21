/* ═══════════════════════════════════════════════════════════
   寰宇时序 · Staff-Map Wargaming & Global War Sync (M4)
   8 era/region combat doctrines, 3-act campaign choreography,
   and WWI / WWII global multi-theatre synchronization.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < (str || "").length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) / 4294967295;
  }

  const DOCTRINES = {
    ancient_phalanx: { zh: "古代方阵会战", en: "Phalanx & Chariot", es: "Falange y carros", fr: "Phalange et chars", ar: "التشكيل الكلاسيكي" },
    steppe_envelopment: { zh: "骑兵大纵深包抄", en: "Cavalry Envelopment", es: "Cerco de caballería", fr: "Enveloppement", ar: "تطويق الفرسان" },
    siege_fortress: { zh: "筑垒围城攻坚", en: "Siege & Fortress", es: "Asedio y fortaleza", fr: "Siège et forteresse", ar: "الحصار والتحصين" },
    naval_broadside: { zh: "舰队海空对决", en: "Naval Broadside", es: "Combate naval", fr: "Bataille navale", ar: "معركة بحرية" },
    musket_line: { zh: "线列火枪齐射", en: "Line & Musket Volley", es: "Línea de mosquetes", fr: "Ligne et mousquet", ar: "تشكيل المسكيت" },
    trench_attrition: { zh: "战壕阵地拉锯", en: "Trench Attrition", es: "Guerra de trincheras", fr: "Guerre de tranchées", ar: "حرب الخنادق" },
    mechanized_combined: { zh: "机械化协同突击", en: "Combined Arms Blitz", es: "Guerra mecanizada", fr: "Assaut mécanisé", ar: "هجوم ميكانيكي" },
    modern_asymmetric: { zh: "现代态势与防空", en: "Modern Corridor", es: "Frente moderno", fr: "Front moderne", ar: "جبهة حديثة" },
    atomic_endgame: { zh: "核时代降临", en: "Atomic Endgame", es: "Era atómica", fr: "Ère atomique", ar: "العصر الذري" },
  };

  const WW_FALLBACK = {
    ww1: {
      name: { zh: "一战 · 全球战局", en: "WWI · Global Fronts", es: "PGM · Frentes", fr: "1re GM · Fronts", ar: "الحرب العالمية ١" },
      center: [46, 18], zoom: 2.05,
      events: ["assassination-at-sarajevo", "world-war-i", "gallipoli", "battle-of-verdun"],
    },
    ww2: {
      name: { zh: "二战 · 全球战局", en: "WWII · Global Fronts", es: "SGM · Frentes", fr: "2e GM · Fronts", ar: "الحرب العالمية ٢" },
      center: [28, 72], zoom: 1.24,
      events: [
        "mukden-incident", "second-italo-ethiopian-war", "spanish-civil-war", "marco-polo-bridge-incident",
        "battle-of-shanghai", "battle-of-taierzhuang", "battle-of-wuhan", "world-war-ii-begins",
        "dunkirk", "battle-of-britain", "hundred-regiments-offensive", "operation-barbarossa",
        "siege-of-leningrad", "pearl-harbor", "battle-of-midway", "battle-of-stalingrad",
        "guadalcanal", "second-battle-of-el-alamein", "d-day", "hiroshima", "nagasaki",
        "soviet-declaration-of-war-on-japan", "end-of-world-war-ii",
      ],
    },
  };

  function buildSegs(spts) {
    const segs = [];
    for (let i = 0; i < spts.length - 1; i++) {
      const a = spts[i], b = spts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const k = Math.min(28, len * 0.14) * (i % 2 === 0 ? 1 : -1);
      segs.push({ a, cp: { x: mx - (dy / len) * k, y: my + (dx / len) * k }, b, len });
    }
    return segs;
  }

  function quadAt(a, cp, b, t) {
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * cp.x + t * t * b.x, y: u * u * a.y + 2 * u * t * cp.y + t * t * b.y };
  }

  function traceSegs(ctx, segs, prog) {
    if (!segs.length || prog <= 0.005) return null;
    const total = segs.reduce((s, q) => s + q.len, 0) || 1;
    let rem = total * clamp(prog, 0, 1), tip = segs[0].a, tan = { dx: 1, dy: 0 };
    ctx.beginPath();
    ctx.moveTo(segs[0].a.x, segs[0].a.y);
    for (const s of segs) {
      if (rem <= 0) break;
      if (rem >= s.len) {
        ctx.quadraticCurveTo(s.cp.x, s.cp.y, s.b.x, s.b.y);
        rem -= s.len;
        tip = s.b;
        tan = { dx: s.b.x - s.cp.x, dy: s.b.y - s.cp.y };
      } else {
        const t = rem / s.len;
        const p1 = { x: s.a.x + (s.cp.x - s.a.x) * t, y: s.a.y + (s.cp.y - s.a.y) * t };
        const end = quadAt(s.a, s.cp, s.b, t);
        ctx.quadraticCurveTo(p1.x, p1.y, end.x, end.y);
        tip = end;
        tan = { dx: end.x - p1.x, dy: end.y - p1.y };
        rem = 0;
      }
    }
    return { x: tip.x, y: tip.y, ang: Math.atan2(tan.dy, tan.dx) };
  }

  function drawSpearhead(ctx, x, y, ang, size, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(size * 0.55, 0);
    ctx.lineTo(-size * 0.95, -size * 0.52);
    ctx.lineTo(-size * 0.55, 0);
    ctx.lineTo(-size * 0.95, size * 0.52);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = "#faf6ee";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  function drawStaffArrow(ctx, spts, prog, col, opts) {
    if (spts.length < 2 || prog <= 0.01) return null;
    opts = opts || {};
    const segs = buildSegs(spts);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const tip = traceSegs(ctx, segs, prog);
    // Ink halo under-stroke for cartographic lift
    ctx.strokeStyle = "rgba(250,246,238,0.65)";
    ctx.lineWidth = opts.air ? 3.4 : 4.6;
    ctx.setLineDash([]);
    ctx.stroke();

    traceSegs(ctx, segs, prog);
    ctx.strokeStyle = col;
    ctx.lineWidth = opts.width || (opts.air ? 1.5 : 2.3);
    if (opts.dashed) ctx.setLineDash([5, 4]);
    else if (opts.naval) ctx.setLineDash([7, 3]);
    else if (opts.air) ctx.setLineDash([2.5, 3.5]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (tip) drawSpearhead(ctx, tip.x, tip.y, tip.ang, opts.head || 8.5, col);
    ctx.restore();
    return tip;
  }

  function drawDefenseLine(ctx, spts, doc, col, pulse) {
    if (spts.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (doc === "trench_attrition") {
      // Sawtooth staff-map trench trace + crossed wire ticks
      ctx.beginPath();
      ctx.moveTo(spts[0].x, spts[0].y);
      for (let i = 0; i < spts.length - 1; i++) {
        const a = spts[i], b = spts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const steps = Math.max(4, Math.floor(len / 9));
        for (let j = 1; j <= steps; j++) {
          const t = j / steps;
          const off = (j % 2 === 0 ? 1 : -1) * (3 + pulse * 1.1);
          ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
        }
      }
      ctx.strokeStyle = "rgba(250,246,238,0.6)";
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.65;
      ctx.stroke();
    } else if (doc === "siege_fortress") {
      // Bastion line with crenel square studs
      ctx.beginPath();
      spts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = col;
      spts.forEach((p) => { ctx.fillRect(p.x - 3, p.y - 3, 6, 6); });
    } else {
      ctx.beginPath();
      spts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.strokeStyle = "rgba(250,246,238,0.6)";
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      // End serif brackets
      for (let i = 0; i < spts.length; i++) {
        if (i > 0 && i < spts.length - 1) continue;
        const p = spts[i], q = i === 0 ? spts[1] : spts[i - 1];
        const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(a) * 4.5, p.y - Math.sin(a) * 4.5);
        ctx.lineTo(p.x + Math.cos(a) * 4.5, p.y + Math.sin(a) * 4.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function unwrapProj(map, lat, lon, refLon) {
    let xLon = lon;
    if (isFinite(refLon)) {
      while (xLon - refLon > 180) xLon -= 360;
      while (xLon - refLon < -180) xLon += 360;
    }
    return map.project(xLon, lat);
  }

  const W = (window.AtlasWargame = {
    api: null,
    ver: "",
    campaigns: {},
    globalWars: WW_FALLBACK,
    loaded: false,
    loading: false,
    activeEv: null,
    doctrine: null,
    globalMode: false,
    globalWarId: null,
    linkedTheatres: [],
    _hits: [],
    _bound: false,

    setVersion(v) { this.ver = v || ""; },
    hasCampaign(ev) { return !!(ev && this.campaigns && this.campaigns[ev.id]); },

    init(api) {
      this.api = api;
      this.bindUI();
      this.syncUI();
    },

    ensureData() {
      if (this.loaded || this.loading) return;
      this.loading = true;
      fetch("data/campaigns.json" + (this.ver ? "?v=" + this.ver : ""))
        .then((r) => { if (!r.ok) throw new Error("campaigns " + r.status); return r.json(); })
        .then((d) => {
          this.campaigns = d.campaigns || {};
          this.globalWars = d.globalWars || WW_FALLBACK;
          this.loaded = true;
          this.loading = false;
          if (this.activeEv) {
            this._refreshContext(this.activeEv);
            if (this.api && this.api.map) this.api.map.wakeFX();
          }
        })
        .catch(() => { this.loading = false; });
    },

    classifyDoctrine(ev, camp) {
      if (camp && camp.doctrine) return camp.doctrine;
      if (!ev) return "ancient_phalanx";
      const y = ev.y || 0;
      if (y >= 1946) return "modern_asymmetric";
      if (y >= 1931 && y <= 1945) return ev.s === "naval" ? "naval_broadside" : ev.s === "siege" ? "siege_fortress" : "mechanized_combined";
      if (y >= 1914 && y <= 1918) return ev.s === "naval" ? "naval_broadside" : "trench_attrition";
      if (ev.s === "naval") return "naval_broadside";
      if (ev.s === "siege") return "siege_fortress";
      if (ev.s === "cavalry" || ev.rg === "ca" || (ev.rg === "ea" && y < 1600)) return "steppe_envelopment";
      if (y >= 1500) return "musket_line";
      return "ancient_phalanx";
    },

    _findGlobalWar(ev) {
      if (!ev) return null;
      const camp = this.campaigns[ev.id];
      if (camp && camp.globalWar && this.globalWars[camp.globalWar]) return camp.globalWar;
      for (const gwId in this.globalWars) {
        const gw = this.globalWars[gwId];
        if (gw && Array.isArray(gw.events) && gw.events.indexOf(ev.id) >= 0) return gwId;
      }
      return null;
    },

    _computeLinkedTheatres(ev, gwId) {
      if (!ev || !gwId || !this.api) return [];
      const gw = this.globalWars[gwId];
      if (!gw || !gw.events) return [];
      const peers = gw.events.map((id) => this.api.byId[id]).filter((e) => e && e.id !== ev.id);
      const near = gwId === "ww1" ? peers : peers.filter((e) => Math.abs(e.y - ev.y) <= 2);
      const pool = near.length >= 3 ? near : peers;
      pool.sort((a, b) => Math.abs(a.y - ev.y) - Math.abs(b.y - ev.y) || ((b.f ? 1 : 0) - (a.f ? 1 : 0)));
      const out = [], seenRg = new Set();
      seenRg.add(ev.rg);
      // Pass 1: diversify across continents/regions first
      for (const p of pool) {
        if (seenRg.has(p.rg)) continue;
        seenRg.add(p.rg);
        out.push(p);
        if (out.length >= 6) return out;
      }
      // Pass 2: fill up to 6 key contemporaneous theatres
      for (const p of pool) {
        if (out.indexOf(p) >= 0) continue;
        out.push(p);
        if (out.length >= 6) break;
      }
      return out;
    },

    _refreshContext(ev) {
      const camp = this.campaigns[ev.id] || null;
      this.activeEv = ev;
      const isAtomic = !!(window.MapTheatre && window.MapTheatre.mode === "atomic");
      this.doctrine = isAtomic ? "atomic_endgame" : this.classifyDoctrine(ev, camp);
      this.globalWarId = this._findGlobalWar(ev);
      this.linkedTheatres = this.globalWarId ? this._computeLinkedTheatres(ev, this.globalWarId) : [];
      this.syncUI();
    },

    onPlayEvent(ev) {
      if (!ev || (ev.k !== "war" && ev.k !== "naval")) {
        this.onClear();
        return;
      }
      this.ensureData();
      this._refreshContext(ev);
    },

    onClear() {
      this.activeEv = null;
      this.doctrine = null;
      this.globalWarId = null;
      this.linkedTheatres = [];
      this.globalMode = false;
      this._hits = [];
      const bar = document.getElementById("war-scope-bar");
      if (bar) bar.hidden = true;
    },

    setGlobalMode(on) {
      const next = !!on && !!this.globalWarId;
      this.globalMode = next;
      const map = this.api && this.api.map;
      if (map) {
        if (next) {
          const gw = this.globalWars[this.globalWarId];
          if (gw) map.flyTo(gw.center[0], gw.center[1], gw.zoom, 850);
          if (window.AtlasAudio) window.AtlasAudio.sfx("page");
        } else if (this.activeEv) {
          map.flyTo(this.activeEv.lat, this.activeEv.lon, 2.4, 750);
        }
        map.wakeFX();
      }
      this.syncUI();
    },

    toggleGlobalMode() {
      this.setGlobalMode(!this.globalMode);
    },

    bindUI() {
      if (this._bound) return;
      this._bound = true;
      const btn = document.getElementById("war-global-btn");
      if (btn) btn.addEventListener("click", () => this.toggleGlobalMode());
    },

    syncUI() {
      const bar = document.getElementById("war-scope-bar");
      if (!bar || !this.api) return;
      const cmpOpen = !!(window.HistoricalBorders && window.HistoricalBorders.compareYear != null);
      if (!this.activeEv || !this.globalWarId || cmpOpen) {
        bar.hidden = true;
        return;
      }
      bar.hidden = false;
      const lang = this.api.state.lang;
      const gw = this.globalWars[this.globalWarId];
      const lbl = document.getElementById("war-scope-label");
      const docTag = document.getElementById("war-doctrine-tag");
      const btn = document.getElementById("war-global-btn");
      if (lbl && gw) lbl.textContent = (gw.name && (gw.name[lang] || gw.name.en)) || "World War";
      const dMeta = DOCTRINES[this.doctrine] || DOCTRINES.ancient_phalanx;
      if (docTag) docTag.textContent = dMeta[lang] || dMeta.en;
      if (btn) {
        btn.setAttribute("aria-pressed", String(this.globalMode));
        btn.classList.toggle("is-on", this.globalMode);
        btn.textContent = this.globalMode
          ? this.api.L("聚焦本战役", "Focus battle", "Enfocar batalla", "Centrer", "تركيز")
          : this.api.L("全球战局联动", "Global war fronts", "Frentes globales", "Fronts mondiaux", "جبهات عالمية");
      }
    },

    hitTest(sx, sy) {
      for (let i = this._hits.length - 1; i >= 0; i--) {
        const h = this._hits[i];
        if (h.box && sx >= h.box[0] && sx <= h.box[2] && sy >= h.box[1] && sy <= h.box[3]) return h;
        const dx = h.x - sx, dy = h.y - sy;
        if (dx * dx + dy * dy <= h.r * h.r) return h;
      }
      return null;
    },

    activateHit(hit) {
      if (!hit || !this.api) return false;
      if (hit.type === "warTheatre" && hit.ev) {
        if (window.AtlasAudio) window.AtlasAudio.sfx("node");
        this.api.openEvent(hit.ev);
        return true;
      }
      return false;
    },

    /* ── Local Tactical Micro-Sandbox (when campaigns.json has no custom paths) ── */
    _drawMicroSandbox(ctx, pos, doc, seed, act1, act2, anim, mk) {
      const rot = (seed - 0.5) * 1.4;
      const R = clamp(32 * mk, 24, 52);
      const red = "#a83e2c", blue = "#2f5a78", gold = "#b08232";
      const wob = anim ? Math.sin(anim * 2.2) * 3.5 : 0;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(rot);

      if (doc === "steppe_envelopment") {
        // Double-wing horseman pincers curving around blue core
        drawDefenseLine(ctx, [{ x: 4, y: -R * 0.4 }, { x: 8, y: 0 }, { x: 4, y: R * 0.4 }], doc, blue, 0);
        const pTop = [{ x: -R, y: -R * 0.25 }, { x: -R * 0.15, y: -R * 0.85 }, { x: R * 0.6, y: -R * 0.2 }];
        const pBot = [{ x: -R, y: R * 0.25 }, { x: -R * 0.15, y: R * 0.85 }, { x: R * 0.6, y: R * 0.2 }];
        drawStaffArrow(ctx, pTop, act1, red, { head: 7.5, width: 2.1 });
        drawStaffArrow(ctx, pBot, act1, red, { head: 7.5, width: 2.1 });
        if (act2 > 0.1) drawStaffArrow(ctx, [{ x: 8, y: 0 }, { x: -R * 0.28, y: wob * 0.3 }], act2 * 0.75, blue, { dashed: true, head: 6, width: 1.5 });
      } else if (doc === "siege_fortress") {
        // Bastion octagram + closing circumvallation ring + breach arrow
        ctx.strokeStyle = blue; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU, r0 = i % 2 === 0 ? R * 0.38 : R * 0.26;
          if (i === 0) ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          else ctx.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
        }
        ctx.closePath(); ctx.stroke();
        ctx.strokeStyle = "rgba(168,62,44,0.72)"; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(0, 0, R * (0.85 - act2 * 0.18), -Math.PI * 0.85, Math.PI * 0.85 * act1); ctx.stroke();
        ctx.setLineDash([]);
        drawStaffArrow(ctx, [{ x: -R * 0.95, y: -R * 0.2 }, { x: -R * 0.36, y: -R * 0.08 }], act1, red, { head: 7.5 });
      } else if (doc === "naval_broadside") {
        // Opposing curved fleet battle lines + gunsmoke ticks
        drawStaffArrow(ctx, [{ x: -R * 0.95, y: -R * 0.55 }, { x: -R * 0.15, y: -R * 0.22 }, { x: R * 0.7, y: -R * 0.42 }], act1, red, { naval: true, head: 7 });
        drawStaffArrow(ctx, [{ x: R * 0.95, y: R * 0.45 }, { x: R * 0.1, y: R * 0.16 }, { x: -R * 0.6, y: R * 0.38 }], Math.max(0.25, act2), blue, { naval: true, head: 7 });
        if (act2 > 0.15) {
          ctx.strokeStyle = gold; ctx.lineWidth = 1.1;
          for (let i = -2; i <= 2; i++) {
            const x = i * (R * 0.18) + wob * 0.4;
            ctx.beginPath(); ctx.moveTo(x, -R * 0.14); ctx.lineTo(x + 2, R * 0.14); ctx.stroke();
          }
        }
      } else if (doc === "trench_attrition") {
        // Facing sawtooth trenches + micro-oscillation clash
        const shift = wob * 0.45;
        drawDefenseLine(ctx, [{ x: -R * 0.48, y: -R * 0.7 }, { x: -R * 0.38, y: 0 }, { x: -R * 0.48, y: R * 0.7 }], doc, red, anim ? 0.5 : 0);
        drawDefenseLine(ctx, [{ x: R * 0.48, y: -R * 0.7 }, { x: R * 0.38, y: 0 }, { x: R * 0.48, y: R * 0.7 }], doc, blue, anim ? 0.5 : 0);
        drawStaffArrow(ctx, [{ x: -R * 0.32, y: -R * 0.24 }, { x: R * 0.08 + shift, y: -R * 0.2 }], act1, red, { head: 6.5, width: 1.8 });
        if (act2 > 0.1) drawStaffArrow(ctx, [{ x: R * 0.32, y: R * 0.24 }, { x: -R * 0.08 + shift, y: R * 0.2 }], act2, blue, { head: 6.5, width: 1.8 });
      } else if (doc === "mechanized_combined") {
        // Twin armored pincer spearheads + air strike + counter spearhead
        drawDefenseLine(ctx, [{ x: R * 0.22, y: -R * 0.65 }, { x: R * 0.36, y: 0 }, { x: R * 0.22, y: R * 0.65 }], doc, blue, 0);
        drawStaffArrow(ctx, [{ x: -R * 0.95, y: -R * 0.55 }, { x: -R * 0.15, y: -R * 0.42 }, { x: R * 0.58, y: -R * 0.12 }], act1, red, { head: 8 });
        drawStaffArrow(ctx, [{ x: -R * 0.95, y: R * 0.55 }, { x: -R * 0.15, y: R * 0.42 }, { x: R * 0.58, y: R * 0.12 }], act1, red, { air: true, head: 7 });
        if (act2 > 0.1) drawStaffArrow(ctx, [{ x: R * 0.45, y: 0 }, { x: -R * 0.05, y: 0 }], act2, gold, { head: 7, width: 1.9 });
      } else if (doc === "musket_line") {
        // Parallel regiment lines + volley cloud puffs
        ctx.fillStyle = red; ctx.fillRect(-R * 0.55 + act1 * R * 0.18, -R * 0.55, 6, R * 1.1);
        ctx.fillStyle = blue; ctx.fillRect(R * 0.32 - act2 * R * 0.12, -R * 0.55, 6, R * 1.1);
        drawStaffArrow(ctx, [{ x: -R * 0.3, y: -R * 0.2 }, { x: R * 0.18, y: -R * 0.12 }], act1, red, { head: 6.5, width: 1.7 });
        if (act2 > 0.15) drawStaffArrow(ctx, [{ x: R * 0.28, y: R * 0.2 }, { x: -R * 0.14, y: R * 0.12 }], act2, blue, { head: 6.5, width: 1.7 });
      } else if (doc === "modern_asymmetric") {
        // Restrained radar sweep arc + thin tactical vector
        const sweep = anim ? (anim * 0.6) % TAU : 0.8;
        ctx.strokeStyle = "rgba(47,90,120,0.45)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.72, sweep, sweep + Math.PI * 0.65); ctx.stroke();
        drawDefenseLine(ctx, [{ x: R * 0.2, y: -R * 0.55 }, { x: R * 0.3, y: 0 }, { x: R * 0.2, y: R * 0.55 }], doc, blue, 0);
        drawStaffArrow(ctx, [{ x: -R * 0.85, y: -R * 0.2 }, { x: -R * 0.1, y: -R * 0.06 }], act1, red, { dashed: true, head: 6.5, width: 1.6 });
      } else {
        // ancient_phalanx: heavy center spear blocks + flanking chariot wing
        drawDefenseLine(ctx, [{ x: R * 0.25, y: -R * 0.55 }, { x: R * 0.25, y: R * 0.55 }], doc, blue, 0);
        drawStaffArrow(ctx, [{ x: -R * 0.85, y: 0 }, { x: R * 0.12, y: 0 }], act1, red, { head: 8.5, width: 2.5 });
        drawStaffArrow(ctx, [{ x: -R * 0.7, y: -R * 0.65 }, { x: 0, y: -R * 0.75 }, { x: R * 0.45, y: -R * 0.35 }], act1, gold, { dashed: true, head: 6.8, width: 1.6 });
      }
      ctx.restore();
    },

    drawTheatre(ctx, map, ev, p, staticFrame) {
      if (!ev || (ev.k !== "war" && ev.k !== "naval")) return;
      const pp = staticFrame ? 15.5 : (p || 0);
      const act1 = staticFrame ? 1 : ease(clamp(pp / 4.8, 0, 1));
      const act2 = staticFrame ? 1 : ease(clamp((pp - 4.8) / 6.2, 0, 1));
      const anim = staticFrame ? 0 : pp;
      const camp = this.campaigns[ev.id] || null;
      const doc = this.classifyDoctrine(ev, camp);
      const red = "#a83e2c", blue = "#2f5a78", gold = "#b08232";

      if (camp) {
        const pulse = anim ? 0.5 + 0.5 * Math.sin(anim * 2.4) : 0;
        const rawDef = (camp.defenses || []).map((d) => (d.pts || []).map((q) => unwrapProj(map, q[0], q[1], ev.lon)));
        const rawAtk = (camp.attacks || []).map((a) => ({ pts: (a.pts || []).map((q) => unwrapProj(map, q[0], q[1], ev.lon)), a }));
        const rawCnt = (camp.counters || []).map((c) => ({ pts: (c.pts || []).map((q) => unwrapProj(map, q[0], q[1], ev.lon)), c }));

        // Ensure tactical battlefield arrows fill ~45% of the parchment stage cleanly (~185px span)
        const center = map.project(ev.lon, ev.lat);
        let minX = center.x, maxX = center.x, minY = center.y, maxY = center.y;
        const expand = (p) => { if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; };
        rawDef.forEach((l) => l.forEach(expand));
        rawAtk.forEach((x) => x.pts.forEach(expand));
        rawCnt.forEach((x) => x.pts.forEach(expand));
        const span = Math.hypot(maxX - minX, maxY - minY);
        const targetSpan = this.globalMode ? 36 : clamp(Math.min(map.W, map.H) * 0.24, 150, 220);
        const mag = (this.globalMode || span >= targetSpan) ? 1 : clamp(targetSpan / Math.max(6, span), 1, 18);
        const fitPt = (p) => mag === 1 ? p : { x: center.x + (p.x - center.x) * mag, y: center.y + (p.y - center.y) * mag };

        // Objective focal ring
        ctx.save();
        ctx.strokeStyle = "rgba(168,62,44,0.45)";
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(center.x, center.y, 11, 0, TAU); ctx.stroke();
        ctx.restore();

        for (const l of rawDef) drawDefenseLine(ctx, l.map(fitPt), doc, blue, pulse);
        for (const x of rawAtk) drawStaffArrow(ctx, x.pts.map(fitPt), act1, red, { naval: x.a.naval, air: x.a.air, head: 9.5, width: 2.5 });
        if (act2 > 0.04) {
          for (const x of rawCnt) drawStaffArrow(ctx, x.pts.map(fitPt), act2, doc === "steppe_envelopment" ? gold : blue, { naval: x.c.naval, air: x.c.air, head: 8.5, width: 2.1 });
        }
      } else {
        const pos = map.project(ev.lon, ev.lat);
        if (pos.x > -80 && pos.x < map.W + 80 && pos.y > -80 && pos.y < map.H + 80) {
          const mk = clamp(1 + (map.view.zoom - 1) * 0.35, 0.9, 1.8);
          this._drawMicroSandbox(ctx, pos, doc, hash(ev.id), act1, act2, anim, mk);
        }
      }
    },

    _drawGlobalWeaponry(ctx, map) {
      const lang = map.lang || "zh";
      const zh = lang === "zh";
      const curY = map.year || 0;
      const wars = map.visibleEvents()
        .filter((e) => e && e.k === "war" && e.y <= curY + 25)
        .sort((a, b) => Math.abs(a.y - curY) - Math.abs(b.y - curY))
        .slice(0, 10);
      if (!wars.length) return;
      const placed = [];
      ctx.save();
      ctx.font = "600 9px " + (zh ? "'PingFang SC','Noto Sans SC',sans-serif" : "sans-serif");
      ctx.textBaseline = "middle";
      for (const ev of wars) {
        const sp = map.project(ev.lon, ev.lat);
        if (sp.x < 16 || sp.x > map.W - 24 || sp.y < 52 || sp.y > map.H - 48) continue;
        const isMemorial = ev.id === "hiroshima" || ev.id === "nagasaki";
        const isOngoing = ev.y >= 2020;
        const doc = this.classifyDoctrine(ev, null);
        const col = isMemorial || isOngoing ? "#5a5e63"
          : (doc === "ancient_phalanx" || doc === "steppe_envelopment" || doc === "siege_fortress") ? "#7e5a32"
          : doc === "naval_broadside" ? "#2e5c6e"
          : (doc === "musket_line" || doc === "trench_attrition" || doc === "mechanized_combined") ? "#4a545e"
          : "#5a5e63";
        const lbl = isMemorial ? (zh ? "和平纪念" : "Memorial")
          : isOngoing ? (zh ? "静态标注" : "Static")
          : ((DOCTRINES[doc] && (DOCTRINES[doc][lang] || DOCTRINES[doc].zh)) || (zh ? "作战态势" : "Doctrine"));
        const tw = ctx.measureText(lbl).width + 18;
        const thPx = 16;
        const bx = sp.x - tw / 2, by = sp.y + 11;
        const box = [bx, by, bx + tw, by + thPx];
        if (placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
        placed.push(box);
        ctx.fillStyle = col;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, tw, thPx, 3);
        else ctx.rect(bx, by, tw, thPx);
        ctx.fill();
        ctx.strokeStyle = "#fbf4e6";
        ctx.lineWidth = 0.8;
        ctx.stroke();
        // Mini geometric emblem dot (crossed blades / ring / diamond)
        ctx.fillStyle = "#fbf4e6";
        ctx.beginPath();
        ctx.arc(bx + 7, by + thPx / 2, 2.3, 0, TAU);
        ctx.fill();
        ctx.textAlign = "left";
        ctx.fillText(lbl, bx + 13, by + thPx / 2 + 0.5);
      }
      ctx.restore();
    },

    drawOverlay(ctx, map, ts) {
      this._hits = [];
      // Global weaponry doctrine tokens during free map exploration
      if (!this.activeEv && map.toggles && map.toggles.weaponry && !(window.SandboxTracks && window.SandboxTracks.active) && !(window.MapTheatre && window.MapTheatre.active) && (map.view.zoom || 1) >= 1.15 && map.visibleEvents) {
        this._drawGlobalWeaponry(ctx, map);
      }
      if (!this.activeEv || !this.globalWarId || !this.linkedTheatres.length) return;
      const th = window.MapTheatre;
      const frozen = !!(map && map.reduceMotion) || !!(th && th.still);
      const t = frozen ? 0 : ts * 0.001;
      const from = map.project(this.activeEv.lon, this.activeEv.lat);
      const placed = [[0, 0, map.W < 620 ? 150 : 210, map.W < 620 ? 96 : 124]];
      const rightLim = map.W - Math.max(24, map.reservedRight || 0);
      const lang = map.lang || "zh";

      ctx.save();
      this.linkedTheatres.forEach((peer, i) => {
        const p = unwrapProj(map, peer.lat, peer.lon, this.globalMode ? 60 : this.activeEv.lon);
        if (p.x < 10 || p.x > map.W - 10 || p.y < 10 || p.y > map.H - 10) return;

        // Strategic coordination arc in global mode
        if (this.globalMode) {
          const mx = (from.x + p.x) / 2, my = (from.y + p.y) / 2;
          const dx = p.x - from.x, dy = p.y - from.y, len = Math.hypot(dx, dy) || 1;
          const k = clamp(len * 0.16, 12, 95);
          const cp = { x: mx - (dy / len) * k, y: my + (dx / len) * k };
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.quadraticCurveTo(cp.x, cp.y, p.x, p.y);
          ctx.strokeStyle = "rgba(168,62,44,0.34)";
          ctx.lineWidth = 1.25;
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = frozen ? 0 : -((ts * 0.015 + i * 3) % 8);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Synchronized mini attack-defense glyph on theatre point
        const ph = frozen ? 0.5 : (t * 0.45 + i * 0.25) % 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7 + ph * (this.globalMode ? 14 : 9), 0, TAU);
        ctx.strokeStyle = "rgba(168,62,44," + ((1 - ph) * (this.globalMode ? 0.52 : 0.28)) + ")";
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Twin mini opposing arrows
        ctx.fillStyle = "#a83e2c";
        ctx.beginPath(); ctx.moveTo(p.x - 10, p.y - 3); ctx.lineTo(p.x - 2, p.y); ctx.lineTo(p.x - 10, p.y + 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#2f5a78";
        ctx.beginPath(); ctx.moveTo(p.x + 10, p.y - 3); ctx.lineTo(p.x + 2, p.y); ctx.lineTo(p.x + 10, p.y + 3); ctx.closePath(); ctx.fill();

        let box = null;
        if (this.globalMode) {
          ctx.font = "500 10px " + (lang === "zh" ? "'PingFang SC','Noto Sans SC',sans-serif" : "Georgia,serif");
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          const raw = this.api.evTitle(peer);
          const shortTitle = raw.length > 14 ? raw.slice(0, 13) + "…" : raw;
          const label = shortTitle + " · " + peer.y;
          const tw = ctx.measureText(label).width + 12, thPx = 18;
          for (const [bx, by] of [[p.x + 12, p.y - 9], [p.x - tw - 12, p.y - 9], [p.x - tw / 2, p.y + 12], [p.x - tw / 2, p.y - 28]]) {
            if (bx < 12 || bx + tw > rightLim || by < 48 || by + thPx > map.H - 12) continue;
            const r = [bx, by, bx + tw, by + thPx];
            if (!placed.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) { box = r; break; }
          }
          if (box) {
            placed.push(box);
            ctx.fillStyle = "rgba(250,246,238,0.95)";
            if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(box[0], box[1], tw, thPx, 4); ctx.fill(); }
            else ctx.fillRect(box[0], box[1], tw, thPx);
            ctx.strokeStyle = "rgba(168,62,44,0.68)";
            ctx.lineWidth = 0.9;
            ctx.strokeRect(box[0], box[1], tw, thPx);
            ctx.fillStyle = "#2b2118";
            ctx.fillText(label, box[0] + 6, box[1] + thPx / 2 + 0.5);
          }
        }
        this._hits.push({ type: "warTheatre", ev: peer, x: p.x, y: p.y, r: 16, box });
      });
      ctx.restore();
    },
  });
})();
