export type Sequence = {
  seq_id: string;
  tts_text: string;
  subtitle_text: string;
  kpi_display: string | null;
  source_citation: string | null;
  visual_type: string;
  asset_ref: string;
  estimated_sec: number;
};

export type Storyboard = {
  episode: string;
  titre: string;
  serie: string;
  pilier: string;
  domaine: string;
  version: string;
  langue: string;
  sequences: Sequence[];
};

export type BlocSousTitre = { debutSec: number; finSec: number; texte: string };

export type CalageSequence = {
  seq_id: string;
  debutSec: number;
  dureeSec: number;
  origine: "audio" | "estimation";
  audio: string | null;
  audioSec: number | null;
  sousTitres: BlocSousTitre[];
};

export type Calage = {
  episode: string;
  totalSec: number;
  sequences: CalageSequence[];
  medias: string[];
  musique: string | null;
};

export type Couche = {
  couche: number;
  ordre: number;
  nom: string;
  segment: string;
};

// Réglages d'une scène, propres à chaque épisode (données des graphiques, couches à allumer…).
export type ReglageScene =
  | { scene: "kpi"; reperes?: { libelle: string; valeur: string }[] }
  | {
      scene: "trajectoire";
      points: { annee: number; valeur: number; etiquette: string; perimetre: string }[];
      unite: string;
      bornes: { anneeMin: number; anneeMax: number; valeurMin: number; valeurMax: number };
      avertissement: string;
    }
  | {
      scene: "barres";
      titre: string;
      note?: string;
      barres: { nom: string; valeur: number; affichage: string; accent: boolean }[];
    }
  | {
      scene: "part";
      titre: string;
      part: number;
      etiquette: string;
      reste: string;
      couche?: number;
    }
  | { scene: "chaine"; allumees: number[]; ordreApparition?: boolean; avecKpi?: boolean }
  | { scene: "silhouette"; mention: string }
  | { scene: "photo"; fichier: string; credit: string; description: string; acteurs: string[] }
  | {
      scene: "fourchette";
      titre: string;
      unite: string;
      axe: { max: number; pas: number };
      points: { label: string; valeur: number; affichage: string; detail: string }[];
      mention: string;
    }
  | {
      scene: "carton";
      lien: string;
      sources: string[];
    }
  | {
      scene: "schema";
      // Colonnes de blocs reliées par des flèches ; une colonne s'allume au bloc de sous-titres « ligne ».
      colonnes: { noeuds: { nom: string; detail?: string }[]; ligne?: number; accent?: boolean }[];
      retour?: { libelle: string; ligne?: number };
      mention?: { texte: string; ligne: number };
      clip?: Media;
    }
  | {
      scene: "matrice";
      titre?: string;
      colonnes: string[];
      lignes: { cellules: string[]; ligne?: number }[];
      mention?: string;
      // Fond sombre semi-opaque derrière le tableau (utile sur une photo d'ambiance).
      panneau?: boolean;
    }
  | {
      scene: "cases";
      titre?: string;
      cases: {
        titre: string;
        // « vide » : titre seul ; « acquis » : titre allumé d'un plan précédent ; « actif » : détails au fil de la voix.
        etat: "vide" | "acquis" | "actif";
        ligne?: number;
        details?: { texte: string; ligne?: number }[];
      }[];
      mention?: string;
    }
  | {
      scene: "couches";
      // Couches de cuivre en SVG, empilées en vue éclatée ; « ligne » = bloc où la couche s'allume.
      couches: { fichier: string; nom: string; ligne?: number }[];
      ratio: number;
      legende: string;
      mention?: { texte: string; ligne: number };
    }
  | {
      scene: "media";
      media: Media;
      colonne?: { titre: string; lignes: { texte: string; ligne?: number }[] };
      mention?: { texte: string; ligne: number };
    }
  | {
      scene: "brevet";
      planches: Planche[];
      mention?: string;
      // Noms affichés en étiquettes (sans logo), à partir du bloc de sous-titres « ligne ».
      acteurs?: { noms: string[]; ligne: number };
    };

// Image ou clip vidéo encadré, toujours légendé et crédité (« illustration » quand il ne prouve rien).
export type Media = {
  fichier: string;
  type: "image" | "video";
  legende: string;
  credit: string;
  // Durée d'une boucle du clip, en secondes.
  dureeSec?: number;
  // Rapport largeur / hauteur du cadre (par défaut : 16/9 pour un clip, 2,85 pour un dessin).
  ratio?: number;
  // Quatre fichiers montrés en grille 2 × 2 (les mêmes bords, sans espace) à la place de « fichier ».
  grille?: string[];
};

// Planche de brevet (document public), affichée en négatif : fond #0b0c0e, trait blanc cassé.
// Coordonnées en pixels de l'image d'origine. « ligne » = index du bloc de sous-titres de la
// séquence (une ligne de subtitle_lines = un bloc) à partir duquel l'élément apparaît.
export type Planche = {
  fichier: string;
  largeur: number;
  hauteur: number;
  reference: string;
  credit: string;
  vue: [number, number, number, number];
  zoom?: [number, number, number, number];
  depuisLigne?: number;
  reperes: { x: number; y: number; r: number; ligne?: number }[];
};

// Habillages facultatifs de n'importe quelle scène : photo d'ambiance en fond et carte-preuve
// (extrait exact de la source, tel qu'il figure dans la fiche preuve).
export type Fond = { fichier: string; credit: string; assombrir?: number };
export type Preuve = { extrait: string; source: string };
export type Extras = { fond?: Fond; preuve?: Preuve };

export type Episode = {
  id: string;
  storyboard: Storyboard;
  calage: Calage;
  couches: Couche[];
  scenes: Record<string, ReglageScene & Extras>;
};
