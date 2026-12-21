/* ═══════════════════════════════════════════════════════════
   寰宇时序 · v5 M1-B Entity Track & Time-Lens Engine (lazy-loaded)
   Sprite-first 2.5D rendering with copperplate silhouettes, 3-tier
   semantic zoom, certainty-encoded routes, Constantinople fixtures,
   time-lens playback bar, entity inspection cards & hover tooltips.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const hexA = (hex, a) => {
    const n = parseInt((hex || "#8a6a3f").slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  const CERT_LABEL = {
    confirmed: { zh: "确证", en: "Confirmed" },
    probable: { zh: "通说", en: "Probable" },
    conjectured: { zh: "推测", en: "Conjectured" },
  };

  const CSS = `
#sandbox-lens-bar {
  position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%);
  width: min(760px, calc(100vw - 20px)); max-width: calc(100vw - 16px);
  box-sizing: border-box; z-index: 62;
  background: rgba(248, 243, 232, 0.96); backdrop-filter: blur(8px);
  border: 1px solid rgba(146, 104, 42, 0.55); border-radius: 8px;
  box-shadow: 0 8px 28px rgba(36, 26, 14, 0.22);
  padding: 8px 12px; color: #2e2217; font-family: 'PingFang SC','Noto Serif SC',sans-serif;
}
.st-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.st-badge { background: #a83e2c; color: #fbf4e6; font-size: 9.5px; padding: 1px 6px; border-radius: 3px; font-weight: 600; white-space: nowrap; }
.st-title { font-family: 'Songti SC',Georgia,serif; font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 240px; }
.st-date { font-size: 11px; color: #8c3f2b; font-weight: 600; white-space: nowrap; margin-left: auto; font-variant-numeric: tabular-nums; }
.st-btn { border: 1px solid rgba(120,96,64,0.35); background: rgba(255,252,246,0.92); color: #3a2d20; border-radius: 4px; padding: 2px 7px; font-size: 10.5px; cursor: pointer; white-space: nowrap; }
.st-btn:hover { border-color: #a83e2c; color: #a83e2c; }
.st-btn.active { background: rgba(168,62,44,0.12); border-color: #a83e2c; color: #7e281a; font-weight: 600; }
.st-close { padding: 1px 7px; font-size: 14px; line-height: 1.2; }
.st-scrub-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
.st-scrub { flex: 1 1 auto; accent-color: #a83e2c; height: 4px; min-width: 60px; cursor: pointer; }
.st-legend { font-size: 9px; color: #6e5e4b; white-space: nowrap; display: flex; gap: 7px; align-items: center; }
.st-legend i { display: inline-block; width: 14px; height: 0; border-top: 1.8px solid #6e5e4b; vertical-align: middle; margin-right: 2px; }
.st-legend i.dash { border-top-style: dashed; }
.st-chapters { display: flex; gap: 4px; margin-top: 5px; overflow-x: auto; scrollbar-width: none; }
.st-chapters::-webkit-scrollbar { display: none; }
.st-caption { margin-top: 4px; font-size: 10px; color: #544535; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.st-weaponry { display: flex; align-items: center; gap: 6px; margin-top: 4px; padding-top: 4px; border-top: 1px dashed rgba(146,104,42,0.28); font-size: 9.5px; color: #4d3f30; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.st-w-tag { padding: 1px 5px; border-radius: 3px; color: #fbf4e6; font-weight: 600; flex: 0 0 auto; font-size: 9px; }
.st-w-tag.cold { background: #7e5a32; }
.st-w-tag.transitional { background: #a85f28; }
.st-w-tag.gunpowder { background: #4a545e; }
.st-w-tag.civic { background: #3f7368; }
.st-w-tag.memorial { background: #5a5e63; }
.st-w-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
#sandbox-entity-card {
  position: fixed; left: 16px; top: 88px; width: min(296px, calc(100vw - 24px));
  box-sizing: border-box; z-index: 64;
  background: rgba(250, 246, 238, 0.97); border: 1px solid rgba(146,104,42,0.58);
  border-radius: 7px; box-shadow: 0 10px 26px rgba(36,26,14,0.22);
  padding: 10px 12px; color: #2e2217; font-size: 11px;
}
.se-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; }
.se-head b { font-family: 'Songti SC',Georgia,serif; font-size: 14px; }
.se-arch { font-size: 10px; color: #8c5f28; margin: 2px 0 6px; font-weight: 600; }
.se-kv { display: grid; grid-template-columns: 58px 1fr; gap: 2px 6px; font-size: 10.5px; line-height: 1.4; margin-bottom: 6px; }
.se-kv span:nth-child(odd) { color: #7a6a58; }
.se-note { font-size: 10px; color: #4d3f30; line-height: 1.42; border-top: 1px dashed rgba(146,104,42,0.32); padding-top: 5px; margin-bottom: 7px; }
.se-acts { display: flex; gap: 6px; align-items: center; }
.se-cert { margin-left: auto; font-size: 9.5px; padding: 1px 6px; border-radius: 3px; background: rgba(146,104,42,0.14); color: #6e4e1c; }
#sandbox-hover-tip {
  position: fixed; z-index: 66; pointer-events: none; max-width: 260px;
  background: rgba(38,29,20,0.95); color: #fbf4e6; font-size: 10px; line-height: 1.42;
  padding: 5px 9px; border-radius: 5px; box-shadow: 0 4px 12px rgba(0,0,0,0.28);
  border: 1px solid rgba(217,164,65,0.48); white-space: normal;
}
#sandbox-hover-tip b { font-size: 11px; color: #f6e3b6; display: block; margin-bottom: 1px; }
#sandbox-hover-tip span { display: block; opacity: 0.92; }
@media (max-width: 720px) {
  #sandbox-lens-bar { bottom: 8px; padding: 7px 9px; width: calc(100vw - 12px); }
  .st-title { max-width: 150px; font-size: 12px; }
  .st-legend { display: none; }
  #sandbox-entity-card { left: 8px; right: 8px; top: auto; bottom: 138px; width: auto; max-height: 40vh; overflow-y: auto; }
}
`;

  function ensureCSS() {
    if (document.getElementById("sandbox-tracks-css")) return;
    const s = document.createElement("style");
    s.id = "sandbox-tracks-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  let dataCache = null, dataPromise = null;
  function loadData(version) {
    if (window._SANDBOX_DATA) { dataCache = window._SANDBOX_DATA; return Promise.resolve(dataCache); }
    if (dataCache) return Promise.resolve(dataCache);
    if (dataPromise) return dataPromise;
    const q = version ? `?v=${version}` : "";
    dataPromise = fetch("data/sandbox_tracks.json" + q)
      .then((r) => { if (!r.ok) throw new Error("sandbox_tracks " + r.status); return r.json(); })
      .then((d) => { dataCache = d; return d; })
      .catch((e) => { dataPromise = null; throw e; });
    return dataPromise;
  }

  function sampleEntity(ent, t) {
    const pts = ent.pts || [];
    if (!pts.length) return null;
    if (t <= pts[0][0]) return { lat: pts[0][1], lon: pts[0][2], ang: 0 };
    const last = pts[pts.length - 1];
    if (t >= last[0]) {
      const prev = pts[pts.length - 2] || last;
      return { lat: last[1], lon: last[2], ang: Math.atan2(last[1] - prev[1], last[2] - prev[2]) };
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const u = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
        let dLon = b[2] - a[2];
        if (dLon > 180) dLon -= 360;
        if (dLon < -180) dLon += 360;
        const lon = ((a[2] + dLon * u + 540) % 360) - 180;
        const lat = lerp(a[1], b[1], u);
        return { lat, lon, dLon, dLat: b[1] - a[1] };
      }
    }
    return { lat: last[1], lon: last[2], dLon: 0, dLat: 0 };
  }

  function traceSafeLine(ctx, map, pts, maxT, certainty, color, width, p, reduce) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (certainty === "probable") ctx.setLineDash([7, 4]);
    else if (certainty === "conjectured") ctx.setLineDash([2, 4]);
    if (certainty !== "confirmed" && !reduce) ctx.lineDashOffset = -p * 12;

    const drawPass = (stroke, lw, useDash) => {
      ctx.save();
      if (!useDash) ctx.setLineDash([]);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      let started = false, prevLon = null;
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        if (pt[0] > maxT) {
          if (i > 0 && pts[i - 1][0] < maxT) {
            const a = pts[i - 1];
            const u = (maxT - a[0]) / Math.max(0.0001, pt[0] - a[0]);
            if (Math.abs(pt[2] - a[2]) <= 180) {
              const sp = map.project(lerp(a[2], pt[2], u), lerp(a[1], pt[1], u));
              if (started) ctx.lineTo(sp.x, sp.y);
            }
          }
          break;
        }
        const sp = map.project(pt[2], pt[1]);
        if (!started || (prevLon !== null && Math.abs(pt[2] - prevLon) > 180)) {
          ctx.moveTo(sp.x, sp.y);
          started = true;
        } else {
          ctx.lineTo(sp.x, sp.y);
        }
        prevLon = pt[2];
      }
      ctx.stroke();
      ctx.restore();
    };
    drawPass(hexA("#fbf4e6", 0.58), width + 2.4, false);
    drawPass(hexA(color, 0.90), width, true);
    ctx.restore();
  }

  function drawSilhouette(ctx, kind, x, y, s, color, angle, p, reduce) {
    ctx.save();
    ctx.translate(x, y);
    const faceLeft = Math.cos(angle) < -0.15;
    if (kind === "treasure-ship" || kind === "fuchuan" || kind === "carrack" || kind === "caravel" || kind === "ottoman-galley") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      // Wake ripple
      ctx.strokeStyle = "rgba(255,250,240,0.65)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-22, 7); ctx.quadraticCurveTo(-8, 10, 12, 8);
      ctx.stroke();
      if (kind === "treasure-ship") {
        // Wide Ming hull + high stern + 3 battened lug sails
        ctx.fillStyle = "#5c341f"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-18, 2); ctx.lineTo(-15, 7); ctx.lineTo(14, 7); ctx.lineTo(19, 1);
        ctx.lineTo(14, 2); ctx.lineTo(-11, 2); ctx.lineTo(-14, -4); ctx.lineTo(-18, -3);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        const masts = [[-9, 13, 8], [0, 18, 10], [9, 14, 8]];
        for (const [mx, h, w] of masts) {
          ctx.fillStyle = "#d9c296"; ctx.strokeStyle = "#6c4828"; ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.moveTo(mx - w * 0.45, 1); ctx.lineTo(mx - w * 0.35, -h); ctx.lineTo(mx + w * 0.5, -h + 2); ctx.lineTo(mx + w * 0.42, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          // Bamboo battens
          ctx.beginPath();
          for (let b = 0.25; b < 0.9; b += 0.22) {
            const by = -h * b;
            ctx.moveTo(mx - w * 0.4, by); ctx.lineTo(mx + w * 0.45, by + 1);
          }
          ctx.stroke();
        }
        ctx.fillStyle = color;
        ctx.fillRect(-1, -21, 7, 3.5);
      } else if (kind === "fuchuan") {
        ctx.fillStyle = "#6a3c22"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-10, 6); ctx.lineTo(10, 6); ctx.lineTo(15, 0); ctx.lineTo(9, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ccb386"; ctx.strokeStyle = "#5c3f24";
        ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(-3, -13); ctx.lineTo(4, -11); ctx.lineTo(4, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(5, 1); ctx.lineTo(6, -9); ctx.lineTo(10, -8); ctx.lineTo(9, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = color; ctx.fillRect(-3, -15, 5, 2.8);
      } else if (kind === "carrack") {
        // High-castled Santa Maria / Victoria with square cross sail
        ctx.fillStyle = "#4d2f1e"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(-15, -3); ctx.lineTo(-11, 7); ctx.lineTo(11, 7); ctx.lineTo(15, -2); ctx.lineTo(10, 1); ctx.lineTo(-9, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#f3ead6"; ctx.strokeStyle = "#5a4633"; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.quadraticCurveTo(-2, -10, -6, -16); ctx.lineTo(7, -16); ctx.quadraticCurveTo(10, -9, 6, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Red cross on main sail
        ctx.strokeStyle = "#a83828"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0.5, -13); ctx.lineTo(0.5, -4); ctx.moveTo(-3.5, -8.5); ctx.lineTo(4.5, -8.5); ctx.stroke();
        ctx.fillStyle = color; ctx.fillRect(-1, -19, 6, 2.8);
      } else if (kind === "caravel") {
        // Sleek hull + triangular lateen sails
        ctx.fillStyle = "#563b28"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-9, 6); ctx.lineTo(9, 6); ctx.lineTo(14, 1); ctx.lineTo(8, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#efe5cf"; ctx.strokeStyle = "#4f4032"; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(-8, 1); ctx.lineTo(-2, -15); ctx.lineTo(3, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(2, 1); ctx.lineTo(7, -11); ctx.lineTo(10, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = color; ctx.fillRect(-2, -17, 5, 2.5);
      } else {
        // Ottoman galley with oars
        ctx.fillStyle = "#623320"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(-16, 2); ctx.lineTo(-13, 5); ctx.lineTo(14, 5); ctx.lineTo(19, 1); ctx.lineTo(12, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#d9c296"; ctx.lineWidth = 0.9;
        const oar = reduce ? 0 : Math.sin(p * 6) * 2;
        for (let ox = -10; ox <= 10; ox += 4) {
          ctx.beginPath(); ctx.moveTo(ox, 4); ctx.lineTo(ox - 2 + oar, 9); ctx.stroke();
        }
        ctx.fillStyle = "#f0e4cc";
        ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(1, -11); ctx.lineTo(7, 1); ctx.closePath(); ctx.fill();
      }
    } else if (kind === "ottoman-bombard") {
      ctx.scale(s, s);
      ctx.fillStyle = "#4e331f"; ctx.fillRect(-11, 1, 22, 6);
      ctx.fillStyle = "#8a6838"; ctx.strokeStyle = "#2b1c10"; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-9, 1); ctx.lineTo(11, -3); ctx.lineTo(11, 2); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      const flash = reduce ? 0 : Math.max(0, Math.sin(p * 3.1));
      if (flash > 0.75) {
        ctx.fillStyle = `rgba(255,190,85,${(flash - 0.75) * 3.5})`;
        ctx.beginPath(); ctx.arc(14, -1, 5 + flash * 4, 0, TAU); ctx.fill();
      }
    } else if (kind === "pilgrim-caravan") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      // Stylized two-camel pilgrim caravan carrying sutra packs
      ctx.fillStyle = "#7b5634"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.7;
      for (const ox of [-7, 7]) {
        ctx.beginPath(); ctx.ellipse(ox, -1, 5.2, 2.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(ox - 1.5, -4, 1.8, Math.PI, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(ox + 1.8, -4, 1.6, Math.PI, TAU); ctx.fill();
        ctx.lineWidth = 1.3; ctx.strokeStyle = "#5c3d22";
        ctx.beginPath(); ctx.moveTo(ox + 4, -2); ctx.lineTo(ox + 7, -6);
        ctx.moveTo(ox - 3, 1); ctx.lineTo(ox - 4, 6);
        ctx.moveTo(ox + 3, 1); ctx.lineTo(ox + 4, 6); ctx.stroke();
        ctx.fillStyle = color; ctx.fillRect(ox - 2.5, -6, 5, 3);
        ctx.fillStyle = "#7b5634"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.7;
      }
      ctx.strokeStyle = color; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-2, -1); ctx.lineTo(2, -1); ctx.stroke();
    } else if (kind === "mongol-horse-archer") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      // Galloping horse silhouette + composite bow arc + horse-tail banner
      ctx.fillStyle = "#6e4728"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.ellipse(0, 1, 9, 4, -0.08, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, -1); ctx.lineTo(12, -7); ctx.lineTo(15, -5); ctx.lineTo(10, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#53331c"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-6, 3); ctx.lineTo(-10, 9); ctx.moveTo(5, 3); ctx.lineTo(9, 8); ctx.stroke();
      // Rider torso & drawn bow (stylized, non-stick)
      ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(-3.5, -8, 7, 7, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#f3d8a0"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(4, -5, 5.5, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(-12, -11); ctx.lineTo(-10, -5); ctx.closePath(); ctx.fill();
    } else if (kind === "heavy-knight") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      // Armored barded warhorse + kite shield + couched lance
      ctx.fillStyle = "#48586a"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.roundRect(-10, -3, 20, 9, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(13, -7); ctx.lineTo(15, -4); ctx.lineTo(10, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-2, -10); ctx.lineTo(5, -10); ctx.lineTo(5, -3); ctx.lineTo(1.5, 2); ctx.lineTo(-2, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#e8dfc8"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(17, -7); ctx.stroke();
    } else if (kind === "siege-tower-mangonel") {
      ctx.scale(s, s);
      ctx.fillStyle = "#6e4e32"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.fillRect(-10, -14, 11, 20); ctx.strokeRect(-10, -14, 11, 20);
      ctx.fillStyle = "#9c7246"; ctx.fillRect(1, 0, 12, 6);
      ctx.strokeStyle = "#3a2514"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(5, 1); ctx.lineTo(12, -12); ctx.stroke();
      ctx.fillStyle = color; ctx.fillRect(-10, -17, 6, 3);
    } else if (kind === "field-artillery" || kind === "heavy-howitzer") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#52463a"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(-2, 4, 5.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = kind === "heavy-howitzer" ? "#4c504d" : "#8c6936";
      ctx.beginPath(); ctx.moveTo(-9, 1); ctx.lineTo(12, -5); ctx.lineTo(13, 0); ctx.lineTo(-8, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      const fl = reduce ? 0 : Math.max(0, Math.sin(p * 3.4));
      if (fl > 0.78) { ctx.fillStyle = `rgba(255,190,82,${(fl - 0.78) * 3.6})`; ctx.beginPath(); ctx.arc(15, -2.5, 4.5 + fl * 3, 0, TAU); ctx.fill(); }
    } else if (kind === "musket-line") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(-13, -7, 26, 14, 2); ctx.fill(); ctx.stroke();
      // Hollow square emblem inside
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.4;
      ctx.strokeRect(-7, -3.5, 14, 7);
    } else if (kind === "heavy-cavalry") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(13, 7); ctx.lineTo(-13, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(6, -3); ctx.stroke();
    } else if (kind === "trench-infantry") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(-13, -7, 26, 14, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-4, -3); ctx.lineTo(0, 2); ctx.lineTo(4, -3); ctx.lineTo(9, 2); ctx.stroke();
    } else if (kind === "carrier-group") {
      ctx.rotate(angle);
      ctx.scale(s, s);
      // Wake
      ctx.strokeStyle = "rgba(255,252,244,0.68)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-24, -4); ctx.lineTo(-14, -2); ctx.moveTo(-24, 4); ctx.lineTo(-14, 2); ctx.stroke();
      // Flat flight deck silhouette + island
      ctx.fillStyle = "#48545e"; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(-17, -4.5); ctx.lineTo(16, -5.5); ctx.lineTo(19, 0); ctx.lineTo(16, 5.5); ctx.lineTo(-17, 4.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(244,236,216,0.75)"; ctx.lineWidth = 0.8; ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = color; ctx.fillRect(-3, 2, 7, 3);
    } else if (kind === "dive-bomber") {
      ctx.rotate(angle);
      ctx.scale(s * 0.92, s * 0.92);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 0.7;
      for (const [ox, oy] of [[6, 0], [-4, -8], [-4, 8]]) {
        ctx.beginPath();
        ctx.moveTo(ox + 7, oy); ctx.lineTo(ox, oy - 1.5); ctx.lineTo(ox - 2, oy - 7); ctx.lineTo(ox - 4, oy - 1.5);
        ctx.lineTo(ox - 7, oy - 3); ctx.lineTo(ox - 6, oy); ctx.lineTo(ox - 7, oy + 3);
        ctx.lineTo(ox - 4, oy + 1.5); ctx.lineTo(ox - 2, oy + 7); ctx.lineTo(ox, oy + 1.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (kind === "b29-bomber") {
      ctx.rotate(angle);
      ctx.scale(s, s);
      // Solemn high-altitude silver-slate 4-engine silhouette
      ctx.fillStyle = "#5c6268"; ctx.strokeStyle = "#f4f1ea"; ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(3, -2.2); ctx.lineTo(1, -16); ctx.lineTo(-2.5, -16); ctx.lineTo(-2.5, -2.2);
      ctx.lineTo(-13, -1.8); ctx.lineTo(-16, -6); ctx.lineTo(-17, 0); ctx.lineTo(-16, 6); ctx.lineTo(-13, 1.8);
      ctx.lineTo(-2.5, 2.2); ctx.lineTo(-2.5, 16); ctx.lineTo(1, 16); ctx.lineTo(3, 2.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === "mammoth-herd") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#6e543d"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.ellipse(-1, -1, 10, 7, -0.06, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(8, -5, 5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillRect(-8, 3, 4, 6); ctx.fillRect(2, 3, 4, 6);
      // Trunk + curved tusks
      ctx.strokeStyle = "#6e543d"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(12, -3); ctx.quadraticCurveTo(16, 2, 13, 7); ctx.stroke();
      ctx.strokeStyle = "#f3ebd6"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(11, -1); ctx.quadraticCurveTo(18, 2, 19, -5); ctx.stroke();
    } else if (kind === "paleolithic-hunter") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(6, -5); ctx.moveTo(-3, 5); ctx.lineTo(7, -2); ctx.stroke();
    } else if (kind === "bronze-chariot") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#8c6838"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.arc(-6, 4, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.fillRect(-10, -4, 8, 7); ctx.strokeRect(-10, -4, 8, 7);
      ctx.fillStyle = "#7b5634"; ctx.beginPath(); ctx.ellipse(7, 1, 7, 3.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(11, -1); ctx.lineTo(15, -6); ctx.lineTo(17, -4); ctx.lineTo(13, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === "phalanx-hoplite") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(-12, -6, 24, 12, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#f3e6c8"; ctx.lineWidth = 1.1;
      for (let ox = -8; ox <= 8; ox += 4) { ctx.beginPath(); ctx.moveTo(ox, 2); ctx.lineTo(ox + 2, -13); ctx.stroke(); }
    } else if (kind === "qin-crossbow") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#f3e6c8"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(-12, -7, 24, 14, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#f3e6c8"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-6, -1); ctx.quadraticCurveTo(0, -6, 6, -1); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.stroke();
    } else if (kind === "war-elephant") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#6e6862"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(-1, 0, 9.5, 6.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillRect(-7, 3, 3.5, 6); ctx.fillRect(2, 3, 3.5, 6);
      ctx.beginPath(); ctx.arc(8, -2, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
      // Howdah tower + tusks
      ctx.fillStyle = color; ctx.fillRect(-6, -10, 9, 6); ctx.strokeRect(-6, -10, 9, 6);
      ctx.strokeStyle = "#f5eedc"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(11, -1); ctx.quadraticCurveTo(16, 1, 17, -4); ctx.stroke();
    } else if (kind === "galleass") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#52321e"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.moveTo(-16, 1); ctx.lineTo(-13, 6); ctx.lineTo(13, 6); ctx.lineTo(18, 0); ctx.lineTo(11, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f3ead6"; ctx.strokeStyle = "#4d3d2e";
      ctx.beginPath(); ctx.moveTo(-8, 1); ctx.lineTo(-2, -13); ctx.lineTo(3, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, 1); ctx.lineTo(9, -11); ctx.lineTo(12, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d9a441";
      for (const px of [-8, -2, 4, 10]) ctx.fillRect(px, 3, 2, 1.5);
    } else if (kind === "galleon") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#4a2c1c"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(-12, 7); ctx.lineTo(13, 7); ctx.lineTo(17, 0); ctx.lineTo(10, 1); ctx.lineTo(-8, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f3ead6"; ctx.strokeStyle = "#4f3e2f";
      ctx.fillRect(-7, -14, 7, 12); ctx.strokeRect(-7, -14, 7, 12);
      ctx.fillRect(2, -11, 6, 9); ctx.strokeRect(2, -11, 6, 9);
      ctx.fillStyle = color; ctx.fillRect(-5, -18, 6, 3);
    } else if (kind === "steam-ironclad") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#414a52"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-17, 1); ctx.lineTo(-15, 6); ctx.lineTo(14, 6); ctx.lineTo(18, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Funnel + smoke + paddle wheel
      ctx.fillStyle = "#2b2f34"; ctx.fillRect(-2, -11, 4, 12);
      ctx.fillStyle = "rgba(96,96,96,0.45)";
      ctx.beginPath(); ctx.arc(-6, -13, 3.2, 0, TAU); ctx.arc(-11, -15, 4.2, 0, TAU); ctx.fill();
      ctx.fillStyle = "#a83e2c"; ctx.strokeStyle = "#f7eedb";
      ctx.beginPath(); ctx.arc(0, 4, 4.2, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (kind === "panzer-wedge") {
      ctx.rotate(angle);
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 0.9;
      ctx.fillRect(-10, -6.5, 20, 13); ctx.strokeRect(-10, -6.5, 20, 13);
      ctx.fillStyle = "#3a3530"; ctx.beginPath(); ctx.arc(-1, 0, 4.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(14, 0); ctx.stroke();
    } else if (kind === "fighter-interceptor") {
      ctx.rotate(angle);
      ctx.scale(s * 0.9, s * 0.9);
      ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 0.7;
      for (const [ox, oy] of [[5, -5], [-4, 6]]) {
        ctx.beginPath();
        ctx.moveTo(ox + 8, oy); ctx.lineTo(ox + 1, oy - 1.5); ctx.lineTo(ox, oy - 7.5); ctx.lineTo(ox - 2.5, oy - 1.5);
        ctx.lineTo(ox - 7, oy); ctx.lineTo(ox - 2.5, oy + 1.5); ctx.lineTo(ox, oy + 7.5); ctx.lineTo(ox + 1, oy + 1.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (kind === "airlift-transport") {
      ctx.rotate(angle);
      ctx.scale(s * 0.95, s * 0.95);
      ctx.fillStyle = "#5b7191"; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(3, -2); ctx.lineTo(1, -13); ctx.lineTo(-2, -13); ctx.lineTo(-2, -2);
      ctx.lineTo(-12, -1.5); ctx.lineTo(-14, -5); ctx.lineTo(-14, 5); ctx.lineTo(-12, 1.5);
      ctx.lineTo(-2, 2); ctx.lineTo(-2, 13); ctx.lineTo(1, 13); ctx.lineTo(3, 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === "saturn-v") {
      ctx.scale(s, s);
      ctx.fillStyle = "#fbf8f0"; ctx.strokeStyle = "#2b2f34"; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(3.5, -10); ctx.lineTo(3.5, 9); ctx.lineTo(6, 12); ctx.lineTo(-6, 12); ctx.lineTo(-3.5, 9); ctx.lineTo(-3.5, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2b2f34"; ctx.fillRect(-3.5, -3, 7, 5);
      ctx.fillStyle = "rgba(235,126,48,0.82)";
      ctx.beginPath(); ctx.moveTo(-2.5, 12); ctx.lineTo(0, 19); ctx.lineTo(2.5, 12); ctx.closePath(); ctx.fill();
    } else if (kind === "louchuan-warship") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      // Multi-deck Chinese tower-ship hull + oars
      ctx.fillStyle = "#4d2f1c"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-16, 1); ctx.lineTo(-13, 6.5); ctx.lineTo(13, 6.5); ctx.lineTo(17, 0); ctx.lineTo(12, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#d9c29a"; ctx.lineWidth = 0.9;
      for (let ox = -10; ox <= 8; ox += 4.5) { ctx.beginPath(); ctx.moveTo(ox, 5.5); ctx.lineTo(ox - 2.5, 9.5); ctx.stroke(); }
      // Crenellated tower castle
      ctx.fillStyle = color; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.fillRect(-9, -6, 14, 7); ctx.strokeRect(-9, -6, 14, 7);
      ctx.fillRect(-6, -11, 8, 5); ctx.strokeRect(-6, -11, 8, 5);
      // Battened square sail
      ctx.fillStyle = "#f2e5c9"; ctx.strokeStyle = "#6e5034";
      ctx.fillRect(5, -14, 6, 12); ctx.strokeRect(5, -14, 6, 12);
      ctx.beginPath(); ctx.moveTo(5, -10); ctx.lineTo(11, -10); ctx.moveTo(5, -6); ctx.lineTo(11, -6); ctx.stroke();
    } else if (kind === "fireship-raft") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      // Low fast barge hull
      ctx.fillStyle = "#4f2618"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-14, 1); ctx.lineTo(-10, 5.5); ctx.lineTo(11, 5.5); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Blazing oil-jar flames + wind-driven plume
      const flicker = reduce ? 0 : Math.sin(p * 9) * 1.4;
      ctx.fillStyle = "#e05a24";
      ctx.beginPath(); ctx.moveTo(-7, 1); ctx.quadraticCurveTo(-5, -11 + flicker, 2, -6); ctx.quadraticCurveTo(6, -13 - flicker, 9, 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd36a";
      ctx.beginPath(); ctx.moveTo(-3, 1); ctx.quadraticCurveTo(0, -6 + flicker * 0.5, 4, 1); ctx.closePath(); ctx.fill();
    } else if (kind === "chinese-fortress-archers") {
      ctx.scale(s, s);
      // Song mamian bastion wall segment + merlons + crossbow emblem
      ctx.fillStyle = "#5c5347"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.85;
      ctx.fillRect(-13, -5, 26, 12); ctx.strokeRect(-13, -5, 26, 12);
      for (const mx of [-12, -5, 2, 9]) { ctx.fillRect(mx, -9, 4, 4); ctx.strokeRect(mx, -9, 4, 4); }
      ctx.fillStyle = color; ctx.fillRect(-8, -2, 16, 7);
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-5, 2); ctx.quadraticCurveTo(0, -2, 5, 2); ctx.moveTo(0, -1); ctx.lineTo(0, 4.5); ctx.stroke();
    } else if (kind === "counterweight-trebuchet") {
      ctx.scale(s, s);
      // A-frame timber trestle + counterweight box + throwing arm
      ctx.strokeStyle = "#4d321c"; ctx.lineWidth = 1.8; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(0, -5); ctx.lineTo(9, 8); ctx.moveTo(-11, 8); ctx.lineTo(11, 8); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 2.0;
      const swing = reduce ? -0.45 : -0.45 + Math.sin(p * 3) * 0.14;
      ctx.beginPath(); ctx.moveTo(-9 * Math.cos(swing), -5 - 9 * Math.sin(swing)); ctx.lineTo(13 * Math.cos(swing), -5 + 13 * Math.sin(swing)); ctx.stroke();
      // Heavy counterweight basket
      ctx.fillStyle = "#6e4e2e"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.7;
      ctx.fillRect(-10, -2, 5.5, 6.5); ctx.strokeRect(-10, -2, 5.5, 6.5);
      // Stone projectile highlight
      ctx.fillStyle = "#e8c36a";
      ctx.beginPath(); ctx.arc(13 * Math.cos(swing), -5 + 13 * Math.sin(swing), 2.3, 0, TAU); ctx.fill();
    } else if (kind === "landing-craft") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#525e66"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-14, 1); ctx.lineTo(-12, 6); ctx.lineTo(13, 6); ctx.lineTo(15, 0); ctx.lineTo(11, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.fillRect(-10, -3, 12, 4);
      ctx.strokeStyle = "#f2e5c9"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(14, 1); ctx.lineTo(18, -3); ctx.stroke();
    } else if (kind === "paratrooper-wing") {
      ctx.scale(s, s);
      ctx.fillStyle = "#f3ead6"; ctx.strokeStyle = "#4d3d2e"; ctx.lineWidth = 0.85;
      for (const [ox, oy] of [[-7, -5], [6, -2]]) {
        ctx.beginPath(); ctx.arc(ox, oy, 6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ox - 5, oy); ctx.lineTo(ox, oy + 7); ctx.moveTo(ox + 5, oy); ctx.lineTo(ox, oy + 7); ctx.stroke();
        ctx.fillStyle = color; ctx.fillRect(ox - 1.5, oy + 7, 3, 4); ctx.fillStyle = "#f3ead6";
      }
    } else if (kind === "viking-longship") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#52321e"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.moveTo(-15, -4); ctx.quadraticCurveTo(-8, 6, 8, 6); ctx.quadraticCurveTo(14, 5, 16, -6); ctx.quadraticCurveTo(12, 1, -9, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#a83e2c"; ctx.fillRect(-5, -13, 10, 11);
      ctx.fillStyle = "#f3ead6"; ctx.fillRect(-1.5, -13, 3, 11); ctx.strokeRect(-5, -13, 10, 11);
      ctx.fillStyle = "#c49448"; for (const sx of [-6, -2, 2, 6]) { ctx.beginPath(); ctx.arc(sx, 2.5, 2, 0, TAU); ctx.fill(); }
    } else if (kind === "hongyi-cannon" || kind === "mughal-artillery") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#4d321c"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.fillRect(-12, 1, 14, 6); ctx.strokeRect(-12, 1, 14, 6);
      ctx.fillStyle = "#3a3e42"; ctx.fillRect(-8, -4, 19, 5); ctx.strokeRect(-8, -4, 19, 5);
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(-4, 6, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (kind === "stealth-strike") {
      ctx.rotate(angle); ctx.scale(s, s);
      ctx.fillStyle = "#2c343d"; ctx.strokeStyle = "#e8c36a"; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -12); ctx.lineTo(-6, 0); ctx.lineTo(-10, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === "samurai-teppo") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.roundRect(-11, -6, 22, 12, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(12, -2); ctx.moveTo(-7, 2.5); ctx.lineTo(11, 2.5); ctx.stroke();
      ctx.fillStyle = "#d9a441"; ctx.fillRect(-12, -11, 3, 6);
    } else if (kind === "turtle-ship") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#4d321c"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-16, 1); ctx.lineTo(-13, 6.5); ctx.lineTo(13, 6.5); ctx.lineTo(18, -1); ctx.lineTo(13, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#4a5e54"; ctx.strokeStyle = "#f7eedb";
      ctx.beginPath(); ctx.arc(0, 1, 11, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e8c36a";
      for (const sx of [-7, -2, 3, 8]) ctx.fillRect(sx, -8, 1.5, 3);
      ctx.fillStyle = "#c84624"; ctx.beginPath(); ctx.arc(17, -1, 2.5, 0, TAU); ctx.fill();
    } else if (kind === "atakebune") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#422719"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.moveTo(-15, 2); ctx.lineTo(-13, 7); ctx.lineTo(13, 7); ctx.lineTo(15, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.fillRect(-11, -9, 22, 11); ctx.strokeRect(-11, -9, 22, 11);
      ctx.fillStyle = "#f2e5c9"; ctx.fillRect(-7, -6, 4, 4); ctx.fillRect(3, -6, 4, 4);
    } else if (kind === "jaguar-warrior") {
      ctx.scale(s, s);
      ctx.fillStyle = "#d9a441"; ctx.strokeStyle = "#4d2f1c"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#4d2f1c";
      for (const [dx, dy] of [[-3,-2],[3,-2],[0,3]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.8, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = "#2b2016"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(6, 5); ctx.lineTo(14, -7); ctx.stroke();
    } else if (kind === "zulu-impi") {
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 10, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fbf4e6"; ctx.fillRect(-1.5, -6, 3, 12);
      ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(5, 6); ctx.lineTo(11, -6); ctx.stroke();
    } else if (kind === "cataphract-greek-fire") {
      if (faceLeft) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.fillStyle = "#52321e"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-16, 1); ctx.lineTo(-13, 6); ctx.lineTo(14, 6); ctx.lineTo(17, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e05a24";
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(24, -4); ctx.lineTo(22, 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd36a";
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(20, -1.5); ctx.lineTo(19, 1.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f3ead6"; ctx.beginPath(); ctx.moveTo(-6, 1); ctx.lineTo(0, -12); ctx.lineTo(6, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === "maori-pa-fort") {
      ctx.scale(s, s);
      ctx.fillStyle = "#6e5638"; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.roundRect(-13, -6, 26, 13, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#f2e5c9"; ctx.lineWidth = 1.2;
      for (let x0 = -10; x0 <= 10; x0 += 4) { ctx.beginPath(); ctx.moveTo(x0, -6); ctx.lineTo(x0, -11); ctx.stroke(); }
      ctx.fillStyle = color; ctx.fillRect(-8, -2, 16, 6);
    } else {
      // Corps banner counter (zero stick figures)
      ctx.scale(s, s);
      ctx.fillStyle = color; ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(-11, -8, 22, 16, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#f7eedb"; ctx.lineWidth = 1.3;
      ctx.beginPath();
      if (kind === "byzantine-garrison") {
        ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.moveTo(-5, 0); ctx.lineTo(5, 0);
      } else {
        ctx.moveTo(-7, -5); ctx.lineTo(7, 5); ctx.moveTo(7, -5); ctx.lineTo(-7, 5);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawToken(ctx, x, y, color, shortLabel) {
    ctx.save();
    ctx.fillStyle = color; ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill(); ctx.stroke();
    if (shortLabel) {
      ctx.fillStyle = "#fbf4e6"; ctx.font = "600 8px 'PingFang SC',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(shortLabel.slice(0, 1), x, y + 0.5);
    }
    ctx.restore();
  }

  const ST = (window.SandboxTracks = {
    active: false,
    paused: false,
    follow: false,
    speed: 1,
    t: 0,
    demoId: null,
    demo: null,
    data: null,
    selectedId: null,
    hoveredId: null,
    host: null,
    _hits: [],
    _lastTs: 0,
    _bar: null,
    _card: null,
    _tip: null,

    async open(demoId, hostCtx) {
      this.host = hostCtx || {};
      const ver = (document.querySelector('script[src*="sandbox-tracks.js"]')?.src.match(/v=([^&]+)/) || [])[1] || "";
      const data = await loadData(ver);
      const demo = data && data.demos && data.demos[demoId];
      if (!demo) return false;
      ensureCSS();
      if (window.MapTheatre && window.MapTheatre.clear) window.MapTheatre.clear();
      this.data = data;
      this.demoId = demoId;
      this.demo = demo;
      this.active = true;
      this.follow = false;
      this.selectedId = null;
      this._lastTs = performance.now();
      const reduce = !!(this.host.map && this.host.map.reduceMotion);
      this.paused = reduce;
      this.t = reduce ? 1 : 0;
      if (this.host.map && demo.camera) {
        this.host.map.flyTo(demo.camera[0], demo.camera[1], demo.camera[2], 650);
        this.host.map._fxDirty = true;
      }
      this._mountUI();
      this._syncUI();
      return true;
    },

    close() {
      this.active = false;
      this.demo = null;
      this.demoId = null;
      this.selectedId = null;
      this.hoveredId = null;
      this._hits = [];
      if (this._bar) { this._bar.remove(); this._bar = null; }
      if (this._card) { this._card.remove(); this._card = null; }
      if (this._tip) { this._tip.remove(); this._tip = null; }
      if (this.host && this.host.map) {
        this.host.map._fxDirty = true;
        this.host.map.drawBase();
      }
      if (this.host && this.host.onClose) this.host.onClose();
    },

    pauseToStill() {
      if (!this.active) return;
      this.paused = true;
      this._syncUI();
    },

    seek(val) {
      this.t = clamp(Number(val) || 0, 0, 1);
      if (this.host && this.host.map) this.host.map._fxDirty = true;
      this._syncUI();
    },

    togglePlay() {
      if (this.t >= 0.999) this.t = 0;
      this.paused = !this.paused;
      this._lastTs = performance.now();
      this._syncUI();
    },

    replay() {
      this.t = 0;
      this.paused = false;
      this._lastTs = performance.now();
      if (this.host && this.host.map) this.host.map._fxDirty = true;
      this._syncUI();
    },

    setSpeed(s) {
      this.speed = s;
      this._syncUI();
    },

    goChapter(idx) {
      const ch = this.demo && this.demo.chapters && this.demo.chapters[idx];
      if (!ch) return;
      this.t = ch.t;
      if (ch.focus && this.host && this.host.map) {
        this.host.map.flyTo(ch.focus[0], ch.focus[1], ch.focus[2], 600);
      }
      this._syncUI();
    },

    selectEntity(entId) {
      this.selectedId = entId || null;
      this._renderCard();
      if (this.host && this.host.map) this.host.map._fxDirty = true;
    },

    toggleFollow() {
      this.follow = !this.follow;
      this._renderCard();
    },

    isWeaponryOn() {
      return !(this.host && this.host.map && this.host.map.toggles && this.host.map.toggles.weaponry === false);
    },

    syncWeaponry() {
      this._syncUI();
      if (this.host && this.host.map) this.host.map._fxDirty = true;
    },

    _lang() { return (this.host && this.host.state && this.host.state.lang) || "zh"; },
    _tr(obj) { return obj ? (this._lang() === "zh" ? obj.zh : (obj.en || obj.zh)) : ""; },

    _currentChapter() {
      const chs = (this.demo && this.demo.chapters) || [];
      let cur = chs[0] || null;
      for (const c of chs) if (this.t >= c.t) cur = c;
      return cur;
    },

    _mountUI() {
      if (this._bar) this._bar.remove();
      const bar = document.createElement("section");
      bar.id = "sandbox-lens-bar";
      bar.setAttribute("aria-label", "深演示时间透镜 / Time Lens");
      bar.innerHTML = `
        <div class="st-top">
          <span class="st-badge">${this._lang() === "zh" ? "时间透镜" : "TIME LENS"}</span>
          <b class="st-title"></b>
          <span class="st-date"></span>
          <button type="button" class="st-btn" data-st="play">❚❚</button>
          <button type="button" class="st-btn" data-st="replay">${this._lang() === "zh" ? "重播" : "Replay"}</button>
          <button type="button" class="st-btn" data-st="speed">1×</button>
          <button type="button" class="st-btn st-close" data-st="close" aria-label="关闭深演示">×</button>
        </div>
        <div class="st-scrub-row">
          <input class="st-scrub" type="range" min="0" max="1" step="0.002" value="0" aria-label="事件内进度" />
          <span class="st-legend"><span><i></i>${this._lang() === "zh" ? "确证" : "Confirmed"}</span><span><i class="dash"></i>${this._lang() === "zh" ? "通说" : "Probable"}</span><span>${this._lang() === "zh" ? "符号化比例尺" : "Symbolic scale"}</span></span>
        </div>
        <div class="st-chapters"></div>
        <div class="st-caption"></div>
        <div class="st-weaponry" hidden></div>`;
      document.body.appendChild(bar);
      this._bar = bar;

      const chWrap = bar.querySelector(".st-chapters");
      (this.demo.chapters || []).forEach((c, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "st-btn"; b.dataset.ch = String(i);
        b.textContent = `${i + 1}. ${this._tr(c.title)}`;
        b.onclick = () => this.goChapter(i);
        chWrap.appendChild(b);
      });
      bar.querySelector(".st-title").textContent = this._tr(this.demo.title);
      bar.querySelector('[data-st="play"]').onclick = () => this.togglePlay();
      bar.querySelector('[data-st="replay"]').onclick = () => this.replay();
      bar.querySelector('[data-st="speed"]').onclick = () => {
        const tiers = [1, 2, 4, 16];
        const next = tiers[(tiers.indexOf(this.speed) + 1) % tiers.length];
        this.setSpeed(next);
      };
      bar.querySelector('[data-st="close"]').onclick = () => this.close();
      bar.querySelector(".st-scrub").oninput = (e) => { this.paused = true; this.seek(e.target.value); };
    },

    _syncUI() {
      if (!this._bar || !this.demo) return;
      const ch = this._currentChapter();
      this._bar.querySelector(".st-date").textContent = ch ? this._tr(ch.date) : this._tr(this.demo.spanLabel);
      this._bar.querySelector(".st-caption").textContent = ch ? this._tr(ch.caption) : "";
      this._bar.querySelector('[data-st="play"]').textContent = this.paused ? "▶" : "❚❚";
      this._bar.querySelector('[data-st="speed"]').textContent = `${this.speed}×`;
      this._bar.querySelector(".st-scrub").value = String(this.t);
      const chs = this.demo.chapters || [];
      this._bar.querySelectorAll("[data-ch]").forEach((b) => {
        const i = Number(b.dataset.ch);
        b.classList.toggle("active", chs[i] === ch);
      });
      const wEl = this._bar.querySelector(".st-weaponry");
      const w = this.demo.weaponry;
      if (wEl) {
        if (w && this.isWeaponryOn()) {
          wEl.hidden = false;
          const tagCls = w.memorial ? "memorial" : (w.sublayer || "cold");
          wEl.innerHTML = `<span class="st-w-tag ${tagCls}">${this._tr(w.sublayerName)}</span><span class="st-w-text">${this._tr(w.doctrine)} · ${this._tr(w.sequence)}</span>`;
        } else {
          wEl.hidden = true;
        }
      }
    },

    _renderCard() {
      if (!this.selectedId || !this.demo) {
        if (this._card) { this._card.remove(); this._card = null; }
        return;
      }
      const ent = (this.demo.entities || []).find((e) => e.id === this.selectedId);
      if (!ent) return;
      const arch = (this.data && this.data.archetypes && this.data.archetypes[ent.archetype]) || {};
      const zh = this._lang() === "zh";
      const cert = CERT_LABEL[ent.certainty] || CERT_LABEL.probable;
      if (!this._card) {
        this._card = document.createElement("aside");
        this._card.id = "sandbox-entity-card";
        document.body.appendChild(this._card);
      }
      this._card.innerHTML = `
        <div class="se-head"><b>${this._tr(ent.name)}</b><button type="button" class="st-btn st-close" data-se="close">×</button></div>
        <div class="se-arch">${this._tr(arch.name)}</div>
        <div class="se-kv">
          <span>${zh ? "指挥" : "Leader"}</span><span>${this._tr(ent.commander)}</span>
          <span>${zh ? "规模" : "Force"}</span><span>${this._tr(ent.count)}</span>
          <span>${zh ? "依据" : "Basis"}</span><span>${this._tr(ent.countBasis)}</span>
          <span>${zh ? "路线" : "Route"}</span><span>${this._tr(ent.origin)} → ${this._tr(ent.dest)}</span>
        </div>
        <div class="se-note">${this._tr(arch.spec)}<br/>${this._tr(ent.note)}</div>
        <div class="se-acts">
          <button type="button" class="st-btn${this.follow ? " active" : ""}" data-se="follow">${this.follow ? (zh ? "取消跟随" : "Unfollow") : (zh ? "跟随镜头" : "Follow")}</button>
          <span class="se-cert">${zh ? cert.zh : cert.en}</span>
        </div>`;
      this._card.querySelector('[data-se="close"]').onclick = () => this.selectEntity(null);
      this._card.querySelector('[data-se="follow"]').onclick = () => this.toggleFollow();
    },

    hitTest(x, y) {
      if (!this.active) return null;
      const r = (this.host && this.host.map && this.host.map.coarse) ? 30 : 22;
      let best = null, bd = r * r;
      for (const h of this._hits) {
        const d = (x - h.x) * (x - h.x) + (y - h.y) * (y - h.y);
        if (d <= bd) { bd = d; best = h; }
      }
      return best;
    },

    activateHit(hit) {
      if (!hit) return false;
      this.selectEntity(hit.id);
      return true;
    },

    onHover(x, y) {
      const h = this.hitTest(x, y);
      const id = h ? h.id : null;
      if (!h) {
        this.hoveredId = null;
        if (this._tip) this._tip.style.display = "none";
        return false;
      }
      this.hoveredId = id;
      if (!this._tip) {
        this._tip = document.createElement("div");
        this._tip.id = "sandbox-hover-tip";
        document.body.appendChild(this._tip);
      }
      const zh = this._lang() === "zh";
      const cert = CERT_LABEL[h.ent.certainty] || CERT_LABEL.probable;
      this._tip.innerHTML = `<b>${this._tr(h.ent.name)}</b><span>${zh ? "规模：" : "Force: "}${this._tr(h.ent.count)} · ${zh ? cert.zh : cert.en}</span><span>${zh ? "指挥：" : "Lead: "}${this._tr(h.ent.commander)}</span><span>${this._tr(h.ent.origin)} → ${this._tr(h.ent.dest)}</span>`;
      this._tip.style.display = "block";
      this._tip.style.left = `${Math.min(window.innerWidth - 268, Math.max(10, x + 14))}px`;
      this._tip.style.top = `${Math.max(12, y - 62)}px`;
      return true;
    },

    draw(ctx, map, ts) {
      if (!this.active || !this.demo) return;
      const reduce = !!map.reduceMotion;
      if (!this.paused && !reduce) {
        const dt = Math.min(0.1, (ts - (this._lastTs || ts)) / 1000);
        this.t += (dt * this.speed) / (this.demo.durationSec || 40);
        if (this.t >= 1) { this.t = 1; this.paused = true; }
        this._syncUI();
      }
      this._lastTs = ts;
      const p = ts / 1000;
      const zoom = map.view.zoom || 1;
      const tier = zoom < 1.35 ? "global" : (zoom < 2.2 ? "region" : "node");

      ctx.save();
      ctx.setTransform(map.dpr, 0, 0, map.dpr, 0, 0);

      const wOn = this.isWeaponryOn();

      // 1. Tactical schematic insets for city/battlefield demos (1453, Waterloo 1815, Verdun 1916, Red Cliffs 208, Xiangyang 1267-1273)
      const isCityInset = (this.demoId === "fall-of-constantinople" || this.demoId === "battle-of-waterloo" || this.demoId === "battle-of-verdun" || this.demoId === "battle-of-red-cliffs" || this.demoId === "siege-of-xiangyang");
      if (isCityInset && wOn) {
        const cx = map.W * 0.50, cy = map.H * 0.44;
        const iw = Math.min(560, map.W - 36), ih = Math.min(324, map.H - 220);
        const ix = cx - iw / 2, iy = cy - ih / 2;
        const isWL = this.demoId === "battle-of-waterloo";
        const isVD = this.demoId === "battle-of-verdun";
        const isRC = this.demoId === "battle-of-red-cliffs";
        const isXY = this.demoId === "siege-of-xiangyang";
        const prj = isWL
          ? (lat, lon) => ({ x: ix + ((lon - 4.382) / 0.082) * iw, y: iy + ((50.695 - lat) / 0.036) * ih })
          : isVD
          ? (lat, lon) => ({ x: ix + ((lon - 5.355) / 0.135) * iw, y: iy + ((49.268 - lat) / 0.122) * ih })
          : isRC
          ? (lat, lon) => ({ x: ix + ((lon - 113.52) / 0.22) * iw, y: iy + ((29.96 - lat) / 0.14) * ih })
          : isXY
          ? (lat, lon) => ({ x: ix + ((lon - 112.08) / 0.14) * iw, y: iy + ((32.07 - lat) / 0.09) * ih })
          : (lat, lon) => ({ x: ix + ((lon - 28.885) / 0.13) * iw, y: iy + ((41.055 - lat) / 0.068) * ih });
        ctx.save();
        ctx.fillStyle = "rgba(244,237,221,0.96)";
        ctx.strokeStyle = "rgba(130,96,46,0.82)";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(ix, iy, iw, ih, 8); ctx.fill(); ctx.stroke();
        ctx.save();
        ctx.beginPath(); ctx.roundRect(ix + 1, iy + 1, iw - 2, ih - 2, 7); ctx.clip();

        if (isWL) {
          // Reverse slope ridge & strongpoints
          ctx.fillStyle = "rgba(154,142,110,0.22)";
          ctx.beginPath(); ctx.ellipse(ix + iw * 0.34, iy + ih * 0.34, iw * 0.28, ih * 0.12, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = "rgba(92,76,48,0.48)"; ctx.lineWidth = 2; ctx.setLineDash([6, 3]);
          ctx.beginPath(); ctx.moveTo(ix + iw * 0.08, iy + ih * 0.34); ctx.lineTo(ix + iw * 0.62, iy + ih * 0.34); ctx.stroke(); ctx.setLineDash([]);
          // French battery firing fan
          const gun = prj(50.665, 4.412);
          ctx.fillStyle = "rgba(180,68,38,0.12)";
          ctx.beginPath(); ctx.moveTo(gun.x, gun.y); ctx.arc(gun.x, gun.y, ih * 0.52, -Math.PI * 0.72, -Math.PI * 0.28); ctx.closePath(); ctx.fill();
          // Farm strongpoints
          for (const [lat, lon, nm] of [[50.671, 4.395, "乌古蒙"], [50.678, 4.412, "拉海圣"]]) {
            const fp = prj(lat, lon);
            ctx.fillStyle = "#6e5034"; ctx.fillRect(fp.x - 7, fp.y - 5, 14, 10);
            ctx.fillStyle = "rgba(68,52,36,0.75)"; ctx.font = "600 9.5px 'PingFang SC',sans-serif"; ctx.textAlign = "left";
            ctx.fillText(nm, fp.x + 10, fp.y + 3);
          }
          ctx.fillStyle = "#5c4028"; ctx.font = "600 11px 'PingFang SC',sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
          ctx.fillText("1815 滑铁卢线列战局详图（示意图）", ix + 14, iy + 11);
        } else if (isVD) {
          // Meuse river curve
          ctx.strokeStyle = "rgba(116,158,172,0.78)"; ctx.lineWidth = 8; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(ix + iw * 0.12, iy); ctx.quadraticCurveTo(ix + iw * 0.28, iy + ih * 0.55, ix + iw * 0.18, iy + ih); ctx.stroke();
          // Zigzag trench lines + barbed wire hashes
          const drawTrench = (pts, col) => {
            ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
            pts.forEach((pt, i) => { const s = prj(pt[0], pt[1]); if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
            ctx.stroke();
          };
          drawTrench([[49.238, 5.38], [49.228, 5.405], [49.235, 5.43], [49.222, 5.455], [49.228, 5.48]], "#4e463a");
          drawTrench([[49.208, 5.375], [49.198, 5.40], [49.206, 5.425], [49.194, 5.452], [49.202, 5.478]], "#3b5874");
          // Barbed wire crosses band
          ctx.strokeStyle = "rgba(92,72,56,0.65)"; ctx.lineWidth = 1;
          for (let k = 0; k < 10; k++) {
            const bx = ix + iw * (0.20 + k * 0.068), by = iy + ih * (0.43 + (k % 2) * 0.03);
            ctx.beginPath(); ctx.moveTo(bx - 3, by - 3); ctx.lineTo(bx + 3, by + 3); ctx.moveTo(bx + 3, by - 3); ctx.lineTo(bx - 3, by + 3); ctx.stroke();
          }
          // Creeping barrage zone
          const barY = iy + ih * (0.28 + Math.min(0.32, this.t * 0.35));
          ctx.fillStyle = "rgba(180,68,38,0.14)";
          ctx.fillRect(ix + iw * 0.22, barY - 12, iw * 0.62, 24);
          ctx.fillStyle = "#5c4028"; ctx.font = "600 11px 'PingFang SC',sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
          ctx.fillText("1916 凡尔登堑壕与徐进弹幕详图（示意图）", ix + 14, iy + 11);
        } else if (isRC) {
          // Yangtze river bend sweeping W -> NE
          ctx.fillStyle = "rgba(136,174,186,0.56)";
          ctx.beginPath();
          ctx.moveTo(ix, iy + ih * 0.58);
          ctx.quadraticCurveTo(ix + iw * 0.42, iy + ih * 0.28, ix + iw, iy + ih * 0.34);
          ctx.lineTo(ix + iw, iy + ih * 0.72);
          ctx.quadraticCurveTo(ix + iw * 0.46, iy + ih * 0.64, ix, iy + ih * 0.88);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = "rgba(86,120,134,0.42)"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(ix, iy + ih * 0.58); ctx.quadraticCurveTo(ix + iw * 0.42, iy + ih * 0.28, ix + iw, iy + ih * 0.34); ctx.stroke();
          // Southeast wind arrows (blowing NW toward Wulin)
          ctx.strokeStyle = "rgba(176,82,42,0.48)"; ctx.lineWidth = 1.4; ctx.setLineDash([7, 4]);
          const windOff = reduce ? 0 : (p * 26) % 22;
          for (let k = 0; k < 4; k++) {
            const wx = ix + iw * (0.64 + k * 0.08) - windOff * 0.6, wy = iy + ih * (0.78 - k * 0.05) - windOff * 0.5;
            ctx.beginPath(); ctx.moveTo(wx + 24, wy + 22); ctx.lineTo(wx - 24, wy - 20); ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.fillStyle = "#8c3820"; ctx.font = "600 9.5px 'PingFang SC',sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "bottom";
          ctx.fillText("↖ 东南风", ix + iw - 14, iy + ih - 12);
          // Wulin chained hull bar + fire spread ring when t >= 0.62
          const wu = prj(29.918, 113.642);
          ctx.strokeStyle = "#3a2e22"; ctx.lineWidth = 3; ctx.setLineDash([4, 2]);
          ctx.beginPath(); ctx.moveTo(wu.x - 36, wu.y + 4); ctx.lineTo(wu.x + 36, wu.y - 4); ctx.stroke(); ctx.setLineDash([]);
          if (this.t >= 0.60) {
            const rad = 26 + (reduce ? 0 : Math.sin(p * 5) * 4);
            const g = ctx.createRadialGradient(wu.x, wu.y, 4, wu.x, wu.y, rad);
            g.addColorStop(0, "rgba(232,126,38,0.68)"); g.addColorStop(0.6, "rgba(186,52,28,0.34)"); g.addColorStop(1, "rgba(186,52,28,0)");
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wu.x, wu.y, rad, 0, TAU); ctx.fill();
          }
          ctx.fillStyle = "rgba(74,56,36,0.58)"; ctx.font = "600 10.5px 'Songti SC',serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.fillText("长江主航道", ix + iw * 0.14, iy + ih * 0.62);
          ctx.fillText("北岸乌林大营", ix + iw * 0.44, iy + ih * 0.13);
          ctx.fillText("南岸赤壁", ix + iw * 0.18, iy + ih * 0.86);
          ctx.fillStyle = "#5c4028"; ctx.font = "600 11px 'PingFang SC',sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
          ctx.fillText("208 赤壁水战火攻详图（示意图）", ix + 14, iy + 11);
        } else if (isXY) {
          // Han River flowing W -> E separating Fancheng (north) & Xiangyang (south)
          ctx.fillStyle = "rgba(136,174,186,0.56)";
          ctx.fillRect(ix, iy + ih * 0.40, iw, ih * 0.17);
          // Pontoon bridge chain across river
          const pb = prj(32.026, 112.126);
          ctx.strokeStyle = "#3a2e22"; ctx.lineWidth = 3.2; ctx.setLineDash([4, 2]);
          ctx.beginPath(); ctx.moveTo(pb.x, iy + ih * 0.39); ctx.lineTo(pb.x, iy + ih * 0.58); ctx.stroke(); ctx.setLineDash([]);
          // Helper to draw Song mamian bastion walled city + barbican gate
          const drawCityWall = (cx0, cy0, w, h, lbl) => {
            ctx.fillStyle = "rgba(218,206,184,0.72)"; ctx.strokeStyle = "#524334"; ctx.lineWidth = 2.6;
            ctx.fillRect(cx0 - w / 2, cy0 - h / 2, w, h); ctx.strokeRect(cx0 - w / 2, cy0 - h / 2, w, h);
            // Projecting mamian towers
            ctx.fillStyle = "#524334";
            for (const f of [-0.36, 0, 0.36]) {
              ctx.fillRect(cx0 + f * w - 3, cy0 - h / 2 - 4, 6, 4);
              ctx.fillRect(cx0 + f * w - 3, cy0 + h / 2, 6, 4);
            }
            // Barbican gate loop (瓮城)
            ctx.strokeRect(cx0 - 10, cy0 - h / 2 - 9, 20, 9);
            ctx.fillStyle = "#3d2f22"; ctx.font = "600 10px 'Songti SC',serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(lbl, cx0, cy0 + (lbl.length > 4 ? 13 : 1));
          };
          const xyP = prj(32.008, 112.142), fcP = prj(32.044, 112.146);
          drawCityWall(xyP.x, xyP.y, 112, 54, "襄阳 · 马面瓮城");
          drawCityWall(fcP.x, fcP.y, 92, 42, "樊城");
          // Crossbow defensive arc from Xiangyang north wall
          ctx.strokeStyle = "rgba(47,107,100,0.45)"; ctx.lineWidth = 1.1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.arc(xyP.x, xyP.y - 26, 36, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.setLineDash([]);
          // Parabolic Huihui Pao stone shot at t >= 0.58
          if (this.t >= 0.56) {
            const gun = prj(32.058, 112.178), tgt = { x: fcP.x + 38, y: fcP.y + 8 };
            const fire = reduce ? 0.55 : (p * 0.85) % 1;
            const mx = (gun.x + tgt.x) / 2, my = Math.min(gun.y, tgt.y) - 34;
            ctx.strokeStyle = "rgba(176,67,44,0.58)"; ctx.setLineDash([5, 3]); ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(gun.x, gun.y); ctx.quadraticCurveTo(mx, my, tgt.x, tgt.y); ctx.stroke(); ctx.setLineDash([]);
            const qx = (1 - fire) * (1 - fire) * gun.x + 2 * (1 - fire) * fire * mx + fire * fire * tgt.x;
            const qy = (1 - fire) * (1 - fire) * gun.y + 2 * (1 - fire) * fire * my + fire * fire * tgt.y;
            ctx.fillStyle = "#c94c24"; ctx.beginPath(); ctx.arc(qx, qy, 3.8, 0, TAU); ctx.fill();
            if (this.t >= 0.72) {
              ctx.strokeStyle = "rgba(186,44,28,0.88)"; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(tgt.x, tgt.y, 11 + (reduce ? 0 : Math.sin(p * 4) * 2.5), 0, TAU); ctx.stroke();
            }
          }
          ctx.fillStyle = "rgba(68,94,104,0.72)"; ctx.font = "600 10.5px 'Songti SC',serif"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
          ctx.fillText("汉水", ix + iw - 18, iy + ih * 0.485);
          ctx.fillStyle = "#5c4028"; ctx.font = "600 11px 'PingFang SC',sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
          ctx.fillText("1267–1273 襄阳城防与回回炮详图（示意图）", ix + 14, iy + 11);
        } else {
          // 1453 Constantinople water bodies + walls
          ctx.fillStyle = "rgba(148,184,192,0.52)";
          ctx.beginPath();
          ctx.moveTo(ix + iw * 0.36, iy); ctx.lineTo(ix + iw * 0.78, iy + ih * 0.54);
          ctx.lineTo(ix + iw, iy + ih * 0.54); ctx.lineTo(ix + iw, iy + ih); ctx.lineTo(ix, iy + ih);
          ctx.lineTo(ix, iy + ih * 0.88); ctx.lineTo(ix + iw * 0.74, iy + ih * 0.62);
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(ix + iw * 0.78, iy); ctx.lineTo(ix + iw, iy); ctx.lineTo(ix + iw, iy + ih * 0.58);
          ctx.lineTo(ix + iw * 0.78, iy + ih * 0.56); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "rgba(88,68,46,0.46)"; ctx.font = "600 11px 'Songti SC',serif";
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.fillText("金角湾", ix + iw * 0.53, iy + ih * 0.34);
          ctx.fillText("君士坦丁堡半岛", ix + iw * 0.42, iy + ih * 0.66);
          ctx.fillText("佩拉高地", ix + iw * 0.69, iy + ih * 0.16);
          ctx.fillText("马尔马拉海", ix + iw * 0.38, iy + ih * 0.92);
          ctx.fillStyle = "#5c4028"; ctx.font = "600 11px 'PingFang SC',sans-serif";
          ctx.textAlign = "left"; ctx.textBaseline = "top";
          ctx.fillText("1453 君士坦丁堡城防详图（示意图）", ix + 14, iy + 11);
        }
        // Fixtures inside inset
        for (const fx of (this.demo.fixtures || [])) {
          if (fx.type === "theodosian-wall") {
            for (let off = -5; off <= 5; off += 5) {
              ctx.beginPath();
              fx.pts.forEach((pt, i) => {
                const sp = prj(pt[0], pt[1]);
                if (i === 0) ctx.moveTo(sp.x + off, sp.y); else ctx.lineTo(sp.x + off, sp.y);
              });
              ctx.strokeStyle = off === 0 ? "rgba(68,48,32,0.95)" : "rgba(130,104,74,0.75)";
              ctx.lineWidth = off === 0 ? 4 : 2;
              ctx.stroke();
            }
            if (fx.breach && fx.bombard) {
              const pb = prj(fx.bombard[0], fx.bombard[1]);
              const pr = prj(fx.breach[0], fx.breach[1]);
              const fire = reduce ? 0.5 : (p * 0.9) % 1;
              const mx = (pb.x + pr.x) / 2, my = Math.min(pb.y, pr.y) - 42;
              ctx.beginPath(); ctx.moveTo(pb.x, pb.y); ctx.quadraticCurveTo(mx, my, pr.x, pr.y);
              ctx.strokeStyle = "rgba(180,62,32,0.55)"; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
              const qx = (1 - fire) * (1 - fire) * pb.x + 2 * (1 - fire) * fire * mx + fire * fire * pr.x;
              const qy = (1 - fire) * (1 - fire) * pb.y + 2 * (1 - fire) * fire * my + fire * fire * pr.y;
              ctx.fillStyle = "#ff9d3b"; ctx.beginPath(); ctx.arc(qx, qy, 4, 0, TAU); ctx.fill();
              if (this.t >= 0.72) {
                ctx.strokeStyle = "rgba(186,44,28,0.88)"; ctx.lineWidth = 2.2;
                ctx.beginPath(); ctx.arc(pr.x, pr.y, 13 + (reduce ? 0 : Math.sin(p * 4) * 3), 0, TAU); ctx.stroke();
              }
            }
          } else if (fx.type === "golden-horn-chain") {
            const a = prj(fx.pts[0][0], fx.pts[0][1]), b = prj(fx.pts[1][0], fx.pts[1][1]);
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = "#2b2016"; ctx.lineWidth = 3.5; ctx.setLineDash([4, 2]); ctx.stroke(); ctx.setLineDash([]);
          }
        }
        // Inset tracks
        for (const ent of (this.demo.entities || [])) {
          if (this.t < (ent.appearAt || 0) && !reduce) continue;
          ctx.save();
          ctx.strokeStyle = hexA(ent.color || "#a83e2c", 0.9);
          ctx.lineWidth = 2.4;
          if (ent.certainty === "probable") ctx.setLineDash([6, 4]);
          ctx.beginPath();
          let started = false;
          for (const pt of ent.pts) {
            if (pt[0] > this.t) break;
            const sp = prj(pt[1], pt[2]);
            if (!started) { ctx.moveTo(sp.x, sp.y); started = true; } else ctx.lineTo(sp.x, sp.y);
          }
          ctx.stroke(); ctx.restore();
        }
        // Inset waypoints
        for (const wp of (this.demo.waypoints || [])) {
          const lit = this.t >= wp.at;
          const sp = prj(wp.lat, wp.lon);
          ctx.beginPath(); ctx.arc(sp.x, sp.y, lit ? 4.5 : 2.8, 0, TAU);
          ctx.fillStyle = lit ? "#c2933a" : "rgba(110,94,75,0.4)"; ctx.fill();
          if (lit) {
            const lbl = this._tr(wp.name);
            ctx.font = "600 10px 'PingFang SC',sans-serif";
            const w = ctx.measureText(lbl).width;
            ctx.fillStyle = "rgba(252,248,240,0.92)";
            ctx.beginPath(); ctx.roundRect(sp.x - w / 2 - 4, sp.y - 21, w + 8, 14, 2.5); ctx.fill();
            ctx.fillStyle = "#322416"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(lbl, sp.x, sp.y - 14);
          }
        }
        // Inset entities
        this._hits = [];
        for (const ent of (this.demo.entities || [])) {
          if (this.t < (ent.appearAt || 0)) continue;
          const samp = sampleEntity(ent, Math.min(this.t, ent.retireAt != null ? ent.retireAt : 1));
          if (!samp) continue;
          const sp = prj(samp.lat, samp.lon);
          const ang = Math.atan2(-(samp.dLat || 0), samp.dLon || 0);
          ctx.save();
          if (ent.retireAt != null && this.t >= ent.retireAt) ctx.globalAlpha = 0.52;
          if (this.selectedId === ent.id) {
            ctx.beginPath(); ctx.arc(sp.x, sp.y, 20, 0, TAU); ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 2; ctx.stroke();
          }
          drawSilhouette(ctx, ent.archetype, sp.x, sp.y, 1.25, ent.color || "#a83e2c", ang, p, reduce);
          ctx.restore();
          this._hits.push({ id: ent.id, x: sp.x, y: sp.y, ent });
        }
        ctx.restore();
        ctx.restore();
        ctx.restore();
        return;
      }

      // 2. Entity tracks
      for (const ent of (this.demo.entities || [])) {
        if (this.t < (ent.appearAt || 0) && !reduce) continue;
        traceSafeLine(ctx, map, ent.pts, this.t, ent.certainty || "probable", ent.color || "#a83e2c", tier === "node" ? 2.6 : 2.1, p, reduce);
      }

      // 2b. Hiroshima atomic blast rings + thermal pulse (full dynamic per user directive)
      if (wOn && this.demoId === "hiroshima" && this.t >= 0.68) {
        const hp = map.project(132.45, 34.39);
        const bt = clamp((this.t - 0.68) / 0.32, 0, 1);
        const flashR = 14 + bt * 68;
        ctx.save();
        const g = ctx.createRadialGradient(hp.x, hp.y, 2, hp.x, hp.y, flashR);
        g.addColorStop(0, "rgba(255,244,210," + (0.92 - bt * 0.35) + ")");
        g.addColorStop(0.35, "rgba(232,126,38,0.68)");
        g.addColorStop(0.75, "rgba(186,48,28,0.28)");
        g.addColorStop(1, "rgba(186,48,28,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(hp.x, hp.y, flashR, 0, TAU); ctx.fill();
        if (!reduce) {
          const sw = 12 + ((p * 42) % 72);
          ctx.strokeStyle = "rgba(255,214,140," + Math.max(0, 0.78 - sw / 90) + ")";
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(hp.x, hp.y, sw, 0, TAU); ctx.stroke();
        }
        const rings = [[20, "1 km", -0.6], [42, "3 km", 0.0], [72, "10 km", 0.55]];
        for (const [rad, lbl, ang] of rings) {
          ctx.beginPath(); ctx.arc(hp.x, hp.y, rad, 0, TAU);
          ctx.strokeStyle = "rgba(148,44,28,0.72)"; ctx.lineWidth = 1.1; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
          const lx = hp.x + Math.cos(ang) * (rad + 4);
          const ly = hp.y + Math.sin(ang) * (rad + 4);
          ctx.fillStyle = "rgba(252,246,236,0.92)";
          ctx.fillRect(lx - 2, ly - 6, 30, 12);
          ctx.fillStyle = "#5c2218"; ctx.font = "600 9px 'PingFang SC',sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.fillText(lbl, lx, ly);
        }
        ctx.restore();
      }
      // 2b-2. Hansan Island crane-wing arc for Imjin War
      if (wOn && this.demoId === "imjin-war" && this.t >= 0.32) {
        const cp = map.project(128.48, 34.78);
        ctx.save();
        ctx.strokeStyle = "rgba(47,107,100,0.68)"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(cp.x, cp.y, 46, Math.PI * 0.45, Math.PI * 1.55); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }

      // 2c. Radar fan for Battle of Britain
      if (wOn && this.demoId === "battle-of-britain") {
        const dp = map.project(1.15, 51.05);
        ctx.save();
        ctx.fillStyle = "rgba(63,122,128,0.12)";
        ctx.strokeStyle = "rgba(63,122,128,0.48)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(dp.x, dp.y); ctx.arc(dp.x, dp.y, 120, -0.3, 1.25); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // 2d. Earth-Moon inset medallion for Apollo 11
      if (this.demoId === "apollo-11" && this.t >= 0.25) {
        const rx = map.W - 118, ry = 196, rr = 66;
        ctx.save();
        ctx.fillStyle = "rgba(26,34,48,0.92)"; ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(rx, ry, rr, 0, TAU); ctx.fill(); ctx.stroke();
        // Earth & Moon + transfer curve
        ctx.fillStyle = "#4d7ea8"; ctx.beginPath(); ctx.arc(rx - 28, ry + 12, 13, 0, TAU); ctx.fill();
        ctx.fillStyle = "#d8d4c8"; ctx.beginPath(); ctx.arc(rx + 28, ry - 16, 8.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = "rgba(232,195,106,0.88)"; ctx.lineWidth = 1.3; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(rx - 16, ry + 6); ctx.quadraticCurveTo(rx - 2, ry - 32, rx + 21, ry - 19); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#fbf4e6"; ctx.font = "600 9.5px 'PingFang SC',sans-serif"; ctx.textAlign = "center";
        ctx.fillText("1969·7·20", rx, ry + 40);
        ctx.fillText("静海着陆", rx, ry + 52);
        ctx.restore();
      }

      // 3. Timed waypoints
      const placed = [];
      for (const wp of (this.demo.waypoints || [])) {
        const lit = this.t >= wp.at;
        const sp = map.project(wp.lon, wp.lat);
        if (sp.x < -20 || sp.x > map.W + 20 || sp.y < -20 || sp.y > map.H + 20) continue;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, lit ? 4.4 : 2.6, 0, TAU);
        ctx.fillStyle = lit ? "#c2933a" : "rgba(110,94,75,0.42)";
        ctx.fill();
        if (lit) { ctx.strokeStyle = "#fbf4e6"; ctx.lineWidth = 1.1; ctx.stroke(); }
        if (lit) {
          const label = this._tr(wp.name);
          ctx.font = "600 9.5px 'PingFang SC',sans-serif";
          const w = ctx.measureText(label).width;
          const box = [sp.x - w / 2 - 4, sp.y - 20, sp.x + w / 2 + 4, sp.y - 7];
          if (!placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) {
            placed.push(box);
            ctx.fillStyle = "rgba(250,246,238,0.90)";
            ctx.beginPath(); ctx.roundRect(box[0], box[1], box[2] - box[0], box[3] - box[1], 2.5); ctx.fill();
            ctx.strokeStyle = "rgba(146,104,42,0.5)"; ctx.lineWidth = 0.7; ctx.stroke();
            ctx.fillStyle = "#322416"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(label, sp.x, (box[1] + box[3]) / 2);
          }
        }
      }

      // 4. Active entities (3-tier semantic zoom)
      this._hits = [];
      let followPos = null;
      for (const ent of (this.demo.entities || [])) {
        if (this.t < (ent.appearAt || 0)) continue;
        const retired = ent.retireAt != null && this.t >= ent.retireAt;
        const samp = sampleEntity(ent, Math.min(this.t, ent.retireAt != null ? ent.retireAt : 1));
        if (!samp) continue;
        const sp = map.project(samp.lon, samp.lat);
        const ang = Math.atan2(-(samp.dLat || 0), samp.dLon || 0);
        const isSel = this.selectedId === ent.id;
        if (this.follow && isSel) followPos = samp;
        ctx.save();
        if (retired) ctx.globalAlpha = 0.55;
        if (isSel) {
          ctx.beginPath(); ctx.arc(sp.x, sp.y, tier === "global" ? 15 : 22, 0, TAU);
          ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 2; ctx.stroke();
        }
        if (tier === "global") {
          drawToken(ctx, sp.x, sp.y, ent.color || "#a83e2c", this._tr(ent.name));
        } else {
          drawSilhouette(ctx, ent.archetype, sp.x, sp.y, tier === "node" ? 1.38 : 1.05, ent.color || "#a83e2c", ang, p, reduce);
        }
        ctx.restore();
        this._hits.push({ id: ent.id, x: sp.x, y: sp.y, ent });
      }
      if (followPos && !this.paused && !reduce) {
        map.focus = { lat: followPos.lat, lon: followPos.lon };
      }

      ctx.restore();
    },
  });
})();
