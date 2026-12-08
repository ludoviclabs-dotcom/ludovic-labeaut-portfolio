#!/usr/bin/env node
/**
 * Dossier interactif « L'assurance » : assemblage de la page publiée.
 *
 *   npm run assurance
 *
 * Entrées (versionnées dans le dépôt) :
 * - contenu/assurance/articles/*.md : les sept articles, en Markdown enrichi (voir CONVENTIONS.md) ;
 * - public/dossiers/assurance/donnees/referentiel-assurance-2025.json : le référentiel unique ;
 * - public/dossiers/assurance/donnees/glossaire.json : le glossaire.
 * Sortie : public/dossiers/assurance/index.html.
 *
 * Syntaxe des articles :
 *   {{clé}} ou {{série@point}}  chiffre du référentiel, formaté en français, cliquable (fiche KPI) ;
 *   [[id|texte]]                terme du glossaire (fiche et note de marge) ;
 *   <Visuel id="…" titre="…" /> emplacement d'une figure (moteur/visuels/a*.js) ;
 *   <Exemple>…</Exemple>        chiffres d'illustration, signalés comme tels.
 *
 * Le script s'arrête, sans rien écrire, si un article appelle une clé inconnue, nulle ou non vérifiée,
 * un terme absent du glossaire, ou contient encore une balise <AVerifier>. Le contrôle complet
 * (figures comprises) est fait par scripts/controle-assurance.mjs.
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "contenu", "assurance", "articles");
const DOS = path.join(ROOT, "public", "dossiers", "assurance");
const BASE = "/dossiers/assurance";

const REF = JSON.parse(await readFile(path.join(DOS, "donnees", "referentiel-assurance-2025.json"), "utf8"));
const GLO = JSON.parse(await readFile(path.join(DOS, "donnees", "glossaire.json"), "utf8"));
const TERMES = Object.fromEntries(GLO.termes.map((t) => [t.id, t]));
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const erreurs = [];

/** Même format que AS.fmt (moteur/noyau.js) : espace fine insécable, virgule, signe moins typographique. */
export function fmt(v) {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [a, m, j] = v.split("-").map(Number);
    return `${j === 1 ? "1er" : j} ${MOIS[m - 1]} ${a}`;
  }
  if (typeof v !== "number") return String(v);
  const s = String(v);
  const d = s.includes(".") ? s.length - s.indexOf(".") - 1 : 0;
  return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d })
    .format(v)
    .replace(/[   ]/g, " ")
    .replace(/^-/, "−");
}

/** Indicateur ou point de série ; null si introuvable. */
export function ind(cle) {
  if (cle.includes("@")) {
    const [sk, pt] = cle.split("@");
    const s = REF.series[sk];
    if (!s || !(pt in s.points)) return null;
    const sp = s.sources_points?.[pt];
    return { ...s, valeur: s.points[pt], date_reference: pt, libelle: `${s.libelle} (${pt})`, ...(sp ? { source: sp[0], localisation: sp[1] } : {}) };
  }
  return REF.indicateurs[cle] ?? null;
}

function chiffre(cle, ou) {
  const i = ind(cle);
  if (!i) { erreurs.push(`${ou} : clé inconnue ${cle}`); return "?"; }
  if (i.valeur === null) { erreurs.push(`${ou} : valeur nulle ${cle}`); return "?"; }
  if (i.statut !== "vérifié") erreurs.push(`${ou} : chiffre non vérifié ${cle} (${i.statut})`);
  return `<button type="button" class="as-chiffre" data-cle="${esc(cle)}">${fmt(i.valeur)}</button>`;
}

function terme(id, texte, ou) {
  if (!TERMES[id]) erreurs.push(`${ou} : terme absent du glossaire ${id}`);
  return `<button type="button" class="as-terme" data-terme="${esc(id)}">${texte}</button>`;
}

function frontMatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  const fm = {};
  let liste = null;
  for (const l of m[1].split("\n")) {
    const kv = l.match(/^(\w+):\s*(.*)$/);
    if (kv) {
      const v = kv[2].replace(/^"(.*)"$/, "$1");
      if (v === "") { liste = fm[kv[1]] = []; } else { fm[kv[1]] = /^\d+$/.test(v) ? Number(v) : v; liste = null; }
    } else if (liste && /^\s*-\s/.test(l)) liste.push(l.replace(/^\s*-\s*/, "").replace(/^"(.*)"$/, "$1"));
  }
  return { fm, corps: src.slice(m[0].length) };
}

