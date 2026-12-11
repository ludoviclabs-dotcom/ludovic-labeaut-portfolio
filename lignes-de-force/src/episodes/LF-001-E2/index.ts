import type { Calage, Couche, Episode, Extras, Media, ReglageScene, Sequence, Storyboard } from "../../types";
import calage from "./calage.json";
import couches from "./couches.json";
import storyboard from "./storyboard.json";

// LF-001-E2 · Robots humanoïdes, épisode 2 : Le cerveau (storyboard V2 du 11 décembre 2026).
// Le texte, les chiffres et les sources viennent du storyboard et des fiches preuve P-LF001-13 à -19.
// Photos et schémas officiels (Anthropic, Nvidia, GXO / Agility, BMW) téléchargés par scripts/visuels-e2/photos.mjs ;
// visuels libres générés par script (scripts/visuels-e2/generer.mjs). Tout est légendé et crédité.
const brut = storyboard as unknown as Storyboard;

// Accroches d'écran raccourcies pour tenir dans la colonne du chiffre (le texte de la source reste celui du storyboard).
const KPI: Record<string, Partial<Sequence>> = {
  S05: { kpi_display: "< 1 jour · par carte ; 3 appareils, circuits 4 couches, boîtiers et logiciel" },
  S06: { kpi_display: "MHS · Model Hardware Standard, préversion du 27 août 2026" },
  S11: {
    kpi_display: "< 1 jour · par carte, rappel Anthropic × Diode",
    source_citation: "Anthropic, 9 novembre 2026 [P-LF001-14]",
  },
};
const sb: Storyboard = {
  ...brut,
  sequences: brut.sequences.map((s) => (KPI[s.seq_id] ? { ...s, ...KPI[s.seq_id] } : s)),
};

// Carton de fin : une ligne par source, avec les fiches preuve qui la citent (P-LF001-13 à -19).
const parSource = new Map<string, string[]>();
for (const seq of sb.sequences) {
  if (!seq.source_citation || /^Rappel/.test(seq.source_citation)) continue;
  const fiches = [...seq.source_citation.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
  const texte = seq.source_citation.replace(/\s*\[[^\]]+\]/g, "").trim();
  const vues = parSource.get(texte) ?? [];
  for (const f of fiches) if (!vues.includes(f)) vues.push(f);
  parSource.set(texte, vues);
}
const sources = [...parSource].map(([texte, fiches]) => (fiches.length ? `${texte} · ${fiches.join(", ")}` : texte));

// Visuels libres générés par script (scripts/visuels-e2) : à vérifier dans le registre de licences.
const CLIP_ALOHA: Media = {
  fichier: "EXT_ROBO_mujoco_aloha_bimanuel.mp4",
  type: "video",
  dureeSec: 9,
  legende: "Simulation MuJoCo d'un robot à deux bras (ALOHA) · illustration, pas le banc RoboDojo",
  credit: "Modèle : Trossen Robotics, MuJoCo Menagerie (BSD-3) · MuJoCo (Apache-2.0)",
};
const CLIP_APOLLO: Media = {
  fichier: "EXT_ROBO_mujoco_apollo_humanoide.mp4",
  type: "video",
  dureeSec: 9,
  legende: "Simulation MuJoCo d'un humanoïde (Apptronik Apollo) · illustration",
  credit: "Modèle : Apptronik, MuJoCo Menagerie (Apache-2.0) · MuJoCo (Apache-2.0)",
};

