/* ═══════════════════════════════════════════════════════════
   寰宇时序 · L1/L2 Visual Plate Engine + 2.5D Atmosphere (v4)
   29 bespoke L1 WebP copperplate plates, 18 L2 archetype slots
   covering all 56 scene families (zero-anachronism guard), and
   12 deterministic 2.5D Canvas lighting/particle FX shaders.
   ═══════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ── L1 Bespoke Event Plates (29) ────────────────────────── */
  const PLATES = {
    "zheng-hes-voyages":            { fx: "sea_glint",   focus: [0.5, 0.52], tint: "#2c5f6e" },
    "pyramids-of-giza":             { fx: "desert_sun",  focus: [0.5, 0.54], tint: "#c49448" },
    "gutenbergs-press":             { fx: "firelight",   focus: [0.5, 0.48], tint: "#d88a38" },
    "taj-mahal":                    { fx: "water_dawn",  focus: [0.5, 0.50], tint: "#d69478" },
    "tenochtitlan-founded":         { fx: "ink_mist",    focus: [0.5, 0.50], tint: "#4a7362" },
    "baghdad-founded":              { fx: "water_dawn",  focus: [0.5, 0.50], tint: "#2c6b78" },
    "khmer-empire":                 { fx: "ink_mist",    focus: [0.5, 0.52], tint: "#3e6b58" },
    "the-silk-road":                { fx: "desert_sun",  focus: [0.5, 0.52], tint: "#b88a3e" },
    "qin-unifies-china":            { fx: "firelight",   focus: [0.5, 0.52], tint: "#b0432c" },
    "apollo-11":                    { fx: "starfield",   focus: [0.5, 0.48], tint: "#2c4e6b" },
    "maori-reach-aotearoa":         { fx: "sea_glint",   focus: [0.5, 0.52], tint: "#2b636b" },
    "athenian-democracy":           { fx: "gold_rays",   focus: [0.5, 0.50], tint: "#c49452" },
    "hagia-sophia":                 { fx: "gold_rays",   focus: [0.5, 0.50], tint: "#c89642" },
    "mali-empire":                  { fx: "desert_sun",  focus: [0.5, 0.52], tint: "#b87e3c" },
    "borobudur":                    { fx: "ink_mist",    focus: [0.5, 0.52], tint: "#567058" },
    "inca-empire":                  { fx: "ink_mist",    focus: [0.5, 0.52], tint: "#4c725a" },
    "watts-steam-engine":           { fx: "steam_plume", focus: [0.5, 0.50], tint: "#9e6238" },
    "meiji-restoration":            { fx: "steam_plume", focus: [0.5, 0.52], tint: "#4a6274" },
    "roman-empire":                 { fx: "gold_rays",   focus: [0.5, 0.50], tint: "#b86b44" },
    "magellans-circumnavigation":   { fx: "sea_glint",   focus: [0.5, 0.52], tint: "#2e5c6e" },
    "indus-civilization":           { fx: "water_dawn",  focus: [0.5, 0.52], tint: "#b87a4e" },
    "timurid-empire":               { fx: "gold_rays",   focus: [0.5, 0.50], tint: "#2d6a88" },
    "gobekli-tepe":                 { fx: "desert_sun",  focus: [0.5, 0.52], tint: "#b88a50" },
    "moai-of-rapa-nui":             { fx: "sea_glint",   focus: [0.5, 0.50], tint: "#486e68" },
    "wright-brothers-first-flight": { fx: "gold_rays",   focus: [0.5, 0.52], tint: "#5a7c8c" },
    "great-zimbabwe":               { fx: "desert_sun",  focus: [0.5, 0.52], tint: "#8e7046" },
    "tang-dynasty":                 { fx: "ink_mist",    focus: [0.5, 0.50], tint: "#b84c32" },
    "french-revolution":            { fx: "firelight",   focus: [0.5, 0.52], tint: "#a84434" },
    "d-day":                        { fx: "sea_glint",      focus: [0.5, 0.54], tint: "#2f5a78" },
    "hiroshima":                    { fx: "atomic_pulse",   focus: [0.5, 0.52], tint: "#a84432" },
    "nagasaki":                     { fx: "atomic_pulse",   focus: [0.5, 0.52], tint: "#9e4836" },
    "berlin-airlift":               { fx: "air_corridor",   focus: [0.5, 0.50], tint: "#2f5a78" },
    "end-of-world-war-ii":          { fx: "sea_glint",      focus: [0.5, 0.52], tint: "#3b6478" },
    "battle-of-stalingrad":         { fx: "firelight",      focus: [0.5, 0.52], tint: "#8c4a38" },
    "philippine-independence":      { fx: "sovereign_glow", focus: [0.5, 0.52], tint: "#b8872f" },
  };

  /* ── L2 Archetype Slots (18) — ready for Phase 2B WebP drop-in ── */
  const L2_SLOTS = {
    "l2-prehistory":         { fx: "desert_sun",    tint: "#9e7c4e" },
    "l2-ancient-monument":   { fx: "gold_rays",     tint: "#b88c48" },
    "l2-sacred-sanctuary":   { fx: "gold_rays",     tint: "#b08644" },
    "l2-ancient-city":       { fx: "water_dawn",    tint: "#b87e52" },
    "l2-medieval-city":      { fx: "ink_mist",      tint: "#6e7264" },
    "l2-modern-metropolis":  { fx: "gold_rays",     tint: "#4a6478" },
    "l2-ancient-empire":     { fx: "sovereign_glow",tint: "#a84432" },
    "l2-islamic-citadel":    { fx: "water_dawn",    tint: "#2e6d68" },
    "l2-modern-sovereignty": { fx: "sovereign_glow",tint: "#b8872f" },
    "l2-revolution":         { fx: "firelight",     tint: "#a84232" },
    "l2-treaty-chronicle":   { fx: "gold_rays",     tint: "#9c7840" },
    "l2-ancient-warfare":    { fx: "firelight",     tint: "#9e4834" },
    "l2-gunpowder-trench":   { fx: "firelight",     tint: "#7a5240" },
    "l2-maritime-voyage":    { fx: "sea_glint",     tint: "#2e5c6e" },
    "l2-caravan-industry":   { fx: "steam_plume",   tint: "#8e6a3e" },
    "l2-modern-airpower":    { fx: "air_corridor",  tint: "#2f5a78" },
    "l2-cataclysm":          { fx: "atomic_pulse",  tint: "#9e4030" },
    "l2-space-digital":      { fx: "digital_grid",  tint: "#3e4e7a" },
  };

  /* ── Complete 56/56 scene_variants family -> L2 slot mapping ── */
  const FAMILY_TO_L2 = {
    "hunt":                 "l2-prehistory",
    "agri":                 "l2-prehistory",
    "megalith":             "l2-prehistory",
    "pyramid":              "l2-ancient-monument",
    "ziggurat":             "l2-ancient-monument",
    "temple":               "l2-sacred-sanctuary",
    "stupa":                "l2-sacred-sanctuary",
    "church":               "l2-sacred-sanctuary",
    "mosque":               "l2-sacred-sanctuary",
    "mughal-tomb":          "l2-sacred-sanctuary",
    "pilgrim":              "l2-sacred-sanctuary",
    "city-ancient":         "l2-ancient-city",
    "city-classical":       "l2-ancient-city",
    "palace":               "l2-ancient-city",
    "city":                 "l2-medieval-city",
    "city-medieval":        "l2-medieval-city",
    "city-earlymodern":     "l2-medieval-city",
    "city-modern":          "l2-modern-metropolis",
    "cn-founding":          "l2-ancient-empire",
    "roman-founding":       "l2-ancient-empire",
    "south-asian-founding": "l2-ancient-empire",
    "sea-founding":         "l2-ancient-empire",
    "african-founding":     "l2-ancient-empire",
    "american-founding":    "l2-ancient-empire",
    "steppe-founding":      "l2-ancient-empire",
    "islamic-founding":     "l2-islamic-citadel",
    "modern-founding":      "l2-modern-sovereignty",
    "revolution":           "l2-revolution",
    "treaty":               "l2-treaty-chronicle",
    "script":               "l2-treaty-chronicle",
    "paper":                "l2-treaty-chronicle",
    "printing":             "l2-treaty-chronicle",
    "phalanx":              "l2-ancient-warfare",
    "chariot":              "l2-ancient-warfare",
    "cavalry":              "l2-ancient-warfare",
    "cn-cavalry":           "l2-ancient-warfare",
    "siege":                "l2-ancient-warfare",
    "march":                "l2-ancient-warfare",
    "cannon":               "l2-gunpowder-trench",
    "musket":               "l2-gunpowder-trench",
    "trench":               "l2-gunpowder-trench",
    "caravel":              "l2-maritime-voyage",
    "galleon":              "l2-maritime-voyage",
    "junk":                 "l2-maritime-voyage",
    "greek-naval":          "l2-maritime-voyage",
    "ship":                 "l2-maritime-voyage",
    "naval":                "l2-maritime-voyage",
    "camel":                "l2-caravan-industry",
    "industry":             "l2-caravan-industry",
    "air":                  "l2-modern-airpower",
    "atomic":               "l2-cataclysm",
    "disaster":             "l2-cataclysm",
    "plague":               "l2-cataclysm",
    "wave":                 "l2-cataclysm",
    "rocket":               "l2-space-digital",
    "digital":              "l2-space-digital",
  };

  let assetVer = "";
  const cache = {};
  let evIndex = null;

  function findEvent(evOrId) {
    if (!evOrId) return null;
    if (typeof evOrId === "object") return evOrId;
    const A = window.WORLD_ATLAS;
    if (!A || !Array.isArray(A.events)) return null;
    if (!evIndex || evIndex._len !== A.events.length) {
      evIndex = { _len: A.events.length };
      for (let i = 0; i < A.events.length; i++) {
        const e = A.events[i];
        if (e && e.id) evIndex[e.id] = e;
      }
    }
    return evIndex[evOrId] || null;
  }

  /* ── L1 + L2 Zero-Anachronism Resolver ───────────────────── */
  function resolve(evOrId) {
    const id = typeof evOrId === "string" ? evOrId : (evOrId && evOrId.id);
    if (!id && !evOrId) return null;
    if (id && PLATES[id]) {
      const cfg = PLATES[id];
      return { key: id, asset: id, fx: cfg.fx, focus: cfg.focus, tint: cfg.tint, tier: "L1", l2Slot: null };
    }
    const ev = findEvent(evOrId);
    const A = window.WORLD_ATLAS;
    const sv = A && A.sceneVariants;
    const fam = (sv && id && sv[id]) || (ev && ev.s) || "";
    const y = (ev && typeof ev.y === "number") ? ev.y : 0;
    const rg = (ev && ev.rg) || "";
    const lon = (ev && typeof ev.lon === "number") ? ev.lon : 0;
    const lat = (ev && typeof ev.lat === "number") ? ev.lat : 0;
    const l2Slot = FAMILY_TO_L2[fam] || (ev && ev.k === "war" ? "l2-ancient-warfare" : ev && ev.k === "trade" ? "l2-maritime-voyage" : "l2-medieval-city");
    const slotMeta = L2_SLOTS[l2Slot] || { fx: "gold_rays", tint: "#8e6a3e" };
    let asset = null;
    let fx = slotMeta.fx;

    if (fam === "megalith" || fam === "hunt" || fam === "agri") {
      asset = "gobekli-tepe"; fx = "desert_sun";
    } else if (fam === "pyramid") {
      asset = "pyramids-of-giza"; fx = "desert_sun";
    } else if (fam === "ziggurat" || fam === "city-ancient") {
      asset = "indus-civilization"; fx = "water_dawn";
    } else if (fam === "stupa") {
      asset = "borobudur"; fx = "ink_mist";
    } else if (fam === "mosque" || fam === "islamic-founding") {
      asset = "baghdad-founded"; fx = "water_dawn";
    } else if (fam === "church") {
      asset = "hagia-sophia"; fx = "gold_rays";
    } else if (fam === "mughal-tomb") {
      asset = "taj-mahal"; fx = "water_dawn";
    } else if (fam === "temple") {
      asset = rg === "sea" ? "khmer-empire" : rg === "la" ? "tenochtitlan-founded" : rg === "oc" ? "moai-of-rapa-nui" : "athenian-democracy";
      fx = "gold_rays";
    } else if (fam === "city-classical") {
      asset = rg === "ea" ? "tang-dynasty" : "athenian-democracy";
      fx = "gold_rays";
    } else if (fam === "palace") {
      asset = rg === "ea" ? "tang-dynasty" : rg === "sa" ? "taj-mahal" : (rg === "me" || rg === "ca") ? "timurid-empire" : "roman-empire";
      fx = "gold_rays";
    } else if (fam === "city-medieval") {
      asset = rg === "ea" ? "tang-dynasty" : rg === "me" ? "baghdad-founded" : rg === "ca" ? "timurid-empire" : rg === "af" ? "mali-empire" : rg === "la" ? "inca-empire" : "hagia-sophia";
      fx = "ink_mist";
    } else if (fam === "city-earlymodern" || (fam === "city" && y < 1850)) {
      asset = rg === "ea" ? "tang-dynasty" : (rg === "me" || rg === "ca") ? "timurid-empire" : rg === "la" ? "tenochtitlan-founded" : rg === "sea" ? "khmer-empire" : rg === "af" ? "great-zimbabwe" : (y >= 1440 ? "gutenbergs-press" : "hagia-sophia");
      fx = "gold_rays";
    } else if (fam === "cn-founding" || fam === "cn-cavalry") {
      asset = y >= 500 ? "tang-dynasty" : "qin-unifies-china";
      fx = "sovereign_glow";
    } else if (fam === "roman-founding") {
      asset = "roman-empire"; fx = "sovereign_glow";
    } else if (fam === "south-asian-founding") {
      asset = y >= 1200 ? "taj-mahal" : "indus-civilization";
      fx = "sovereign_glow";
    } else if (fam === "sea-founding") {
      asset = "khmer-empire"; fx = "sovereign_glow";
    } else if (fam === "african-founding") {
      asset = lon < 10 ? "mali-empire" : "great-zimbabwe";
      fx = "sovereign_glow";
    } else if (fam === "american-founding") {
      asset = lat < 0 ? "inca-empire" : "tenochtitlan-founded";
      fx = "sovereign_glow";
    } else if (fam === "steppe-founding" || fam === "camel" || fam === "pilgrim") {
      asset = fam === "steppe-founding" ? "timurid-empire" : "the-silk-road";
      fx = "desert_sun";
    } else if (fam === "printing") {
      asset = "gutenbergs-press"; fx = "gold_rays";
    } else if (fam === "paper" || fam === "script" || fam === "treaty") {
      asset = "l2-treaty-chronicle"; fx = "gold_rays";
    } else if (fam === "industry" && y < 1945) {
      asset = "watts-steam-engine"; fx = "steam_plume";
    } else if (fam === "caravel" || fam === "galleon" || fam === "junk" || fam === "greek-naval" || (fam === "ship" && y < 1900) || (fam === "naval" && y < 1914)) {
      asset = (rg === "ea" || rg === "sea" || fam === "junk") ? "zheng-hes-voyages" : rg === "oc" ? "maori-reach-aotearoa" : "magellans-circumnavigation";
      fx = "sea_glint";
    } else if (fam === "naval" || fam === "ship") {
      asset = "l2-maritime-voyage"; fx = "sea_glint";
    } else if (fam === "phalanx" || fam === "chariot" || fam === "cavalry" || fam === "siege" || fam === "march") {
      if (y < 1500) {
        asset = rg === "ea" ? "qin-unifies-china" : rg === "ca" ? "the-silk-road" : rg === "me" ? "baghdad-founded" : rg === "la" ? "tenochtitlan-founded" : (y < 500 ? "roman-empire" : "l2-ancient-warfare");
      } else {
        asset = fam === "siege" ? "l2-gunpowder-trench" : "l2-ancient-warfare";
      }
      fx = "firelight";
    } else if (fam === "atomic") {
      asset = "l2-cataclysm"; fx = "atomic_pulse";
    } else if (fam === "air") {
      asset = "l2-modern-airpower"; fx = "air_corridor";
    } else if (fam === "modern-founding") {
      asset = "l2-modern-sovereignty"; fx = "sovereign_glow";
    } else if (fam === "digital") {
      asset = "l2-space-digital"; fx = "digital_grid";
    } else if (fam === "rocket") {
      asset = "l2-space-digital"; fx = "starfield";
    } else if (fam === "disaster" || fam === "plague" || fam === "wave") {
      asset = "l2-cataclysm"; fx = fam === "wave" ? "sea_glint" : "atomic_pulse";
    } else if (fam === "industry") {
      asset = "l2-caravan-industry"; fx = "steam_plume";
    } else if (fam === "revolution") {
      asset = "l2-revolution"; fx = "firelight";
    } else if (fam === "trench" || fam === "cannon" || fam === "musket") {
      asset = "l2-gunpowder-trench"; fx = "firelight";
    } else if (fam === "city-modern" || fam === "city") {
      asset = "l2-modern-metropolis"; fx = "gold_rays";
    }
    if (!asset) asset = y >= 1850 ? "l2-modern-metropolis" : "hagia-sophia";

    const baseCfg = asset && PLATES[asset];
    return {
      key: id || asset || l2Slot,
      asset,
      fx,
      focus: baseCfg ? baseCfg.focus : [0.5, 0.5],
      tint: baseCfg ? baseCfg.tint : slotMeta.tint,
      tier: asset ? "L2" : "shader",
      l2Slot,
    };
  }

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

  function preloadAsset(assetId, focus, onReady) {
    if (!assetId) return "error";
    let rec = cache[assetId];
    if (!rec) {
      rec = cache[assetId] = { status: "loading", img: new Image(), circle: null, cbs: [] };
      if (typeof onReady === "function") rec.cbs.push(onReady);
      rec.img.decoding = "async";
      rec.img.onload = () => {
        try {
          rec.circle = buildFeathered(rec.img, focus);
          rec.status = "ready";
        } catch (err) {
          rec.status = "error";
        }
        const cbs = rec.cbs.splice(0);
        cbs.forEach((fn) => { try { fn(assetId); } catch (e) {} });
      };
      rec.img.onerror = () => {
        rec.status = "error";
        rec.cbs.length = 0;
      };
      rec.img.src = "assets/plates/" + assetId + ".webp" + (assetVer ? "?v=" + assetVer : "");
      return rec.status;
    }
    if (rec.status === "loading" && typeof onReady === "function") rec.cbs.push(onReady);
    else if (rec.status === "ready" && typeof onReady === "function") onReady(assetId);
    return rec.status;
  }

  function preload(evOrId, onReady) {
    const res = resolve(evOrId);
    if (!res || !res.asset) return "error";
    return preloadAsset(res.asset, res.focus, onReady);
  }

  /* ── Deterministic 2.5D Canvas FX Shaders (12) ────────── */
  function drawFX(ctx, fx, x, y, W, H, t, staticFrame, strength) {
    const k = strength == null ? 1 : strength;
    const tt = staticFrame ? 0 : (t || 0);
    ctx.save();
    ctx.translate(x, y);
    if (fx === "sea_glint") {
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
    } else if (fx === "atomic_pulse") {
      // Restrained concentric thermal/overpressure sheen + amber-crimson horizon shimmer + fine ember motes
      const cx = W * 0.5, cy = H * 0.5;
      const baseR = Math.min(W, H);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR * 0.44);
      const breath = staticFrame ? 0.16 : (0.13 + 0.05 * Math.sin(tt * 2.1));
      hg.addColorStop(0, "rgba(244,176,92," + (breath * k) + ")");
      hg.addColorStop(0.5, "rgba(196,86,52," + (breath * 0.5 * k) + ")");
      hg.addColorStop(1, "rgba(168,62,44,0)");
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const q = staticFrame ? (0.24 + i * 0.25) : ((tt * 0.22 + i * 0.33) % 1);
        ctx.strokeStyle = "rgba(196,92,48," + ((0.26 * (1 - q)) * k) + ")";
        ctx.lineWidth = 1.2 * (1 - q) + 0.4;
        ctx.beginPath(); ctx.arc(cx, cy, baseR * (0.08 + q * 0.42), 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = "rgba(220,162,102," + (0.42 * k) + ")";
      for (let i = 0; i < 9; i++) {
        const mx = W * ((0.18 + i * 0.095 + tt * 0.011) % 0.84);
        const my = H * (0.76 - ((0.12 + i * 0.13 + tt * 0.022) % 0.58));
        ctx.beginPath(); ctx.arc(mx, my, 1.15, 0, TAU); ctx.fill();
      }
    } else if (fx === "air_corridor") {
      // Diagonal amber-ivory searchlight beams sweeping skyward + twin contrail streaks + radar arc ticks
      const cx = W * 0.5, cy = H * 0.5;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 2; i++) {
        const sway = staticFrame ? (i === 0 ? -0.18 : 0.22) : Math.sin(tt * 0.55 + i * 2.1) * 0.24;
        ctx.save();
        ctx.translate(W * (i === 0 ? 0.32 : 0.68), H * 0.92);
        ctx.rotate(sway);
        const sg = ctx.createLinearGradient(0, 0, 0, -H * 0.86);
        sg.addColorStop(0, "rgba(255,232,176," + (0.20 * k) + ")");
        sg.addColorStop(1, "rgba(255,232,176,0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(-W * 0.015, 0); ctx.lineTo(W * 0.015, 0);
        ctx.lineTo(W * 0.11, -H * 0.86); ctx.lineTo(-W * 0.11, -H * 0.86);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      for (let i = 0; i < 2; i++) {
        const prog = staticFrame ? (0.36 + i * 0.34) : ((tt * 0.07 + i * 0.5) % 1);
        const px = W * (0.1 + prog * 0.82);
        const py = H * (0.26 + i * 0.12 - prog * 0.05);
        const cg = ctx.createLinearGradient(px, py, px - W * 0.18, py + H * 0.02);
        cg.addColorStop(0, "rgba(250,246,238," + (0.42 * k) + ")");
        cg.addColorStop(1, "rgba(250,246,238,0)");
        ctx.strokeStyle = cg; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - W * 0.18, py + H * 0.02); ctx.stroke();
      }
      const rad = Math.min(W, H) * 0.34;
      const a0 = staticFrame ? -0.9 : (tt * 0.9) % TAU;
      ctx.strokeStyle = "rgba(47,90,120," + (0.24 * k) + ")";
      ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(cx, cy, rad, a0, a0 + 0.95); ctx.stroke();
    } else if (fx === "sovereign_glow") {
      // Golden sunburst rays radiating from top-center + warm dawn bloom + gently rising gold dust motes
      const ox = W * 0.5, oy = H * 0.22;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const dg = ctx.createRadialGradient(ox, oy, 0, ox, oy, W * 0.48);
      dg.addColorStop(0, "rgba(255,228,156," + (0.22 * k) + ")");
      dg.addColorStop(0.55, "rgba(214,168,78," + (0.09 * k) + ")");
      dg.addColorStop(1, "rgba(214,168,78,0)");
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI * 0.16 + i * (Math.PI * 0.135) + (staticFrame ? 0 : Math.sin(tt * 0.45 + i) * 0.02);
        const len = Math.max(W, H) * 0.85;
        ctx.fillStyle = "rgba(255,232,168," + ((0.06 + (i % 2) * 0.03) * k) + ")";
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(ang - 0.045) * len, oy + Math.sin(ang - 0.045) * len);
        ctx.lineTo(ox + Math.cos(ang + 0.045) * len, oy + Math.sin(ang + 0.045) * len);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "rgba(232,190,94," + (0.50 * k) + ")";
      for (let i = 0; i < 8; i++) {
        const mx = W * (0.18 + i * 0.09) + Math.sin(tt * 0.8 + i * 1.6) * W * 0.02;
        const my = H * (0.82 - ((0.1 + i * 0.13 + tt * 0.022) % 0.62));
        ctx.beginPath(); ctx.arc(mx, my, 1.35, 0, TAU); ctx.fill();
      }
    } else if (fx === "digital_grid") {
      // Subtle antique-brass & sapphire meridian grid arcs + pulsing golden constellation packet nodes
      const cx = W * 0.5, cy = H * 0.5;
      const R = Math.min(W, H) * 0.42;
      ctx.strokeStyle = "rgba(72,90,136," + (0.16 * k) + ")";
      ctx.lineWidth = 0.85;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath(); ctx.ellipse(cx, cy, R * (i * 0.34), R * 0.92, 0, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.92, R * (i * 0.34), 0, 0, TAU); ctx.stroke();
      }
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + (staticFrame ? 0.25 : tt * 0.04);
        const rr = R * (i % 2 === 0 ? 0.72 : 0.48);
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      ctx.strokeStyle = "rgba(184,135,47," + (0.24 * k) + ")";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const nxt = pts[(i + 1) % pts.length];
        ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(nxt[0], nxt[1]);
        if (i < 3) { ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 3][0], pts[i + 3][1]); }
      }
      ctx.stroke();
      for (let i = 0; i < pts.length; i++) {
        const p = staticFrame ? 0.75 : (0.45 + 0.55 * Math.abs(Math.sin(tt * 1.9 + i * 1.2)));
        ctx.fillStyle = "rgba(232,188,88," + (0.68 * p * k) + ")";
        ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], 1.8 + p * 1.2, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  window.AtlasPlates = {
    PLATES,
    L2_SLOTS,
    FAMILY_TO_L2,
    setVersion(v) { assetVer = v || ""; },
    has(id) { return !!(id && PLATES[id]); },
    hasVisual(evOrId) { const r = resolve(evOrId); return !!(r && r.asset); },
    resolve,
    list() { return Object.keys(PLATES); },
    status(evOrId) {
      const r = resolve(evOrId);
      if (!r || !r.asset) return "idle";
      return cache[r.asset] ? cache[r.asset].status : "idle";
    },
    preload,

    drawFXOnMap(ctx, fx, cx, cy, r, t, staticFrame, strength) {
      if (!fx) return false;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.clip();
      drawFX(ctx, fx, cx - r, cy - r, r * 2, r * 2, t, staticFrame, strength == null ? 0.72 : strength);
      ctx.restore();
      return true;
    },

    drawMap(ctx, evOrId, cx, cy, r, t, staticFrame, opts) {
      const res = resolve(evOrId);
      if (!res || !res.asset) return false;
      const st = preloadAsset(res.asset, res.focus);
      if (st !== "ready" || !cache[res.asset] || !cache[res.asset].circle) return false;
      const o = opts || {};
      const alpha = o.alpha == null ? 1 : o.alpha;
      const showRim = o.showRim !== false;
      const tt = staticFrame ? 0 : (t || 0);
      const scale = staticFrame ? 1 : (1 + 0.018 * Math.sin(tt * 0.35));
      const ox = staticFrame ? 0 : Math.sin(tt * 0.27) * 1.8;
      const oy = staticFrame ? 0 : Math.cos(tt * 0.23) * 1.4;
      const rr = r * scale;

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.drawImage(cache[res.asset].circle, cx - rr + ox, cy - rr + oy, rr * 2, rr * 2);

      // Clip softly for 2.5D atmosphere so sparkles stay within plate
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.90, 0, TAU);
      ctx.clip();
      drawFX(ctx, res.fx, cx - r, cy - r, r * 2, r * 2, tt, staticFrame, 0.85);
      ctx.restore();

      if (showRim) {
        ctx.strokeStyle = "rgba(146,104,42,0.28)";
        ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, TAU); ctx.stroke();
        ctx.strokeStyle = "rgba(116,88,56,0.16)";
        ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.955, 0, TAU); ctx.stroke();
      }
      ctx.restore();
      return true;
    },

    drawStage(ctx, evOrId, W, H, t, staticFrame) {
      const res = resolve(evOrId);
      if (!res || !res.asset) return false;
      const st = preloadAsset(res.asset, res.focus);
      if (st !== "ready" || !cache[res.asset] || !cache[res.asset].img) return false;
      const img = cache[res.asset].img;
      const iw = img.naturalWidth || 960;
      const ih = img.naturalHeight || 720;
      const tt = staticFrame ? 0 : (t || 0);
      const ken = staticFrame ? 1.03 : (1.03 + 0.042 * (0.5 - 0.5 * Math.cos(tt * 0.28)));
      const cover = Math.max(W / iw, H / ih) * ken;
      const dw = iw * cover;
      const dh = ih * cover;
      const panX = staticFrame ? 0 : Math.sin(tt * 0.19) * Math.max(0, (dw - W) * 0.28);
      const panY = staticFrame ? 0 : Math.cos(tt * 0.15) * Math.max(0, (dh - H) * 0.28);
      const dx = clamp((W - dw) * res.focus[0] + panX, W - dw, 0);
      const dy = clamp((H - dh) * res.focus[1] + panY, H - dh, 0);

      ctx.save();
      ctx.drawImage(img, dx, dy, dw, dh);
      drawFX(ctx, res.fx, 0, 0, W, H, tt, staticFrame, 1.0);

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

    drawArchivalStage(ctx, evOrId, W, H, t, staticFrame) {
      const res = resolve(evOrId) || { fx: "gold_rays", tint: "#8e6a3e" };
      const tt = staticFrame ? 0 : (t || 0);
      const cx = W * 0.5, cy = H * 0.46;
      const R = Math.min(W, H) * 0.36;
      ctx.save();
      // Warm aged parchment radial wash
      const bg = ctx.createRadialGradient(cx, cy, R * 0.12, cx, cy, Math.max(W, H) * 0.78);
      bg.addColorStop(0, "#f5ecda");
      bg.addColorStop(0.55, "#e8dac0");
      bg.addColorStop(1, "#cbb692");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle copperplate paper horizontal crosshatch
      ctx.strokeStyle = "rgba(92,68,42,0.055)";
      ctx.lineWidth = 0.8;
      for (let y = 12; y < H; y += 8) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // Engraved brass compass & meridian arcs
      ctx.strokeStyle = "rgba(116,84,42,0.22)";
      ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.72, 0, TAU); ctx.stroke();
      ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.16, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 0.52, R, 0, 0, TAU);
      ctx.ellipse(cx, cy, R, R * 0.38, 0, 0, TAU);
      ctx.stroke();

      // Azimuth cardinal lines + scale ticks
      ctx.strokeStyle = "rgba(116,84,42,0.18)";
      ctx.beginPath();
      ctx.moveTo(0, cy); ctx.lineTo(W, cy);
      ctx.moveTo(cx, 0); ctx.lineTo(cx, H);
      ctx.stroke();
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU;
        const r0 = R * (i % 9 === 0 ? 0.88 : i % 3 === 0 ? 0.93 : 0.96);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.stroke();
      }

      // Subtle double hairline plate frame ticks inside edges
      ctx.strokeStyle = "rgba(120,88,48,0.24)";
      ctx.lineWidth = 1.0;
      ctx.strokeRect(18, 18, W - 36, H - 36);
      ctx.strokeStyle = "rgba(120,88,48,0.12)";
      ctx.strokeRect(24, 24, W - 48, H - 48);

      // Full atmospheric shader overlay
      drawFX(ctx, res.fx, 0, 0, W, H, tt, staticFrame, 1.0);

      // Soft warm sepia vignette & bottom scrim
      const v = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, Math.max(W, H) * 0.78);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(0.75, "rgba(38,26,14,0.08)");
      v.addColorStop(1, "rgba(38,26,14,0.34)");
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
      const fg = ctx.createLinearGradient(0, H * 0.76, 0, H);
      fg.addColorStop(0, "rgba(24,16,8,0)");
      fg.addColorStop(1, "rgba(24,16,8,0.44)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, H * 0.76, W, H * 0.24);
      ctx.restore();
      return true;
    },
  };
})();