function article(nom, src) {
  const { fm, corps } = frontMatter(src);
  const ou = `article ${fm.numero}`;
  const cles = [];
  if (/<AVerifier>/.test(corps)) erreurs.push(`${ou} : balise <AVerifier> encore présente`);
  const visuels = [];
  let md = corps
    .replace(/<Visuel\s+id="([^"]+)"\s+titre="([^"]+)"\s*\/>/g, (m, id, titre) => {
      visuels.push(id);
      return `\n\n<div data-visuel="${esc(id)}" data-titre="${esc(titre)}"></div>\n\n`;
    })
    .replace(/<Exemple>([\s\S]*?)<\/Exemple>/g, (m, t) => `\n\n<aside class="as-exemple"><b>Exemple</b> ${marked.parseInline(t.trim())}</aside>\n\n`)
    .replace(/\{\{([^}]+)\}\}(\s?)(%|€)?/g, (m, cle, sp, u) => {
      cles.push(cle.trim());
      return chiffre(cle.trim(), ou) + (u ? " " + u : sp);
    })
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (m, id, t) => terme(id.trim(), t, ou));
  let html = marked.parse(md, { gfm: true });
  html = html
    .replace(/<h3>/g, "<h4>").replace(/<\/h3>/g, "</h4>")
    .replace(/<h2>/g, "<h3>").replace(/<\/h2>/g, "</h3>")
    .replace(/<table>/g, '<div class="as-defile"><table class="as-table">').replace(/<\/table>/g, "</table></div>")
    .replace(/<hr>\n?/g, '<hr class="as-filet">');
  return { fm, html, cles, visuels };
}

