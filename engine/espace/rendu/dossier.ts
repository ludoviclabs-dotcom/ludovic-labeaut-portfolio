/**
 * Page de lecture du dossier : en-tête, sommaire, six chapitres avec notes de marge, infobulles de
 * glossaire et emplacements de figures. Tout le texte vient de data/editorial_chapters.json et de
 * data/espace_dossier.json ; les sources sont résolues par CitationResolver.
 */
import type { CitationResolver, RapportIntegrite } from "../citation_resolver.ts";
import { figureSeule, parseMarkup, type Jeton } from "../markup.ts";
import { chiffres } from "../stats.ts";
import type { Chapter, Corpus, GlossaryEntry, MarginNote, Section } from "../types.ts";
import { idFigure } from "./figures/commun.ts";
import { rendreFigure as rendreComposant } from "./figures/index.ts";
import { ancreDivergence, classeStatut, dague, date, esc, lienSource, nombre, pluriel, routes, type Routes } from "./html.ts";
import { page } from "./page.ts";

interface Contexte {
  readonly corpus: Corpus;
  readonly resolver: CitationResolver;
  readonly r: Routes;
  readonly glossaire: ReadonlyMap<string, { readonly e: GlossaryEntry; readonly theme: string }>;
  readonly ch: Chapter;
  readonly notes: ReadonlyMap<number, MarginNote>;
  readonly rendues: Set<number>;
  readonly appels: Map<number, number>;
}

export const idSection = (sectionId: string) => `s-${sectionId.replace(/\./g, "-")}`;
export const idChapitre = (ch: Chapter) => `ch-${ch.numero}`;
export const idNote = (numero: string, n: number) => `note-${numero}-${n}`;
export const idTerme = (numero: string, terme: string) => `terme-${numero}-${terme}`;
export { idFigure };

const LIBELLE_STATUT_NOTE = { verified: "", to_verify: "à vérifier", editorial: "note éditoriale" } as const;

/** Texte d'une note : échappé, et chaque « arbitrage Dn » renvoie à la divergence de la méthodologie. */
function texteNote(texte: string, r: Routes): string {
  return esc(texte).replace(/\barbitrage (D\d{1,2})\b/g, (m, code: string) => `<a href="${r.methodologie}#${ancreDivergence(code)}">${m}</a>`);
}

function rendreNote(n: MarginNote, ctx: Contexte): string {
  const id = idNote(ctx.ch.numero, n.id);
  const statut =
    n.statut === "to_verify"
      ? `<span class="es-note__statut">${dague(true)}</span>`
      : n.statut === "editorial"
        ? `<span class="es-note__statut es-note__statut--editorial">Note éditoriale</span>`
        : "";
  const sources = n.source_ids.length
    ? `<span class="es-note__sources"><span class="es-libelle">${n.source_ids.length > 1 ? "Sources" : "Source"}</span> ${n.source_ids
        .map((s) => lienSource(ctx.resolver.resolve(s, `note ${ctx.ch.numero}/${n.id}`), ctx.r))
        .join('<span class="es-sep"> · </span>')}</span>`
    : `<span class="es-note__sources"><span class="es-libelle">Sans source externe</span></span>`;
  return `<span class="es-note es-note--${classeStatut(n.statut)}" id="${id}" role="note" aria-labelledby="${id}-t">` +
    `<span class="es-note__tete"><span class="es-note__num es-mono" aria-hidden="true">${n.id}</span><span class="es-note__titre" id="${id}-t"><span class="es-visuel-masque">Note ${n.id}${LIBELLE_STATUT_NOTE[n.statut] ? `, ${LIBELLE_STATUT_NOTE[n.statut]}` : ""} : </span>${esc(n.titre_court)}</span>${statut}</span>` +
    `<span class="es-note__texte" id="${id}-x">${texteNote(n.texte, ctx.r)}</span>` +
    sources +
    `<button type="button" class="es-note__suite" aria-expanded="false" aria-controls="${id}-x" hidden>Lire la note</button>` +
    `</span>`;
}

function rendreAppel(numero: number, ctx: Contexte): string {
  const n = ctx.notes.get(numero);
  if (!n) throw new Error(`chapitre ${ctx.ch.numero} : note ${numero} absente (contrôle d'intégrité contourné)`);
  const k = (ctx.appels.get(numero) ?? 0) + 1;
  ctx.appels.set(numero, k);
  const id = idNote(ctx.ch.numero, numero);
  const premier = !ctx.rendues.has(numero);
  const etiquette = `Note ${numero}${LIBELLE_STATUT_NOTE[n.statut] ? `, ${LIBELLE_STATUT_NOTE[n.statut]}` : ""} : ${n.titre_court}`;
  const appel = `<a class="es-appel${premier ? "" : " es-appel--rappel"}" href="#${id}" id="appel-${ctx.ch.numero}-${numero}-${k}" data-note="${id}" aria-label="${esc(etiquette)}"><sup>${numero}${n.statut === "to_verify" ? dague() : ""}</sup></a>`;
  if (!premier) return appel;
  ctx.rendues.add(numero);
  return appel + rendreNote(n, ctx);
}

