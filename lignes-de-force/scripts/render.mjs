// Rendu d'un épisode dans un ou plusieurs formats, après recalage sur la voix off.
// Usage : node scripts/render.mjs [LF-001] [16x9,1x1,9x16]
// Variable REMOTION_BROWSER : chemin d'un Chrome/Chromium déjà installé (facultatif).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sourcesEpisode } from "./chemins.mjs";

const EP = process.argv[2] ?? "LF-001";
const formats = (process.argv[3] ?? "16x9,1x1,9x16").split(",");
const root = path.resolve(import.meta.dirname, "..");
const sb = JSON.parse(readFileSync(path.join(root, "src", "episodes", EP, "storyboard.json"), "utf8"));
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit", cwd: root, shell: process.platform === "win32" });

run("node", ["scripts/calage.mjs", EP]);
const calage = JSON.parse(readFileSync(path.join(root, "src", "episodes", EP, "calage.json"), "utf8"));
const avecVoix = calage.sequences.every((s) => s.origine === "audio");
// Nommage de la série : LF-<num>_<sujet>_v<version>_<langue>_<format> ; « _muet » tant que la voix manque.
const sujet = sb.episode.replace(`${EP}_`, "");
const browser = process.env.REMOTION_BROWSER ? [`--browser-executable=${process.env.REMOTION_BROWSER}`] : [];
// Les exports partent dans 06 - Exports (.mp4) et 05 - Sous-titres (.srt) seulement quand toute la
// voix off est là : un aperçu muet reste dans out/.
const dest = sourcesEpisode(EP);
const livrer = (fichier, dossier) => {
  if (!avecVoix || !dossier) return;
  if (!existsSync(dossier)) return console.warn(`  ! Dossier introuvable : ${dossier}`);
  copyFileSync(path.join(root, "out", fichier), path.join(dossier, fichier));
  console.log(`  copié dans ${dossier}`);
};
for (const f of formats) {
  const nom = `${EP}_${sujet}_${sb.version}_${sb.langue}_${f}${avecVoix ? "" : "_muet"}.mp4`;
  run("npx", ["remotion", "render", `${EP}-${f}`, `out/${nom}`, ...browser]);
  console.log(`→ out/${nom}`);
  livrer(nom, dest.exports);
}
const srt = `${EP}_${sujet}_${sb.version}_${sb.langue}.srt`;
copyFileSync(path.join(root, "out", `${EP}.srt`), path.join(root, "out", srt));
livrer(srt, dest.sousTitres);
