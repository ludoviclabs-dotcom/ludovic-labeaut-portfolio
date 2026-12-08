/**
 * Carte du dossier Espace sur la page /publications : titre, chiffres clés, sommaire et couverture.
 *
 * Rien n'est écrit ici à la main : les textes viennent du manifeste et du texte éditorial, les chiffres
 * des fichiers de données et du registre, les altitudes de la couverture de layers_orbits.csv.
 * Un chiffre introuvable ou non vérifié arrête la génération de la page.
 */
import { coupeVerticale, echelleLog, libelle, libelleOu, repertoire } from "./figures.ts";
import { DataError } from "./load.ts";
import type { Corpus, LayerRow } from "./types.ts";

const FINE_INSECABLE = String.fromCharCode(0x202f);

/** Entier avec séparateur de milliers (espace fine insécable), comme le reste du site. */
const entier = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, FINE_INSECABLE);

/** Altitude en km : « 35 786 », ou « 1,5 M » au-delà du million. */
export function altitudeKm(km: number): string {
  if (km >= 1_000_000) return `${String(km / 1_000_000).replace(".", ",")}${FINE_INSECABLE}M`;
  return entier(km);
}

export interface ChiffreCle {
  readonly value: string;
  readonly label: string;
}

/** Graduation de la couverture : position entre 0 (sol) et 1 (sommet de l'échelle). */
export interface RepereCouverture {
  readonly nom: string;
  readonly km: number;
  /** Altitude lisible, sans unité (« 35 786 », « 1,5 M »). */
  readonly valeur: string;
  readonly position: number;
}

export interface BarreCouverture {
  readonly nom: string;
  readonly minKm: number;
  readonly maxKm: number;
  readonly debut: number;
  readonly fin: number;
}

export interface Couverture {
  readonly caption: string;
  readonly legende: readonly string[];
  readonly label: string;
  readonly note: string;
  /** Chiffre mis en avant sur la couverture (« 35 786 km »). */
  readonly highlight: string;
  readonly sommetKm: number;
  /** Repères dans l'ordre croissant : sol, ligne de Kármán, orbite géostationnaire, Lune, L2. */
  readonly reperes: readonly RepereCouverture[];
  readonly barres: readonly BarreCouverture[];
}

export interface CarteEspace {
  readonly titre: string;
  readonly standfirst: string;
  readonly chapitres: readonly string[];
  readonly nbFigures: number;
  readonly badge: string;
  readonly meta: string;
  readonly kpis: readonly ChiffreCle[];
  readonly couverture: Couverture;
}

function ligne(c: Corpus, debut: string): LayerRow {
  const l = c.layers.find((x) => x.couche_ou_regime.startsWith(debut));
  if (!l) throw new DataError(`layers_orbits.csv : aucune ligne « ${debut}… » pour la couverture`);
  return l;
}

function bornes(l: LayerRow): { min: number; max: number } {
  if (l.altitude_max_km === null) throw new DataError(`layers_orbits.csv : « ${l.couche_ou_regime} » sans borne haute chiffrée`);
  return { min: l.altitude_min_km ?? 0, max: l.altitude_max_km };
}

/** Altitude d'un repère physique déclaré dans la coupe verticale du manifeste, lue par le sélecteur de la figure 1.1. */
function repere(c: Corpus, libelleRepere: string): { km: number; nom: string } {
  const r = coupeVerticale(c).reperes.find((x) => x.libelle === libelleRepere);
  if (!r) throw new DataError(`manifeste : repère « ${libelleRepere} » absent de la coupe verticale`);
  return { km: r.minKm, nom: r.libelle };
}

/** Économie spatiale mondiale 2025 au périmètre de la Space Foundation : une seule ligne, vérifiée. */
function economieMonde(c: Corpus): { valeur: number; unite: string; devise: string } {
  const lignes = c.economy.filter(
    (r) =>
      r.code_indicateur === "economie_spatiale_totale" &&
      r.pays_ou_zone === "Monde" &&
      r.annee === "2025" &&
      r.methodologie_source === "Space Foundation",
  );
  if (lignes.length !== 1) {
    throw new DataError(`economy_metrics.csv : ${lignes.length} lignes pour l'économie spatiale mondiale 2025 (Space Foundation), une seule attendue`);
  }
  const [r] = lignes;
  if (!r || r.statut_verification !== "verified" || r.unite !== "Md" || !r.devise) {
    throw new DataError("economy_metrics.csv : économie spatiale mondiale 2025 (Space Foundation) non vérifiée ou sans unité");
  }
  return { valeur: r.valeur, unite: r.unite, devise: r.devise };
}

