/* ═══════════════════════════════════════════════════════════
   寰宇时序 · Spatial Narrative & Discovery (M2)
   Synchronism arcs, guided route tours, era curtain compare,
   and full entity/year/route search.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => (
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;"
  ));

  function fmtShort(y, lang) {
    y = Math.round(y);
    if (y < 0) return lang === "zh" ? "前" + (-y) : (-y) + (lang === "fr" ? " av. J.-C." : lang === "es" ? " a.C." : lang === "ar" ? " ق.م" : " BCE");
    return String(y);
  }

  function quadPoint(p0, cp, p1, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * cp.x + t * t * p1.x,
      y: u * u * p0.y + 2 * u * t * cp.y + t * t * p1.y,
    };
  }

  function arcCtrl(p0, p1, bend) {
    const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const k = clamp(len * (bend || 0.22), 14, 130);
    return { x: mx - (dy / len) * k, y: my + (dx / len) * k };
  }

  const N = (window.AtlasNarrative = {
    api: null,
    syncPeers: [],
    routeStops: [],
    tour: { active: false, routeId: null, index: 0, paused: false },
    _hits: [],
    _tourTimer: 0,
    _bound: false,

    init(api) {
      this.api = api;
      this.bindUI();
      this.syncUI();
    },

    L(zh, en, es, fr, ar) {
      return this.api ? this.api.L(zh, en, es, fr, ar) : en;
    },

    beginFrame() {
      this._hits = [];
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
      if (hit.type === "sync") {
        if (window.AtlasAudio) window.AtlasAudio.sfx("node");
        this.api.triggerEvent(hit.ev, "sync");
        return true;
      }
      if (hit.type === "routeStop") {
        if (window.AtlasAudio) window.AtlasAudio.sfx("node");
        if (this.tour.active && this.tour.routeId === this.api.state.route) {
          this.tour.index = hit.idx;
          clearTimeout(this._tourTimer);
          this._updateTourBar();
          if (!this.tour.paused) this._scheduleNext();
        }
        this.api.openEvent(hit.ev);
        return true;
      }
      return false;
    },

    /* ── synchronism peers ───────────────────────────── */
    _computeSyncPeers() {
      const api = this.api;
      if (!api || !api.map || !api.map.toggles.sync || !api.state.selected || api.state.route) {
        this.syncPeers = [];
        return this.syncPeers;
      }
      const sel = api.state.selected;
      const era = api.A.eraOf(sel.y);
      const win = clamp(Math.round((era.to - era.from) / 14), 12, 120);
      const cands = api.A.events
        .filter((e) => e !== sel && e.rg !== sel.rg && Math.abs(e.y - sel.y) <= win)
        .sort((a, b) => ((b.f ? 1 : 0) - (a.f ? 1 : 0)) || (Math.abs(a.y - sel.y) - Math.abs(b.y - sel.y)));
      const seenRg = new Set();
      const out = [];
      for (const e of cands) {
        if (seenRg.has(e.rg)) continue;
        seenRg.add(e.rg);
        out.push(e);
        if (out.length >= 4) break;
      }
      this.syncPeers = out;
      return out;
    },

    /* ── route stops ─────────────────────────────────── */
    _computeRouteStops() {
      const api = this.api;
      if (!api || !api.state.route) {
        this.routeStops = [];
        return this.routeStops;
      }
      const def = api.ROUTES.find((r) => r.id === api.state.route);
      if (!def) {
        this.routeStops = [];
        return this.routeStops;
      }
      this.routeStops = def.events.map((id) => api.byId[id]).filter(Boolean).sort((a, b) => a.y - b.y);
      return this.routeStops;
    },

    _isFrozen() {
      const map = this.api && this.api.map;
      const th = window.MapTheatre;
      return !!(map && map.reduceMotion) || !!(th && th.still);
    },

    drawFXBack(ctx, map, ts) {
      if (!this.api) return;
      const frozen = this._isFrozen();

      // 1. Route trajectory arcs
      const stops = this._computeRouteStops();
      if (stops.length >= 2) {
        let activeIdx = -1;
        if (this.tour.active && this.tour.routeId === this.api.state.route) activeIdx = this.tour.index;
        else if (this.api.state.selected) activeIdx = stops.indexOf(this.api.state.selected);
        ctx.save();
        for (let i = 0; i < stops.length - 1; i++) {
          const p0 = map.project(stops[i].lon, stops[i].lat);
          const p1 = map.project(stops[i + 1].lon, stops[i + 1].lat);
          const cp = arcCtrl(p0, p1, 0.18);
          const doneLeg = activeIdx >= 0 && i < activeIdx;
          const curLeg = activeIdx >= 0 ? i === activeIdx : i === 0;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
          ctx.strokeStyle = doneLeg ? "rgba(176,67,44,0.16)" : "rgba(154,119,72,0.12)";
          ctx.lineWidth = 6;
          ctx.setLineDash([]);
          ctx.stroke();

          ctx.strokeStyle = doneLeg ? "rgba(176,67,44,0.88)" : "rgba(154,119,72,0.78)";
          ctx.lineWidth = doneLeg ? 2.1 : 1.6;
          if (!doneLeg) {
            ctx.setLineDash([5, 4]);
            ctx.lineDashOffset = frozen ? 0 : -((ts * 0.018) % 9);
          } else {
            ctx.setLineDash([]);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          if (curLeg && !frozen) {
            const t = (ts * 0.00038) % 1;
            const b = quadPoint(p0, cp, p1, t);
            ctx.beginPath();
            ctx.arc(b.x, b.y, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = "#b0432c";
            ctx.fill();
            ctx.strokeStyle = "rgba(251,246,236,0.92)";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 2. Synchronism antique gold arcs
      const peers = this._computeSyncPeers();
      if (peers.length && this.api.state.selected) {
        const sel = this.api.state.selected;
        const from = map.project(sel.lon, sel.lat);
        const alpha = map.theatreActive ? 0.52 : 0.86;
        ctx.save();
        peers.forEach((peer, i) => {
          const to = map.project(peer.lon, peer.lat);
          const cp = arcCtrl(from, to, 0.22);
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.quadraticCurveTo(cp.x, cp.y, to.x, to.y);
          ctx.strokeStyle = "rgba(176,130,50," + (alpha * 0.16) + ")";
          ctx.lineWidth = 5;
          ctx.setLineDash([]);
          ctx.stroke();

          ctx.strokeStyle = "rgba(176,130,50," + alpha + ")";
          ctx.lineWidth = map.theatreActive ? 1.25 : 1.55;
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = frozen ? 0 : -((ts * 0.016 + i * 3) % 8);
          ctx.stroke();
          ctx.setLineDash([]);

          if (!frozen) {
            const t = (ts * 0.00028 + i * 0.23) % 1;
            const g = quadPoint(from, cp, to, t);
            ctx.beginPath();
            ctx.arc(g.x, g.y, 2.3, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(212,162,76," + alpha + ")";
            ctx.fill();
          }
        });
        ctx.restore();
      }
    },

    drawFXFront(ctx, map, ts) {
      if (!this.api) return;
      const lang = map.lang || "zh";
      const medRects = (map._medallionHits || []).map((h) => [h.x - h.r, h.y - h.r, h.x + h.r, h.y + h.r]);
      const placed = medRects.concat([[0, 0, map.W < 620 ? 150 : 210, map.W < 620 ? 96 : 124]]);

      // 1. Route stop numbered medallions
      if (this.routeStops.length) {
        let activeIdx = -1;
        if (this.tour.active && this.tour.routeId === this.api.state.route) activeIdx = this.tour.index;
        else if (this.api.state.selected) activeIdx = this.routeStops.indexOf(this.api.state.selected);
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        this.routeStops.forEach((ev, i) => {
          const p = map.project(ev.lon, ev.lat);
          if (p.x < -20 || p.x > map.W + 20 || p.y < -20 || p.y > map.H + 20) return;
          const visited = activeIdx >= 0 && i <= activeIdx;
          const current = i === activeIdx;
          if (current) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 13.5, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(176,67,44,0.42)";
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, 9.2, 0, Math.PI * 2);
          ctx.fillStyle = visited ? "#b0432c" : "#faf6ee";
          ctx.fill();
          ctx.strokeStyle = visited ? "#fbf6ec" : "#b0432c";
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.font = "600 9.5px Georgia,serif";
          ctx.fillStyle = visited ? "#fbf6ec" : "#8f311d";
          ctx.fillText(String(i + 1), p.x, p.y + 0.5);
          this._hits.push({ type: "routeStop", ev, idx: i, x: p.x, y: p.y, r: 15 });
        });
        ctx.restore();
      }

      // 2. Synchronism peer compass nodes & gold pills
      if (this.syncPeers.length) {
        const rightLim = map.W - Math.max(24, map.reservedRight || 0);
        const font = "500 10px " + (lang === "zh" ? "'PingFang SC','Noto Sans SC',sans-serif" : "Georgia,serif");
        ctx.save();
        ctx.font = font;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        for (const peer of this.syncPeers) {
          const p = map.project(peer.lon, peer.lat);
          if (p.x < 12 || p.x > map.W - 12 || p.y < 14 || p.y > map.H - 14) continue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(176,130,50,0.18)";
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
          ctx.fillStyle = "#b08232";
          ctx.fill();
          ctx.strokeStyle = "#faf6ee";
          ctx.lineWidth = 1.1;
          ctx.stroke();

          const rawTitle = this.api.evTitle(peer);
          const shortTitle = rawTitle.length > 16 ? rawTitle.slice(0, 15) + "…" : rawTitle;
          const label = shortTitle + " · " + fmtShort(peer.y, lang);
          const tw = ctx.measureText(label).width + 12;
          const th = 18;
          let box = null;
          const candidates = [
            [p.x + 8, p.y - th / 2],
            [p.x - tw - 8, p.y - th / 2],
            [p.x - tw / 2, p.y - th - 10],
            [p.x - tw / 2, p.y + 10],
          ];
          for (const [bx, by] of candidates) {
            if (bx < 8 || bx + tw > rightLim || by < 8 || by + th > map.H - 10) continue;
            const r = [bx, by, bx + tw, by + th];
            if (!placed.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) {
              box = r;
              break;
            }
          }
          if (box) {
            placed.push(box);
            ctx.fillStyle = "rgba(250,246,238,0.94)";
            if (ctx.roundRect) {
              ctx.beginPath();
              ctx.roundRect(box[0], box[1], tw, th, 4);
              ctx.fill();
            } else {
              ctx.fillRect(box[0], box[1], tw, th);
            }
            ctx.strokeStyle = "rgba(176,130,50,0.72)";
            ctx.lineWidth = 0.9;
            ctx.strokeRect(box[0], box[1], tw, th);
            ctx.fillStyle = "#2b2118";
            ctx.fillText(label, box[0] + 6, box[1] + th / 2 + 0.5);
          }
          this._hits.push({ type: "sync", ev: peer, x: p.x, y: p.y, r: 16, box });
        }
        ctx.restore();
      }
    },

    /* ── Guided Route Tour ───────────────────────────── */
    startTour(routeId) {
      if (!this.api) return;
      const rid = routeId || this.api.state.route;
      if (!rid) return;
      if (this.api.state.route !== rid) this.api.openRouteById(rid);
      const stops = this._computeRouteStops();
      if (!stops.length) return;
      clearTimeout(this._tourTimer);
      if (this.api.stopPlay) this.api.stopPlay();
      this.tour = { active: true, routeId: rid, index: 0, paused: false };
      if (window.AtlasAudio) window.AtlasAudio.sfx("era");
      this._visitStop(0);
    },

    _visitStop(idx) {
      const stops = this._computeRouteStops();
      if (!stops.length || !this.tour.active) { this.stopTour(); return; }
      idx = clamp(idx, 0, stops.length - 1);
      this.tour.index = idx;
      this._updateTourBar();
      const ev = stops[idx];
      this.api.openEvent(ev);
      if (!this.tour.paused) this._scheduleNext();
    },

    _scheduleNext() {
      clearTimeout(this._tourTimer);
      if (!this.tour.active || this.tour.paused) return;
      const stops = this._computeRouteStops();
      if (this.tour.index >= stops.length - 1) return;
      this._tourTimer = setTimeout(() => {
        if (this.tour.active && !this.tour.paused) this._visitStop(this.tour.index + 1);
      }, 7500);
    },

    stepTour(delta) {
      if (!this.tour.active) return;
      const stops = this._computeRouteStops();
      if (!stops.length) return;
      clearTimeout(this._tourTimer);
      this._visitStop(clamp(this.tour.index + delta, 0, stops.length - 1));
    },

    toggleTourPause() {
      if (!this.tour.active) return false;
      this.tour.paused = !this.tour.paused;
      clearTimeout(this._tourTimer);
      if (!this.tour.paused) this._scheduleNext();
      this._updateTourBar();
      return this.tour.paused;
    },

    stopTour() {
      clearTimeout(this._tourTimer);
      const was = this.tour.active;
      this.tour = { active: false, routeId: null, index: 0, paused: false };
      const bar = document.getElementById("tour-bar");
      if (bar) bar.hidden = true;
      if (was && this.api && this.api.map) this.api.map.wakeFX();
      this.syncUI();
    },

    _updateTourBar() {
      const bar = document.getElementById("tour-bar");
      if (!bar) return;
      if (!this.tour.active) { bar.hidden = true; return; }
      const stops = this._computeRouteStops();
      const ev = stops[this.tour.index];
      bar.hidden = false;
      const prog = document.getElementById("tour-progress");
      const title = document.getElementById("tour-title");
      const pause = document.getElementById("tour-pause");
      if (prog) prog.textContent = (this.tour.index + 1) + " / " + stops.length;
      if (title && ev) title.textContent = this.api.evTitle(ev) + " · " + this.api.fmtYear(ev.y, this.api.state.lang, true);
      if (pause) pause.textContent = this.tour.paused ? "▶" : "❚❚";
    },

    /* ── Era Curtain Compare ─────────────────────────── */
    _fillCompareSelect() {
      const sel = document.getElementById("cmp-year");
      const hb = window.HistoricalBorders;
      if (!sel || !hb) return;
      const snaps = hb.snapshots();
      const lang = this.api ? this.api.state.lang : "zh";
      sel.innerHTML = snaps.map((s) => `<option value="${s.year}">${this.api.fmtYear(s.year, lang, true)}</option>`).join("");
      if (hb.compareYear != null) {
        const near = hb.nearest(hb.compareYear);
        if (near) sel.value = String(near.year);
      }
    },

    openCompare() {
      const hb = window.HistoricalBorders;
      if (!hb || !this.api) return;
      const snaps = hb.snapshots();
      if (!snaps.length) return;
      const y = this.api.state.year;
      let target = y >= 1900 ? 1500 : y >= 1000 ? 1938 : 1500;
      const near = hb.nearest(target) || snaps[0];
      hb.setCompareYear(near.year);
      this._fillCompareSelect();
      const bar = document.getElementById("compare-bar");
      const handle = document.getElementById("compare-handle");
      const btn = document.getElementById("compare-btn");
      if (bar) bar.hidden = false;
      if (handle) {
        handle.hidden = false;
        const pct = Math.round(hb.splitRatio * 100);
        handle.style.left = pct + "%";
        handle.setAttribute("aria-valuenow", String(pct));
      }
      if (btn) {
        btn.setAttribute("aria-pressed", "true");
        btn.classList.add("is-on");
      }
      if (window.AtlasAudio) window.AtlasAudio.sfx("page");
      this.api.map.wakeFX();
      this.syncUI();
      if (window.AtlasWargame) window.AtlasWargame.syncUI();
    },

    closeCompare() {
      const hb = window.HistoricalBorders;
      if (hb && hb.compareYear != null) hb.clearCompare();
      const bar = document.getElementById("compare-bar");
      const handle = document.getElementById("compare-handle");
      const btn = document.getElementById("compare-btn");
      if (bar) bar.hidden = true;
      if (handle) handle.hidden = true;
      if (btn) {
        btn.setAttribute("aria-pressed", "false");
        btn.classList.remove("is-on");
      }
      if (this.api && this.api.map) this.api.map.wakeFX();
      if (window.AtlasWargame) window.AtlasWargame.syncUI();
    },

    swapCompare() {
      const hb = window.HistoricalBorders;
      if (!hb || hb.compareYear == null || !this.api) return;
      const leftYear = hb.compareYear;
      const rightYear = this.api.state.year;
      const near = hb.nearest(rightYear);
      hb.setCompareYear(near ? near.year : rightYear);
      this.api.applyYear(leftYear, null, { force: true, silentEvent: true });
      this._fillCompareSelect();
      if (window.AtlasAudio) window.AtlasAudio.sfx("page");
      this.syncUI();
    },

    syncUI() {
      if (!this.api) return;
      const lang = this.api.state.lang;
      const cur = document.getElementById("cmp-cur");
      if (cur) {
        cur.textContent = this.L("右: ", "R: ", "D: ", "D: ", "يمين: ") + this.api.fmtYear(this.api.state.year, lang, true);
      }
      if (window.HistoricalBorders && window.HistoricalBorders.compareYear != null) {
        this._fillCompareSelect();
      }
      this._updateTourBar();
      const swap = document.getElementById("cmp-swap");
      if (swap) swap.title = this.L("左右互换年份", "Swap left and right years", "Intercambiar años", "Inverser les années", "تبديل السنتين");
    },

    bindUI() {
      if (this._bound) return;
      this._bound = true;
      const cmpBtn = document.getElementById("compare-btn");
      const cmpSel = document.getElementById("cmp-year");
      const cmpSwap = document.getElementById("cmp-swap");
      const cmpClose = document.getElementById("cmp-close");
      const handle = document.getElementById("compare-handle");

      if (cmpBtn) cmpBtn.addEventListener("click", () => {
        const hb = window.HistoricalBorders;
        if (hb && hb.compareYear != null) this.closeCompare();
        else this.openCompare();
      });
      if (cmpSel) cmpSel.addEventListener("change", (e) => {
        if (window.HistoricalBorders) {
          window.HistoricalBorders.setCompareYear(Number(e.target.value));
          if (window.AtlasAudio) window.AtlasAudio.sfx("page");
        }
      });
      if (cmpSwap) cmpSwap.addEventListener("click", () => this.swapCompare());
      if (cmpClose) cmpClose.addEventListener("click", () => this.closeCompare());

      if (handle) {
        let dragging = false;
        const setRatio = (r) => {
          const hb = window.HistoricalBorders;
          if (!hb) return;
          const v = clamp(r, 0.12, 0.88);
          hb.setSplitRatio(v);
          const pct = Math.round(v * 100);
          handle.style.left = pct + "%";
          handle.setAttribute("aria-valuenow", String(pct));
          if (this.api && this.api.map) this.api.map.wakeFX();
        };
        handle.addEventListener("pointerdown", (e) => {
          dragging = true;
          try { handle.setPointerCapture(e.pointerId); } catch (err) {}
          e.preventDefault();
          e.stopPropagation();
        });
        handle.addEventListener("pointermove", (e) => {
          if (!dragging) return;
          const st = document.getElementById("map-stage");
          if (!st) return;
          const rect = st.getBoundingClientRect();
          setRatio((e.clientX - rect.left) / Math.max(1, rect.width));
        });
        const stopDrag = () => { dragging = false; };
        handle.addEventListener("pointerup", stopDrag);
        handle.addEventListener("pointercancel", stopDrag);
        handle.addEventListener("keydown", (e) => {
          const hb = window.HistoricalBorders;
          if (!hb) return;
          let next = null;
          if (e.key === "ArrowLeft") next = hb.splitRatio - 0.04;
          else if (e.key === "ArrowRight") next = hb.splitRatio + 0.04;
          else if (e.key === "Home") next = 0.12;
          else if (e.key === "End") next = 0.88;
          if (next == null) return;
          e.preventDefault();
          e.stopPropagation();
          setRatio(next);
        });
      }

      const tp = document.getElementById("tour-prev");
      const tk = document.getElementById("tour-pause");
      const tn = document.getElementById("tour-next");
      const tc = document.getElementById("tour-close");
      if (tp) tp.addEventListener("click", () => this.stepTour(-1));
      if (tk) tk.addEventListener("click", () => this.toggleTourPause());
      if (tn) tn.addEventListener("click", () => this.stepTour(1));
      if (tc) tc.addEventListener("click", () => this.stopTour());

      window.addEventListener("historicalchange", () => {
        if (window.HistoricalBorders && window.HistoricalBorders.compareYear != null) this._fillCompareSelect();
      });
    },

    /* ── Enhanced Full Search ────────────────────────── */
    _parseYear(q) {
      const s = q.trim();
      let m = s.match(/^(?:公元前|前|bc|bce)\s*(\d{1,5})\s*(?:年)?$/i);
      if (m) return clamp(-parseInt(m[1], 10), -12000, -1);
      m = s.match(/^(\d{1,5})\s*(?:bc|bce|a\.c\.|av\.\s*j\.-?c\.?)$/i);
      if (m) return clamp(-parseInt(m[1], 10), -12000, -1);
      m = s.match(/^(?:公元)?\s*(-?\d{1,5})\s*(?:年|ce|ad)?$/i);
      if (m) {
        const y = parseInt(m[1], 10);
        if (isFinite(y) && y >= -12000 && y <= 2026) return y === 0 ? -1 : y;
      }
      return null;
    },

    highlightMatch(text, q) {
      const safe = esc(text);
      const needle = String(q || "").trim();
      if (!needle) return safe;
      const idx = safe.toLowerCase().indexOf(needle.toLowerCase());
      if (idx < 0) return safe;
      const eNeedle = esc(needle);
      const i2 = safe.toLowerCase().indexOf(eNeedle.toLowerCase());
      if (i2 < 0) return safe;
      return safe.slice(0, i2) + '<mark class="sr-hl">' + safe.slice(i2, i2 + eNeedle.length) + "</mark>" + safe.slice(i2 + eNeedle.length);
    },

    searchAll(rawQ) {
      if (!this.api) return null;
      const q = String(rawQ || "").trim().toLowerCase();
      if (!q) return null;
      const api = this.api;
      const score = (s) => {
        if (!s) return 0;
        const t = String(s).toLowerCase();
        if (t === q) return 4;
        if (t.startsWith(q)) return 3;
        if (t.indexOf(q) >= 0) return 1;
        return 0;
      };

      const yearJump = this._parseYear(rawQ);

      const routes = [];
      for (const r of api.ROUTES || []) {
        let sc = 0;
        for (const l in r.name) sc = Math.max(sc, score(r.name[l]));
        for (const l in r.desc) sc = Math.max(sc, score(r.desc[l]));
        if (sc) routes.push({ route: r, sc });
      }
      routes.sort((a, b) => b.sc - a.sc);

      const evs = [];
      for (const ev of api.A.events) {
        let sc = Math.max(score(ev.t[0]), score(ev.t[1]), score(ev.d[0]), score(ev.d[1]),
          score(api.catName(ev.k)), score(api.rgName(ev.rg)), score(String(ev.y)));
        if (ev.tx) for (const l in ev.tx) sc = Math.max(sc, score(ev.tx[l]));
        if (ev.dx) for (const l in ev.dx) sc = Math.max(sc, score(ev.dx[l]));
        if (sc) evs.push({ ev, sc });
      }
      evs.sort((a, b) => b.sc - a.sc || Math.abs(a.ev.y - api.state.year) - Math.abs(b.ev.y - api.state.year));

      const entities = [];
      const seenEnt = new Set();
      if (window.HistoricalEntities && window.HistoricalEntities.ready) {
        const hits = [];
        for (const e of window.HistoricalEntities.list) {
          if (e.type === "modern" || !e.name) continue;
          const sc = Math.max(score(e.name.zh), score(e.name.en), score(e.name.es), score(e.name.fr), score(e.name.ar));
          if (sc) hits.push({ e, sc });
        }
        hits.sort((a, b) => b.sc - a.sc || ((b.e.source === "curated" ? 1 : 0) - (a.e.source === "curated" ? 1 : 0)) || ((b.e.priority || 0) - (a.e.priority || 0)) || ((b.e.to - b.e.from) - (a.e.to - a.e.from)));
        for (const h of hits) {
          const disp = window.HistoricalEntities.labelOf(h.e, api.state.lang) || h.e.name.en || h.e.name.zh;
          const key = disp.toLowerCase();
          if (seenEnt.has(key)) continue;
          seenEnt.add(key);
          entities.push({ e: h.e, name: disp, sc: h.sc });
          if (entities.length >= 5) break;
        }
      }

      const pols = api.A.polities.map((p) => ({ p, sc: Math.max(score(p.n.zh), score(p.n.en)) }))
        .filter((x) => x.sc).sort((a, b) => b.sc - a.sc).slice(0, 4);
      const ctry = (api.map.features || []).map((f) => ({
        f,
        sc: Math.max(score(f.properties.zh), score(f.properties.n), score(f.properties.es), score(f.properties.fr), score(f.properties.ar), score(f.properties.iso3)),
      })).filter((x) => x.sc).sort((a, b) => b.sc - a.sc).slice(0, 5);

      return { yearJump, routes: routes.slice(0, 3), evs: evs.slice(0, 6), evsAll: evs, entities, pols, ctry };
    },
  });
})();
