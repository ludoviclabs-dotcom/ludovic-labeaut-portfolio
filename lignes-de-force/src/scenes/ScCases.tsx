import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, SANS, SERIF } from "../theme";
import type { BlocSousTitre, ReglageScene, Sequence } from "../types";
import { debutLigne } from "../ui/lignes";
import { decouperSource } from "../ui/texte";

type R = Extract<ReglageScene, { scene: "cases" }>;

// Grille de cases (4 quadrants en 2 × 2, 3 briques en une rangée) : chaque case a un titre ; son
// détail, en mots, s'allume au bloc de sous-titres « ligne ». Une case « acquise » reste lisible
// mais éteinte. Lecture éditoriale : aucun chiffre qui ne vienne du storyboard.
export const ScCases: React.FC<{ seq: Sequence; r: R; blocs: BlocSousTitre[] }> = ({ seq, r, blocs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, format } = useLayout();
  const paysage = format === "paysage";
  const n = r.cases.length;
  const colonnes = paysage ? (n === 4 ? 2 : n) : n === 4 ? 2 : 1;
  const source = seq.source_citation && !/^Rappel/.test(seq.source_citation) ? decouperSource(seq.source_citation) : null;
  return (
    <div style={{ width: "100%" }}>
      {r.titre ? (
        <div style={{ ...KICKER, fontSize: 15 * u, color: C.inkSoft, marginBottom: 22 * u, opacity: prog(frame, 4, 16) }}>
          {r.titre}
        </div>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${colonnes}, 1fr)`, gap: 22 * u }}>
        {r.cases.map((c, i) => {
          const debut = c.ligne === undefined ? 0 : debutLigne(blocs, fps, c.ligne);
          const allumee = c.etat === "actif" && frame >= debut;
          const a = c.etat === "actif" ? prog(frame, debut, 16) : 0;
          return (
            <div
              key={c.titre}
              style={{
                ...montee(prog(frame, 6 + i * 6, 16), 10 * u),
                boxSizing: "border-box",
                minHeight: (n === 4 ? 188 : 120) * u,
                padding: `${24 * u}px ${28 * u}px`,
                border: `1px solid ${allumee ? C.ocre : C.line}`,
                background: allumee ? `rgba(201, 164, 92, ${0.08 * a})` : "transparent",
              }}
            >
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: (paysage ? 40 : 34) * u,
                  color: allumee ? C.ocre : c.etat === "acquis" ? C.inkSoft : C.inkFaint,
                }}
              >
                {c.titre}
              </div>
              {c.details?.map((d, k) => {
                const dd = d.ligne === undefined ? debut : debutLigne(blocs, fps, d.ligne);
                if (c.etat !== "actif") return null;
                return (
                  <div
                    key={k}
                    style={{
                      ...montee(prog(frame, dd, 16), 8 * u),
                      fontFamily: SANS,
                      fontSize: (paysage ? 24 : 21) * u,
                      lineHeight: 1.35,
                      color: C.ink,
                      marginTop: 14 * u,
                    }}
                  >
                    {d.texte}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {source ? (
        <div style={{ fontFamily: SANS, fontSize: 16 * u, color: C.inkFaint, marginTop: 20 * u, opacity: prog(frame, 20, 16) }}>
          Source · {source.texte}
          {source.fiche ? ` · ${source.fiche}` : ""}
        </div>
      ) : r.mention ? (
        <div style={{ fontFamily: SANS, fontSize: 16 * u, color: C.inkFaint, marginTop: 20 * u }}>{r.mention}</div>
      ) : null}
    </div>
  );
};