const scenes: Record<string, ReglageScene & Extras> = {
  // S01 : pont depuis l'épisode 1, couches 9 et 1 en rappel puis couche 11 (logiciel et modèles).
  S01: { scene: "chaine", allumees: [1, 9, 11], ordreApparition: false },
  // S02 : schéma qualitatif, sans chiffre ; clip de simulation d'un robot à deux bras.
  S02: {
    scene: "schema",
    colonnes: [
      { noeuds: [{ nom: "Caméra", detail: "ce que le robot voit" }], ligne: 0 },
      { noeuds: [{ nom: "Modèle VLA", detail: "Vision-Language-Action" }], ligne: 1, accent: true },
      { noeuds: [{ nom: "Actionneurs", detail: "le geste" }], ligne: 2 },
    ],
    retour: { libelle: "le geste est ajusté à chaque instant", ligne: 2 },
    clip: CLIP_ALOHA,
  },
  // S03 : P-LF001-13, valeurs recopiées de la fiche (Anthropic, 9 novembre 2026, tests internes).
  S03: {
    scene: "barres",
    titre: "RoboDojo · taux de réussite moyen, robot simulé à deux bras",
    note: "Tests internes Anthropic. Effort Max, sauf Gemini 4 Argon (High).",
    barres: [
      { nom: "Fable 5.2", valeur: 64.9, affichage: "64,9 %", accent: true },
      { nom: "Opus 5.5", valeur: 39.4, affichage: "39,4 %", accent: false },
      { nom: "Gemini 4 Argon", valeur: 34.2, affichage: "34,2 %", accent: false },
      { nom: "GPT-6 Astra", valeur: 29.8, affichage: "29,8 %", accent: false },
      { nom: "Fable 5.1", valeur: 27.6, affichage: "27,6 %", accent: false },
    ],
  },
  // S04 : photo officielle des trois appareils (Anthropic), liste calée sur la voix.
  S04: {
    scene: "media",
    media: {
      fichier: "EXT_ROBO_anthropic_appareils-diode.png",
      type: "image",
      ratio: 1.5,
      legende: "Les trois appareils conçus avec Claude Fable 5.2 et Diode Computers · photo officielle",
      credit: "Anthropic, 9 novembre 2026 · conditions d'usage à vérifier · [P-LF001-14]",
    },
    colonne: {
      titre: "Trois appareils demandés à Claude Fable 5.2",
      lignes: [
        { texte: "Un hub vocal", ligne: 3 },
        { texte: "Un haut-parleur de conférence", ligne: 3 },
        { texte: "Un animal virtuel de poche", ligne: 4 },
      ],
    },
  },
  // S05 : les quatre couches de cuivre d'une carte conçue par Claude (schémas publiés par Anthropic).
  S05: {
    scene: "media",
    media: {
      fichier: "EXT_ROBO_anthropic_carte-ronde_L1-face.png",
      type: "image",
      ratio: 16 / 9,
      grille: [
        "EXT_ROBO_anthropic_carte-ronde_L1-face.png",
        "EXT_ROBO_anthropic_carte-ronde_L2-interne1.png",
        "EXT_ROBO_anthropic_carte-ronde_L3-interne2.png",
        "EXT_ROBO_anthropic_carte-ronde_L4-dos.png",
      ],
      legende: "Les quatre couches de cuivre d'une des cartes conçues par Claude · schémas publiés par Anthropic",
      credit: "Anthropic, 9 novembre 2026 · conditions d'usage à vérifier · [P-LF001-14]",
    },
    mention: {
      texte: "Prototypes non validés, non testés pour la certification, non conçus pour la production de masse",
      ligne: 4,
    },
    preuve: {
      extrait: "ready for manufacturing in under a day",
      source: "Anthropic, Claude electronics design · 9 novembre 2026",
    },
  },
  // S06 : schéma de bus sobre ; exemple publié au mot « script déterministe ».
  S06: {
    scene: "schema",
    colonnes: [
      { noeuds: [{ nom: "Modèle" }], ligne: 0 },
      { noeuds: [{ nom: "MHS", detail: "format commun, limites de sécurité comprises" }], ligne: 3, accent: true },
      { noeuds: [{ nom: "Bras robotisé" }, { nom: "Instrument de laboratoire" }], ligne: 4 },
    ],
    mention: { texte: "Exemple publié : alignement d'un laser compilé en une seule commande", ligne: 6 },
    preuve: {
      extrait: "a standardized driver: software that translates between a computer's operating system and a hardware device",
      source: "Anthropic · Model Hardware Standard, 27 août 2026",
    },
  },
  // S07 : retour au schéma des 12 couches, couches 2 (calcul) et 11 (modèles) allumées ; photo Nvidia en fond.
  S07: {
    scene: "chaine",
    allumees: [2, 11],
    ordreApparition: false,
    avecKpi: true,
    fond: { fichier: "EXT_ROBO_nvidia_jetson-thor.png", credit: "Module Jetson Thor · Nvidia, communiqué du 25 août 2025 (licence à vérifier)", assombrir: 0.15 },
  },
  // S08 : lecture éditoriale L-Labs, sans chiffre (secteur ↔ déclencheur).
  S08: {
    scene: "matrice",
    titre: "Où les humanoïdes entrent d'abord",
    colonnes: ["Site", "Ce qui déclenche l'arrivée des robots"],
    lignes: [
      { cellules: ["Entrepôts", "Pénurie de personnel"], ligne: 3 },
      { cellules: ["Assemblage automobile", "Dextérité requise"], ligne: 3 },
      { cellules: ["Salles blanches des semi-conducteurs", "Environnement contraint"], ligne: 4 },
      { cellules: ["Chambres froides de l'agroalimentaire", "Froid : conditions pénibles"], ligne: 5 },
      { cellules: ["Laboratoires", "Fonctionnement 24 h/24"], ligne: 6 },
    ],
    mention: "Lecture éditoriale L-Labs · aucun chiffre",
  },
  // S09 : P-LF001-16 et P-LF001-17. Aucun montant chiffré pour Mercedes (fourchette qualitative du storyboard).
  S09: {
    scene: "matrice",
    panneau: true,
    fond: { fichier: "EXT_ROBO_gxo_digit-site.jpeg", credit: "Digit sur un site GXO · Agility Robotics / GXO (licence à vérifier)" },
    titre: "Premiers terrains : constructeur, industriel, poste testé, statut",
    colonnes: ["Constructeur", "Industriel", "Poste testé", "Statut"],
    lignes: [
      {
        cellules: [
          "Agility Robotics · Digit",
          "GXO",
          "Location de robots, site SPANX",
          "Contrat pluriannuel en Robots-as-a-Service · juin 2024",
        ],
        ligne: 1,
      },
      {
        cellules: [
          "Apptronik · Apollo",
          "Mercedes-Benz",
          "Test à Berlin-Marienfelde",
          "Investissement à deux chiffres bas, en millions d'euros · mars 2025",
        ],
        ligne: 4,
      },
    ],
    mention:
      "Sources : GXO, communiqué du 27 juin 2024 · Mercedes-Benz Group, 18 mars 2025 · [P-LF001-16] [P-LF001-17]",
  },
  // S10 : KPI à gauche, photo BMW du Figure 03 à droite, deux repères dessous (successeur et définition du MES).
  S10: {
    scene: "media",
    media: {
      fichier: "EXT_ROBO_bmw_figure03-spartanburg.jpg",
      type: "image",
      ratio: 1.78,
      legende: "Humanoïde Figure 03 dans l'usine BMW de Spartanburg · photo officielle",
      credit: "BMW Group PressClub · conditions d'usage à vérifier",
    },
    colonne: {
      titre: "Repères",
      lignes: [
        { texte: "Figure 03 : successeur, séquençage de pièces en logistique, annoncé le 25\u00a0juin\u00a02026" },
        { texte: "MES : système d'exécution de la production (pilotage d'atelier)" },
      ],
    },
  },
  // S11 : comparatif, colonne « Aujourd'hui », à côté de la face supérieure d'une carte libre.
  S11: {
    scene: "media",
    media: {
      fichier: "EXT_ROBO_kicad_video_FCu.svg",
      type: "image",
      legende: "Face supérieure d'une carte de démonstration libre (KiCad, « video »), dessinée par script · illustration",
      credit: "Fichier source : projet KiCad, démonstration « video » (licence à vérifier)",
    },
    colonne: {
      titre: "Aujourd'hui",
      lignes: [
        { texte: "CAO et routage manuels, sur Altium ou KiCad", ligne: 1 },
        { texte: "Trajectoires codées en G-code ou en C++", ligne: 2 },
      ],
    },
  },
  // S12 : colonne « Demain », à côté d'une simulation MuJoCo.
  S12: {
    scene: "media",
    media: CLIP_APOLLO,
    colonne: {
      titre: "Demain",
      lignes: [
        { texte: "Contraintes thermiques, électromagnétiques (CEM) et de fabrication", ligne: 0 },
        { texte: "Simulation (Isaac Sim, MuJoCo) et passage au réel", ligne: 1 },
        { texte: "Audit des cas limites", ligne: 2 },
        { texte: "Arrêts d'urgence indépendants de l'IA", ligne: 3 },
      ],
    },
  },
  S13: {
    scene: "carton",
    lien: "l-labs-portfolio.vercel.app/dossiers/robotique-humanoide",
    sources,
  },
};

export const LF001E2: Episode = {
  id: "LF-001-E2",
  storyboard: sb,
  calage: calage as Calage,
  couches: couches as Couche[],
  scenes,
};
