/**
 * Assemblage du dossier Espace : charge les données, contrôle l'intégrité, rend les trois pages.
 * Aucune page n'est produite tant qu'une anomalie subsiste (IntegrityError).
 */
import { CitationResolver, verifierIntegrite, type Anomalie, type RapportIntegrite } from "./citation_resolver.ts";
import { loadCorpus } from "./load.ts";
import { pageDossier } from "./rendu/dossier.ts";
import { pageGlossaire } from "./rendu/glossaire.ts";
import { pageMethodologie } from "./rendu/methodologie.ts";
import { chiffres, type Chiffres } from "./stats.ts";
import type { Corpus } from "./types.ts";

export class IntegrityError extends Error {
  readonly anomalies: readonly Anomalie[];
  constructor(anomalies: readonly Anomalie[]) {
    super(`intégrité du dossier Espace : ${anomalies.length} anomalie(s)\n- ${anomalies.map((a) => `${a.type} · ${a.ou} · ${a.ref}`).join("\n- ")}`);
    this.name = "IntegrityError";
    this.anomalies = anomalies;
  }
}

export interface PageProduite {
  /** Chemin relatif à la racine du dépôt. */
  readonly chemin: string;
  readonly contenu: string;
}

export interface ResultatBuild {
  readonly corpus: Corpus;
  readonly rapport: RapportIntegrite;
  readonly chiffres: Chiffres;
  readonly pages: readonly PageProduite[];
}

export function construireEspace(racine: string): ResultatBuild {
  const corpus = loadCorpus(racine);
  const resolver = new CitationResolver(corpus.registre);
  const rapport = verifierIntegrite(corpus, resolver);
  if (rapport.anomalies.length > 0) throw new IntegrityError(rapport.anomalies);
  const sortie = `public${corpus.manifeste.route}`;
  return {
    corpus,
    rapport,
    chiffres: chiffres(corpus),
    pages: [
      { chemin: `${sortie}/index.html`, contenu: pageDossier(corpus, resolver, rapport) },
      { chemin: `${sortie}/glossaire.html`, contenu: pageGlossaire(corpus, resolver, rapport) },
      { chemin: `${sortie}/methodologie.html`, contenu: pageMethodologie(corpus, resolver, rapport) },
    ],
  };
}
