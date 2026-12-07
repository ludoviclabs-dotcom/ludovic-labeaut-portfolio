/**
 * Fig. 1.1, VerticalAtmosphereMap : coupe verticale en échelle logarithmique, du sol aux points de Lagrange.
 *
 * Tout vient de layers_orbits.csv : bornes des couches et des régimes, usage, statut, repères physiques.
 * Le manifeste ne fixe que les graduations de l'axe, le choix des repères nommés et les libellés.
 * Deux tracés sont rendus (colonne large, colonne étroite) ; la feuille de style n'en montre qu'un.
 */
import { coupeVerticale, libelle, libelleOu, type CoupeVerticale } from "../../figures.ts";
import type { LayerRow } from "../../types.ts";
import { dague, esc, nombre, texteDonnees } from "../html.ts";
import { cadreFigure, champs, duo, envelopper, filtreBoutons, idFiche, ligneSources, liensSources, px, repartir, sourcesUniques, volet, type CtxFigure, type Fiche } from "./commun.ts";

interface Geometrie {
  readonly variante: "large" | "etroite";
  readonly W: number;
  /** Hauteur du tracé, entre le sol et le sommet de l'échelle. */
  readonly H: number;
  readonly haut: number;
  readonly bas: number;
  /** Bord droit de la colonne des repères nommés ; null : repères en simples marques sur l'axe. */
  readonly xRepere: number | null;
  readonly carsRepere: number;
  readonly xAxe: number;
  readonly xCouche: readonly [number, number];
  readonly xVoies: number;
  readonly pas: number;
  readonly xEtiquette: number;
  readonly carsEtiquette: number;
  readonly interligne: number;
}

const LARGE: Geometrie = { variante: "large", W: 592, H: 730, haut: 28, bas: 30, xRepere: 136, carsRepere: 22, xAxe: 150, xCouche: [216, 332], xVoies: 346, pas: 13, xEtiquette: 474, carsEtiquette: 17, interligne: 14 };
const ETROITE: Geometrie = { variante: "etroite", W: 350, H: 620, haut: 24, bas: 30, xRepere: null, carsRepere: 0, xAxe: 52, xCouche: [64, 150], xVoies: 158, pas: 9.5, xEtiquette: 252, carsEtiquette: 15, interligne: 13 };

const nomAffiche = (ctx: CtxFigure, l: LayerRow) => libelleOu(ctx.corpus, "couche_ou_regime", l.couche_ou_regime);

function graduation(km: number): string {
  return km >= 1_000_000 ? `${nombre(km / 1_000_000)} M km` : nombre(km);
}

function plageCourte(l: LayerRow): string {
  const a = l.altitude_min_km;
  const b = l.altitude_max_km;
  if (a !== null && b !== null) return a === b ? `${nombre(a)} km` : `${nombre(a)}–${nombre(b)} km`;
  if (b !== null) return `< ${nombre(b)} km`;
  if (a !== null) return `> ${nombre(a)} km`;
  return "";
}

function plageLongue(l: LayerRow): string {
  const a = l.altitude_min_km;
  const b = l.altitude_max_km;
  const ouverte = l.borne_max_ouverte ? " ; borne haute ouverte" : "";
  if (a !== null && b !== null) return a === b ? `${nombre(a)} km` : `de ${nombre(a)} à ${nombre(b)} km`;
  if (b !== null) return `moins de ${nombre(b)} km ; borne basse non définie par la source`;
  if (a !== null) return `plus de ${nombre(a)} km${ouverte}`;
  return `sans borne chiffrée dans le jeu de données${ouverte}`;
}

const aVerifier = (l: LayerRow) => l.statut_verification === "to_verify";

