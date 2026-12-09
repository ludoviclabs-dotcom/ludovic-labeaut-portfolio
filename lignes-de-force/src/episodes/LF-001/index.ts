import type { Calage, Couche, Episode, ReglageScene, Storyboard } from "../../types";
import { decouperSource } from "../../ui/texte";
import calage from "./calage.json";
import couches from "./couches.json";
import medias from "./medias.json";
import storyboard from "./storyboard.json";

// LF-001 · Robotique humanoïde. Le texte, les chiffres et les sources viennent du storyboard v3 ;
// ce fichier ne fait que choisir la scène de chaque séquence et recopier les données des
// graphiques depuis les fiches preuve (P-LF001-xx). Aucune valeur qui n'est pas dans une fiche.
const sb = storyboard as Storyboard;

// Sources du carton de fin : une ligne par source, avec les fiches preuve qui la citent.
const parSource = new Map<string, string[]>();
for (const seq of sb.sequences) {
  const s = decouperSource(seq.source_citation);
  if (!s) continue;
  const fiches = parSource.get(s.texte) ?? [];
  if (s.fiche) fiches.push(s.fiche);
  parSource.set(s.texte, fiches);
}
const sources = [...parSource].map(([texte, fiches]) =>
  fiches.length ? `${texte} · ${fiches.join(", ")}` : texte,
);

const scenes: Record<string, ReglageScene> = {
  S01: { scene: "kpi" },
  S02: { scene: "kpi" },
  // P-LF001-03 (IDC, 2025, robots seuls) et P-LF001-01 (Morgan Stanley, 2050, chaîne comprise).
  S03: {
    scene: "trajectoire",
    unite: "Md$",
    bornes: { anneeMin: 2024, anneeMax: 2050, valeurMin: 0.1, valeurMax: 10000 },
    points: [
      { annee: 2025, valeur: 0.44, etiquette: "≈ 440 M$", perimetre: "IDC · ventes, robots seuls" },
      { annee: 2050, valeur: 5000, etiquette: "5 000 Md$", perimetre: "Morgan Stanley · projection, chaîne comprise" },
    ],
    avertissement: "Échelle logarithmique. Deux sources, deux périmètres : aucune valeur intermédiaire.",
  },
  // P-LF001-04 : deux repères concordants, Omdia et IDC, affichés sous la source.
  S04: {
    scene: "kpi",
    reperes: [
      { libelle: "Omdia, janvier 2026 · total 13 318", valeur: "13 318" },
      { libelle: "IDC, 9 février 2026 · près de 18 000", valeur: "≈ 18 000" },
    ],
  },
  // P-LF001-05 (Omdia, livraisons 2025).
  S05: {
    scene: "barres",
    titre: "Livraisons 2025 · décompte Omdia, total 13 318",
    note: "Unitree déclare plus de 5 500 livraisons (communiqué de l'entreprise, non retenu dans le total Omdia)",
    barres: [
      { nom: "AgiBot", valeur: 5168, affichage: "5 168", accent: true },
      { nom: "Unitree", valeur: 4200, affichage: "4 200", accent: true },
      { nom: "UBTech", valeur: 1000, affichage: "1 000", accent: true },
      { nom: "Autres", valeur: 2950, affichage: "2 950", accent: false },
    ],
  },
  S06: { scene: "chaine", allumees: [], ordreApparition: true },
  S07: { scene: "silhouette", mention: "Schéma indicatif" },
  S08: {
    scene: "photo",
    fichier: medias[0],
    description: "bras robot industriel (ROBO-01)",
    credit: "Photo : Freek Wolsink / Pexels",
    acteurs: ["Harmonic Drive", "Nabtesco", "SKF", "THK", "Schaeffler"],
  },
  S09: { scene: "chaine", allumees: [8, 9], ordreApparition: false, avecKpi: true },
  // P-LF001-11 (AIE, avril 2026).
  S10: {
    scene: "part",
    titre: "Production mondiale d'aimants permanents frittés, 2024",
    part: 94,
    etiquette: "Chine · 94 %",
    reste: "reste du monde",
    couche: 1,
  },
  S11: { scene: "chaine", allumees: [1, 8, 9], ordreApparition: false },
  S12: {
    scene: "carton",
    lien: "l-labs-portfolio.vercel.app/dossiers/robotique-humanoide",
    sources,
  },
};

export const LF001: Episode = {
  id: "LF-001",
  storyboard: sb,
  calage: calage as Calage,
  couches: couches as Couche[],
  scenes,
};
