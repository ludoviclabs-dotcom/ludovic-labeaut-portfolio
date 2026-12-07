/**
 * Fig. 2.1, DualTrackTimeline : frise à double piste, alimentée par timeline_1957_2026.csv.
 *
 * Un cran par événement ; l'écart entre deux crans croît avec le nombre d'années qui les sépare,
 * sans être à l'échelle. La période d'inflexion et son encart viennent du manifeste (identifiant
 * de l'événement, années de début et de fin) ; le texte de l'encart est celui de l'événement.
 */
import { dansInflexion, frise, libelle, libellePays, type Frise } from "../../figures.ts";
import type { TimelineRow } from "../../types.ts";
import { dague, esc, texteDonnees } from "../html.ts";
import { cadreFigure, champs, duo, envelopper, idFiche, ligneSources, px, sourcesUniques, volet, type CtxFigure, type Fiche } from "./commun.ts";

interface Geometrie {
  readonly variante: "large" | "etroite";
  readonly W: number;
  readonly haut: number;
  /** Abscisse du rail de chaque piste, dans l'ordre des pistes. */
  readonly rails: readonly [number, number];
  readonly xAnnee: number;
  readonly ancreAnnee: "middle" | "end";
  /** Bord du texte de chaque piste et sens d'écriture. */
  readonly texte: readonly [{ readonly x: number; readonly ancre: "start" | "end" }, { readonly x: number; readonly ancre: "start" | "end" }];
  readonly cars: number;
  readonly interligne: number;
  readonly marge: number;
  readonly xBandeau: number;
}

const LARGE: Geometrie = {
  variante: "large",
  W: 592,
  haut: 44,
  rails: [272, 320],
  xAnnee: 296,
  ancreAnnee: "middle",
  texte: [
    { x: 258, ancre: "end" },
    { x: 334, ancre: "start" },
  ],
  cars: 34,
  interligne: 16,
  marge: 14,
  xBandeau: 10,
};
const ETROITE: Geometrie = {
  variante: "etroite",
  W: 350,
  haut: 14,
  rails: [62, 76],
  xAnnee: 48,
  ancreAnnee: "end",
  texte: [
    { x: 92, ancre: "start" },
    { x: 92, ancre: "start" },
  ],
  cars: 38,
  interligne: 15,
  marge: 12,
  xBandeau: 9,
};

const aVerifier = (e: TimelineRow) => e.statut_verification === "to_verify";
const idEvenement = (f: Frise, e: TimelineRow) => idFiche(f.figure.id, e.event_id);

function tracer(f: Frise, g: Geometrie, ctx: CtxFigure): string {
  const c = ctx.corpus;
  const o: string[] = [];
  let y = g.haut;
  let precedent: TimelineRow | undefined;
  let debutBande: number | null = null;
  let finBande = 0;
  const rangees = f.evenements.map((e) => {
    // Écart supplémentaire selon les années écoulées : la frise respire sans prétendre à l'échelle.
    if (precedent) y += Math.min(40, (e.annee - precedent.annee) * 1.5);
    const lignes = envelopper(`${e.titre_court}${aVerifier(e) ? " †" : ""}`, g.cars);
    const haut = y;
    const hauteur = lignes.length * g.interligne + g.marge;
    if (dansInflexion(f, e)) {
      debutBande ??= haut;
      finBande = haut + hauteur;
    }
    const nouvelleAnnee = !precedent || precedent.annee !== e.annee;
    precedent = e;
    y += hauteur;
    return { e, lignes, haut, hauteur, nouvelleAnnee };
  });
  const bas = y + 6;

  if (debutBande !== null) {
    const yb = debutBande - 4;
    const hb = finBande - debutBande + 2;
    o.push(`<rect class="es-frise__bande" x="0" y="${px(yb)}" width="${g.W}" height="${px(hb)}"/>`);
    o.push(`<line class="es-frise__bande-filet" x1="1" y1="${px(yb)}" x2="1" y2="${px(yb + hb)}"/>`);
    o.push(`<text class="es-frise__bande-titre" transform="translate(${px(g.xBandeau + 4)} ${px(yb + hb / 2)}) rotate(-90)" text-anchor="middle">${esc(f.encart.titre)}</text>`);
  }
  f.pistes.forEach((p, i) => {
    const x = g.rails[i as 0 | 1];
    o.push(`<line class="es-frise__rail es-frise__rail--${p}" x1="${px(x)}" y1="${px(g.haut - 12)}" x2="${px(x)}" y2="${px(bas)}"/>`);
    if (g.variante === "large") {
      const t = g.texte[i as 0 | 1];
      o.push(`<rect class="es-frise__tete--${p}" x="${px(x - 3.5)}" y="8.5" width="7" height="7"/>`);
      o.push(`<text class="es-frise__piste" x="${px(t.x)}" y="16" text-anchor="${t.ancre}">${esc(libelle(c, "piste", p))}</text>`);
    }
  });

  for (const r of rangees) {
    const { e } = r;
    const i = f.pistes.indexOf(e.piste) as 0 | 1;
    const x = g.rails[i];
    const t = g.texte[i];
    const yLigne = r.haut + g.interligne - 4;
    const yMarque = yLigne - 4;
    if (r.nouvelleAnnee) {
      o.push(`<text class="es-frise__annee" x="${px(g.xAnnee)}" y="${px(yLigne)}" text-anchor="${g.ancreAnnee}">${e.annee}</text>`);
    }
    const fiche = idEvenement(f, e);
    const etiquette = `${e.annee}, ${libelle(c, "piste", e.piste)} : ${e.titre_court}${aVerifier(e) ? ", à vérifier" : ""}`;
    const xCible = g.variante === "large" ? (i === 0 ? 20 : g.rails[1] - 5) : g.rails[0] - 6;
    const largeurCible = g.variante === "large" ? (i === 0 ? g.rails[0] + 5 - 20 : g.W - g.rails[1] + 5) : g.W - xCible;
    const liaison = g.variante === "large" ? `<line class="es-frise__liaison" x1="${px(x)}" y1="${px(yMarque)}" x2="${px(t.ancre === "end" ? t.x + 5 : t.x - 5)}" y2="${px(yMarque)}"/>` : "";
    o.push(
      `<a class="es-frise__item es-frise__item--${e.piste}${aVerifier(e) ? " es-frise__item--a-verifier" : ""}" href="#${fiche}" data-detail="${fiche}" data-piste="${esc(e.piste)}" aria-label="${esc(etiquette)}">` +
        `<rect class="es-frise__cible" x="${px(xCible)}" y="${px(r.haut - 3)}" width="${px(largeurCible)}" height="${px(r.hauteur - 2)}"/>${liaison}` +
        `<rect class="es-frise__marque" x="${px(x - 3.5)}" y="${px(yMarque - 3.5)}" width="7" height="7"/>` +
        r.lignes.map((l, k) => `<text class="es-frise__titre" x="${px(t.x)}" y="${px(yLigne + k * g.interligne)}" text-anchor="${t.ancre}">${esc(l)}</text>`).join("") +
        `</a>`,
    );
  }
  return `
                <svg class="es-frise__svg es-frise__svg--${g.variante}" viewBox="0 0 ${g.W} ${px(bas + 4)}" width="${g.W}" height="${px(bas + 4)}" role="group" aria-label="${esc(f.figure.titre)}">
                  ${o.join("\n                  ")}
                </svg>`;
}

