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
    };

// Habillages facultatifs de n'importe quelle scène : photo d'ambiance en fond et carte-preuve
// (extrait exact de la source, tel qu'il figure dans la fiche preuve).
export type Fond = { fichier: string; credit: string };
export type Preuve = { extrait: string; source: string };
export type Extras = { fond?: Fond; preuve?: Preuve };

export type Episode = {
  id: string;
  storyboard: Storyboard;
  calage: Calage;
  couches: Couche[];
  scenes: Record<string, ReglageScene & Extras>;
};
