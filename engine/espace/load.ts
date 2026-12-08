/**
 * Chargement typé de toutes les données du dossier Espace, au build.
 *
 * Les emplacements ne sont pas codés ici : le texte éditorial (data/editorial_chapters.json) déclare
 * ses jeux de données dans `meta.donnees`, et le manifeste (data/espace_dossier.json) celui des
 * divergences. Toute valeur hors des énumérations attendues arrête le chargement (DataError).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./csv.ts";
import type {
  ActorRow,
  ChampIncertain,
  CheminsDonnees,
  Corpus,
  CounterspaceContexteRow,
  CounterspaceRow,
  DependencyRow,
  DivergenceRow,
  DossierManifest,
  EconomyRow,
  Editorial,
  GlossaryEntry,
  GlossaryTheme,
  LayerRow,
  Registre,
  Source,
  Statut,
  StatutNote,
  TimelineRow,
} from "./types.ts";

export const CHEMIN_EDITORIAL = "data/editorial_chapters.json";
export const CHEMIN_MANIFESTE = "data/espace_dossier.json";

export class DataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataError";
  }
}

const STATUTS: readonly Statut[] = ["verified", "to_verify"];
const STATUTS_NOTE: readonly StatutNote[] = ["verified", "to_verify", "editorial"];

/** Découpe une cellule « A;B ; C » en identifiants, sans entrée vide. */
export function splitIds(valeur: string | null | undefined): string[] {
  if (!valeur) return [];
  return valeur
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s !== "");
}

/** Accès typé aux cellules d'une ligne CSV, avec la position dans le fichier pour les messages. */
class Ligne {
  private readonly ou: string;
  private readonly valeurs: Readonly<Record<string, string>>;

  constructor(fichier: string, numero: number, valeurs: Readonly<Record<string, string>>) {
    this.ou = `${fichier}, ligne ${numero}`;
    this.valeurs = valeurs;
  }

  private brut(col: string): string {
    const v = this.valeurs[col];
    if (v === undefined) throw new DataError(`${this.ou} : colonne absente « ${col} »`);
    return v;
  }

  texte(col: string): string {
    return this.brut(col);
  }

  texteOuNull(col: string): string | null {
    const v = this.brut(col).trim();
    return v === "" ? null : v;
  }

  nombre(col: string): number {
    const n = this.nombreOuNull(col);
    if (n === null) throw new DataError(`${this.ou} : « ${col} » vide, nombre attendu`);
    return n;
  }

  nombreOuNull(col: string): number | null {
    const v = this.brut(col).trim();
    if (v === "") return null;
    if (!/^-?\d+(\.\d+)?$/.test(v)) throw new DataError(`${this.ou} : « ${col} » = « ${v} », nombre attendu`);
    return Number(v);
  }

  booleen(col: string): boolean {
    const v = this.brut(col).trim().toLowerCase();
    if (v === "true") return true;
    if (v === "false") return false;
    throw new DataError(`${this.ou} : « ${col} » = « ${v} », booléen attendu`);
  }

  enumere<T extends string>(col: string, permis: readonly T[]): T {
    const v = this.brut(col).trim();
    if (!(permis as readonly string[]).includes(v)) {
      throw new DataError(`${this.ou} : « ${col} » = « ${v} », attendu ${permis.join(" | ")}`);
    }
    return v as T;
  }

  enumereOuNull<T extends string>(col: string, permis: readonly T[]): T | null {
    return this.brut(col).trim() === "" ? null : this.enumere(col, permis);
  }

  ids(col: string): string[] {
    return splitIds(this.brut(col));
  }
}

function lireTexte(racine: string, relatif: string): string {
  try {
    return readFileSync(path.join(racine, relatif), "utf8");
  } catch (e) {
    throw new DataError(`fichier introuvable : ${relatif} (${(e as Error).message})`);
  }
}

function lireJson<T>(racine: string, relatif: string): T {
  try {
    return JSON.parse(lireTexte(racine, relatif)) as T;
  } catch (e) {
    if (e instanceof DataError) throw e;
    throw new DataError(`${relatif} : JSON invalide (${(e as Error).message})`);
  }
}

