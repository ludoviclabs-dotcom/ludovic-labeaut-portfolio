/**
 * Sélecteurs des six figures du dossier : ce que chaque composant affiche, calculé depuis les
 * fichiers de données et les réglages du manifeste (data/espace_dossier.json).
 *
 * Aucune valeur n'est écrite ici : altitudes, états de la matrice, compteurs et listes de filtres
 * sortent des lignes chargées. Les composants de rendu (rendu/figures) ne font que mettre en page.
 */
import { AggregationRefusedError, assertAggregable, type MotifRefus } from "./citation_resolver.ts";
import { CHEMIN_MANIFESTE, DataError } from "./load.ts";
import type {
  ActorRow,
  Corpus,
  CounterspaceContexteRow,
  CounterspaceRow,
  DependencyRow,
  EconomyRow,
  FamilleLibelles,
  FigureComparateur,
  FigureCoupe,
  FigureFrise,
  FigureGraphe,
  FigureManifest,
  FigureMatrice,
  FigureRepertoire,
  LayerRow,
  TimelineRow,
  TypeVerrou,
  UsageEditorial,
  VecteurSwf,
} from "./types.ts";

/* ---------- Manifeste : figure par type, libellés ---------- */

export function figureDeType<T extends FigureManifest["type"]>(c: Corpus, type: T): Extract<FigureManifest, { type: T }> {
  const f = c.manifeste.figures.find((x) => x.type === type);
  if (!f) throw new DataError(`${CHEMIN_MANIFESTE} : aucune figure de type « ${type} »`);
  return f as Extract<FigureManifest, { type: T }>;
}

/** Libellé d'un code d'énumération ; un code sans libellé arrête le build. */
export function libelle(c: Corpus, famille: FamilleLibelles, code: string): string {
  const v = c.manifeste.libelles[famille]?.[code];
  if (v === undefined) throw new DataError(`${CHEMIN_MANIFESTE} : libellé absent pour ${famille} « ${code} »`);
  return v;
}

/** Libellé d'affichage facultatif : à défaut, la valeur du fichier telle quelle. */
export const libelleOu = (c: Corpus, famille: FamilleLibelles, code: string): string => c.manifeste.libelles[famille]?.[code] ?? code;

export const libellePays = (c: Corpus, code: string): string => c.manifeste.perimetre.find((p) => p.code === code)?.libelle ?? code;

/* ====================================================================================== */
/* Fig. 1.1 : coupe verticale                                                             */
/* ====================================================================================== */

export interface EchelleLog {
  readonly maxKm: number;
  /** Position entre 0 (sol) et 1 (sommet de l'échelle) : log10(1 + altitude), bornée à l'échelle. */
  position(km: number): number;
}

export function echelleLog(maxKm: number): EchelleLog {
  if (!(maxKm > 0)) throw new DataError(`échelle logarithmique : sommet invalide (${maxKm})`);
  const d = Math.log10(1 + maxKm);
  return { maxKm, position: (km) => Math.log10(1 + Math.min(Math.max(km, 0), maxKm)) / d };
}

export interface SegmentRepere {
  /** Segment de `repere_physique`, tel qu'écrit dans le fichier. */
  readonly texte: string;
  readonly minKm: number | null;
  readonly maxKm: number | null;
  /** Altitude telle qu'écrite (« ~415 km », « 400–600 km ») ; null si le segment n'en donne pas. */
  readonly altitude: string | null;
}

/** Séparateurs de milliers admis dans les fichiers : espace, insécable, fine insécable. */
const FINE_INSECABLE = String.fromCharCode(0x202f);
const ESPACES = ` ${String.fromCharCode(0x00a0)}${FINE_INSECABLE}`;
const ENTIER = String.raw`\d{1,3}(?:[${ESPACES}]\d{3})+|\d+`;
const RE_ALTITUDE = new RegExp(String.raw`(~\s*)?(${ENTIER})(,\d+)?(?:\s*-\s*(${ENTIER})(,\d+)?)?\s*(millions? de km|km)(?![a-z])`);