function attributsItem(ctx: CtxFigure, m: CoupeVerticale, l: LayerRow, complement = ""): string {
  const fiche = idFiche(m.figure.id, `L${l.ligne_source}`);
  const etiquette = `${libelle(ctx.corpus, "type_couche", l.type)} : ${nomAffiche(ctx, l)}${complement}, ${plageLongue(l)}${aVerifier(l) ? ", à vérifier" : ""}`;
  return `href="#${fiche}" data-detail="${fiche}" data-item data-usage="${esc(l.usage_editorial)}" aria-label="${esc(etiquette)}"`;
}

function tracer(m: CoupeVerticale, g: Geometrie, ctx: CtxFigure): string {
  const y = (km: number) => g.haut + g.H * (1 - m.echelle.position(km));
  const ySol = g.haut + g.H;
  const xFinVoies = g.xVoies + m.barres.length * g.pas;
  const gradAGauche = g.xRepere === null;
  /** Les filets horizontaux partent après les graduations, pour ne pas les barrer. */
  const xFilets = gradAGauche ? g.xAxe : g.xCouche[0] - 6;
  const o: string[] = [];

  /* Axe gradué et grille. */
  for (const km of m.graduations) {
    const yy = px(y(km));
    o.push(`<line class="es-coupe__grille" x1="${px(xFilets)}" y1="${yy}" x2="${px(xFinVoies)}" y2="${yy}"/>`);
    o.push(
      gradAGauche
        ? `<line class="es-coupe__tiret" x1="${px(g.xAxe - 4)}" y1="${yy}" x2="${px(g.xAxe)}" y2="${yy}"/><text class="es-coupe__grad" x="${px(g.xAxe - 7)}" y="${px(y(km) + 3.5)}" text-anchor="end">${esc(graduation(km))}</text>`
        : `<line class="es-coupe__tiret" x1="${px(g.xAxe)}" y1="${yy}" x2="${px(g.xAxe + 5)}" y2="${yy}"/><text class="es-coupe__grad" x="${px(g.xAxe + 9)}" y="${px(y(km) + 3.5)}">${esc(graduation(km))}</text>`,
    );
  }
  o.push(`<line class="es-coupe__axe" x1="${px(g.xAxe)}" y1="${px(g.haut)}" x2="${px(g.xAxe)}" y2="${px(ySol)}"/>`);
  o.push(`<text class="es-coupe__unite" x="${gradAGauche ? 0 : px(g.xAxe + 9)}" y="${px(ySol + 20)}">Altitude en km, échelle logarithmique</text>`);

  /* Couches atmosphériques : bandes pleines, nom dans la partie qui n'appartient qu'à la couche. */
  const [x0, x1] = g.xCouche;
  const hachures: string[] = [];
  m.couches.forEach((l, i) => {
    const min = l.altitude_min_km as number;
    const max = l.altitude_max_km as number;
    const prec = m.couches[i - 1];
    const suiv = m.couches[i + 1];
    const propreMin = prec && (prec.altitude_max_km as number) > min ? (prec.altitude_max_km as number) : min;
    const propreMax = suiv && (suiv.altitude_min_km as number) < max ? (suiv.altitude_min_km as number) : max;
    if (suiv && (suiv.altitude_min_km as number) < max) {
      const ya = y(max);
      const yb = y(suiv.altitude_min_km as number);
      hachures.push(`<rect class="es-coupe__recouvrement" x="${px(x0)}" y="${px(ya)}" width="${px(x1 - x0)}" height="${px(yb - ya)}" fill="url(#es-hachures-${g.variante})"/>`);
    }
    const hauteurPropre = y(propreMin) - y(propreMax);
    const milieu = (y(propreMin) + y(propreMax)) / 2;
    const xc = (x0 + x1) / 2;
    const nom = `${nomAffiche(ctx, l)}${aVerifier(l) ? " †" : ""}`;
    const textes =
      hauteurPropre >= 38
        ? `<text class="es-coupe__nom es-coupe__nom--couche" x="${px(xc)}" y="${px(milieu - 2)}" text-anchor="middle">${esc(nom)}</text><text class="es-coupe__plage" x="${px(xc)}" y="${px(milieu + 12)}" text-anchor="middle">${esc(plageCourte(l))}</text>`
        : `<text class="es-coupe__nom es-coupe__nom--couche" x="${px(xc)}" y="${px(milieu + 4)}" text-anchor="middle">${esc(nom)}</text>`;
    o.push(
      `<a class="es-coupe__item es-coupe__item--couche" ${attributsItem(ctx, m, l)}><rect class="es-coupe__bande" x="${px(x0)}" y="${px(y(max))}" width="${px(x1 - x0)}" height="${px(y(min) - y(max))}"/>${textes}</a>`,
    );
  });
  o.push(...hachures);

  /* Régimes orbitaux et zones bornées : une voie par entrée, étiquette reliée par un filet. */
  const voies = [...m.barres].sort(
    (a, b) => (a.altitude_min_km ?? m.plancherOrbital) - (b.altitude_min_km ?? m.plancherOrbital) || (a.altitude_max_km ?? Infinity) - (b.altitude_max_km ?? Infinity),
  );
  const barres = voies.map((l, i) => {
    const x = g.xVoies + i * g.pas + g.pas / 2;
    const ouverteHaut = l.altitude_max_km === null;
    const ouverteBas = l.altitude_min_km === null;
    let yTop = ouverteHaut ? g.haut - 10 : y(l.altitude_max_km as number);
    let yBot = ouverteBas ? y(m.plancherOrbital) : y(l.altitude_min_km as number);
    if (yBot - yTop < 3) {
      const mi = (yTop + yBot) / 2;
      yTop = mi - 1.5;
      yBot = mi + 1.5;
    }
    const lignes = envelopper(`${nomAffiche(ctx, l)}${aVerifier(l) ? " †" : ""}`, g.carsEtiquette);
    const hauteur = (lignes.length + 1) * g.interligne;
    return { l, x, yTop, yBot, ouverteHaut, ouverteBas, lignes, hauteur, y: (yTop + yBot) / 2 - hauteur / 2 };
  });
  // Les étiquettes restent au-dessus de la convention, dont le libellé occupe la ligne du dessous.
  repartir(barres, g.haut - 6, m.conventions.length ? y(m.plancherOrbital) - 2 : ySol + 6, 7);
  const queue = 14;
  for (const b of barres) {
    const { l, x, yTop, yBot } = b;
    const pleinHaut = b.ouverteHaut ? yTop + queue : yTop;
    const pleinBas = b.ouverteBas ? yBot - queue : yBot;
    const traits: string[] = [`<line class="es-coupe__barre" x1="${px(x)}" y1="${px(pleinHaut)}" x2="${px(x)}" y2="${px(pleinBas)}"/>`];
    if (b.ouverteHaut) {
      traits.push(`<line class="es-coupe__barre es-coupe__barre--ouverte" x1="${px(x)}" y1="${px(yTop + 2)}" x2="${px(x)}" y2="${px(pleinHaut)}"/>`);
      traits.push(`<path class="es-coupe__fleche" d="M${px(x - 3.5)} ${px(yTop + 5)} L${px(x)} ${px(yTop)} L${px(x + 3.5)} ${px(yTop + 5)}"/>`);
    } else {
      traits.push(`<line class="es-coupe__borne" x1="${px(x - 3.5)}" y1="${px(yTop)}" x2="${px(x + 3.5)}" y2="${px(yTop)}"/>`);
    }
    if (b.ouverteBas) {
      traits.push(`<line class="es-coupe__barre es-coupe__barre--ouverte" x1="${px(x)}" y1="${px(pleinBas)}" x2="${px(x)}" y2="${px(yBot)}"/>`);
    } else {
      traits.push(`<line class="es-coupe__borne" x1="${px(x - 3.5)}" y1="${px(yBot)}" x2="${px(x + 3.5)}" y2="${px(yBot)}"/>`);
    }
    const yTexte = b.y + g.interligne - 3;
    const yAncre = Math.min(Math.max(b.y + g.interligne * 0.6, yTop), yBot);
    const filet = `<polyline class="es-coupe__filet" points="${px(x + 4.5)},${px(yAncre)} ${px(g.xEtiquette - 14)},${px(yAncre)} ${px(g.xEtiquette - 4)},${px(b.y + g.interligne * 0.6)}"/>`;
    const nom = b.lignes.map((t, k) => `<text class="es-coupe__nom" x="${px(g.xEtiquette)}" y="${px(yTexte + k * g.interligne)}">${esc(t)}</text>`).join("");
    const plage = `<text class="es-coupe__plage" x="${px(g.xEtiquette)}" y="${px(yTexte + b.lignes.length * g.interligne)}">${esc(plageCourte(l))}</text>`;
    const cibles =
      `<rect class="es-coupe__cible" x="${px(x - g.pas / 2)}" y="${px(yTop - 4)}" width="${px(g.pas)}" height="${px(yBot - yTop + 8)}"/>` +
      `<rect class="es-coupe__cible" x="${px(g.xEtiquette - 4)}" y="${px(b.y - 2)}" width="${px(g.W - g.xEtiquette + 4)}" height="${px(b.hauteur + 2)}"/>`;
    o.push(`<a class="es-coupe__item es-coupe__item--${l.type}" ${attributsItem(ctx, m, l)}>${cibles}${filet}${traits.join("")}${nom}${plage}</a>`);
  }

  /* Conventions : trait tireté sur toute la largeur du tracé, étiquette posée dessous. */
  for (const l of m.conventions) {
    const yy = y(l.altitude_min_km as number);
    const texte = `${nomAffiche(ctx, l)} · ${plageCourte(l)}${aVerifier(l) ? " †" : ""}`;
    o.push(
      `<a class="es-coupe__item es-coupe__item--convention" ${attributsItem(ctx, m, l)}>` +
        `<rect class="es-coupe__cible" x="${px(xFilets)}" y="${px(yy - 5)}" width="${px(g.W - xFilets)}" height="22"/>` +
        `<line class="es-coupe__convention" x1="${px(xFilets)}" y1="${px(yy)}" x2="${px(xFinVoies)}" y2="${px(yy)}"/>` +
        `<text class="es-coupe__nom es-coupe__nom--convention" x="${px(g.xVoies)}" y="${px(yy + 13)}">${esc(texte)}</text></a>`,
    );
  }

  /* Repères physiques : marque sur l'axe, nommée en colonne large. */
  if (g.xRepere === null) {
    for (const r of m.reperes) {
      const ya = y(r.maxKm);
      const yb = y(r.minKm);
      o.push(
        r.minKm === r.maxKm
          ? `<line class="es-coupe__marque" x1="${px(g.xAxe)}" y1="${px(ya)}" x2="${px(g.xAxe + 7)}" y2="${px(ya)}"/>`
          : `<line class="es-coupe__marque es-coupe__marque--plage" x1="${px(g.xAxe + 3.5)}" y1="${px(ya)}" x2="${px(g.xAxe + 3.5)}" y2="${px(yb)}"/>`,
      );
    }
  } else {
    const xr = g.xRepere;
    const reperes = m.reperes.map((r) => {
      const ya = y(r.maxKm);
      const yb = y(r.minKm);
      const lignes = envelopper(`${r.libelle}${r.aVerifier ? " †" : ""}`, g.carsRepere);
      const hauteur = (lignes.length + 1) * g.interligne;
      return { r, ya, yb, lignes, hauteur, y: (ya + yb) / 2 - hauteur / 2 };
    });
    repartir(reperes, g.haut - 8, ySol + 6, 6);
    for (const e of reperes) {
      const { r, ya, yb } = e;
      const marque =
        r.minKm === r.maxKm
          ? `<line class="es-coupe__marque" x1="${px(g.xAxe - 7)}" y1="${px(ya)}" x2="${px(g.xAxe)}" y2="${px(ya)}"/>`
          : `<line class="es-coupe__marque es-coupe__marque--plage" x1="${px(g.xAxe - 3.5)}" y1="${px(ya)}" x2="${px(g.xAxe - 3.5)}" y2="${px(yb)}"/>`;
      const yTexte = e.y + g.interligne - 3;
      const yFilet = e.y + g.interligne * 0.6;
      const yAncre = Math.min(Math.max(yFilet, ya), yb);
      const filet = `<polyline class="es-coupe__filet es-coupe__filet--repere" points="${px(g.xAxe - 8)},${px(yAncre)} ${px(xr + 4)},${px(yFilet)}"/>`;
      const nom = e.lignes.map((t, k) => `<text class="es-coupe__repere" x="${px(xr)}" y="${px(yTexte + k * g.interligne)}" text-anchor="end">${esc(t)}</text>`).join("");
      const altitude = `<text class="es-coupe__plage" x="${px(xr)}" y="${px(yTexte + e.lignes.length * g.interligne)}" text-anchor="end">${esc(r.altitude)}</text>`;
      const cible = `<rect class="es-coupe__cible" x="0" y="${px(e.y - 2)}" width="${px(g.xAxe)}" height="${px(e.hauteur + 2)}"/>`;
      o.push(`<a class="es-coupe__item es-coupe__item--repere" ${attributsItem(ctx, m, r.ligne, `, repère ${r.libelle} à ${r.altitude}`)}>${cible}${filet}${marque}${nom}${altitude}</a>`);
    }
  }

  const hauteur = g.haut + g.H + g.bas;
  return `
                <svg class="es-coupe__svg es-coupe__svg--${g.variante}" viewBox="0 0 ${g.W} ${hauteur}" width="${g.W}" height="${hauteur}" role="group" aria-label="${esc(m.figure.titre)} : ${esc(m.figure.type_libelle.toLowerCase())}">
                  <defs><pattern id="es-hachures-${g.variante}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="es-coupe__hachure" x1="0" y1="0" x2="0" y2="6"/></pattern></defs>
                  ${o.join("\n                  ")}
                </svg>`;
}

