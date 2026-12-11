import type { Calage, Couche, Episode, Extras, ReglageScene, Sequence, Storyboard } from "../../types";
import calage from "./calage.json";
import couches from "./couches.json";
import medias from "./medias.json";
import storyboard from "./storyboard.json";

// LF-001-E1 · Robots humanoïdes, épisode 1 : La matière (storyboard V2 du 11 décembre 2026).
// Le texte, les chiffres et les sources viennent du storyboard ; ce fichier ne fait que choisir la
// scène de chaque séquence et recopier les données des graphiques depuis les fiches preuve
// (P-LF001-xx). Aucune valeur qui n'est pas dans une fiche. Les scènes sont celles de LF-001 (v5).
const brut = storyboard as unknown as Storyboard;

// S02 : plan tenu sur le KPI « > 1 milliard » (asset_ref du storyboard ; mêmes valeurs que LF-001 v5, P-LF001-02).
const KPI_S02: Partial<Sequence> = {
  kpi_display: "> 1 milliard · d'humanoïdes en service en 2050, selon la projection",
  source_citation: "Morgan Stanley Research, 14 mai 2025 [P-LF001-02]",
};
// S01 cite deux fiches (« [P-LF001-01] [P-LF001-02] ») : à l'écran, une seule ligne de source avec les deux références.
const SOURCE_S01 = "Morgan Stanley Research, 14 mai 2025 [P-LF001-01, P-LF001-02]";
const sb: Storyboard = {
  ...brut,
  sequences: brut.sequences.map((s) => {
    if (s.seq_id === "S01") return { ...s, source_citation: SOURCE_S01 };
    if (s.seq_id === "S02" && !s.kpi_display) return { ...s, ...KPI_S02 };
    return s;
  }),
};

// Sources du carton de fin : une ligne par source, avec toutes les fiches preuve qui la citent
// (une séquence peut en citer plusieurs : « … 2025 [P-LF001-01] [P-LF001-02] »).
const parSource = new Map<string, string[]>();
for (const seq of brut.sequences.concat(sb.sequences.filter((s) => s.seq_id === "S02"))) {
  if (!seq.source_citation) continue;
  const fiches = [...seq.source_citation.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
  const texte = seq.source_citation.replace(/\s*\[[^\]]+\]/g, "").trim();
  const dejaVues = parSource.get(texte) ?? [];
  for (const f of fiches) if (!dejaVues.includes(f)) dejaVues.push(f);
  parSource.set(texte, dejaVues);
}
const sources = [...parSource].map(([texte, fiches]) => (fiches.length ? `${texte} · ${fiches.join(", ")}` : texte));

// Photos d'ambiance (registre photos-libres : ROBO-10, ROBO-04, ROBO-08). Industrielles, donc toujours
// créditées et marquées « illustration » : elles ne prouvent rien.
const FOND = {
  laboratoire: { fichier: medias[2], credit: "Photo : Pavel Danilyuk / Pexels" },
};

const scenes: Record<string, ReglageScene & Extras> = {
  // S01 : carte-preuve (extrait de la note), puis second repère « > 1 milliard » [P-LF001-02].
  S01: {
    scene: "kpi",
    preuve: {
      extrait: "likely to reach $5 trillion by 2050",
      source: "Morgan Stanley Research · « Humanoids: A $5 Trillion Market »",
    },
  },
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
    scene: "fourchette",
    titre: "Humanoïdes livrés dans le monde en 2025",
    unite: "unités",
    axe: { max: 20000, pas: 5000 },
    points: [
      { label: "Omdia", valeur: 13318, affichage: "13 318", detail: "Omdia, janvier 2026 · total du décompte" },
      { label: "IDC", valeur: 18000, affichage: "≈ 18 000", detail: "IDC, 9 février 2026 · « près de 18 000 »" },
    ],
    mention: "Écart de mesure entre cabinets, affiché tel quel.",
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
  // S06 : dézoom vers le schéma des 12 couches, couche 12 (constructeurs) allumée.
  S06: { scene: "chaine", allumees: [12], ordreApparition: false },
  S07: {
    scene: "silhouette",
    mention: "Schéma indicatif",
    preuve: {
      extrait: "50 additional actuators in its Gen 3 hands",
      source: "McKinsey, 17 avril 2026 · exemple Tesla Optimus",
    },
  },
  // S08 : la photo générique de bras industriel est abandonnée (storyboard) ; les planches de brevet
  // ne sont pas encore capturées. En attendant, le chiffre seul (P-LF001-08).
  S08: { scene: "kpi" },
  // P-LF001-09 : « SKF will hold a 60% majority stake ». Le reste du capital n'est pas précisé.
  S09: {
    scene: "part",
    titre: "Capital de la coentreprise · accord signé le 2 juillet 2026",
    part: 60,
    etiquette: "SKF · 60 %",
    reste: "reste du capital : non précisé",
    couche: 9,
    fond: FOND.laboratoire,
    preuve: {
      extrait: "SKF will hold a 60% majority stake",
      source: "SKF, communiqué du 2 juillet 2026",
    },
  },
  // P-LF001-11 (AIE, avril 2026).
  S10: {
    scene: "part",
    titre: "Production mondiale d'aimants permanents frittés, 2024",
    part: 94,
    etiquette: "Chine · 94 %",
    reste: "reste du monde",
    couche: 1,
  },
  S11: {
    scene: "carton",
    lien: "l-labs-portfolio.vercel.app/dossiers/robotique-humanoide",
    sources,
  },
};

export const LF001E1: Episode = {
  id: "LF-001-E1",
  storyboard: sb,
  calage: calage as Calage,
  couches: couches as Couche[],
  scenes,
};