const versNombre = (entier: string, decimales: string | undefined) => Number(entier.replace(new RegExp(`[${ESPACES}]`, "g"), "") + (decimales ? `.${decimales.slice(1)}` : ""));

/** Découpe `repere_physique` sur « ; » et lit, dans chaque segment, la première altitude exprimée en km. */
export function segmentsRepere(texte: string): SegmentRepere[] {
  return texte
    .split(/\s*;\s*/)
    .filter((s) => s.length > 0)
    .map((segment): SegmentRepere => {
      const m = RE_ALTITUDE.exec(segment);
      if (!m) return { texte: segment, minKm: null, maxKm: null, altitude: null };
      const facteur = (m[6] as string).startsWith("million") ? 1_000_000 : 1;
      const min = versNombre(m[2] as string, m[3]) * facteur;
      const max = m[4] ? versNombre(m[4], m[5]) * facteur : min;
      return {
        texte: segment,
        minKm: min,
        maxKm: max,
        altitude: m[0].replace(/~\s*/, "~").replace(/\s*-\s*/, "–").replace(new RegExp(String.raw`(\d)[${ESPACES}](?=\d)`, "g"), `$1${FINE_INSECABLE}`),
      };
    });
}

export interface RepereCoupe {
  readonly ligne: LayerRow;
  readonly libelle: string;
  readonly minKm: number;
  readonly maxKm: number;
  readonly altitude: string;
  readonly aVerifier: boolean;
}

export interface CoupeVerticale {
  readonly figure: FigureCoupe;
  readonly echelle: EchelleLog;
  readonly graduations: readonly number[];
  readonly lignes: readonly LayerRow[];
  /** Couches atmosphériques bornées, du sol vers le haut. */
  readonly couches: readonly LayerRow[];
  readonly conventions: readonly LayerRow[];
  /** Régimes et zones dont une borne au moins est chiffrée, donc traçables sur l'échelle. */
  readonly barres: readonly LayerRow[];
  /** Entrées sans borne chiffrée : listées, jamais tracées. */
  readonly sansBorne: readonly LayerRow[];
  readonly reperes: readonly RepereCoupe[];
  /** Altitude de la convention (ligne de Kármán), d'où partent les tracés sans borne basse ; 0 à défaut. */
  readonly plancherOrbital: number;
}

/** Une couche ou une convention se trace si ses deux bornes sont chiffrées ; un régime, dès qu'une borne l'est. */
export function estTracable(l: LayerRow): boolean {
  if (l.type === "couche" || l.type === "convention") return l.altitude_min_km !== null && l.altitude_max_km !== null;
  return l.altitude_max_km !== null || (l.altitude_min_km !== null && l.borne_max_ouverte);
}

export const correspondUsage = (valeurs: readonly UsageEditorial[], usage: UsageEditorial) => valeurs.length === 0 || valeurs.includes(usage);

export function coupeVerticale(c: Corpus): CoupeVerticale {
  const figure = figureDeType(c, "coupe_verticale");
  const g = figure.graduations_km;
  if (g.length < 2 || g.some((v, i) => v < 0 || (i > 0 && v <= (g[i - 1] as number)))) {
    throw new DataError(`${CHEMIN_MANIFESTE} : figure ${figure.id} : graduations_km doit être croissante et positive`);
  }
  const echelle = echelleLog(g[g.length - 1] as number);
  const tracables = c.layers.filter(estTracable);
  const hors = tracables.find((l) => (l.altitude_max_km ?? l.altitude_min_km ?? 0) > echelle.maxKm);
  if (hors) throw new DataError(`${c.chemins.layers} : ligne ${hors.ligne_source} : altitude au-delà de l'échelle (${echelle.maxKm} km)`);

  const reperes = figure.reperes.map((r): RepereCoupe => {
    const ligne = c.layers.find((l) => l.ligne_source === r.ligne);
    if (!ligne) throw new DataError(`${CHEMIN_MANIFESTE} : figure ${figure.id} : repère sur la ligne ${r.ligne}, absente de ${c.chemins.layers}`);
    const s = segmentsRepere(ligne.repere_physique)[r.segment];
    if (!s || s.minKm === null || s.maxKm === null || s.altitude === null) {
      throw new DataError(`${c.chemins.layers} : ligne ${r.ligne} : le segment ${r.segment} de repere_physique ne donne pas d'altitude en km`);
    }
    if (s.maxKm > echelle.maxKm) throw new DataError(`${c.chemins.layers} : ligne ${r.ligne} : repère au-delà de l'échelle`);
    return { ligne, libelle: r.libelle, minKm: s.minKm, maxKm: s.maxKm, altitude: s.altitude, aVerifier: ligne.repere_statut_verification === "to_verify" };
  });

  const convention = c.layers.find((l) => l.type === "convention" && estTracable(l));
  return {
    figure,
    echelle,
    graduations: g,
    lignes: c.layers,
    couches: tracables.filter((l) => l.type === "couche").sort((a, b) => (a.altitude_min_km as number) - (b.altitude_min_km as number)),
    conventions: tracables.filter((l) => l.type === "convention"),
    barres: tracables.filter((l) => l.type === "regime_orbital" || l.type === "zone"),
    sansBorne: c.layers.filter((l) => !estTracable(l)),
    reperes,
    plancherOrbital: convention?.altitude_min_km ?? 0,
  };
}