function lireCsv<T>(racine: string, relatif: string, convertir: (l: Ligne) => T): T[] {
  const nom = path.posix.basename(relatif);
  const table = parseCsv(lireTexte(racine, relatif), nom);
  return table.lignes.map(({ numero, valeurs }) => convertir(new Ligne(nom, numero, valeurs)));
}

/** Retrouve, dans la liste déclarée par le texte éditorial, le chemin d'un fichier par son nom. */
function cheminDeclare(donnees: readonly string[], nom: string): string {
  const trouves = donnees.filter((d) => path.posix.basename(d) === nom);
  if (trouves.length !== 1) {
    throw new DataError(`${CHEMIN_EDITORIAL} : meta.donnees doit déclarer ${nom} une fois (trouvé ${trouves.length})`);
  }
  return trouves[0] as string;
}

function verifierEditorial(ed: Editorial): Editorial {
  if (!Array.isArray(ed.chapters)) throw new DataError(`${CHEMIN_EDITORIAL} : chapters absent`);
  for (const ch of ed.chapters) {
    for (const n of ch.margin_notes) {
      if (!STATUTS_NOTE.includes(n.statut)) {
        throw new DataError(`${CHEMIN_EDITORIAL} : chapitre ${ch.numero}, note ${n.id} : statut « ${n.statut} » inconnu`);
      }
      if (!Array.isArray(n.source_ids)) {
        throw new DataError(`${CHEMIN_EDITORIAL} : chapitre ${ch.numero}, note ${n.id} : source_ids doit être une liste`);
      }
    }
  }
  return ed;
}

/** Valeur sentinelle du registre pour une information non encore établie (conventions.valeur_inconnue). */
export const VALEUR_A_VERIFIER = "A_VERIFIER";
const CHAMPS_INCERTAINS: readonly ChampIncertain[] = ["date_publication", "date_coupure_donnees", "identifiant_perenne", "url_canonique"];

