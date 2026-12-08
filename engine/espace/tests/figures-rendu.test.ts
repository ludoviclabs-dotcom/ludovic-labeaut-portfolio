/** Les six figures dans la page produite : composant attendu, bandeau source, et rien qui ne sorte des données. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { construireEspace } from "../build.ts";
import { filtrerActeurs, matriceContreEspace, repertoire, SANS_GROUPE } from "../figures.ts";
import { RACINE } from "./aide.ts";

const resultat = construireEspace(RACINE);
const c = resultat.corpus;
const sourcesConnues = new Set(c.registre.sources.map((s) => s.source_id));
const page = resultat.pages.find((p) => p.chemin.endsWith("index.html"));
assert.ok(page);

const blocs = [...page.contenu.matchAll(/<figure class="es-figure[\s\S]*?<\/figure>/g)].map((m) => m[0]);
const figures = new Map(blocs.map((html) => [(/data-figure="([^"]+)"/.exec(html) as RegExpExecArray)[1] as string, html]));
const figure = (id: string) => {
  const html = figures.get(id);
  assert.ok(html, `figure ${id} absente de la page`);
  return html;
};
const compter = (html: string, motif: RegExp) => [...html.matchAll(motif)].length;
const valeurs = (html: string, motif: RegExp) => [...html.matchAll(motif)].map((m) => m[1] as string);
const tete = (html: string) => html.slice(0, html.indexOf(">") + 1);

describe("les six figures dans la page", () => {
  it("chaque figure du manifeste est rendue par son composant, sur son jeu de données", () => {
    assert.equal(blocs.length, 6);
    for (const f of c.manifeste.figures) {
      const t = tete(figure(f.id));
      assert.ok(t.includes(`data-type="${f.type}"`), f.id);
      assert.ok(t.includes(`data-composant="${f.composant}"`), f.id);
      assert.ok(t.includes(`data-jeu="${f.fichier}"`), f.id);
    }
  });

  it("aucun emplacement réservé ne subsiste", () => {
    assert.ok(!page.contenu.includes("Emplacement réservé"));
    assert.ok(!page.contenu.includes("es-figure__zone"));
  });

  it("un bandeau source et un seul sous chacune des 6 figures, avec fichier, date de coupure et références", () => {
    for (const f of c.manifeste.figures) {
      const html = figure(f.id);
      assert.equal(compter(html, /data-bandeau-source/g), 1, f.id);
      const bandeau = html.slice(html.indexOf("data-bandeau-source"));
      assert.ok(bandeau.includes(`<span class="es-mono">${f.fichier}</span>`), `${f.id} : fichier`);
      assert.match(bandeau, /<time class="es-mono" datetime="\d{4}-\d{2}-\d{2}">/, `${f.id} : coupure`);
      const refs = valeurs(bandeau, /href="[^"]*#(src-[^"]+)"/g);
      assert.ok(refs.length > 0, `${f.id} : aucune référence au registre`);
      for (const ref of refs) assert.ok(sourcesConnues.has(ref.replace(/^src-/, "")), `${f.id} : source inconnue ${ref}`);
    }
  });

  it("chaque déclencheur de détail ouvre une fiche de la même figure", () => {
    for (const [id, html] of figures) {
      const fiches = new Set(valeurs(html, /<article class="es-fiche" id="([^"]+)" data-fiche/g));
      const cibles = valeurs(html, /data-detail="([^"]+)"/g);
      for (const cible of cibles) assert.ok(fiches.has(cible), `${id} : fiche absente ${cible}`);
      if (fiches.size > 0) assert.deepEqual([...new Set(cibles)].sort(), [...fiches].sort(), `${id} : fiche sans déclencheur`);
    }
  });
});

describe("Fig. 1.1 rendue", () => {
  const html = figure("1.1");

  it("une fiche par ligne du fichier, deux tracés (large et étroit)", () => {
    assert.equal(compter(html, /data-fiche[ >]/g), c.layers.length);
    assert.equal(compter(html, /<svg class="es-coupe__/g), 2);
  });

  it("le filtre d'usage reprend les trois choix du manifeste", () => {
    const f = c.manifeste.figures.find((x) => x.type === "coupe_verticale");
    assert.ok(f);
    assert.deepEqual(valeurs(html, /es-fig-filtre__bouton"[^>]*data-valeurs="([^"]*)"/g), f.filtres_usage.map((x) => x.valeurs.join("|")));
  });

  it("marque d'une dague l'entrée à vérifier et dit pourquoi trois entrées ne sont pas tracées", () => {
    assert.match(html, /HEO[^<]*<span class="es-dague">/);
    assert.ok(html.includes("hors tracé"));
  });
});

describe("Fig. 2.1 rendue", () => {
  const html = figure("2.1");

  it("24 fiches, 24 événements sur chacun des deux tracés, et l'encart d'inflexion", () => {
    assert.equal(compter(html, /data-fiche[ >]/g), 24);
    assert.equal(compter(html, /<a class="es-frise__item /g), 48);
    for (const piste of ["Conquete_Industrie", "Militarisation_Droit"]) {
      assert.equal(compter(html, new RegExp(`data-piste="${piste}"`, "g")), 2 * c.timeline.filter((e) => e.piste === piste).length, piste);
    }
    assert.equal(compter(html, /<aside class="es-encart"/g), 1);
  });
});

describe("Fig. 2.2 rendue", () => {
  const html = figure("2.2");

  it("six onglets, six panneaux, seize colonnes : une par ligne du fichier, aucune de plus", () => {
    assert.equal(compter(html, /data-onglet[ =>]/g), 6);
    assert.equal(compter(html, /data-panneau[ =>]/g), 6);
    const f = c.manifeste.figures.find((x) => x.type === "comparateur");
    assert.ok(f);
    const familles = new Set(f.onglets.map((o) => o.famille));
    const attendu = c.economy.filter((r) => r.famille_agregation !== null && familles.has(r.famille_agregation)).length;
    assert.equal(attendu, 16);
    assert.equal(compter(html, /<[a-z]+ class="es-colonne[ "]/g), attendu);
  });

  it("chaque panneau dit qu'il n'y a ni somme ni moyenne, et n'affiche ni total ni moyenne", () => {
    assert.equal(compter(html, /class="es-comparateur__refus"/g), 6);
    assert.doesNotMatch(html, /\b(Total|Moyenne|Somme)\b\s*:/);
    assert.doesNotMatch(html, /es-colonne--(total|moyenne|somme)/);
  });
});

describe("Fig. 4.1 rendue", () => {
  const html = figure("4.1");
  const m = repertoire(c);

  it("24 fiches, aucune des 47 fiches en attente", () => {
    assert.equal(compter(html, /<li class="es-acteur"/g), 24);
    assert.ok(tete(html).includes('data-filtre-publication="publier_v1"'));
    const noms = valeurs(html, /<span class="es-acteur__nom">([^<]*)<\/span>/g);
    assert.equal(noms.length, 24);
    assert.equal(new Set(noms).size, 24);
    const enAttente = c.actors.filter((a) => !a.publier_v1).length;
    assert.equal(enAttente, 47);
    const bilan = (/<p class="es-repertoire__bilan">([\s\S]*?)<\/p>/.exec(html) as RegExpExecArray)[1] as string;
    assert.match(bilan.replace(/<[^>]+>/g, ""), /^24\sfiches publiées sur 71\. 47\sfiches en attente de vérification ne sont pas affichées\.$/);
  });

  it("les attributs de filtrage rendus donnent les mêmes décomptes que le sélecteur", () => {
    const lignes = [...html.matchAll(/<li class="es-acteur" data-item data-pays="([^"]*)" data-categorie="([^"]*)" data-groupe="([^"]*)"/g)];
    assert.equal(lignes.length, 24);
    const combien = (pays: string | null, categorie: string | null, groupe: string | null) =>
      lignes.filter((l) => (!pays || l[1] === pays) && (!categorie || l[2] === categorie) && (!groupe || (l[3] as string).split("|").includes(groupe))).length;
    for (const pays of m.pays) assert.equal(combien(pays, null, null), filtrerActeurs(m.publies, { pays }).length, pays);
    for (const categorie of m.categories) assert.equal(combien(null, categorie, null), filtrerActeurs(m.publies, { categorie }).length, categorie);
    for (const groupe of [...m.groupes, SANS_GROUPE]) assert.equal(combien(null, null, groupe), filtrerActeurs(m.publies, { groupe }).length, groupe);
    assert.equal(combien("Allemagne", null, "Airbus"), 1);
  });

  it("trois sélecteurs croisés, sans aucun décompte par pays", () => {
    assert.deepEqual(valeurs(html, /<select[^>]*data-fig-filtre="([^"]+)"/g), ["pays", "categorie", "groupe"]);
    const options = valeurs(html, /<option[^>]*>([^<]*)<\/option>/g);
    assert.equal(options.length, 3 + m.pays.length + m.categories.length + m.groupes.length + 1);
    for (const o of options) assert.doesNotMatch(o.replace(/&#\d+;/g, ""), /\d/, `décompte dans l'option « ${o} »`);
    assert.ok(!html.includes("<svg"));
  });
});

describe("Fig. 5.1 rendue", () => {
  const html = figure("5.1");

  it("25 cases : 10 documentées vérifiées, 2 à vérifier, 7 hors capacité démontrée, 6 non renseignées", () => {
    const etats = valeurs(html, /<a class="es-case es-case--[a-z_]+"[^>]*data-etat="([a-z_]+)"/g);
    assert.equal(etats.length, 25);
    const decompte = Object.fromEntries(["documentee_verifiee", "documentee_a_verifier", "hors_capacite", "non_renseignee"].map((e) => [e, etats.filter((x) => x === e).length]));
    assert.deepEqual(decompte, { documentee_verifiee: 10, documentee_a_verifier: 2, hors_capacite: 7, non_renseignee: 6 });
    assert.deepEqual(decompte, { ...matriceContreEspace(c).totaux });
    assert.equal(compter(html, /data-fiche[ >]/g), 25);
  });

  it("garde l'Inde et les débris hors de la matrice", () => {
    const tableau = html.slice(html.indexOf("<table"), html.indexOf("</table>"));
    assert.ok(!tableau.includes("Inde"));
    const hors = html.slice(html.indexOf('class="es-hors-matrice"'));
    assert.ok(hors.includes("Inde"));
    assert.match(hors, /6\s904/);
    assert.match(hors, /2\s773/);
  });
});

describe("Fig. 6.1 rendue", () => {
  const html = figure("6.1");

  it("10 verrous sur quatre colonnes, filtrables par type_verrou", () => {
    assert.equal(compter(html, /<li class="es-dep"/g), 10);
    for (const n of [1, 2, 3, 4]) assert.equal(compter(html, new RegExp(`es-dep__col--${n}["\\s]`, "g")), 10, `colonne ${n}`);
    const types = valeurs(html, /es-fig-filtre__bouton"[^>]*data-valeurs="([^"]+)"/g);
    assert.deepEqual(types, [...new Set(c.dependencies.map((l) => l.type_verrou))].sort((a, b) => types.indexOf(a) - types.indexOf(b)));
    for (const t of types) {
      assert.equal(compter(html, new RegExp(`data-verrou="${t}"`, "g")), c.dependencies.filter((l) => l.type_verrou === t).length, t);
    }
  });

  it("annonce 8 lignes vérifiées et 2 à vérifier, et marque d'une dague les deux lignes concernées", () => {
    assert.match(html, /<span class="es-mono">8<\/span>\slignes vérifiées\s·\s<span class="es-mono">2<\/span>\s<span class="es-dague">/);
    const aVerifier = c.dependencies.filter((l) => l.statut_verification === "to_verify").map((l) => l.dep_id);
    assert.equal(aVerifier.length, 2);
    const lignes = html.split('<li class="es-dep"').slice(1);
    const marquees = lignes
      .filter((l) => l.slice(0, l.indexOf("es-dep__maillon")).includes("es-dague"))
      .map((l) => (/id="fig-6-1-(DEP-\d+)"/.exec(l) as RegExpExecArray)[1]);
    assert.deepEqual(marquees, aVerifier);
  });
});