/* ====================================================================================== */
/* Fig. 2.1 : frise double piste                                                          */
/* ====================================================================================== */

export interface Frise {
  readonly figure: FigureFrise;
  /** Événements par année croissante, puis dans l'ordre du fichier. */
  readonly evenements: readonly TimelineRow[];
  readonly pistes: readonly TimelineRow["piste"][];
  readonly encart: { readonly evenement: TimelineRow; readonly debut: number; readonly fin: number; readonly titre: string };
}

export const dansInflexion = (f: Frise, e: TimelineRow) => e.annee >= f.encart.debut && e.annee <= f.encart.fin;

export function frise(c: Corpus): Frise {
  const figure = figureDeType(c, "frise");
  const evenements = c.timeline.map((e, i) => ({ e, i })).sort((a, b) => a.e.annee - b.e.annee || a.i - b.i).map((x) => x.e);
  const { event_id, debut, fin, titre } = figure.encart;
  const evenement = c.timeline.find((e) => e.event_id === event_id);
  if (!evenement) throw new DataError(`${CHEMIN_MANIFESTE} : figure ${figure.id} : encart sur ${event_id}, absent de ${c.chemins.timeline}`);
  if (evenement.annee < debut || evenement.annee > fin) {
    throw new DataError(`${CHEMIN_MANIFESTE} : figure ${figure.id} : ${event_id} (${evenement.annee}) hors de la période ${debut}-${fin}`);
  }
  const pistes = Object.keys(c.manifeste.libelles.piste) as TimelineRow["piste"][];
  return { figure, evenements, pistes, encart: { evenement, debut, fin, titre } };
}

/* ====================================================================================== */
/* Fig. 2.2 : comparateur de périmètres                                                   */
/* ====================================================================================== */

export interface OngletComparateur {
  readonly famille: string;
  readonly libelle: string;
  /** Une colonne par ligne de la famille, dans l'ordre du fichier. */
  readonly lignes: readonly EconomyRow[];
  /** Motif pour lequel le moteur refuse d'additionner ou de moyenner ces colonnes ; null s'il l'accepterait. */
  readonly refus: MotifRefus | null;
}

export function comparateur(c: Corpus): { readonly figure: FigureComparateur; readonly onglets: readonly OngletComparateur[] } {
  const figure = figureDeType(c, "comparateur");
  const onglets = figure.onglets.map((o): OngletComparateur => {
    const lignes = c.economy.filter((r) => r.famille_agregation === o.famille);
    if (lignes.length === 0) throw new DataError(`${CHEMIN_MANIFESTE} : figure ${figure.id} : famille « ${o.famille} » absente de ${c.chemins.economy}`);
    let refus: MotifRefus | null = null;
    try {
      assertAggregable(lignes);
    } catch (e) {
      if (!(e instanceof AggregationRefusedError)) throw e;
      refus = e.motif;
    }
    return { famille: o.famille, libelle: o.libelle, lignes, refus };
  });
  return { figure, onglets };
}