function ficheEvenement(e: TimelineRow, f: Frise, ctx: CtxFigure): Fiche {
  const c = ctx.corpus;
  const pays = e.pays_ou_zone
    .split(/\s*;\s*/)
    .filter(Boolean)
    .map((p) => esc(libellePays(c, p)))
    .join(" · ");
  return {
    id: idEvenement(f, e),
    titre: e.titre_court,
    sur: `<span class="es-mono">${e.annee}</span> · ${esc(libelle(c, "piste", e.piste))}`,
    aVerifier: aVerifier(e),
    corps: `
                <p class="es-fiche__texte">${texteDonnees(e.fait_precis)}</p>${champs([["Pays ou zone", pays]])}${ligneSources(e.source_ids, ctx, `figure ${f.figure.id}, ${e.event_id}`)}`,
  };
}

export function DualTrackTimeline(ctx: CtxFigure): string {
  const c = ctx.corpus;
  const f = frise(c);
  const { evenement, titre } = f.encart;
  const idEncart = `${idFiche(f.figure.id, "encart")}`;
  const legende = `
            <ul class="es-legende" aria-label="Légende">
              ${f.pistes.map((p) => `<li><span class="es-legende__carre es-legende__carre--${p}" aria-hidden="true"></span>${esc(libelle(c, "piste", p))}</li>`).join("")}
              <li><span class="es-legende__carre es-legende__carre--vide" aria-hidden="true"></span>${dague(true)}</li>
            </ul>`;
  const encart = `
                <aside class="es-encart" aria-labelledby="${idEncart}">
                  <p class="es-encart__sur">${esc(titre)}</p>
                  <p class="es-encart__titre" id="${idEncart}">${esc(evenement.titre_court)}${aVerifier(evenement) ? ` ${dague(true)}` : ""}</p>
                  <p class="es-encart__texte">${texteDonnees(evenement.fait_precis)}</p>${ligneSources(evenement.source_ids, ctx, `figure ${f.figure.id}, encart`, "es-encart__sources")}
                </aside>`;
  const plan = `${tracer(f, LARGE, ctx)}${tracer(f, ETROITE, ctx)}${encart}`;
  return cadreFigure(f.figure, ctx, {
    classe: "es-frise",
    corps: `
            <div class="es-fig__outils">${legende}
            </div>${duo(plan, volet(f.evenements.map((e) => ficheEvenement(e, f, ctx)), "Sélectionnez un événement pour afficher sa fiche sourcée."))}`,
    sourceIds: sourcesUniques(f.evenements.map((e) => e.source_ids)),
  });
}
