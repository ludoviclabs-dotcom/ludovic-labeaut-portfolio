/**
 * Résolution des citations et contrôle d'intégrité du dossier Espace.
 *
 * - CitationResolver : résout un `source_id` contre data/sources_registry.json ; un identifiant inconnu
 *   lève OrphanSourceError, il n'est jamais affiché tel quel.
 * - verifierIntegrite : parcourt le texte, le glossaire, les tableaux et les divergences, et liste
 *   toute référence orpheline (source, terme, note, figure, divergence) ou incohérente. Le build
 *   refuse d'écrire la moindre page tant que cette liste n'est pas vide.
 * - assertAggregable / agreger : garde-fou de economy_metrics.csv. Deux lignes d'une même
 *   `famille_agregation` mesurent le même objet selon des méthodologies différentes : leur somme ou
 *   leur moyenne n'a pas de sens, le moteur la refuse (AggregationRefusedError).
 */
import { figureSeule, MarkupError, parseMarkup, type Jeton } from "./markup.ts";
import type { Chapter, Corpus, EconomyRow, GlossaryEntry, Registre, Source, Statut } from "./types.ts";

/* ====================================================================================== */
/* Résolution des sources                                                                 */
/* ====================================================================================== */

export class OrphanSourceError extends Error {
  readonly sourceId: string;
  constructor(sourceId: string, ou: string) {
    super(`${ou} : source absente du registre « ${sourceId} »`);
    this.name = "OrphanSourceError";
    this.sourceId = sourceId;
  }
}

export class CitationResolver {
  private readonly index: ReadonlyMap<string, Source>;
  readonly doublons: readonly string[];

  constructor(registre: Registre) {
    const index = new Map<string, Source>();
    const doublons: string[] = [];
    for (const s of registre.sources) {
      if (index.has(s.source_id)) doublons.push(s.source_id);
      index.set(s.source_id, s);
    }
    this.index = index;
    this.doublons = doublons;
  }

  get taille(): number {
    return this.index.size;
  }

  has(id: string): boolean {
    return this.index.has(id);
  }

  resolve(id: string, ou = "citation"): Source {
    const s = this.index.get(id);
    if (!s) throw new OrphanSourceError(id, ou);
    return s;
  }

  resolveAll(ids: readonly string[], ou = "citation"): Source[] {
    return ids.map((id) => this.resolve(id, ou));
  }

  /** Statut le plus faible d'une liste de sources : une seule source à vérifier suffit. */
  statutDe(ids: readonly string[]): Statut {
    return ids.some((id) => this.resolve(id).statut !== "verified") ? "to_verify" : "verified";
  }
}

/* ====================================================================================== */
/* Contrôle d'intégrité                                                                   */
/* ====================================================================================== */

export type TypeAnomalie =
  | "source_orpheline"
  | "terme_orphelin"
  | "note_orpheline"
  | "note_jamais_appelee"
  | "figure_inconnue"
  | "figure_non_placee"
  | "figure_placee_plusieurs_fois"
  | "figure_hors_paragraphe"
  | "figure_jeu_inconnu"
  | "divergence_orpheline"
  | "balise_invalide"
  | "statut_incoherent"
  | "perimetre"
  | "doublon"
  | "acteur_publie_non_verifie";

export interface Anomalie {
  readonly type: TypeAnomalie;
  readonly ou: string;
  readonly ref: string;
}

/** Endroit où une source est citée. `ref` : « 01/5 » (note), id du glossaire, « fichier:ligne », « D4 ». */
export interface UsageSource {
  readonly type: "note" | "glossaire" | "donnees" | "divergence";
  readonly ref: string;
}

export interface UsageTerme {
  readonly chapitre: string;
  readonly section: string;
}

export interface UsageDivergence {
  readonly type: "note" | "registre";
  readonly ref: string;
}

export interface RapportIntegrite {
  readonly anomalies: readonly Anomalie[];
  readonly usagesSources: ReadonlyMap<string, readonly UsageSource[]>;
  readonly usagesTermes: ReadonlyMap<string, readonly UsageTerme[]>;
  readonly usagesDivergences: ReadonlyMap<string, readonly UsageDivergence[]>;
  /** Identifiants des figures dans l'ordre de lecture. */
  readonly figuresPlacees: readonly { readonly id: string; readonly chapitre: string; readonly section: string }[];
}

/** « arbitrage D17 » dans une note marginale. */
const DIVERGENCE_NOTE = /\barbitrage (D\d{1,2})\b/g;
/** « Divergence D1 », « divergence de TCAM D7 », « (D2) » dans une note du registre. */
const DIVERGENCE_REGISTRE = /\b[Dd]ivergence (?:de \S+ )?(D\d{1,2})\b|\((D\d{1,2})\)/g;

