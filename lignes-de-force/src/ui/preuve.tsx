import React, { createContext, useContext } from "react";
import { useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, SANS, SERIF } from "../theme";
import type { Preuve } from "../types";

export const PreuveCtx = createContext<Preuve | undefined>(undefined);

// Carte-preuve : l'extrait exact de la source sous le chiffre, avec sa référence.
export const CartePreuve: React.FC = () => {
  const preuve = useContext(PreuveCtx);
  const frame = useCurrentFrame();
  const { u } = useLayout();
  if (!preuve) return null;
  const p = prog(frame, 48, 22);
  return (
    <div
      style={{
        ...montee(p, 12 * u),
        marginTop: 34 * u,
        paddingLeft: 22 * u,
        borderLeft: `2px solid ${C.ocre}`,
        textAlign: "left",
      }}
    >
      <div style={{ ...KICKER, fontSize: 13 * u, color: C.inkFaint, marginBottom: 10 * u }}>
        Extrait de la source
      </div>
      <div
        style={{
          fontFamily: SERIF,
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: 31 * u,
          lineHeight: 1.25,
          color: C.ink,
        }}
      >
        « {preuve.extrait} »
      </div>
      <div style={{ fontFamily: SANS, fontSize: 16 * u, color: C.inkFaint, marginTop: 10 * u }}>
        {preuve.source}
      </div>
    </div>
  );
};
