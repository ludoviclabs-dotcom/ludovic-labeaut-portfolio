/** Outils partagés par les tests du moteur Espace : racine du dépôt, corpus réel, copies modifiables. */
import { fileURLToPath } from "node:url";
import { loadCorpus } from "../load.ts";
import type { Corpus, EconomyRow } from "../types.ts";

export const RACINE = fileURLToPath(new URL("../../../", import.meta.url));

let cache: Corpus | null = null;

/** Corpus réel, chargé une fois par fichier de test. À ne pas modifier : passer par `copie()`. */
export function corpusReel(): Corpus {
  cache ??= loadCorpus(RACINE);
  return cache;
}

export type Modifiable<T> = T extends readonly (infer U)[]
  ? Modifiable<U>[]
  : T extends object
    ? { -readonly [K in keyof T]: Modifiable<T[K]> }
    : T;

/** Copie profonde et modifiable du corpus réel, pour éprouver le contrôle d'intégrité. */
export function copie(): Modifiable<Corpus> {
  return structuredClone(corpusReel()) as Modifiable<Corpus>;
}

/** Ligne synthétique de economy_metrics.csv ; seules les colonnes utiles au garde-fou varient. */
export function ligneEco(p: Partial<EconomyRow> & { ligne_source: number }): EconomyRow {
  return {
    annee: "2025",
    pays_ou_zone: "Monde",
    indicateur: "essai",
    valeur: 1,
    unite: "Md",
    devise: "USD",
    methodologie_source: "essai",
    perimetre_inclus: "essai",
    date_coupure: "2025-12-31",
    source_ids: [],
    statut_verification: "verified",
    valeur_md: 1,
    periode_debut: "2025-01-01",
    periode_fin: "2025-12-31",
    type_periode: "annee_civile",
    date_coupure_precision: "jour",
    code_indicateur: "ESSAI",
    famille_agregation: null,
    ...p,
  };
}
