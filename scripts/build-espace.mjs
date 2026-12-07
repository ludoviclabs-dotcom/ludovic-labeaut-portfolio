#!/usr/bin/env node
/**
 * Dossier « Espace » : assemblage des pages publiées.
 *
 *   npm run espace
 *
 * Entrées (versionnées dans le dépôt, aucune n'est modifiée) :
 * - data/editorial_chapters.json : texte des six chapitres (généré par docs/audit-espace/editorial/build_editorial.py) ;
 *   son champ meta.donnees déclare les jeux de données lus ci-dessous ;
 * - data/sources_registry.json : registre unifié des sources ;
 * - docs/audit-espace/patch/fichiers/*.csv et glossary.json : données auditées ;
 * - data/divergences.csv : divergences arbitrées D1-D18 ;
 * - data/espace_dossier.json : manifeste du front-end (titre, chapô, périmètre, catalogue des figures).
 * Sorties : public/dossiers/espace/index.html, glossaire.html, methodologie.html.
 * Feuille de style et script (écrits à la main) : public/dossiers/espace/espace.css et espace.js.
 *
 * Le moteur (engine/espace/, TypeScript exécuté directement par Node 22.18+ / 24) s'arrête sans rien
 * écrire si une source, un terme, une note, une figure ou une divergence citée est orpheline.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { construireEspace } from "../engine/espace/build.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let resultat;
try {
  resultat = construireEspace(ROOT);
} catch (e) {
  console.error(`Assemblage interrompu, aucune page écrite.\n${e instanceof Error ? e.message : e}`);
  process.exit(1);
}

for (const p of resultat.pages) {
  const cible = path.join(ROOT, p.chemin);
  await mkdir(path.dirname(cible), { recursive: true });
  await writeFile(cible, p.contenu, "utf8");
}

const k = resultat.chiffres;
console.log(
  `Dossier Espace assemblé : ${k.chapitres} chapitres, ${k.sections} sections, ${k.notes} notes de marge, ` +
    `${k.figures} figures, ${k.termes} termes, ${k.sources} sources, ${k.divergences} divergences ; 0 anomalie.\n` +
    resultat.pages.map((p) => `  → ${p.chemin}`).join("\n"),
);
