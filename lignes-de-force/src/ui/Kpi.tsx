import React from "react";
import { useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, NUM, SANS, SERIF } from "../theme";
import { CartePreuve } from "./preuve";
import { decouperKpi, decouperSource, insecable } from "./texte";

// Bloc signature : grand chiffre ocre, libellé, filet, puis la source juste dessous.
// Un chiffre n'est jamais affiché sans sa source.
export const Kpi: React.FC<{
  kpi: string | null;
  source: string | null;
  echelle?: number;
  aligner?: "left" | "center";
  delai?: number;
}> = ({ kpi, source, echelle = 1, aligner = "left", delai = 0 }) => {
  const frame = useCurrentFrame();
  const { u, format } = useLayout();
  const k = decouperKpi(kpi);
  const s = decouperSource(source);
  if (!k) return null;
  const base = (format === "paysage" ? 200 : format === "carre" ? 168 : 176) * u * echelle;
  const pChiffre = prog(frame, delai + 4, 22);
  const pFilet = prog(frame, delai + 14, 24);
  const pLibelle = prog(frame, delai + 18, 20);
  const pSource = prog(frame, delai + 30, 20);
  const longueurChiffre = k.chiffre.length;
  const tailleChiffre = longueurChiffre > 11 ? base * 0.72 : base;
  return (
    <div style={{ textAlign: aligner, maxWidth: (format === "paysage" ? 1300 : 920) * u }}>
      <div
        style={{
          ...NUM,
          ...montee(pChiffre, 30 * u),
          fontFamily: SERIF,
          fontWeight: 600,
          fontSize: tailleChiffre,
          lineHeight: 0.95,
          color: C.ocre,
          letterSpacing: "-0.01em",
          whiteSpace: "nowrap",
        }}
      >
        {insecable(k.chiffre)}
      </div>
      {k.libelle ? (
        <div
          style={{
            ...montee(pLibelle, 16 * u),
            fontFamily: SERIF,
            fontWeight: 500,
            fontSize: 46 * u * Math.max(0.8, echelle),
            lineHeight: 1.15,
            color: C.ink,
            marginTop: 28 * u,
          }}
        >
          {insecable(k.libelle)}
        </div>
      ) : null}
      <div
        style={{
          height: 1,
          background: C.lineStrong,
          marginTop: 36 * u,
          width: `${pFilet * 100}%`,
          marginLeft: aligner === "center" ? "auto" : 0,
          marginRight: aligner === "center" ? "auto" : 0,
        }}
      />
      {s ? <LigneSource texte={s.texte} fiche={s.fiche} p={pSource} /> : null}
      <CartePreuve />
    </div>
  );
};

export const LigneSource: React.FC<{ texte: string; fiche: string | null; p: number }> = ({
  texte,
  fiche,
  p,
}) => {
  const { u } = useLayout();
  return (
    <div
      style={{
        ...montee(p, 10 * u),
        fontFamily: SANS,
        fontSize: 21 * u,
        lineHeight: 1.4,
        color: C.inkSoft,
        marginTop: 18 * u,
      }}
    >
      <span style={{ color: C.inkFaint }}>Source · </span>
      {texte}
      {fiche ? (
        <span style={{ ...NUM, color: C.inkFaint, marginLeft: 14 * u, fontSize: 17 * u, whiteSpace: "nowrap" }}>
          {fiche}
        </span>
      ) : null}
    </div>
  );
};
