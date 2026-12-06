#!/usr/bin/env node
/**
 * Figure 2 de la note n° 01 (« Ormuz, Bab el-Mandeb ») : carte des trois routes d'export du Golfe.
 *
 *   npm run carte-ormuz
 *
 * La note est publiée telle qu'elle est rédigée (scripts/import-articles.mjs). Sa figure 2 était un
 * schéma « sans échelle géographique » ; ce script la remplace par une carte projetée une fois pour
 * toutes ici, en SVG statique : aucune bibliothèque côté navigateur, rendu identique à l'écran et à
 * l'impression (PDF).
 *
 * - Fond de carte : Natural Earth 1:50 m (paquet world-atlas, domaine public), projection de Mercator.
 * - Positions : coordonnées publiques des ports, terminaux et détroits (POINTS ci-dessous).
 * - Routes maritimes et tracés d'oléoducs : simplifiés, signalés comme tels dans la légende.
 * - Faits affichés : uniquement ceux de la note, avec leurs sources (figcaption inchangée).
 *
 * Le remplacement est idempotent : la figure porte data-carte="ormuz-routes" et le script la
 * reconnaît, comme il reconnaît l'ancien schéma par son titre. Après une nouvelle importation des
 * notes (npm run articles), import-articles.mjs rappelle ce script.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { geoMercator, geoPath, geoGraticule } from "d3-geo";
import { feature } from "topojson-client";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NOTE = path.join(ROOT, "public", "publications", "01-ormuz-bab-el-mandeb-deux-detroits-un-seul-risque.html");
const TOPO = path.join(ROOT, "node_modules", "world-atlas", "land-50m.json");

/* Emprise : de Suez à la mer d'Arabie, du golfe d'Aden au fond du golfe Persique. */
const LON = [31.6, 60.6];
const LAT = [11.2, 31.4];
const W = 680;

/* Coordonnées publiques (degrés décimaux, arrondies au centième). */
const POINTS = {
  rasTanura: [50.16, 26.64], // terminal de Ras Tanura (Arabie saoudite), golfe Persique
  abqaiq: [49.67, 25.94], // départ de l'oléoduc Est-Ouest
  yanbu: [38.06, 24.09], // terminal de Yanbu, mer Rouge
  habshan: [53.64, 23.83], // départ de l'oléoduc ADCOP
  fujairah: [56.36, 25.12], // terminal de Fujaïrah, golfe d'Oman
  hormuz: [56.45, 26.55], // détroit d'Ormuz
  babElMandeb: [43.33, 12.58], // détroit de Bab el-Mandeb
  perim: [43.42, 12.66], // île de Perim
  suez: [32.55, 29.95], // Suez, entrée sud du canal ; terminal SUMED d'Aïn Sokhna à proximité
};
/* Routes maritimes : points de passage en mer, tracés simplifiés. */
const SEA_DIRECT = [POINTS.rasTanura, [51.6, 26.9], [53.9, 26.5], [55.6, 26.45], POINTS.hormuz, [57.4, 25.3], [58.6, 23.6], [60.4, 22.6]];
const SEA_FUJ = [POINTS.fujairah, [57.4, 24.9], [59.0, 23.2], [60.4, 22.2]];
const SEA_NORTH = [POINTS.yanbu, [37.3, 25.0], [35.6, 26.7], [34.0, 28.2], [33.0, 29.2], POINTS.suez];
const SEA_SOUTH = [POINTS.yanbu, [38.4, 22.5], [39.6, 19.4], [41.0, 16.4], [42.4, 14.2], [43.25, 12.85], POINTS.babElMandeb, [44.6, 12.25], [47.4, 12.6], [50.6, 13.3]];
const PIPE_EW = [POINTS.abqaiq, [47.6, 25.1], [44.6, 24.4], [41.4, 24.1], POINTS.yanbu];
const PIPE_ADCOP = [POINTS.habshan, [55.2, 24.4], POINTS.fujairah];

const C = { ink: "#16202c", ink2: "#465262", muted: "#76808c", rule: "#d8dce1", rule2: "#eceef1", land: "#f2efe8", coast: "#c3cad3", navy: "#16263d", data: "#2a64a8", accent: "#c24a30" };

