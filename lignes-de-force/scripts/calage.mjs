// Calage de la timeline d'un épisode : lit le storyboard, cherche la voix off de chaque séquence
// dans public/episodes/<EP>/voix/, mesure sa durée avec ffprobe et écrit src/episodes/<EP>/calage.json.
// Sans fichier audio, la séquence garde la durée estimée du storyboard (estimated_sec).
// Écrit aussi out/<EP>.srt (sous-titres calés sur la même timeline).
//
// Usage : node scripts/calage.mjs [LF-001]
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildPublic, sourcesEpisode } from "./chemins.mjs";
import { blocsDepuisLignes } from "./soustitres.mjs";

const EP = process.argv[2] ?? "LF-001";
const root = path.resolve(import.meta.dirname, "..");
const epSrc = path.join(root, "src", "episodes", EP);
const sources = sourcesEpisode(EP);
const epPublic = path.join(root, "public", "episodes", EP);
const config = JSON.parse(readFileSync(path.join(root, "src", "reglages.json"), "utf8"));
const storyboard = JSON.parse(readFileSync(path.join(epSrc, "storyboard.json"), "utf8"));

const voixDir = sources.voix;
const voixFiles = existsSync(voixDir) ? readdirSync(voixDir) : [];
const AUDIO_EXT = /\.(mp3|wav|m4a|aac|flac)$/i;

// Accepte « LF-001_01_intro.mp3 », « S01.mp3 », « 01.wav »… : le premier nombre après le code épisode.
const numeroDe = (file) => {
  const sansEp = file.replace(EP, "");
  const m = sansEp.match(/(?:^|[_\-\s])S?(\d{1,2})(?=[_\-\s.])/i);
  return m ? Number(m[1]) : null;
};

const ffprobe = (file) => {
  try {
    const out = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file],
      { encoding: "utf8" },
    );
    return Number(out.trim());
  } catch {
    console.warn(`  ! ffprobe n'a pas pu lire ${file}`);
    return null;
  }
};

const { amorceSec, respirationSec } = config.voix;
let t = 0;
const sequences = storyboard.sequences.map((seq, i) => {
  const n = Number(seq.seq_id.replace(/\D/g, "")) || i + 1;
  const fichier = voixFiles.find((f) => AUDIO_EXT.test(f) && numeroDe(f) === n) ?? null;
  const audioSec = fichier ? ffprobe(path.join(voixDir, fichier)) : null;
  const dureeSec = audioSec
    ? Math.round((amorceSec + audioSec + respirationSec) * 100) / 100
    : seq.estimated_sec;
  const entree = {
    seq_id: seq.seq_id,
    debutSec: Math.round(t * 100) / 100,
    dureeSec,
    origine: audioSec ? "audio" : "estimation",
    audio: fichier ? `episodes/${EP}/voix/${fichier}` : null,
    audioSec,
  };
  t += dureeSec;
  return entree;
});

// Photos attendues par l'épisode (medias.json), cherchées dans les dossiers déclarés.
const attendus = JSON.parse(readFileSync(path.join(epSrc, "medias.json"), "utf8"));
const trouves = {};
for (const nom of attendus) {
  const dir = sources.medias.find((d) => d && existsSync(path.join(d, nom)));
  if (dir) trouves[nom] = path.join(dir, nom);
}
const medias = Object.keys(trouves);
const musique = existsSync(epPublic)
  ? (readdirSync(epPublic).find((f) => /^musique\.(mp3|wav|m4a)$/i.test(f)) ?? null)
  : null;

