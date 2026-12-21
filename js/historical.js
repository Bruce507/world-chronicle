/* ═══════════════════════════════════════════════════════════
   寰宇时序 · Historical borders layer
   Simplified snapshots from aourednik/historical-basemaps (GPL-3.0).
   Polygons are schematic, loaded lazily and cached.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const BASE = "data/historical/";
  const V = "?v=20261107h";
  const H = (window.HistoricalBorders = {
    enabled: true,
    manifest: null,
    cache: {},
    loading: {},
    current: null,
    prev: null,
    fadeStart: 0,
    _fadeRaf: 0,
    currentSnapshot: null,
    compareYear: null,
    compareSnap: null,
    splitRatio: 0.5,
    map: null,
    lang: "zh",

    init(map) {
      this.map = map;
      fetch(BASE + "manifest.json" + V)
        .then((r) => { if (!r.ok) throw new Error("manifest " + r.status); return r.json(); })
        .then((m) => {
          this.manifest = (m.snapshots || []).filter((s) => s.year <= 1994);
          this.onYear(map.year);
        })
        .catch((err) => {
          console.warn("Historical borders unavailable:", err.message);
          this.manifest = [];
        });
    },

    setLang(lang) { this.lang = lang; if (this.map) this.map.drawBase(); window.dispatchEvent(new CustomEvent("historicalchange")); },
    setEnabled(on) {
      this.enabled = !!on;
      if (this.map) this.map.drawBase();
      window.dispatchEvent(new CustomEvent("historicalchange"));
    },
    snapshots() {
      return (this.manifest || []).slice().sort((a, b) => a.year - b.year);
    },
    setCompareYear(year) {
      const y = Number(year);
      if (!isFinite(y)) return;
      this.compareYear = y;
      const s = this.nearest(y);
      if (!s) {
        this.compareSnap = null;
        if (this.map) this.map.drawBase();
        window.dispatchEvent(new CustomEvent("historicalchange"));
        return;
      }
      if (this.cache[s.year]) {
        this.compareSnap = this.cache[s.year];
        if (this.map) this.map.drawBase();
        window.dispatchEvent(new CustomEvent("historicalchange"));
        return;
      }
      if (!this.loading[s.year]) {
        this.loading[s.year] = true;
        fetch(BASE + s.file + V)
          .then((r) => { if (!r.ok) throw new Error("snapshot " + r.status); return r.json(); })
          .then((fc) => {
            this.cache[s.year] = fc;
            this.loading[s.year] = false;
            const want = this.compareYear != null ? this.nearest(this.compareYear) : null;
            if (want && want.year === s.year) {
              this.compareSnap = fc;
              if (this.map) this.map.drawBase();
            }
          })
          .catch((err) => { this.loading[s.year] = false; console.warn("Compare snapshot failed:", err.message); });
      }
      if (this.map) this.map.drawBase();
      window.dispatchEvent(new CustomEvent("historicalchange"));
    },
    clearCompare() {
      this.compareYear = null;
      this.compareSnap = null;
      if (this.map) this.map.drawBase();
      window.dispatchEvent(new CustomEvent("historicalchange"));
    },
    setSplitRatio(r) {
      this.splitRatio = clamp(Number(r) || 0.5, 0.12, 0.88);
      if (this.map) this.map.drawBase();
    },

    nearest(year) {
      if (!this.manifest || !this.manifest.length) return null;
      if (year < -3000 || year > 1995) return null;
      // Nearest snapshot for the schematic base polygons. Historical labels
      // come from the entity layer, which suppresses future polities, so the
      // polygon base can use the closest visual match without leaking names.
      let best = null, bd = Infinity;
      for (const s of this.manifest) {
        const d = Math.abs(s.year - year);
        if (d < bd) { bd = d; best = s; }
      }
      return best;
    },

    onYear(year) {
      if (!this.manifest) return;
      const s = this.nearest(year);
      if (!s) {
        if (this.current) { this.current = null; this.currentSnapshot = null; if (this.map) this.map.drawBase(); window.dispatchEvent(new CustomEvent("historicalchange")); }
        return;
      }
      if (this.currentSnapshot === s.year) return;
      if (this.cache[s.year]) { this._set(this.cache[s.year]); return; }
      if (this.loading[s.year]) return;
      this.loading[s.year] = true;
      // If a cached snapshot finishes loading for the main or comparison era,
      // refresh the matching side cleanly.
      fetch(BASE + s.file + V)
        .then((r) => { if (!r.ok) throw new Error("snapshot " + r.status); return r.json(); })
        .then((fc) => {
          this.cache[s.year] = fc;
          this.loading[s.year] = false;
          const want = this.nearest(this.map ? this.map.year : year);
          if (want && want.year === s.year) this._set(fc);
          const wantCmp = this.compareYear != null ? this.nearest(this.compareYear) : null;
          if (wantCmp && wantCmp.year === s.year) {
            this.compareSnap = fc;
            if (this.map) this.map.drawBase();
          }
        })
        .catch((err) => { this.loading[s.year] = false; console.warn("Historical snapshot failed:", err.message); });
    },

    _set(fc) {
      const prev = this.current;
      this.current = fc;
      this.currentSnapshot = fc.year;
      if (prev && prev !== fc && !(this.map && this.map.reduceMotion)) {
        this.prev = prev;
        this.fadeStart = performance.now();
        if (this._fadeRaf) cancelAnimationFrame(this._fadeRaf);
        const step = () => {
          if (!this.fadeStart || !this.map) return;
          this.map.drawBase();
          if (performance.now() - this.fadeStart < 360) this._fadeRaf = requestAnimationFrame(step);
          else { this.prev = null; this.fadeStart = 0; this._fadeRaf = 0; this.map.drawBase(); }
        };
        this._fadeRaf = requestAnimationFrame(step);
      } else {
        this.prev = null;
        this.fadeStart = 0;
        if (this.map) this.map.drawBase();
      }
      window.dispatchEvent(new CustomEvent("historicalchange"));
    },

    label() {
      if (!this.current) return "";
      const y = this.current.year;
      const lang = this.lang;
      if (lang === "zh") return (y < 0 ? "前" + (-y) : String(y)) + " 年疆域";
      return String(y < 0 ? -y + " BCE" : y + " CE") + " borders";
    },

    /* Which snapshot polity polygon contains a point? Used only as a fallback
       for "当时" labels; callers must validate the name against the entity
       layer's lifetimes before trusting it. */
    polityAt(lat, lon) {
      return this._polityIn(this.current, lat, lon);
    },

    /* Cache-only lookup for the snapshot nearest a specific year. Used by
       event dossiers ("当时") so a 1914 event does not read the 1938 map. */
    polityAtYear(lat, lon, year) {
      if (!this.manifest) return null;
      const s = this.nearest(year);
      if (!s) return null;
      const fc = this.cache[s.year];
      return fc ? this._polityIn(fc, lat, lon) : null;
    },

    _polityIn(fc, lat, lon) {
      if (!fc || !fc.features) return null;
      for (const f of fc.features) {
        const b = f._bbox || (f._bbox = geometryBBox(f.geometry));
        if (!b) continue;
        if (lon < b[0] - 1 || lon > b[2] + 1 || lat < b[1] - 1 || lat > b[3] + 1) continue;
        if (pointInGeometry(lon, lat, f.geometry)) return f.properties || null;
      }
      return null;
    },

    _drawPolys(ctx, map, fc, fade) {
      if (!fc || !fc.features) return;
      const zoom = map.view.zoom;
      const schematic = fc.year < 1648;
      const fillAlpha = (zoom < 1.5 ? 0.25 : 0.33) * fade;
      for (const f of fc.features) {
        const p = f.properties || {};
        const col = p.color || "#9a7a55";
        this._trace(ctx, map, f.geometry);
        ctx.fillStyle = hexA(col, fillAlpha);
        ctx.fill("evenodd");
      }
      if (schematic) {
        for (const f of fc.features) {
          const p = f.properties || {};
          const col = p.color || "#9a7a55";
          this._trace(ctx, map, f.geometry);
          ctx.strokeStyle = hexA(col, 0.14 * fade);
          ctx.lineWidth = zoom > 2 ? 4.2 : 3.0;
          ctx.stroke();
        }
        ctx.setLineDash([4, 3]);
      }
      for (const f of fc.features) {
        const p = f.properties || {};
        const col = p.color || "#9a7a55";
        this._trace(ctx, map, f.geometry);
        ctx.strokeStyle = hexA(col, (schematic ? 0.42 : 0.48) * fade);
        ctx.lineWidth = zoom > 2 ? (schematic ? 0.85 : 0.8) : (schematic ? 0.6 : 0.55);
        ctx.stroke();
      }
      if (schematic) ctx.setLineDash([]);
    },

    draw(ctx, map) {
      if (this.compareYear != null) {
        const sx = Math.round(map.W * clamp(this.splitRatio, 0.12, 0.88));
        ctx.save();
        ctx.lineJoin = "round";
        // Left curtain: comparison era
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, sx, map.H);
        ctx.clip();
        if (this.enabled && this.compareSnap) this._drawPolys(ctx, map, this.compareSnap, 1);
        ctx.fillStyle = "rgba(64,88,96,0.04)";
        ctx.fillRect(0, 0, sx, map.H);
        ctx.restore();
        // Right curtain: active timeline era
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, 0, map.W - sx, map.H);
        ctx.clip();
        if (this.enabled && this.current) this._drawPolys(ctx, map, this.current, 1);
        ctx.restore();
        // Crisp antique brass curtain divider
        ctx.strokeStyle = "rgba(42,32,20,0.22)";
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, map.H); ctx.stroke();
        ctx.strokeStyle = "rgba(146,104,42,0.92)";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, map.H); ctx.stroke();
        ctx.restore();
        return true;
      }
      if (!this.enabled || !this.current) return false;
      const fc = this.current;
      if (!fc || !fc.features) return false;
      ctx.save();
      ctx.lineJoin = "round";
      let t = 1;
      if (this.prev && this.fadeStart) {
        t = clamp((performance.now() - this.fadeStart) / 350, 0, 1);
        if (t < 1) this._drawPolys(ctx, map, this.prev, 1 - t);
        else { this.prev = null; this.fadeStart = 0; }
      }
      this._drawPolys(ctx, map, fc, t);
      // Labels, decluttered, largest first. Suppressed while a map theatre plays.
      const theatre = window.MapTheatre && window.MapTheatre.active;
      const useEntities = window.HistoricalEntities && window.HistoricalEntities.ready;
      const all = (fc.labels || []).slice().sort((a, b) => b.area - a.area);
      const states = all.filter((l) => l.kind !== "culture").slice(0, 16);
      const cultures = all.filter((l) => l.kind === "culture").slice(0, fc.year < -1000 ? 8 : 3);
      const labels = states.concat(cultures);
      const placed = [];
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (!theatre && !useEntities) for (const lb of labels) {
        const pos = map.project(lb.lon, lb.lat);
        if (pos.x < 30 || pos.x > map.W - 30 || pos.y < 24 || pos.y > map.H - 24) continue;
        const name = this.lang === "zh" && lb.zh ? lb.zh : lb.name;
        const culture = lb.kind === "culture";
        const size = (culture ? clamp(9.5 + Math.sqrt(lb.area) * 0.12, 9.5, 12) : clamp(11 + Math.sqrt(lb.area) * 0.2, 11, 15)) * (map.W < 600 ? 0.85 : 1);
        ctx.font = (culture ? "italic 400 " : "500 ") + size.toFixed(1) + "px " + (this.lang === "zh" ? "'Songti SC','Noto Serif SC',serif" : "Georgia,serif");
        const w = ctx.measureText(name).width;
        if (w > map.W * 0.5) continue;
        const r = [pos.x - w / 2 - 5, pos.y - size / 2 - 3, pos.x + w / 2 + 5, pos.y + size / 2 + 3];
        let hit = false;
        for (const q of placed) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) { hit = true; break; }
        if (hit) continue;
        placed.push(r);
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = "rgba(247,241,229,0.86)";
        ctx.strokeText(name, pos.x, pos.y);
        ctx.fillStyle = culture ? "rgba(78,66,50,0.62)" : "rgba(52,40,27,0.92)";
        ctx.fillText(name, pos.x, pos.y);
      }
      ctx.restore();
      return true;
    },

    _trace(ctx, map, geom) {
      const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
      ctx.beginPath();
      for (const poly of polys) {
        for (const ring of poly) {
          for (let i = 0; i < ring.length; i++) {
            const p = map.project(ring[i][0], ring[i][1]);
            if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.closePath();
        }
      }
    },
  });

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function geometryBBox(geom) {
    if (!geom) return null;
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const poly of polys) {
      for (const ring of poly) {
        for (const pt of ring) {
          const x = pt[0], y = pt[1];
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    return Number.isFinite(x0) ? [x0, y0, x1, y1] : null;
  }
  function ringContains(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function pointInGeometry(x, y, geom) {
    if (!geom) return false;
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
    for (const poly of polys) {
      if (!poly || !poly[0] || !ringContains(x, y, poly[0])) continue;
      let hole = false;
      for (let k = 1; k < poly.length; k++) {
        if (ringContains(x, y, poly[k])) { hole = true; break; }
      }
      if (!hole) return true;
    }
    return false;
  }
})();