const dateLongue = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function carteEspace(c: Corpus): CarteEspace {
  const m = c.manifeste;
  const nbFigures = m.figures.length;
  const chapitres = c.editorial.chapters.map((ch) => ch.titre);

  /* --- chiffres clés --- */
  const eco = economieMonde(c);
  const acteurs = repertoire(c).publies.length;
  const sources = c.registre.sources.length;
  const puissances = m.perimetre.map((p) => p.libelle);
  const liste = `${puissances.slice(0, -1).join(", ")} et ${puissances[puissances.length - 1]}`;
  const kpis: ChiffreCle[] = [
    {
      value: `${entier(eco.valeur)}${FINE_INSECABLE}${eco.unite}${FINE_INSECABLE}${eco.devise}`,
      label: "d'économie spatiale mondiale en 2025, au périmètre de la Space Foundation : d'autres sources mesurent autrement, et le dossier ne les additionne pas",
    },
    { value: String(acteurs), label: `acteurs vérifiés, répartis entre ${puissances.length} puissances spatiales : ${liste}` },
    { value: String(sources), label: "sources datées au registre : chaque fait du dossier renvoie à l'une d'elles" },
  ];

  /* --- couverture : coupe verticale logarithmique --- */
  const coupe = m.figures.find((x) => x.type === "coupe_verticale");
  if (!coupe || coupe.type !== "coupe_verticale") throw new DataError("manifeste : figure de type « coupe_verticale » absente");
  const sommetKm = Math.max(...coupe.graduations_km);
  const echelle = echelleLog(sommetKm);
  const rep = (nom: string, km: number): RepereCouverture => ({ nom, km, valeur: altitudeKm(km), position: echelle.position(km) });
  const nomRegime = (l: LayerRow) => libelleOu(c, "couche_ou_regime", l.couche_ou_regime);

  const lKarman = ligne(c, "Ligne de Karman");
  const karmanKm = bornes(lKarman).max;
  const lLeo = ligne(c, "LEO");
  const lMeo = ligne(c, "MEO");
  const lGeo = ligne(c, "GEO");
  const geo = repere(c, "Télécoms et météo (GEO)");
  const lune = repere(c, "Lune");
  const l2 = repere(c, "L2 (Webb)");
  const barre = (l: LayerRow): BarreCouverture => {
    const { min, max } = bornes(l);
    const bas = Math.max(min, karmanKm);
    return { nom: nomRegime(l), minKm: bas, maxKm: max, debut: echelle.position(bas), fin: echelle.position(max) };
  };

  const reperes = [
    rep("0", 0),
    rep(libelle(c, "couche_ou_regime", lKarman.couche_ou_regime), karmanKm),
    rep(nomRegime(lGeo), geo.km),
    rep(lune.nom, lune.km),
    rep(l2.nom, l2.km),
  ];
  const couverture: Couverture = {
    caption: coupe.titre,
    legende: ["Échelle logarithmique", "altitude en km"],
    label: `Coupe verticale en échelle logarithmique, du sol à ${altitudeKm(sommetKm)}${FINE_INSECABLE}km : ${reperes
      .slice(1)
      .map((r) => `${r.nom}, ${r.valeur}${FINE_INSECABLE}km`)
      .join(" ; ")}`,
    note: `${c.layers.length} lignes de layers_orbits.csv · repères en km`,
    highlight: `${altitudeKm(geo.km)}${FINE_INSECABLE}km`,
    sommetKm,
    reperes,
    barres: [barre(lLeo), barre(lMeo), barre(lGeo)],
  };

  return {
    titre: m.titre,
    standfirst: m.chapo,
    chapitres,
    nbFigures,
    badge: `${nbFigures} figures`,
    meta: `Coupure du ${dateLongue(c.editorial.meta.date_coupure_dossier)} · ${chapitres.length} chapitres · ${nbFigures} figures · conçu avec Claude`,
    kpis,
    couverture,
  };
}
