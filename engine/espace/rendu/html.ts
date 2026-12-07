/** Outils de rendu HTML partagés par les trois pages du dossier. */
import { VALEUR_A_VERIFIER } from "../load.ts";
import type { ChampIncertain, Corpus, Source, Statut } from "../types.ts";

export const esc = (s: string | number | null | undefined): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Nombre au format français (espace fine insécable, virgule) ; jamais de valeur inventée. */
export function nombre(v: number): string {
  const decimales = String(v).includes(".") ? String(v).length - String(v).indexOf(".") - 1 : 0;
  return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
    .format(v)
    .replace(/[   ]/g, " ")
    .replace(/^-/, "−");
}

/** Accord simple : « 1 source », « 2 sources ». */
export const pluriel = (n: number, singulier: string, plurielForme = `${singulier}s`) => `${nombre(n)} ${n > 1 ? plurielForme : singulier}`;

export const mono = (s: string | number, classe = "") => `<span class="es-mono${classe ? ` ${classe}` : ""}">${esc(s)}</span>`;

export const date = (iso: string) => `<time class="es-mono" datetime="${esc(iso)}">${esc(iso)}</time>`;

/** Marqueur « à vérifier » : un signe, jamais une couleur seule. */
export const dague = (avecTexte = false) =>
  avecTexte ? `<span class="es-dague">† à vérifier</span>` : `<span class="es-dague" aria-hidden="true">†</span>`;

export const nomFichier = (chemin: string) => chemin.split("/").pop() as string;

/** Champ du registre : sa valeur, « † à vérifier » s'il valait A_VERIFIER, un tiret s'il est sans objet. */
export function champSource(s: Source, k: ChampIncertain): string {
  const v = s[k];
  if (v) return `<span class="es-mono">${esc(v)}</span>`;
  return s.champs_a_verifier.includes(k) ? dague(true) : `<span class="es-discret">–</span>`;
}

/** Texte libre d'un tableau : la valeur sentinelle A_VERIFIER se lit « à vérifier † ». */
export const texteDonnees = (t: string) => esc(t).replace(new RegExp(`\\b${VALEUR_A_VERIFIER}\\b`, "g"), `à vérifier${dague()}`);

export interface Routes {
  readonly dossier: string;
  readonly glossaire: string;
  readonly methodologie: string;
}

export const routes = (c: Corpus): Routes => ({
  dossier: `${c.manifeste.route}/`,
  glossaire: `${c.manifeste.route}/glossaire`,
  methodologie: `${c.manifeste.route}/methodologie`,
});

export const ancreSource = (id: string) => `src-${id}`;
export const ancreDivergence = (id: string) => `divergence-${id}`;

/** Citation lisible d'une source résolue : émetteur, « titre », date. */
export function citation(s: Source): string {
  const d = s.date_publication ? `, ${s.date_publication}` : "";
  return `${s.emetteur}, « ${s.titre_original} »${d}`;
}

/** Lien vers l'entrée du registre, avec la citation complète en infobulle native et la dague si à vérifier. */
export function lienSource(s: Source, r: Routes): string {
  const aVerifier = s.statut !== "verified";
  return `<a class="es-ref${aVerifier ? " es-ref--a-verifier" : ""}" href="${r.methodologie}#${ancreSource(s.source_id)}" title="${esc(citation(s))}${aVerifier ? " (à vérifier)" : ""}">${esc(s.source_id)}</a>${aVerifier ? dague() : ""}`;
}

export const classeStatut = (s: Statut | "editorial" | null) =>
  s === "verified" ? "verifie" : s === "to_verify" ? "a-verifier" : s === "editorial" ? "editorial" : "sans-statut";

/**
 * Typographie française sur le texte (hors balises) : espace insécable avant « : », fine insécable
 * avant « ; ! ? », insécables dans les guillemets. Les textes éditoriaux en sont déjà pourvus : sans effet sur eux.
 */
export function typo(html: string): string {
  return html
    .split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/)
    .map((bout, i) =>
      i % 2
        ? bout
        : bout
            .replace(/ :(?=\s|$|<)/g, " :")
            .replace(/ ([;!?])/g, " $1")
            .replace(/« /g, "« ")
            .replace(/ »/g, " »"),
    )
    .join("");
}