function rendreTerme(id: string, texte: string, ctx: Contexte): string {
  const g = ctx.glossaire.get(id);
  if (!g) throw new Error(`terme absent du glossaire : ${id} (contrôle d'intégrité contourné)`);
  const tip = `tip-${ctx.ch.numero}-${id}`;
  const e = g.e;
  const aVerifier = e.statut_verification === "to_verify";
  const sources = e.source_ids.length ? e.source_ids.join(" · ") : "Définition éditoriale, sans source";
  return `<span class="es-terme" id="${idTerme(ctx.ch.numero, id)}"><a class="es-terme__lien" href="${ctx.r.glossaire}#${esc(id)}" aria-describedby="${tip}">${esc(texte)}</a>` +
    `<span class="es-tip" role="tooltip" id="${tip}">` +
    `<span class="es-tip__theme">${e.sigle ? `${esc(e.sigle)} · ` : ""}${esc(g.theme)}</span>` +
    `<span class="es-tip__terme">${esc(e.terme)}</span>` +
    `<span class="es-tip__def">${esc(e.definition_courte)}</span>` +
    `<span class="es-tip__source"><span class="es-mono">${esc(sources)}</span>${aVerifier ? ` ${dague(true)}` : ""}<span class="es-tip__suite"> · entrée complète au glossaire</span></span>` +
    `</span></span>`;
}

function rendreJetons(jetons: readonly Jeton[], ctx: Contexte): string {
  return jetons
    .map((j) => {
      if (j.type === "texte") return esc(j.texte);
      if (j.type === "terme") return rendreTerme(j.id, j.texte, ctx);
      if (j.type === "note") return rendreAppel(j.numero, ctx);
      throw new Error(`figure ${j.id} hors de son paragraphe (contrôle d'intégrité contourné)`);
    })
    .join("");
}

function rendreFigure(id: string, ctx: Contexte): string {
  const f = ctx.corpus.manifeste.figures.find((x) => x.id === id);
  if (!f) throw new Error(`figure inconnue : ${id}`);
  return rendreComposant(f, { corpus: ctx.corpus, resolver: ctx.resolver, r: ctx.r });
}

function rendreSection(s: Section, ctx: Contexte): string {
  const id = idSection(s.section_id);
  const corps = s.paragraphes
    .map((p) => {
      const fig = figureSeule(p);
      if (fig) return rendreFigure(fig, ctx);
      return `
        <p>${rendreJetons(parseMarkup(p, `chapitre ${ctx.ch.numero}, ${s.section_id}`), ctx)}</p>`;
    })
    .join("");
  return `
      <section class="es-section" id="${id}" aria-labelledby="${id}-t">
        <h3 id="${id}-t"><span class="es-num es-mono">${esc(s.section_id)}</span> ${esc(s.titre)}</h3>${corps}
      </section>`;
}

function rendreChapitre(ch: Chapter, i: number, base: Omit<Contexte, "ch" | "notes" | "rendues" | "appels">): string {
  const ctx: Contexte = { ...base, ch, notes: new Map(ch.margin_notes.map((n) => [n.id, n])), rendues: new Set(), appels: new Map() };
  const chapitres = base.corpus.editorial.chapters;
  const total = String(chapitres.length).padStart(2, "0");
  const id = idChapitre(ch);
  const prec = chapitres[i - 1];
  const suiv = chapitres[i + 1];
  // Ordre de lecture : les sections d'abord, pour qu'une note soit rendue à son premier appel dans le texte.
  const sections = ch.sections.map((s) => rendreSection(s, ctx)).join("");
  const retenir = ch.a_retenir.map((a) => `<li>${rendreJetons(parseMarkup(a, `chapitre ${ch.numero}, à retenir`), ctx)}</li>`).join("");
  return `
    <article class="es-chapitre" id="${id}" aria-labelledby="${id}-t">
      <header class="es-chapitre__tete">
        <p class="es-chapitre__num es-mono">Chapitre ${esc(ch.numero)} / ${total}</p>
        <h2 id="${id}-t">${esc(ch.titre)}</h2>
        <p class="es-chapitre__chapo">${esc(ch.chapo)}</p>
      </header>${sections}
      <aside class="es-retenir" aria-labelledby="${id}-retenir">
        <h3 id="${id}-retenir">À retenir</h3>
        <ul>${retenir}</ul>
      </aside>
      <nav class="es-suite" aria-label="Chapitres voisins">
        ${prec ? `<a class="es-suite__prec" href="#${idChapitre(prec)}"><span aria-hidden="true">←</span> <span class="es-mono">${esc(prec.numero)}</span> ${esc(prec.titre)}</a>` : "<span></span>"}
        ${suiv ? `<a class="es-suite__suiv" href="#${idChapitre(suiv)}"><span class="es-mono">${esc(suiv.numero)}</span> ${esc(suiv.titre)} <span aria-hidden="true">→</span></a>` : `<a class="es-suite__suiv" href="${base.r.methodologie}">Méthodologie et sources <span aria-hidden="true">→</span></a>`}
      </nav>
    </article>`;
}