function ficheLigne(l: LayerRow, m: CoupeVerticale, ctx: CtxFigure): Fiche {
  const c = ctx.corpus;
  const nom = nomAffiche(ctx, l);
  const contexte = `figure ${m.figure.id}, ligne ${l.ligne_source}`;
  const repere = l.repere_physique
    ? `${texteDonnees(l.repere_physique)}${l.repere_statut_verification === "to_verify" ? ` ${dague(true)}` : ""}${l.repere_source_ids.length ? `<span class="es-fiche__refs"> ${liensSources(l.repere_source_ids, ctx, contexte)}</span>` : ""}`
    : "";
  return {
    id: idFiche(m.figure.id, `L${l.ligne_source}`),
    titre: nom,
    sur: `${esc(libelle(c, "type_couche", l.type))} · ${esc(libelle(c, "usage_editorial", l.usage_editorial))}`,
    aVerifier: aVerifier(l),
    corps:
      champs([
        ["Nom dans le fichier", nom === l.couche_ou_regime ? "" : `<span class="es-mono">${esc(l.couche_ou_regime)}</span>`],
        ["Altitudes", `<span class="es-mono">${esc(plageLongue(l))}</span>`],
        ["Bornes définies par", l.bornes_definies_par ? esc(libelleOu(c, "bornes_definies_par", l.bornes_definies_par)) : ""],
        ["Milieu physique", texteDonnees(l.milieu_physique)],
        ["Contraintes", texteDonnees(l.contraintes_principales)],
        ["Satellites", texteDonnees(l.types_satellites)],
        ["Exemples", texteDonnees(l.exemples_concrets)],
        ["Repère physique", repere],
      ]) + ligneSources(l.source_ids, ctx, contexte),
  };
}

