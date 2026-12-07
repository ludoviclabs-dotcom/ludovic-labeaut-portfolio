/**
 * Types du moteur de données du dossier Espace.
 *
 * Chaque type décrit un fichier de données tel qu'il est versionné dans le dépôt, après conversion :
 * booléens et nombres lus, listes de `source_id` découpées sur « ; », cellules vides ramenées à null.
 * Les valeurs énumérées sont contrôlées au chargement (load.ts) : une valeur imprévue arrête le build.
 */

export type Statut = "verified" | "to_verify";
export type StatutNote = Statut | "editorial";
export type Niveau = "primary" | "secondary";

/* ---------- Registre des sources (data/sources_registry.json) ---------- */

/** Champs du registre qui peuvent valoir « A_VERIFIER » (conventions.valeur_inconnue). */
export type ChampIncertain = "date_publication" | "date_coupure_donnees" | "identifiant_perenne" | "url_canonique";

export interface Source {
  readonly source_id: string;
  readonly emetteur: string;
  readonly nature: string;
  readonly titre_original: string;
  readonly date_publication: string | null;
  readonly date_coupure_donnees: string | null;
  readonly identifiant_perenne: string | null;
  /** URL http(s) ou null : jamais la valeur sentinelle. */
  readonly url_canonique: string | null;
  readonly niveau: Niveau;
  readonly statut: Statut;
  readonly note: string | null;
  /** Champs valant « A_VERIFIER » dans le registre ; le chargement les ramène à null. */
  readonly champs_a_verifier: readonly ChampIncertain[];
}

export interface Registre {
  readonly genere_le: string;
  readonly lot: string;
  readonly conventions: {
    readonly niveau: readonly string[];
    readonly statut: readonly string[];
    readonly valeur_inconnue: string;
  };
  readonly sources: readonly Source[];
}

/* ---------- Texte éditorial (data/editorial_chapters.json) ---------- */

export interface MarginNote {
  readonly id: number;
  readonly titre_court: string;
  readonly texte: string;
  readonly source_ids: readonly string[];
  readonly statut: StatutNote;
}

export interface Section {
  readonly section_id: string;
  readonly titre: string;
  readonly paragraphes: readonly string[];
}

export interface Chapter {
  readonly chapter_id: string;
  readonly numero: string;
  readonly titre: string;
  readonly chapo: string;
  readonly sections: readonly Section[];
  readonly margin_notes: readonly MarginNote[];
  readonly a_retenir: readonly string[];
}

export interface EditorialMeta {
  readonly titre: string;
  readonly langue: string;
  readonly version: string;
  readonly etat: string;
  readonly date_coupure_dossier: string;
  readonly genere_le: string;
  readonly donnees: readonly string[];
  readonly balises: Readonly<Record<string, string>>;
  readonly statuts_des_notes: Readonly<Record<StatutNote, string>>;
  readonly typographie: string;
}

export interface Editorial {
  readonly meta: EditorialMeta;
  readonly chapters: readonly Chapter[];
}

/* ---------- Glossaire (glossary.json) ---------- */

export interface GlossaryEntry {
  readonly id: string;
  readonly terme: string;
  readonly sigle: string | null;
  readonly definition_courte: string;
  readonly explication_detaillee: string;
  /** Découpé sur « ; » ; vide pour une définition éditoriale. */
  readonly source_ids: readonly string[];
  /** null pour une définition éditoriale, sans source. */
  readonly statut_verification: Statut | null;
}

export interface GlossaryTheme {
  readonly theme: string;
  readonly entrees: readonly GlossaryEntry[];
}

/* ---------- Tableaux (docs/audit-espace/patch/fichiers/*.csv) ---------- */

export type TypeCouche = "couche" | "convention" | "regime_orbital" | "zone";
export type UsageEditorial = "Aucun" | "Dual" | "Militaire_Dual" | "Civil_Commercial";

export interface LayerRow {
  readonly ligne_source: number;
  readonly couche_ou_regime: string;
  readonly type: TypeCouche;
  readonly altitude_min_km: number | null;
  readonly altitude_max_km: number | null;
  readonly milieu_physique: string;
  readonly contraintes_principales: string;
  readonly types_satellites: string;
  readonly exemples_concrets: string;
  readonly source_ids: readonly string[];
  readonly statut_verification: Statut;
  readonly borne_max_ouverte: boolean;
  readonly bornes_definies_par: string | null;
  readonly usage_editorial: UsageEditorial;
  readonly repere_physique: string;
  readonly repere_source_ids: readonly string[];
  readonly repere_statut_verification: Statut | null;
}

