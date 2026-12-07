/**
 * Balises du texte éditorial (data/editorial_chapters.json, meta.balises) :
 *   {{term:id|texte}}  premier emploi d'un terme du glossaire, affiché « texte » ;
 *   {{note:N}}         renvoi à la note marginale N du même chapitre ;
 *   {{fig:X.Y}}        point d'insertion d'une figure, seul dans son paragraphe.
 * Toute autre forme entre doubles accolades, ou une accolade double isolée, est une erreur.
 */

export type Jeton =
  | { readonly type: "texte"; readonly texte: string }
  | { readonly type: "terme"; readonly id: string; readonly texte: string }
  | { readonly type: "note"; readonly numero: number }
  | { readonly type: "figure"; readonly id: string };

export class MarkupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MarkupError";
  }
}

const BALISE = /\{\{([^{}]*)\}\}/g;

function lireBalise(contenu: string, ou: string): Jeton {
  const terme = /^term:([a-z0-9-]+)\|([^|]+)$/.exec(contenu);
  if (terme) return { type: "terme", id: terme[1] as string, texte: terme[2] as string };
  const note = /^note:(\d+)$/.exec(contenu);
  if (note) return { type: "note", numero: Number(note[1]) };
  const figure = /^fig:(\d+\.\d+)$/.exec(contenu);
  if (figure) return { type: "figure", id: figure[1] as string };
  throw new MarkupError(`${ou} : balise invalide {{${contenu}}}`);
}

/** Découpe un paragraphe en jetons. `ou` situe l'erreur éventuelle (chapitre, section). */
export function parseMarkup(paragraphe: string, ou = "texte"): Jeton[] {
  const jetons: Jeton[] = [];
  let curseur = 0;
  const pousserTexte = (t: string) => {
    if (t === "") return;
    if (t.includes("{{") || t.includes("}}")) throw new MarkupError(`${ou} : accolades doubles hors balise dans « ${t.slice(0, 60)} »`);
    jetons.push({ type: "texte", texte: t });
  };
  for (const m of paragraphe.matchAll(BALISE)) {
    pousserTexte(paragraphe.slice(curseur, m.index));
    jetons.push(lireBalise(m[1] as string, ou));
    curseur = (m.index ?? 0) + m[0].length;
  }
  pousserTexte(paragraphe.slice(curseur));
  return jetons;
}

/** Vrai si le paragraphe n'est qu'un point d'insertion de figure ; renvoie alors son identifiant. */
export function figureSeule(paragraphe: string): string | null {
  const m = /^\{\{fig:(\d+\.\d+)\}\}$/.exec(paragraphe.trim());
  return m ? (m[1] as string) : null;
}

/** Texte lisible sans balises (termes remplacés par leur texte affiché). */
export function texteBrut(paragraphe: string): string {
  return parseMarkup(paragraphe)
    .map((j) => (j.type === "texte" || j.type === "terme" ? j.texte : ""))
    .join("");
}
