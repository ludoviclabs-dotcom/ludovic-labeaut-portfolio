// Rendu d'un épisode dans un ou plusieurs formats, après recalage sur la voix off, puis
// normalisation du son (loudnorm deux passes, cibles dans reglages.json → audio.loudnorm).
// Usage : node scripts/render.mjs [LF-001] [16x9,1x1,9x16]
// Variable REMOTION_BROWSER : chemin d'un Chrome/Chromium déjà installé (facultatif).
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, renameSync } from "node:fs";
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
// Normalisation du son final, en deux passes (mesure puis correction) : loudnorm d'FFmpeg, cibles de
// reglages.json (audio.loudnorm). La vidéo est copiée sans réencodage ; seul l'audio est retraité.
const { audio } = JSON.parse(readFileSync(path.join(root, "src", "reglages.json"), "utf8"));
const ffmpeg = (args) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { cwd: root, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffmpeg a échoué (${r.status}) :\n${r.stderr?.slice(-2000)}`);
  return r.stderr;
};
const jsonLoudnorm = (log) => JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1));
const normaliser = (fichier) => {
  const { I, TP, LRA } = audio.loudnorm;
  const cible = `I=${I}:TP=${TP}:LRA=${LRA}`;
  const src = path.join(root, "out", fichier);
  const m = jsonLoudnorm(ffmpeg(["-i", src, "-map", "0:a", "-af", `loudnorm=${cible}:print_format=json`, "-f", "null", "-"]));
  const mesure = `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`;
  const tmp = src.replace(/\.mp4$/, ".loudnorm.mp4");
  const r = jsonLoudnorm(
    ffmpeg([
      "-y", "-i", src, "-map", "0:v", "-map", "0:a", "-c:v", "copy",
      "-af", `loudnorm=${cible}:${mesure}:linear=true:print_format=json`,
      "-ar", "48000", "-c:a", "aac", "-b:a", audio.debitAac, "-movflags", "+faststart", tmp,
    ]),
  );
  renameSync(tmp, src);
  console.log(
    `  son : ${m.input_i} LUFS / ${m.input_tp} dBTP → ${r.output_i} LUFS / ${r.output_tp} dBTP (${r.normalization_type})`,
  );
};

for (const f of formats) {
  const nom = `${EP}_${sujet}_${sb.version}_${sb.langue}_${f}${avecVoix ? "" : "_muet"}.mp4`;
  run("npx", ["remotion", "render", `${EP}-${f}`, `out/${nom}`, ...browser]);
  if (audio?.loudnorm) normaliser(nom);
  console.log(`→ out/${nom}`);
  livrer(nom, dest.exports);
}
const srt = `${EP}_${sujet}_${sb.version}_${sb.langue}.srt`;
copyFileSync(path.join(root, "out", `${EP}.srt`), path.join(root, "out", srt));
livrer(srt, dest.sousTitres);