const GLYPHES: Readonly<Record<LayerRow["type"], string>> = {
  couche: `<rect class="es-coupe__bande" x="1" y="2" width="20" height="10"/>`,
  convention: `<line class="es-coupe__convention" x1="0" y1="7" x2="22" y2="7"/>`,
  regime_orbital: `<line class="es-coupe__barre" x1="2" y1="7" x2="20" y2="7"/><line class="es-coupe__borne" x1="2" y1="3" x2="2" y2="11"/><line class="es-coupe__borne" x1="20" y1="3" x2="20" y2="11"/>`,
  zone: `<rect class="es-coupe__zone" x="1" y="2" width="20" height="10"/>`,
};

const glyphe = (contenu: string) => `<svg class="es-legende__glyphe" viewBox="0 0 22 14" width="22" height="14" aria-hidden="true">${contenu}</svg>`;

export function VerticalAtmosphereMap(ctx: CtxFigure): string {
  const c = ctx.corpus;
  const m = coupeVerticale(c);
  const types = (Object.keys(c.manifeste.libelles.type_couche) as LayerRow["type"][]).filter((t) => m.lignes.some((l) => l.type === t));
  const legende = `
            <ul class="es-legende" aria-label="Légende">
              ${types.map((t) => `<li>${glyphe(GLYPHES[t])}${esc(libelle(c, "type_couche", t))}</li>`).join("")}
              <li>${glyphe(`<line class="es-coupe__barre" x1="10" y1="7" x2="22" y2="7"/><line class="es-coupe__barre es-coupe__barre--ouverte" x1="0" y1="7" x2="10" y2="7"/>`)}Borne non définie par la source</li>
              <li>${glyphe(`<line class="es-coupe__marque" x1="4" y1="7" x2="18" y2="7"/>`)}Repère physique</li>
              <li>${dague(true)}</li>
            </ul>`;
  const filtre = filtreBoutons(
    "usage",
    "Usage",
    m.figure.filtres_usage.map((f) => ({ libelle: f.libelle, valeurs: f.valeurs })),
  );
  const listeReperes = `
                <div class="es-coupe__liste es-coupe__liste--reperes">
                  <p class="es-libelle">Repères physiques</p>
                  <ul>${m.reperes.map((r) => `<li><a class="es-puce es-puce--repere" ${attributsItem(ctx, m, r.ligne, `, repère ${r.libelle} à ${r.altitude}`)}><span>${esc(r.libelle)}${r.aVerifier ? dague() : ""}</span> <span class="es-mono">${esc(r.altitude)}</span></a></li>`).join("")}</ul>
                </div>`;
  const listeSansBorne = m.sansBorne.length
    ? `
                <div class="es-coupe__liste">
                  <p class="es-libelle">Sans borne chiffrée dans le jeu de données, donc hors tracé</p>
                  <ul>${m.sansBorne.map((l) => `<li><a class="es-puce es-puce--${l.type}" ${attributsItem(ctx, m, l)}><span>${esc(nomAffiche(ctx, l))}${aVerifier(l) ? dague() : ""}</span> <span class="es-puce__type">${esc(libelle(c, "type_couche", l.type).toLowerCase())}${l.borne_max_ouverte ? ", borne haute ouverte" : ""}</span></a></li>`).join("")}</ul>
                </div>`
    : "";
  const plan = `${tracer(m, LARGE, ctx)}${tracer(m, ETROITE, ctx)}${listeReperes}${listeSansBorne}`;
  const fiches = m.lignes.map((l) => ficheLigne(l, m, ctx));
  return cadreFigure(m.figure, ctx, {
    classe: "es-coupe",
    modeFiltre: "estomper",
    corps: `
            <div class="es-fig__outils">${filtre}${legende}
            </div>${duo(plan, volet(fiches, "Sélectionnez une couche, un régime ou un repère pour afficher sa fiche."))}`,
    sourceIds: sourcesUniques(m.lignes.flatMap((l) => [l.source_ids, l.repere_source_ids])),
  });
}
