/* ═══════════════════════════════════════════════════════════
   寰宇时序 · v5 M4 Spatial Dynamics Layer (100% lazy-loaded)
   Forms 4 (Diffusion), 6 (Network Growth), 7 (Center Shift).
   Zero FIRST_SCREEN weight; injects its own scoped stylesheet.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const hexA = (hex, a) => {
    const n = parseInt((hex || "#8c5a2b").slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const fmtY = (y, zh) => (y < 0 ? (zh ? `前${-y}` : `${-y} BCE`) : String(y));

  const CSS = `
#spatial-layer-bar {
  position: fixed; left: 50%; top: 62px; transform: translateX(-50%);
  width: min(640px, calc(100vw - 20px)); max-width: calc(100vw - 16px);
  box-sizing: border-box; z-index: 54;
  background: rgba(248, 243, 232, 0.95); backdrop-filter: blur(8px);
  border: 1px solid rgba(146, 104, 42, 0.52); border-radius: 8px;
  box-shadow: 0 6px 22px rgba(36, 26, 14, 0.18);
  padding: 7px 10px; color: #2e2217; font-family: 'PingFang SC','Noto Serif SC',sans-serif;
}
.sp-row { display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
.sp-row::-webkit-scrollbar { display: none; }
.sp-tabs { display: flex; gap: 4px; flex: 0 0 auto; }
.sp-tab, .sp-chip, .sp-btn {
  border: 1px solid rgba(120,96,64,0.32); background: rgba(255,252,246,0.92);
  color: #3a2d20; border-radius: 4px; padding: 2px 8px; font-size: 10.5px;
  cursor: pointer; white-space: nowrap; flex: 0 0 auto;
}
.sp-tab.active { background: #a83e2c; border-color: #a83e2c; color: #fbf4e6; font-weight: 600; }
.sp-chip.active { background: rgba(168,62,44,0.12); border-color: #a83e2c; color: #7e281a; font-weight: 600; }
.sp-btn:hover, .sp-chip:hover { border-color: #a83e2c; color: #8c301f; }
.sp-btn.playing { background: #a83e2c; border-color: #a83e2c; color: #fbf4e6; font-weight: 600; }
.sp-close { margin-left: auto; padding: 1px 7px; font-size: 14px; line-height: 1.2; flex: 0 0 auto; }
.sp-chips { margin-top: 5px; display: flex; gap: 5px; overflow-x: auto; scrollbar-width: none; }
.sp-chips::-webkit-scrollbar { display: none; }
.sp-meta { margin-top: 4px; font-size: 10px; color: #544535; display: flex; align-items: center; gap: 8px; }
.sp-sum { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sp-stat { flex: 0 0 auto; color: #8c3f2b; font-weight: 600; font-variant-numeric: tabular-nums; }
@media (max-width: 720px) {
  #spatial-layer-bar { top: auto; bottom: 158px; width: calc(100vw - 12px); padding: 6px 8px; }
  .sp-tab, .sp-chip, .sp-btn { font-size: 10px; padding: 2px 6px; }
  .sp-meta { flex-wrap: wrap; gap: 4px; }
  .sp-sum { white-space: normal; line-height: 1.3; font-size: 9.5px; }
}
`;

  function ensureCSS() {
    if (document.getElementById("spatial-layers-css")) return;
    const s = document.createElement("style");
    s.id = "spatial-layers-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  let dataCache = null, dataP = null;
  function loadData(ver) {
    if (dataCache) return Promise.resolve(dataCache);
    if (dataP) return dataP;
    const q = ver ? `?v=${ver}` : "";
    dataP = fetch("data/spatial_layers.json" + q)
      .then((r) => { if (!r.ok) throw new Error("spatial_layers " + r.status); return r.json(); })
      .then((d) => { dataCache = d; return d; })
      .catch((e) => { dataP = null; throw e; });
    return dataP;
  }

  // Antimeridian-safe quadratic curve helper
  function arcPoint(map, aLat, aLon, bLat, bLon, u) {
    let dLon = bLon - aLon;
    if (dLon > 180) dLon -= 360;
    if (dLon < -180) dLon += 360;
    const lon = aLon + dLon * u;
    const normLon = lon > 180 ? lon - 360 : lon < -180 ? lon + 360 : lon;
    const lat = aLat + (bLat - aLat) * u + Math.sin(Math.PI * u) * Math.min(8, Math.abs(dLon) * 0.08 + 1.4);
    return map.project(normLon, lat);
  }

  function drawCurvedEdge(ctx, map, a, b, color, width, dash, progress) {
    const steps = 18;
    const maxS = Math.max(1, Math.round(steps * progress));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    let prev = null;
    for (let i = 0; i <= maxS; i++) {
      const p = arcPoint(map, a.lat, a.lon, b.lat, b.lon, i / steps);
      if (prev && Math.abs(p.x - prev.x) > map.W * 0.45) {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
      } else if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
      prev = p;
    }
    ctx.stroke();
    ctx.restore();
    return prev;
  }

  function drawLabelPill(ctx, text, x, y, placed, bg, fg) {
    ctx.font = "600 9.5px 'PingFang SC',sans-serif";
    const w = ctx.measureText(text).width;
    const box = [x - w / 2 - 4, y - 19, x + w / 2 + 4, y - 6];
    if (placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) return;
    placed.push(box);
    ctx.fillStyle = bg || "rgba(250,246,238,0.92)";
    ctx.beginPath(); ctx.roundRect(box[0], box[1], box[2] - box[0], box[3] - box[1], 2.5); ctx.fill();
    ctx.strokeStyle = "rgba(146,104,42,0.45)"; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = fg || "#322416"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, x, (box[1] + box[3]) / 2);
  }

  const SL = (window.SpatialLayers = {
    active: false,
    lang: "zh",
    form: "diffusion",
    datasetId: "paper-westward",
    data: null,
    host: null,
    playing: false,
    _playTimer: null,
    _lastYear: null,
    _bar: null,

    _tr(o) { return o ? (this.lang === "zh" ? o.zh : (o.en || o.zh)) : ""; },

    _statText(ds, curY) {
      const zh = this.lang === "zh";
      return `${fmtY(ds.from, zh)}–${fmtY(ds.to, zh)} · ${zh ? "当前" : "Now"} ${fmtY(curY, zh)}`;
    },

    _stopPlay(refreshBtn) {
      this.playing = false;
      if (this._playTimer) { clearInterval(this._playTimer); this._playTimer = null; }
      if (refreshBtn && this._bar) {
        const pb = this._bar.querySelector('[data-sp-act="play"]');
        if (pb) { pb.classList.remove("playing"); pb.textContent = this.lang === "zh" ? "演进" : "Play"; }
      }
    },

    togglePlay() {
      if (!this.data || !this.host || !this.host.setYear) return;
      if (this.playing) { this._stopPlay(true); return; }
      const ds = this.data.datasets.find((d) => d.id === this.datasetId);
      if (!ds) return;
      if (this.host.map && this.host.map.reduceMotion) {
        this.host.setYear(ds.to);
        this._renderUI();
        return;
      }
      const curY = (this.host.state && this.host.state.year) || ds.from;
      const startY = curY >= ds.from && curY < ds.to ? curY : ds.from;
      const span = Math.max(1, ds.to - startY);
      const t0 = performance.now();
      const dur = Math.max(4000, Math.min(9000, 9000 * (span / Math.max(1, ds.to - ds.from))));
      this.playing = true;
      this.host.setYear(startY);
      const pb = this._bar && this._bar.querySelector('[data-sp-act="play"]');
      if (pb) { pb.classList.add("playing"); pb.textContent = this.lang === "zh" ? "暂停" : "Pause"; }
      this._playTimer = setInterval(() => {
        if (!this.active || !this.playing) { this._stopPlay(true); return; }
        const u = Math.min(1, (performance.now() - t0) / dur);
        const y = Math.round(startY + span * u);
        this.host.setYear(y);
        if (this.host.map) this.host.map._fxDirty = true;
        if (u >= 1) this._stopPlay(true);
      }, 66);
    },

    setLang(lang) {
      this.lang = lang || "zh";
      if (this.active) this._renderUI();
    },

    async open(hostCtx, presetId) {
      this.host = hostCtx || this.host || {};
      this.lang = (this.host.state && this.host.state.lang) || this.lang;
      const ver = (document.querySelector('script[src*="spatial-layers.js"]')?.src.match(/v=([^&]+)/) || [])[1] || "";
      const data = await loadData(ver);
      ensureCSS();
      this.data = data;
      this.active = true;
      const btn = document.getElementById("tl-spatial-btn");
      if (btn) btn.setAttribute("aria-expanded", "true");
      if (presetId && data.datasets.some((d) => d.id === presetId)) {
        this.select(presetId, true);
      } else {
        this.select(this.datasetId || data.datasets[0].id, true);
      }
      return true;
    },

    close() {
      this._stopPlay(false);
      this.active = false;
      this._lastYear = null;
      const btn = document.getElementById("tl-spatial-btn");
      if (btn) btn.setAttribute("aria-expanded", "false");
      if (this._bar) this._bar.hidden = true;
      if (this.host && this.host.map) { this.host.map._fxDirty = true; this.host.map.drawBase(); }
    },

    select(id, jumpYear) {
      if (!this.data) return;
      this._stopPlay(false);
      const ds = this.data.datasets.find((d) => d.id === id) || this.data.datasets[0];
      if (!ds) return;
      this.datasetId = ds.id;
      this.form = ds.form;
      if (this.host && this.host.map) {
        if (ds.camera) this.host.map.flyTo(ds.camera[0], ds.camera[1], ds.camera[2], 520);
        if (jumpYear && this.host.setYear) {
          const targetY = ds.form === "center" ? ds.stops[Math.min(2, ds.stops.length - 1)].year : ds.to;
          this.host.setYear(targetY);
        }
        this.host.map._fxDirty = true;
      }
      this._renderUI();
    },

    _renderUI() {
      if (!this.data) return;
      if (!this._bar) {
        this._bar = document.createElement("aside");
        this._bar.id = "spatial-layer-bar";
        this._bar.setAttribute("role", "region");
        this._bar.setAttribute("aria-label", "文明脉络图层 / Spatial layers");
        document.body.appendChild(this._bar);
      }
      this._bar.hidden = false;
      const zh = this.lang === "zh";
      const ds = this.data.datasets.find((d) => d.id === this.datasetId) || this.data.datasets[0];
      const curY = (this.host && this.host.state && this.host.state.year) || ds.to;
      if (this._bar && !this._bar.hidden && curY !== this._lastYear) {
        const stEl = this._bar.querySelector(".sp-stat");
        if (stEl) stEl.textContent = this._statText(ds, curY);
        this._lastYear = curY;
      }
      const chips = this.data.datasets.filter((d) => d.form === this.form);
      this._bar.innerHTML = `
        <div class="sp-row">
          <div class="sp-tabs">
            ${this.data.forms.map((f) => `<button type="button" class="sp-tab${f.id === this.form ? " active" : ""}" data-sp-form="${f.id}">${zh ? f.zh : f.en}</button>`).join("")}
          </div>
          <button type="button" class="sp-btn${this.playing ? " playing" : ""}" data-sp-act="play">${this.playing ? (zh ? "暂停" : "Pause") : (zh ? "演进" : "Play")}</button>
          <button type="button" class="sp-btn" data-sp-act="full">${zh ? "全期" : "Full"}</button>
          <button type="button" class="sp-btn" data-sp-act="mid">${zh ? "中段" : "Mid"}</button>
          <button type="button" class="sp-btn sp-close" data-sp-act="close" aria-label="${zh ? "关闭" : "Close"}">×</button>
        </div>
        <div class="sp-chips">
          ${chips.map((c) => `<button type="button" class="sp-chip${c.id === ds.id ? " active" : ""}" data-sp-id="${c.id}">${this._tr(c.title)}</button>`).join("")}
        </div>
        <div class="sp-meta">
          <span class="sp-sum">${this._tr(ds.summary)}</span>
          <span class="sp-stat">${this._statText(ds, curY)}</span>
        </div>`;
      this._lastYear = curY;
      this._bar.querySelectorAll("[data-sp-form]").forEach((b) => {
        b.onclick = () => {
          const first = this.data.datasets.find((d) => d.form === b.dataset.spForm);
          if (first) this.select(first.id, true);
        };
      });
      this._bar.querySelectorAll("[data-sp-id]").forEach((b) => {
        b.onclick = () => this.select(b.dataset.spId, true);
      });
      this._bar.querySelector('[data-sp-act="play"]').onclick = () => this.togglePlay();
      this._bar.querySelector('[data-sp-act="close"]').onclick = () => this.close();
      this._bar.querySelector('[data-sp-act="full"]').onclick = () => {
        this._stopPlay(true);
        if (this.host && this.host.setYear) this.host.setYear(ds.to);
        this._renderUI();
      };
      this._bar.querySelector('[data-sp-act="mid"]').onclick = () => {
        this._stopPlay(true);
        if (this.host && this.host.setYear) this.host.setYear(Math.round((ds.from + ds.to) / 2));
        this._renderUI();
      };
    },

    draw(ctx, map, ts) {
      if (!this.active || !this.data) return;
      const ds = this.data.datasets.find((d) => d.id === this.datasetId);
      if (!ds) return;
      const zh = this.lang === "zh";
      const curY = (this.host && this.host.state && this.host.state.year) || ds.to;
      if (this._bar && !this._bar.hidden && curY !== this._lastYear) {
        const stEl = this._bar.querySelector(".sp-stat");
        if (stEl) stEl.textContent = this._statText(ds, curY);
        this._lastYear = curY;
      }
      const reduce = !!map.reduceMotion;
      const p = ts / 1000;
      const placed = [];

      ctx.save();
      ctx.setTransform(map.dpr, 0, 0, map.dpr, 0, 0);

      if (ds.form === "flow") {
        const byId = Object.fromEntries(ds.nodes.map((n) => [n.id, n]));
        for (const e of ds.edges) {
          const a = byId[e.from], b = byId[e.to];
          if (!a || !b) continue;
          const active = curY >= e.year || curY >= ds.to;
          const w = 2.6 + (e.weight || 2) * 2.4;
          drawCurvedEdge(ctx, map, a, b, active ? hexA(ds.color, 0.34) : hexA(ds.color, 0.10), active ? w : 1.5, null, 1);
          drawCurvedEdge(ctx, map, a, b, active ? hexA(ds.color, 0.88) : hexA(ds.color, 0.22), active ? 1.8 : 0.9, active ? null : [4, 4], 1);
          if (active && !reduce) {
            for (let k = 0; k < 2; k++) {
              const u = (p * 0.30 + k * 0.5 + (Math.abs(e.year) % 5) * 0.11) % 1;
              const p0 = arcPoint(map, a.lat, a.lon, b.lat, b.lon, Math.max(0, u - 0.04));
              const p1 = arcPoint(map, a.lat, a.lon, b.lat, b.lon, u);
              if (Math.abs(p1.x - p0.x) > map.W * 0.4) continue;
              const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
              ctx.fillStyle = "#fbf4e6"; ctx.strokeStyle = ds.color; ctx.lineWidth = 1.1;
              ctx.beginPath(); ctx.moveTo(p1.x + Math.cos(ang) * 5, p1.y + Math.sin(ang) * 5);
              ctx.lineTo(p1.x - Math.cos(ang - 0.55) * 5, p1.y - Math.sin(ang - 0.55) * 5);
              ctx.lineTo(p1.x - Math.cos(ang + 0.55) * 5, p1.y - Math.sin(ang + 0.55) * 5);
              ctx.closePath(); ctx.fill(); ctx.stroke();
            }
          }
        }
        for (const n of ds.nodes) {
          const sp = map.project(n.lon, n.lat);
          if (sp.x < -20 || sp.x > map.W + 20 || sp.y < -20 || sp.y > map.H + 20) continue;
          const lit = curY >= n.year || curY >= ds.to;
          ctx.fillStyle = lit ? ds.color : "rgba(120,104,84,0.38)";
          ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, lit ? 5.2 : 3.2, 0, TAU); ctx.fill(); ctx.stroke();
          if (lit) drawLabelPill(ctx, `${this._tr(n.name)}`, sp.x, sp.y, placed);
        }
      } else if (ds.form === "diffusion") {
        const byId = Object.fromEntries(ds.nodes.map((n) => [n.id, n]));
        for (const e of ds.edges) {
          const a = byId[e.from], b = byId[e.to];
          if (!a || !b) continue;
          const active = curY >= e.year || curY >= ds.to;
          const edgeCol = active ? hexA(ds.color, 0.88) : hexA(ds.color, 0.20);
          drawCurvedEdge(ctx, map, a, b, edgeCol, active ? 2.4 : 1.1, active ? null : [4, 4], 1);
          if (active && !reduce) {
            const u = (p * 0.42 + (e.year % 7) * 0.13) % 1;
            const dp = arcPoint(map, a.lat, a.lon, b.lat, b.lon, u);
            ctx.fillStyle = "#fbf4e6"; ctx.strokeStyle = ds.color; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(dp.x, dp.y, 3.1, 0, TAU); ctx.fill(); ctx.stroke();
          }
        }
        for (const n of ds.nodes) {
          const sp = map.project(n.lon, n.lat);
          if (sp.x < -20 || sp.x > map.W + 20 || sp.y < -20 || sp.y > map.H + 20) continue;
          const lit = curY >= n.year || curY >= ds.to;
          if (lit && !reduce) {
            const r = 7 + ((p * 12 + (n.year % 11)) % 14);
            ctx.strokeStyle = hexA(ds.color, Math.max(0, 0.55 - (r - 7) / 22));
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, TAU); ctx.stroke();
          }
          ctx.fillStyle = lit ? (n.origin ? "#a83e2c" : ds.color) : "rgba(120,104,84,0.38)";
          ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = n.origin ? 2 : 1.2;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, n.origin ? 6.2 : (lit ? 4.5 : 3), 0, TAU); ctx.fill(); ctx.stroke();
          if (lit) drawLabelPill(ctx, `${this._tr(n.name)} ${fmtY(n.year, zh)}`, sp.x, sp.y, placed);
        }
      } else if (ds.form === "network") {
        const byId = Object.fromEntries(ds.nodes.map((n) => [n.id, n]));
        let activeEdges = 0;
        for (const e of ds.edges) {
          const a = byId[e.from], b = byId[e.to];
          if (!a || !b) continue;
          const built = curY >= e.year || curY >= ds.to;
          if (built) activeEdges++;
          const recent = built && Math.abs(curY - e.year) < 40;
          drawCurvedEdge(ctx, map, a, b, built ? (recent ? "#c87a24" : hexA(ds.color, 0.90)) : hexA(ds.color, 0.16), built ? (recent ? 3.2 : 2.3) : 1.0, built ? null : [3, 4], 1);
        }
        for (const n of ds.nodes) {
          const sp = map.project(n.lon, n.lat);
          if (sp.x < -20 || sp.x > map.W + 20 || sp.y < -20 || sp.y > map.H + 20) continue;
          const lit = curY >= n.year || curY >= ds.to;
          ctx.fillStyle = lit ? ds.color : "rgba(120,104,84,0.35)";
          ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, lit ? 5 : 3.2, 0, TAU); ctx.fill(); ctx.stroke();
          if (lit) drawLabelPill(ctx, this._tr(n.name), sp.x, sp.y, placed);
        }
        ctx.fillStyle = "rgba(250,246,238,0.92)"; ctx.strokeStyle = hexA(ds.color, 0.6); ctx.lineWidth = 1;
        const badge = zh ? `已贯通干线 ${activeEdges} / ${ds.edges.length}` : `Links ${activeEdges} / ${ds.edges.length}`;
        ctx.font = "600 10px 'PingFang SC',sans-serif";
        const bw = ctx.measureText(badge).width + 14;
        ctx.beginPath(); ctx.roundRect(14, map.H - 42, bw, 22, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ds.color; ctx.textAlign = "left"; ctx.textBaseline = "middle";
        ctx.fillText(badge, 21, map.H - 31);
      } else if (ds.form === "center") {
        const stops = ds.stops || [];
        let activeIdx = 0;
        for (let i = 0; i < stops.length; i++) {
          if (curY >= stops[i].year) activeIdx = i;
        }
        for (let i = 0; i < stops.length - 1; i++) {
          const a = stops[i], b = stops[i + 1];
          const done = i < activeIdx || curY >= ds.to;
          const endP = drawCurvedEdge(ctx, map, a, b, done ? hexA(ds.color, 0.85) : hexA(ds.color, 0.22), done ? 2.4 : 1.1, done ? null : [5, 4], 1);
          if (done && endP) {
            const p0 = arcPoint(map, a.lat, a.lon, b.lat, b.lon, 0.86);
            const ang = Math.atan2(endP.y - p0.y, endP.x - p0.x);
            ctx.fillStyle = ds.color;
            ctx.beginPath(); ctx.moveTo(endP.x, endP.y); ctx.lineTo(endP.x - Math.cos(ang - 0.45) * 8, endP.y - Math.sin(ang - 0.45) * 8); ctx.lineTo(endP.x - Math.cos(ang + 0.45) * 8, endP.y - Math.sin(ang + 0.45) * 8); ctx.closePath(); ctx.fill();
          }
        }
        // Draw active stop label first so it always wins de-overlap
        const order = stops.map((_, idx) => idx).sort((a, b) => (a === activeIdx ? -1 : b === activeIdx ? 1 : a - b));
        for (const i of order) {
          const st = stops[i];
          const sp = map.project(st.lon, st.lat);
          if (sp.x < -20 || sp.x > map.W + 20 || sp.y < -20 || sp.y > map.H + 20) continue;
          const isCur = i === activeIdx;
          if (isCur && !reduce) {
            const r = 10 + Math.sin(p * 4) * 3;
            ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, TAU); ctx.stroke();
          }
          ctx.fillStyle = isCur ? "#a83e2c" : (i < activeIdx ? ds.color : "rgba(120,104,84,0.45)");
          ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, isCur ? 8.5 : 6.5, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#fbf4e6"; ctx.font = "700 8px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(i + 1), sp.x, sp.y + 0.5);
          if (isCur || i === 0 || i === stops.length - 1 || i % 2 === 0) {
            drawLabelPill(ctx, `${i + 1}. ${this._tr(st.name)}`, sp.x, sp.y - 3, placed);
          }
        }
      }
      ctx.restore();
    },
  });
})();
