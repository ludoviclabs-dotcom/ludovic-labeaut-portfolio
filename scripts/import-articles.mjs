#!/usr/bin/env node
/**
 * Publie les notes « Lignes de force » du dossier Dropbox « Articles rédigés ».
 *
 *   npm run articles
 *   npm run articles -- "D:\autre\dossier"
 *   npm run articles -- --index   régénère seulement la page /publications, à partir des notes
 *                                 déjà publiées dans public/publications/ (sans le dossier Dropbox)
 *
 * - Les notes HTML (« 01_Titre.html ») sont publiées telles quelles, avec une barre de navigation
 *   (retour aux publications, enregistrement en PDF) visible à l'écran seulement.
 * - Les notes Markdown (« Bloc_2_Article_04_Titre.md ») sont converties avec la même mise en page
 *   que les notes HTML (feuille de style reprise d'une note HTML du dossier).
 * - Les séries (SERIES) viennent d'un autre dossier Dropbox : « Article 1 — Titre.md », etc.
 *   Chaque article devient une note numérotée à la suite (firstNum), avec la même mise en page
 *   et une navigation entre les articles de la série.
 * - Les dossiers interactifs (DOSSIERS) sont des pages autonomes de public/dossiers/ :
 *   la page /publications les présente en tête, le premier en vedette.
 * - Les séries vidéo (data/videos/*.json, scripts/videos.mjs) ont leur page dans public/publications/,
 *   réécrite ici avec les notes, et une carte compacte sous les dossiers interactifs.
 * - La page /publications (public/publications/index.html) est régénérée à partir des notes :
 *   dossiers interactifs, séries vidéo, séries de fond, puis notes rangées par thème (BLOCKS).
 *
 * Les fichiers sont d'abord générés dans .cache/publications-en-cours, puis remplacent
 * public/publications/ seulement si tout a réussi.
 */
