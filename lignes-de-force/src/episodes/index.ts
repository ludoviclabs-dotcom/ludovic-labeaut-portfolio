import type { Episode } from "../types";
import { LF001 } from "./LF-001";

// Pour un nouvel épisode : copier le dossier LF-001, y remplacer storyboard.json, adapter index.ts,
// puis l'ajouter ici.
export const EPISODES: Record<string, Episode> = {
  "LF-001": LF001,
};
