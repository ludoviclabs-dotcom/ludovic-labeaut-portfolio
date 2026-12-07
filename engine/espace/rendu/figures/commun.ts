/**
 * Socle commun des six figures : cadre, bandeau source, volet de fiches, outils de tracé SVG.
 * Chaque figure est rendue complète au build ; espace.js n'ajoute que les interactions.
 */
import type { CitationResolver } from "../../citation_resolver.ts";
import { etatDuJeu } from "../../stats.ts";
import type { Corpus, FigureManifest, Source } from "../../types.ts";
import { dague, date, esc, lienSource, nombre, pluriel, type Routes } from "../html.ts";

export interface CtxFigure {
  readonly corpus: Corpus;
  readonly resolver: CitationResolver;
  readonly r: Routes;
}

export const idFigure = (fig: string) => `fig-${fig.replace(/\./g, "-")}`;
export const idFiche = (fig: string, cle: string | number) => `fiche-${fig.replace(/\./g, "-")}-${String(cle).replace(/[^A-Za-z0-9]+/g, "-")}`;

/** Identifiants de sources sans doublon, dans l'ordre de première apparition. */
export const sourcesUniques = (listes: readonly (readonly string[])[]): string[] => [...new Set(listes.flat())];

/** Liens vers le registre pour une liste de source_id. */
export function liensSources(ids: readonly string[], ctx: CtxFigure, contexte: string): string {
  return ids.map((id) => lienSource(ctx.resolver.resolve(id, contexte), ctx.r)).join('<span class="es-sep"> · </span>');
}

/** Ligne « Source(s) » d'une fiche ou d'une entrée. */
export function ligneSources(ids: readonly string[], ctx: CtxFigure, contexte: string, classe = "es-fiche__sources"): string {
  if (ids.length === 0) return "";
  return `<p class="${classe}"><span class="es-libelle">${ids.length > 1 ? "Sources" : "Source"}</span> ${liensSources(ids, ctx, contexte)}</p>`;
}

const EMETTEURS_AFFICHES = 5;

/** Bandeau source placé sous chaque figure : émetteurs, fichier, état de vérification, coupure, références. */
export function bandeauSource(f: FigureManifest, ctx: CtxFigure, ids: readonly string[], annexes: readonly string[] = []): string {
  const c = ctx.corpus;
  const sources: Source[] = ids.map((id) => ctx.resolver.resolve(id, `figure ${f.id}`));
  const emetteurs = [...new Set(sources.map((s) => s.emetteur))];
  const reste = emetteurs.length - EMETTEURS_AFFICHES;
  const liste = emetteurs.slice(0, EMETTEURS_AFFICHES).map(esc).join('<span class="es-sep"> · </span>');
  const fichiers = [f.fichier, ...annexes]
    .map((nom) => {
      const e = etatDuJeu(c, nom);
      const publiees = nom === f.fichier && f.filtre && e.publiees !== null ? ` · ${nombre(e.publiees)} publiées (<span class="es-mono">${esc(f.filtre)}</span>)` : "";
      return `<span class="es-figure__fichier"><span class="es-mono">${esc(nom)}</span> · ${pluriel(e.lignes, "ligne")} · ${nombre(e.verifiees)} vérifiées · ${nombre(e.aVerifier)} ${dague(true)}${publiees}</span>`;
    })
    .join('<span class="es-sep"> ; </span>');
  return `
          <div class="es-figure__source" data-bandeau-source>
            <p class="es-figure__emetteurs"><span class="es-libelle">${emetteurs.length > 1 ? "Sources" : "Source"}</span> ${liste}${reste > 0 ? ` et ${pluriel(reste, "autre émetteur", "autres émetteurs")}` : ""}</p>
            <p class="es-figure__pied"><span class="es-libelle">${annexes.length ? "Fichiers" : "Fichier"}</span> ${fichiers} · <span class="es-libelle">Coupure</span> ${date(c.editorial.meta.date_coupure_dossier)}</p>
            <details class="es-figure__refs">
              <summary>${pluriel(sources.length, "référence")} au registre des sources</summary>
              <p>${sources.map((s) => lienSource(s, ctx.r)).join('<span class="es-sep"> · </span>')}</p>
            </details>
          </div>`;
}

export interface OptionsCadre {
  readonly classe: string;
  readonly corps: string;
  readonly sourceIds: readonly string[];
  readonly annexes?: readonly string[];
  /** Mode du filtre : « estomper » laisse les éléments en place, « masquer » les retire. */
  readonly modeFiltre?: "estomper" | "masquer";
}

/** Cadre commun : légende (numéro, titre, chapô), corps de la figure, bandeau source. */
export function cadreFigure(f: FigureManifest, ctx: CtxFigure, o: OptionsCadre): string {
  const fid = idFigure(f.id);
  return `
        <figure class="es-figure es-fig ${o.classe}" id="${fid}" data-figure="${esc(f.id)}" data-type="${esc(f.type)}" data-composant="${esc(f.composant)}" data-jeu="${esc(f.fichier)}"${f.filtre ? ` data-filtre-publication="${esc(f.filtre)}"` : ""}${o.modeFiltre ? ` data-filtre-mode="${o.modeFiltre}"` : ""} aria-labelledby="${fid}-t">
          <figcaption class="es-figure__legende">
            <span class="es-figure__num es-mono">Fig. ${esc(f.id)}</span>
            <span class="es-figure__titre" id="${fid}-t">${esc(f.titre)}</span>
            <span class="es-figure__chapo">${esc(f.chapo)}</span>
          </figcaption>
          <div class="es-fig__corps">${o.corps}
          </div>${bandeauSource(f, ctx, o.sourceIds, o.annexes)}
        </figure>`;
}

