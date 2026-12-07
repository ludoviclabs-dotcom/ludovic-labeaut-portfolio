/** Aiguillage des figures : chaque type du manifeste a son composant de rendu. */
import type { FigureManifest } from "../../types.ts";
import { ActorDirectory } from "./ActorDirectory.ts";
import type { CtxFigure } from "./commun.ts";
import { CounterspaceMatrix } from "./CounterspaceMatrix.ts";
import { DependencyMap } from "./DependencyMap.ts";
import { DualTrackTimeline } from "./DualTrackTimeline.ts";
import { ScopeComparator } from "./ScopeComparator.ts";
import { VerticalAtmosphereMap } from "./VerticalAtmosphereMap.ts";

export const COMPOSANTS: Readonly<Record<FigureManifest["type"], { readonly nom: string; readonly rendre: (ctx: CtxFigure) => string }>> = {
  coupe_verticale: { nom: "VerticalAtmosphereMap", rendre: VerticalAtmosphereMap },
  frise: { nom: "DualTrackTimeline", rendre: DualTrackTimeline },
  comparateur: { nom: "ScopeComparator", rendre: ScopeComparator },
  repertoire: { nom: "ActorDirectory", rendre: ActorDirectory },
  matrice: { nom: "CounterspaceMatrix", rendre: CounterspaceMatrix },
  graphe: { nom: "DependencyMap", rendre: DependencyMap },
};

export function rendreFigure(f: FigureManifest, ctx: CtxFigure): string {
  const composant = COMPOSANTS[f.type];
  if (!composant) throw new Error(`figure ${f.id} : type « ${(f as { type: string }).type} » sans composant de rendu`);
  if (composant.nom !== f.composant) throw new Error(`figure ${f.id} : le manifeste annonce « ${f.composant} », le type ${f.type} est rendu par ${composant.nom}`);
  return composant.rendre(ctx);
}
