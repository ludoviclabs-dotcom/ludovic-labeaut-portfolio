/**
 * Fig. 5.1, CounterspaceMatrix : cinq pays, cinq vecteurs (counterspace_matrix.csv).
 *
 * L'état d'une case vient de statut_capacite et de statut_verification (figures.ts, etatCellule) :
 * il se lit par un signe et un texte, jamais par la seule couleur. Les lignes hors des cinq pays
 * (counterspace_contexte.csv) sont citées sous la matrice, hors décompte.
 */
import { ETATS_CELLULE, libelle, libellePays, matriceContreEspace, type CelluleMatrice, type EtatCellule, type MatriceContreEspace } from "../../figures.ts";
import type { CounterspaceRow } from "../../types.ts";
import { dague, esc, nombre, pluriel, texteDonnees } from "../html.ts";
import { cadreFigure, duo, idFiche, liensSources, ligneSources, sourcesUniques, volet, type CtxFigure, type Fiche } from "./commun.ts";

const signe = (etat: EtatCellule) => `<span class="es-signe es-signe--${etat}" aria-hidden="true"></span>${etat === "documentee_a_verifier" ? dague() : ""}`;

const idCellule = (m: MatriceContreEspace, x: CelluleMatrice) => idFiche(m.figure.id, `${x.pays}-${x.vecteur}`);

function ligne(l: CounterspaceRow, m: MatriceContreEspace, ctx: CtxFigure): string {
  const c = ctx.corpus;
  const aVerifier = l.statut_verification === "to_verify";
  const tete = [
    `<span class="es-mono">${esc(l.id)}</span>`,
    l.annee ? `<span class="es-mono">${esc(l.annee)}</span>` : "",
    esc(libelle(c, "statut_capacite", l.statut_capacite)),
    l.type_effet ? `effet ${esc(libelle(c, "type_effet", l.type_effet).toLowerCase())}` : "",
  ].filter(Boolean);
  return `
                  <li class="es-fiche__ligne">
                    <p class="es-fiche__ligne-tete">${tete.join(" · ")}${aVerifier ? ` ${dague(true)}` : ""}</p>
                    ${l.capacite_ou_evenement ? `<p class="es-fiche__texte">${texteDonnees(l.capacite_ou_evenement)}</p>` : ""}
                    ${l.evenement_parent ? `<p class="es-fiche__renvoi">Complète l'entrée <span class="es-mono">${esc(l.evenement_parent)}</span>.</p>` : ""}
                    ${ligneSources(l.source_ids, ctx, `figure ${m.figure.id}, ${l.id}`)}
                  </li>`;
}

function ficheCellule(x: CelluleMatrice, m: MatriceContreEspace, ctx: CtxFigure): Fiche {
  const c = ctx.corpus;
  return {
    id: idCellule(m, x),
    titre: `${libellePays(c, x.pays)} · ${libelle(c, "vecteur_swf", x.vecteur)}`,
    sur: `${signe(x.etat)} ${esc(libelle(c, "etat_cellule", x.etat))}`,
    aVerifier: false,
    corps: `
                <ol class="es-fiche__lignes">${x.lignes.map((l) => ligne(l, m, ctx)).join("")}
                </ol>`,
  };
}

export function CounterspaceMatrix(ctx: CtxFigure): string {
  const c = ctx.corpus;
  const m = matriceContreEspace(c);
  const legende = `
                <ul class="es-legende es-legende--etats" aria-label="Légende et décompte des ${nombre(m.cellules.length)} cases">
                  ${ETATS_CELLULE.map((e) => `<li>${signe(e)}<span>${esc(libelle(c, "etat_cellule", e))}</span> <span class="es-mono es-legende__compte">${nombre(m.totaux[e])}</span></li>`).join("")}
                </ul>`;
  const entetes = m.vecteurs
    .map((v) => `<th scope="col"><span class="es-matrice__long">${esc(libelle(c, "vecteur_swf", v))}</span><span class="es-matrice__court" aria-hidden="true">${esc(libelle(c, "vecteur_swf_court", v))}</span></th>`)
    .join("");
  const rangs = m.pays
    .map((p) => {
      const cases = m.vecteurs
        .map((v) => {
          const x = m.cellules.find((k) => k.pays === p && k.vecteur === v) as CelluleMatrice;
          const fiche = idCellule(m, x);
          const etiquette = `${libellePays(c, p)}, ${libelle(c, "vecteur_swf", v)} : ${libelle(c, "etat_cellule", x.etat).toLowerCase()}, ${pluriel(x.lignes.length, "entrée")}`;
          return `<td><a class="es-case es-case--${x.etat}" href="#${fiche}" data-detail="${fiche}" data-etat="${x.etat}" aria-label="${esc(etiquette)}"><span class="es-case__signe">${signe(x.etat)}</span><span class="es-case__texte">${esc(libelle(c, "etat_cellule_court", x.etat))}</span></a></td>`;
        })
        .join("");
      return `<tr><th scope="row">${esc(libellePays(c, p))}</th>${cases}</tr>`;
    })
    .join("\n                    ");
  const horsMatrice = m.horsMatrice.length
    ? `
                <div class="es-hors-matrice">
                  <p class="es-libelle">${esc(m.figure.hors_matrice)}</p>
                  <ul>${m.horsMatrice
                    .map(
                      (l) =>
                        `<li><span class="es-hors-matrice__tete">${esc(libellePays(c, l.pays))} · ${esc(libelle(c, "vecteur_swf", l.vecteur_swf))} · <span class="es-mono">${esc(l.annee)}</span>${l.statut_verification === "to_verify" ? ` ${dague(true)}` : ""}</span> ${texteDonnees(l.capacite_ou_evenement)} <span class="es-hors-matrice__sources">${liensSources(l.source_ids, ctx, `figure ${m.figure.id}, ${l.id}`)}</span></li>`,
                    )
                    .join("")}</ul>
                </div>`
    : "";
  const plan = `${legende}
                <div class="es-matrice__cadre">
                  <table class="es-matrice">
                    <caption class="es-visuel-masque">${esc(m.figure.titre)}</caption>
                    <thead><tr><td></td>${entetes}</tr></thead>
                    <tbody>
                    ${rangs}
                    </tbody>
                  </table>
                </div>${horsMatrice}`;
  return cadreFigure(m.figure, ctx, {
    classe: "es-contre-espace",
    corps: duo(plan, volet(m.cellules.map((x) => ficheCellule(x, m, ctx)), "Sélectionnez une case pour lire les entrées et leurs sources.")),
    sourceIds: sourcesUniques([...m.cellules.flatMap((x) => x.lignes.map((l) => l.source_ids)), ...m.horsMatrice.map((l) => l.source_ids)]),
    annexes: [ctx.corpus.chemins.counterspaceContexte.split("/").pop() as string],
  });
}
