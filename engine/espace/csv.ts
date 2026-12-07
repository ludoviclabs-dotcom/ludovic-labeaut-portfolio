/**
 * Lecture CSV stricte (RFC 4180) : virgule, guillemets doublés, retours à la ligne dans les champs cités.
 * Une ligne dont le nombre de colonnes diffère de l'en-tête arrête la lecture : le moteur ne devine rien.
 */

export class CsvError extends Error {
  constructor(fichier: string, ligne: number, message: string) {
    super(`${fichier}, ligne ${ligne} : ${message}`);
    this.name = "CsvError";
  }
}

export interface CsvTable {
  readonly entetes: readonly string[];
  /** Une entrée par ligne de données ; `numero` est la ligne physique du fichier (en-tête = 1). */
  readonly lignes: readonly { readonly numero: number; readonly valeurs: Readonly<Record<string, string>> }[];
}

export function parseCsv(texte: string, fichier = "csv"): CsvTable {
  const source = texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte;
  const enregistrements: { numero: number; champs: string[] }[] = [];
  let champs: string[] = [];
  let champ = "";
  let cite = false;
  let ligne = 1;
  let debut = 1;
  let i = 0;

  const finChamp = () => {
    champs.push(champ);
    champ = "";
  };
  const finEnregistrement = () => {
    finChamp();
    enregistrements.push({ numero: debut, champs });
    champs = [];
  };

  while (i < source.length) {
    const c = source[i];
    if (cite) {
      if (c === '"') {
        if (source[i + 1] === '"') {
          champ += '"';
          i += 2;
          continue;
        }
        cite = false;
        i += 1;
        const suivant = source[i];
        if (suivant !== undefined && suivant !== "," && suivant !== "\n" && suivant !== "\r") {
          throw new CsvError(fichier, ligne, "caractère inattendu après un champ entre guillemets");
        }
        continue;
      }
      if (c === "\n") ligne += 1;
      champ += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      if (champ !== "") throw new CsvError(fichier, ligne, "guillemet au milieu d'un champ non cité");
      cite = true;
      i += 1;
      continue;
    }
    if (c === ",") {
      finChamp();
      i += 1;
      continue;
    }
    if (c === "\r" || c === "\n") {
      finEnregistrement();
      if (c === "\r" && source[i + 1] === "\n") i += 1;
      i += 1;
      ligne += 1;
      debut = ligne;
      continue;
    }
    champ += c;
    i += 1;
  }
  if (cite) throw new CsvError(fichier, ligne, "guillemet ouvrant sans guillemet fermant");
  if (champ !== "" || champs.length > 0) finEnregistrement();

  const [tete, ...corps] = enregistrements;
  if (!tete) throw new CsvError(fichier, 1, "fichier vide");
  const entetes = tete.champs;
  if (new Set(entetes).size !== entetes.length) throw new CsvError(fichier, 1, "en-tête avec une colonne en double");

  const lignes = corps.map(({ numero, champs: valeursBrutes }) => {
    if (valeursBrutes.length !== entetes.length) {
      throw new CsvError(fichier, numero, `${valeursBrutes.length} colonnes au lieu de ${entetes.length}`);
    }
    const valeurs: Record<string, string> = {};
    entetes.forEach((nom, k) => {
      valeurs[nom] = valeursBrutes[k] ?? "";
    });
    return { numero, valeurs };
  });
  return { entetes, lignes };
}
