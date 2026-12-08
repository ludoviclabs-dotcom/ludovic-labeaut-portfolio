/**
 * Fig. 2.2, ScopeComparator : une question par onglet, une colonne par méthodologie (economy_metrics.csv).
 *
 * Les colonnes d'un onglet sont les lignes d'une même famille_agregation : elles se lisent côte à côte.
 * Aucune somme, moyenne ni ratio n'est calculé ; le verdict affiché est celui du garde-fou d'agrégation.
 */
import type { MotifRefus } from "../../citation_resolver.ts";
import { comparateur, libelleOu, libellePays, type OngletComparateur } from "../../figures.ts";
import type { EconomyRow } from "../../types.ts";
import { dague, esc, nombre, pluriel, texteDonnees } from "../html.ts";
import { cadreFigure, idFigure, liensSources, sourcesUniques, type CtxFigure } from "./commun.ts";

const REFUS: Readonly<Record<MotifRefus, string>> = {
  vide: "aucune ligne à comparer",
  famille_agregation: "elles mesurent le même objet selon des méthodologies différentes",
  pourcentage: "un pourcentage ne s'additionne pas",
  devises_heterogenes: "les devises diffèrent et aucune conversion n'est faite",
  valeur_non_normalisee: "une valeur n'a pas d'équivalent en milliards",
};

const unite = (r: EconomyRow) => (r.unite === "%" ? "%" : `${r.unite}${r.devise ? ` ${r.devise}` : ""}`);

function colonne(r: EconomyRow, o: OngletComparateur, ctx: CtxFigure): string {
  const c = ctx.corpus;
  const aVerifier = r.statut_verification === "to_verify";
  const periode = `<span class="es-mono">${esc(r.annee)}</span>${r.type_periode ? ` · ${esc(libelleOu(c, "type_periode", r.type_periode).toLowerCase())}` : ""}`;
  return `
                  <article class="es-colonne${aVerifier ? " es-colonne--a-verifier" : ""}">
                    <p class="es-colonne__tete">${esc(r.methodologie_source)}</p>
                    <p class="es-colonne__valeur"><span class="es-mono">${esc(nombre(r.valeur))}</span> <span class="es-colonne__unite">${esc(unite(r))}</span>${aVerifier ? ` ${dague(true)}` : ""}</p>
                    <p class="es-colonne__indicateur">${texteDonnees(r.indicateur)} · ${esc(libellePays(c, r.pays_ou_zone))}</p>
                    <dl class="es-colonne__champs">
                      <div><dt>Période</dt><dd>${periode}</dd></div>
                      <div><dt>Périmètre</dt><dd>${texteDonnees(r.perimetre_inclus)}</dd></div>
                      <div><dt>Coupure</dt><dd><span class="es-mono">${esc(r.date_coupure)}</span></dd></div>
                      <div><dt>Source</dt><dd>${liensSources(r.source_ids, ctx, `figure 2.2, ${o.famille}`)}</dd></div>
                    </dl>
                  </article>`;
}

/** Rappel des valeurs côte à côte, affiché en colonne étroite où les colonnes détaillées s'empilent. */
function resume(r: EconomyRow): string {
  return `<div><span class="es-colonnes__resume-tete">${esc(r.methodologie_source)}</span><span class="es-mono">${esc(nombre(r.valeur))}</span><span class="es-colonnes__resume-unite">${esc(unite(r))}${r.statut_verification === "to_verify" ? " †" : ""}</span></div>`;
}

export function ScopeComparator(ctx: CtxFigure): string {
  const m = comparateur(ctx.corpus);
  const base = idFigure(m.figure.id);
  const idPanneau = (i: number) => `${base}-o${i + 1}`;
  const liste = `
            <div class="es-onglets__liste" data-onglets-liste aria-label="Question comparée">
              ${m.onglets.map((o, i) => `<button type="button" class="es-onglet" id="${idPanneau(i)}-b" data-onglet="${idPanneau(i)}">${esc(o.libelle)}</button>`).join("")}
            </div>`;
  const panneaux = m.onglets
    .map((o, i) => {
      const verdict = o.refus
        ? `<p class="es-comparateur__refus"><span class="es-libelle">Ni somme ni moyenne</span> ${pluriel(o.lignes.length, "colonne")} à lire côte à côte : ${esc(REFUS[o.refus])}.</p>`
        : "";
      return `
              <section class="es-comparateur__panneau" id="${idPanneau(i)}" data-panneau aria-labelledby="${idPanneau(i)}-t">
                <h4 class="es-comparateur__question" id="${idPanneau(i)}-t">${esc(o.libelle)}</h4>
                <div class="es-colonnes__resume" style="--colonnes:${o.lignes.length}" aria-hidden="true">${o.lignes.map(resume).join("")}</div>
                <div class="es-colonnes" style="--colonnes:${o.lignes.length}">${o.lignes.map((r) => colonne(r, o, ctx)).join("")}
                </div>
                ${verdict}
              </section>`;
    })
    .join("");
  return cadreFigure(m.figure, ctx, {
    classe: "es-comparateur",
    corps: `
            <div class="es-onglets" data-onglets>${liste}${panneaux}
            </div>`,
    sourceIds: sourcesUniques(m.onglets.flatMap((o) => o.lignes.map((r) => r.source_ids))),
  });
}