function ajouter<K, V>(m: Map<K, V[]>, cle: K, valeur: V): void {
  const liste = m.get(cle);
  if (liste) liste.push(valeur);
  else m.set(cle, [valeur]);
}

/** Jetons de tous les paragraphes d'un chapitre, avec leur section ; les erreurs de balise sont collectées. */
function jetonsDuChapitre(ch: Chapter, anomalies: Anomalie[]): { section: string; jetons: Jeton[]; brut: string }[] {
  const blocs: { section: string; jetons: Jeton[]; brut: string }[] = [];
  const lire = (texte: string, section: string) => {
    try {
      blocs.push({ section, jetons: parseMarkup(texte, `chapitre ${ch.numero}, ${section}`), brut: texte });
    } catch (e) {
      if (!(e instanceof MarkupError)) throw e;
      anomalies.push({ type: "balise_invalide", ou: `chapitre ${ch.numero}, ${section}`, ref: e.message });
    }
  };
  for (const s of ch.sections) for (const p of s.paragraphes) lire(p, s.section_id);
  for (const a of ch.a_retenir) lire(a, "à retenir");
  for (const champ of [ch.titre, ch.chapo]) if (champ.includes("{{")) lire(champ, "titre ou chapô");
  return blocs;
}

export function verifierIntegrite(corpus: Corpus, resolver = new CitationResolver(corpus.registre)): RapportIntegrite {
  const anomalies: Anomalie[] = [];
  const usagesSources = new Map<string, UsageSource[]>();
  const usagesTermes = new Map<string, UsageTerme[]>();
  const usagesDivergences = new Map<string, UsageDivergence[]>();
  const figuresPlacees: { id: string; chapitre: string; section: string }[] = [];

  const citer = (ids: readonly string[], usage: UsageSource, ou: string) => {
    for (const id of ids) {
      if (!resolver.has(id)) anomalies.push({ type: "source_orpheline", ou, ref: id });
      else ajouter(usagesSources, id, usage);
    }
  };

  for (const d of resolver.doublons) anomalies.push({ type: "doublon", ou: "registre des sources", ref: d });

  // Glossaire
  const glossaire = new Map<string, GlossaryEntry>();
  for (const th of corpus.glossaire) {
    for (const e of th.entrees) {
      if (glossaire.has(e.id)) anomalies.push({ type: "doublon", ou: "glossaire", ref: e.id });
      glossaire.set(e.id, e);
      citer(e.source_ids, { type: "glossaire", ref: e.id }, `glossaire, ${e.id}`);
      if ((e.statut_verification === null) !== (e.source_ids.length === 0)) {
        anomalies.push({ type: "statut_incoherent", ou: `glossaire, ${e.id}`, ref: "définition sans source mais avec statut, ou l'inverse" });
      }
    }
  }

  // Texte éditorial
  const figuresManifeste = new Map(corpus.manifeste.figures.map((f) => [f.id, f]));
  for (const ch of corpus.editorial.chapters) {
    const notes = new Map(ch.margin_notes.map((n) => [n.id, n]));
    if (notes.size !== ch.margin_notes.length) anomalies.push({ type: "doublon", ou: `chapitre ${ch.numero}`, ref: "numéro de note" });
    const appelees = new Set<number>();
    for (const bloc of jetonsDuChapitre(ch, anomalies)) {
      const ou = `chapitre ${ch.numero}, ${bloc.section}`;
      for (const j of bloc.jetons) {
        if (j.type === "note") {
          if (!notes.has(j.numero)) anomalies.push({ type: "note_orpheline", ou, ref: String(j.numero) });
          appelees.add(j.numero);
        } else if (j.type === "terme") {
          if (!glossaire.has(j.id)) anomalies.push({ type: "terme_orphelin", ou, ref: j.id });
          else ajouter(usagesTermes, j.id, { chapitre: ch.numero, section: bloc.section });
        } else if (j.type === "figure") {
          if (!figuresManifeste.has(j.id)) anomalies.push({ type: "figure_inconnue", ou, ref: j.id });
          if (figureSeule(bloc.brut) !== j.id) anomalies.push({ type: "figure_hors_paragraphe", ou, ref: j.id });
          figuresPlacees.push({ id: j.id, chapitre: ch.numero, section: bloc.section });
        }
      }
    }
    for (const n of ch.margin_notes) {
      const ou = `chapitre ${ch.numero}, note ${n.id}`;
      if (!appelees.has(n.id)) anomalies.push({ type: "note_jamais_appelee", ou, ref: String(n.id) });
      citer(n.source_ids, { type: "note", ref: `${ch.numero}/${n.id}` }, ou);
      if (n.statut === "editorial" && n.source_ids.length > 0) anomalies.push({ type: "statut_incoherent", ou, ref: "note éditoriale avec source" });
      if (n.statut !== "editorial" && n.source_ids.length === 0) anomalies.push({ type: "statut_incoherent", ou, ref: "note sans source" });
      if (n.statut === "verified") {
        for (const id of n.source_ids) {
          if (resolver.has(id) && resolver.resolve(id).statut !== "verified") {
            anomalies.push({ type: "statut_incoherent", ou, ref: `note vérifiée, source à vérifier : ${id}` });
          }
        }
      }
      for (const m of n.texte.matchAll(DIVERGENCE_NOTE)) ajouter(usagesDivergences, m[1] as string, { type: "note", ref: `${ch.numero}/${n.id}` });
    }
  }

  // Figures : chaque figure du manifeste est placée une fois et lit un jeu déclaré.
  const jeux = new Set(corpus.editorial.meta.donnees.map((d) => d.split("/").pop()));
  for (const f of corpus.manifeste.figures) {
    const n = figuresPlacees.filter((p) => p.id === f.id).length;
    if (n === 0) anomalies.push({ type: "figure_non_placee", ou: "manifeste", ref: f.id });
    if (n > 1) anomalies.push({ type: "figure_placee_plusieurs_fois", ou: "texte", ref: f.id });
    if (!jeux.has(f.fichier)) anomalies.push({ type: "figure_jeu_inconnu", ou: `figure ${f.id}`, ref: f.fichier });
  }

  // Tableaux
  const c = corpus;
  const nom = (chemin: string) => chemin.split("/").pop() as string;
  c.layers.forEach((r) => {
    citer(r.source_ids, { type: "donnees", ref: `${nom(c.chemins.layers)}:${r.ligne_source}` }, `${nom(c.chemins.layers)}, ligne ${r.ligne_source}`);
    citer(r.repere_source_ids, { type: "donnees", ref: `${nom(c.chemins.layers)}:${r.ligne_source}` }, `${nom(c.chemins.layers)}, ligne ${r.ligne_source} (repère)`);
  });
  c.timeline.forEach((r) => citer(r.source_ids, { type: "donnees", ref: `${nom(c.chemins.timeline)}:${r.event_id}` }, `${nom(c.chemins.timeline)}, ${r.event_id}`));
  c.economy.forEach((r, i) => {
    const ligne = r.ligne_source ?? `#${i + 1}`;
    citer(r.source_ids, { type: "donnees", ref: `${nom(c.chemins.economy)}:${ligne}` }, `${nom(c.chemins.economy)}, ligne ${ligne}`);
  });
  c.dependencies.forEach((r) => citer(r.source_ids, { type: "donnees", ref: `${nom(c.chemins.dependencies)}:${r.dep_id}` }, `${nom(c.chemins.dependencies)}, ${r.dep_id}`));
  c.actors.forEach((r) => {
    citer(r.source_ids, { type: "donnees", ref: `${nom(c.chemins.actors)}:${r.ligne_source}` }, `${nom(c.chemins.actors)}, ligne ${r.ligne_source}`);
    if (r.publier_v1 && r.statut_verification !== "verified") {
      anomalies.push({ type: "acteur_publie_non_verifie", ou: nom(c.chemins.actors), ref: r.nom_acteur });
    }
  });
  c.counterspace.forEach((r) => citer(r.source_ids, { type: "donnees", ref: `${nom(c.chemins.counterspace)}:${r.id}` }, `${nom(c.chemins.counterspace)}, ${r.id}`));
  c.counterspaceContexte.forEach((r) =>
    citer(r.source_ids, { type: "donnees", ref: `${nom(c.chemins.counterspaceContexte)}:${r.id}` }, `${nom(c.chemins.counterspaceContexte)}, ${r.id}`),
  );

  // Divergences : sources résolues, et chaque code cité existe.
  const codes = new Set<string>();
  for (const d of c.divergences) {
    if (codes.has(d.id)) anomalies.push({ type: "doublon", ou: nom(c.chemins.divergences), ref: d.id });
    codes.add(d.id);
    citer(d.source_ids, { type: "divergence", ref: d.id }, `${nom(c.chemins.divergences)}, ${d.id}`);
  }
  for (const s of c.registre.sources) {
    for (const m of (s.note ?? "").matchAll(DIVERGENCE_REGISTRE)) {
      ajouter(usagesDivergences, (m[1] ?? m[2]) as string, { type: "registre", ref: s.source_id });
    }
  }
  for (const [code, usages] of usagesDivergences) {
    if (!codes.has(code)) for (const u of usages) anomalies.push({ type: "divergence_orpheline", ou: `${u.type} ${u.ref}`, ref: code });
  }

  // Périmètre : les cinq puissances du manifeste sont exactement les pays des tableaux par pays.
  const perimetre = new Set(c.manifeste.perimetre.map((p) => p.code));
  for (const [fichier, pays] of [
    [nom(c.chemins.actors), new Set(c.actors.map((r) => r.pays))],
    [nom(c.chemins.counterspace), new Set(c.counterspace.map((r) => r.pays))],
  ] as const) {
    const ecart = [...pays].filter((p) => !perimetre.has(p)).concat([...perimetre].filter((p) => !pays.has(p)));
    for (const p of ecart) anomalies.push({ type: "perimetre", ou: fichier, ref: p });
  }

  return { anomalies, usagesSources, usagesTermes, usagesDivergences, figuresPlacees };
}