export type Unite = "Md" | "M" | "%";

export interface EconomyRow {
  readonly ligne_source: number | null;
  readonly annee: string;
  readonly pays_ou_zone: string;
  readonly indicateur: string;
  readonly valeur: number;
  readonly unite: Unite;
  readonly devise: string | null;
  readonly methodologie_source: string;
  readonly perimetre_inclus: string;
  readonly date_coupure: string;
  readonly source_ids: readonly string[];
  readonly statut_verification: Statut;
  /** Valeur ramenée en milliards (M divisés par 1 000), sans conversion de devise ; null pour les pourcentages. */
  readonly valeur_md: number | null;
  readonly periode_debut: string;
  readonly periode_fin: string;
  readonly type_periode: string;
  readonly date_coupure_precision: string;
  readonly code_indicateur: string;
  /** Deux lignes d'une même famille ne se somment pas (voir citation_resolver.ts, assertAggregable). */
  readonly famille_agregation: string | null;
}

export type CategorieActeur = "Public_Militaire" | "Prime" | "NewSpace";

export interface ActorRow {
  readonly ligne_source: number;
  readonly pays: string;
  readonly nom_acteur: string;
  readonly categorie: CategorieActeur;
  readonly domaine_principal: string;
  readonly programme_phare: string;
  readonly statut_juridique_ou_jv: string;
  readonly source_ids: readonly string[];
  readonly statut_verification: Statut;
  readonly incertitude_texte: boolean;
  readonly groupe_parent: string | null;
  readonly groupe_parent_a_confirmer: boolean;
  readonly sous_categorie: "Civil" | "Militaire" | null;
  readonly pays_secondaire: string | null;
  readonly publier_v1: boolean;
}

export type VecteurSwf = "Co-orbital" | "DA-ASAT" | "Guerre_electronique" | "DEW" | "Cyber";
export type TypeEffet = "Dual" | "Destructif" | "Non_destructif" | "Sans_objet";
export type StatutCapacite =
  | "documentee"
  | "planifiee"
  | "interet"
  | "doctrine"
  | "preoccupation"
  | "engagement"
  | "non_renseigne";

export interface CounterspaceRow {
  /** Vide pour les lignes ajoutées par le patch documentaire (sans ligne d'origine). */
  readonly ligne_source: number | null;
  readonly id: string;
  readonly pays: string;
  readonly vecteur_swf: VecteurSwf;
  readonly capacite_ou_evenement: string;
  readonly annee: string;
  readonly type_effet: TypeEffet | null;
  readonly source_ids: readonly string[];
  readonly statut_verification: Statut;
  readonly statut_capacite: StatutCapacite;
  readonly evenement_parent: string | null;
}

export interface CounterspaceContexteRow {
  readonly ligne_source: number;
  readonly id: string;
  readonly pays: string;
  readonly vecteur_swf: string;
  readonly capacite_ou_evenement: string;
  readonly annee: string;
  readonly type_effet: string;
  readonly source_ids: readonly string[];
  readonly statut_verification: Statut;
}

export interface TimelineRow {
  readonly event_id: string;
  readonly annee: number;
  readonly piste: "Conquete_Industrie" | "Militarisation_Droit";
  readonly titre_court: string;
  readonly fait_precis: string;
  readonly pays_ou_zone: string;
  readonly source_ids: readonly string[];
  readonly statut_verification: Statut;
}

export type TypeVerrou = "Monopole" | "Goulet_etranglement" | "Decouplage" | "Interdependance";

export interface DependencyRow {
  readonly dep_id: string;
  readonly maillon_critique: string;
  readonly type_verrou: TypeVerrou;
  readonly acteur_ou_pays_dominant: string;
  readonly pays_exposes: readonly string[];
  readonly mecanisme_concret: string;
  readonly parade_ou_programme: string;
  readonly source_ids: readonly string[];
  readonly statut_verification: Statut;
}

/* ---------- Divergences (data/divergences.csv) ---------- */

export interface DivergenceRow {
  readonly id: string;
  readonly objet: string;
  readonly version_a: string;
  readonly version_b: string;
  readonly arbitrage: string;
  readonly source_ids: readonly string[];
}

/* ---------- Manifeste du dossier (data/espace_dossier.json) ---------- */

