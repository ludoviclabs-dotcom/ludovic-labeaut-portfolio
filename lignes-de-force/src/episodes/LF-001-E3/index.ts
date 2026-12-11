import type { Calage, Couche, Episode, Extras, ReglageScene, Sequence, Storyboard } from "../../types";
import calage from "./calage.json";
import couches from "./couches.json";
import storyboard from "./storyboard.json";

// LF-001-E3 · Robots humanoïdes, épisode 3 : L'équation (storyboard V2 du 11 décembre 2026).
// Le texte, les chiffres et les sources viennent du storyboard et des fiches preuve P-LF001-20 à -27
// (rappels : -05, -11, -13, -16 à -18). Les cases, tableaux et la carte sont des lectures éditoriales
// sans chiffre propre ; les photos 1X sont créditées (conditions d'usage à vérifier).
const brut = storyboard as unknown as Storyboard;

// Accroches d'écran raccourcies pour tenir dans la colonne du chiffre (la source reste celle du storyboard).
const KPI: Record<string, Partial<Sequence>> = {
  S03: {
    source_citation:
      "Agility, 15 sept. 2026 · Figure, 17 juil. 2025 · Unitree, pages G1 et H2 · Apptronik, page Apollo [P-LF001-20, P-LF001-21, P-LF001-22, P-LF001-23]",
  },
  S08: { kpi_display: "20 000 $ · ou 499 $/mois, NEO en accès anticipé, livraisons annoncées en 2026" },
  S06: {
    kpi_display: "< 10 $/h · coût d'exploitation d'un robot au début des années 2030 (estimation)",
    source_citation: "William Blair, 26 mai 2026 · BLS, 9 septembre 2026 [P-LF001-25, P-LF001-26]",
  },
  S11: {
    kpi_display:
      "94 % · des aimants frittés fabriqués en Chine (2024) ; ≈ 8 humanoïdes sur 10 livrés par trois constructeurs chinois (Omdia, 2025)",
    source_citation: "AIE, avril 2026 · Omdia, janvier 2026 [P-LF001-11, P-LF001-05]",
  },
};
// Espaces insécables dans les dates des sources (« 9 septembre 2026 ») et devant « Apollo ».
const MOIS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|janv\\.|févr\\.|juil\\.|sept\\.";
const nb = (t: string | null) =>
  t === null
    ? t
    : t
        .replace(new RegExp(`(\\d) (?=(${MOIS})(?![a-zé]))`, "g"), "$1\u00a0")
        .replace(new RegExp(`(${MOIS}) (?=\\d{4})`, "g"), "$1\u00a0")
        .replace("page Apollo", "page\u00a0Apollo");
const sb: Storyboard = {
  ...brut,
  sequences: brut.sequences.map((s0) => {
    const s = KPI[s0.seq_id] ? { ...s0, ...KPI[s0.seq_id] } : s0;
    return { ...s, source_citation: nb(s.source_citation) };
  }),
};

// Carton de fin : une ligne par source, avec les fiches preuve qui la citent.
const parSource = new Map<string, string[]>();
for (const seq of sb.sequences) {
  if (!seq.source_citation || /^Rappel/.test(seq.source_citation)) continue;
  const fiches = [...seq.source_citation.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
  const texte = seq.source_citation.replace(/\s*\[[^\]]+\]/g, "").trim();
  // Même fiche déjà citée par une autre séquence (S08 et S09 pour NEO) : une seule ligne de source.
  if (fiches.length && [...parSource.values()].some((v) => fiches.every((f) => v.includes(f)))) continue;
  const vues = parSource.get(texte) ?? [];
  for (const f of fiches) if (!vues.includes(f)) vues.push(f);
  parSource.set(texte, vues);
}
const sources = [...parSource].map(([texte, fiches]) => (fiches.length ? `${texte} · ${fiches.join(", ")}` : texte));

const TITRES_CASES = ["Fiabilité", "Énergie", "Mains", "Calcul"];
const cases = (etats: Array<"vide" | "acquis" | "actif">, details: Record<number, { texte: string; ligne?: number }[]> = {}, lignes: Record<number, number> = {}) =>
  TITRES_CASES.map((titre, i) => ({ titre, etat: etats[i], ligne: lignes[i], details: details[i] }));

