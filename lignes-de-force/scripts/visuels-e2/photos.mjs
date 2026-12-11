// Télécharge les photos et schémas officiels utilisés dans l'épisode 2 vers la banque de médias ROBO
// (premier dossier de médias de LF-001-E2 dans sources.local.json) et vérifie leur empreinte sha256.
// Usage : node scripts/visuels-e2/photos.mjs
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sourcesEpisode } from "../chemins.mjs";

const AN = "https://assets.claude.com";
const PHOTOS = [
  [`${AN}/c791040ab28139a02eb618d69fc865f8b1ccc5e0.png`, "EXT_ROBO_anthropic_appareils-diode.png", "62a9fe80e19b946a6cbbcb0f471b1a5539439c97e7d9095efd4435899aa554fa"],
  [`${AN}/1e8e384cb5bbf67da75851ecce146f47a425af0b.png`, "EXT_ROBO_anthropic_carte-ronde_L1-face.png", "0a1a7e3faa88d736c8d2c8ce1d26a53a954cf8cf861f7fdcbe2f2aa42b16fcce"],
  [`${AN}/23a2565ddbc134172de07ac555329108c418faab.png`, "EXT_ROBO_anthropic_carte-ronde_L2-interne1.png", "837278a7f76c2e10cb3461a425fd69994c51c0867d137e32f086b751c712df12"],
  [`${AN}/89cd4e00c5864d78016ac9de1833f686de4b087b.png`, "EXT_ROBO_anthropic_carte-ronde_L3-interne2.png", "f5863fc14306d7fd443418cebf9736865557abff5f7c820e862ec56a399d2b8d"],
  [`${AN}/66f89422bb621989d75405011bb1659417a67cb6.png`, "EXT_ROBO_anthropic_carte-ronde_L4-dos.png", "6a648e20757feeda1489fa105e142a3ea11f8d28a8129da341d71b954e4bf045"],
  ["https://iprsoftwaremedia.com/219/files/20257/jetson-thor.png", "EXT_ROBO_nvidia_jetson-thor.png", "18ca738c7f2a56feaf7c44c91ba51f78aa2e9cf2a8cb5a0dbe444fa935d4f7dc"],
  ["https://cdn.prod.website-files.com/6980c63561bbbeb67b4b7ab5/698e36ffb230085ccabe9289_698e048370fffd984e9ed12c_67c687406a1fe7cbc0f079dd_digit%252Bworking%252Bat%252Bgxo.jpeg", "EXT_ROBO_gxo_digit-site.jpeg", "a5e3edc33409bac3763c8583f3a4c93d3b4d77db09ddee06fc7be2f5c577e02c"],
  ["https://content.presspage.com/uploads/3228/46f666c4-5f4b-43f3-ad9b-de08d3135cb7/1920_P90646722_highRes_humanoid-robot-figur.jpg?10000", "EXT_ROBO_bmw_figure03-spartanburg.jpg", "34fa2374c5b943b4642430c69722404190b6926c8ba00b33cc04fc063a46d679"],
];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const sortie = sourcesEpisode("LF-001-E2").medias[0];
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
