// Republie seulement l'ouverture de la vidéo (le prologue), sans toucher au reste.
//
//   npm run publish-opening [-- options de « remotion render »]
//
// Les images du début, jusqu'à la première image clé qui suit le prologue, sont rendues puis encodées
// comme par publish-site. La suite du fichier déjà publié est recollée sans réencodage, et sa piste
// audio est reprise telle quelle. Bien plus rapide que publish-site, qui rend toute la vidéo.
//
// À n'utiliser que si la modification ne change rien après le prologue (src/act1/Prologue.tsx).
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.resolve(root, "../public/videos");
const work = path.join(root, "out/opening");
const sync = JSON.parse(readFileSync(path.join(root, "src/sync.json"), "utf8"));
const pullBack = readFileSync(path.join(root, "src/timeline.ts"), "utf8").match(/pullBackToSec:\s*([\d.]+)/);
if (!pullBack) throw new Error("POWER_ON.pullBackToSec introuvable dans src/timeline.ts");
// Instant de la vidéo à partir duquel le prologue n'est plus à l'image.
const PROLOGUE_END_SEC = sync.prologueSec + Number(pullBack[1]);

const cli = path.join(root, "node_modules/@remotion/cli/remotion-cli.js");
const remotion = (args, stdio = "inherit") => execFileSync(process.execPath, [cli, ...args], { cwd: root, stdio });
const ffmpeg = (...args) => remotion(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", ...args]);

execFileSync(process.execPath, ["scripts/sync-assets.mjs"], { cwd: root, stdio: "inherit" });
mkdirSync(work, { recursive: true });

for (const format of ["16x9", "4x5"]) {
  const web = path.join(site, `presentation-${format}.mp4`);
  const file = (name) => path.join(work, `${format}-${name}`);

  // Raccord : la première image clé publiée après le prologue.
  const packets = remotion(
    ["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "packet=pts_time,flags", "-of", "csv=p=0", web],
    ["ignore", "pipe", "inherit"],
  ).toString();
  const cut = packets
    .split(/\r?\n/)
    .map((line) => line.split(","))
    .filter(([, flags]) => flags?.startsWith("K"))
    .map(([pts]) => pts)
    .find((pts) => Number(pts) >= PROLOGUE_END_SEC);
  if (!cut) throw new Error(`Aucune image clé après ${PROLOGUE_END_SEC} s dans ${web}`);
  const frames = Math.round(Number(cut) * sync.fps);

  remotion(["render", `Presentation-${format}`, file("rendu.mp4"), `--frames=0-${frames - 1}`, "--muted", ...process.argv.slice(2)]);
  // Mêmes réglages que publish-site.
  ffmpeg(
    "-i", file("rendu.mp4"), "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p",
    "-an", file("debut.mp4"),
  );
  ffmpeg("-ss", cut, "-i", web, "-map", "0:v", "-c", "copy", file("suite.mp4"));
  // Deux morceaux MP4 recollés par le lecteur « concat » de ffmpeg : le profil de couleur des images est
  // conservé, ce que ne permet pas un passage par MPEG-TS. Les noms de la liste sont relatifs à son dossier.
  writeFileSync(file("liste.txt"), `file '${format}-debut.mp4'\nfile '${format}-suite.mp4'\n`);
  ffmpeg(
    "-f", "concat", "-safe", "0", "-i", file("liste.txt"), "-i", web,
    "-map", "0:v", "-map", "1:a", "-c", "copy", "-movflags", "+faststart", file("assemble.mp4"),
  );
  copyFileSync(file("assemble.mp4"), web);
  console.log(`publié : public/videos/${path.basename(web)} (images 0 à ${frames - 1} refaites, le reste inchangé)`);
}
