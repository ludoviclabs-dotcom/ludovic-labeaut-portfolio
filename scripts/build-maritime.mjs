import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseMaritimeCsv,
  parseMaritimeNumber,
  validateMaritimeDossier,
} from "../engine/maritime/validate.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const data = join(root, "data");
const json = (file) => JSON.parse(readFileSync(join(data, file), "utf8"));
const readCsv = (file) =>
  parseMaritimeCsv(readFileSync(join(data, file), "utf8")).rows;

const check = validateMaritimeDossier(data);
for (const warning of check.warnings) console.warn(warning);
if (!check.ok) throw new Error(check.errors.join("\n"));

const manifest = json("maritime_dossier.json");
const { chapters } = json("maritime_chapters.json");
const { termes } = json("maritime_glossary.json");
const { sources } = json("maritime_sources_registry.json");
const registry = new Map(sources.map((source) => [source.source_id, source]));
if (registry.size !== sources.length) throw new Error("source_id en double");
const glossary = new Map(termes.map((term) => [term.id, term]));
const usedSources = new Set();

const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const label = (value) => String(value ?? "").replaceAll("_", " ");
const fmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

function sourceRef(id) {
  if (!id || id === "A_VERIFIER") return "Non renseignée";
  if (!registry.has(id)) throw new Error(`Source inconnue : ${id}`);
  usedSources.add(id);
  return `<a href="#source-${escape(id)}">${escape(id)}</a>`;
}