/** Encadré « Sources et millésime » : sources des chiffres cités dans le texte de l'article. */
function sourcesArticle(a) {
  const parSource = new Map();
  for (const c of new Set(a.cles)) {
    const i = ind(c);
    if (!i) continue;
    if (!parSource.has(i.source)) parSource.set(i.source, new Set());
    if (i.localisation) parSource.get(i.source).add(i.localisation);
  }
  const lignes = [...parSource].map(([sid, locs]) => {
    const s = REF.sources[sid] ?? { organisme: sid, titre: "" };
    const t = `${esc(s.organisme)}, ${esc(s.titre)}`;
    return `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${t}</a>` : t}${locs.size ? ` <span>(${esc([...locs].join(" ; "))})</span>` : ""}</li>`;
  });
  const n = new Set(a.cles).size;
  return `<aside class="as-sources" aria-label="Sources de l'article ${a.fm.numero}">
        <h4>Sources et millésime</h4>
        <p>${n} chiffre${n > 1 ? "s" : ""} cité${n > 1 ? "s" : ""} dans le texte, tous vérifiés sur la source indiquée ; chaque chiffre ouvre sa fiche. Les figures listent leurs propres sources. Millésime ${esc(REF.meta.millesime)}, données arrêtées au ${fmt(REF.meta.date_arrete)}.</p>
        <ul>${lignes.join("")}</ul>
      </aside>`;
}

const fichiers = (await readdir(SRC)).filter((f) => /^\d{2}-.+\.md$/.test(f)).sort();
const articles = [];
for (const f of fichiers) articles.push(article(f, await readFile(path.join(SRC, f), "utf8")));

// Chaque figure enregistrée doit être placée une fois, et chaque emplacement doit avoir sa figure.
const enregistres = new Set();
const fiches = {}; // id -> { nature, genre } lus dans la déclaration de la figure
for (const f of (await readdir(path.join(DOS, "moteur", "visuels"))).filter((x) => x.endsWith(".js"))) {
  const js = await readFile(path.join(DOS, "moteur", "visuels", f), "utf8");
  const blocs = js.split(/(?=AS\.enregistrer\(")/);
  for (const b of blocs) {
    const m = b.match(/^AS\.enregistrer\("([^"]+)"/);
    if (!m) continue;
    enregistres.add(m[1]);
    fiches[m[1]] = { nature: b.match(/nature:\s*"([^"]+)"/)?.[1], genre: b.match(/genre:\s*"([^"]+)"/)?.[1] };
    if (!fiches[m[1]].genre) erreurs.push(`figure sans genre (repère du sommaire) : ${m[1]}`);
  }
}
const places = articles.flatMap((a) => a.visuels);
for (const id of places) if (!enregistres.has(id)) erreurs.push(`figure placée mais non enregistrée : ${id}`);
for (const id of enregistres) if (!places.includes(id)) erreurs.push(`figure enregistrée mais jamais placée : ${id}`);
for (const id of new Set(places)) if (places.filter((x) => x === id).length > 1) erreurs.push(`figure placée deux fois : ${id}`);

if (erreurs.length) {
  console.error("Assemblage interrompu :\n- " + erreurs.join("\n- "));
  process.exit(1);
}

const minutes = articles.reduce((s, a) => s + (a.fm.temps_lecture || 0), 0);
const TITRE = "L'assurance en France\u202f: poids, règles et risques";
const CHAPO =
  "Un assureur encaisse avant de payer, place l'écart pendant des années et doit prouver chaque trimestre qu'il tiendra ses promesses. Sept articles pour lire ce métier comme un investisseur, un auditeur ou un régulateur : poids économique, acteurs, réassurance, règles prudentielles, épargnants, comparaison internationale et perspectives.";
const DESCRIPTION =
  "Dossier interactif en sept articles sur l'assurance en France : inversion du cycle, placements, réassurance et CatNat, Solvabilité II, RBC et IFRS 17, détenteurs de l'assurance-vie, comparaison France, Allemagne, États-Unis. Chaque chiffre renvoie à sa source primaire, millésime 2025.";

/**
 * Repère du sommaire : nombre de figures réellement placées dans l'article et deux genres saillants,
 * lus dans la déclaration de chaque figure (champ genre). Il ne peut donc pas diverger de la page.
 */
const PRIORITE = ["simulateur", "tour de réassurance", "bilan anatomique", "schéma comparatif", "schéma mécanique", "flux", "frise", "comparateur", "matrice", "explorateur", "schéma de flux", "décomposeur", "chaîne de valeur", "cartographie", "échelle", "déroulé", "défilement", "filtres", "récapitulatif", "barres", "courbe", "chiffres clés"];
const rang = (g) => { const i = PRIORITE.findIndex((p) => g.startsWith(p)); return i < 0 ? 99 : i; };
function repere(a) {
  const genres = [...new Set(a.visuels.map((id) => fiches[id]?.genre).filter(Boolean))];
  const choisis = [...genres].sort((x, y) => rang(x) - rang(y)).slice(0, 2);
  const n = a.visuels.length;
  return [`${n} figure${n > 1 ? "s" : ""}`, ...genres.filter((g) => choisis.includes(g))].join(" · ");
}
const sommaire = articles
  .map((a) => `<li><a href="#art-${a.fm.numero}"><span>${String(a.fm.numero).padStart(2, "0")}</span><em>${esc(a.fm.titre)}</em><small>${esc(repere(a))}</small></a></li>`)
  .join("\n          ");

/** Nombre en toutes lettres, pour les textes (jusqu'à 99). */
function enLettres(n) {
  const u = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
  const d = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };
  if (n <= 16) return u[n];
  if (n < 20) return "dix-" + u[n - 10];
  if (n < 70) { const t = Math.floor(n / 10), r = n % 10; return d[t] + (r === 0 ? "" : r === 1 ? " et un" : "-" + u[r]); }
  if (n < 80) return n === 71 ? "soixante et onze" : "soixante-" + enLettres(n - 60);
  if (n === 80) return "quatre-vingts";
  return "quatre-vingt-" + enLettres(n - 80);
}

/**
 * Signature de la une : le cycle inversé de l'assurance, quatre étapes en boucle, sans aucun chiffre.
 * Tracé fin ; une impulsion parcourt lentement la boucle (désactivée en mouvement réduit, voir assurance.css).
 */
function cycle() {
  const cx = 240, cy = 170, R = 100;
  const pt = (deg) => [cx + R * Math.cos((deg * Math.PI) / 180), cy + R * Math.sin((deg * Math.PI) / 180)];
  const r1 = (v) => Math.round(v * 10) / 10;
  // angles SVG (0° à droite, sens horaire) : nord-ouest, nord-est, sud-est, sud-ouest
  const noeuds = [
    { a: 225, n: "01", l: ["Primes", "encaissées"], m: "encaisser", cote: "g" },
    { a: 315, n: "02", l: ["Provisions", "techniques", "et placements"], m: "placer", cote: "d" },
    { a: 45, n: "03", l: ["Solvabilité", "trimestrielle", "(SCR)"], m: "prouver", cote: "d" },
    { a: 135, n: "04", l: ["Règlement", "des sinistres"], m: "payer", cote: "g" },
  ];
  const arc = (a0, a1) => { const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M${r1(x0)},${r1(y0)} A${R},${R} 0 0 1 ${r1(x1)},${r1(y1)}`; };
  const boucle = `M${cx - R},${cy} A${R},${R} 0 1 1 ${cx + R},${cy} A${R},${R} 0 1 1 ${cx - R},${cy}`;
  let svg = `<svg class="as-cycle" viewBox="0 0 480 340" role="img" aria-labelledby="as-cycle-t">
          <title id="as-cycle-t">Le cycle inversé de l'assurance : primes encaissées, puis provisions techniques et placements, puis solvabilité prouvée chaque trimestre, puis règlement des sinistres, et le cycle recommence.</title>
          <circle class="as-cycle__halo" cx="${cx}" cy="${cy}" r="${R + 14}"/>`;
  // quatre arcs entre les nœuds, avec un chevron au milieu de chacun
  noeuds.forEach((nd, i) => {
    const suiv = noeuds[(i + 1) % 4];
    const a0 = nd.a + 9, a1 = (suiv.a < nd.a ? suiv.a + 360 : suiv.a) - 9;
    svg += `\n          <path class="as-cycle__arc" pathLength="1" style="animation-delay:${0.15 + i * 0.45}s" d="${arc(a0, a1)}"/>`;
    const am = (a0 + a1) / 2, [mx, my] = pt(am), rot = am + 90;
    svg += `\n          <path class="as-cycle__chevron" d="M-3.5,-4 L1.5,0 L-3.5,4" transform="translate(${r1(mx)},${r1(my)}) rotate(${r1(rot)})"/>`;
  });
  svg += `\n          <path id="as-cycle-boucle" class="as-cycle__boucle" d="${boucle}"/>`;
  noeuds.forEach((nd) => {
    const [x, y] = pt(nd.a);
    const g = nd.cote === "g";
    // étiquette hors de l'anneau, reliée au nœud par un filet horizontal : ligne mono au-dessus, libellé en dessous
    const tx = g ? cx - R - 16 : cx + R + 16, anc = g ? "end" : "start";
    const ty = y - 15;
    svg += `\n          <path class="as-cycle__filet" d="M${r1(g ? x - 8 : x + 8)},${r1(y)} H${r1(g ? tx + 6 : tx - 6)}"/>`;
    svg += `\n          <circle class="as-cycle__noeud" cx="${r1(x)}" cy="${r1(y)}" r="4.5"/>`;
    svg += `\n          <text class="as-cycle__num" x="${r1(tx)}" y="${r1(ty)}" text-anchor="${anc}">${nd.n} · ${nd.m}</text>`;
    nd.l.forEach((l, j) => (svg += `\n          <text class="as-cycle__lib" x="${r1(tx)}" y="${r1(y + 6 + j * 19)}" text-anchor="${anc}">${esc(l)}</text>`));
  });
  svg += `\n          <text class="as-cycle__centre" x="${cx}" y="${cy - 4}" text-anchor="middle">Encaisser</text>
          <text class="as-cycle__centre" x="${cx}" y="${cy + 20}" text-anchor="middle">avant de payer</text>
          <g class="as-cycle__impulsion"><circle r="7" opacity=".16"/><circle r="2.6"/><animateMotion dur="20s" repeatCount="indefinite" rotate="0"><mpath href="#as-cycle-boucle"/></animateMotion></g>
        </svg>`;
  return svg;
}