function verifierRegistre(reg: Registre, fichier: string): Registre {
  const sources: Source[] = reg.sources.map((brute) => {
    const s: Omit<Source, "champs_a_verifier"> = brute;
    if (!["primary", "secondary"].includes(s.niveau)) {
      throw new DataError(`${fichier} : ${s.source_id} : niveau « ${s.niveau} » inconnu`);
    }
    if (!STATUTS.includes(s.statut)) throw new DataError(`${fichier} : ${s.source_id} : statut « ${s.statut} » inconnu`);
    const champs_a_verifier = CHAMPS_INCERTAINS.filter((k) => s[k] === VALEUR_A_VERIFIER);
    const sans = (k: ChampIncertain) => (s[k] === VALEUR_A_VERIFIER ? null : (s[k] ?? null));
    const url = sans("url_canonique");
    if (url !== null && !/^https?:\/\//.test(url)) throw new DataError(`${fichier} : ${s.source_id} : url_canonique « ${url} » n'est pas une URL http(s)`);
    return {
      ...s,
      date_publication: sans("date_publication"),
      date_coupure_donnees: sans("date_coupure_donnees"),
      identifiant_perenne: sans("identifiant_perenne"),
      url_canonique: url,
      note: s.note ?? null,
      champs_a_verifier,
    };
  });
  return { ...reg, sources };
}

interface GlossaryEntryBrute extends Omit<GlossaryEntry, "source_ids"> {
  readonly source_id: string | null;
}

function convertirGlossaire(brut: readonly { theme: string; entrees: readonly GlossaryEntryBrute[] }[], fichier: string): GlossaryTheme[] {
  return brut.map((th) => ({
    theme: th.theme,
    entrees: th.entrees.map((e): GlossaryEntry => {
      if (e.statut_verification !== null && !STATUTS.includes(e.statut_verification)) {
        throw new DataError(`${fichier} : ${e.id} : statut_verification « ${e.statut_verification} » inconnu`);
      }
      const { source_id, ...reste } = e;
      return { ...reste, sigle: e.sigle || null, source_ids: splitIds(source_id) };
    }),
  }));
}

/** Charge et type l'ensemble des données. `racine` est la racine du dépôt. */
export function loadCorpus(racine: string): Corpus {
  const editorial = verifierEditorial(lireJson<Editorial>(racine, CHEMIN_EDITORIAL));
  const manifeste = lireJson<DossierManifest>(racine, CHEMIN_MANIFESTE);
  const d = editorial.meta.donnees;
  const chemins: CheminsDonnees = {
    editorial: CHEMIN_EDITORIAL,
    manifeste: CHEMIN_MANIFESTE,
    registre: cheminDeclare(d, "sources_registry.json"),
    divergences: manifeste.divergences,
    layers: cheminDeclare(d, "layers_orbits.csv"),
    timeline: cheminDeclare(d, "timeline_1957_2026.csv"),
    economy: cheminDeclare(d, "economy_metrics.csv"),
    dependencies: cheminDeclare(d, "dependencies.csv"),
    actors: cheminDeclare(d, "actors_5countries.csv"),
    counterspace: cheminDeclare(d, "counterspace_matrix.csv"),
    counterspaceContexte: cheminDeclare(d, "counterspace_contexte.csv"),
    glossaire: cheminDeclare(d, "glossary.json"),
  };

  const registre = verifierRegistre(lireJson<Registre>(racine, chemins.registre), chemins.registre);
  const glossaire = convertirGlossaire(lireJson(racine, chemins.glossaire), chemins.glossaire);

  const layers = lireCsv(racine, chemins.layers, (l): LayerRow => ({
    ligne_source: l.nombre("ligne_source"),
    couche_ou_regime: l.texte("couche_ou_regime"),
    type: l.enumere("type", ["couche", "convention", "regime_orbital", "zone"] as const),
    altitude_min_km: l.nombreOuNull("altitude_min_km"),
    altitude_max_km: l.nombreOuNull("altitude_max_km"),
    milieu_physique: l.texte("milieu_physique"),
    contraintes_principales: l.texte("contraintes_principales"),
    types_satellites: l.texte("types_satellites"),
    exemples_concrets: l.texte("exemples_concrets"),
    source_ids: l.ids("source_id"),
    statut_verification: l.enumere("statut_verification", STATUTS),
    borne_max_ouverte: l.booleen("borne_max_ouverte"),
    bornes_definies_par: l.texteOuNull("bornes_definies_par"),
    usage_editorial: l.enumere("usage_editorial", ["Aucun", "Dual", "Militaire_Dual", "Civil_Commercial"] as const),
    repere_physique: l.texte("repere_physique"),
    repere_source_ids: l.ids("repere_source_id"),
    repere_statut_verification: l.enumereOuNull("repere_statut_verification", STATUTS),
  }));

  const timeline = lireCsv(racine, chemins.timeline, (l): TimelineRow => ({
    event_id: l.texte("event_id"),
    annee: l.nombre("annee"),
    piste: l.enumere("piste", ["Conquete_Industrie", "Militarisation_Droit"] as const),
    titre_court: l.texte("titre_court"),
    fait_precis: l.texte("fait_precis"),
    pays_ou_zone: l.texte("pays_ou_zone"),
    source_ids: l.ids("source_id"),
    statut_verification: l.enumere("statut_verification", STATUTS),
  }));

  const economy = lireCsv(racine, chemins.economy, (l): EconomyRow => ({
    ligne_source: l.nombreOuNull("ligne_source"),
    annee: l.texte("annee"),
    pays_ou_zone: l.texte("pays_ou_zone"),
    indicateur: l.texte("indicateur"),
    valeur: l.nombre("valeur"),
    unite: l.enumere("unite", ["Md", "M", "%"] as const),
    devise: l.texteOuNull("devise"),
    methodologie_source: l.texte("methodologie_source"),
    perimetre_inclus: l.texte("perimetre_inclus"),
    date_coupure: l.texte("date_coupure"),
    source_ids: l.ids("source_id"),
    statut_verification: l.enumere("statut_verification", STATUTS),
    valeur_md: l.nombreOuNull("valeur_md"),
    periode_debut: l.texte("periode_debut"),
    periode_fin: l.texte("periode_fin"),
    type_periode: l.texte("type_periode"),
    date_coupure_precision: l.texte("date_coupure_precision"),
    code_indicateur: l.texte("code_indicateur"),
    famille_agregation: l.texteOuNull("famille_agregation"),
  }));

  const dependencies = lireCsv(racine, chemins.dependencies, (l): DependencyRow => ({
    dep_id: l.texte("dep_id"),
    maillon_critique: l.texte("maillon_critique"),
    type_verrou: l.enumere("type_verrou", ["Monopole", "Goulet_etranglement", "Decouplage", "Interdependance"] as const),
    acteur_ou_pays_dominant: l.texte("acteur_ou_pays_dominant"),
    pays_exposes: l.ids("pays_exposes"),
    mecanisme_concret: l.texte("mecanisme_concret"),
    parade_ou_programme: l.texte("parade_ou_programme"),
    source_ids: l.ids("source_id"),
    statut_verification: l.enumere("statut_verification", STATUTS),
  }));

  const actors = lireCsv(racine, chemins.actors, (l): ActorRow => ({
    ligne_source: l.nombre("ligne_source"),
    pays: l.texte("pays"),
    nom_acteur: l.texte("nom_acteur"),
    categorie: l.enumere("categorie", ["Public_Militaire", "Prime", "NewSpace"] as const),
    domaine_principal: l.texte("domaine_principal"),
    programme_phare: l.texte("programme_phare"),
    statut_juridique_ou_jv: l.texte("statut_juridique_ou_jv"),
    source_ids: l.ids("source_id"),
    statut_verification: l.enumere("statut_verification", STATUTS),
    incertitude_texte: l.booleen("incertitude_texte"),
    groupe_parent: l.texteOuNull("groupe_parent"),
    groupe_parent_a_confirmer: l.booleen("groupe_parent_a_confirmer"),
    sous_categorie: l.enumereOuNull("sous_categorie", ["Civil", "Militaire"] as const),
    pays_secondaire: l.texteOuNull("pays_secondaire"),
    publier_v1: l.booleen("publier_v1"),
  }));

  const counterspace = lireCsv(racine, chemins.counterspace, (l): CounterspaceRow => ({
    ligne_source: l.nombreOuNull("ligne_source"),
    id: l.texte("id"),
    pays: l.texte("pays"),
    vecteur_swf: l.enumere("vecteur_swf", ["Co-orbital", "DA-ASAT", "Guerre_electronique", "DEW", "Cyber"] as const),
    capacite_ou_evenement: l.texte("capacite_ou_evenement"),
    annee: l.texte("annee"),
    type_effet: l.enumereOuNull("type_effet", ["Dual", "Destructif", "Non_destructif", "Sans_objet"] as const),
    source_ids: l.ids("source_id"),
    statut_verification: l.enumere("statut_verification", STATUTS),
    statut_capacite: l.enumere("statut_capacite", [
      "documentee",
      "planifiee",
      "interet",
      "doctrine",
      "preoccupation",
      "engagement",
      "non_renseigne",
    ] as const),
    evenement_parent: l.texteOuNull("evenement_parent"),
  }));

  const counterspaceContexte = lireCsv(racine, chemins.counterspaceContexte, (l): CounterspaceContexteRow => ({
    ligne_source: l.nombre("ligne_source"),
    id: l.texte("id"),
    pays: l.texte("pays"),
    vecteur_swf: l.texte("vecteur_swf"),
    capacite_ou_evenement: l.texte("capacite_ou_evenement"),
    annee: l.texte("annee"),
    type_effet: l.texte("type_effet"),
    source_ids: l.ids("source_id"),
    statut_verification: l.enumere("statut_verification", STATUTS),
  }));

  const divergences = lireCsv(racine, chemins.divergences, (l): DivergenceRow => ({
    id: l.texte("id"),
    objet: l.texte("objet"),
    version_a: l.texte("version_a"),
    version_b: l.texte("version_b"),
    arbitrage: l.texte("arbitrage"),
    source_ids: l.ids("source_ids"),
  }));

  return {
    chemins,
    manifeste,
    editorial,
    registre,
    glossaire,
    layers,
    timeline,
    economy,
    dependencies,
    actors,
    counterspace,
    counterspaceContexte,
    divergences,
  };
}
