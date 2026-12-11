// Dessine les 4 couches de cuivre de la carte de démonstration « video » de KiCad (logiciel libre)
// en SVG, une couche par fichier, aux couleurs de la charte. Rendu par script à partir du fichier
// source .kicad_pcb : ce n'est pas une capture d'écran de KiCad. Pistes, vias et pastilles
// uniquement (les plans de cuivre ne sont pas dessinés).
// Usage : node scripts/visuels-e2/pcb.mjs [fichier.kicad_pcb] [dossier_sortie]
//   source « - » ou absente : la télécharge depuis le dépôt officiel de KiCad (GitLab).
//   sans dossier : le premier dossier de médias de LF-001-E2 (sources.local.json, sinon public/…).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sourcesEpisode } from "../chemins.mjs";

const URL_SOURCE = "https://gitlab.com/kicad/code/kicad/-/raw/master/demos/video/video.kicad_pcb";
const [, , srcArg, outArg] = process.argv;
const texte = srcArg && srcArg !== "-" ? readFileSync(srcArg, "utf8") : await (await fetch(URL_SOURCE)).text();
const sortie = outArg ?? sourcesEpisode("LF-001-E2").medias[0];
mkdirSync(sortie, { recursive: true });

// --- Lecture des S-expressions -------------------------------------------------------------------
const lire = (s) => {
  const re = /\(|\)|"((?:[^"\\]|\\.)*)"|[^\s()"]+/g;
  const pile = [[]];
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m[0] === "(") pile.push([]);
    else if (m[0] === ")") {
      const l = pile.pop();
      pile[pile.length - 1].push(l);
    } else pile[pile.length - 1].push(m[1] !== undefined ? m[1] : m[0]);
  }
  return pile[0][0];
};
const racine = lire(texte);
const enfants = (n, nom) => n.filter((x) => Array.isArray(x) && x[0] === nom);
const un = (n, nom) => enfants(n, nom)[0];
const nums = (n) => (n ? n.slice(1).map(Number) : []);

// --- Géométrie -----------------------------------------------------------------------------------
const COUCHES = ["F.Cu", "In1.Cu", "In2.Cu", "B.Cu"];
const pistes = Object.fromEntries(COUCHES.map((c) => [c, []]));
const vias = [];
const pastilles = Object.fromEntries(COUCHES.map((c) => [c, []]));
const bord = [];
let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
const etendre = (x, y) => {
  minX = Math.min(minX, x); maxX = Math.max(maxX, x);
  minY = Math.min(minY, y); maxY = Math.max(maxY, y);
};

for (const n of enfants(racine, "segment")) {
  const [x1, y1] = nums(un(n, "start"));
  const [x2, y2] = nums(un(n, "end"));
  const l = un(n, "layer")?.[1];
  if (pistes[l]) pistes[l].push({ x1, y1, x2, y2, w: Number(un(n, "width")[1]) });
}
for (const n of enfants(racine, "via")) {
  const [x, y] = nums(un(n, "at"));
  vias.push({ x, y, d: Number(un(n, "size")[1]), dr: Number(un(n, "drill")?.[1] ?? 0) });
}
for (const fp of enfants(racine, "footprint")) {
  const [fx, fy, fr = 0] = nums(un(fp, "at"));
  const a = (fr * Math.PI) / 180;
  const cote = un(fp, "layer")?.[1];
  for (const pad of enfants(fp, "pad")) {
    const [px, py, pr = 0] = nums(un(pad, "at"));
    const [w, h] = nums(un(pad, "size"));
    const couches = un(pad, "layers")?.slice(1) ?? [];
    const forme = pad[3];
    const x = fx + px * Math.cos(a) - py * Math.sin(a);
    const y = fy + px * Math.sin(a) + py * Math.cos(a);
    const cibles = couches.includes("*.Cu") ? COUCHES : couches.filter((c) => pastilles[c]);
    for (const c of cibles) pastilles[c].push({ x, y, w, h, rot: pr, forme, trou: pad[2] === "thru_hole" || pad[2] === "np_thru_hole" });
  }
  void cote;
}
for (const t of ["gr_line", "gr_rect", "gr_arc", "gr_circle", "gr_poly"]) {
  for (const n of enfants(racine, t)) {
    if (un(n, "layer")?.[1] !== "Edge.Cuts") continue;
    if (t === "gr_line" || t === "gr_rect") {
      const [x1, y1] = nums(un(n, "start"));
      const [x2, y2] = nums(un(n, "end"));
      bord.push(t === "gr_rect" ? { rect: [x1, y1, x2, y2] } : { ligne: [x1, y1, x2, y2] });
      etendre(x1, y1); etendre(x2, y2);
    } else if (t === "gr_arc") {
      const [x1, y1] = nums(un(n, "start"));
      const [mx, my] = nums(un(n, "mid"));
      const [x2, y2] = nums(un(n, "end"));
      bord.push({ arc: [x1, y1, mx, my, x2, y2] });
      etendre(x1, y1); etendre(mx, my); etendre(x2, y2);
    }
  }
}
if (!isFinite(minX)) {
  for (const c of COUCHES) for (const p of pistes[c]) { etendre(p.x1, p.y1); etendre(p.x2, p.y2); }
}