/* ====================================================================================== */
/* Garde-fou d'agrégation (economy_metrics.csv)                                           */
/* ====================================================================================== */

export type MotifRefus = "vide" | "famille_agregation" | "pourcentage" | "devises_heterogenes" | "valeur_non_normalisee";

export class AggregationRefusedError extends Error {
  readonly motif: MotifRefus;
  readonly famille: string | null;
  readonly lignes: readonly (number | null)[];
  constructor(motif: MotifRefus, message: string, famille: string | null, lignes: readonly (number | null)[]) {
    super(message);
    this.name = "AggregationRefusedError";
    this.motif = motif;
    this.famille = famille;
    this.lignes = lignes;
  }
}

/**
 * Lève AggregationRefusedError si les lignes ne peuvent pas être additionnées ou moyennées :
 * deux lignes d'une même famille_agregation (motif principal), un pourcentage, des devises mêlées,
 * ou une valeur sans équivalent en milliards.
 */
export function assertAggregable(lignes: readonly EconomyRow[]): void {
  if (lignes.length === 0) throw new AggregationRefusedError("vide", "agrégation refusée : aucune ligne", null, []);
  const parFamille = new Map<string, EconomyRow[]>();
  for (const r of lignes) if (r.famille_agregation) ajouter(parFamille, r.famille_agregation, r);
  for (const [famille, membres] of parFamille) {
    if (membres.length > 1) {
      const numeros = membres.map((m) => m.ligne_source);
      throw new AggregationRefusedError(
        "famille_agregation",
        `agrégation refusée : ${membres.length} lignes de la famille « ${famille} » (lignes ${numeros.join(", ")}) mesurent le même objet selon des méthodologies différentes`,
        famille,
        numeros,
      );
    }
  }
  const pct = lignes.filter((r) => r.unite === "%");
  if (pct.length > 0) {
    throw new AggregationRefusedError("pourcentage", "agrégation refusée : un pourcentage ne s'additionne pas", null, pct.map((r) => r.ligne_source));
  }
  const devises = new Set(lignes.map((r) => r.devise));
  if (devises.size > 1) {
    throw new AggregationRefusedError(
      "devises_heterogenes",
      `agrégation refusée : devises mêlées (${[...devises].join(", ")}), aucune conversion n'est faite`,
      null,
      lignes.map((r) => r.ligne_source),
    );
  }
  const sansMd = lignes.filter((r) => r.valeur_md === null);
  if (sansMd.length > 0) {
    throw new AggregationRefusedError("valeur_non_normalisee", "agrégation refusée : valeur sans équivalent en milliards", null, sansMd.map((r) => r.ligne_source));
  }
}

