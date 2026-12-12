#!/usr/bin/env node
/**
 * Version web des épisodes vidéo : MP4 léger à démarrage immédiat et poster WebP.
 *
 *   npm run videos:encode -- "C:\chemin\vers\les\exports"   (dossier qui contient les exports finaux)
 *   npm run videos:encode -- "…" --force                    réencode même si le fichier existe déjà
 *
 * Pour chaque épisode de data/videos/*.json dont media.type vaut « file » : lit l'export final
 * (champ source), écrit public<mediaDir>/<code>.mp4 et <code>-poster.webp (image prise à posterAt).
 * Demande ffmpeg dans le PATH. Les réglages ont été choisis sur LF-001 (habillage graphique sombre,
 * texte fin) : H.264 High, CRF 28 réglé pour les images fixes, son AAC 128 kb/s, image clé toutes
 * les 2 s (saut de chapitre précis), métadonnées retirées, moov en tête (-movflags +faststart).
 * Ensuite : npm run videos (pages et sous-titres).
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSeries } from "./videos.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const FORCE = args.includes("--force");
const SOURCE = args.find((a) => !a.startsWith("--"));
if (!SOURCE) {
  console.error('Indiquez le dossier des exports : npm run videos:encode -- "C:\\…\\out"');
  process.exit(1);
}

const run = (argv) => {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...argv], { stdio: "inherit" });
  if (r.error) throw new Error(`ffmpeg introuvable : ${r.error.message}`);
  if (r.status !== 0) throw new Error(`ffmpeg a échoué (${argv.at(-1)}).`);
};

for (const serie of loadSeries()) {
  for (const ep of serie.episodes) {
    if (ep.media.type !== "file") continue;
    const input = path.join(path.resolve(SOURCE), ep.source);
    if (!existsSync(input)) throw new Error(`Export introuvable : ${input}`);
    const mp4 = path.join(ROOT, "public", ep.files.mp4);
    const poster = path.join(ROOT, "public", ep.files.poster);
    mkdirSync(path.dirname(mp4), { recursive: true });
    if (FORCE || !existsSync(mp4)) {
      console.log(`${ep.code} : encodage web…`);
      run([
        "-i", input,
        "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-tune", "stillimage",
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-g", "60",
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
        "-map_metadata", "-1", "-movflags", "+faststart",
        mp4,
      ]);
    }
    if (FORCE || !existsSync(poster)) {
      run(["-ss", String(ep.posterAt ?? 0), "-i", input, "-frames:v", "1", "-vf", "scale=1280:-2", "-c:v", "libwebp", "-quality", "82", poster]);
    }
    console.log(`${ep.code} : ${path.relative(ROOT, mp4)}, ${path.relative(ROOT, poster)}`);
  }
}
