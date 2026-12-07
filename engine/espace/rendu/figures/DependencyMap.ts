/**
 * Fig. 6.1, DependencyMap : un verrou par ligne, quatre colonnes reliées par des filets (dependencies.csv).
 *
 * Les colonnes et leurs titres viennent du manifeste ; le filtre porte sur type_verrou.
 * Un renvoi « DEP-nn » dans le texte mène à la ligne citée.
 */
import { dependances, libelle, libellePays, type Dependances } from "../../figures.ts";
import type { ChampDependance, DependencyRow } from "../../types.ts";
import { dague, esc, nombre, texteDonnees } from "../html.ts";
import { cadreFigure, filtreBoutons, idFigure, ligneSources, sourcesUniques, type CtxFigure } from "./commun.ts";

const idLigne = (m: Dependances, depId: string) => `${idFigure(m.figure.id)}-${depId}`;

/** Texte d'une colonne : les renvois vers une autre ligne du fichier deviennent des liens. */
function texte(t: string, m: Dependances): string {
  return texteDonnees(t).replace(/\bDEP-\d+\b/g, (id) => (m.lignes.some((l) => l.dep_id === id) ? `<a class="es-mono" href="#${idLigne(m, id)}" data-renvoi>${id}</a>` : id));
}

function ligne(l: DependencyRow, m: Dependances, ctx: CtxFigure): string {
  const c = ctx.corpus;
  const aVerifier = l.statut_verification === "to_verify";
  const id = idLigne(m, l.dep_id);
  const colonnes = m.figure.colonnes
    .map((col, i) => {
      const champ: ChampDependance = col.champ;
      const corps =
        champ === "maillon_critique"
          ? `<p class="es-dep__meta"><span class="es-mono">${esc(l.dep_id)}</span> · ${esc(libelle(c, "type_verrou", l.type_verrou))}${aVerifier ? ` ${dague(true)}` : ""}</p>
                    <h4 class="es-dep__maillon" id="${id}-t">${texte(l[champ], m)}</h4>
                    <p class="es-dep__exposes"><span class="es-libelle">Exposés</span> ${l.pays_exposes.map((p) => esc(libellePays(c, p))).join(" · ")}</p>`
          : champ === "mecanisme_concret"
            ? `<p class="es-dep__texte es-dep__texte--repli" id="${id}-m" data-repli>${texte(l[champ], m)}</p>
                    <button type="button" class="es-dep__suite" data-deplier aria-expanded="false" aria-controls="${id}-m" data-libelle-ouvert="Replier" hidden>Lire tout le mécanisme</button>`
            : `<p class="es-dep__texte">${texte(l[champ], m)}</p>`;
      return `
                  <div class="es-dep__col es-dep__col--${i + 1}">
                    <p class="es-dep__titre-col es-libelle">${esc(col.libelle)}</p>
                    ${corps}
                  </div>`;
    })
    .join("");
  return `
              <li class="es-dep" id="${id}" data-item data-verrou="${esc(l.type_verrou)}" aria-labelledby="${id}-t">${colonnes}
                  ${ligneSources(l.source_ids, ctx, `figure ${m.figure.id}, ${l.dep_id}`, "es-dep__sources")}
              </li>`;
}

export function DependencyMap(ctx: CtxFigure): string {
  const c = ctx.corpus;
  const m = dependances(c);
  const filtre = filtreBoutons("verrou", "Type de verrou", [{ libelle: "Tous", valeurs: [] }, ...m.types.map((t) => ({ libelle: libelle(c, "type_verrou", t), valeurs: [t] }))]);
  return cadreFigure(m.figure, ctx, {
    classe: "es-dependances",
    modeFiltre: "masquer",
    corps: `
            <div class="es-fig__outils">${filtre}
              <p class="es-dep__bilan"><span class="es-mono">${nombre(m.verifiees)}</span> lignes vérifiées · <span class="es-mono">${nombre(m.aVerifier)}</span> ${dague(true)}</p>
            </div>
            <p class="es-compte" role="status" data-fig-compte data-gabarit-un="{n} verrou affiché" data-gabarit="{n} verrous affichés">${nombre(m.lignes.length)} verrous affichés</p>
            <div class="es-deps__tete" aria-hidden="true">${m.figure.colonnes.map((col) => `<span>${esc(col.libelle)}</span>`).join("")}</div>
            <ol class="es-deps">${m.lignes.map((l) => ligne(l, m, ctx)).join("")}
            </ol>`,
    sourceIds: sourcesUniques(m.lignes.map((l) => l.source_ids)),
  });
}