export function peutAgreger(lignes: readonly EconomyRow[]): boolean {
  try {
    assertAggregable(lignes);
    return true;
  } catch (e) {
    if (e instanceof AggregationRefusedError) return false;
    throw e;
  }
}

/** Seul point d'agrégation autorisé sur economy_metrics.csv. Résultat en milliards de la devise commune. */
export function agreger(
  lignes: readonly EconomyRow[],
  operation: "somme" | "moyenne",
): { readonly valeur_md: number; readonly devise: string | null; readonly n: number } {
  assertAggregable(lignes);
  const somme = lignes.reduce((acc, r) => acc + (r.valeur_md as number), 0);
  const valeur = operation === "somme" ? somme : somme / lignes.length;
  return { valeur_md: Number(valeur.toFixed(6)), devise: lignes[0]?.devise ?? null, n: lignes.length };
}

/** Familles d'agrégation et leurs lignes, dans l'ordre du fichier. */
export function famillesAgregation(lignes: readonly EconomyRow[]): ReadonlyMap<string, readonly EconomyRow[]> {
  const m = new Map<string, EconomyRow[]>();
  for (const r of lignes) if (r.famille_agregation) ajouter(m, r.famille_agregation, r);
  return m;
}

/* ====================================================================================== */
/* Sélections utilisées par les vues                                                      */
/* ====================================================================================== */

/** Acteurs publiés en V1 (colonne publier_v1) ; seuls les acteurs vérifiés le sont. */
export function acteursPublies(corpus: Corpus) {
  return corpus.actors.filter((a) => a.publier_v1);
}
