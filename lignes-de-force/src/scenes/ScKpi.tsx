import React from "react";
import { useLayout } from "../layout";
import type { Sequence } from "../types";
import { Kpi } from "../ui/Kpi";

// Chiffre plein écran.
export const ScKpi: React.FC<{ seq: Sequence }> = ({ seq }) => {
  const { format } = useLayout();
  return (
    <Kpi
      kpi={seq.kpi_display}
      source={seq.source_citation}
      aligner={format === "vertical" ? "center" : "left"}
    />
  );
};
