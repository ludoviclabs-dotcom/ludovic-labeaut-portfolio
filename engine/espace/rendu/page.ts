/** Coquille commune des pages : en-tête HTML, barre de navigation, pied de page. */
import type { Corpus } from "../types.ts";
import { esc, routes, typo } from "./html.ts";

export type Onglet = "dossier" | "glossaire" | "methodologie";

interface OptionsPage {
  readonly corpus: Corpus;
  readonly onglet: Onglet;
  readonly titreDocument: string;
  readonly description: string;
  readonly corps: string;
  readonly classe: string;
}

const POLICES =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Source+Sans+3:wght@400;600&display=swap";

function barre(c: Corpus, onglet: Onglet): string {
  const r = routes(c);
  const lien = (o: Onglet, href: string, texte: string) =>
    `<li><a href="${href}"${onglet === o ? ' aria-current="page"' : ""}>${texte}</a></li>`;
  return `<nav class="es-barre" aria-label="Navigation du site">
    <ol class="es-ariane">
      <li><a href="/">Ludovic Labeaut</a></li>
      <li><a href="/publications">Publications</a></li>
      <li>${onglet === "dossier" ? `<span aria-current="page">Dossier Espace</span>` : `<a href="${r.dossier}">Dossier Espace</a>`}</li>
    </ol>
    <ul class="es-acces">
      ${lien("methodologie", r.methodologie, "Méthodologie")}
      <li><a href="${r.methodologie}#registre">Sources</a></li>
      ${lien("glossaire", r.glossaire, "Glossaire")}
    </ul>
  </nav>`;
}

function pied(c: Corpus): string {
  const r = routes(c);
  const m = c.editorial.meta;
  return `<footer class="es-pied">
    <p>${esc(c.manifeste.mentions)}</p>
    <p class="es-pied__meta"><span class="es-libelle">Version</span> texte ${esc(m.version)}, généré le <span class="es-mono">${esc(m.genere_le)}</span> · registre des sources généré le <span class="es-mono">${esc(c.registre.genere_le)}</span> · coupure du dossier <span class="es-mono">${esc(m.date_coupure_dossier)}</span></p>
    <p><a href="${r.methodologie}">Méthodologie et sources</a> · <a href="${r.glossaire}">Glossaire</a> · <a href="/publications">Toutes les publications</a></p>
  </footer>`;
}

export function page(o: OptionsPage): string {
  return typo(`<!doctype html>
<html lang="fr" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(o.titreDocument)}</title>
  <meta name="description" content="${esc(o.description)}">
  <meta name="author" content="Ludovic Labeaut">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="fr_FR">
  <meta property="og:title" content="${esc(o.titreDocument)}">
  <meta property="og:description" content="${esc(o.description)}">
  <meta name="theme-color" content="#F5F3EC">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="${POLICES.replace(/&/g, "&amp;")}">
  <link rel="stylesheet" href="${esc(o.corpus.manifeste.route)}/espace.css">
  <script>document.documentElement.className = "js";</script>
  <script src="${esc(o.corpus.manifeste.route)}/espace.js" defer></script>
</head>
<body class="es ${o.classe}">
  <!-- Généré par scripts/build-espace.mjs (npm run espace) à partir de data/ et docs/audit-espace/patch/fichiers/ : ne pas modifier à la main. -->
  <a class="es-evitement" href="#contenu">Aller au contenu</a>
  ${barre(o.corpus, o.onglet)}
${o.corps}
  ${pied(o.corpus)}
</body>
</html>
`);
}