/* ====================================================================================== */
/* Fig. 4.1 : répertoire des acteurs                                                      */
/* ====================================================================================== */

/** Valeur de filtre des acteurs sans groupe parent. */
export const SANS_GROUPE = "-";

/** Clé de catégorie d'un acteur : la catégorie, précisée par la sous-catégorie quand elle existe. */
export const cleCategorie = (a: ActorRow) => (a.sous_categorie ? `${a.categorie}:${a.sous_categorie}` : a.categorie);

/** Groupes parents d'un acteur : « Airbus + Safran » donne deux groupes. */
export const groupesDe = (a: ActorRow): string[] => (a.groupe_parent ? a.groupe_parent.split(/\s*\+\s*/).filter(Boolean) : []);

export interface FiltreActeurs {
  readonly pays?: string;
  readonly categorie?: string;
  readonly groupe?: string;
}

/** Filtres croisés du répertoire ; la même règle est appliquée dans le navigateur (espace.js). */
export function filtrerActeurs(acteurs: readonly ActorRow[], f: FiltreActeurs): ActorRow[] {
  return acteurs.filter(
    (a) =>
      (!f.pays || a.pays === f.pays) &&
      (!f.categorie || cleCategorie(a) === f.categorie) &&
      (!f.groupe || (f.groupe === SANS_GROUPE ? groupesDe(a).length === 0 : groupesDe(a).includes(f.groupe))),
  );
}

export interface Repertoire {
  readonly figure: FigureRepertoire;
  /** Acteurs dont la colonne de publication (publier_v1) vaut vrai, dans l'ordre du périmètre puis du fichier. */
  readonly publies: readonly ActorRow[];
  readonly total: number;
  readonly enAttente: number;
  readonly pays: readonly string[];
  readonly categories: readonly string[];
  readonly groupes: readonly string[];
  readonly avecSansGroupe: boolean;
}

export function repertoire(c: Corpus): Repertoire {
  const figure = figureDeType(c, "repertoire");
  if (figure.filtre !== "publier_v1") throw new DataError(`${CHEMIN_MANIFESTE} : figure ${figure.id} : filtre de publication « ${figure.filtre} » inconnu`);
  const ordrePays = c.manifeste.perimetre.map((p) => p.code);
  const rang = (p: string) => (ordrePays.includes(p) ? ordrePays.indexOf(p) : ordrePays.length);
  const publies = c.actors
    .map((a, i) => ({ a, i }))
    .filter((x) => x.a.publier_v1)
    .sort((x, y) => rang(x.a.pays) - rang(y.a.pays) || x.i - y.i)
    .map((x) => x.a);
  const nonVerifie = publies.find((a) => a.statut_verification !== "verified");
  if (nonVerifie) throw new DataError(`${c.chemins.actors} : ligne ${nonVerifie.ligne_source} : acteur publié sans être vérifié`);
  const ordreCategories = Object.keys(c.manifeste.libelles.categorie);
  const categories = [...new Set(publies.map(cleCategorie))].sort((a, b) => ordreCategories.indexOf(a) - ordreCategories.indexOf(b));
  for (const k of categories) libelle(c, "categorie", k);
  return {
    figure,
    publies,
    total: c.actors.length,
    enAttente: c.actors.length - publies.length,
    pays: [...new Set(publies.map((a) => a.pays))],
    categories,
    groupes: [...new Set(publies.flatMap(groupesDe))].sort((a, b) => a.localeCompare(b, "fr")),
    avecSansGroupe: publies.some((a) => groupesDe(a).length === 0),
  };
}

/* ====================================================================================== */
/* Fig. 5.1 : matrice contre-espace                                                       */
/* ====================================================================================== */

export type EtatCellule = "documentee_verifiee" | "documentee_a_verifier" | "hors_capacite" | "non_renseignee";

export const ETATS_CELLULE: readonly EtatCellule[] = ["documentee_verifiee", "documentee_a_verifier", "hors_capacite", "non_renseignee"];

