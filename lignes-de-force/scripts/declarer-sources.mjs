// Déclare les épisodes V2 (LF-001-E1, E2, E3) dans sources.local.json et récupère leur storyboard.
//
// - sources.local.json (non versionné) est créé s'il manque, complété sinon : les autres épisodes et
//   la « racine » déjà présents sont conservés. Il lit la voix off dans « 02 - Voix off » de chaque
//   épisode et dépose les .srt dans « 05 - Sous-titres ». Aucun dossier d'exports n'est déclaré :
//   le rendu reste dans out/ et ne touche pas à « 06 - Exports ».
// - Le storyboard de chaque épisode est copié depuis « 01 - Script et découpage » (source de vérité)
//   vers src/episodes/<code>/storyboard.json, après quelques contrôles ; couches.json et medias.json
//   sont complétés au besoin.
//
// Usage : node scripts/declarer-sources.mjs [racine du Dropbox « 100 - projet vidéo »]
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const fichier = path.join(root, "sources.local.json");
const conf = existsSync(fichier) ? JSON.parse(readFileSync(fichier, "utf8")) : {};
conf.racine = process.argv[2] ?? conf.racine ?? "C:/Users/Ludo/Dropbox/100 - projet vidéo";
conf.episodes ??= {};

const EPISODES = {
  "LF-001-E1": { dossier: "LF-001-E1_la-matiere", sequences: 11, medias: ["02 - Banque de médias/01 - Photos/ROBO - Robotique"] },
  "LF-001-E2": { dossier: "LF-001-E2_le-cerveau", sequences: 13, medias: ["02 - Banque de médias/01 - Photos/ROBO - Robotique"] },
  "LF-001-E3": { dossier: "LF-001-E3_l-equation", sequences: 14, medias: ["02 - Banque de médias/01 - Photos/ROBO - Robotique"] },
};

const PLANCHES_E1 = [
  "EXT_ROBO_brevet_US8467903B2_fig1.png",
  "EXT_ROBO_brevet_US2906143A_planche1.png",
  "EXT_ROBO_brevet_US2683379A_planche1.png",
];

// Visuels de l'épisode 2 : couches de la carte KiCad (scripts/visuels-e2/pcb.mjs) et clips MuJoCo
// (scripts/visuels-e2/simulations.py), générés par script dans la banque de médias ROBO.
const MEDIAS_E2 = [
  "EXT_ROBO_kicad_video_FCu.svg",
  "EXT_ROBO_kicad_video_In1Cu.svg",
  "EXT_ROBO_kicad_video_In2Cu.svg",
  "EXT_ROBO_kicad_video_BCu.svg",
  "EXT_ROBO_mujoco_aloha_bimanuel.mp4",
  "EXT_ROBO_mujoco_apollo_humanoide.mp4",
  // Photos et schémas officiels (Anthropic, Nvidia, GXO / Agility Robotics, BMW Group PressClub) :
  // téléchargés par scripts/visuels-e2/photos.mjs, jamais versionnés.
  "EXT_ROBO_anthropic_appareils-diode.png",
  "EXT_ROBO_anthropic_carte-ronde_L1-face.png",
  "EXT_ROBO_anthropic_carte-ronde_L2-interne1.png",
  "EXT_ROBO_anthropic_carte-ronde_L3-interne2.png",
  "EXT_ROBO_anthropic_carte-ronde_L4-dos.png",
  "EXT_ROBO_nvidia_jetson-thor.png",
  "EXT_ROBO_gxo_digit-site.jpeg",
  "EXT_ROBO_bmw_figure03-spartanburg.jpg",
];

// Visuels de l'épisode 3 : photos 1X (scripts/visuels-e3/photos.mjs) et carte Natural Earth
// (scripts/visuels-e3/carte.mjs), dans la banque de médias ROBO.
const MEDIAS_E3 = [
  "EXT_ROBO_1x_neo-maison.jpg",
  "EXT_ROBO_1x_neo-cuisine.jpg",
  "EXT_ROBO_naturalearth_carte-chine-europe-usa.svg",
];

let erreurs = 0;
for (const [code, e] of Object.entries(EPISODES)) {
  const base = `03 - Épisodes/${e.dossier}`;
  conf.episodes[code] = {
    voix: `${base}/02 - Voix off`,
    medias: e.medias,
    sousTitres: `${base}/05 - Sous-titres`,
  };
  const source = path.resolve(conf.racine, base, "01 - Script et découpage", `${code}_storyboard.json`);
  if (!existsSync(source)) {
    console.error(`  ! Storyboard introuvable : ${source}`);
    erreurs++;
    continue;
  }
  const sb = JSON.parse(readFileSync(source, "utf8"));
  const pb = [];
  if (sb.sequences.length !== e.sequences) pb.push(`${sb.sequences.length} séquences au lieu de ${e.sequences}`);
  if (sb.sequences.some((s) => !s.subtitle_lines?.length)) pb.push("subtitle_lines manquant");
  if (sb.sequences.some((s) => /Fable 5\.2|\b1X\b/.test(s.tts_text))) pb.push("alias absents du tts_text (Fable 5.2 ou 1X)");
  if (pb.length) {
    console.error(`  ! ${code} : ${pb.join(" ; ")}`);
    erreurs++;
    continue;
  }
  const dossierEp = path.join(root, "src", "episodes", code);
  mkdirSync(dossierEp, { recursive: true });
  copyFileSync(source, path.join(dossierEp, "storyboard.json"));
  // Couches et photos : celles de LF-001 pour l'épisode 1 (monté) ; E2 et E3 n'ont besoin que d'une liste de photos vide.
  const modele = path.join(root, "src", "episodes", "LF-001");
  if (code === "LF-001-E1") {
    for (const f of ["couches.json", "medias.json"]) if (!existsSync(path.join(dossierEp, f))) copyFileSync(path.join(modele, f), path.join(dossierEp, f));
    // Planches de brevet de S07 et S08 (banque de médias ROBO) : ajoutées à medias.json si elles y manquent.
    const fMedias = path.join(dossierEp, "medias.json");
    const liste = JSON.parse(readFileSync(fMedias, "utf8"));
    const manquants = PLANCHES_E1.filter((m) => !liste.includes(m));
    if (manquants.length) writeFileSync(fMedias, JSON.stringify([...liste, ...manquants], null, 2) + "\n");
  } else if (code === "LF-001-E2") {
    // Couches identiques à celles de l'épisode 1 ; médias générés ajoutés à la liste.
    if (!existsSync(path.join(dossierEp, "couches.json"))) copyFileSync(path.join(modele, "couches.json"), path.join(dossierEp, "couches.json"));
    writeFileSync(path.join(dossierEp, "medias.json"), JSON.stringify(MEDIAS_E2, null, 2) + "\n");
  } else if (code === "LF-001-E3") {
    if (!existsSync(path.join(dossierEp, "couches.json"))) copyFileSync(path.join(modele, "couches.json"), path.join(dossierEp, "couches.json"));
    writeFileSync(path.join(dossierEp, "medias.json"), JSON.stringify(MEDIAS_E3, null, 2) + "\n");
  } else if (!existsSync(path.join(dossierEp, "medias.json"))) writeFileSync(path.join(dossierEp, "medias.json"), "[]\n");
  console.log(`${code} : storyboard copié (${sb.sequences.length} séquences), voix ${path.resolve(conf.racine, conf.episodes[code].voix)}`);
}
writeFileSync(fichier, JSON.stringify(conf, null, 2) + "\n");
console.log(`sources.local.json écrit (racine : ${conf.racine}).`);
if (erreurs) process.exit(1);
