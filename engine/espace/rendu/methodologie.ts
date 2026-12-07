/**
 * Vue « Méthodologie et sources » : statuts, coupures, règle d'agrégation, état des fichiers,
 * divergences arbitrées et registre filtrable des sources.
 */
import { famillesAgregation, peutAgreger, type CitationResolver, type RapportIntegrite, type UsageSource } from "../citation_resolver.ts";
import { chiffres, etatsDesJeux } from "../stats.ts";
import type { Corpus, EconomyRow, Source } from "../types.ts";
import { idNote } from "./dossier.ts";
import { ancreDivergence, ancreSource, champSource, classeStatut, dague, date, esc, lienSource, nombre, pluriel, routes, texteDonnees, type Routes } from "./html.ts";
import { page } from "./page.ts";

const LIBELLE_STATUT = { verified: "Vérifiée", to_verify: "À vérifier" } as const;
const LIBELLE_NIVEAU = { primary: "Primaire", secondary: "Secondaire" } as const;

function lienNote(ref: string, r: Routes): string {
  const [ch, n] = ref.split("/") as [string, string];
  return `<a href="${r.dossier}#${idNote(ch, Number(n))}">note <span class="es-mono">${esc(ch)}/${esc(n)}</span></a>`;
}

function lienUsage(u: UsageSource, r: Routes): string {
  if (u.type === "note") return lienNote(u.ref, r);
  if (u.type === "glossaire") return `<a href="${r.glossaire}#${esc(u.ref)}">glossaire, <span class="es-mono">${esc(u.ref)}</span></a>`;
  if (u.type === "divergence") return `<a href="#${ancreDivergence(u.ref)}">divergence <span class="es-mono">${esc(u.ref)}</span></a>`;
  return `<span class="es-mono">${esc(u.ref)}</span>`;
}

function valeurEco(r: EconomyRow): string {
  const unite = r.unite === "%" ? " %" : ` ${r.unite}${r.devise ? ` ${r.devise}` : ""}`;
  return `<span class="es-mono">${nombre(r.valeur)}${esc(unite)}</span>`;
}

function chiffresCles(c: Corpus): string {
  const k = chiffres(c);
  // dt puis dd (ordre valide) ; la feuille de style affiche la valeur au-dessus du libellé.
  const bloc = (valeur: string, libelle: string) => `<div><dt>${libelle}</dt><dd>${valeur}</dd></div>`;
  return `
    <dl class="es-chiffres">
      ${bloc(date(c.editorial.meta.date_coupure_dossier), "coupure du dossier")}
      ${bloc(`<span class="es-mono">${nombre(k.sources)}</span>`, "sources au registre")}
      ${bloc(`<span class="es-mono">${nombre(k.sourcesVerifiees)}</span>`, "sources vérifiées")}
      ${bloc(`<span class="es-mono">${nombre(k.sourcesAVerifier)}</span> ${dague()}`, "sources à vérifier")}
      ${bloc(`<span class="es-mono">${nombre(k.divergences)}</span>`, "divergences arbitrées")}
    </dl>`;
}