// Tableau du scénario (S10 puis S12) : la colonne de gauche s'ouvre en S10, celle de droite en S11 et S12.
const COLONNES_SCENARIO = ["Trajectoire favorable", "Trajectoire défavorable"];

const scenes: Record<string, ReglageScene & Extras> = {
  // S01 : quatre quadrants, titres seuls.
  S01: { scene: "cases", titre: "Quatre obstacles physiques", cases: cases(["vide", "vide", "vide", "vide"]) },
  // S02 : quadrant fiabilité allumé ; rappel du score en petit corps (P-LF001-13), exigence en mots seulement.
  S02: {
    scene: "cases",
    titre: "Quatre obstacles physiques",
    cases: cases(
      ["actif", "vide", "vide", "vide"],
      {
        0: [
          { texte: "Rappel : 64,9 % · RoboDojo, robot simulé, tests Anthropic", ligne: 0 },
          { texte: "Exigence d'une ligne de production : chaque geste raté coûte une pièce ou un arrêt", ligne: 2 },
        ],
      },
      { 0: 0 },
    ),
  },
  // S03 : autonomies annoncées (P-LF001-20 à -23), valeurs constructeur recopiées des fiches.
  S03: {
    scene: "matrice",
    titre: "Énergie · autonomie annoncée par les constructeurs",
    colonnes: ["Robot", "Autonomie", "Précision"],
    lignes: [
      { cellules: ["Agility Robotics · Digit 5", "1 h 30", "par batterie"], ligne: 0 },
      { cellules: ["Unitree · G1", "≈ 2 h", "page produit"], ligne: 0 },
      { cellules: ["Unitree · H2", "≈ 3 h", "page produit"], ligne: 0 },
      { cellules: ["Apptronik · Apollo", "4 h", "par batterie échangeable"], ligne: 0 },
      { cellules: ["Figure · Figure 03", "5 h", "à performance maximale (batterie de 2,3 kWh)"], ligne: 1 },
    ],
  },
  // S04 : mains, puis calcul, en mots seulement (aucune source primaire chiffrée).
  S04: {
    scene: "cases",
    titre: "Quatre obstacles physiques",
    cases: cases(
      ["acquis", "acquis", "actif", "actif"],
      {
        2: [{ texte: "Truffées de micro-moteurs, elles s'usent vite face aux chocs et à l'abrasion", ligne: 0 }],
        3: [{ texte: "Il doit rester à bord : un aller-retour par le cloud arrive trop tard pour rattraper un bipède qui perd l'équilibre", ligne: 2 }],
      },
      { 2: 0, 3: 2 },
    ),
  },
  // S05 : coût complet en trois briques, sans chiffre.
  S05: {
    scene: "cases",
    titre: "Côté robot : le coût complet",
    cases: [
      { titre: "Achat ou location", etat: "actif", ligne: 3 },
      { titre: "Énergie", etat: "actif", ligne: 3 },
      { titre: "Maintenance", etat: "actif", ligne: 3 },
    ],
    mention: "Comparaison de coûts horaires · lecture éditoriale L-Labs · aucun chiffre",
  },
  // S06 : un seul point sourcé côté robot (estimation William Blair) face au palier américain (BLS). Pas de courbe.
  S06: {
    scene: "barres",
    titre: "Coût horaire · robot (estimation) et employeur américain",
    note: "Barre du robot : plafond de l'estimation (< 10 $/h). Coût total employeur par heure travaillée, industrie manufacturière privée, juin 2026.",
    barres: [
      { nom: "Robot, début des années 2030", valeur: 10, affichage: "< 10 $/h", accent: true },
      { nom: "Industrie américaine", valeur: 48.62, affichage: "48,62 $/h", accent: false },
    ],
  },
  // S07 : salaire annuel chinois (P-LF001-27), en encart séparé, sans conversion horaire.
  S07: { scene: "kpi" },
  // S08 : prix de NEO (P-LF001-24) à côté d'une photo officielle de 1X.
  S08: {
    scene: "media",
    media: {
      fichier: "EXT_ROBO_1x_neo-maison.jpg",
      type: "image",
      ratio: 16 / 9,
      legende: "NEO, le robot domestique de 1X · photo officielle",
      credit: "1X Technologies (1x.tech) · conditions d'usage à vérifier",
    },
  },
  // S09 : extrait original du communiqué (P-LF001-24), à côté d'une seconde photo officielle.
  S09: {
    scene: "media",
    media: {
      fichier: "EXT_ROBO_1x_neo-cuisine.jpg",
      type: "image",
      ratio: 16 / 9,
      legende: "NEO dans une cuisine · photo officielle",
      credit: "1X Technologies (1x.tech) · communiqué du 27 octobre 2025 · conditions d'usage à vérifier · [P-LF001-24]",
    },
    colonne: {
      titre: "Extrait original · 1X, 27 octobre 2025",
      lignes: [{ texte: "« owners can schedule a 1X Expert to guide it through unknown tasks »", ligne: 0 }],
    },
  },
  // S10 : « Scénario · au conditionnel », colonne de gauche (trajectoire favorable), sans chiffre.
  S10: {
    scene: "matrice",
    titre: "Scénario · au conditionnel",
    colonnes: COLONNES_SCENARIO,
    lignes: [
      { cellules: ["Les volumes font baisser les coûts", ""], ligne: 1 },
      { cellules: ["Les modèles gagnent en fiabilité", ""], ligne: 2 },
      { cellules: ["Japon, Corée du Sud, Europe : des robots sur les postes les plus pénibles", ""], ligne: 3 },
      { cellules: ["Laboratoires : bancs automatisés, reliés par des standards communs, jour et nuit", ""], ligne: 6 },
    ],
    mention: "Scénario d'ici 2035 à 2050 · lecture éditoriale L-Labs · aucun chiffre",
  },
  // S11 : carte Natural Earth (domaine public) ; rappels P-LF001-11 et P-LF001-05.
  S11: {
    scene: "media",
    media: {
      fichier: "EXT_ROBO_naturalearth_carte-chine-europe-usa.svg",
      type: "image",
      ratio: 1600 / 516,
      legende: "Carte schématique : flux de matière et de conception autour de l'Europe · illustration",
      credit: "Fond de carte : Natural Earth (domaine public)",
    },
    colonne: {
      titre: "La seconde trajectoire",
      lignes: [
        { texte: "Chine : matière (aimants) et assemblage", ligne: 1 },
        { texte: "États-Unis : puces et modèles de pointe", ligne: 3 },
        { texte: "Europe : prise entre les deux", ligne: 5 },
      ],
    },
  },
  // S12 : colonne de droite du tableau (trajectoire défavorable) ; la colonne de gauche reste lisible.
  S12: {
    scene: "matrice",
    titre: "Scénario · au conditionnel",
    colonnes: COLONNES_SCENARIO,
    lignes: [
      { cellules: ["Les volumes font baisser les coûts", "Dépendance : Chine (matière, assemblage), États-Unis (puces, modèles), Europe entre les deux"] },
      { cellules: ["Les modèles gagnent en fiabilité", "Flottes reliées au même modèle : une mise à jour défaillante ou une cyberattaque exposeraient des chaînes logistiques entières"], ligne: 0 },
      { cellules: ["Japon, Corée du Sud, Europe : des robots sur les postes les plus pénibles", ""] },
      { cellules: ["Laboratoires : bancs automatisés, reliés par des standards communs, jour et nuit", ""] },
    ],
    mention: "Scénario d'ici 2035 à 2050 · lecture éditoriale L-Labs · aucun chiffre",
  },
  // S13 : schéma des 12 couches, couches 1, 8, 9 et 11 allumées.
  S13: { scene: "chaine", allumees: [1, 8, 9, 11], ordreApparition: false },
  S14: {
    scene: "carton",
    lien: "l-labs-portfolio.vercel.app/dossiers/robotique-humanoide",
    sources,
  },
};

export const LF001E3: Episode = {
  id: "LF-001-E3",
  storyboard: sb,
  calage: calage as Calage,
  couches: couches as Couche[],
  scenes,
};