const sections = articles
  .map(
    (a) => `
    <article class="as-article" id="art-${a.fm.numero}" aria-labelledby="titre-art-${a.fm.numero}">
      <header class="as-article__tete">
        <p class="as-article__num">Article ${a.fm.numero} sur ${articles.length}</p>
        <h2 id="titre-art-${a.fm.numero}">${esc(a.fm.titre)}</h2>
        <p class="as-article__chapo">${esc(a.fm.chapo)}</p>
        <p class="as-article__meta">${a.fm.temps_lecture} min de lecture · millésime ${esc(a.fm.millesime)}</p>
        ${a.fm.objectifs?.length ? `<div class="as-objectifs"><b>Ce que vous saurez lire après cet article</b><ul>${a.fm.objectifs.map((o) => `<li>${esc(o)}</li>`).join("")}</ul></div>` : ""}
      </header>
      <div class="as-corps as-prose">
${a.html}
      </div>
      ${sourcesArticle(a)}
      <p class="as-haut"><a href="#sommaire">↑ Sommaire</a></p>
    </article>`,
  )
  .join("\n");

const page = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>L'assurance en France — dossier interactif · Ludovic Labeaut</title>
  <meta name="description" content="${esc(DESCRIPTION)}">
  <meta name="author" content="Ludovic Labeaut">
  <meta name="theme-color" content="#0b0c0e">
  <meta property="og:title" content="${esc(TITRE)}">
  <meta property="og:description" content="Un dossier interactif de Ludovic Labeaut, conçu avec Claude : ${enLettres(articles.length)} articles, ${enLettres(places.length)} figures, un référentiel de données unique daté et sourcé.">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
  <link rel="stylesheet" href="${BASE}/assurance.css">
  <script src="${BASE}/moteur/noyau.js"></script>
