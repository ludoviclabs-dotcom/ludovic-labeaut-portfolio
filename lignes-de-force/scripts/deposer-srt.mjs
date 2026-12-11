// Dépose les .srt générés par le calage (out/<code>_<sujet>_<version>_<langue>.srt) dans le dossier
// « 05 - Sous-titres » déclaré dans sources.local.json. N'écrase rien sans le dire.
// Usage : node scripts/deposer-srt.mjs LF-001-E1 [LF-001-E2 …]
import { copyFileSync, existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { sourcesEpisode } from "./chemins.mjs";

const root = path.resolve(import.meta.dirname, "..");
const codes = process.argv.slice(2);
if (!codes.length) {
  console.error("Usage : node scripts/deposer-srt.mjs LF-001-E1 [LF-001-E2 …]");
  process.exit(1);
}
let erreurs = 0;
for (const code of codes) {
  const sb = JSON.parse(readFileSync(path.join(root, "src", "episodes", code, "storyboard.json"), "utf8"));
  const nom = `${code}_${sb.episode.replace(`${code}_`, "")}_${sb.version}_${sb.langue}.srt`;
  const source = path.join(root, "out", nom);
  const dossier = sourcesEpisode(code).sousTitres;
  if (!existsSync(source)) {
    console.error(`  ! ${code} : ${source} introuvable (lancer d'abord node scripts/calage.mjs ${code})`);
    erreurs++;
    continue;
  }
  if (!dossier || !existsSync(dossier)) {
    console.error(`  ! ${code} : dossier « 05 - Sous-titres » introuvable (${dossier})`);
    erreurs++;
    continue;
  }
  const cible = path.join(dossier, nom);
  const remplace = existsSync(cible);
  copyFileSync(source, cible);
  console.log(`${code} : ${nom} (${statSync(cible).size} octets) → ${dossier}${remplace ? "  [fichier existant remplacé]" : ""}`);
}
if (erreurs) process.exit(1);