// --- Dessin --------------------------------------------------------------------------------------
const marge = 2;
const vx = minX - marge, vy = minY - marge, vw = maxX - minX + 2 * marge, vh = maxY - minY + 2 * marge;
const COULEURS = { "F.Cu": "#e2c27d", "In1.Cu": "#f4f1ea", "In2.Cu": "#c7c2b6", "B.Cu": "#e2c27d" };
const OPACITE = { "F.Cu": 1, "In1.Cu": 0.9, "In2.Cu": 0.75, "B.Cu": 0.72 };
const f = (v) => Math.round(v * 1000) / 1000;

const dessiner = (couche) => {
  const col = COULEURS[couche];
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(vx)} ${f(vy)} ${f(vw)} ${f(vh)}" width="${f(vw * 20)}" height="${f(vh * 20)}">`);
  out.push(`<g fill="none" stroke="rgba(244,241,234,0.35)" stroke-width="0.15">`);
  for (const b of bord) {
    if (b.ligne) out.push(`<path d="M${b.ligne[0]} ${b.ligne[1]}L${b.ligne[2]} ${b.ligne[3]}"/>`);
    if (b.rect) out.push(`<rect x="${Math.min(b.rect[0], b.rect[2])}" y="${Math.min(b.rect[1], b.rect[3])}" width="${Math.abs(b.rect[2] - b.rect[0])}" height="${Math.abs(b.rect[3] - b.rect[1])}"/>`);
    if (b.arc) out.push(`<path d="M${b.arc[0]} ${b.arc[1]}Q${b.arc[2]} ${b.arc[3]} ${b.arc[4]} ${b.arc[5]}"/>`);
  }
  out.push(`</g>`);
  // Pistes regroupées par épaisseur : un seul tracé par épaisseur, donc un fichier léger.
  const parLargeur = new Map();
  for (const p of pistes[couche]) {
    const k = f(p.w);
    if (!parLargeur.has(k)) parLargeur.set(k, []);
    parLargeur.get(k).push(`M${f(p.x1)} ${f(p.y1)}L${f(p.x2)} ${f(p.y2)}`);
  }
  out.push(`<g fill="none" stroke="${col}" stroke-opacity="${OPACITE[couche]}" stroke-linecap="round">`);
  for (const [w, d] of parLargeur) out.push(`<path stroke-width="${w}" d="${d.join("")}"/>`);
  out.push(`</g>`);
  out.push(`<g fill="${col}" fill-opacity="${OPACITE[couche]}">`);
  for (const p of pastilles[couche]) {
    const t = `translate(${f(p.x)} ${f(p.y)}) rotate(${p.rot})`;
    if (p.forme === "circle") out.push(`<circle transform="${t}" r="${f(p.w / 2)}"/>`);
    else if (p.forme === "oval") out.push(`<rect transform="${t}" x="${f(-p.w / 2)}" y="${f(-p.h / 2)}" width="${f(p.w)}" height="${f(p.h)}" rx="${f(Math.min(p.w, p.h) / 2)}"/>`);
    else out.push(`<rect transform="${t}" x="${f(-p.w / 2)}" y="${f(-p.h / 2)}" width="${f(p.w)}" height="${f(p.h)}"/>`);
  }
  for (const v of vias) out.push(`<circle cx="${f(v.x)}" cy="${f(v.y)}" r="${f(v.d / 2)}"/>`);
  out.push(`</g></svg>`);
  return out.join("\n");
};

const NOMS = { "F.Cu": "FCu", "In1.Cu": "In1Cu", "In2.Cu": "In2Cu", "B.Cu": "BCu" };
const fichiers = [];
for (const c of COUCHES) {
  const nom = `EXT_ROBO_kicad_video_${NOMS[c]}.svg`;
  writeFileSync(path.join(sortie, nom), dessiner(c));
  fichiers.push(nom);
  console.log(`${nom} · ${pistes[c].length} pistes, ${pastilles[c].length} pastilles`);
}
console.log(`vias : ${vias.length} · carte ${f(maxX - minX)} × ${f(maxY - minY)} mm · dossier ${sortie}`);
console.log(JSON.stringify({ largeur: f(vw), hauteur: f(vh), fichiers }));
