// Mastering audio avec FFmpeg : normalise le son d'un rendu à −14 LUFS (YouTube, LinkedIn),
// crête à −1 dBTP, sans retoucher l'image. Usage : node scripts/master.mjs out/fichier.mp4
import { execFileSync } from "node:child_process";

const src = process.argv[2];
if (!src) {
  console.error("Usage : node scripts/master.mjs out/<fichier>.mp4");
  process.exit(1);
}
const dst = src.replace(/\.mp4$/, "_master.mp4");
execFileSync(
  "ffmpeg",
  ["-y", "-i", src, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-c:a", "aac", "-b:a", "192k", dst],
  { stdio: "inherit" },
);
console.log(`→ ${dst}`);