// Dossier public temporaire de Remotion : vidé puis rempli des seuls fichiers utiles. Les originaux
// restent dans leurs dossiers (02 - Voix off, Banque de médias) : aucune copie ailleurs.
rmSync(buildPublic, { recursive: true, force: true });
const buildEp = path.join(buildPublic, "episodes", EP);
mkdirSync(path.join(buildEp, "voix"), { recursive: true });
mkdirSync(path.join(buildEp, "medias"), { recursive: true });
cpSync(path.join(root, "public", "fonts"), path.join(buildPublic, "fonts"), { recursive: true });
for (const s of sequences) {
  if (s.audio) copyFileSync(path.join(voixDir, path.basename(s.audio)), path.join(buildPublic, s.audio));
}
for (const [nom, src] of Object.entries(trouves)) copyFileSync(src, path.join(buildEp, "medias", nom));
if (musique) copyFileSync(path.join(epPublic, musique), path.join(buildEp, musique));
const ignores = voixFiles.filter((f) => AUDIO_EXT.test(f) && numeroDe(f) === null);

const calage = {
  episode: EP,
  genere: "par scripts/calage.mjs, ne pas éditer à la main",
  totalSec: Math.round(t * 100) / 100,
  sequences,
  medias,
  musique: musique ? `episodes/${EP}/${musique}` : null,
};