export interface Fiche {
  readonly id: string;
  /** Titre lu par l'annonce d'accessibilité, sans balise. */
  readonly titre: string;
  readonly sur: string;
  readonly aVerifier: boolean;
  readonly corps: string;
}

export function rendreFiche(f: Fiche): string {
  return `
              <article class="es-fiche" id="${f.id}" data-fiche data-titre="${esc(f.titre)}" tabindex="-1" aria-labelledby="${f.id}-t">
                <p class="es-fiche__sur">${f.sur}</p>
                <h4 class="es-fiche__titre" id="${f.id}-t">${esc(f.titre)}${f.aVerifier ? ` ${dague(true)}` : ""}</h4>${f.corps}
              </article>`;
}

/** Liste de champs d'une fiche ; les champs vides sont omis. */
export function champs(paires: readonly (readonly [string, string])[]): string {
  const lignes = paires.filter(([, v]) => v.length > 0);
  if (lignes.length === 0) return "";
  return `
                <dl class="es-fiche__champs">${lignes.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
}

/** Volet de fiches : une seule fiche affichée avec JavaScript, toutes sans. */
export function volet(fiches: readonly Fiche[], invite: string): string {
  return `
            <aside class="es-volet" data-volet aria-label="Fiche de détail">
              <p class="es-volet__invite" data-invite>${esc(invite)}</p>
              <button type="button" class="es-volet__fermer" data-fermer hidden>Fermer la fiche</button>
              <div class="es-volet__fiches">${fiches.map(rendreFiche).join("")}
              </div>
              <p class="es-visuel-masque" role="status" data-annonce="Fiche affichée : {t}"></p>
            </aside>`;
}

/** Plan et volet côte à côte (volet sous le plan en colonne étroite). */
export const duo = (plan: string, voletHtml: string) => `
            <div class="es-fig__duo">
              <div class="es-fig__plan">${plan}
              </div>${voletHtml}
            </div>`;

export interface OptionFiltre {
  readonly libelle: string;
  /** Valeurs retenues, séparées par « | » dans l'attribut ; vide : tout. */
  readonly valeurs: readonly string[];
}

/** Filtre à boutons (un seul actif) : espace.js compare `data-valeurs` à l'attribut `data-<cle>` des éléments. */
export function filtreBoutons(cle: string, etiquette: string, options: readonly OptionFiltre[]): string {
  return `
            <div class="es-fig-filtre" role="group" aria-label="${esc(etiquette)}" data-fig-filtre="${esc(cle)}">
              <span class="es-fig-filtre__nom es-libelle" aria-hidden="true">${esc(etiquette)}</span>
              ${options.map((o, i) => `<button type="button" class="es-fig-filtre__bouton" aria-pressed="${i === 0}" data-valeurs="${esc(o.valeurs.join("|"))}">${esc(o.libelle)}</button>`).join("")}
            </div>`;
}

/* ---------- Tracé SVG ---------- */

/** Nombre SVG arrondi au dixième. */
export const px = (v: number) => String(Math.round(v * 10) / 10);

/**
 * Pose les espaces insécables qu'un retour à la ligne ne doit pas casser : milliers, ponctuation haute,
 * dague, nombre suivi d'une unité courte, dernier mot très court.
 */
const INSECABLE = String.fromCharCode(0x00a0);
const FINE_INSECABLE = String.fromCharCode(0x202f);

export function insecables(texte: string): string {
  return texte
    .replace(/\s+/g, " ")
    .trim()
    .replace(/ (?=[†:;!?»])/g, INSECABLE)
    .replace(/« /g, `«${INSECABLE}`)
    .replace(/(\d) (?=\d{3}(?!\d))/g, `$1${FINE_INSECABLE}`)
    .replace(/(\d) (?=[^ ]{1,3}(?: |$))/g, `$1${INSECABLE}`)
    .replace(/ (?=[^ ]{1,3}$)/, INSECABLE);
}

/** Coupe un texte en lignes d'au plus `max` caractères, sans couper les mots. */
export function envelopper(texte: string, max: number): string[] {
  const lignes: string[] = [];
  let courante = "";
  for (const mot of insecables(texte).split(/ +/).filter(Boolean)) {
    if (courante && courante.length + 1 + mot.length > max) {
      lignes.push(courante);
      courante = mot;
    } else {
      courante = courante ? `${courante} ${mot}` : mot;
    }
  }
  if (courante) lignes.push(courante);
  return lignes;
}

export interface Etiquette {
  /** Position souhaitée du haut de l'étiquette. */
  y: number;
  readonly hauteur: number;
}

/** Écarte des étiquettes empilées (triées de haut en bas) pour qu'elles ne se chevauchent pas, dans [min, max]. */
export function repartir<T extends Etiquette>(etiquettes: T[], min: number, max: number, ecart: number): T[] {
  const tri = [...etiquettes].sort((a, b) => a.y - b.y);
  let bas = min;
  for (const e of tri) {
    e.y = Math.max(e.y, bas);
    bas = e.y + e.hauteur + ecart;
  }
  let haut = max;
  for (const e of [...tri].reverse()) {
    e.y = Math.min(e.y, haut - e.hauteur);
    haut = e.y - ecart;
  }
  return tri;
}
