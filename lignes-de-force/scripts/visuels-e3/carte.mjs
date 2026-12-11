// Carte du monde Natural Earth (domaine public) à la charte : fond transparent, pays en filet fin,
// Chine / États-Unis / Europe en surbrillance, deux flux ocre vers l'Europe. Projection Equal Earth.
// Écrit EXT_ROBO_naturalearth_carte-chine-europe-usa.svg dans la banque de médias ROBO de LF-001-E3.
// Usage : node scripts/visuels-e3/carte.mjs [geojson local] [dossier de sortie]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sourcesEpisode } from "../chemins.mjs";

const URL_GEOJSON = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson";
const [src, sortieArg] = process.argv.slice(2);
const sortie = sortieArg ?? sourcesEpisode("LF-001-E3").medias[0];
mkdirSync(sortie, { recursive: true });
const gj = src && existsSync(src)
  ? JSON.parse(readFileSync(src, "utf8"))
  : await (await fetch(URL_GEOJSON, { headers: { "User-Agent": "Mozilla/5.0" } })).json();

// Equal Earth (Šavrič, Patterson, Jenny 2018).
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
const proj = (lon, lat) => {
  const l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180;
  const th = Math.asin((Math.sqrt(3) / 2) * Math.sin(p));
  const t2 = th * th, t6 = t2 ** 3;
  const x = (2 * Math.sqrt(3) * l * Math.cos(th)) / (3 * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
  const y = th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
  return [x, y];
};
// Zone montrée : du Pacifique ouest aux Amériques (longitudes -130 à 150), latitudes -5 à 78.
const LON0 = -130, LON1 = 150, LAT0 = -5, LAT1 = 78;
const pts = [];
for (let lo = LON0; lo <= LON1; lo += 10) for (let la = LAT0; la <= LAT1; la += 10) pts.push(proj(lo, la));
const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
const [xmin, xmax, ymin, ymax] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
const W = 1600, H = Math.round((W * (ymax - ymin)) / (xmax - xmin));
const sx = (x) => ((x - xmin) / (xmax - xmin)) * W, sy = (y) => H - ((y - ymin) / (ymax - ymin)) * H;
const P = (lon, lat) => { const [x, y] = proj(lon, lat); return [sx(x), sy(y)]; };

const EUROPE = new Set(["FRA", "DEU", "ITA", "ESP", "PRT", "BEL", "NLD", "LUX", "AUT", "CHE", "POL", "CZE", "SVK", "HUN", "DNK", "SWE", "NOR", "FIN", "IRL", "GBR", "GRC", "ROU", "BGR", "HRV", "SVN", "LTU", "LVA", "EST", "SRB", "BIH", "ALB", "MKD", "MNE", "UKR", "BLR", "MDA", "ISL", "XKX"]);
const code = (f) => f.properties.ADM0_A3 ?? f.properties.ISO_A3 ?? "";
const anneaux = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
let corps = "";
for (const f of gj.features) {
  const c = code(f);
  for (const poly of anneaux(f.geometry)) {
    // Les territoires d'outre-mer (Guyane, etc.) restent en gris : on ne surligne que les polygones européens.
    const [lo0, la0] = poly[0][0];
    const europeen = EUROPE.has(c) || (c === "FRA" && lo0 > -25 && lo0 < 60 && la0 > 33) || (c === "NOR" && la0 > 33);
    const classe = c === "CHN" ? "chine" : c === "USA" ? "usa" : europeen && (lo0 > -25 && lo0 < 60 && la0 > 33) ? "europe" : "autre";
    let d = "";
    for (const ring of poly) {
      // Coupe les anneaux qui franchissent la ligne de changement de date (Russie, Fidji) : segments trop longs ignorés.
      let prev = null, ouvert = false;
      for (const [lo, la] of ring) {
        const [x, y] = P(lo, la);
        if (prev && Math.abs(x - prev[0]) > W / 3) ouvert = false;
        d += `${ouvert ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        ouvert = true;
        prev = [x, y];
      }
      d += "Z";
    }
    corps += `<path class="${classe}" d="${d}"/>`;
  }
}
const cn = P(104, 35), us = P(-98, 39), eu = P(10, 49);
const arc = (a, b, h) => `M${a[0].toFixed(0)} ${a[1].toFixed(0)}Q${((a[0] + b[0]) / 2).toFixed(0)} ${(Math.min(a[1], b[1]) - h).toFixed(0)} ${b[0].toFixed(0)} ${b[1].toFixed(0)}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<style>
path{stroke-linejoin:round}
.autre{fill:#15171b;stroke:#2b2e35;stroke-width:.7}
.europe{fill:#2a2a26;stroke:#8f7a4a;stroke-width:.8}
.chine{fill:#3a311d;stroke:#e2c27d;stroke-width:1}
.usa{fill:#2a2f38;stroke:#aab4c4;stroke-width:1}
.flux{fill:none;stroke:#e2c27d;stroke-width:3;stroke-dasharray:2 9;stroke-linecap:round}
.pt{fill:#e2c27d}
text{font:600 26px Inter,Helvetica,Arial,sans-serif;fill:#f4f1ea;letter-spacing:.06em}
</style>
<rect width="${W}" height="${H}" fill="#0b0c0e"/>
${corps}
<path class="flux" d="${arc(cn, eu, 140)}"/>
<path class="flux" d="${arc(us, eu, 170)}"/>
<circle class="pt" cx="${cn[0].toFixed(0)}" cy="${cn[1].toFixed(0)}" r="9"/><circle class="pt" cx="${us[0].toFixed(0)}" cy="${us[1].toFixed(0)}" r="9"/><circle class="pt" cx="${eu[0].toFixed(0)}" cy="${eu[1].toFixed(0)}" r="9"/>
<text x="${(cn[0] - 40).toFixed(0)}" y="${(cn[1] + 52).toFixed(0)}">CHINE</text>
<text x="${(us[0] - 100).toFixed(0)}" y="${(us[1] + 52).toFixed(0)}">ÉTATS-UNIS</text>
<text x="${(eu[0] - 60).toFixed(0)}" y="${(eu[1] - 40).toFixed(0)}">EUROPE</text>
</svg>
`;
const fichier = path.join(sortie, "EXT_ROBO_naturalearth_carte-chine-europe-usa.svg");
writeFileSync(fichier, svg);
console.log(`Carte écrite : ${fichier} (${W}x${H}, ${svg.length} octets)`);