function table(headers, rows, caption) {
  if (!rows.length) return "<p>Aucune donnée affichable.</p>";
  return `<div class="table-wrap" tabindex="0"><table>
    <caption>${escape(caption)}</caption>
    <thead><tr>${headers.map((h) => `<th scope="col">${escape(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows
      .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
      .join("")}</tbody>
  </table></div>`;
}

const numberCell = (raw) => {
  const value = parseMaritimeNumber(raw ?? "");
  return value === null ? "Non renseigné" : escape(fmt.format(value));
};
const status = (row) => (row.statut === "verified" ? "Vérifié" : "À vérifier");

function flows(rows) {
  const seen = new Set();
  const output = [];
  const basin = (raw) => label(raw).replace(/^Monde \(repere:\s*(.*)\)$/, "$1");
  for (const row of rows) {
    if (row.categorie_fret === "total_maritime") continue;
    const origin = basin(row.bassin_origine);
    const destination = basin(row.bassin_destination);
    const key = JSON.stringify([row.produit, origin, destination]);
    if (seen.has(key)) continue;
    seen.add(key);
    output.push([
      escape(label(row.produit)),
      escape(origin),
      escape(destination),
      sourceRef(row.source_id),
      escape(status(row)),
    ]);
  }
  return (
    `<p>Repères qualitatifs : ce tableau ne mesure ni les volumes
    entre bassins ni leurs parts du commerce mondial.</p>` +
    table(
      ["Marchandise", "Origines citées", "Destinations citées", "Source", "Statut"],
      output,
      "Principaux bassins cités par marchandise",
    )
  );
}

function infrastructure(rows) {
  const ports = rows.filter(
    (r) =>
      r.type_entite.toLowerCase() === "port" &&
      r.unite === "M_EVP_an" &&
      r.date_coupure === "2025-12-31",
  );
  const passages = new Map();
  for (const row of rows.filter((r) => r.type_entite.toLowerCase() !== "port")) {
    if (!passages.has(row.unite)) passages.set(row.unite, []);
    passages.get(row.unite).push(row);
  }
  return (
    table(
      ["Port", "Zone", "Millions d’EVP", "Source", "Statut"],
      ports.map((r) => [
        escape(r.nom),
        escape(r.pays_ou_zone),
        numberCell(r.capacite_evp_ou_transit),
        sourceRef(r.source_id),
        escape(status(r)),
      ]),
      "Trafic portuaire de conteneurs — année civile 2025",
    ) +
    "<h4>Canaux et détroits</h4>" +
    "<p>Les mesures ci-dessous ne sont pas comparables d’un tableau à l’autre.</p>" +
    [...passages]
      .map(([unit, group]) =>
        table(
          ["Passage", "Valeur", "Date de référence", "Source", "Statut"],
          group.map((r) => [
            escape(r.nom),
            numberCell(r.capacite_evp_ou_transit),
            escape(r.date_coupure),
            sourceRef(r.source_id),
            escape(status(r)),
          ]),
          `Passages maritimes — ${unit}`,
        ),
      )
      .join("")
  );
}

function drewry(rows) {
  const byYear = new Map();
  for (const r of rows) {
    if (
      r.indicateur !== "drewry_wci_moyenne_annuelle" ||
      r.unite !== "usd_feu" ||
      !/^\d{4}$/.test(r.periode) ||
      r.statut !== "verified" ||
      registry.get(r.source_id)?.statut !== "verified"
    )
      continue;

    const value = parseMaritimeNumber(r.valeur);
    if (value === null) continue;
    const year = Number(r.periode);
    if (byYear.has(year)) throw new Error(`Drewry WCI : doublon vérifié pour ${year}`);
    byYear.set(year, { year, value, sourceId: r.source_id });
  }
  const points = [...byYear.values()].sort((a, b) => a.year - b.year);
  if (!points.length) {
    return "<p>Courbe non publiée : aucune moyenne annuelle Drewry WCI n’a encore une ligne et une source marquées comme vérifiées.</p>";
  }

  const first = points[0].year;
  const last = points.at(-1).year;
  const max = Math.max(1, ...points.map((p) => p.value));
  const x = (p) => (first === last ? 340 : 70 + (590 * (p.year - first)) / (last - first));
  const y = (p) => 215 - (180 * p.value) / max;
  const segments = points
    .slice(1)
    .map((p, i) => {
      const prev = points[i];
      return p.year === prev.year + 1
        ? `<line x1="${x(prev)}" y1="${y(prev)}" x2="${x(p)}" y2="${y(p)}"/>`
        : "";
    })
    .join("");
  const chart = `<svg viewBox="0 0 700 260" role="img"
    aria-label="Moyennes annuelles vérifiées du Drewry WCI, en USD par conteneur de 40 pieds">
    <path d="M70 35V215H660" fill="none" stroke="#64748b"/>
    <text x="65" y="215" text-anchor="end">0</text>
    <text x="65" y="40" text-anchor="end">${escape(fmt.format(max))}</text>
    <g stroke="#087e8b" stroke-width="3">${segments}</g>
    ${points
      .map(
        (p) => `<circle cx="${x(p)}" cy="${y(p)}" r="4" fill="#087e8b"/>
      <text x="${x(p)}" y="240" text-anchor="middle">${p.year}</text>`,
      )
      .join("")}
  </svg>`;
  return (
    chart +
    table(
      ["Année", "USD par conteneur de 40 pieds", "Source"],
      points.map((p) => [escape(p.year), escape(fmt.format(p.value)), sourceRef(p.sourceId)]),
      "Moyennes annuelles vérifiées — aucune interpolation des années manquantes",
    )
  );
}

const renderers = {
  "1.1": drewry,
  "2.1": flows,
  "3.1": infrastructure,
  "4.1": (rows) =>
    table(
      ["Armateur", "Alliance", "Capacité (M EVP)", "Source", "Statut"],
      rows.map((r) => [
        escape(r.armateur),
        escape(r.alliance),
        numberCell(r.capacite_m_evp),
        sourceRef(r.source_id),
        escape(status(r)),
      ]),
      "Armateurs : capacité et alliance",
    ),
  "5.1": (rows) =>
    table(
      ["Date", "Acteurs", "Jalon", "Source", "Statut"],
      rows.map((r) => [
        escape(r.date),
        escape(r.acteurs),
        escape(r.technologie_ou_cible),
        sourceRef(r.source_id),
        escape(status(r)),
      ]),
      "Innovations et opérations",
    ),
  "6.1": (rows) =>
    table(
      ["Période", "Indicateur", "Information", "Source", "Statut"],
      rows.map((r) => [
        escape(r.annee),
        escape(label(r.indicateur_ou_fait)),
        escape(r.valeur_ou_sanction),
        sourceRef(r.source_id),
        escape(status(r)),
      ]),
      "Émissions, réglementation et dossiers sensibles",
    ),
};

const figures = new Map(manifest.figures.map((fig) => [fig.id, fig]));
function renderFigure(id) {
  const fig = figures.get(id);
  if (!fig || !renderers[id]) throw new Error(`Figure non configurée : ${id}`);
  return `<figure id="figure-${escape(id)}"><figcaption>${escape(fig.titre)}</figcaption>
    <p>${escape(fig.chapo)}</p>${renderers[id](readCsv(fig.fichier))}</figure>`;
}

function inline(text, chapterId) {
  const tags = /\{\{(?:note:(\d+)|term:([a-z0-9-]+)\|([^}]+))\}\}/g;
  let out = "",
    offset = 0;
  for (const match of text.matchAll(tags)) {
    out += escape(text.slice(offset, match.index));
    const [tag, note, term, display] = match;
    out += note
      ? `<sup><a href="#note-${escape(chapterId)}-${escape(note)}">${escape(note)}</a></sup>`
      : `<abbr title="${escape(glossary.get(term)?.definition_courte)}">${escape(display)}</abbr>`;
    offset = match.index + tag.length;
  }
  return out + escape(text.slice(offset));
}

const body = chapters
  .map((chapter) => {
    const id = chapter.chapter_id;
    const sections = chapter.sections
      .map(
        (section) => `
    <section><h3>${escape(section.titre)}</h3>
      ${section.paragraphes
        .map((paragraph) => {
          const fig = /^\{\{fig:(\d+\.\d+)\}\}$/.exec(paragraph);
          return fig ? renderFigure(fig[1]) : `<p>${inline(paragraph, id)}</p>`;
        })
        .join("")}
    </section>`,
      )
      .join("");
    return `<article id="${escape(id)}">
    <h2>${escape(chapter.numero)}. ${escape(chapter.titre)}</h2>
    <p>${inline(chapter.chapo, id)}</p>${sections}
    <h3>À retenir</h3><ul>${chapter.a_retenir
      .map((text) => `<li>${inline(text, id)}</li>`)
      .join("")}</ul>
    <details><summary>Notes et sources du chapitre</summary><ol>
      ${chapter.margin_notes
        .map(
          (note) =>
            `<li id="note-${escape(id)}-${escape(note.id)}" value="${escape(note.id)}">
          ${escape(note.titre_court)} — ${escape(note.texte)}
          ${note.source_ids.map(sourceRef).join(" · ")}
        </li>`,
        )
        .join("")}
    </ol></details>
  </article>`;
  })
  .join("");

function safeUrl(raw) {
  try {
    const url = new URL(raw);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
const bibliography = [...usedSources]
  .sort()
  .map((id) => {
    const src = registry.get(id);
    const url = safeUrl(src.url_canonique);
    const title = escape(src.titre_original);
    return `<li id="source-${escape(id)}">${escape(id)} — ${escape(src.emetteur)} :
    ${url ? `<a href="${escape(url)}">${title}</a>` : title}</li>`;
  })
  .join("");

const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escape(manifest.titre)}</title>
<style>
  :root{font:17px/1.6 system-ui,sans-serif;color:#14243a;background:#f7fafb}
  body{margin:0}main{max-width:70rem;margin:auto;padding:2rem 1rem}
  h1{font-size:clamp(2rem,6vw,4rem);line-height:1.1}
  article{margin-top:3rem}a{color:#075b70}a:focus-visible,summary:focus-visible,
  [tabindex]:focus-visible{outline:2px solid #087e8b;outline-offset:3px}
  figure{margin:2rem 0;padding:1rem;background:#fff;border:1px solid #d5e0e5}
  figcaption,caption{font-weight:650;text-align:left}
  .table-wrap{overflow:auto;margin:1rem 0}
  table{width:100%;border-collapse:collapse;font-size:.9rem}
  td,th{padding:.5rem;text-align:left;vertical-align:top;border-bottom:1px solid #d5e0e5}
  svg{display:block;width:100%;height:auto}svg text{font-size:12px}
</style></head>
<body><main><p>${escape(manifest.surtitre)} · Prévisualisation</p>
<h1>${escape(manifest.titre)}</h1><p>${escape(manifest.chapo)}</p>
<p>Version de travail. Les données signalées « à vérifier » ne sont pas validées pour publication.</p>
<nav aria-label="Sommaire"><ol>${chapters
  .map((chapter) => `<li><a href="#${escape(chapter.chapter_id)}">${escape(chapter.titre)}</a></li>`)
  .join("")}</ol></nav>
${body}<section aria-labelledby="sources"><h2 id="sources">Sources citées</h2>
<ul>${bibliography}</ul></section></main></body></html>`;

const target = resolve(root, "public/dossiers/commerce-maritime/index.html");
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, html, "utf8");
console.log(`Page générée : ${target}`);
