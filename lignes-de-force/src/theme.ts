import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// Polices du site embarquées dans public/fonts (SIL OFL 1.1) : le rendu ne télécharge rien.
export const SERIF = "Cormorant Garamond";
export const SANS = "Inter";

const fonts = [
  { family: SERIF, file: "CormorantGaramond.woff2", weight: "300 700", style: "normal" },
  { family: SERIF, file: "CormorantGaramond-Italic.woff2", weight: "300 700", style: "italic" },
  { family: SANS, file: "Inter.woff2", weight: "100 900", style: "normal" },
];
for (const font of fonts) {
  loadFont({
    family: font.family,
    url: staticFile(`fonts/${font.file}`),
    weight: font.weight,
    style: font.style,
  });
}

// Charte de la page publications du site (public/assets/css/publications.css).
export const C = {
  bg: "#0b0c0e",
  ink: "#f4f1ea",
  inkDim: "rgba(244, 241, 234, 0.82)",
  inkSoft: "rgba(244, 241, 234, 0.68)",
  inkFaint: "rgba(244, 241, 234, 0.42)",
  line: "rgba(244, 241, 234, 0.1)",
  lineStrong: "rgba(244, 241, 234, 0.2)",
  ocre: "#e2c27d",
  ocreSoft: "rgba(226, 194, 125, 0.42)",
  ocreFaint: "rgba(226, 194, 125, 0.12)",
};

export const NUM: React.CSSProperties = {
  fontVariantNumeric: "lining-nums tabular-nums",
};

// Petites capitales espacées des surtitres du site.
export const KICKER: React.CSSProperties = {
  fontFamily: SANS,
  fontWeight: 600,
  letterSpacing: "0.16em",
  textTransform: "uppercase",
};
