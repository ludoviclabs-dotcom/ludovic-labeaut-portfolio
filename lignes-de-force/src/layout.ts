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
