/* ═══════════════════════════════════════════════════════════
   寰宇时序 · L1 Visual Plate Engine + Canvas 2.5D Atmosphere (M3)
   Extensible on-demand WebP copperplate plates with feathered map
   blending and deterministic 2.5D lighting/particle FX.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const PLATES = {
    "zheng-hes-voyages":    { fx: "sea_glint",  focus: [0.5, 0.52], tint: "#2c5f6e" },
    "pyramids-of-giza":     { fx: "desert_sun", focus: [0.5, 0.54], tint: "#c49448" },
    "gutenbergs-press":     { fx: "firelight",  focus: [0.5, 0.48], tint: "#d88a38" },
    "taj-mahal":            { fx: "water_dawn", focus: [0.5, 0.50], tint: "#d69478" },
    "tenochtitlan-founded": { fx: "ink_mist",   focus: [0.5, 0.50], tint: "#4a7362" },
    "baghdad-founded":      { fx: "water_dawn", focus: [0.5, 0.50], tint: "#2c6b78" },
    "khmer-empire":         { fx: "ink_mist",   focus: [0.5, 0.52], tint: "#3e6b58" },
    "the-silk-road":        { fx: "desert_sun", focus: [0.5, 0.52], tint: "#b88a3e" },
    "qin-unifies-china":    { fx: "firelight",  focus: [0.5, 0.52], tint: "#b0432c" },
    "apollo-11":            { fx: "starfield",  focus: [0.5, 0.48], tint: "#2c4e6b" },
    "maori-reach-aotearoa": { fx: "sea_glint",  focus: [0.5, 0.52], tint: "#2b636b" },
    "athenian-democracy":   { fx: "gold_rays",  focus: [0.5, 0.50], tint: "#c49452" },
    "hagia-sophia":         { fx: "gold_rays",  focus: [0.5, 0.50], tint: "#c89642" },
    "mali-empire":          { fx: "desert_sun", focus: [0.5, 0.52], tint: "#b87e3c" },
    "borobudur":            { fx: "ink_mist",   focus: [0.5, 0.52], tint: "#567058" },
    "inca-empire":          { fx: "ink_mist",   focus: [0.5, 0.52], tint: "#4c725a" },
    "watts-steam-engine":   { fx: "steam_plume", focus: [0.5, 0.50], tint: "#9e6238" },
    "meiji-restoration":    { fx: "steam_plume", focus: [0.5, 0.52], tint: "#4a6274" },
    "roman-empire":         { fx: "gold_rays",  focus: [0.5, 0.50], tint: "#b86b44" },
    "magellans-circumnavigation":   { fx: "sea_glint",  focus: [0.5, 0.52], tint: "#2e5c6e" },
    "indus-civilization":           { fx: "water_dawn", focus: [0.5, 0.52], tint: "#b87a4e" },
    "timurid-empire":               { fx: "gold_rays",  focus: [0.5, 0.50], tint: "#2d6a88" },
    "gobekli-tepe":                 { fx: "desert_sun", focus: [0.5, 0.52], tint: "#b88a50" },
    "moai-of-rapa-nui":             { fx: "sea_glint",  focus: [0.5, 0.50], tint: "#486e68" },
    "wright-brothers-first-flight": { fx: "gold_rays",  focus: [0.5, 0.52], tint: "#5a7c8c" },
    "great-zimbabwe":               { fx: "desert_sun", focus: [0.5, 0.52], tint: "#8e7046" },
    "tang-dynasty":                 { fx: "ink_mist",   focus: [0.5, 0.50], tint: "#b84c32" },
    "french-revolution":            { fx: "firelight",  focus: [0.5, 0.52], tint: "#a84434" },
  };

  let assetVer = "";
  const cache = {};

  function buildFeathered(img, focus) {
    const S = 512;
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const g = c.getContext("2d");
    const iw = img.naturalWidth || img.width || S;
    const ih = img.naturalHeight || img.height || S;
    const scale = Math.max(S / iw, S / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const fx = clamp((focus && focus[0]) || 0.5, 0.2, 0.8);
    const fy = clamp((focus && focus[1]) || 0.5, 0.2, 0.8);
    const dx = clamp((S - dw) * fx, S - dw, 0);
    const dy = clamp((S - dh) * fy, S - dh, 0);
    g.drawImage(img, dx, dy, dw, dh);
    g.globalCompositeOperation = "destination-in";
    const mask = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.495);
    mask.addColorStop(0, "rgba(0,0,0,1)");
    mask.addColorStop(0.64, "rgba(0,0,0,1)");
    mask.addColorStop(0.84, "rgba(0,0,0,0.62)");
    mask.addColorStop(0.98, "rgba(0,0,0,0)");
    mask.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = mask;
    g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = "source-over";
    return c;
  }

  function preload(id, onReady) {
    const cfg = PLATES[id];
    if (!cfg) return "error";
    let rec = cache[id];
    if (!rec) {
      rec = cache[id] = { status: "loading", img: new Image(), circle: null, cbs: [] };
      if (typeof onReady === "function") rec.cbs.push(onReady);
      rec.img.decoding = "async";
      rec.img.onload = () => {
        try {
          rec.circle = buildFeathered(rec.img, cfg.focus);
          rec.status = "ready";
        } catch (err) {
          rec.status = "error";
        }
        const cbs = rec.cbs.splice(0);
        cbs.forEach((fn) => { try { fn(id); } catch (e) {} });
      };
      rec.img.onerror = () => {
        rec.status = "error";
        rec.cbs.length = 0;
      };
      rec.img.src = "assets/plates/" + id + ".webp" + (assetVer ? "?v=" + assetVer : "");
      return rec.status;
    }
    if (rec.status === "loading" && typeof onReady === "function") rec.cbs.push(onReady);
    else if (rec.status === "ready" && typeof onReady === "function") onReady(id);
    return rec.status;
  }

  /* ── Deterministic 2.5D Canvas FX Shaders ────────────── */
  function drawFX(ctx, fx, x, y, W, H, t, staticFrame, strength) {
    const k = strength == null ? 1 : strength;
    const tt = staticFrame ? 0 : (t || 0);
    ctx.save();
    ctx.translate(x, y);
    if (fx === "sea_glint") {
      // Shimmering water highlights + warm stern lanterns + sea mist + 3 seabirds
      ctx.strokeStyle = "rgba(255,244,210," + (0.26 * k) + ")";
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 6; i++) {
        const py = H * (0.66 + i * 0.048);
        const px = W * (0.18 + ((i * 0.19 + tt * (0.012 + (i % 3) * 0.004)) % 0.66));
        const lw = W * (0.05 + (i % 3) * 0.025);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + lw, py); ctx.stroke();
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const lx = W * 0.48, ly = H * 0.48 + Math.sin(tt * 1.4) * H * 0.008;
      const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, W * 0.16);
      lg.addColorStop(0, "rgba(255,196,105," + (0.17 * k) + ")");
      lg.addColorStop(1, "rgba(255,196,105,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      ctx.strokeStyle = "rgba(72,58,44," + (0.55 * k) + ")";
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 3; i++) {
        const bx = W * (0.22 + ((i * 0.24 + tt * 0.016) % 0.62));
        const by = H * (0.19 + i * 0.045) + Math.sin(tt * 2 + i) * 2.5;
        const w = W * 0.016;
        ctx.beginPath();
        ctx.moveTo(bx - w, by - 2); ctx.quadraticCurveTo(bx - w * 0.4, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + w * 0.4, by - 4, bx + w, by - 2);
        ctx.stroke();
      }
    } else if (fx === "desert_sun") {
      // Diagonal dawn shafts + radial solar bloom + warm sunlit dust motes
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const sg = ctx.createRadialGradient(W * 0.72, H * 0.22, 0, W * 0.72, H * 0.22, W * 0.45);
      sg.addColorStop(0, "rgba(255,226,158," + (0.22 * k) + ")");
      sg.addColorStop(1, "rgba(255,226,158,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 2; i++) {
        const sh = 0.06 + (staticFrame ? 0.02 : 0.025 * Math.sin(tt * 0.6 + i * 2));
        ctx.fillStyle = "rgba(255,232,175," + (sh * k) + ")";
        ctx.beginPath();
        ctx.moveTo(W * (0.55 + i * 0.16), 0);
        ctx.lineTo(W * (0.68 + i * 0.16), 0);
        ctx.lineTo(W * (0.36 + i * 0.18), H);
        ctx.lineTo(W * (0.20 + i * 0.18), H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "rgba(255,238,196," + (0.45 * k) + ")";
      for (let i = 0; i < 7; i++) {
        const mx = W * ((0.14 + i * 0.13 + tt * 0.008) % 0.88);
        const my = H * (0.28 + ((i * 0.19) % 0.5)) + Math.sin(tt * 1.1 + i) * 3;
        ctx.beginPath(); ctx.arc(mx, my, 1.3, 0, TAU); ctx.fill();
      }
    } else if (fx === "firelight") {
      // Warm candle flicker + rising workshop gold dust motes
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const flick = staticFrame ? 0.17 : (0.14 + 0.05 * Math.sin(tt * 4.2) + 0.025 * Math.sin(tt * 9.7));
      const fg = ctx.createRadialGradient(W * 0.52, H * 0.50, 0, W * 0.52, H * 0.50, W * 0.38);
      fg.addColorStop(0, "rgba(255,188,92," + (flick * k) + ")");
      fg.addColorStop(0.55, "rgba(235,140,62," + (flick * 0.42 * k) + ")");
      fg.addColorStop(1, "rgba(235,140,62,0)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      ctx.fillStyle = "rgba(255,224,152," + (0.48 * k) + ")";
      for (let i = 0; i < 6; i++) {
        const mx = W * (0.3 + i * 0.08) + Math.sin(tt * 0.9 + i * 2) * W * 0.02;
        const my = H * (0.68 - ((0.1 + i * 0.14 + tt * 0.025) % 0.45));
        ctx.beginPath(); ctx.arc(mx, my, 1.4, 0, TAU); ctx.fill();
      }
    } else if (fx === "water_dawn") {
      // Rose-gold dawn aura + pool shimmer lines + gentle petals
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const dg = ctx.createRadialGradient(W * 0.5, H * 0.32, 0, W * 0.5, H * 0.32, W * 0.42);
      dg.addColorStop(0, "rgba(255,212,184," + (0.18 * k) + ")");
      dg.addColorStop(1, "rgba(255,212,184,0)");
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,244,230," + (0.30 * k) + ")";
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const ry = H * (0.69 + i * 0.045);
        const shift = Math.sin(tt * 1.3 + i * 1.7) * W * 0.03;
        const rw = W * (0.12 - i * 0.012);
        ctx.beginPath(); ctx.moveTo(W * 0.5 - rw + shift, ry); ctx.lineTo(W * 0.5 + rw + shift, ry); ctx.stroke();
      }
    } else if (fx === "ink_mist") {
      // Layered drifting lake/mountain mist + gentle temple incense wisps
      for (let i = 0; i < 3; i++) {
        const bx = W * (0.18 + ((i * 0.28 + tt * (0.008 + i * 0.003)) % 0.65));
        const by = H * (0.24 + i * 0.14);
        const mg = ctx.createRadialGradient(bx, by, 0, bx, by, W * 0.22);
        mg.addColorStop(0, "rgba(248,242,228," + (0.22 * k) + ")");
        mg.addColorStop(1, "rgba(248,242,228,0)");
        ctx.fillStyle = mg;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.strokeStyle = "rgba(255,248,236," + (0.26 * k) + ")";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 2; i++) {
        const sx = W * (0.47 + i * 0.06);
        const sy = H * 0.44;
        const sw = Math.sin(tt * 1.2 + i * 2) * 5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + sw, sy - H * 0.08, sx - sw * 0.6, sy - H * 0.16);
        ctx.stroke();
      }
    } else if (fx === "starfield") {
      // Twinkling pinpoint starlight + pale crescent Earthlight glow
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const eg = ctx.createRadialGradient(W * 0.28, H * 0.24, 0, W * 0.28, H * 0.24, W * 0.34);
      eg.addColorStop(0, "rgba(155,198,232," + (0.16 * k) + ")");
      eg.addColorStop(1, "rgba(155,198,232,0)");
      ctx.fillStyle = eg;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 14; i++) {
        const sx = W * (0.08 + ((i * 0.173) % 0.84));
        const sy = H * (0.07 + ((i * 0.237) % 0.42));
        const tw = staticFrame ? 0.65 : (0.35 + 0.65 * Math.abs(Math.sin(tt * 1.7 + i * 1.9)));
        ctx.fillStyle = "rgba(255,248,224," + (0.55 * tw * k) + ")";
        ctx.beginPath(); ctx.arc(sx, sy, 0.9 + tw * 0.9, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (fx === "gold_rays") {
      // Slanted clerestory sunbeams + drifting sunlit dust motes
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const a = (staticFrame ? 0.14 : (0.11 + 0.04 * Math.sin(tt * 1.1 + i))) * k;
        const x0 = W * (0.24 + i * 0.16);
        const bw = W * (0.12 + (i % 2) * 0.05);
        const bg = ctx.createLinearGradient(x0, 0, x0 + W * 0.24, H * 0.78);
        bg.addColorStop(0, "rgba(255,226,158," + a + ")");
        bg.addColorStop(0.6, "rgba(255,226,158," + (a * 0.35) + ")");
        bg.addColorStop(1, "rgba(255,226,158,0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0 + bw, 0);
        ctx.lineTo(x0 + bw + W * 0.28, H * 0.8);
        ctx.lineTo(x0 + W * 0.18, H * 0.8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,232,172," + (0.45 * k) + ")";
      for (let i = 0; i < 7; i++) {
        const dx = W * (0.24 + i * 0.08) + Math.sin(tt * 0.7 + i * 1.8) * W * 0.018;
        const dy = H * (0.18 + ((i * 0.13 + tt * 0.016) % 0.56));
        ctx.beginPath(); ctx.arc(dx, dy, 1.3, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (fx === "steam_plume") {
      // Rising warm ivory steam puffs + subtle amber furnace/hearth glow
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const hGlow = staticFrame ? 0.14 : (0.12 + 0.03 * Math.sin(tt * 3.1));
      const hg = ctx.createRadialGradient(W * 0.44, H * 0.68, 0, W * 0.44, H * 0.68, W * 0.24);
      hg.addColorStop(0, "rgba(242,158,72," + (hGlow * k) + ")");
      hg.addColorStop(1, "rgba(242,158,72,0)");
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      for (let i = 0; i < 5; i++) {
        const prog = (0.2 + i * 0.18 + tt * 0.045) % 0.62;
        const px = W * (0.50 + prog * 0.34) + Math.sin(tt * 1.2 + i) * W * 0.018;
        const py = H * (0.52 - prog * 0.65);
        const r = W * (0.07 + prog * 0.11);
        const sg = ctx.createRadialGradient(px, py, 0, px, py, r);
        sg.addColorStop(0, "rgba(246,238,224," + ((0.24 - prog * 0.22) * k) + ")");
        sg.addColorStop(1, "rgba(246,238,224,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }

  window.AtlasPlates = {
    PLATES,
    setVersion(v) { assetVer = v || ""; },
    has(id) { return !!(id && PLATES[id]); },
    list() { return Object.keys(PLATES); },
    status(id) { return cache[id] ? cache[id].status : "idle"; },
    preload,

    drawMap(ctx, id, cx, cy, r, t, staticFrame) {
      const cfg = PLATES[id];
      if (!cfg) return false;
      const st = preload(id);
      if (st !== "ready" || !cache[id] || !cache[id].circle) return false;
      const tt = staticFrame ? 0 : (t || 0);
      const scale = staticFrame ? 1 : (1 + 0.018 * Math.sin(tt * 0.35));
      const ox = staticFrame ? 0 : Math.sin(tt * 0.27) * 1.8;
      const oy = staticFrame ? 0 : Math.cos(tt * 0.23) * 1.4;
      const rr = r * scale;

      ctx.save();
      ctx.drawImage(cache[id].circle, cx - rr + ox, cy - rr + oy, rr * 2, rr * 2);

      // Clip softly for 2.5D atmosphere so sparkles stay within plate
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.90, 0, TAU);
      ctx.clip();
      drawFX(ctx, cfg.fx, cx - r, cy - r, r * 2, r * 2, tt, staticFrame, 0.85);
      ctx.restore();

      // Subtle engraved double brass-ink compass rim accent
      ctx.strokeStyle = "rgba(146,104,42,0.28)";
      ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "rgba(116,88,56,0.16)";
      ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.955, 0, TAU); ctx.stroke();
      ctx.restore();
      return true;
    },

    drawStage(ctx, id, W, H, t, staticFrame) {
      const cfg = PLATES[id];
      if (!cfg) return false;
      const st = preload(id);
      if (st !== "ready" || !cache[id] || !cache[id].img) return false;
      const img = cache[id].img;
      const iw = img.naturalWidth || 960;
      const ih = img.naturalHeight || 720;
      const tt = staticFrame ? 0 : (t || 0);
      const ken = staticFrame ? 1.03 : (1.03 + 0.042 * (0.5 - 0.5 * Math.cos(tt * 0.28)));
      const cover = Math.max(W / iw, H / ih) * ken;
      const dw = iw * cover;
      const dh = ih * cover;
      const panX = staticFrame ? 0 : Math.sin(tt * 0.19) * Math.max(0, (dw - W) * 0.28);
      const panY = staticFrame ? 0 : Math.cos(tt * 0.15) * Math.max(0, (dh - H) * 0.28);
      const dx = clamp((W - dw) * cfg.focus[0] + panX, W - dw, 0);
      const dy = clamp((H - dh) * cfg.focus[1] + panY, H - dh, 0);

      ctx.save();
      ctx.drawImage(img, dx, dy, dw, dh);
      drawFX(ctx, cfg.fx, 0, 0, W, H, tt, staticFrame, 1.0);

      // Warm copperplate vignette & bottom dark-sepia readability scrim
      const v = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.24, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(0.75, "rgba(24,16,8,0.08)");
      v.addColorStop(1, "rgba(24,16,8,0.34)");
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);

      const fg = ctx.createLinearGradient(0, H * 0.76, 0, H);
      fg.addColorStop(0, "rgba(18,12,7,0)");
      fg.addColorStop(1, "rgba(18,12,7,0.58)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, H * 0.76, W, H * 0.24);
      ctx.restore();
      return true;
    },
  };
})();
