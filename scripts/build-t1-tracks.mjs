#!/usr/bin/env node
/* Build data/t1_tracks.json: exactly 100 curated/template T1 16-second
   entity tracks across non-T2 war, trade, exploration & migration events.
   Every archetype passes the same [minYear, maxYear] + forbidRegions check
   enforced by scripts/validate-data.mjs. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const slug = (s) => String(s).toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) || "event";

const events = read("data/events.json");
const theatre = read("data/theatre.json").theatres || {};
const sb = read("data/sandbox_tracks.json");
const archs = sb.archetypes || {};
const t2 = new Set(Object.keys(sb.demos || {}));

function validArch(id, ev) {
  const a = archs[id];
  if (!a) return false;
  if (ev.y < a.minYear || ev.y > a.maxYear) return false;
  if (Array.isArray(a.forbidRegions) && a.forbidRegions.includes(ev.rg)) return false;
  return true;
}

function pickArchetype(ev) {
  const s = ev.s || "";
  const k = ev.k || "";
  const rg = ev.rg || "";
  const cands = [];
  if (k === "disaster" || k === "politics" || s === "march" || s === "protest" || s === "plague" || /march|salt|olympic|pandemic|covid|earthquake|tsunami|fukushima|tonga|belt|depression|versailles|marshall|oil-crisis|9-11|september/i.test(ev.id || "")) {
    return (k === "trade" && ev.y >= 1900) ? "airlift-transport" : "civic-corridor";
  }
  if (k === "exploration" || k === "trade" || s === "ship" || s === "caravel" || s === "junk") {
    if (s === "air" || ev.y >= 1903 && /flight|aviation|space|apollo|sputnik|moon/i.test(ev.t[1])) cands.push("b29-bomber", "airlift-transport");
    if (rg === "ea" || rg === "sea") cands.push("treasure-ship", "fuchuan", "louchuan-warship");
    cands.push("carrack", "caravel", "galleon", "viking-longship", "steam-ironclad", "pilgrim-caravan", "paleolithic-hunter");
  } else if (k === "war" || s === "siege" || s === "naval" || s === "cavalry" || s === "cannon" || s === "trench" || s === "air") {
    if (s === "atomic" || ev.id === "nagasaki") cands.push("b29-bomber");
    if (s === "air") cands.push("fighter-interceptor", "dive-bomber", "stealth-strike");
    if (s === "naval") cands.push("carrier-group", "steam-ironclad", "galleon", "galleass", "louchuan-warship", "phalanx-hoplite");
    if (s === "trench") cands.push("trench-infantry", "panzer-wedge");
    if (s === "cannon") cands.push("field-artillery", "hongyi-cannon", "ottoman-bombard", "heavy-howitzer", "panzer-wedge");
    if (s === "siege") cands.push("panzer-wedge", "breech-rifle-line", "musket-line", "ottoman-bombard", "counterweight-trebuchet", "chinese-fortress-archers", "siege-tower-mangonel");
    if (s === "cavalry") cands.push("panzer-wedge", "eight-banner-cavalry", "heavy-cavalry", "mongol-horse-archer", "heavy-knight", "bronze-chariot");
    cands.push("stealth-strike", "panzer-wedge", "breech-rifle-line", "musket-line", "heavy-knight", "phalanx-hoplite", "bronze-chariot", "paleolithic-hunter");
  } else {
    cands.push("airlift-transport", "ice-road-convoy", "musket-line", "pilgrim-caravan", "phalanx-hoplite", "paleolithic-hunter");
  }
  for (const id of cands) if (validArch(id, ev)) return id;
  // Safe universal fallback (never pick combat tank for non-war events)
  if (validArch("civic-corridor", ev)) return "civic-corridor";
  for (const id of Object.keys(archs)) if (validArch(id, ev)) return id;
  return "paleolithic-hunter";
}

function modeFor(ev, archId) {
  const cat = archs[archId] ? archs[archId].category : "land";
  if (cat === "naval" || ev.s === "naval" || ev.s === "ship") return "naval";
  if (cat === "air" || ev.s === "air" || ev.s === "atomic") return "air";
  if (cat === "cavalry" || ev.s === "cavalry") return "cavalry";
  if (cat === "artillery" || ev.s === "cannon") return "artillery";
  if (ev.k === "trade" || ev.k === "exploration") return "trade";
  return "land";
}

function colorFor(ev) {
  if (ev.k === "war") return "#a83e2c";
  if (ev.k === "trade") return "#b98a34";
  if (ev.k === "exploration") return "#2e5c6e";
  return "#5a6650";
}

function extractPts(ev, id) {
  const th = theatre[id];
  if (th) {
    if (Array.isArray(th.routes) && th.routes[0] && Array.isArray(th.routes[0].pts) && th.routes[0].pts.length >= 2) {
      return th.routes[0].pts.slice(0, 8).map(([lat, lon]) => [+lat.toFixed(2), +lon.toFixed(2)]);
    }
    if (Array.isArray(th.fronts) && th.fronts[0] && Array.isArray(th.fronts[0].pts) && th.fronts[0].pts.length >= 2) {
      return th.fronts[0].pts.slice(0, 6).map(([lat, lon]) => [+lat.toFixed(2), +lon.toFixed(2)]);
    }
  }
  if (Array.isArray(ev.link) && ev.link.length >= 1) {
    const p = ev.link[0];
    return [[+p[0].toFixed(2), +p[1].toFixed(2)], [+ev.lat.toFixed(2), +ev.lon.toFixed(2)]];
  }
  // Regional deterministic approach vector (no random jitter)
  const h = id.split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const ang = ((h % 360) * Math.PI) / 180;
  const dist = ev.s === "naval" || ev.k === "exploration" ? 9.5 : ev.y >= 1900 ? 6.5 : 4.2;
  const sLat = Math.max(-75, Math.min(75, ev.lat + Math.sin(ang) * dist * 0.65));
  let sLon = ev.lon + Math.cos(ang) * dist;
  if (sLon > 178) sLon -= 356;
  if (sLon < -178) sLon += 356;
  const mLat = +((sLat + ev.lat) / 2 + Math.cos(ang) * 1.1).toFixed(2);
  const mLon = +((sLon + ev.lon) / 2).toFixed(2);
  return [[+sLat.toFixed(2), +sLon.toFixed(2)], [mLat, mLon], [+ev.lat.toFixed(2), +ev.lon.toFixed(2)]];
}

const enriched = events.map((e) => ({ ...e, id: slug(e.t[1]) })).filter((e) => !t2.has(e.id));
// Priority 1: all 18 legacy theatre scenes not in T2
const p1 = enriched.filter((e) => !!theatre[e.id]);
const p1Ids = new Set(p1.map((e) => e.id));
// Priority 2: highest-value war / exploration / trade / migration events (events with links first, then balanced eras)
const p2 = enriched.filter((e) => !p1Ids.has(e.id) && (["war", "trade", "exploration"].includes(e.k) || (e.link && e.link.length)))
  .sort((a, b) => ((b.link ? 1 : 0) - (a.link ? 1 : 0)) || ((b.f || 0) - (a.f || 0)) || (a.y - b.y));

const selected = [...p1, ...p2].slice(0, 100);
const tracks = {};
for (const ev of selected) {
  const archId = pickArchetype(ev);
  const arch = archs[archId];
  const cert = theatre[ev.id] ? "confirmed" : (ev.y >= 1500 ? "confirmed" : ev.y >= 0 ? "probable" : "conjectured");
  tracks[ev.id] = {
    archetype: archId,
    mode: modeFor(ev, archId),
    certainty: cert,
    color: colorFor(ev),
    unit: { zh: arch.name.zh, en: arch.name.en },
    pts: extractPts(ev, ev.id),
  };
}

const out = {
  version: 1,
  note: "v5 Batch 3 lazy-loaded T1 16-second trajectory layer (100 non-T2 events, zero FIRST_SCREEN weight).",
  count: Object.keys(tracks).length,
  tracks,
};
fs.writeFileSync(path.join(ROOT, "data/t1_tracks.json"), JSON.stringify(out, null, 2) + "\n");
console.log("Built data/t1_tracks.json:", out.count, "tracks (legacy theatres included:", p1.length + ")");
