import { Easing, interpolate } from "remotion";

export const EASE = Easing.bezier(0.22, 0.7, 0.12, 1); // --ease du site

// Valeur 0 → 1 entre deux images, avec l'accélération du site.
export const prog = (frame: number, debut: number, duree: number) =>
  interpolate(frame, [debut, debut + duree], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE,
  });

// Apparition sobre : fondu et légère montée.
export const montee = (p: number, distance = 24): React.CSSProperties => ({
  opacity: p,
  transform: `translateY(${(1 - p) * distance}px)`,
});
