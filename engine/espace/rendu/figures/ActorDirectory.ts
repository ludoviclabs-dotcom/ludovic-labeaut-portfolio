/**
 * Fig. 4.1, ActorDirectory : répertoire des acteurs publiés (actors_5countries.csv, publier_v1 = true).
 *
 * Le répertoire n'est pas un recensement : aucun décompte par pays n'est affiché ni calculé.
 * Les trois filtres se croisent ; les fiches non publiées ne sont jamais rendues, seulement comptées.
 */
import { cleCategorie, groupesDe, libelle, libellePays, repertoire, SANS_GROUPE, type Repertoire } from "../../figures.ts";
import type { ActorRow } from "../../types.ts";
import { esc, nombre, texteDonnees } from "../html.ts";
import { cadreFigure, idFigure, liensSources, sourcesUniques, type CtxFigure } from "./commun.ts";

function selecteur(cle: string, etiquette: string, tout: string, options: readonly (readonly [string, string])[], base: string): string {
  const id = `${base}-filtre-${cle}`;
  return `
              <label class="es-selecteur" for="${id}"><span class="es-libelle">${esc(etiquette)}</span>
                <select id="${id}" data-fig-filtre="${esc(cle)}">
                  <option value="">${esc(tout)}</option>${options.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}
                </select>
              </label>`;
}

function acteur(a: ActorRow, m: Repertoire, ctx: CtxFigure): string {
  const c = ctx.corpus;
  const groupes = groupesDe(a);
  const pays = libellePays(c, a.pays);
  const champs: (readonly [string, string])[] = [
    ["Domaine principal", texteDonnees(a.domaine_principal)],
    ["Programme phare", texteDonnees(a.programme_phare)],
    ["Statut juridique", texteDonnees(a.statut_juridique_ou_jv)],
    ["Groupe parent", a.groupe_parent ? `${esc(a.groupe_parent)}${a.groupe_parent_a_confirmer ? " (à confirmer)" : ""}` : ""],
    ["Autre pays d'implantation", a.pays_secondaire ? esc(libellePays(c, a.pays_secondaire)) : ""],
    ["Réserve", a.incertitude_texte ? "Le texte de cette fiche comporte une incertitude signalée dans le fichier." : ""],
    [a.source_ids.length > 1 ? "Sources" : "Source", liensSources(a.source_ids, ctx, `figure ${m.figure.id}, ligne ${a.ligne_source}`)],
  ];
  return `
              <li class="es-acteur" data-item data-pays="${esc(a.pays)}" data-categorie="${esc(cleCategorie(a))}" data-groupe="${esc(groupes.length ? groupes.join("|") : SANS_GROUPE)}">
                <details>
                  <summary class="es-acteur__ligne">
                    <span class="es-acteur__nom">${esc(a.nom_acteur)}</span>
                    <span class="es-acteur__pays">${esc(pays)}</span>
                    <span class="es-acteur__categorie">${esc(libelle(c, "categorie", cleCategorie(a)))}</span>
                    <span class="es-acteur__groupe${a.groupe_parent ? "" : " es-acteur__groupe--aucun"}">${a.groupe_parent ? esc(a.groupe_parent) : `<span class="es-discret" aria-hidden="true">–</span>`}</span>
                  </summary>
                  <dl class="es-acteur__champs">${champs.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>
                </details>
              </li>`;
}

export function ActorDirectory(ctx: CtxFigure): string {
  const c = ctx.corpus;
  const m = repertoire(c);
  const base = idFigure(m.figure.id);
  const groupes: (readonly [string, string])[] = m.groupes.map((g) => [g, g] as const);
  if (m.avecSansGroupe) groupes.push([SANS_GROUPE, m.figure.libelle_sans_groupe]);
  const filtres = `
            <div class="es-selecteurs">${selecteur("pays", "Pays", "Tous les pays", m.pays.map((p) => [p, libellePays(c, p)] as const), base)}${selecteur(
              "categorie",
              "Catégorie",
              "Toutes les catégories",
              m.categories.map((k) => [k, libelle(c, "categorie", k)] as const),
              base,
            )}${selecteur("groupe", "Groupe parent", "Tous les groupes", groupes, base)}
              <button type="button" class="es-selecteurs__raz" data-reinitialiser>Réinitialiser</button>
            </div>`;
  return cadreFigure(m.figure, ctx, {
    classe: "es-repertoire",
    modeFiltre: "masquer",
    corps: `
            <p class="es-repertoire__bilan"><span class="es-mono">${nombre(m.publies.length)}</span> fiches publiées sur <span class="es-mono">${nombre(m.total)}</span>. <span class="es-mono">${nombre(m.enAttente)}</span> fiches en attente de vérification ne sont pas affichées.</p>${filtres}
            <p class="es-compte" role="status" data-fig-compte data-gabarit-un="{n} fiche affichée" data-gabarit="{n} fiches affichées">${nombre(m.publies.length)} fiches affichées</p>
            <div class="es-acteurs__tete" aria-hidden="true"><span>Acteur</span><span>Pays</span><span>Catégorie</span><span>Groupe parent</span></div>
            <ul class="es-acteurs">${m.publies.map((a) => acteur(a, m, ctx)).join("")}
            </ul>
            <p class="es-vide" data-fig-vide hidden>Aucune fiche publiée ne correspond à ces filtres.</p>`,
    sourceIds: sourcesUniques(m.publies.map((a) => a.source_ids)),
  });
}
