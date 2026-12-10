import { useVideoConfig } from "remotion";

export type Format = "paysage" | "carre" | "vertical";

// Une seule mise en page, déclinée par format : u = 1 px sur un écran 1080 de côté court.
export const useLayout = () => {
  const { width, height } = useVideoConfig();
  const ratio = width / height;
  const format: Format = ratio > 1.2 ? "paysage" : ratio < 0.8 ? "vertical" : "carre";
  const u = Math.min(width, height) / 1080;
  const marge = (format === "paysage" ? 120 : 84) * u;
  return { width, height, format, u, marge };
};

// Bandeau de sous-titres incrustés : deux lignes au plus, posé au-dessus du pied de cadre (et du
// crédit photo). Zone réserve sa hauteur exacte pour qu'aucun contenu ne passe dessous.
export const useBandeau = () => {
  const { u, format } = useLayout();
  const taille = 34 * u;
  const interligne = 1.35;
  const padding = 10 * u;
  const bas = (format === "vertical" ? 330 : 140) * u;
  const haut = bas + 2 * taille * interligne + 2 * padding;
  return { taille, interligne, padding, bas, haut };
};