import { readdir, readFile, mkdir, writeFile, rm, rename, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import { SITE_URL } from "./site.mjs";
import { carteEspace } from "../engine/espace/carte.ts";
import { loadCorpus } from "../engine/espace/load.ts";
import { applyCarte } from "./build-carte-ormuz.mjs";
import { loadSeries, buildVideos, duree } from "./videos.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "publications");
const STAGING = path.join(ROOT, ".cache", "publications-en-cours");
const DEFAULT_SOURCE = path.join(os.homedir(), "Dropbox", "Articles rédigés");
const ARGS = process.argv.slice(2);
const INDEX_ONLY = ARGS.includes("--index");
const SOURCE = path.resolve(ARGS.find((a) => !a.startsWith("--")) ?? process.env.ARTICLES_DIR ?? DEFAULT_SOURCE);

const AUTHOR = "Ludovic Labeaut";
const DISCLAIMER =
  "Analyse personnelle fondée sur des sources publiques. Elle n'engage que son auteur et ne constitue ni un conseil en investissement ni une recommandation.";
// Thèmes de la page /publications : ordre des filtres, des séries et des groupes de notes.
const BLOCKS = [
  { id: "Géopolitique", intro: "Détroits, conflits, alliances : ce qui se joue sur la carte." },
  { id: "Géoéconomie", intro: "Sanctions, capital public, dépendances : la puissance par l'économie." },
  { id: "Banques centrales & taux", intro: "Fed, BCE, Banque du Japon : décisions, inflation, anticipations et courbe des taux, lues avec leurs sources." },
  { id: "Defense-Tech", intro: "Munitions, achats d'armement, drones : l'industrie de défense en mutation." },
  { id: "IA & science", intro: "Modèles, laboratoires autonomes, souveraineté : comment l'IA transforme la production du savoir." },
  { id: "Robotique & marchés", intro: "Chaîne de valeur, volumes, valorisations : les données d'un marché en formation." },
  { id: "Quantique & industrie", intro: "Calcul, capteurs, cryptographie post-quantique : ce qui est prouvé, ce qui est promis, et qui contrôle la filière." },
  { id: "Nutraceutique & santé", intro: "Ingrédients, marges, preuves cliniques, règles européennes : une industrie de plus de 3 milliards d'euros, lue avec ses sources." },
  { id: "Assurance & épargne", intro: "Bilans, règles prudentielles, réassurance, épargnants : l'assurance lue comme un investisseur, un auditeur ou un régulateur." },
  { id: "Espace & puissance", intro: "Orbites, budgets, acteurs, contre-espace : ce que les données publiques établissent sur cinq puissances spatiales, et ce qu'elles laissent ouvert." },
];

// Séries d'articles : un dossier Dropbox par série, fichiers « Article N — Titre.md ».
// firstNum fixe le numéro de note du premier article, pour que les adresses ne changent pas.
const SERIES = [
  {
    name: "L'IA à la conquête du savoir",
    block: "IA & science",
    dir: path.resolve(process.env.SERIE_IA_DIR ?? path.join(os.homedir(), "Dropbox", "Articles IA")),
    firstNum: 10,
  },
  {
    name: "Banques centrales : le retour du resserrement",
    block: "Banques centrales & taux",
    dir: path.resolve(process.env.SERIE_BC_DIR ?? path.join(os.homedir(), "Dropbox", "Articles banques centrales")),
    firstNum: 18,
  },
];

// Dossiers interactifs : pages autonomes de public/dossiers/, présentées en tête de page.
// badge : repère technique affiché sur la carte ; lead : rang du chiffre clé affiché en grand
// (le premier par défaut) ; static : chiffre clé qui n'est pas une quantité (pas de décompte animé).
// photo : image de couverture, déclarée dans scripts/photos-libres.json (groupe « dossiers », npm run photos),
// qui porte aussi son crédit ; scene : planche filaire affichée dans les marges des grands écrans.
// Dossier « L'assurance » : chiffres clés et couverture lus dans son référentiel unique, pour ne jamais diverger de la page.
const AS_REF = JSON.parse(readFileSync(path.join(ROOT, "public", "dossiers", "assurance", "donnees", "referentiel-assurance-2025.json"), "utf8"));
const asVal = (cle) => {
  const i = AS_REF.indicateurs[cle];
  if (!i || i.statut !== "vérifié" || i.valeur == null) throw new Error(`Référentiel assurance : ${cle} absent ou non vérifié.`);
  return i.valeur;
};
const asFmt = (v, unite = "") =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(v).replace(/[\u00a0\u202f ]/g, "\u202f") + (unite ? `\u202f${unite}` : "");
const AS_ALLOC = [
  ["Dette financière", "dette_financiere"],
  ["Actions", "actions"],
  ["Dette souveraine", "souverains"],
  ["OPC non transparisés", "opc_residuels"],
  ["Dette non financière", "dette_snf"],
  ["Autres", "autres"],
  ["Immobilier", "immobilisations"],
].map(([label, k], i) => ({
  label,
  share: asVal(`fr.placements.alloc.${k}`),
  shareLabel: asFmt(asVal(`fr.placements.alloc.${k}`)),
  evo: asFmt(AS_REF.series["fr.placements.alloc_2024"].points[k], "%"),
  highlight: i === 0,
}));

// Dossier « Espace » : titre, chiffres clés, sommaire et couverture lus dans ses données (engine/espace/carte.ts).
const ESPACE = carteEspace(loadCorpus(ROOT));

const DOSSIERS = [
  {
    block: "Robotique & marchés",
    href: "/dossiers/robotique-humanoide",
    title: "Robotique humanoïde : où se capte la valeur, de 2026 à 2050",
    standfirst:
      "Marché, volumes réels, anatomie du coût, chaîne de valeur en douze couches, rivalités géopolitiques et valorisations boursières : un dossier interactif où chaque chiffre renvoie à sa source.",
    meta: "Données au 14 octobre 2026 · 8 chapitres · conçu avec Claude",
    badge: "8 chapitres",
    photo: "robotique-humanoide",
    scene: "robot",
    kpis: [
      { value: "5 000 Md$", label: "de marché potentiel en 2050 selon Morgan Stanley" },
      { value: "~90 %", label: "des humanoïdes produits en Chine en 2025-2026" },
      { value: "~60 %", label: "du coût matériel logé dans les articulations et les mains" },
    ],
    chapters: ["Marché", "Réalité 2026", "Anatomie du coût", "Chaîne de valeur", "Géopolitique", "Acteurs & thèses", "Valorisations", "Risques & opportunités"],
    // Couverture dessinée en code : fourchette du marché mondial (Md$), reprise du dossier.
    cover: {
      caption: "Marché mondial des humanoïdes, en Md$ · échelle logarithmique",
      label: "Fourchette du marché mondial des robots humanoïdes : 0,5 à 1 Md$ en 2024, 4 700 à 5 000 Md$ en 2050",
      highlight: "5 000 Md$",
      points: [
        { year: 2024, min: 0.5, max: 1 },
        { year: 2026, min: 2.5, max: 4.2 },
        { year: 2030, min: 15, max: 30 },
        { year: 2035, min: 38, max: 150 },
        { year: 2050, min: 4700, max: 5000 },
      ],
    },
  },
  {
    // Publication Claude Design déballée par scripts/import-quantique.mjs (npm run quantique).
    block: "Quantique & industrie",
    href: "/dossiers/quantique",
    title: "Le quantique devient une industrie",
    standfirst:
      "Principes, architectures, chaîne de valeur, preuves d'usage, sécurité post-quantique, économie et souveraineté : une publication interactive en quatorze chapitres, avec onze figures à manipuler, dont deux scènes 3D, et 69 références.",
    meta: "État des connaissances au 10 novembre 2026 · 14 chapitres · 11 figures interactives",
    badge: "11 figures · 3D",
    photo: "quantique",
    photoLabel: "Image de synthèse",
    scene: "quantum",
    lead: 1,
    kpis: [
      { value: "869,9 M$", label: "de revenus mondiaux du calcul quantique prévus en 2026 par Gartner" },
      { value: "12,6 Md$", label: "investis dans les jeunes entreprises quantiques en 2025, selon McKinsey" },
      { value: "fin 2030", static: true, label: "pour protéger les usages à haut risque, selon la feuille de route européenne" },
    ],
    chapters: [
      "Trois domaines",
      "Principes",
      "Histoire",
      "Architectures",
      "Chaîne de valeur",
      "Usages & preuves",
      "Avantage mesurable",
      "Post-quantique",
      "Économie",
      "Compétition",
      "Souveraineté",
      "Métiers",
      "Risques",
      "Conditions",
    ],
    // Couverture dessinée en code : la frise post-quantique du dossier (fig. 7), mêmes dates et statuts.
    // pos = années écoulées depuis le 1er janvier 2024 ; un objectif annuel est placé en fin d'année.
    cover: {
      kind: "timeline",
      caption: "Calendriers post-quantiques publiés",
      legend: ["■ Norme finale", "● Publication", "○ Jalon recommandé"],
      label:
        "Frise des calendriers de transition post-quantique : normes finales du NIST en août 2024, feuille de route européenne (début de transition fin 2026, usages à haut risque protégés d'ici fin 2030), jalons du NCSC britannique en 2028, 2031 et 2035",
      highlight: "2035",
      from: 2024,
      years: 12,
      lanes: [
        {
          name: "Royaume-Uni · NCSC",
          events: [
            { pos: 5, type: "jalon", label: "2028" },
            { pos: 8, type: "jalon", label: "2031" },
            { pos: 12, type: "jalon", label: "2035", highlight: true },
          ],
        },
        {
          name: "Union européenne",
          events: [
            { pos: 1.474, type: "publication", label: "juin 2025" },
            { pos: 3, type: "jalon", label: "fin 2026" },
            { pos: 7, type: "jalon", label: "fin 2030" },
          ],
        },
        {
          name: "États-Unis · NIST",
          events: [
            { pos: 0.616, type: "norme", label: "août 2024" },
            { pos: 2.819, type: "publication", label: "oct. 2026" },
          ],
        },
      ],
    },
  },
  {
    // Atlas conçu avec Claude, publié par scripts/import-nutraceutique.mjs (npm run nutraceutique).
    block: "Nutraceutique & santé",
    href: "/dossiers/nutraceutique",
    title: "Atlas Nutraceutique : la chaîne de valeur, les preuves et les dépendances d'une industrie",
    standfirst:
      "Où sont produits les ingrédients des compléments vendus en France, qui capte la marge, qui contrôle les entreprises, ce que démontrent les grands essais : un dossier interactif en huit chapitres, avec onze articles complets, une étude de cas Nutripure / Nutri&Co et un simulateur de marges.",
    meta: "Corpus arrêté au 9 novembre 2026 · 8 chapitres · 11 articles",
    badge: "Simulateur de marges",
    photo: "nutraceutique",
    scene: "nutra",
    kpis: [
      { value: "> 3 Md€", label: "de ventes de compléments alimentaires en France en 2025, selon SYNADIET" },
      { value: "55 %", label: "de ces ventes réalisées en pharmacie" },
      { value: "100 %", label: "de dépendance de l'UE aux importations de vitamines C, B9 et K3 (FEFAC, 2023)" },
    ],
    chapters: ["Marché", "Origines", "Valeur", "Capital", "Preuves", "Vigilance", "Règles", "Horizon 2035"],
    // Couverture dessinée en code : ventes par circuit, reprises du chapitre 01 de l'Atlas (SYNADIET, 2025).
    cover: {
      kind: "bars",
      caption: "Compléments alimentaires en France, 2025",
      legend: ["Part des ventes par circuit", "évolution sur un an"],
      label:
        "Ventes de compléments alimentaires en France en 2025 par circuit : pharmacie 55 %, en ligne 11 %, vente directe 10 %, magasins bio 8 %, grande distribution 6 %, nutrition spécialisée 6 %, parapharmacie 5 %",
      highlight: "55 %",
      note: "Parts arrondies, total 101 % · SYNADIET",
      bars: [
        { label: "Pharmacie", share: 55, evo: "+ 3,7 %", highlight: true },
        { label: "En ligne", share: 11, evo: "+ 5 %" },
        { label: "Vente directe", share: 10, evo: "n. c." },
        { label: "Magasins bio", share: 8, evo: "− 3 %" },
        { label: "Grande distribution", share: 6, evo: "− 3,9 %" },
        { label: "Nutrition spécialisée", share: 6, evo: "+ 4 %" },
        { label: "Parapharmacie", share: 5, evo: "n. c." },
      ],
    },
  },
  {
    // Dossier assemblé par scripts/build-assurance.mjs (npm run assurance) depuis contenu/assurance/.
    block: "Assurance & épargne",
    href: "/dossiers/assurance",
    title: "L'assurance en France : poids, règles et risques",
    standfirst:
      "Inversion du cycle, placements, acteurs, réassurance et CatNat, Solvabilité II, RBC et IFRS 17, détenteurs de l'assurance-vie, comparaison France, Allemagne, États-Unis, perspectives : sept articles et vingt-six figures, où chaque chiffre ouvre sa source primaire.",
    meta: `Millésime ${AS_REF.meta.millesime} · 7 articles · 26 figures · conçu avec Claude`,
    badge: "26 figures",
    scene: "mesh",
    kpis: [
      { value: asFmt(asVal("fr.prudentiel.scr_ratio"), "%"), label: "de taux de couverture du SCR pour le marché français fin 2025, selon l'ACPR" },
      { value: asFmt(asVal("fr.placements.fa_total"), "Md€"), label: "de placements gérés par les assureurs fin 2025, selon France Assureurs" },
      { value: asFmt(asVal("fr.vie.collecte_nette_acpr"), "Md€"), label: "de collecte nette en assurance-vie en 2025, au plus haut de la série de l'ACPR" },
    ],
    chapters: ["Poids économique", "Acteurs & distribution", "Réassurance", "Règles prudentielles", "Épargnants", "Comparaison internationale", "Perspectives"],
    // Couverture dessinée en code : allocation des placements après transparisation (figure de l'article 1).
    cover: {
      kind: "bars",
      caption: "Placements des assureurs après transparisation",
      legend: ["Part fin 2025", "fin 2024"],
      label: `Allocation des placements des assureurs français après transparisation, fin 2025 : ${AS_ALLOC.map((b) => `${b.label.replace(/^(\p{Lu})(?!\p{Lu})/u, (c) => c.toLowerCase())} ${b.shareLabel} %`).join(", ")}`,
      highlight: asFmt(asVal("fr.placements.alloc.obligations_total"), "%"),
      note: `Obligations : ${asFmt(asVal("fr.placements.alloc.obligations_total"), "%")} des placements · Banque de France, Bulletin n°266/3`,
      bars: AS_ALLOC,
    },
  },
  {
    // Dossier assemblé par scripts/build-espace.mjs (npm run espace) depuis data/ et engine/espace/.
    block: "Espace & puissance",
    href: "/dossiers/espace",
    title: ESPACE.titre,
    standfirst: ESPACE.standfirst,
    meta: ESPACE.meta,
    badge: ESPACE.badge,
    kpis: ESPACE.kpis,
    chapters: ESPACE.chapitres,
    cover: { kind: "coupe", ...ESPACE.couverture },
  },
];

const WORDS_PER_MINUTE = 230;

const slugify = (name) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\(\d+\)/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const escapeHtml = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const textOf = (html) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

// Barre affichée en haut de chaque note, à l'écran seulement.
const BAR_STYLE = `<style id="lf-bar">
@media screen {
  body { padding-top: calc(14mm + 48px) !important; }
  .lf-bar { position: fixed; inset: 0 0 auto; z-index: 50; display: flex; align-items: center; justify-content: space-between; gap: 1rem;
    height: 48px; padding: 0 clamp(12px, 3vw, 28px); background: #0b0c0e; color: #f4f1ea; font: 500 12px/1 Inter, system-ui, sans-serif; letter-spacing: .08em; }
  .lf-bar a, .lf-bar button { color: inherit; text-decoration: none; font: inherit; letter-spacing: inherit; background: none; border: 0; cursor: pointer; padding: 8px 0; }
  .lf-bar a:hover, .lf-bar button:hover { color: #e2c27d; }
  .lf-bar a:focus-visible, .lf-bar button:focus-visible { outline: 2px solid #e2c27d; outline-offset: 2px; }
  .lf-bar .lf-name { color: rgba(244, 241, 234, .55); text-transform: uppercase; font-size: 11px; letter-spacing: .2em; }
  .lf-bar .lf-tools { display: flex; align-items: center; gap: clamp(14px, 2.5vw, 24px); }
  .lf-bar .lang-switch { display: flex; align-items: center; gap: 6px; color: rgba(244, 241, 234, .55); font-size: 11px; letter-spacing: .2em; }
  .lf-bar .lang-switch a { color: rgba(244, 241, 234, .55); }
  .lf-bar .lang-switch a[aria-current], .lf-bar .lang-switch a:hover { color: #f4f1ea; }
  .sources a { text-decoration: underline; text-decoration-color: rgba(22, 32, 44, .35); text-underline-offset: 2px; }
  @media (max-width: 700px) { body { padding-top: 64px !important; } .lf-bar .lf-name { display: none; } }
}
@media print { .lf-bar { display: none !important; } }
</style>`;
// Versions française et anglaise d'une page (l'anglaise est générée par npm run en).
const alternates = (fr) =>
  `<link rel="alternate" hreflang="fr" href="${SITE_URL}${fr}">
<link rel="alternate" hreflang="en" href="${SITE_URL}/en${fr}">
<link rel="alternate" hreflang="x-default" href="${SITE_URL}${fr}">
<script src="/assets/js/lang.js"></script>`;

const langSwitch = (fr, indent = "") =>
  [
    `<nav class="lang-switch" aria-label="Langue">`,
    `  <a href="${fr}" hreflang="fr" lang="fr" translate="no" aria-label="Français" aria-current="page">FR</a>`,
    `  <span class="lang-switch__sep" aria-hidden="true">/</span>`,
    `  <a href="/en${fr}" hreflang="en" lang="en" translate="no" aria-label="English">EN</a>`,
    `</nav>`,
  ].join(`\n${indent}`);

const barHtml = (fr) => `<nav class="lf-bar" aria-label="Navigation">
<a href="/publications">← Publications</a>
<span class="lf-name">${AUTHOR} · Lignes de force</span>
<span class="lf-tools">
${langSwitch(fr)}
<button type="button" onclick="window.print()">Enregistrer en PDF</button>
</span>
</nav>`;

// Édition écran (en-tête sombre, sommaire, progression…) : /assets/css/note.css et /assets/js/note.js.
// L'en-tête de la note (du bandeau .mast à la ligne .byline) est regroupé pour pouvoir le styler.
const SCREEN_EDITION = `<link rel="stylesheet" href="/assets/css/note.css">
<script src="/assets/js/note.js" defer></script>`;

function withBar(html, slug) {
  const fr = `/publications/${slug}`;
  return html
    .replace(/<\/head>/i, `${alternates(fr)}\n${BAR_STYLE}\n${SCREEN_EDITION}</head>`)
    .replace(/<body([^>]*)>/i, `<body$1>${barHtml(fr)}\n<div class="lf-page"><main class="lf-note">`)
    .replace(/<\/body>/i, `</main></div>\n</body>`)
    .replace(/(<div class="mast">[\s\S]*?<div class="byline">[\s\S]*?<\/div>)/, `<header class="lf-hero">$1</header>`);
}

function readHtmlNote(file, html) {
  const num = file.match(/^(\d{2})_/)[1];
  const pick = (re) => (html.match(re)?.[1] ?? "").trim();
  const issue = textOf(pick(/<div class="issue">([\s\S]*?)<\/div>/));
  const issueTitle = textOf(pick(/<div class="issue"><b>([\s\S]*?)<\/b>/));
  const slug = slugify(path.parse(file).name);
  return {
    num,
    slug,
    title: textOf(pick(/<title>([\s\S]*?)<\/title>/)),
    block: issueTitle.split("·")[0].trim(),
    kicker: textOf(pick(/<div class="kicker">([\s\S]*?)<\/div>/)),
    standfirst: textOf(pick(/<p class="standfirst">([\s\S]*?)<\/p>/)),
    date: issue.replace(issueTitle, "").trim(),
    reading: (textOf(pick(/<div class="byline">([\s\S]*?)<\/div>/)).match(/Lecture\s*:\s*([^A-ZÀ-Ý]+min)/) ?? [])[1]?.trim() ?? "",
    page: withBar(html, slug),
  };
}

function readMarkdownNote(file, md, css) {
  const num = file.match(/Article_(\d{2})/i)[1];
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const title = lines.find((l) => l.startsWith("# ")).slice(2).trim();
  const blockLine = lines.find((l) => /^\*\*Bloc/.test(l)) ?? "";
  const block = (blockLine.match(/—\s*([^·*]+)/)?.[1] ?? "").trim();
  const metaLine = lines.find((l) => /^\*Analyse arrêtée/.test(l)) ?? "";
  const date = (metaLine.match(/arrêtée au ([^·*]+)/)?.[1] ?? "").trim();
  const reading = metaLine.match(/(\d+)\s*minutes?/) ? `${metaLine.match(/(\d+)\s*minutes?/)[1]} min` : "";

  // Chapeau : premier paragraphe entièrement en gras après l'en-tête.
  const startIdx = lines.findIndex((l, i) => i > lines.indexOf(metaLine) && /^\*\*[^*].*\*\*$/.test(l.trim()));
  const standfirst = lines[startIdx].trim().replace(/^\*\*|\*\*$/g, "");
  const rest = lines.slice(startIdx + 1).join("\n");
  const [bodyMd, sourcesMd = ""] = rest.split(/\n-{3,}\n+## Sources[^\n]*\n/);

  let h2 = 0;
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const inner = this.parser.parseInline(tokens);
    if (depth === 2) {
      h2 += 1;
      return `<h2><span class="n">${String(h2).padStart(2, "0")}</span>${inner}</h2>`;
    }
    return `<h${depth}>${inner}</h${depth}>`;
  };
  renderer.table = function (token) {
    return marked.Renderer.prototype.table.call(this, token).replace("<table>", '<table class="data nobreak">');
  };
  const body = marked.parse(bodyMd, { renderer });

  const srcTokens = marked.lexer(sourcesMd);
  const list = srcTokens.filter((t) => t.type === "list").map((t) => marked.parser([t])).join("");
  const notes = srcTokens.filter((t) => t.type === "paragraph").map((t) => `<p class="method">${marked.parseInline(t.text)}</p>`).join("");

  const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="author" content="${AUTHOR}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Source+Serif+4:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet">
<style>${css}</style></head><body>
<div class="mast"><div class="brand">LIGNES <span>DE</span> FORCE<small>Notes d'analyse géopolitique &amp; géoéconomique</small></div><div class="issue"><b>${escapeHtml(block)} · Note n°${Number(num)}</b><br>${escapeHtml(date)}</div></div>
<div class="kicker">${escapeHtml(block)}</div>
<h1>${escapeHtml(title)}</h1>
<p class="standfirst">${marked.parseInline(standfirst)}</p>
<div class="byline"><span>Par <b>${AUTHOR}</b></span>${reading ? `<span>Lecture : ${reading}</span>` : ""}<span>Données arrêtées au ${escapeHtml(date)}</span></div>
${body}
${list || notes ? `<div class="sources"><h3>Sources et repères</h3>${list}${notes}</div>` : ""}
<div class="disclaimer">${DISCLAIMER}</div>
</body></html>`;

  const slug = `${num}-${slugify(file.replace(/^.*Article_\d{2}_/i, "").replace(/\.md$/i, ""))}`;
  return { num, slug, title, block, kicker: block, standfirst: textOf(marked.parseInline(standfirst)), date, reading, page: withBar(page, slug) };
}

// Mise en page propre aux séries : schémas en texte, encadrés, navigation entre articles (écran seulement).
const SERIES_STYLE = `<style id="lf-serie">
.schema{margin:10pt 0 13pt;break-inside:avoid}
.schema__art{white-space:pre;overflow-x:auto;font-family:var(--mono);font-size:7.3pt;line-height:1.45;color:var(--ink);background:var(--tint-2);border:.6pt solid var(--rule);border-left:2.4pt solid var(--data);padding:9pt 11pt}
.sources table.data{font-size:7pt}
@media screen {
  .serie-nav{margin-top:22pt;border-top:2.2pt solid var(--navy);padding-top:10pt;font-family:var(--sans)}
  .serie-nav__label{font-size:7.6pt;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--accent);margin:0 0 8pt;text-align:left}
  .serie-nav__pn{display:grid;grid-template-columns:1fr 1fr;gap:9pt;margin-bottom:10pt}
  .serie-nav__pn a{display:block;border:.6pt solid var(--rule);padding:8pt 10pt;transition:border-color .2s,background-color .2s}
  .serie-nav__pn a:hover{border-color:var(--navy);background:var(--tint-2)}
  .serie-nav__pn a:focus-visible,.serie-nav__list a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  .serie-nav__pn span{display:block;font-size:7pt;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
  .serie-nav__pn b{display:block;font-family:var(--serif);font-size:10.5pt;line-height:1.3;color:var(--navy);margin-top:3pt}
  .serie-nav__next{grid-column:2;text-align:right}
  .serie-nav__list{margin:0;padding-left:16pt;font-size:8pt;line-height:1.55;color:var(--ink-2)}
  .serie-nav__list a:hover{color:var(--accent)}
  .serie-nav__list a[aria-current]{color:var(--navy);font-weight:600}
}
@media screen and (max-width:700px){.serie-nav__pn{grid-template-columns:1fr}.serie-nav__next{grid-column:1;text-align:left}}
@media print{.serie-nav{display:none}}
</style>`;

/** Lit un article de série (« Article 3 — Titre.md ») : en-tête, chapô, sections, bibliographie. */
function readSeriesArticle(serie, file, md) {
  const text = md.replace(/\r\n/g, "\n").trim();
  const title = (text.match(/^# (.+)$/m)?.[1] ?? "").trim();
  const head = text.match(/Article\s+(\d+)\s+sur\s+(\d+)[^\n]*/i);
  const date = (head?.[0].match(/\bau\s+(\d{1,2}(?:er)?\s+[^\s.]+\s+\d{4})/)?.[1] ?? "").trim();
  const sections = text
    .split(/\n(?=## )/)
    .slice(1)
    .map((part) => {
      const [heading, ...body] = part.split("\n");
      return { title: heading.replace(/^##\s+/, "").trim(), md: body.join("\n").trim() };
    });
  const chapo = sections.find((s) => /^chap[ôo]/i.test(s.title));
  const biblio = sections.find((s) => /^bibliographie/i.test(s.title));
  const index = Number(head?.[1]);
  if (!title || !index || !date || !chapo) throw new Error(`Article de série incomplet (titre, numéro, date ou chapô) : ${file}`);

  const num = String(serie.firstNum + index - 1).padStart(2, "0");
  const words = text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  const name = file.replace(/^Article\s+\d+\s*[—–-]\s*/i, "").replace(/\.md$/i, "");
  return {
    num,
    slug: `${num}-${slugify(name)}`,
    title,
    block: serie.block,
    kicker: `Article ${index} sur ${head[2]}`,
    serie,
    index,
    total: Number(head[2]),
    date,
    reading: `${Math.max(1, Math.round(words / WORDS_PER_MINUTE))} min`,
    chapoMd: chapo.md,
    standfirst: textOf(marked.parseInline(chapo.md)),
    sections: sections.filter((s) => s !== chapo && s !== biblio),
    biblioMd: biblio?.md ?? "",
  };
}

/** Page d'un article de série, avec la mise en page des notes et la navigation dans la série. */
function seriesPage(a, siblings, css) {
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const inner = this.parser.parseInline(tokens);
    return depth === 3 ? `<h3 class="sub">${inner}</h3>` : `<h${depth}>${inner}</h${depth}>`;
  };
  renderer.table = function (token) {
    return marked.Renderer.prototype.table.call(this, token).replace("<table>", '<table class="data">');
  };
  // Les schémas en texte restent alignés, mais dans un bloc traduisible (un <pre> ne l'est pas).
  renderer.code = ({ text }) => `<figure class="schema"><div class="schema__art">${escapeHtml(text)}</div></figure>`;

  let h2 = 0;
  const body = a.sections
    .map((s) => {
      const html = marked.parse(s.md, { renderer });
      if (/^encadr[ée]/i.test(s.title)) {
        const t = s.title.replace(/^encadr[ée]\s*(?:[—–:-]\s*)?/i, "");
        return `<div class="encadre"><div class="tag">Encadré</div>${t ? `<h4>${marked.parseInline(t)}</h4>` : ""}${html}</div>`;
      }
      h2 += 1;
      return `<h2><span class="n">${String(h2).padStart(2, "0")}</span>${marked.parseInline(s.title)}</h2>\n${html}`;
    })
    .join("\n");
  const biblio = a.biblioMd ? `<div class="sources"><h3>Bibliographie commentée</h3>${marked.parse(a.biblioMd, { renderer })}</div>` : "";

  const i = siblings.indexOf(a);
  const step = (n, cls, label) => `<a class="${cls}" href="/publications/${n.slug}"><span>${label}</span><b>${escapeHtml(n.title)}</b></a>`;
  const nav = `<nav class="serie-nav" aria-label="Série « ${escapeHtml(a.serie.name)} »">
<p class="serie-nav__label">Série « ${escapeHtml(a.serie.name)} » · Article ${a.index} sur ${a.total}</p>
<div class="serie-nav__pn">${siblings[i - 1] ? step(siblings[i - 1], "serie-nav__prev", "← Article précédent") : ""}${siblings[i + 1] ? step(siblings[i + 1], "serie-nav__next", "Article suivant →") : ""}</div>
<ol class="serie-nav__list">${siblings.map((n) => `<li><a href="/publications/${n.slug}"${n === a ? ' aria-current="page"' : ""}>${escapeHtml(n.title)}</a></li>`).join("")}</ol>
</nav>`;

  const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(a.title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="author" content="${AUTHOR}">
<meta name="description" content="${escapeHtml(a.standfirst)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Source+Serif+4:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet">
<style>${css}</style>
${SERIES_STYLE}</head><body>
<div class="mast"><div class="brand">LIGNES <span>DE</span> FORCE<small>Série « ${escapeHtml(a.serie.name)} »</small></div><div class="issue"><b>${escapeHtml(a.block)} · Note n°${Number(a.num)}</b><br>${escapeHtml(a.date)}</div></div>
<div class="kicker">${escapeHtml(a.block)} · Article ${a.index} sur ${a.total}</div>
<h1>${escapeHtml(a.title)}</h1>
<p class="standfirst">${marked.parseInline(a.chapoMd)}</p>
<div class="byline"><span>Par <b>${AUTHOR}</b></span><span>Lecture : ${a.reading}</span><span>État des connaissances au ${escapeHtml(a.date)}</span></div>
${body}
${biblio}
${nav}
<div class="disclaimer">${DISCLAIMER}</div>
</body></html>`;
  return withBar(page, a.slug);
}

// Séries vidéo : lues dans data/videos/*.json (même source que leur page, écrite par scripts/videos.mjs).
const VIDEOS = loadSeries();

const ARROW = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>`;
const PDF_ICON = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13.5h10"/></svg>`;

// Chapeaux affichés sur la page /publications pour les notes Markdown, qui n'en portent pas
// dans leur source (leur page reprend seulement le nom du bloc).
const KICKERS = {
  "04": "Sanctions · Dollar & Chine",
  "05": "Capital public · Industrie stratégique",
  "06": "Dépendances · Souveraineté",
};

const count = (n, one, many) => `${n} ${n > 1 ? many : one}`;
const noteMeta = (n) => `${escapeHtml(n.date)}${n.reading ? ` · ${escapeHtml(n.reading)} de lecture` : ""}`;

/**
 * Une série sur la page /publications : à gauche son manifeste (nom, thème, date, parcours
 * numéroté), qui reste à l'écran pendant le défilement ; à droite ses articles en index de revue.
 */
function serieBlock(serie, list, intro) {
  const theme = slugify(serie.block);
  return `        <article class="serie" data-theme="${theme}" aria-labelledby="serie-${theme}">
          <div class="serie__aside" data-reveal>
            <p class="serie__label">Série en ${list[0].total} articles</p>
            <h3 id="serie-${theme}" class="serie__name">« ${escapeHtml(serie.name)} »</h3>
            <p class="serie__theme">${escapeHtml(serie.block)}</p>
            ${intro ? `<p class="serie__manifesto">${escapeHtml(intro)}</p>` : ""}
            <p class="serie__state">État des connaissances au ${escapeHtml(list[0].date)}</p>
            <ol class="stepper" aria-label="Articles de la série">${list
              .map((n) => `<li><a href="/publications/${n.slug}" data-step="${n.num}" aria-label="Article ${n.index} : ${escapeHtml(n.title)}">${n.index}</a></li>`)
              .join("")}</ol>
            <a class="cta" href="/publications/${list[0].slug}">Commencer la série ${ARROW}</a>
          </div>
          <ol class="index" role="list">
${list
  .map(
    (n) => `            <li class="index__row" data-item data-num="${n.num}" data-reveal>
              <a class="index__link" href="/publications/${n.slug}">
                <span class="index__num">${n.num}</span>
                <span class="index__main">
                  <span class="index__kicker">${escapeHtml(n.kicker)}</span>
                  <span class="index__title">${escapeHtml(n.title)}</span>
                  <span class="index__standfirst">${escapeHtml(n.standfirst)}</span>
                  <span class="index__meta">${noteMeta(n)}</span>
                </span>
                <span class="index__go"><span class="slash" aria-hidden="true"></span><span class="index__cta">Lire l'article ${ARROW}</span></span>
              </a>
            </li>`,
  )
  .join("\n")}
          </ol>
        </article>`;
}

/** Couverture d'un dossier : fourchette min–max sur une échelle logarithmique, dessinée en SVG. */
function coverSvg({ caption, label, highlight, points }) {
  const [x0, x1, top, bottom] = [64, 556, 92, 318];
  const values = points.flatMap((p) => [p.min, p.max]);
  const lo = Math.floor(Math.log10(Math.min(...values)));
  const hi = Math.ceil(Math.log10(Math.max(...values)));
  const first = points[0].year;
  const last = points[points.length - 1].year;
  const X = (year) => x0 + ((year - first) / (last - first)) * (x1 - x0);
  const Y = (v) => bottom - ((Math.log10(v) - lo) / (hi - lo)) * (bottom - top);
  const f = (n) => n.toFixed(1);
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => 10 ** (lo + i)).filter((v) => v >= 1);
  const band = [...points.map((p) => `${f(X(p.year))},${f(Y(p.max))}`), ...[...points].reverse().map((p) => `${f(X(p.year))},${f(Y(p.min))}`)].join(" ");
  const line = points.map((p, i) => `${i ? "L" : "M"}${f(X(p.year))} ${f(Y(p.max))}`).join(" ");
  const end = points[points.length - 1];
  return `<svg class="cover" viewBox="0 0 600 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(label)}">
              <defs><linearGradient id="cover-band" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e2c27d" stop-opacity=".34"/><stop offset="1" stop-color="#e2c27d" stop-opacity=".03"/></linearGradient></defs>
              <text class="cover__cap" x="${x0}" y="52">${escapeHtml(caption)}</text>
              <g class="cover__grid">${ticks.map((v) => `<line x1="${x0}" x2="${x1}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text x="${x0 - 12}" y="${f(Y(v) + 4)}" text-anchor="end">${fmt(v)}</text>`).join("")}</g>
              <polygon class="cover__band" points="${band}"/>
              <path class="cover__line" d="${line}" pathLength="1"/>
              ${points.map((p) => `<circle class="cover__dot" cx="${f(X(p.year))}" cy="${f(Y(p.max))}" r="4.5"/>`).join("")}
              <circle class="cover__pulse" cx="${f(X(end.year))}" cy="${f(Y(end.max))}" r="4.5"/>
              <g class="cover__years">${points.map((p) => `<text x="${f(X(p.year))}" y="350" text-anchor="middle">${p.year}</text>`).join("")}</g>
              <text class="cover__big" x="${f(X(end.year))}" y="${f(Y(end.max) - 18)}" text-anchor="end">${escapeHtml(highlight)}</text>
            </svg>`;
}

/**
 * Couverture d'un dossier : frise de jalons sur plusieurs lignes (une par institution), dessinée en SVG.
 * Les années sont des bandes : un repère « fin 2030 » se place sur la limite entre 2030 et 2031.
 */
function timelineSvg({ caption, legend, label, highlight, from, years, lanes }) {
  const [x0, x1] = [56, 556];
  const laneY = (i) => 156 + i * 70;
  const top = laneY(0) - 38;
  const bottom = laneY(lanes.length - 1) + 30;
  const X = (pos) => x0 + (pos / years) * (x1 - x0);
  const f = (n) => n.toFixed(1);
  const marker = (e, x, y) =>
    e.type === "norme"
      ? `<rect class="cover__mark" x="${f(x - 4.5)}" y="${f(y - 4.5)}" width="9" height="9"/>`
      : `<circle class="${e.type === "publication" ? "cover__mark" : "cover__dot"}" cx="${f(x)}" cy="${f(y)}" r="4.5"/>`;
  const hl = lanes.flatMap((l, i) => l.events.filter((e) => e.highlight).map((e) => ({ x: X(e.pos), y: laneY(i) })))[0];
  const bands = Array.from({ length: years + 1 }, (_, i) => i);
  return `<svg class="cover" viewBox="0 0 600 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(label)}">
              <text class="cover__cap" x="${x0}" y="52">${escapeHtml(caption)}</text>
              <text class="cover__legend" x="${x0}" y="74">${legend.map((l, i) => `<tspan${i ? ' dx="16"' : ""}>${escapeHtml(l)}</tspan>`).join("")}</text>
              <g class="cover__grid">${bands.map((i) => `<line x1="${f(X(i))}" x2="${f(X(i))}" y1="${top}" y2="${bottom}"/>`).join("")}${lanes.map((_, i) => `<line x1="${x0}" x2="${x1}" y1="${laneY(i)}" y2="${laneY(i)}"/>`).join("")}</g>
              <g class="cover__years">${bands
                .slice(0, -1)
                .filter((i) => i % 2 === 0)
                .map((i) => `<text x="${f(X(i + 0.5))}" y="350" text-anchor="middle">${from + i}</text>`)
                .join("")}</g>
              ${lanes
                .map((lane, i) => {
                  const y = laneY(i);
                  const xs = lane.events.map((e) => X(e.pos));
                  return [
                    `<text class="cover__lane" x="${x0}" y="${y - 16}">${escapeHtml(lane.name)}</text>`,
                    `<path class="cover__line" d="M${f(Math.min(...xs))} ${y} H${f(Math.max(...xs))}" pathLength="1"/>`,
                    ...lane.events.map((e) => marker(e, X(e.pos), y)),
                    ...lane.events
                      .filter((e) => !e.highlight)
                      .map((e) => `<text class="cover__date" x="${f(X(e.pos))}" y="${y + 22}" text-anchor="middle">${escapeHtml(e.label)}</text>`),
                  ].join("");
                })
                .join("\n              ")}
              ${hl ? `<circle class="cover__pulse" cx="${f(hl.x)}" cy="${hl.y}" r="4.5"/>\n              <text class="cover__big" x="${x1}" y="${hl.y - 24}" text-anchor="end">${escapeHtml(highlight)}</text>` : ""}
            </svg>`;
}

/** Couverture d'un dossier : barres horizontales de parts (en %), la barre mise en avant en or. */
function barsSvg({ caption, legend, label, highlight, note, bars }) {
  // Colonnes : libellé (x0), barre (xBar), part au bout de la barre, évolution alignée à droite (xEnd).
  const [x0, xBar, xEnd] = [56, 246, 556];
  const max = Math.max(...bars.map((b) => b.share));
  const width = (share) => (share / max) * (xEnd - 116 - xBar);
  const rowY = (i) => 112 + i * 30;
  const f = (n) => n.toFixed(1);
  return `<svg class="cover" viewBox="0 0 600 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(label)}">
              <text class="cover__cap" x="${x0}" y="52">${escapeHtml(caption)}</text>
              <text class="cover__legend" x="${x0}" y="74">${legend.map((l, i) => `<tspan${i ? ' dx="16"' : ""}>${escapeHtml(l)}</tspan>`).join("")}</text>
              <text class="cover__big" x="${xEnd}" y="70" text-anchor="end">${escapeHtml(highlight)}</text>
              ${bars
                .map((b, i) => {
                  const y = rowY(i);
                  return [
                    `<text class="cover__lane" x="${x0}" y="${y + 4}">${escapeHtml(b.label)}</text>`,
                    `<rect class="cover__bar${b.highlight ? " cover__bar--hl" : ""}" style="--i:${i}" x="${xBar}" y="${y - 8}" width="${f(width(b.share))}" height="14"/>`,
                    `<text class="cover__value" x="${f(xBar + width(b.share) + 8)}" y="${y + 4}">${b.shareLabel ?? b.share} %</text>`,
                    `<text class="cover__date" x="${xEnd}" y="${y + 4}" text-anchor="end">${escapeHtml(b.evo)}</text>`,
                  ].join("");
                })
                .join("\n              ")}
              <text class="cover__note" x="${x0}" y="${rowY(bars.length) + 14}">${escapeHtml(note)}</text>
            </svg>`;
}

/**
 * Couverture d'un dossier : coupe verticale en échelle logarithmique, du sol aux points de Lagrange.
 * Les positions (0 à 1) sont calculées par engine/espace/carte.ts ; ici, seulement le dessin.
 * Repères : une règle par altitude clé (la ligne de Kármán en pointillé), régimes LEO, MEO et GEO en barres.
 */
function coupeSvg({ caption, legende, label, highlight, note, reperes, barres }) {
  const [x0, xAxe, x1, xNom] = [56, 116, 556, 236];
  const [top, bottom] = [104, 322];
  const Y = (p) => bottom - p * (bottom - top);
  const xBarre = (i) => 152 + i * 28;
  const f = (n) => n.toFixed(1);
  const [sol, karman, geo, ...hauts] = reperes;
  const rows = reperes.slice(1);
  return `<svg class="cover" viewBox="0 0 600 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(label)}">
              <text class="cover__cap" x="${x0}" y="52">${escapeHtml(caption)}</text>
              <text class="cover__legend" x="${x0}" y="74">${legende.map((l, i) => `<tspan${i ? ' dx="16"' : ""}>${escapeHtml(l)}</tspan>`).join("")}</text>
              <g class="cover__grid">
                <line class="cover__axis" x1="${xAxe}" x2="${xAxe}" y1="${top}" y2="${bottom}"/>
                ${reperes.map((r, i) => `<line${r === karman ? ' class="cover__karman"' : ""} x1="${xAxe}" x2="${x1}" y1="${f(Y(r.position))}" y2="${f(Y(r.position))}"/><text x="${xAxe - 12}" y="${f(Y(r.position) + 4)}" text-anchor="end">${escapeHtml(r.valeur)}</text>`).join("\n                ")}
              </g>
              ${barres
                .map((b, i) => `<path class="cover__line" style="--i:${i}" d="M${xBarre(i)} ${f(Y(b.debut))} V${f(Math.min(Y(b.fin), Y(b.debut) - 2))}" pathLength="1"/>\n              <text class="cover__date" x="${xBarre(i)}" y="${f(Math.min(Y(b.fin), Y(b.debut) - 2) - 8)}" text-anchor="middle">${escapeHtml(b.nom)}</text>`)
                .join("\n              ")}
              <rect class="cover__mark" x="${xAxe - 4.5}" y="${f(Y(karman.position) - 4.5)}" width="9" height="9"/>
              ${[geo, ...hauts].map((r) => `<circle class="cover__dot" cx="${xAxe}" cy="${f(Y(r.position))}" r="4.5"/>`).join("\n              ")}
              <circle class="cover__pulse" cx="${xAxe}" cy="${f(Y(reperes[reperes.length - 1].position))}" r="4.5"/>
              <g class="cover__names">${rows.map((r) => `<text class="cover__lane" x="${xNom}" y="${f(Y(r.position) - 6)}">${escapeHtml(r.nom)}</text>`).join("")}</g>
              <text class="cover__big" x="${x1}" y="${f(Y(geo.position) + 34)}" text-anchor="end">${escapeHtml(highlight)}</text>
              <text class="cover__note" x="${x0}" y="358">${escapeHtml(note)}</text>
            </svg>`;
}

const COVERS = { timeline: timelineSvg, bars: barsSvg, range: coverSvg, coupe: coupeSvg };

// Photos de couverture des dossiers et leurs crédits : même source que la page /credits.
const DOSSIER_PHOTOS = JSON.parse(readFileSync(path.join(ROOT, "scripts", "photos-libres.json"), "utf8")).dossiers ?? [];

// Planches filaires des marges (écrans d'au moins 1400 px) : une scène par section lue, dessinée par
// /assets/js/publications-planches.js. Ici, seulement leurs légendes (gauche, droite).
const PLATES = [
  { scene: "globe", notes: ["Fig. 01 · Projection orthographique · graticule 30°", "Routes maritimes · arcs de grand cercle"] },
  { scene: "robot", notes: ["Fig. 02 · Actionneur harmonique · vue éclatée", "Articulation · coupe A–A · éch. 1:2"] },
  { scene: "quantum", notes: ["Fig. 03 · Cryostat à dilution · 50 K → 10 mK", "Sphère de Bloch · état |ψ⟩"] },
  { scene: "nutra", notes: ["Fig. 04 · Géométrie moléculaire · cycles C6", "Gélule · coupe longitudinale"] },
  { scene: "mesh", notes: ["Fig. 05 · Courbe des taux · maturité × temps", "Tenseur d'ordre 3 · treillis 3 × 3 × 3"] },
];

/**
 * Carte d'un dossier interactif (page autonome en français, d'où hreflang="fr") : couverture
 * dessinée en code, chiffres clés (kpis[lead] en grand), sommaire repliable.
 * Le premier dossier est en vedette, sur toute la largeur.
 */
function dossierCard(d, featured, intro) {
  const theme = slugify(d.block);
  const lead = d.lead ?? 0;
  const photo = DOSSIER_PHOTOS.find((p) => p.slug === d.photo);
  if (d.photo && !photo) throw new Error(`Photo « ${d.photo} » absente du groupe « dossiers » de scripts/photos-libres.json.`);
  const cover = COVERS[d.cover.kind ?? "range"](d.cover).replace(/\n {12}/g, "\n                ");
  const media = photo
    ? `<div class="dossier__media dossier__media--photo">
              <a class="dossier__cover" href="${d.href}" hreflang="fr" tabindex="-1" aria-hidden="true">
                <img class="dossier__photo" src="/images/dossiers/${photo.slug}.webp" alt="" loading="lazy" decoding="async"${photo.focus ? ` style="object-position:${photo.focus}"` : ""}>
                ${cover}
              </a>
              <div class="dossier__view" role="group" aria-label="Couverture du dossier"><button type="button" data-view="photo" aria-pressed="true">Aperçu</button><button type="button" data-view="data" aria-pressed="false">Données</button></div>
              <p class="dossier__credit"><span>${escapeHtml(d.photoLabel ?? "Photo")}</span> <a href="/credits">${escapeHtml(photo.credit)}</a></p>
            </div>`
    : `<div class="dossier__media">
              <a class="dossier__cover" href="${d.href}" hreflang="fr" tabindex="-1" aria-hidden="true">
                ${cover}
              </a>
            </div>`;
  return `          <article class="dossier${featured ? " dossier--vedette" : ""} spot" data-theme="${theme}" data-item data-reveal${d.scene ? ` data-scene="${d.scene}" data-rail="${theme}"` : ""} aria-labelledby="dossier-${theme}">
            ${media}
            <div class="dossier__intro">
              <p class="dossier__flags"><span class="flag flag--live">Dossier interactif</span>${d.badge ? `<span class="flag">${escapeHtml(d.badge)}</span>` : ""}</p>
              <p class="dossier__theme"><b>${escapeHtml(d.block)}</b>${intro ? `<span>${escapeHtml(intro)}</span>` : ""}</p>
              <h3 id="dossier-${theme}" class="dossier__title"><a href="${d.href}" hreflang="fr">${escapeHtml(d.title)}</a></h3>
              <p class="dossier__standfirst">${escapeHtml(d.standfirst)}</p>
            </div>
            <ul class="kpis" role="list">${d.kpis
              .map((k, i) => `<li class="kpi${i === lead ? " kpi--lead" : ""}"><b${k.static ? "" : " data-count"}>${escapeHtml(k.value)}</b><span>${escapeHtml(k.label)}</span></li>`)
              .join("")}</ul>
            <div class="dossier__foot">
              <details class="toc"${featured ? " open" : ""}>
                <summary><span>Sommaire</span><b>${String(d.chapters.length).padStart(2, "0")}</b></summary>
                <ol aria-label="Chapitres du dossier">${d.chapters.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ol>
              </details>
              <p class="dossier__meta">${escapeHtml(d.meta)}</p>
              <a class="cta" href="${d.href}" hreflang="fr">Explorer le dossier ${ARROW}</a>
            </div>
          </article>`;
}

/**
 * Carte compacte d'une série vidéo : texte à gauche, épisodes (vignette, titre, durée) à droite.
 * Chaque épisode compte comme une publication dans les filtres (data-item), comme les articles d'une série.
 */
function videoCard(v, intro) {
  const theme = slugify(v.block);
  return `          <article class="vserie spot" data-theme="${theme}" data-reveal aria-labelledby="video-${slugify(v.code)}">
            <div class="vserie__intro">
              <p class="dossier__flags"><span class="flag flag--live">Série vidéo</span><span class="flag">${v.episodes.length} épisodes · ${duree(v.total)}</span></p>
              <p class="dossier__theme"><b>${escapeHtml(v.block)}</b>${intro ? `<span>${escapeHtml(intro)}</span>` : ""}</p>
              <h3 id="video-${slugify(v.code)}" class="dossier__title"><a href="${v.href}">${escapeHtml(v.title)}</a></h3>
              <p class="dossier__standfirst">${escapeHtml(v.standfirst)}</p>
              <p class="vserie__foot"><a class="cta" href="${v.href}">Regarder la série ${ARROW}</a><span class="vserie__meta">Sous-titres et transcription · <a href="${v.dossier.href}" hreflang="fr">le dossier interactif</a></span></p>
            </div>
            <ol class="vserie__eps" aria-label="Épisodes">
${v.episodes
  .map(
    (ep) => `              <li data-item><a class="vserie__ep" href="${v.href}#${ep.id}">
                <span class="vserie__thumb"><img src="${ep.files.poster}" alt="" width="1280" height="720" loading="lazy" decoding="async"></span>
                <span class="vserie__num">Épisode ${ep.num}</span>
                <span class="vserie__title">${escapeHtml(ep.title)}</span>
                <span class="vserie__time">${duree(ep.duration)}</span>
              </a></li>`,
  )
  .join("\n")}
            </ol>
          </article>`;
}

/** Carte d'une note autonome, rangée sous son thème. */
function noteCard(n) {
  const kicker = n.kicker && n.kicker !== n.block ? n.kicker : KICKERS[n.num];
  return `            <li class="note spot" data-item data-reveal>
              <a class="note__link" href="/publications/${n.slug}">
                <span class="note__top"><span class="note__num">${n.num}</span><span class="flag">${escapeHtml(n.block)}</span></span>
                ${kicker ? `<span class="note__kicker">${escapeHtml(kicker)}</span>` : ""}
                <span class="note__title">${escapeHtml(n.title)}</span>
                <span class="note__standfirst">${escapeHtml(n.standfirst)}</span>
                <span class="note__meta">${noteMeta(n)}</span>
                <span class="note__foot"><span class="note__pdf">${PDF_ICON}<span>Téléchargeable en PDF</span></span><span class="note__cta">Lire la note ${ARROW}</span></span>
              </a>
            </li>`;
}

/**
 * Page /publications en trois strates, par ordre d'impact : dossiers interactifs, séries de fond,
 * notes d'analyse. La barre de filtres (format, thème) et les animations sont dans
 * /assets/js/publications.js ; sans JavaScript, tout le contenu reste affiché.
 */
function indexPage(notes) {
  const intro = (id) => BLOCKS.find((b) => b.id === id)?.intro ?? "";
  const order = [...BLOCKS.map((b) => b.id), ...notes.map((n) => n.block)].filter((id, i, all) => all.indexOf(id) === i);
  const byOrder = (a, b) => order.indexOf(a) - order.indexOf(b);

  const dossiers = [...DOSSIERS].sort((a, b) => byOrder(a.block, b.block));
  const series = SERIES.map((serie) => ({ serie, list: notes.filter((n) => n.serie === serie) }))
    .filter((s) => s.list.length)
    .sort((a, b) => byOrder(a.serie.block, b.serie.block));
  const standalone = notes.filter((n) => !n.serie);
  const groups = order.map((id) => ({ id, list: standalone.filter((n) => n.block === id) })).filter((g) => g.list.length);
  const videos = [...VIDEOS].sort((a, b) => byOrder(a.block, b.block));
  const themes = order.filter((id) => dossiers.some((d) => d.block === id) || videos.some((v) => v.block === id) || notes.some((n) => n.block === id));
  const articles = series.reduce((sum, s) => sum + s.list.length, 0);
  const episodes = videos.reduce((sum, v) => sum + v.episodes.length, 0);
  const total = dossiers.length + notes.length + episodes;

  const dossierWord = ["", "un", "deux", "trois", "quatre", "cinq"][DOSSIERS.length] ?? String(DOSSIERS.length);
  const dossierCount = `${dossierWord} dossier${DOSSIERS.length > 1 ? "s" : ""} interactif${DOSSIERS.length > 1 ? "s" : ""}`;

  const stat = (n, href, one, many) => `<li><a href="${href}"><b>${n}</b><span>${n > 1 ? many : one}</span></a></li>`;
  const tab = (id, label, n) => `<button type="button" class="tab" data-filter-format="${id}" aria-pressed="${id === "all"}"><span>${label}</span><sup>${n}</sup></button>`;
  const themeCount = (id) =>
    dossiers.filter((d) => d.block === id).length +
    videos.filter((v) => v.block === id).reduce((sum, v) => sum + v.episodes.length, 0) +
    notes.filter((n) => n.block === id).length;
  const themeRow = (id, i) =>
    `<li><button type="button" class="themes__item" data-filter-theme="${slugify(id)}" aria-pressed="false"><span class="themes__num">${String(i + 1).padStart(2, "0")}</span><span class="themes__name">${escapeHtml(id)}</span><span class="themes__count">${themeCount(id)}</span></button></li>`;
  const rail = (id, label) => `<span data-rail-label="${id}">${label}</span>`;
  const plates = (side) =>
    PLATES.map((p) => `<div class="plate" data-scene="${p.scene}"><div class="plate__fig"></div><p class="plate__note">${escapeHtml(p.notes[side])}</p></div>`).join("\n      ");
  const strate = (id, title, meta, body, scene) =>
    body
      ? `      <section class="strate" id="${id}" data-format="${id}"${scene ? ` data-scene="${scene}" data-rail="${id}"` : ""} aria-labelledby="titre-${id}">
        <header class="strate__head" data-reveal>
          <h2 id="titre-${id}" class="strate__title">${title}</h2>
          <p class="strate__meta">${meta}</p>
        </header>
${body}
      </section>`
      : "";

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Publications — Ludovic Labeaut</title>
  <meta name="description" content="Lignes de force : ${notes.length} notes d'analyse et ${dossierCount} de Ludovic Labeaut — géopolitique, géoéconomie, banques centrales, defense-tech, IA, robotique, quantique, nutraceutique, assurance et espace, sourcés et datés.">
  <meta name="theme-color" content="#0b0c0e">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  ${alternates("/publications").split("\n").join("\n  ")}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Inter:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="/assets/css/publications.css">
  <script>document.documentElement.classList.add("js");</script>
  <script src="/assets/js/publications.js" defer></script>
  <script src="/assets/js/publications-planches.js" defer></script>
</head>
<body>
  <a class="skip" href="#catalogue">Aller aux publications</a>
  <header class="top">
    <a class="top__back" href="/">← Projets</a>
    <span class="top__brand">Ludovic Labeaut</span>
    ${langSwitch("/publications", "    ")}
    <span class="top__progress" aria-hidden="true"></span>
  </header>
  <main>
    <section class="hero" data-scene="globe" data-rail="hero" aria-labelledby="titre">
      <div class="hero__text">
        <p class="hero__eyebrow" data-reveal>06 / 06 · Publications</p>
        <h1 id="titre" class="hero__title" data-reveal>Lignes de force</h1>
        <p class="hero__lede" data-reveal>Notes d'analyse, séries de fond, dossiers interactifs et séries vidéo : géopolitique, géoéconomie, banques centrales, defense-tech, IA, robotique, quantique, nutraceutique et espace. Chaque publication est sourcée et datée ; les notes se téléchargent en PDF.</p>
      </div>
      <figure class="hero__frame" data-reveal aria-hidden="true"><img src="/images/publications/bibliotheque.webp" alt="" width="2226" height="1600" decoding="async" fetchpriority="high"></figure>
      <ul class="hero__stats" role="list" data-reveal>
        ${[
          stat(dossiers.length, "#dossiers", "dossier interactif", "dossiers interactifs"),
          stat(series.length, "#series", "série de fond", "séries de fond"),
          stat(standalone.length, "#notes", "note sourcée", "notes sourcées"),
        ].join("\n        ")}
      </ul>
    </section>
    <div class="cmd-sentinel" aria-hidden="true"></div>
    <div class="cmd" role="region" aria-label="Filtres">
      <div class="cmd__inner">
        <div class="cmd__formats" role="group" aria-label="Filtrer par format">
          ${[
            tab("all", "Tout", total),
            tab("dossiers", "Dossiers", dossiers.length),
            ...(episodes ? [tab("videos", "Vidéos", episodes)] : []),
            tab("series", "Séries", articles),
            tab("notes", "Notes", standalone.length),
          ].join("\n          ")}
          <span class="cmd__rule" aria-hidden="true"></span>
        </div>
        <p class="cmd__count" role="status"><b data-total>${total}</b> <span data-many>publications</span><span data-one hidden>publication</span></p>
        <button type="button" class="cmd__reset" aria-label="Réinitialiser les filtres" hidden><span>Réinitialiser</span> ×</button>
        <button type="button" class="cmd__themes" aria-expanded="false" aria-controls="themes"><span>Thèmes</span><b data-theme-current></b><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></button>
      </div>
      <div class="themes" id="themes" hidden>
        <div class="themes__inner">
          <button type="button" class="themes__all" data-filter-theme="all" aria-pressed="true">Tous les thèmes</button>
          <ol class="themes__list">
            ${themes.map(themeRow).join("\n            ")}
          </ol>
        </div>
      </div>
    </div>
    <div class="catalogue" id="catalogue">
${[
  strate(
    "dossiers",
    "Dossiers interactifs",
    count(dossiers.length, "dossier", "dossiers"),
    dossiers.length ? `        <div class="bento">\n${dossiers.map((d, i) => dossierCard(d, i === 0, intro(d.block))).join("\n")}\n        </div>` : "",
  ),
  strate(
    "videos",
    "Séries vidéo",
    `${count(videos.length, "série", "séries")} · ${count(episodes, "épisode", "épisodes")}`,
    videos.map((v) => videoCard(v, intro(v.block))).join("\n"),
  ),
  strate(
    "series",
    "Séries de fond",
    `${count(series.length, "série", "séries")} · ${count(articles, "article", "articles")}`,
    series.map((s) => serieBlock(s.serie, s.list, intro(s.serie.block))).join("\n"),
    "mesh",
  ),
  strate(
    "notes",
    "Notes d'analyse",
    count(standalone.length, "note", "notes"),
    groups
      .map(
        (g) => `        <section class="theme" data-theme="${slugify(g.id)}" aria-labelledby="theme-${slugify(g.id)}">
          <header class="theme__head" data-reveal>
            <h3 id="theme-${slugify(g.id)}" class="theme__title">${escapeHtml(g.id)}</h3>
            ${intro(g.id) ? `<p class="theme__intro">${escapeHtml(intro(g.id))}</p>` : ""}
          </header>
          <ul class="notes" role="list">
${g.list.map(noteCard).join("\n")}
          </ul>
        </section>`,
      )
      .join("\n"),
    "globe",
  ),
]
  .filter(Boolean)
  .join("\n")}
    </div>
  </main>
  <div class="gutters" aria-hidden="true">
    <div class="gutter gutter--l">
      <div class="rail"><span class="rail__mark"></span><p class="rail__label">${[
        rail("hero", "Lignes de force"),
        ...dossiers.filter((d) => d.scene).map((d) => rail(slugify(d.block), escapeHtml(d.block))),
        rail("series", "Séries de fond"),
        rail("notes", "Notes d'analyse"),
      ].join("")}</p></div>
      ${plates(0)}
    </div>
    <div class="gutter gutter--r">
      ${plates(1)}
    </div>
  </div>
  <footer class="foot">
    <p>${DISCLAIMER}</p>
  </footer>
</body>
</html>
`;
  // Typographie uniforme sur toute la page, quelle que soit la graphie de la source : apostrophes
  // typographiques, espaces insécables avant « ; : ? ! % » et à l'intérieur des guillemets.
  return html
    .replace(/'/g, "’")
    .replace(/ ([;:?!%»])/g, " $1")
    .replace(/« /g, "« ");
}

/**
 * Notes déjà publiées, relues dans public/publications/ : de quoi régénérer la page d'index
 * sans le dossier Dropbox (npm run articles -- --index). Les pages des notes ne sont pas touchées.
 */
async function readPublishedNotes() {
  const files = (await readdir(OUT)).filter((f) => /^\d{2}-.+\.html$/.test(f)).sort();
  const notes = [];
  for (const f of files) {
    const html = await readFile(path.join(OUT, f), "utf8");
    const pick = (re) => (html.match(re)?.[1] ?? "").trim();
    const issue = textOf(pick(/<div class="issue">([\s\S]*?)<\/div>/));
    const issueTitle = textOf(pick(/<div class="issue"><b>([\s\S]*?)<\/b>/));
    const block = issueTitle.split("·")[0].trim();
    const kicker = textOf(pick(/<div class="kicker">([\s\S]*?)<\/div>/));
    const step = kicker.match(/Article (\d+) sur (\d+)$/);
    const serie = step ? SERIES.find((s) => s.block === block) : undefined;
    if (step && !serie) throw new Error(`Série introuvable pour la note ${f} (bloc « ${block} »).`);
    notes.push({
      num: f.slice(0, 2),
      slug: f.replace(/\.html$/, ""),
      title: textOf(pick(/<title>([\s\S]*?)<\/title>/)),
      block,
      kicker: step ? step[0] : kicker,
      standfirst: textOf(pick(/<p class="standfirst">([\s\S]*?)<\/p>/)),
      date: issue.replace(issueTitle, "").trim(),
      reading: (textOf(pick(/<div class="byline">([\s\S]*?)<\/div>/)).match(/Lecture\s*:\s*([^A-ZÀ-Ý]+min)/) ?? [])[1]?.trim() ?? "",
      ...(step ? { serie, index: Number(step[1]), total: Number(step[2]) } : {}),
    });
  }
  if (!notes.length) throw new Error(`Aucune note publiée dans ${OUT}.`);
  return notes;
}

async function main() {
  if (INDEX_ONLY) {
    const notes = await readPublishedNotes();
    for (const n of notes) {
      if (!n.title || !n.block) throw new Error(`Titre ou bloc introuvable pour la note ${n.num} (${n.slug}).`);
    }
    await writeFile(path.join(OUT, "index.html"), indexPage(notes), "utf8");
    console.log(`Page /publications régénérée à partir de ${notes.length} note(s) déjà publiée(s).`);
    return;
  }
  if (!existsSync(SOURCE) || !(await stat(SOURCE)).isDirectory()) {
    console.error(`Dossier introuvable : ${SOURCE}`);
    console.error('Indiquez-le en argument : npm run articles -- "C:\\chemin\\vers\\Articles rédigés"');
    process.exit(1);
  }
  const files = (await readdir(SOURCE)).map((f) => f.normalize("NFC")).sort();
  const htmlFiles = files.filter((f) => /^\d{2}_.+\.html?$/i.test(f));
  const mdFiles = files.filter((f) => /Article_\d{2}_.+\.md$/i.test(f));

  const notes = [];
  for (const f of htmlFiles) notes.push(readHtmlNote(f, await readFile(path.join(SOURCE, f), "utf8")));

  const sample = htmlFiles.length ? await readFile(path.join(SOURCE, htmlFiles[0]), "utf8") : "";
  const css = sample.match(/<style>([\s\S]*?)<\/style>/)?.[1];
  if (mdFiles.length && !css) throw new Error("Aucune note HTML dont reprendre la mise en page pour convertir les notes Markdown.");
  for (const f of mdFiles) notes.push(readMarkdownNote(f, await readFile(path.join(SOURCE, f), "utf8"), css));

  for (const serie of SERIES) {
    if (!existsSync(serie.dir)) throw new Error(`Dossier de la série « ${serie.name} » introuvable : ${serie.dir} (variable SERIE_IA_DIR).`);
    if (!css) throw new Error("Aucune note HTML dont reprendre la mise en page pour les articles de série.");
    const files = (await readdir(serie.dir)).map((f) => f.normalize("NFC")).filter((f) => /^Article\s+\d+\s*[—–-].+\.md$/i.test(f));
    const articles = [];
    for (const f of files) articles.push(readSeriesArticle(serie, f, await readFile(path.join(serie.dir, f), "utf8")));
    if (!articles.length) throw new Error(`Aucun article « Article N — Titre.md » dans ${serie.dir} : la série « ${serie.name} » disparaîtrait du site.`);
    articles.sort((a, b) => a.index - b.index);
    articles.forEach((a, i) => {
      if (a.index !== i + 1 || a.total !== articles.length) throw new Error(`Série « ${serie.name} » incomplète ou mal numérotée (${a.slug}).`);
    });
    for (const a of articles) notes.push({ ...a, page: seriesPage(a, articles, css) });
  }

  for (const d of DOSSIERS) {
    if (!existsSync(path.join(ROOT, "public", d.href, "index.html"))) throw new Error(`Dossier interactif introuvable : public${d.href}/index.html`);
  }

  notes.sort((a, b) => a.num.localeCompare(b.num));
  const dup = notes.find((n, i) => notes.findIndex((m) => m.num === n.num) !== i);
  if (dup) throw new Error(`Deux notes portent le numéro ${dup.num}.`);
  for (const n of notes) {
    if (!n.title || !n.block) throw new Error(`Titre ou bloc introuvable pour la note ${n.num} (${n.slug}).`);
  }

  await rm(STAGING, { recursive: true, force: true });
  await mkdir(STAGING, { recursive: true });
  for (const n of notes) await writeFile(path.join(STAGING, `${n.slug}.html`), n.page, "utf8");
  await writeFile(path.join(STAGING, "index.html"), indexPage(notes), "utf8");

  await rm(OUT, { recursive: true, force: true });
  await mkdir(path.dirname(OUT), { recursive: true });
  await rename(STAGING, OUT);
  // La figure 2 de la note n° 01 est une carte générée (scripts/build-carte-ormuz.mjs), pas le schéma rédigé.
  if (await applyCarte()) console.log("Figure 2 de la note n° 01 : carte des routes d'export appliquée.");
  // Les pages des séries vidéo vivent aussi dans public/publications/ : elles sont réécrites ici.
  for (const v of await buildVideos()) console.log(`  vidéo  ${v.code.padEnd(13)} ${v.href}`);

  for (const n of notes) console.log(`  ${n.num}  ${n.block.padEnd(13)} /publications/${n.slug}`);
  console.log(`\n${notes.length} note(s) publiée(s) depuis ${SOURCE}`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