function regles(c: Corpus): string {
  const m = c.editorial.meta;
  const statuts = (["verified", "to_verify", "editorial"] as const)
    .map(
      (s) =>
        `<li><span class="es-mono">${s}</span>${s === "to_verify" ? ` ${dague()}` : ""}<span class="es-sep"> : </span>${esc(m.statuts_des_notes[s])}</li>`,
    )
    .join("");
  const coupures = [...c.registre.sources]
    .filter((s) => s.date_coupure_donnees)
    .sort((a, b) => (b.date_coupure_donnees as string).localeCompare(a.date_coupure_donnees as string))
    .map((s) => `<li><a class="es-mono" href="#${ancreSource(s.source_id)}">${esc(s.source_id)}</a><span class="es-mono">${esc(s.date_coupure_donnees)}</span></li>`)
    .join("");
  const familles = [...famillesAgregation(c.economy)]
    .map(([famille, lignes]) => {
      const refus = !peutAgreger(lignes);
      return `<tr>
              <th scope="row"><span class="es-mono">${esc(famille)}</span></th>
              <td><ul>${lignes
                .map(
                  (l) =>
                    `<li>${valeurEco(l)} <span class="es-agreg__ctx">${esc(l.methodologie_source)}, <span class="es-mono">${esc(l.annee)}</span>${l.statut_verification === "to_verify" ? ` ${dague()}` : ""}</span></li>`,
                )
                .join("")}</ul></td>
              <td class="es-agreg__verdict">${refus ? "Agrégation refusée" : "Agrégeable"}</td>
            </tr>`;
    })
    .join("");
  return `
    <section class="es-bloc es-regles" aria-labelledby="regles-t">
      <h2 id="regles-t" class="es-bloc__titre">Règles de lecture</h2>
      <div class="es-regles__colonnes">
        <div>
          <h3 class="es-libelle">Statuts des notes</h3>
          <ul class="es-statuts">${statuts}</ul>
          <p class="es-discret">Registre : une source est <span class="es-mono">verified</span> quand elle a été ouverte puis recoupée par l'audit. Dans les chapitres, il n'en reste qu'un signe : ${dague()} pour « à vérifier ».</p>
        </div>
        <div>
          <h3 class="es-libelle">Dates de coupure</h3>
          <p>Le dossier s'arrête au ${date(m.date_coupure_dossier)}. Chaque source garde sa propre coupure de données, reprise dans le registre${coupures ? " :" : "."}</p>
          ${coupures ? `<ul class="es-coupures">${coupures}</ul>` : ""}
        </div>
        <div>
          <h3 class="es-libelle">Divergences entre sources</h3>
          <p>${esc(c.manifeste.methodologie.divergences)}</p>
          <p><a class="es-lien-fort" href="#divergences">Voir les ${nombre(c.divergences.length)} divergences <span aria-hidden="true">↓</span></a></p>
        </div>
      </div>
      <div class="es-agreg">
        <h3 class="es-libelle">Familles d'agrégation, <span class="es-mono">economy_metrics.csv</span></h3>
        <p>${esc(c.manifeste.methodologie.agregation)}</p>
        <div class="es-defile" role="region" aria-label="Familles d'agrégation" tabindex="0">
          <table class="es-table">
            <thead><tr><th scope="col">Famille</th><th scope="col">Lignes, côte à côte</th><th scope="col">Moteur</th></tr></thead>
            <tbody>${familles}</tbody>
          </table>
        </div>
      </div>
    </section>`;
}

function fichiers(c: Corpus): string {
  const lignes = etatsDesJeux(c)
    .map((e) => {
      const avecStatut = e.lignes - e.sansStatut;
      const part = avecStatut ? Math.round((e.verifiees / avecStatut) * 100) : null;
      return `<tr>
            <th scope="row">${esc(c.manifeste.jeux_de_donnees[e.fichier] ?? e.fichier)}</th>
            <td class="es-mono es-table__chemin">${esc(e.chemin)}</td>
            <td class="es-num">${nombre(e.lignes)}</td>
            <td class="es-num">${avecStatut ? nombre(e.verifiees) : "–"}</td>
            <td class="es-num">${avecStatut ? nombre(e.aVerifier) : "–"}</td>
            <td>${
              part === null
                ? `<span class="es-discret">sans statut</span>`
                : `<span class="es-jauge" aria-hidden="true"><span style="width:${part}%"></span></span><span class="es-mono">${part} %</span>`
            }${e.publiees !== null ? `<span class="es-discret"> · ${nombre(e.publiees)} publiées</span>` : ""}</td>
          </tr>`;
    })
    .join("");
  return `
    <section class="es-bloc" aria-labelledby="fichiers-t">
      <h2 id="fichiers-t" class="es-bloc__titre">État des fichiers de données</h2>
      <div class="es-defile" role="region" aria-label="État des fichiers de données" tabindex="0">
        <table class="es-table es-table--fichiers">
          <thead><tr><th scope="col">Jeu de données</th><th scope="col">Fichier</th><th scope="col" class="es-num">Lignes</th><th scope="col" class="es-num">Vérifiées</th><th scope="col" class="es-num">À vérifier ${dague()}</th><th scope="col">Part vérifiée</th></tr></thead>
          <tbody>${lignes}</tbody>
        </table>
      </div>
    </section>`;
}