const r1 = (v) => Math.round(v * 10) / 10;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function buildCarte() {
  const topo = JSON.parse(await readFile(TOPO, "utf8"));
  const land = feature(topo, topo.objects.land);
  const frame = { type: "Feature", geometry: { type: "Polygon", coordinates: [[[LON[0], LAT[0]], [LON[0], LAT[1]], [LON[1], LAT[1]], [LON[1], LAT[0]], [LON[0], LAT[0]]]] } }; // sens horaire : l'intérieur est l'emprise
  const projection = geoMercator().fitWidth(W, frame);
  const [[, y0], [, y1]] = geoPath(projection).bounds(frame);
  const H = Math.round(y1 - y0);
  projection.translate([projection.translate()[0], projection.translate()[1] - y0]).clipExtent([[0, 0], [W, H]]);
  const gp = geoPath(projection).digits(1);
  const P = (p) => projection(p).map(r1);
  const line = (pts) => "M" + pts.map((p) => P(p).join(",")).join("L");
  /* Courbe lissée (Catmull-Rom) pour les routes maritimes. */
  const curve = (pts) => {
    const q = pts.map(P);
    let d = `M${q[0][0]},${q[0][1]}`;
    for (let i = 0; i < q.length - 1; i++) {
      const p0 = q[Math.max(0, i - 1)], p1 = q[i], p2 = q[i + 1], p3 = q[Math.min(q.length - 1, i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${p2[0]},${p2[1]}`;
    }
    return d;
  };

  const out = [];
  const t = (x, y, txt, o = {}) =>
    out.push(`<text x="${r1(x)}" y="${r1(y)}"${o.anchor ? ` text-anchor="${o.anchor}"` : ""} font-size="${o.size ?? 9}" fill="${o.fill ?? C.ink2}"${o.weight ? ` font-weight="${o.weight}"` : ""}${o.italic ? ` font-style="italic"` : ""}${o.mono ? ` font-family="'IBM Plex Mono',monospace" letter-spacing=".04em"` : ""}${o.spacing ? ` letter-spacing="${o.spacing}"` : ""}>${esc(txt)}</text>`);

  /* Fond : mer (papier), graticule à 5°, terres */
  out.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  const grat = geoGraticule().extent([[30, 10], [62, 32]]).step([5, 5]);
  out.push(`<path d="${gp(grat())}" fill="none" stroke="${C.rule2}" stroke-width=".6"/>`);
  out.push(`<path d="${gp(land)}" fill="${C.land}" stroke="${C.coast}" stroke-width=".6" stroke-linejoin="round"/>`);

  /* Repères de coordonnées sur les bords (graduations du graticule) */
  for (let lon = 35; lon <= 60; lon += 5) {
    const [x] = P([lon, LAT[0]]);
    out.push(`<path d="M${x},${H}V${H - 5}M${x},0V5" stroke="${C.muted}" stroke-width=".8"/>`);
    if (x < W - 30) t(x + 3, H - 7, `${lon}°E`, { size: 7.5, fill: C.muted, mono: true });
  }
  for (let lat = 15; lat <= 30; lat += 5) {
    const [, y] = P([LON[0], lat]);
    out.push(`<path d="M0,${y}H5M${W},${y}H${W - 5}" stroke="${C.muted}" stroke-width=".8"/>`);
    t(8, y - 3, `${lat}°N`, { size: 7.5, fill: C.muted, mono: true });
  }

  /* Noms de pays et de mers (repérage) */
  const lab = (p, txt, o) => { const [x, y] = P(p); t(x, y, txt, { anchor: "middle", ...o }); };
  const country = { size: 7.6, fill: "#9aa3ad", spacing: "1.6", weight: 600 };
  lab([45.0, 23.2], "ARABIE SAOUDITE", country);
  lab([54.0, 31.0], "IRAN", country);
  lab([46.6, 16.4], "YÉMEN", country);
  lab([30.9 + 3.2, 26.2], "ÉGYPTE", country);
  lab([36.6, 16.2], "SOUDAN", country);
  lab([55.9, 18.5], "OMAN", country);
  const sea = { size: 8.4, fill: "#7d93ad", italic: true };
  lab([50.7, 27.55], "golfe Persique", sea);
  lab([59.3, 17.6], "mer d'Arabie", sea);
  lab([38.0, 20.6], "mer Rouge", { ...sea, size: 8.2 });
  lab([47.6, 11.7], "golfe d'Aden", sea);

  /* Routes */
  out.push(`<defs><marker id="carte-fl" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="${C.navy}"/></marker></defs>`);
  out.push(`<path d="${curve(SEA_DIRECT)}" fill="none" stroke="${C.navy}" stroke-width="2" marker-end="url(#carte-fl)"/>`);
  out.push(`<path d="${curve(SEA_FUJ)}" fill="none" stroke="${C.navy}" stroke-width="1.2" marker-end="url(#carte-fl)"/>`);
  out.push(`<path d="${curve(SEA_NORTH)}" fill="none" stroke="${C.navy}" stroke-width="1.2" marker-end="url(#carte-fl)"/>`);
  out.push(`<path d="${curve(SEA_SOUTH)}" fill="none" stroke="${C.navy}" stroke-width="1.2" marker-end="url(#carte-fl)"/>`);
  out.push(`<path d="${line(PIPE_EW)}" fill="none" stroke="${C.data}" stroke-width="2.2" stroke-dasharray="7 3" stroke-linejoin="round"/>`);
  out.push(`<path d="${line(PIPE_ADCOP)}" fill="none" stroke="${C.data}" stroke-width="2.2" stroke-dasharray="7 3" stroke-linejoin="round"/>`);

  /* Terminaux */
  for (const k of ["rasTanura", "abqaiq", "habshan", "yanbu", "fujairah"]) {
    const [x, y] = P(POINTS[k]);
    out.push(`<rect x="${r1(x - 3)}" y="${r1(y - 3)}" width="6" height="6" fill="#ffffff" stroke="${C.navy}" stroke-width="1.2"/>`);
  }

  /* Repères d'événements (frappes, prises de contrôle) et légendes à ligne de rappel */
  const strike = (p) => {
    const [x, y] = P(p);
    out.push(`<circle cx="${x}" cy="${y}" r="5.5" fill="${C.accent}" stroke="#ffffff" stroke-width="1.6"/><path d="M${r1(x - 2.2)},${r1(y - 2.2)}L${r1(x + 2.2)},${r1(y + 2.2)}M${r1(x + 2.2)},${r1(y - 2.2)}L${r1(x - 2.2)},${r1(y + 2.2)}" stroke="#ffffff" stroke-width="1.3"/>`);
  };
  /* callout(ancre, décalage du coude [dx, dy], lignes [texte, style], côté du texte) */
  const callout = (anchor, [dx, dy], lines, side = "end") => {
    const [x, y] = P(anchor);
    const ex = r1(x + dx), ey = r1(y + dy);
    const tx = side === "end" ? ex + 26 : ex - 26;
    out.push(`<path d="M${x},${y}L${ex},${ey}H${r1(side === "end" ? ex + 22 : ex - 22)}" fill="none" stroke="${C.ink2}" stroke-width=".7"/>`);
    out.push(`<circle cx="${x}" cy="${y}" r="1.6" fill="${C.ink2}"/>`);
    lines.forEach(([txt, o], i) => t(tx, ey + 3 + i * 11.5 - (lines.length - 1) * 5.75, txt, { anchor: side === "end" ? "start" : "end", ...o }));
  };
  const head = { size: 9.6, fill: C.ink, weight: 600 };
  const sub = { size: 8.4, fill: C.ink2 };
  const red = { size: 8.4, fill: C.accent, weight: 600 };

  const midEW = PIPE_EW[2];
  strike(POINTS.hormuz);
  strike(POINTS.fujairah);
  strike(midEW);
  strike(POINTS.yanbu);
  strike(POINTS.perim);

  callout(POINTS.hormuz, [-60, -70], [["Détroit d'Ormuz", head], ["~20 Mb/j avant-guerre", sub], ["Filtrage iranien dès le 26/03 · blocus US 14/07", red]], "start");
  callout(POINTS.fujairah, [20, 92], [["Fujaïrah", head], ["golfe d'Oman", sub], ["frappé le 4/05", red]], "start");
  callout(PIPE_ADCOP[1], [-70, 60], [["Oléoduc ADCOP", head], ["~1,5 Mb/j", sub]], "start");
  callout(midEW, [-16, -70], [["Oléoduc Est-Ouest", head], ["porté à 7 Mb/j (28/03)", sub], ["fermé 10–11/09 (drone venu d'Irak)", red]], "start");
  callout(POINTS.yanbu, [-20, 34], [["Yanbu", head], ["mer Rouge", sub], ["missiles houthis 24/09", red]], "start");
  callout(POINTS.perim, [-36, -30], [["Perim pris le 11/09", red]], "start");
  callout(POINTS.babElMandeb, [30, -30], [["Bab el-Mandeb → Asie", head]]);
  callout(POINTS.suez, [22, 8], [["Suez / SUMED → Europe", head]]);
  {
    const [x, y] = P(SEA_DIRECT[SEA_DIRECT.length - 1]);
    t(x - 6, y + 52, "Mer d'Arabie → Asie", { ...head, anchor: "end" });
    t(x - 6, y + 63.5, "84 % du brut d'Ormuz va en Asie", { ...sub, anchor: "end" });
  }

  /* Légende (coins en équerre) et échelle */
  const lw = 214, lh = 92, lx = W - lw - 14, ly = H - lh - 14;
  out.push(`<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" fill="#ffffff" fill-opacity=".92"/>`);
  const br = 7;
  out.push(`<path d="M${lx},${ly + br}V${ly}H${lx + br}M${lx + lw - br},${ly}H${lx + lw}V${ly + br}M${lx + lw},${ly + lh - br}V${ly + lh}H${lx + lw - br}M${lx + br},${ly + lh}H${lx}V${ly + lh - br}" fill="none" stroke="${C.ink2}" stroke-width="1"/>`);
  t(lx + 10, ly + 15, "LÉGENDE", { size: 7.4, fill: C.muted, mono: true });
  const row = (i, sym, txt) => { const y = ly + 30 + i * 15; out.push(sym(lx + 10, y)); t(lx + 42, y + 3, txt, { size: 8.4, fill: C.ink }); };
  row(0, (x, y) => `<path d="M${x},${y}H${x + 24}" stroke="${C.navy}" stroke-width="2"/>`, "Route maritime (tracé simplifié)");
  row(1, (x, y) => `<path d="M${x},${y}H${x + 24}" stroke="${C.data}" stroke-width="2.2" stroke-dasharray="7 3"/>`, "Oléoduc (tracé simplifié)");
  row(2, (x, y) => `<rect x="${x + 9}" y="${y - 3}" width="6" height="6" fill="#ffffff" stroke="${C.navy}" stroke-width="1.2"/>`, "Terminal ou départ d'oléoduc");
  row(3, (x, y) => `<circle cx="${x + 12}" cy="${y}" r="5" fill="${C.accent}"/>`, "Frappe ou prise de contrôle en 2026");

  /* Échelle graphique à 20° N (Mercator : l'échelle varie avec la latitude) */
  const kmPerDeg = 111.32 * Math.cos((20 * Math.PI) / 180);
  const [sx0, sy] = P([34, 20]);
  const [sx1] = P([34 + 500 / kmPerDeg, 20]);
  const sbY = ly - 20, sbX = lx + 10, len = r1(sx1 - sx0);
  out.push(`<path d="M${sbX},${sbY - 4}V${sbY}H${r1(sbX + len)}V${sbY - 4}M${r1(sbX + len / 2)},${sbY}V${sbY - 3}" fill="none" stroke="${C.ink2}" stroke-width="1"/>`);
  t(sbX, sbY - 7, "0", { size: 7.4, fill: C.muted, mono: true });
  t(sbX + len + 6, sbY - 1, "500 km à 20° N", { size: 7.4, fill: C.muted, mono: true });
  void sy;

  /* Nord */
  out.push(`<path d="M${W - 22},${44}L${W - 17},${30}L${W - 12},${44}L${W - 17},${40}Z" fill="${C.ink2}"/>`);
  t(W - 17, 26, "N", { size: 8, fill: C.ink2, mono: true, anchor: "middle" });

  const svg = `<svg style="font-family:Inter,Arial,sans-serif" viewBox="0 0 ${W} ${H}" role="img" aria-label="Carte des trois routes d'export du Golfe et des points frappés en 2026">${out.join("")}</svg>`;
  return `<figure data-carte="ormuz-routes"><div class="ft"><span class="fn">Figure 2</span>Trois routes d'export du Golfe, toutes touchées en 2026</div><div class="fs">Carte en projection de Mercator ; tracés des routes et des oléoducs simplifiés. Les repères rouges signalent les frappes et les prises de contrôle ; celui de l'oléoduc Est-Ouest marque la ligne fermée, pas le lieu de l'attaque.</div>${svg}<figcaption>Sources : EIA ; Fortune/Bloomberg (28 mars 2026) ; Al Jazeera (5 mai, 20 juillet et 12 septembre 2026) ; Euronews (12 et 25 septembre 2026). Fond de carte : Natural Earth (domaine public). Élaboration de l'auteur.</figcaption></figure>`;
}

/** Remplace la figure 2 de la note par la carte. Renvoie false si la note ou la figure manque. */
export async function applyCarte(file = NOTE) {
  let html;
  try {
    html = await readFile(file, "utf8");
  } catch {
    return false;
  }
  const figures = [...html.matchAll(/<figure[\s>][\s\S]*?<\/figure>/g)];
  const target = figures.find((m) => m[0].includes('data-carte="ormuz-routes"') || m[0].includes("Trois routes d'export du Golfe"));
  if (!target) return false;
  const next = html.slice(0, target.index) + (await buildCarte()) + html.slice(target.index + target[0].length);
  if (next !== html) await writeFile(file, next);
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ok = await applyCarte();
  if (!ok) {
    console.error("Figure 2 introuvable dans la note n° 01.");
    process.exit(1);
  }
  console.log("Figure 2 de la note n° 01 : carte des routes d'export mise à jour.");
}