function sommaire(c: Corpus, r: Routes): string {
  const chapitres = c.editorial.chapters
    .map(
      (ch) => `
          <li class="es-sommaire__chapitre" data-cible="${idChapitre(ch)}">
            <a href="#${idChapitre(ch)}"><span class="es-mono">${esc(ch.numero)}</span><span>${esc(ch.titre)}</span></a>
            <ol class="es-sommaire__sections">${ch.sections
              .map((s) => `<li><a href="#${idSection(s.section_id)}"><span class="es-mono">${esc(s.section_id)}</span><span>${esc(s.titre)}</span></a></li>`)
              .join("")}</ol>
          </li>`,
    )
    .join("");
  return `
      <nav class="es-sommaire" aria-label="Sommaire du dossier">
        <details class="es-sommaire__repli" open>
          <summary class="es-sommaire__bouton"><span class="es-libelle">Sommaire</span><span class="es-sommaire__courant" aria-hidden="true"></span></summary>
          <ol class="es-sommaire__liste">${chapitres}
          </ol>
          <ul class="es-sommaire__annexes">
            <li><a href="${r.glossaire}"><span class="es-mono">G</span><span>Glossaire</span></a></li>
            <li><a href="${r.methodologie}"><span class="es-mono">M</span><span>Méthodologie et sources</span></a></li>
          </ul>
        </details>
      </nav>`;
}

function une(c: Corpus, r: Routes): string {
  const m = c.manifeste;
  const k = chiffres(c);
  const codes = c.divergences.map((d) => d.id);
  const plage = codes.length ? ` (${codes[0]}–${codes[codes.length - 1]})` : "";
  return `
    <header class="es-une">
      <p class="es-surtitre">${esc(m.surtitre)}</p>
      <h1>${esc(m.titre)}</h1>
      <p class="es-une__chapo">${esc(m.chapo)}</p>
      <dl class="es-reperes">
        <div><dt>Coupure des données</dt><dd>${date(c.editorial.meta.date_coupure_dossier)}</dd></div>
        <div><dt>Périmètre</dt><dd>${m.perimetre.map((p) => esc(p.libelle)).join(" · ")}</dd></div>
        <div><dt>Sources au registre</dt><dd><span class="es-mono">${nombre(k.sources)}</span>, dont <span class="es-mono">${nombre(k.sourcesAVerifier)}</span> ${dague(true)}</dd></div>
        <div><dt>Divergences entre sources</dt><dd><span class="es-mono">${nombre(k.divergences)}</span> arbitrées<span class="es-mono">${esc(plage)}</span></dd></div>
      </dl>
      <p class="es-une__acces">
        <a class="es-lien-fort" href="${r.methodologie}">Lire la méthodologie <span aria-hidden="true">→</span></a>
        <a class="es-lien-fort" href="${r.glossaire}">Glossaire, ${pluriel(k.termes, "terme")} <span aria-hidden="true">→</span></a>
      </p>
    </header>`;
}

export function pageDossier(corpus: Corpus, resolver: CitationResolver, _rapport: RapportIntegrite): string {
  const r = routes(corpus);
  const glossaire = new Map(corpus.glossaire.flatMap((t) => t.entrees.map((e) => [e.id, { e, theme: t.theme }] as const)));
  const base = { corpus, resolver, r, glossaire };
  const chapitres = corpus.editorial.chapters.map((ch, i) => rendreChapitre(ch, i, base)).join("\n");
  const m = corpus.manifeste;
  return page({
    corpus,
    onglet: "dossier",
    classe: "es-page-dossier",
    titreDocument: `${m.titre} · dossier Espace · Ludovic Labeaut`,
    description: m.description_seo,
    corps: `  <main id="contenu" class="es-page">${une(corpus, r)}
    <div class="es-cadre">${sommaire(corpus, r)}
      <div class="es-lecture">${chapitres}
      </div>
    </div>
  </main>`,
  });
}