function divergences(c: Corpus, resolver: CitationResolver, rapport: RapportIntegrite, r: Routes): string {
  const items = c.divergences
    .map((d) => {
      const usages = rapport.usagesDivergences.get(d.id) ?? [];
      const notes = usages.filter((u) => u.type === "note").map((u) => lienNote(u.ref, r));
      const registre = usages.filter((u) => u.type === "registre").map((u) => `<a class="es-mono" href="#${ancreSource(u.ref)}">${esc(u.ref)}</a>`);
      const cite = [...notes, ...registre];
      return `
        <details class="es-divergence" id="${ancreDivergence(d.id)}">
          <summary><span class="es-mono es-divergence__code">${esc(d.id)}</span><span class="es-divergence__objet">${texteDonnees(d.objet)}</span></summary>
          <dl>
            <div><dt>Version A</dt><dd>${texteDonnees(d.version_a)}</dd></div>
            <div><dt>Version B</dt><dd>${texteDonnees(d.version_b)}</dd></div>
            <div class="es-divergence__arbitrage"><dt>Arbitrage</dt><dd>${texteDonnees(d.arbitrage)}</dd></div>
            <div><dt>Sources</dt><dd>${resolver.resolveAll(d.source_ids, `divergence ${d.id}`).map((s) => lienSource(s, r)).join('<span class="es-sep"> · </span>')}</dd></div>
            ${cite.length ? `<div><dt>Citée dans</dt><dd>${cite.join('<span class="es-sep"> · </span>')}</dd></div>` : ""}
          </dl>
        </details>`;
    })
    .join("");
  return `
    <section class="es-bloc" id="divergences" aria-labelledby="divergences-t">
      <div class="es-bloc__entete">
        <h2 id="divergences-t" class="es-bloc__titre">Divergences arbitrées</h2>
        <p class="es-discret"><span class="es-mono">${esc(c.chemins.divergences)}</span> · ${pluriel(c.divergences.length, "ligne")} · une version A, une version B, un arbitrage</p>
      </div>
      <div class="es-divergences">${items}
      </div>
    </section>`;
}

function ligneSource(s: Source, rapport: RapportIntegrite, r: Routes, aDivergence: boolean): string {
  const usages = rapport.usagesSources.get(s.source_id) ?? [];
  const compte = (t: UsageSource["type"]) => usages.filter((u) => u.type === t).length;
  const resume = [
    compte("note") ? pluriel(compte("note"), "note") : "",
    compte("glossaire") ? `${nombre(compte("glossaire"))} glossaire` : "",
    compte("donnees") ? pluriel(compte("donnees"), "ligne") : "",
    compte("divergence") ? pluriel(compte("divergence"), "divergence") : "",
  ].filter(Boolean);
  const titre = s.url_canonique
    ? `<a href="${esc(s.url_canonique)}" rel="noopener" target="_blank">${esc(s.titre_original)}<span class="es-visuel-masque"> (nouvel onglet)</span></a>`
    : esc(s.titre_original);
  const usageCite = compte("note") ? "texte" : usages.length ? "donnees" : "aucun";
  const details = [
    s.note ? `<p>${esc(s.note)}</p>` : "",
    s.identifiant_perenne || s.champs_a_verifier.includes("identifiant_perenne")
      ? `<p><span class="es-libelle">Identifiant pérenne</span> ${champSource(s, "identifiant_perenne")}</p>`
      : "",
    s.champs_a_verifier.includes("url_canonique") ? `<p><span class="es-libelle">Adresse en ligne</span> ${dague(true)}</p>` : "",
    usages.length ? `<p><span class="es-libelle">Citée dans</span> ${usages.map((u) => lienUsage(u, r)).join('<span class="es-sep"> · </span>')}</p>` : "",
  ].join("");
  const haystack = `${s.source_id} ${s.emetteur} ${s.titre_original} ${s.nature}`.toLowerCase();
  return `
            <tr id="${ancreSource(s.source_id)}" class="es-source es-source--${classeStatut(s.statut)}" data-statut="${s.statut}" data-niveau="${s.niveau}" data-nature="${esc(s.nature)}" data-usage="${usageCite}" data-divergence="${aDivergence ? "1" : "0"}" data-texte="${esc(haystack)}">
              <th scope="row" class="es-mono">${esc(s.source_id)}</th>
              <td><span class="es-source__emetteur">${esc(s.emetteur)}</span><span class="es-source__titre">${titre}</span>${details ? `<details class="es-source__details"><summary>Note et emplois</summary>${details}</details>` : ""}</td>
              <td>${esc(s.nature)}</td>
              <td>${champSource(s, "date_publication")}</td>
              <td>${champSource(s, "date_coupure_donnees")}</td>
              <td>${LIBELLE_NIVEAU[s.niveau]}</td>
              <td class="es-source__statut">${s.statut === "to_verify" ? dague(true) : LIBELLE_STATUT[s.statut]}</td>
              <td class="es-source__cite">${resume.length ? resume.join("<br>") : `<span class="es-discret">non citée</span>`}</td>
            </tr>`;
}