/**
 * État d'une case (pays, vecteur) d'après `statut_capacite` et `statut_verification` :
 * une capacité documentée et vérifiée l'emporte ; à défaut une capacité documentée à vérifier ;
 * à défaut tout autre statut (planifiée, intérêt, doctrine, préoccupation, engagement) classe la
 * case hors capacité démontrée ; sinon elle n'est pas renseignée.
 */
export function etatCellule(lignes: readonly CounterspaceRow[]): EtatCellule {
  const documentees = lignes.filter((l) => l.statut_capacite === "documentee");
  if (documentees.some((l) => l.statut_verification === "verified")) return "documentee_verifiee";
  if (documentees.length > 0) return "documentee_a_verifier";
  if (lignes.some((l) => l.statut_capacite !== "non_renseigne")) return "hors_capacite";
  return "non_renseignee";
}

export interface CelluleMatrice {
  readonly pays: string;
  readonly vecteur: VecteurSwf;
  readonly etat: EtatCellule;
  /** Lignes de la case : capacités documentées d'abord, puis par année décroissante. */
  readonly lignes: readonly CounterspaceRow[];
}

export interface MatriceContreEspace {
  readonly figure: FigureMatrice;
  readonly pays: readonly string[];
  readonly vecteurs: readonly VecteurSwf[];
  readonly cellules: readonly CelluleMatrice[];
  readonly totaux: Readonly<Record<EtatCellule, number>>;
  readonly horsMatrice: readonly CounterspaceContexteRow[];
}

export function matriceContreEspace(c: Corpus): MatriceContreEspace {
  const figure = figureDeType(c, "matrice");
  const pays = c.manifeste.perimetre.map((p) => p.code);
  const vecteurs = Object.keys(c.manifeste.libelles.vecteur_swf) as VecteurSwf[];
  const horsGrille = c.counterspace.find((l) => !pays.includes(l.pays) || !vecteurs.includes(l.vecteur_swf));
  if (horsGrille) throw new DataError(`${c.chemins.counterspace} : ${horsGrille.id} : « ${horsGrille.pays} / ${horsGrille.vecteur_swf} » hors de la matrice`);
  const rang = (l: CounterspaceRow) => (l.statut_capacite === "documentee" ? 0 : 1);
  const cellules = pays.flatMap((p) =>
    vecteurs.map((v): CelluleMatrice => {
      const lignes = c.counterspace
        .filter((l) => l.pays === p && l.vecteur_swf === v)
        .sort((a, b) => rang(a) - rang(b) || Number(b.annee || 0) - Number(a.annee || 0));
      return { pays: p, vecteur: v, etat: etatCellule(lignes), lignes };
    }),
  );
  const totaux = Object.fromEntries(ETATS_CELLULE.map((e) => [e, cellules.filter((x) => x.etat === e).length])) as Record<EtatCellule, number>;
  return { figure, pays, vecteurs, cellules, totaux, horsMatrice: c.counterspaceContexte };
}

/* ====================================================================================== */
/* Fig. 6.1 : carte des dépendances                                                       */
/* ====================================================================================== */

export interface Dependances {
  readonly figure: FigureGraphe;
  readonly lignes: readonly DependencyRow[];
  /** Types de verrou présents, dans l'ordre des libellés du manifeste. */
  readonly types: readonly TypeVerrou[];
  readonly verifiees: number;
  readonly aVerifier: number;
}

export const filtrerDependances = (lignes: readonly DependencyRow[], type: TypeVerrou | null) => (type ? lignes.filter((l) => l.type_verrou === type) : [...lignes]);

export function dependances(c: Corpus): Dependances {
  const figure = figureDeType(c, "graphe");
  const ordre = Object.keys(c.manifeste.libelles.type_verrou) as TypeVerrou[];
  const types = ordre.filter((t) => c.dependencies.some((l) => l.type_verrou === t));
  for (const l of c.dependencies) libelle(c, "type_verrou", l.type_verrou);
  return {
    figure,
    lignes: c.dependencies,
    types,
    verifiees: c.dependencies.filter((l) => l.statut_verification === "verified").length,
    aVerifier: c.dependencies.filter((l) => l.statut_verification === "to_verify").length,
  };
}
