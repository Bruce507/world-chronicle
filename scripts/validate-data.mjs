#!/usr/bin/env node
/* Validate the collaborative atlas data. No dependencies. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const errs = [];
const warns = [];
const add = (msg) => errs.push(msg);
const warn = (msg) => warns.push(msg);

function slugify(str) {
  return String(str).toLowerCase().normalize("NFKD")
    .replace(/[̀-ͯ]/g, "").replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) || "event";
}

const meta = read("data/meta.json");
const polities = read("data/polities.json");
const events = read("data/events.json");
const theatre = read("data/theatre.json");
const world = read("data/world.geo.json");

const { regions, categories, scenes, eras } = meta;
for (const key of ["meta", "regions", "categories", "scenes", "eras"]) {
  if (!meta[key]) add(`meta.json missing ${key}`);
}
if (!Array.isArray(eras) || !eras.length) add("meta.json eras must be a non-empty array");
for (const e of eras || []) {
  for (const k of ["id", "zh", "en", "from", "to", "weight"]) if (e[k] === undefined) add(`era ${e.id || "?"} missing ${k}`);
  if (e.from >= e.to) add(`era ${e.id}: from must be < to`);
  if (!(e.weight > 0)) add(`era ${e.id}: weight must be > 0`);
}

const iso = new Set();
for (const f of world.features) {
  const p = f.properties;
  if (p.iso2 && p.iso2 !== "-99") iso.add(p.iso2);
  if (p.iso3 && p.iso3 !== "-99") iso.add(p.iso3);
}

const ids = new Map();
const titles = new Map();
for (let i = 0; i < events.length; i++) {
  const e = events[i];
  const at = `event[${i}] (${e.t && e.t[1] || "?"})`;
  if (typeof e.y !== "number" || !Number.isFinite(e.y)) add(`${at}: y must be a number`);
  if (e.y < -12000 || e.y > 2026) add(`${at}: y out of range (${e.y})`);
  if (!Number.isFinite(e.lat) || e.lat < -90 || e.lat > 90) add(`${at}: bad lat`);
  if (!Number.isFinite(e.lon) || e.lon < -180 || e.lon > 180) add(`${at}: bad lon`);
  if (!Array.isArray(e.t) || e.t.length !== 2 || !e.t[0] || !e.t[1]) add(`${at}: t must be [zh,en]`);
  if (!Array.isArray(e.d) || e.d.length !== 2 || !e.d[0] || !e.d[1]) add(`${at}: d must be [zh,en]`);
  if (!categories[e.k]) add(`${at}: unknown category ${e.k}`);
  if (!scenes[e.s]) add(`${at}: unknown scene ${e.s}`);
  if (!regions[e.rg]) add(`${at}: unknown region ${e.rg}`);
  if (e.c && !iso.has(e.c)) warn(`${at}: country code ${e.c} not in Natural Earth`);
  if (e.link !== undefined) {
    if (!Array.isArray(e.link)) add(`${at}: link must be an array`);
    else e.link.forEach((p, j) => {
      if (!Array.isArray(p) || p.length !== 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) add(`${at}: link[${j}] must be [lat,lon]`);
    });
  }
  if (e.v !== undefined && typeof e.v !== "string") add(`${at}: v must be a string`);
  for (const key of ["tx", "dx"]) {
    if (e[key] !== undefined) {
      if (typeof e[key] !== "object" || Array.isArray(e[key])) add(`${at}: ${key} must be an object`);
      else for (const l of ["es", "fr", "ar"]) {
        if (e[key][l] !== undefined && (typeof e[key][l] !== "string" || !e[key][l].trim())) add(`${at}: ${key}.${l} must be a non-empty string`);
      }
    }
  }
  if (e.t && e.t[1]) {
    const id = slugify(e.t[1]);
    if (ids.has(id)) add(`duplicate slug "${id}" for ${at} and ${ids.get(id)}`);
    else ids.set(id, at);
    if (titles.has(e.t[1])) warn(`duplicate English title "${e.t[1]}"`);
    titles.set(e.t[1], true);
  }
}

for (const p of polities) {
  if (!p.id || !p.n || !p.n.zh || !p.n.en) add(`polity ${p.id || "?"}: id and bilingual name required`);
  if (!(p.y1 < p.y2)) add(`polity ${p.id}: y1 must be < y2`);
  if (!regions[p.rg]) add(`polity ${p.id}: unknown region ${p.rg}`);
  if (!(p.r > 0)) add(`polity ${p.id}: radius must be positive`);
}

const keys = Object.keys(theatre.theatres || {});
for (const k of keys) {
  const th = theatre.theatres[k];
  if (!ids.has(k)) add(`theatre key "${k}" does not match any event slug`);
  if (!["war", "trade", "atomic", "disaster", "civic", "march", "pilgrim", "airlift", "founding", "city", "craft", "monument", "revolution"].includes(th.mode)) add(`theatre ${k}: bad mode ${th.mode}`);
  for (const s of th.sides || []) {
    for (const m of s.members || []) if (!iso.has(m) && !["SU"].includes(m)) warn(`theatre ${k}: unknown member ${m}`);
  }
  for (const f of th.fronts || []) if (!Array.isArray(f.pts) || f.pts.length < 2) add(`theatre ${k}: front needs >=2 points`);
  for (const r of th.routes || []) if (!Array.isArray(r.pts) || r.pts.length < 2) add(`theatre ${k}: route needs >=2 points`);
}
for (const r of theatre.tradeRoutes || []) {
  if (!r.id || !r.name || !Array.isArray(r.pts) || r.pts.length < 2) add(`tradeRoute ${r.id || "?"}: invalid`);
}

const states = read("data/state_changes.json");
const seenBirth = new Set();
for (const b of states.births || []) {
  if (!b.key || !b.name || !b.name.zh || !b.name.en) add(`state birth ${b.key || "?"}: key and bilingual name required`);
  if (typeof b.year !== "number" || b.year < -12000 || b.year > 2026) add(`state birth ${b.key}: bad year`);
  if (!Number.isFinite(b.lat) || !Number.isFinite(b.lon)) add(`state birth ${b.key}: bad coordinates`);
  if (seenBirth.has(b.key)) warn(`duplicate state birth key ${b.key}`);
  seenBirth.add(b.key);
}
for (const d of states.dissolutions || []) {
  if (typeof d.year !== "number" || !d.name || !d.name.zh || !d.name.en) add(`dissolution at ${d.year}: bad entry`);
  if (!Number.isFinite(d.lat) || !Number.isFinite(d.lon)) add(`dissolution ${d.name && d.name.en}: bad coordinates`);
}

const chronicles = read("data/country_chronicles.json");
const chronicleCount = Object.keys(chronicles).length;
for (const key of Object.keys(chronicles)) {
  const c = chronicles[key];
  if (!Array.isArray(c.segments) || !c.segments.length) add(`chronicle ${key}: no segments`);
  for (const seg of c.segments || []) {
    if (!(seg.from < seg.to)) add(`chronicle ${key}: segment from must be < to`);
    if (!Array.isArray(seg.events)) add(`chronicle ${key}: segment events must be an array`);
  }
}

const details = read("data/event_details.json");
for (const [key, d] of Object.entries(details)) {
  if (!ids.has(key)) add(`event detail "${key}" does not match any event slug`);
  if (!d.title || !d.title.zh || !d.title.en) add(`event detail ${key}: bilingual title required`);
  if (d.verification && !["verified", "partial", "brief", "pending"].includes(d.verification)) add(`event detail ${key}: bad verification`);
  for (const c of d.chain || []) if (!ids.has(c)) warn(`event detail ${key}: chain id "${c}" not found`);
  if (d.theatre && !keys.includes(d.theatre)) warn(`event detail ${key}: theatre "${d.theatre}" not found`);
}
const groups = read("data/event_groups.json");
for (const [key, g] of Object.entries(groups)) {
  if (!g.name || !g.name.zh || !g.name.en) add(`event group ${key}: bilingual name required`);
  if (!Array.isArray(g.events) || !g.events.length) add(`event group ${key}: events required`);
  for (const id of g.events || []) if (!ids.has(id)) add(`event group ${key}: unknown event "${id}"`);
  if (g.lead && !ids.has(g.lead)) add(`event group ${key}: unknown lead "${g.lead}"`);
}
const regionNav = read("data/regions.json");
for (const r of regionNav) {
  if (!r.id || !r.name || !r.name.zh || !r.name.en) add(`region ${r.id || "?"}: bilingual name required`);
  if (!Array.isArray(r.center) || r.center.length !== 2) add(`region ${r.id}: center required`);
  if (!(r.zoom > 0)) add(`region ${r.id}: zoom must be > 0`);
  if (r.bbox && (!Array.isArray(r.bbox) || r.bbox.length !== 4)) add(`region ${r.id}: bbox must be [w,s,e,n]`);
}
const entityFile = path.join(ROOT, "data/historical_entities.json");
if (!fs.existsSync(entityFile)) warn("historical entities missing — historical labels fall back to snapshot labels");
else {
  const ents = JSON.parse(fs.readFileSync(entityFile, "utf8")).entities || [];
  if (!ents.length) warn("historical entities file is empty");
  for (const e of ents) {
    if (!e.id || !e.name || !e.name.en) add(`historical entity ${e.id || "?"}: id and English name required`);
    if (typeof e.from !== "number" || typeof e.to !== "number" || e.from > e.to) add(`historical entity ${e.id}: bad date range`);
    if (!Number.isFinite(e.lat) || !Number.isFinite(e.lon)) add(`historical entity ${e.id}: bad coordinates`);
  }
}

const manifestPath = path.join(ROOT, "data/historical/manifest.json");
if (!fs.existsSync(manifestPath)) warn("historical manifest missing — historical borders will be unavailable");
else {
  const hm = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (!Array.isArray(hm.snapshots) || !hm.snapshots.length) add("historical manifest has no snapshots");
  else for (const s of hm.snapshots) {
    if (!fs.existsSync(path.join(ROOT, "data/historical", s.file))) add(`historical snapshot missing: ${s.file}`);
  }
}

// v5 M1-B sandbox tracks & build-time anachronism validator
const sandboxPath = path.join(ROOT, "data/sandbox_tracks.json");
let sandboxDemoCount = 0, sandboxArchCount = 0;
if (fs.existsSync(sandboxPath)) {
  const sb = JSON.parse(fs.readFileSync(sandboxPath, "utf8"));
  const archs = sb.archetypes || {};
  const demos = sb.demos || {};
  sandboxArchCount = Object.keys(archs).length;
  const evById = new Map(events.map((e) => [e.id || slugify(e.t[1]), e]));
  for (const [did, demo] of Object.entries(demos)) {
    sandboxDemoCount++;
    if (!ids.has(did)) add(`sandbox demo "${did}" does not match any event slug`);
    if (demo.weaponry && !["cold", "transitional", "gunpowder", "civic"].includes(demo.weaponry.sublayer)) {
      add(`sandbox ${did}: invalid weaponry sublayer "${demo.weaponry.sublayer}"`);
    }
    const ev = evById.get(did);
    for (const ent of demo.entities || []) {
      const arch = archs[ent.archetype];
      if (!arch) { add(`sandbox ${did}/${ent.id}: unknown archetype "${ent.archetype}"`); continue; }
      if (ev) {
        if (ev.y < arch.minYear || ev.y > arch.maxYear) {
          add(`anachronism: ${did} (${ev.y}) uses ${ent.archetype} allowed [${arch.minYear}, ${arch.maxYear}]`);
        }
        if (Array.isArray(arch.forbidRegions) && arch.forbidRegions.includes(ev.rg)) {
          add(`anachronism: ${did} (region=${ev.rg}) forbids archetype ${ent.archetype}`);
        }
      }
      if (!["confirmed", "probable", "conjectured"].includes(ent.certainty)) {
        add(`sandbox ${did}/${ent.id}: invalid certainty "${ent.certainty}"`);
      }
      if (!Array.isArray(ent.pts) || ent.pts.length < 2) {
        add(`sandbox ${did}/${ent.id}: pts needs >= 2 waypoints`);
      } else {
        let prevT = -1;
        for (const pt of ent.pts) {
          if (!Array.isArray(pt) || pt.length !== 3 || pt[0] < 0 || pt[0] > 1 || pt[0] <= prevT || Math.abs(pt[1]) > 90 || Math.abs(pt[2]) > 180) {
            add(`sandbox ${did}/${ent.id}: bad track point ${JSON.stringify(pt)}`);
          }
          prevT = pt[0];
        }
      }
    }
  }
}

// v5 M4 spatial layers validator
const spatialPath = path.join(ROOT, "data/spatial_layers.json");
let spatialCount = 0;
if (fs.existsSync(spatialPath)) {
  const sp = JSON.parse(fs.readFileSync(spatialPath, "utf8"));
  for (const ds of sp.datasets || []) {
    spatialCount++;
    if (!["diffusion", "flow", "network", "center"].includes(ds.form)) add(`spatial ${ds.id}: bad form "${ds.form}"`);
    if (typeof ds.from !== "number" || typeof ds.to !== "number" || !(ds.from < ds.to)) add(`spatial ${ds.id}: bad year range`);
    if (!ds.title || !ds.title.zh || !ds.title.en) add(`spatial ${ds.id}: bilingual title required`);
    if (ds.form === "center") {
      if (!Array.isArray(ds.stops) || ds.stops.length < 2) add(`spatial ${ds.id}: center needs >= 2 stops`);
      for (const st of ds.stops || []) {
        if (!Number.isFinite(st.lat) || Math.abs(st.lat) > 90 || !Number.isFinite(st.lon) || Math.abs(st.lon) > 180) add(`spatial ${ds.id}: bad stop coords`);
      }
    } else {
      const nids = new Set((ds.nodes || []).map((n) => n.id));
      for (const n of ds.nodes || []) {
        if (!Number.isFinite(n.lat) || Math.abs(n.lat) > 90 || !Number.isFinite(n.lon) || Math.abs(n.lon) > 180) add(`spatial ${ds.id}/${n.id}: bad node coords`);
      }
      for (const e of ds.edges || []) {
        if (!nids.has(e.from) || !nids.has(e.to)) add(`spatial ${ds.id}: edge references missing node ${e.from}->${e.to}`);
      }
    }
  }
}

// v5 Batch 3 T1 trajectory layer validator (same anachronism guard as T2)
const t1Path = path.join(ROOT, "data/t1_tracks.json");
let t1Count = 0;
if (fs.existsSync(t1Path) && fs.existsSync(sandboxPath)) {
  const t1 = JSON.parse(fs.readFileSync(t1Path, "utf8")).tracks || {};
  const archs = JSON.parse(fs.readFileSync(sandboxPath, "utf8")).archetypes || {};
  const evById = new Map(events.map((e) => [e.id || slugify(e.t[1]), e]));
  for (const [tid, tr] of Object.entries(t1)) {
    t1Count++;
    if (!ids.has(tid)) add(`t1 "${tid}" does not match any event slug`);
    const arch = archs[tr.archetype];
    if (!arch) { add(`t1 ${tid}: unknown archetype "${tr.archetype}"`); continue; }
    const ev = evById.get(tid);
    if (ev) {
      if (ev.y < arch.minYear || ev.y > arch.maxYear) add(`t1 anachronism: ${tid} (${ev.y}) uses ${tr.archetype} [${arch.minYear}, ${arch.maxYear}]`);
      if (Array.isArray(arch.forbidRegions) && arch.forbidRegions.includes(ev.rg)) add(`t1 anachronism: ${tid} (${ev.rg}) forbids ${tr.archetype}`);
    }
    if (!["confirmed", "probable", "conjectured"].includes(tr.certainty)) add(`t1 ${tid}: bad certainty`);
    if (!Array.isArray(tr.pts) || tr.pts.length < 2) add(`t1 ${tid}: needs >= 2 pts`);
  }
}

console.log(`Checked ${events.length} events, ${polities.length} polities, ${keys.length} theatres, ${(theatre.tradeRoutes || []).length} trade routes, ${(states.births || []).length} state births, ${(states.dissolutions || []).length} dissolutions, ${chronicleCount} country chronicles, ${sandboxDemoCount} sandbox demos, ${sandboxArchCount} archetypes, ${spatialCount} spatial datasets, ${t1Count} T1 tracks.`);
if (warns.length) {
  console.log(`\n${warns.length} warning(s):`);
  for (const w of warns) console.log("  ⚠ " + w);
}
if (errs.length) {
  console.error(`\n${errs.length} error(s):`);
  for (const e of errs) console.error("  ✗ " + e);
  process.exit(1);
}
console.log("✓ data valid");
