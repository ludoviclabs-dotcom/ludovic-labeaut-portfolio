import type { Episode } from "../types";
import { LF001 } from "./LF-001";
import { LF001E1 } from "./LF-001-E1";
import { LF001E2 } from "./LF-001-E2";
import { LF001E3 } from "./LF-001-E3";

// Pour un nouvel épisode : copier le dossier LF-001, y remplacer storyboard.json, adapter index.ts,
// puis l'ajouter ici.
export const EPISODES: Record<string, Episode> = {
  "LF-001": LF001,
  "LF-001-E1": LF001E1,
  "LF-001-E2": LF001E2,
  "LF-001-E3": LF001E3,
};
