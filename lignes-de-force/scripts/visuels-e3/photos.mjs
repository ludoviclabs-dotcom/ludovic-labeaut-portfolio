// Télécharge les deux photos officielles de 1X (NEO) utilisées dans l'épisode 3 vers la banque de médias
// ROBO (premier dossier de médias de LF-001-E3 dans sources.local.json) et vérifie leur sha256.
// Usage : node scripts/visuels-e3/photos.mjs
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sourcesEpisode } from "../chemins.mjs";

const SANITY = "https://cdn.sanity.io/images/qka6yvsc/production";
const PHOTOS = [
  [`${SANITY}/900c4cb36ceb21a1c3d70ff0f261558c4b471d00-3000x1686.webp?w=1920&fm=jpg&q=85`, "EXT_ROBO_1x_neo-maison.jpg", "4e745f3068750fc6910ed15c38f4b6277a17aa326b822058f5feccbf68991570"],
  [`${SANITY}/16ac313d16c3550c96e2d9432ca52b07e887ec44-1920x1080.webp?w=1920&fm=jpg&q=85`, "EXT_ROBO_1x_neo-cuisine.jpg", "ab5b6378b22660a5791cb691e0291bdd942b5c7a296a3fa38e950c6a460d36b1"],
];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const sortie = sourcesEpisode("LF-001-E3").medias[0];
mkdirSync(sortie, { recursive: true });
let erreurs = 0;
for (const [url, nom, sha] of PHOTOS) {
  const dest = path.join(sortie, nom);
  if (existsSync(dest) && createHash("sha256").update(readFileSync(dest)).digest("hex") === sha) {
    console.log(`déjà présent : ${nom}`);
    continue;
  }
  const rep = await fetch(url, { headers: { "User-Agent": UA } });
  if (!rep.ok) {
    console.error(`ÉCHEC ${rep.status} : ${nom}`);
    erreurs++;
    continue;
  }
  const buf = Buffer.from(await rep.arrayBuffer());
  const h = createHash("sha256").update(buf).digest("hex");
  writeFileSync(dest, buf);
  console.log(`${h === sha ? "OK" : "EMPREINTE DIFFÉRENTE (à vérifier)"} : ${nom} (${buf.length} octets)`);
  if (h !== sha) erreurs++;
}
if (erreurs) process.exit(1);
