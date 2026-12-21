/* 寰宇时序 · State births and dissolutions
   Ambient map layer: new states bloom, old states fade, at their year. */
(function () {
  "use strict";
  const A = window.WORLD_ATLAS;
  const TAU = Math.PI * 2;
  let byKey = {};
  const S = (window.StateChanges = {
    map: null,
    lang: "zh",
    init(map) { this.map = map; this.rebuild(); },
    setLang(lang) { this.lang = lang; },
    rebuild() {
      byKey = {};
      if (!this.map || !this.map.features) return;
      for (const f of this.map.features) {
        const p = f.properties;
        if (p.iso3 && p.iso3 !== "-99") byKey[p.iso3] = f;
        if (p.iso2 && p.iso2 !== "-99") byKey[p.iso2] = f;
        byKey[p.n] = f;
      }
    },
    changes() {
      const d = A.stateChanges;
      if (!d) return [];
      return (d.births || []).map((x) => Object.assign({ type: "birth" }, x))
        .concat((d.dissolutions || []).map((x) => Object.assign({ type: "dissolution" }, x)));
    },
    near(year, windowYears) {
      const w = windowYears == null ? 1 : windowYears;
      return this.changes().filter((x) => Math.abs(x.year - year) <= w);
    },
    draw(ctx, map, now) {
      if (!map.toggles.stateChanges || map.theatreActive) return;
      if (window.PolityLifecycle) window.PolityLifecycle.draw(ctx, map, now);
      if (!A.stateChanges) return;
      const list = this.near(map.year, 1);
      if (!list.length) return;
      const p = now / 1000;
      const placed = [];
      let shown = 0;
      const births = list.filter((x) => x.type === "birth");
      for (const x of list) {
        const pos = map.project(x.lon, x.lat);
        if (pos.x < -30 || pos.x > map.W + 30 || pos.y < -30 || pos.y > map.H + 30) continue;
        const birth = x.type === "birth";
        const col = birth ? "#3f7a5a" : "#7a6a66";
        const yearDiff = map.year - x.year;
        // country bloom
        if (birth) {
          const f = byKey[x.key] || (x.iso2 && byKey[x.iso2]) || (x.iso3 && byKey[x.iso3]);
          if (f) {
            map._trace(ctx, f);
            ctx.fillStyle = "rgba(63,122,90," + (0.11 + 0.03 * Math.sin(p * 2)) + ")";
            ctx.fill("evenodd");
            ctx.strokeStyle = "rgba(63,122,90,0.7)";
            ctx.lineWidth = 1.1;
            ctx.setLineDash([4, 4]);
            ctx.lineDashOffset = -p * 10;
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        // pulse
        const phase = ((p * 0.5 + (x.year % 7) * 0.13) % 1);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, birth ? 7 + phase * 22 : 20 - phase * 14, 0, TAU);
        ctx.strokeStyle = hexA(col, birth ? 0.55 * (1 - phase) : 0.35 * (1 - phase));
        ctx.lineWidth = 1.3;
        ctx.stroke();
        // glyph
        if (birth) {
          ctx.strokeStyle = col; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(pos.x + 4, pos.y + 2); ctx.lineTo(pos.x + 4, pos.y - 11); ctx.stroke();
          ctx.fillStyle = col; ctx.fillRect(pos.x + 4, pos.y - 11, 7, 5);
          glow(ctx, pos.x, pos.y, 16, "#6aa07a", 0.2);
        } else {
          ctx.strokeStyle = col; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(pos.x, pos.y, 6, 0.2, Math.PI * 0.9); ctx.stroke();
          ctx.beginPath(); ctx.arc(pos.x, pos.y, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pos.x - 4, pos.y - 4); ctx.lineTo(pos.x + 4, pos.y + 4); ctx.stroke();
        }
        // labels (limited, decluttered)
        if (shown < 6 || map.view.zoom >= 2.2) {
          const name = this.lang === "zh" ? (x.name.zh || x.name.en) : (x.name[this.lang] || x.name.en || x.name.zh);
          const bornL = { zh: "新生", en: "born", es: "nace", fr: "naissance", ar: "قيام" }[this.lang] || "born";
          const endL = { zh: "消亡", en: "ended", es: "cae", fr: "chute", ar: "زوال" }[this.lang] || "ended";
          const text = name + " · " + x.year + " " + (birth ? bornL : endL);
          ctx.font = "500 9px " + (this.lang === "zh" ? "'PingFang SC',sans-serif" : "Georgia,serif");
          const w = ctx.measureText(text).width;
          const r = [pos.x - w / 2 - 4, pos.y - 30, pos.x + w / 2 + 4, pos.y - 17];
          let hit = false;
          for (const q of placed) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) { hit = true; break; }
          if (!hit) {
            placed.push(r);
            ctx.fillStyle = "rgba(250,246,238,0.86)";
            if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 2); ctx.fill(); }
            ctx.strokeStyle = hexA(col, 0.4); ctx.lineWidth = 0.7; ctx.stroke();
            ctx.fillStyle = "rgba(48,38,28,0.9)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(text, pos.x, (r[1] + r[3]) / 2);
            shown++;
          }
        }
      }
      // cluster summary for a crowded year such as 1960
      if (list.length > 7) {
        const c = list.reduce((a, x) => { const q = map.project(x.lon, x.lat); a.x += q.x; a.y += q.y; return a; }, { x: 0, y: 0 });
        c.x /= list.length; c.y /= list.length;
        const sumL = { zh: " 个国家新生/消亡", en: " state changes", es: " cambios estatales", fr: " changements d'État", ar: " تغيرات دول" }[this.lang] || " state changes";
        const text = map.year + " · " + list.length + sumL;
        ctx.font = "500 10px " + (this.lang === "zh" ? "'PingFang SC',sans-serif" : "Georgia,serif");
        const w = ctx.measureText(text).width;
        ctx.fillStyle = "rgba(250,246,238,0.94)";
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(c.x - w / 2 - 7, c.y - 44, w + 14, 19, 3); ctx.fill(); }
        ctx.strokeStyle = "rgba(63,122,90,0.5)"; ctx.lineWidth = 0.8; ctx.stroke();
        ctx.fillStyle = "#3f6f58"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(text, c.x, c.y - 34);
      }
    },
  });

  /* ── Polity Lifecycle Engine (v5 M1-A) ───────────────────────────────
     Lazy-loaded macro polity states, gap-filling extent glow, capital
     founding/fall stamps, and predecessor→successor inheritance arcs. */
  const END_CAUSE = {
    conquest: ["被征服", "Conquest"],
    uprising: ["起义覆灭", "Uprising"],
    revolution: ["革命更替", "Revolution"],
    dissolution: ["和平解体", "Dissolution"],
    abdication: ["禅让退位", "Abdication"],
    defeat: ["战败瓦解", "Defeat"],
    fragmentation: ["分裂瓦解", "Fragmented"],
    ongoing: ["存续中", "Ongoing"],
  };
  const PHASE_LABEL = {
    founding: ["建", "Found"],
    expansion: ["兴", "Rise"],
    peak: ["盛", "Peak"],
    fragmentation: ["裂", "Split"],
    fall: ["亡", "Fall"],
  };

  function isGapYear(y) {
    return (y >= -250 && y <= 0) || (y >= 501 && y <= 999) || (y >= 1100 && y <= 1299) || (y >= 1916 && y <= 1924);
  }
  function interpState(pol, year) {
    const sts = pol.stages || [];
    if (!sts.length) return { phase: year <= pol.from + 10 ? "founding" : (pol.to < 2026 && year >= pol.to - 4 ? "fall" : "peak"), scale: 1 };
    let prev = sts[0], next = sts[sts.length - 1];
    if (year <= prev.year) return { phase: prev.phase, scale: prev.scale };
    if (year >= next.year) return { phase: next.phase, scale: next.scale };
    for (let i = 0; i < sts.length - 1; i++) {
      if (year >= sts[i].year && year <= sts[i + 1].year) {
        prev = sts[i]; next = sts[i + 1];
        break;
      }
    }
    const t = (year - prev.year) / Math.max(1, next.year - prev.year);
    return { phase: prev.phase, scale: prev.scale + (next.scale - prev.scale) * t };
  }

  let lcData = null, lcById = {}, lcLoading = false;
  const PL = (window.PolityLifecycle = {
    selectedId: null,
    lang: "zh",
    get ready() { return !!lcData; },
    setLang(lang) { this.lang = lang; },
    load(url) {
      if (lcData || lcLoading) return;
      lcLoading = true;
      fetch(url)
        .then((r) => { if (!r.ok) throw new Error("lifecycle " + r.status); return r.json(); })
        .then((d) => {
          lcData = d; lcById = {};
          for (const p of (d.polities || [])) lcById[p.id] = p;
          lcLoading = false;
          if (S.map) S.map._fxDirty = true;
          window.dispatchEvent(new CustomEvent("lifecycleload"));
        })
        .catch((e) => { lcLoading = false; console.warn("PolityLifecycle unavailable:", e.message); });
    },
    all() { return lcData ? lcData.polities : []; },
    lanes() { return lcData ? lcData.lanes : []; },
    chains() { return lcData ? lcData.chains : []; },
    get(id) { return lcById[id] || null; },
    endLabel(code) { const a = END_CAUSE[code] || END_CAUSE.dissolution; return this.lang === "zh" ? a[0] : a[1]; },
    phaseLabel(ph) { const a = PHASE_LABEL[ph] || PHASE_LABEL.peak; return this.lang === "zh" ? a[0] : a[1]; },
    stateAt(pol, year) { return interpState(pol, year); },
    activeAt(year) {
      if (!lcData) return [];
      const out = [];
      for (const p of lcData.polities) {
        if (year >= p.from && year <= p.to) {
          const st = interpState(p, year);
          out.push(Object.assign({ polity: p }, st));
        }
      }
      return out;
    },
    recentTransitions(year) {
      if (!lcData) return [];
      return lcData.polities.filter((p) =>
        (year >= p.from - 1 && year <= p.from + 4) ||
        (p.to < 2026 && year >= p.to - 2 && year <= p.to + 4)
      );
    },
    select(id) {
      this.selectedId = id && lcById[id] ? id : null;
      if (S.map) S.map._fxDirty = true;
      window.dispatchEvent(new CustomEvent("lifecycleselect", { detail: { id: this.selectedId } }));
    },
    _drawArc(ctx, map, a, b, col, p, reduce) {
      const pa = map.project(a[1], a[0]), pb = map.project(b[1], b[0]);
      const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy);
      if (len < 16) return;
      const mx = (pa.x + pb.x) / 2 - (dy / len) * Math.min(48, len * 0.22);
      const my = (pa.y + pb.y) / 2 + (dx / len) * Math.min(48, len * 0.22);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
      ctx.strokeStyle = hexA(col, 0.72); ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]); if (!reduce) ctx.lineDashOffset = -p * 14;
      ctx.stroke(); ctx.setLineDash([]);
      const ang = Math.atan2(pb.y - my, pb.x - mx);
      ctx.translate(pb.x, pb.y); ctx.rotate(ang);
      ctx.fillStyle = hexA(col, 0.9);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -3.5); ctx.lineTo(-8, 3.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    },
    draw(ctx, map, now) {
      if (!lcData || !map.toggles.stateChanges || map.theatreActive) return;
      const y = map.year, p = now / 1000, reduce = !!map.reduceMotion;
      const gap = isGapYear(y), sel = this.selectedId ? lcById[this.selectedId] : null;
      const drawSet = new Set();
      for (const pol of lcData.polities) {
        const isSel = sel && sel.id === pol.id;
        const isFound = y >= pol.from - 1 && y <= pol.from + 10;
        const isFall = pol.to < 2026 && y >= pol.to - 2 && y <= pol.to + 5;
        const isActive = y >= pol.from && y <= pol.to;
        if (isSel || isFound || isFall || (gap && isActive)) drawSet.add(pol);
      }
      if (!drawSet.size) return;

      const placed = [];
      for (const pol of drawSet) {
        if (!pol.core || !pol.capital) continue;
        const isSel = sel && sel.id === pol.id;
        const isFall = pol.to < 2026 && y >= pol.to - 1 && y <= pol.to + 5;
        const isFound = y >= pol.from - 1 && y <= pol.from + 10;
        const st = interpState(pol, Math.min(pol.to, Math.max(pol.from, y)));
        const col = isFall ? "#7c4c46" : pol.color;
        const cPos = map.project(pol.core[1], pol.core[0]);
        const ePos = map.project(pol.core[1] + pol.core[2] * st.scale, pol.core[0]);
        const nPos = map.project(pol.core[1], pol.core[0] + pol.core[3] * st.scale);
        const rx = Math.max(18, Math.abs(ePos.x - cPos.x));
        const ry = Math.max(14, Math.abs(nPos.y - cPos.y));
        const rMax = Math.max(rx, ry);

        // Feathered radial polity core
        ctx.save();
        ctx.translate(cPos.x, cPos.y);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
        g.addColorStop(0, hexA(col, isSel ? 0.28 : (isFall ? 0.12 : 0.17)));
        g.addColorStop(0.7, hexA(col, isSel ? 0.13 : 0.06));
        g.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
        if (st.phase === "peak" || isSel || st.phase === "fragmentation" || isFall) {
          ctx.beginPath(); ctx.arc(0, 0, rx * 0.92, 0, TAU);
          ctx.strokeStyle = hexA(st.phase === "peak" ? "#c2933a" : col, isSel ? 0.72 : (isFall ? 0.38 : 0.45));
          ctx.lineWidth = isSel ? 1.8 : 1.1;
          if (st.phase === "fragmentation" || isFall) ctx.setLineDash([6, 4]);
          ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.restore();

        // Capital stamp
        const cap = map.project(pol.capital[1], pol.capital[0]);
        if (cap.x >= -24 && cap.x <= map.W + 24 && cap.y >= -24 && cap.y <= map.H + 24) {
          if (isFound && !reduce) {
            const ph = (p * 0.45) % 1;
            ctx.beginPath(); ctx.arc(cap.x, cap.y, 6 + ph * 22, 0, TAU);
            ctx.strokeStyle = hexA("#c2933a", 0.52 * (1 - ph)); ctx.lineWidth = 1.2; ctx.stroke();
          }
          if (isFall) {
            ctx.strokeStyle = "#8a3a30"; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(cap.x, cap.y, 7.5, 0.3, Math.PI * 0.95); ctx.stroke();
            ctx.beginPath(); ctx.arc(cap.x, cap.y, 7.5, Math.PI * 1.15, Math.PI * 1.88); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cap.x - 4, cap.y - 4); ctx.lineTo(cap.x + 4, cap.y + 4);
            ctx.moveTo(cap.x + 4, cap.y - 4); ctx.lineTo(cap.x - 4, cap.y + 4); ctx.stroke();
          } else {
            ctx.fillStyle = st.phase === "peak" || isSel ? "#c2933a" : col;
            ctx.strokeStyle = "rgba(250,246,238,0.94)"; ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.arc(cap.x, cap.y, isSel ? 5.2 : 3.8, 0, TAU); ctx.fill(); ctx.stroke();
          }

          // Label chip (decluttered)
          if (isSel || isFound || isFall || (gap && rMax > 26)) {
            const nm = this.lang === "zh" ? pol.name.zh : pol.name.en;
            const tag = isFall ? nm + " · " + this.endLabel(pol.endCause) : (isFound ? nm + " · " + this.phaseLabel("founding") : nm + (st.phase === "peak" ? " · " + this.phaseLabel("peak") : ""));
            ctx.font = (isSel ? "600 10.5px " : "500 9.5px ") + (this.lang === "zh" ? "'PingFang SC',sans-serif" : "Georgia,serif");
            const w = ctx.measureText(tag).width;
            const r = [cap.x - w / 2 - 5, cap.y - 26, cap.x + w / 2 + 5, cap.y - 12];
            let hit = false;
            if (!isSel) for (const q of placed) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) { hit = true; break; }
            if (!hit) {
              placed.push(r);
              ctx.fillStyle = isSel ? "rgba(252,246,232,0.96)" : "rgba(250,246,238,0.84)";
              ctx.beginPath();
              if (ctx.roundRect) ctx.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 3);
              else ctx.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
              ctx.fill();
              ctx.strokeStyle = hexA(col, isSel ? 0.85 : 0.45); ctx.lineWidth = isSel ? 1.1 : 0.7; ctx.stroke();
              ctx.fillStyle = isFall ? "#6f2e28" : "#3a2d20";
              ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.fillText(tag, cap.x, (r[1] + r[3]) / 2);
            }
          }
        }

        // Inheritance arcs on selection or during dissolution window
        if (isSel || isFall) {
          for (const sid of (pol.successors || [])) {
            const suc = lcById[sid];
            if (suc && suc.capital) this._drawArc(ctx, map, pol.capital, suc.capital, isSel ? "#b98a34" : "#8a4a3a", p, reduce);
          }
        }
        if (isSel) {
          for (const pid of (pol.predecessors || [])) {
            const pre = lcById[pid];
            if (pre && pre.capital) this._drawArc(ctx, map, pre.capital, pol.capital, "#5b7191", p, reduce);
          }
        }
      }
    },
  });
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function glow(ctx, x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(color, a)); g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
})();
