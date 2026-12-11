// Génère les visuels libres de l'épisode 2 dans la banque de médias ROBO (premier dossier de médias
// de LF-001-E2 dans sources.local.json) : couches de la carte KiCad (Node seul) puis clips MuJoCo
// (Python, MuJoCo et le modèle ALOHA / Apollo de MuJoCo Menagerie). Les clips sont facultatifs : sans
// Python, la scène affiche un cadre « À déposer » et le reste du rendu n'est pas bloqué.
// Usage : node scripts/visuels-e2/generer.mjs
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { sourcesEpisode } from "../chemins.mjs";

const ici = import.meta.dirname;
const sortie = sourcesEpisode("LF-001-E2").medias[0];
const MENAGERIE = "https://github.com/google-deepmind/mujoco_menagerie";
const COMMIT = "526cc497b73413ecd990200b926be9357c6e6b26";
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { stdio: "inherit", shell: false, ...opts });

console.log(`Dossier de sortie : ${sortie}`);
if (run("node", [path.join(ici, "pcb.mjs"), "-", sortie]).status !== 0) process.exit(1);

// Python : py -3, python, python3 (le premier qui répond).
const python = [["py", ["-3"]], ["python", []], ["python3", []]].find(([c, a]) => spawnSync(c, [...a, "--version"]).status === 0);
if (!python) {
  console.warn("Python introuvable : clips MuJoCo non générés (la scène affichera « À déposer »).");
  process.exit(0);
}
const [pyCmd, pyArgs] = python;
const tmp = path.join(os.tmpdir(), "lf-e2");
mkdirSync(tmp, { recursive: true });
const venv = path.join(tmp, "venv");
const pyVenv = path.join(venv, process.platform === "win32" ? "Scripts" : "bin", process.platform === "win32" ? "python.exe" : "python");
if (!existsSync(pyVenv)) run(pyCmd, [...pyArgs, "-m", "venv", venv]);
if (run(pyVenv, ["-m", "pip", "install", "--quiet", "mujoco", "numpy", "imageio", "imageio-ffmpeg"]).status !== 0) {
  console.warn("Installation de MuJoCo impossible : clips non générés.");
  process.exit(0);
}
const menagerie = path.join(tmp, "menagerie");
if (!existsSync(path.join(menagerie, "aloha"))) {
  mkdirSync(menagerie, { recursive: true });
  const git = (...a) => run("git", a, { cwd: menagerie });
  git("init", "--quiet");
  git("remote", "add", "origin", MENAGERIE);
  git("sparse-checkout", "set", "aloha", "apptronik_apollo");
  git("fetch", "--quiet", "--depth", "1", "--filter=blob:none", "origin", COMMIT);
  git("checkout", "--quiet", "FETCH_HEAD");
}
const r = run(pyVenv, [path.join(ici, "simulations.py"), menagerie, sortie]);
if (r.status !== 0) console.warn("Rendu MuJoCo en échec : clips non générés (voir le message ci-dessus).");
