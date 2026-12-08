/** Vue complète du glossaire : quatre thèmes, chaque entrée avec ses sources résolues et ses emplois dans le texte. */
import type { CitationResolver, RapportIntegrite } from "../citation_resolver.ts";
import { chiffres } from "../stats.ts";
import type { Corpus, GlossaryEntry } from "../types.ts";
import { idTerme } from "./dossier.ts";
import { citation, classeStatut, dague, esc, lienSource, nombre, pluriel, routes, type Routes } from "./html.ts";
import { page } from "./page.ts";

const idTheme = (i: number) => `theme-${i + 1}`;

function entree(e: GlossaryEntry, resolver: CitationResolver, rapport: RapportIntegrite, c: Corpus, r: Routes): string {
  const sources = e.source_ids.map((id) => resolver.resolve(id, `glossaire, ${e.id}`));
  const statut =
    e.statut_verification === "to_verify"
      ? ` ${dague(true)}`
      : e.statut_verification === null
        ? ` <span class="es-statut-editorial">Définition éditoriale</span>`
        : "";
  const listeSources = sources.length
    ? `<ul class="es-entree__sources">${sources.map((s) => `<li>${lienSource(s, r)} <span class="es-entree__citation">${esc(citation(s))}</span></li>`).join("")}</ul>`
    : `<p class="es-entree__sources es-entree__sources--aucune">Définition éditoriale, sans source externe.</p>`;
  const emplois = rapport.usagesTermes.get(e.id) ?? [];
  const titres = new Map(c.editorial.chapters.map((ch) => [ch.numero, ch.titre]));
  const lienEmplois = emplois.length
    ? `<p class="es-entree__emplois"><span class="es-libelle">Dans le dossier</span> ${emplois
        .map(
          (u) =>
            `<a href="${r.dossier}#${idTerme(u.chapitre, e.id)}" title="${esc(titres.get(u.chapitre) ?? "")}">chapitre <span class="es-mono">${esc(u.chapitre)}</span>, § <span class="es-mono">${esc(u.section)}</span></a>`,
        )
        .join("<span class=\"es-sep\"> · </span>")}</p>`
    : "";
  return `
          <article class="es-entree es-entree--${classeStatut(e.statut_verification)}" id="${esc(e.id)}" aria-labelledby="${esc(e.id)}-t">
            <h3 class="es-entree__terme" id="${esc(e.id)}-t">${esc(e.terme)}${e.sigle ? ` <span class="es-entree__sigle es-mono">${esc(e.sigle)}</span>` : ""}${statut}</h3>
            <p class="es-entree__def">${esc(e.definition_courte)}</p>
            <p class="es-entree__expl">${esc(e.explication_detaillee)}</p>
            <div class="es-entree__pied">
              <p class="es-libelle">${sources.length > 1 ? "Sources" : "Source"}</p>
              ${listeSources}
              ${lienEmplois}
            </div>
          </article>`;
}

export function pageGlossaire(c: Corpus, resolver: CitationResolver, rapport: RapportIntegrite): string {
  const r = routes(c);
  const k = chiffres(c);
  const toutes = c.glossaire.flatMap((t) => t.entrees);
  const v = toutes.filter((e) => e.statut_verification === "verified").length;
  const t = toutes.filter((e) => e.statut_verification === "to_verify").length;
  const ed = toutes.filter((e) => e.statut_verification === null).length;
  const navigation = c.glossaire
    .map((th, i) => `<li><a href="#${idTheme(i)}">${esc(th.theme)} <span class="es-mono">${nombre(th.entrees.length)}</span></a></li>`)
    .join("");
  const themes = c.glossaire
    .map(
      (th, i) => `
        <section class="es-theme" id="${idTheme(i)}" aria-labelledby="${idTheme(i)}-t">
          <h2 id="${idTheme(i)}-t"><span class="es-mono">${String(i + 1).padStart(2, "0")}</span> ${esc(th.theme)}</h2>
          <div class="es-theme__entrees">${th.entrees.map((e) => entree(e, resolver, rapport, c, r)).join("")}
          </div>
        </section>`,
    )
    .join("");
  return page({
    corpus: c,
    onglet: "glossaire",
    classe: "es-page-annexe",
    titreDocument: `Glossaire · ${c.manifeste.titre} · dossier Espace`,
    description: `Glossaire du dossier Espace : ${k.termes} termes en ${k.themes} thèmes, chacun avec ses sources.`,
    corps: `  <main id="contenu" class="es-page es-annexe">
    <header class="es-annexe__tete">
      <p class="es-surtitre es-mono">G · Glossaire</p>
      <h1>Glossaire</h1>
      <p class="es-annexe__chapo">${esc(c.manifeste.glossaire.chapo)}</p>
      <p class="es-annexe__meta">${pluriel(k.termes, "terme")} en ${pluriel(k.themes, "thème")} · ${nombre(v)} vérifiés · ${nombre(t)} ${dague(true)} · ${pluriel(ed, "définition éditoriale", "définitions éditoriales")}, sans source</p>
    </header>
    <nav class="es-themes" aria-label="Thèmes du glossaire"><ol>${navigation}</ol></nav>${themes}
  </main>`,
  });
}