${[1, 2, 3, 4, 5, 6, 7].map((n) => `  <script src="${BASE}/moteur/visuels/a${n}.js" defer></script>`).join("\n")}
</head>
<body>
  <!-- Généré par scripts/build-assurance.mjs (npm run assurance) : ne pas modifier à la main. -->
  <nav class="dz-bar" aria-label="Navigation">
    <a href="/publications">← Publications</a>
    <span class="dz-bar__name">Ludovic Labeaut · Lignes de force</span>
    <span>Dossier interactif</span>
  </nav>
  <main class="as-page">
    <header class="as-une">
      <div class="as-une__grille">
        <div class="as-une__texte">
          <p class="as-une__sur">Dossier interactif · millésime ${esc(REF.meta.millesime)}</p>
          <h1>${esc(TITRE)}</h1>
          <p class="as-une__chapo">${esc(CHAPO)}</p>
        </div>
        <div class="as-une__cycle">
          ${cycle()}
        </div>
      </div>
      <p class="as-une__meta">${articles.length} articles · ${places.length} figures · environ ${minutes} min de lecture · données arrêtées au ${fmt(REF.meta.date_arrete)}</p>
      <div class="as-une__mode">
        <p><b>Mode d'emploi.</b> Chaque chiffre souligné en pointillé ouvre sa fiche : définition, périmètre, source primaire et page. Les termes soulignés ouvrent leur définition ; le repère « Glossaire », en bas à gauche, ouvre l'index des ${GLO.termes.length} termes. Les figures marquées en violet sont des exemples pédagogiques ou des jugements éditoriaux, jamais des données observées.</p>
      </div>
      <nav class="as-sommaire-art" id="sommaire" aria-label="Sommaire du dossier">
        <ol>
          ${sommaire}
        </ol>
      </nav>
    </header>
${sections}
    <footer class="as-fin">
      <p>Dossier conçu par Ludovic Labeaut avec Claude. Analyse personnelle fondée sur des sources publiques ; elle n'engage que son auteur et ne constitue ni un conseil en investissement ni une recommandation.</p>
      <p>Référentiel de données : ${Object.keys(REF.indicateurs).length} indicateurs et ${Object.keys(REF.series).length} séries, ${Object.keys(REF.sources).length} sources, version ${esc(REF.meta.version)}. Seuls des chiffres vérifiés sur leur source sont affichés.</p>
      <p><a href="/publications">← Toutes les publications</a></p>
    </footer>
  </main>
  <script>
    window.addEventListener("DOMContentLoaded", function () {
      AS.monter().then(function () { AS.repere(); AS.notesMarge(); document.documentElement.setAttribute("data-pret", ""); });
    });
  </script>
</body>
</html>
`;

/** Typographie française : espace fine insécable avant « : ; ! ? » et à l'intérieur des guillemets (hors scripts). */
const typo = (html) =>
  html.split(/(<script[\s\S]*?<\/script>)/).map((bout, i) => (i % 2 ? bout : bout.replace(/ ([:;!?»])/g, "\u202f$1").replace(/« /g, "«\u202f"))).join("");

await writeFile(path.join(DOS, "index.html"), typo(page), "utf8");
console.log(`Dossier assemblé : ${articles.length} articles, ${places.length} figures, ${new Set(articles.flatMap((a) => a.cles)).size} chiffres distincts dans le texte → public/dossiers/assurance/index.html`);
