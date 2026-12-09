import React from "react";
import { AbsoluteFill } from "remotion";
import { useLayout } from "../layout";

// Zone utile entre le surtitre et le pied de cadre.
export const Zone: React.FC<{ children: React.ReactNode; sousTitres: boolean }> = ({
  children,
  sousTitres,
}) => {
  const { u, marge, format } = useLayout();
  const haut = (format === "vertical" ? 240 : 150) * u;
  const bas = (format === "vertical" ? (sousTitres ? 470 : 240) : sousTitres ? 230 : 150) * u;
  return (
    <AbsoluteFill
      style={{
        padding: `${haut}px ${marge}px ${bas}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

// Deux colonnes en 16:9 (chiffre | visuel), empilées en 1:1 et 9:16.
export const Partage: React.FC<{ chiffre: React.ReactNode; visuel: React.ReactNode }> = ({
  chiffre,
  visuel,
}) => {
  const { u, format } = useLayout();
  const paysage = format === "paysage";
  return (
    <div
      style={{
        display: "flex",
        flexDirection: paysage ? "row" : "column",
        alignItems: paysage ? "center" : "stretch",
        gap: (paysage ? 96 : format === "vertical" ? 90 : 44) * u,
        width: "100%",
      }}
    >
      <div style={{ flex: paysage ? "0 0 40%" : "0 0 auto" }}>{chiffre}</div>
      <div style={{ flex: 1, minWidth: 0 }}>{visuel}</div>
    </div>
  );
};

// Dimensions disponibles pour un visuel placé dans <Partage>.
export const useVisuel = () => {
  const { width, u, marge, format } = useLayout();
  const plein = width - 2 * marge;
  if (format === "paysage") return { w: plein * 0.6 - 96 * u, h: 600 * u };
  if (format === "vertical") return { w: plein, h: 620 * u };
  return { w: plein, h: 330 * u };
};
