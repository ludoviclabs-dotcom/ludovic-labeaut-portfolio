// Découpe « 5 000 Md$ · Marché potentiel… » en chiffre et libellé.
export const decouperKpi = (kpi: string | null) => {
  if (!kpi) return null;
  const i = kpi.indexOf(" · ");
  if (i < 0) return { chiffre: kpi, libelle: "" };
  return { chiffre: kpi.slice(0, i).trim(), libelle: kpi.slice(i + 3).trim() };
};

// « Morgan Stanley Research, 14 mai 2025 [P-LF001-01] » → texte et référence de la fiche preuve.
export const decouperSource = (source: string | null) => {
  if (!source) return null;
  const m = source.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
  return m ? { texte: m[1], fiche: m[2] } : { texte: source, fiche: null };
};

// Espaces insécables avant % et $ et dans les milliers.
export const insecable = (s: string) =>
  s.replace(/(\d) (?=\d{3}\b)/g, "$1 ").replace(/ (?=(%|M\$|Md\$))/g, " ");