// Sous-titres SRT : chaque séquence découpée en blocs de deux lignes, au prorata des caractères.
const srtTime = (s) => {
  const ms = Math.round(s * 1000);
  const p = (v, l = 2) => String(v).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const blocs = (brut, max) => {
  // Espaces insécables : « 5 000 », « 60 % », « 440 M$ » ne sont jamais coupés.
  const texte = brut.replace(/(\d) (?=\d{3}\b)/g, "$1\u00a0").replace(/ (?=(%|M\$|Md\$)(\s|$|[.,;:]))/g, "\u00a0");
  const phrases = texte.match(/[^.:;!?]+[.:;!?]*\s*/g) ?? [texte];
  const out = [];
  for (const ph of phrases) {
    let cur = "";
    for (const mot of ph.trim().split(/\s+/)) {
      if ((cur + " " + mot).trim().length > max && cur) {
        out.push(cur.trim());
        cur = mot;
      } else cur = (cur + " " + mot).trim();
    }
    if (cur) out.push(cur.trim());
  }
  return out;
};
// Regroupe les blocs trop brefs pour être lus (< dureeMinSec) avec un voisin de la même séquence :
// fusion simple si le texte tient dans un bloc, sinon les deux blocs sont recoupés à parts égales.
// Le texte n'est jamais modifié, seulement redécoupé ; le calage reste au prorata des caractères.
const DUREE_MIN = config.sousTitres.dureeMinSec ?? 1.2;
const couperEnDeux = (texte) => {
  const mots = texte.split(" ");
  let meilleur = null;
  for (let i = 1; i < mots.length; i++) {
    const a = mots.slice(0, i).join(" ");
    const b = mots.slice(i).join(" ");
    const ecart = Math.abs(a.length - b.length);
    if (!meilleur || ecart < meilleur.ecart) meilleur = { a, b, ecart };
  }
  return meilleur ? [meilleur.a, meilleur.b] : null;
};
const regrouper = (parts, parole, max) => {
  const out = [...parts];
  const tenaces = new Set();
  for (let garde = 0; garde < 100 && out.length > 1; garde++) {
    const total = out.reduce((s, p) => s + p.length, 0);
    const duree = (p) => (p.length / total) * parole;
    const i = out.findIndex((p) => duree(p) < DUREE_MIN && !tenaces.has(p));
    if (i < 0) break;
    const voisins = [i - 1, i + 1].filter((j) => j >= 0 && j < out.length);
    const joindre = (j) => (j < i ? `${out[j]} ${out[i]}` : `${out[i]} ${out[j]}`);
    const fusion = voisins
      .map((j) => ({ j, texte: joindre(j) }))
      .filter((f) => f.texte.length <= max)
      .sort((x, y) => x.texte.length - y.texte.length)[0];
    if (fusion) {
      out.splice(Math.min(i, fusion.j), 2, fusion.texte);
      continue;
    }
    const j = [...voisins].sort((x, y) => out[x].length - out[y].length)[0];
    const moities = couperEnDeux(joindre(j));
    if (moities && moities.every((m) => m.length <= max && duree(m) >= DUREE_MIN)) {
      out.splice(Math.min(i, j), 2, ...moities);
    } else tenaces.add(out[i]);
  }
  return out;
};
let srt = "";
let k = 1;
// Si le storyboard porte subtitle_lines (coupures | validées), chaque ligne devient un bloc tel quel
// (scripts/soustitres.mjs) ; sinon, repli sur le découpage automatique de subtitle_text ci-dessus.
let blocsAuto = 0;
storyboard.sequences.forEach((seq, i) => {
  const c = sequences[i];
  const parole = c.audioSec ?? Math.max(1, c.dureeSec - respirationSec);
  const debut = c.audioSec ? amorceSec : 0;
  if (seq.subtitle_lines?.length) {
    c.sousTitres = blocsDepuisLignes(seq, parole, debut, config.sousTitres.dureeMinSec ?? 1.2);
    for (const b of c.sousTitres) {
      srt += `${k++}\n${srtTime(c.debutSec + b.debutSec)} --> ${srtTime(c.debutSec + b.finSec)}\n${b.texte}\n\n`;
    }
    return;
  }
  blocsAuto++;
  const max = config.sousTitres.caracteresParBloc;
  const parts = regrouper(blocs(seq.subtitle_text, max), parole, max);
  const total = parts.reduce((s, p) => s + p.length, 0);
  let cur = debut;
  c.sousTitres = parts.map((texte) => {
    const d = (texte.length / total) * parole;
    const bloc = { debutSec: Math.round(cur * 100) / 100, finSec: Math.round((cur + d) * 100) / 100, texte };
    srt += `${k++}\n${srtTime(c.debutSec + cur)} --> ${srtTime(c.debutSec + cur + d)}\n${texte}\n\n`;
    cur += d;
    return bloc;
  });
});
writeFileSync(path.join(epSrc, "calage.json"), JSON.stringify(calage, null, 2) + "\n");
mkdirSync(path.join(root, "out"), { recursive: true });
writeFileSync(path.join(root, "out", `${EP}.srt`), srt);
// Copie nommée comme les exports de la série (LF-<num>_<sujet>_v<version>_<langue>.srt), prête à déposer
// dans « 05 - Sous-titres ».
const sujetSrt = (storyboard.episode ?? EP).replace(`${EP}_`, "");
const nomSrt = `${EP}_${sujetSrt}_${storyboard.version}_${storyboard.langue}.srt`;
writeFileSync(path.join(root, "out", nomSrt), srt);
{
  const cues = storyboard.sequences.flatMap((_, i) => sequences[i].sousTitres.map((b) => b.finSec - b.debutSec));
  const courts = cues.filter((d) => d < (config.sousTitres.dureeMinSec ?? 1.2) - 0.01).length;
  console.log(
    `Sous-titres : ${cues.length} blocs (${blocsAuto ? `${blocsAuto} séquences en découpage automatique, ` : "tous issus de subtitle_lines, "}` +
      `durée ${Math.min(...cues).toFixed(1)}–${Math.max(...cues).toFixed(1)} s, ${courts} sous ${config.sousTitres.dureeMinSec ?? 1.2} s) → out/${nomSrt}`,
  );
}

const avecVoix = sequences.filter((s) => s.origine === "audio").length;
console.log(`Sources (${sources.origine}) : voix ${voixDir}`);
if (ignores.length) console.warn(`  ! Sans numéro de séquence, ignorés : ${ignores.join(", ")} (renommer en ${EP}_01_….mp3)`);
for (const nom of attendus) if (!trouves[nom]) console.warn(`  ! Photo attendue introuvable : ${nom}`);
console.log(
  `${EP} : ${sequences.length} séquences, ${calage.totalSec.toFixed(1)} s ` +
    `(${avecVoix} calées sur la voix, ${sequences.length - avecVoix} sur l'estimation). ` +
    `Médias : ${medias.length}. Sous-titres : out/${EP}.srt`,
);
