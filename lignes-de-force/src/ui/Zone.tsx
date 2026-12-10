import React, { useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill } from "remotion";
import { useBandeau, useLayout } from "../layout";

// Zone utile entre le surtitre et le pied de cadre. Avec sous-titres, elle s'arrête au-dessus du
// bandeau. Si le contenu d'une scène est plus haut que la place disponible, il est réduit (jamais
// agrandi), calé à gauche, pour ne jamais passer sous le bandeau.
export const Zone: React.FC<{ children: React.ReactNode; sousTitres: boolean }> = ({
  children,
  sousTitres,
}) => {
  const { u, marge, format } = useLayout();
  const bandeau = useBandeau();
  const haut = (format === "vertical" ? 240 : 150) * u;
  const basCadre = (format === "vertical" ? 240 : 150) * u;
  const bas = sousTitres ? Math.max(basCadre, bandeau.haut + 28 * u) : basCadre;
  const ref = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(1);
  // Mesure à chaque rendu (le contenu change d'une scène à l'autre) ; setEchelle ne relance un rendu
  // que si l'échelle change, donc pas de boucle.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const cs = getComputedStyle(parent);
    const dispo = parent.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const h = el.offsetHeight;
    const e = h > dispo ? Math.floor((dispo / h) * 1000) / 1000 : 1;
    setEchelle((prec) => (prec === e ? prec : e));
  });
  return (
    <AbsoluteFill
      style={{
        padding: `${haut}px ${marge}px ${bas}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      <div
        ref={ref}
        style={{
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
          width: "100%",
          transform: echelle < 1 ? `scale(${echelle})` : undefined,
          transformOrigin: "left center",
        }}
      >
        {children}
      </div>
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
