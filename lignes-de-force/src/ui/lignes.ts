import type { BlocSousTitre } from "../types";

// Image (relative à la séquence) où commence le bloc de sous-titres n ; 0 sans bloc.
export const debutLigne = (blocs: BlocSousTitre[], fps: number, n?: number) =>
  n === undefined ? 0 : Math.round((blocs[Math.min(n, blocs.length - 1)]?.debutSec ?? 0) * fps);