interface FigureBase {
  readonly id: string;
  /** Nom du composant de rendu (engine/espace/rendu/figures). */
  readonly composant: string;
  readonly titre: string;
  readonly type_libelle: string;
  readonly chapo: string;
  /** Nom de fichier, à trouver parmi les jeux déclarés dans editorial_chapters.json (meta.donnees). */
  readonly fichier: string;
  /** Colonne booléenne qui limite les lignes publiées (ex. publier_v1). */
  readonly filtre?: string;
}

/** Repère tracé sur la coupe : l'altitude vient du segment de `repere_physique`, le libellé du manifeste. */
export interface RepereManifest {
  readonly ligne: number;
  /** Rang du segment dans `repere_physique`, découpé sur « ; ». */
  readonly segment: number;
  readonly libelle: string;
}

export interface FiltreUsageManifest {
  readonly libelle: string;
  /** Valeurs de `usage_editorial` retenues ; vide : toutes. */
  readonly valeurs: readonly UsageEditorial[];
}

export interface FigureCoupe extends FigureBase {
  readonly type: "coupe_verticale";
  readonly graduations_km: readonly number[];
  readonly reperes: readonly RepereManifest[];
  readonly filtres_usage: readonly FiltreUsageManifest[];
}

export interface FigureFrise extends FigureBase {
  readonly type: "frise";
  readonly encart: { readonly event_id: string; readonly debut: number; readonly fin: number; readonly titre: string };
}

export interface FigureComparateur extends FigureBase {
  readonly type: "comparateur";
  readonly onglets: readonly { readonly famille: string; readonly libelle: string }[];
}

export interface FigureRepertoire extends FigureBase {
  readonly type: "repertoire";
  readonly libelle_sans_groupe: string;
}

export interface FigureMatrice extends FigureBase {
  readonly type: "matrice";
  readonly hors_matrice: string;
}

export type ChampDependance = "maillon_critique" | "acteur_ou_pays_dominant" | "mecanisme_concret" | "parade_ou_programme";

export interface FigureGraphe extends FigureBase {
  readonly type: "graphe";
  readonly colonnes: readonly { readonly champ: ChampDependance; readonly libelle: string }[];
}

export type FigureManifest = FigureCoupe | FigureFrise | FigureComparateur | FigureRepertoire | FigureMatrice | FigureGraphe;

/** Familles de libellés du manifeste : code d'une énumération vers son libellé affiché. */
export type FamilleLibelles =
  | "type_couche"
  | "usage_editorial"
  | "bornes_definies_par"
  | "couche_ou_regime"
  | "piste"
  | "categorie"
  | "vecteur_swf"
  | "vecteur_swf_court"
  | "etat_cellule"
  | "etat_cellule_court"
  | "statut_capacite"
  | "type_effet"
  | "type_verrou"
  | "type_periode";

export interface DossierManifest {
  readonly route: string;
  readonly surtitre: string;
  readonly titre: string;
  readonly chapo: string;
  readonly description_seo: string;
  readonly perimetre: readonly { readonly code: string; readonly libelle: string }[];
  readonly divergences: string;
  readonly figures: readonly FigureManifest[];
  readonly libelles: Readonly<Record<FamilleLibelles, Readonly<Record<string, string>>>>;
  readonly jeux_de_donnees: Readonly<Record<string, string>>;
  readonly methodologie: {
    readonly titre: string;
    readonly chapo: string;
    readonly divergences: string;
    readonly agregation: string;
  };
  readonly glossaire: { readonly chapo: string };
  readonly mentions: string;
}

/* ---------- Corpus complet ---------- */

/** Chemins relatifs à la racine du dépôt, tels que déclarés par les fichiers sources. */
export interface CheminsDonnees {
  readonly editorial: string;
  readonly registre: string;
  readonly manifeste: string;
  readonly divergences: string;
  readonly layers: string;
  readonly timeline: string;
  readonly economy: string;
  readonly dependencies: string;
  readonly actors: string;
  readonly counterspace: string;
  readonly counterspaceContexte: string;
  readonly glossaire: string;
}

export interface Corpus {
  readonly chemins: CheminsDonnees;
  readonly manifeste: DossierManifest;
  readonly editorial: Editorial;
  readonly registre: Registre;
  readonly glossaire: readonly GlossaryTheme[];
  readonly layers: readonly LayerRow[];
  readonly timeline: readonly TimelineRow[];
  readonly economy: readonly EconomyRow[];
  readonly dependencies: readonly DependencyRow[];
  readonly actors: readonly ActorRow[];
  readonly counterspace: readonly CounterspaceRow[];
  readonly counterspaceContexte: readonly CounterspaceContexteRow[];
  readonly divergences: readonly DivergenceRow[];
}
