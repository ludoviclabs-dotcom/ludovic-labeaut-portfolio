// Où le projet lit la voix off et les photos, et où il dépose les exports.
// Source de vérité : les dossiers Dropbox déclarés dans sources.local.json (non versionné, voir
// sources.exemple.json). Sans ce fichier, le projet lit public/episodes/<EP>/voix et medias du repo.
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const root = path.resolve(import.meta.dirname, "..");

// Dossier public temporaire de Remotion, hors Dropbox et hors repo : on y copie les polices et
// seulement les fichiers utiles au rendu. Il est vidé à chaque calage. Même chemin que remotion.config.ts.
export const buildPublic = path.join(os.tmpdir(), "lignes-de-force", "public");

export const sourcesEpisode = (EP) => {
  const fichier = path.join(root, "sources.local.json");
  const local = path.join(root, "public", "episodes", EP);
  const defaut = { voix: path.join(local, "voix"), medias: [path.join(local, "medias")], sousTitres: null, exports: null, origine: "repo" };
  if (!existsSync(fichier)) return defaut;
  const conf = JSON.parse(readFileSync(fichier, "utf8"));
  const ep = conf.episodes?.[EP];
  if (!ep) return defaut;
  const abs = (p) => (p ? path.resolve(conf.racine ?? "", p) : null);
  return {
    voix: abs(ep.voix),
    medias: (ep.medias ?? []).map(abs),
    sousTitres: abs(ep.sousTitres),
    exports: abs(ep.exports),
    origine: "sources.local.json",
  };
};