function registre(c: Corpus, rapport: RapportIntegrite, r: Routes): string {
  const avecDivergence = new Set<string>();
  for (const [id, usages] of rapport.usagesSources) if (usages.some((u) => u.type === "divergence")) avecDivergence.add(id);
  for (const usages of rapport.usagesDivergences.values()) for (const u of usages) if (u.type === "registre") avecDivergence.add(u.ref);
  const natures = [...new Set(c.registre.sources.map((s) => s.nature))].sort((a, b) => a.localeCompare(b, "fr"));
  const k = chiffres(c);
  const lignes = c.registre.sources.map((s) => ligneSource(s, rapport, r, avecDivergence.has(s.source_id))).join("");
  return `
    <section class="es-bloc" id="registre" aria-labelledby="registre-t">
      <div class="es-bloc__entete">
        <h2 id="registre-t" class="es-bloc__titre">Registre des sources</h2>
        <p class="es-discret"><span class="es-mono">${esc(c.chemins.registre)}</span> · généré le <span class="es-mono">${esc(c.registre.genere_le)}</span> · ${nombre(k.sourcesPrimaires)} primaires, ${nombre(k.sourcesSecondaires)} secondaires</p>
      </div>
      <form class="es-filtres" role="search" aria-label="Filtrer le registre des sources" data-filtres>
        <label class="es-filtre es-filtre--texte"><span class="es-libelle">Rechercher</span><input type="search" name="q" placeholder="Identifiant, émetteur, titre" autocomplete="off"></label>
        <label class="es-filtre"><span class="es-libelle">Statut</span><select name="statut"><option value="">Tous</option><option value="verified">Vérifiées</option><option value="to_verify">À vérifier †</option></select></label>
        <label class="es-filtre"><span class="es-libelle">Niveau</span><select name="niveau"><option value="">Tous</option><option value="primary">Primaires</option><option value="secondary">Secondaires</option></select></label>
        <label class="es-filtre"><span class="es-libelle">Nature</span><select name="nature"><option value="">Toutes</option>${natures.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}</select></label>
        <label class="es-filtre"><span class="es-libelle">Emploi</span><select name="usage"><option value="">Tous</option><option value="texte">Citées en note</option><option value="donnees">Citées par les données seules</option><option value="aucun">Non citées</option></select></label>
        <label class="es-filtre es-filtre--case"><input type="checkbox" name="divergence" value="1"><span>Avec divergence</span></label>
        <button type="reset" class="es-filtre__raz">Tout afficher</button>
      </form>
      <p class="es-filtres__compte es-mono" aria-live="polite" data-compte>${nombre(k.sources)} sources</p>
      <div class="es-defile es-defile--registre" role="region" aria-label="Registre des sources, défilant" tabindex="0">
        <table class="es-table es-table--registre">
          <thead><tr><th scope="col">Identifiant</th><th scope="col">Émetteur et titre original</th><th scope="col">Nature</th><th scope="col">Publication</th><th scope="col">Coupure</th><th scope="col">Niveau</th><th scope="col">Statut</th><th scope="col">Citée</th></tr></thead>
          <tbody>${lignes}
          </tbody>
        </table>
      </div>
      <p class="es-filtres__vide" data-vide hidden>Aucune source ne correspond à ces filtres.</p>
    </section>`;
}

export function pageMethodologie(c: Corpus, resolver: CitationResolver, rapport: RapportIntegrite): string {
  const r = routes(c);
  const m = c.manifeste.methodologie;
  return page({
    corpus: c,
    onglet: "methodologie",
    classe: "es-page-annexe",
    titreDocument: `Méthodologie et sources · ${c.manifeste.titre} · dossier Espace`,
    description: `Méthodologie du dossier Espace : statuts de vérification, dates de coupure, divergences arbitrées et registre des ${c.registre.sources.length} sources.`,
    corps: `  <main id="contenu" class="es-page es-annexe">
    <header class="es-annexe__tete">
      <p class="es-surtitre es-mono">M · Méthodologie et sources</p>
      <h1>${esc(m.titre)}</h1>
      <p class="es-annexe__chapo">${esc(m.chapo)}</p>
    </header>${chiffresCles(c)}${regles(c)}${fichiers(c)}${divergences(c, resolver, rapport, r)}${registre(c, rapport, r)}
  </main>`,
  });
}
