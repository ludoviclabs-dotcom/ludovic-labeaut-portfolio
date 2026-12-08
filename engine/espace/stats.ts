/**
 * Comptages dérivés des données, pour l'interface (en-tête, figures, méthodologie).
 * Rien n'est saisi à la main : chaque nombre affiché sort d'ici.
 */
import type { Corpus, Statut } from "./types.ts";

export interface EtatJeu {
  readonly fichier: string;
  readonly chemin: string;
  readonly lignes: number;
  readonly verifiees: number;
  readonly aVerifier: number;
  /** Lignes sans statut (définitions éditoriales du glossaire, divergences). */
  readonly sansStatut: number;
  /** Lignes retenues par le filtre de publication (publier_v1), s'il existe. */
  readonly publiees: number | null;
}

const compter = (statuts: readonly (Statut | null)[]) => ({
  lignes: statuts.length,
  verifiees: statuts.filter((s) => s === "verified").length,
  aVerifier: statuts.filter((s) => s === "to_verify").length,
  sansStatut: statuts.filter((s) => s === null).length,
});

const nom = (chemin: string) => chemin.split("/").pop() as string;

/** État de chaque jeu de données, dans l'ordre de meta.donnees, puis les divergences. */
export function etatsDesJeux(c: Corpus): EtatJeu[] {
  const ch = c.chemins;
  const etats: EtatJeu[] = [
    { chemin: ch.layers, ...compter(c.layers.map((r) => r.statut_verification)), publiees: null },
    { chemin: ch.timeline, ...compter(c.timeline.map((r) => r.statut_verification)), publiees: null },
    { chemin: ch.economy, ...compter(c.economy.map((r) => r.statut_verification)), publiees: null },
    { chemin: ch.dependencies, ...compter(c.dependencies.map((r) => r.statut_verification)), publiees: null },
    {
      chemin: ch.actors,
      ...compter(c.actors.map((r) => r.statut_verification)),
      publiees: c.actors.filter((r) => r.publier_v1).length,
    },
    { chemin: ch.counterspace, ...compter(c.counterspace.map((r) => r.statut_verification)), publiees: null },
    { chemin: ch.counterspaceContexte, ...compter(c.counterspaceContexte.map((r) => r.statut_verification)), publiees: null },
    { chemin: ch.glossaire, ...compter(c.glossaire.flatMap((t) => t.entrees.map((e) => e.statut_verification))), publiees: null },
    { chemin: ch.registre, ...compter(c.registre.sources.map((s) => s.statut)), publiees: null },
    { chemin: ch.divergences, ...compter(c.divergences.map(() => null)), publiees: null },
  ].map((e) => ({ ...e, fichier: nom(e.chemin) }));
  return etats;
}

export function etatDuJeu(c: Corpus, fichier: string): EtatJeu {
  const e = etatsDesJeux(c).find((x) => x.fichier === fichier);
  if (!e) throw new Error(`jeu de données inconnu : ${fichier}`);
  return e;
}

export interface Chiffres {
  readonly chapitres: number;
  readonly sections: number;
  readonly notes: number;
  readonly notesParStatut: Readonly<Record<string, number>>;
  readonly termes: number;
  readonly themes: number;
  readonly sources: number;
  readonly sourcesVerifiees: number;
  readonly sourcesAVerifier: number;
  readonly sourcesPrimaires: number;
  readonly sourcesSecondaires: number;
  readonly divergences: number;
  readonly figures: number;
}

export function chiffres(c: Corpus): Chiffres {
  const notes = c.editorial.chapters.flatMap((ch) => ch.margin_notes);
  const notesParStatut: Record<string, number> = {};
  for (const n of notes) notesParStatut[n.statut] = (notesParStatut[n.statut] ?? 0) + 1;
  const s = c.registre.sources;
  return {
    chapitres: c.editorial.chapters.length,
    sections: c.editorial.chapters.reduce((a, ch) => a + ch.sections.length, 0),
    notes: notes.length,
    notesParStatut,
    termes: c.glossaire.reduce((a, t) => a + t.entrees.length, 0),
    themes: c.glossaire.length,
    sources: s.length,
    sourcesVerifiees: s.filter((x) => x.statut === "verified").length,
    sourcesAVerifier: s.filter((x) => x.statut === "to_verify").length,
    sourcesPrimaires: s.filter((x) => x.niveau === "primary").length,
    sourcesSecondaires: s.filter((x) => x.niveau === "secondary").length,
    divergences: c.divergences.length,
    figures: c.manifeste.figures.length,
  };
}
