// Publie la vidéo de présentation sur le site (bouton « Présentation » de la page d'accueil).
//
//   npm run publish-site                       rend les deux formats, puis les publie
//   npm run publish-site -- --no-render        republie les rendus déjà présents dans out/
//   npm run publish-site -- --new-soundtrack   publie le son des rendus, à la place de la musique en ligne
//
// La musique en ligne n'existe que dans les MP4 déjà publiés : par défaut, la nouvelle copie reprend
// leur piste audio sans la réencoder. Les rendus de out/ ont, eux, la bande-son de synthèse.
//
// out/ garde les rendus pleine qualité (à téléverser sur LinkedIn, YouTube…). Le site reçoit une
// copie allégée pour le web (H.264 CRF 27, lecture qui démarre avant la fin du téléchargement),
// sous des noms stables lus par ../public/index.html :
//   ../public/videos/presentation-16x9.mp4   écran large
//   ../public/videos/presentation-4x5.mp4    téléphone tenu en portrait
//   ../public/videos/presentation-poster.jpg image avant lecture (le plan titre complet)
// Vercel ne publie que ../public/ : sans cette étape, une vidéo rendue reste invisible sur le site.
// Il suffit ensuite de versionner ces trois fichiers et de pousser.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.resolve(root, "../public/videos");
const sync = JSON.parse(readFileSync(path.join(root, "src/sync.json"), "utf8"));
const POSTER_SEC = 37.3; // le plan du nom complet : piste d'audit cochée, tampon, phrase (31,8 → 37,8 s)

const cli = path.join(root, "node_modules/@remotion/cli/remotion-cli.js");
const remotion = (...args) => execFileSync(process.execPath, [cli, ...args], { cwd: root, stdio: "inherit" });
const mb = (file) => `${(statSync(file).size / 1e6).toFixed(1)} Mo`;

const FORMATS = ["16x9", "4x5"];
const newSoundtrack = process.argv.includes("--new-soundtrack");
const published = (format) => path.join(site, `presentation-${format}.mp4`);
// La copie web se prépare à part : ffmpeg lit la musique dans le fichier qu'elle va remplacer.
const staged = (format) => path.join(root, "out/web", `presentation-${format}.mp4`);
// parseFloat et non Number : sur un rendu de Remotion, ffprobe répond « 100.800000, » (avec une virgule).
const duration = (file, stream) =>
  parseFloat(
    execFileSync(
      process.execPath,
      [cli, "ffprobe", "-v", "error", "-select_streams", stream, "-show_entries", "stream=duration", "-of", "csv=p=0", file],
      { cwd: root, stdio: ["ignore", "pipe", "inherit"] },
    ).toString(),
  );

// Vérifié avant les rendus, qui sont longs : sans fichier en ligne, il n'y a pas de musique à reprendre.
for (const format of newSoundtrack ? [] : FORMATS) {
  if (!existsSync(published(format))) {
    throw new Error(
      `${published(format)} est absent : la musique en ligne ne peut pas être reprise. ` +
        "Restaurer le fichier avec git, ou publier le son des rendus avec --new-soundtrack.",
    );
  }
}

execFileSync(process.execPath, ["scripts/sync-assets.mjs"], { cwd: root, stdio: "inherit" });
mkdirSync(site, { recursive: true });
mkdirSync(path.join(root, "out/web"), { recursive: true });

for (const format of FORMATS) {
  const master = path.join(root, "out", `ludovic-labeaut-${format}.mp4`);
  if (!process.argv.includes("--no-render")) remotion("render", `Presentation-${format}`, master);

  let inputs = ["-i", master];
  let audio = ["-c:a", "aac", "-b:a", "160k"];
  if (!newSoundtrack) {
    const video = duration(master, "v:0");
    const music = duration(published(format), "a:0");
    // La négation couvre aussi une durée illisible (NaN), par exemple un fichier sans piste audio.
    if (!(Math.abs(video - music) < 0.25)) {
      throw new Error(
        `${format} : la vidéo rendue dure ${video} s et la musique en ligne ${music} s. Rien n'a été publié. ` +
          "Remonter la musique à la bonne durée, ou publier le son des rendus avec --new-soundtrack.",
      );
    }
    inputs = ["-i", master, "-i", published(format)];
    audio = ["-map", "0:v:0", "-map", "1:a:0", "-c:a", "copy"];
  }

  remotion(
    "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", ...inputs,
    "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p",
    ...audio, "-movflags", "+faststart", staged(format),
  );
}

// Les deux formats sont prêts : les fichiers en ligne sont remplacés ensemble.
for (const format of FORMATS) {
  copyFileSync(staged(format), published(format));
  const master = path.join(root, "out", `ludovic-labeaut-${format}.mp4`);
  console.log(
    `publié : public/videos/${path.basename(published(format))} (${mb(published(format))}, rendu complet ${mb(master)}, ` +
      `${newSoundtrack ? "son du rendu" : "musique en ligne conservée"})`,
  );
}

const poster = path.join(site, "presentation-poster.jpg");
remotion("still", "Presentation-16x9", poster, `--frame=${Math.round(POSTER_SEC * sync.fps)}`, "--jpeg-quality=82");
console.log("publié : public/videos/presentation-poster.jpg");
