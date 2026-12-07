/** Sélecteurs des six figures : ce que chaque composant affiche sort des données, jamais du code. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cleCategorie,
  comparateur,
  correspondUsage,
  coupeVerticale,
  dansInflexion,
  dependances,
  echelleLog,
  estTracable,
  etatCellule,
  filtrerActeurs,
  filtrerDependances,
  frise,
  groupesDe,
  libelle,
  matriceContreEspace,
  repertoire,
  SANS_GROUPE,
  segmentsRepere,
} from "../figures.ts";
import { DataError } from "../load.ts";
import type { Corpus, CounterspaceRow, FigureCoupe, FigureFrise } from "../types.ts";
import { copie, corpusReel } from "./aide.ts";

const c = corpusReel();
const comme = (x: unknown) => x as Corpus;

/** Ligne synthétique de counterspace_matrix.csv. */
const ligneCs = (statut_capacite: CounterspaceRow["statut_capacite"], statut_verification: CounterspaceRow["statut_verification"]): CounterspaceRow => ({
  ligne_source: null,
  id: "CS-ESSAI",
  pays: "Chine",
  vecteur_swf: "DEW",
  capacite_ou_evenement: "essai",
  annee: "2025",
  type_effet: null,
  source_ids: [],
  statut_verification,
  statut_capacite,
  evenement_parent: null,
});

describe("Fig. 5.1 : matrice contre-espace", () => {
  const m = matriceContreEspace(c);

  it("croise 5 pays et 5 vecteurs : 25 cases, chaque ligne du fichier dans une seule case", () => {
    assert.equal(m.pays.length, 5);
    assert.equal(m.vecteurs.length, 5);
    assert.equal(m.cellules.length, 25);
    assert.equal(m.cellules.reduce((n, x) => n + x.lignes.length, 0), c.counterspace.length);
  });

  it("totaux : 10 capacités documentées vérifiées, 2 à vérifier, 7 hors capacité démontrée, 6 non renseignées", () => {
    assert.deepEqual(m.totaux, { documentee_verifiee: 10, documentee_a_verifier: 2, hors_capacite: 7, non_renseignee: 6 });
    assert.equal(Object.values(m.totaux).reduce((a, b) => a + b, 0), 25);
  });

  it("classe chaque case d'après statut_capacite et statut_verification", () => {
    const cases = (etat: string) => m.cellules.filter((x) => x.etat === etat).map((x) => `${x.pays}/${x.vecteur}`).sort();
    assert.deepEqual(cases("documentee_a_verifier"), ["Chine/DEW", "Russie/Guerre_electronique"]);
    assert.deepEqual(cases("non_renseignee"), ["Allemagne/Cyber", "Allemagne/Guerre_electronique", "Chine/Cyber", "Chine/Guerre_electronique", "France/Cyber", "France/Guerre_electronique"]);
    assert.deepEqual(cases("hors_capacite"), [
      "Allemagne/Co-orbital",
      "Allemagne/DA-ASAT",
      "Allemagne/DEW",
      "Etats-Unis/Cyber",
      "Etats-Unis/Guerre_electronique",
      "France/DA-ASAT",
      "France/DEW",
    ]);
  });

  it("etatCellule : une capacité documentée vérifiée l'emporte, puis une documentée à vérifier, puis tout autre statut", () => {
    assert.equal(etatCellule([ligneCs("planifiee", "verified"), ligneCs("documentee", "to_verify"), ligneCs("documentee", "verified")]), "documentee_verifiee");
    assert.equal(etatCellule([ligneCs("preoccupation", "verified"), ligneCs("documentee", "to_verify")]), "documentee_a_verifier");
    for (const statut of ["planifiee", "interet", "doctrine", "preoccupation", "engagement"] as const) {
      assert.equal(etatCellule([ligneCs(statut, "verified")]), "hors_capacite", statut);
    }
    assert.equal(etatCellule([ligneCs("non_renseigne", "to_verify")]), "non_renseignee");
    assert.equal(etatCellule([]), "non_renseignee");
  });

  it("garde hors décompte les lignes de contexte : l'Inde et les débris des essais antisatellites", () => {
    assert.equal(m.horsMatrice.length, c.counterspaceContexte.length);
    assert.ok(m.horsMatrice.some((l) => l.pays.startsWith("Inde")));
    assert.ok(m.horsMatrice.some((l) => l.capacite_ou_evenement.includes("6 904") && l.capacite_ou_evenement.includes("2 773")));
    assert.ok(m.horsMatrice.every((l) => !m.pays.includes(l.pays)));
  });

  it("refuse une ligne hors de la grille", () => {
    const k = copie();
    (k.counterspace[0] as { pays: string }).pays = "Inde";
    assert.throws(() => matriceContreEspace(comme(k)), DataError);
  });
});

describe("Fig. 4.1 : répertoire des acteurs", () => {
  const m = repertoire(c);

  it("publie 24 acteurs sur 71, tous vérifiés ; 47 fiches restent en attente", () => {
    assert.equal(m.publies.length, 24);
    assert.equal(m.total, 71);
    assert.equal(m.enAttente, 47);
    assert.ok(m.publies.every((a) => a.publier_v1 && a.statut_verification === "verified"));
    assert.equal(c.actors.filter((a) => !a.publier_v1).length, 47);
  });

  it("sans filtre, rend les 24 fiches ; aucune fiche en attente ne passe un filtre", () => {
    assert.equal(filtrerActeurs(m.publies, {}).length, 24);
    const enAttente = new Set(c.actors.filter((a) => !a.publier_v1).map((a) => a.ligne_source));
    for (const pays of m.pays) assert.ok(filtrerActeurs(m.publies, { pays }).every((a) => !enAttente.has(a.ligne_source)));
  });

  it("chaque filtre partage les 24 fiches sans en perdre ni en doubler", () => {
    assert.equal(m.pays.reduce((n, pays) => n + filtrerActeurs(m.publies, { pays }).length, 0), 24);
    assert.equal(m.categories.reduce((n, categorie) => n + filtrerActeurs(m.publies, { categorie }).length, 0), 24);
    const avecGroupe = new Set(m.groupes.flatMap((groupe) => filtrerActeurs(m.publies, { groupe }).map((a) => a.ligne_source)));
    assert.equal(avecGroupe.size + filtrerActeurs(m.publies, { groupe: SANS_GROUPE }).length, 24);
  });

  it("croise pays, catégorie et groupe parent", () => {
    assert.deepEqual(
      filtrerActeurs(m.publies, { groupe: "Airbus" }).map((a) => a.nom_acteur).sort(),
      ["Airbus Defence and Space GmbH", "Airbus Defence and Space SAS", "ArianeGroup"],
    );
    assert.deepEqual(filtrerActeurs(m.publies, { groupe: "Airbus", pays: "Allemagne" }).map((a) => a.nom_acteur), ["Airbus Defence and Space GmbH"]);
    assert.deepEqual(filtrerActeurs(m.publies, { groupe: "Airbus", pays: "Allemagne", categorie: "NewSpace" }), []);
    assert.equal(filtrerActeurs(m.publies, { pays: "France", categorie: "Prime" }).length, 3);
    assert.equal(filtrerActeurs(m.publies, { groupe: SANS_GROUPE }).length, 17);
  });

  it("lit un groupe parent composé comme plusieurs groupes, et précise la catégorie publique", () => {
    const ariane = m.publies.find((a) => a.nom_acteur === "ArianeGroup");
    assert.ok(ariane);
    assert.deepEqual(groupesDe(ariane), ["Airbus", "Safran"]);
    assert.deepEqual(m.groupes, ["Airbus", "ArianeGroup", "Leonardo", "OHB", "Roscosmos", "Safran", "Thales"]);
    assert.deepEqual(m.categories, ["Public_Militaire:Civil", "Public_Militaire:Militaire", "Prime", "NewSpace"]);
    assert.ok(m.publies.every((a) => m.categories.includes(cleCategorie(a))));
  });

  it("refuse de publier un acteur non vérifié", () => {
    const k = copie();
    const a = k.actors.find((x) => x.publier_v1);
    assert.ok(a);
    a.statut_verification = "to_verify";
    assert.throws(() => repertoire(comme(k)), DataError);
  });
});

describe("Fig. 1.1 : coupe verticale", () => {
  const m = coupeVerticale(c);

  it("gradue l'axe selon le manifeste, de 0 km à 1,5 million de km", () => {
    assert.deepEqual([...m.graduations], [0, 10, 50, 100, 500, 2000, 20000, 35786, 384000, 1500000]);
    assert.equal(m.echelle.maxKm, 1_500_000);
  });

  it("échelle logarithmique : 0 au sol, 1 au sommet, strictement croissante", () => {
    const e = echelleLog(1_500_000);
    assert.equal(e.position(0), 0);
    assert.equal(e.position(1_500_000), 1);
    const positions = m.graduations.map((km) => e.position(km));
    assert.ok(positions.every((p, i) => i === 0 || p > (positions[i - 1] as number)));
    assert.equal(e.position(2_000_000), 1);
    assert.throws(() => echelleLog(0), DataError);
  });

  it("répartit les 18 lignes : 5 couches, 1 convention, 9 régimes tracés, 3 entrées sans borne chiffrée", () => {
    assert.equal(m.lignes.length, 18);
    assert.equal(m.couches.length, 5);
    assert.equal(m.conventions.length, 1);
    assert.equal(m.barres.length, 9);
    assert.equal(m.sansBorne.length, 3);
    assert.equal(m.couches.length + m.conventions.length + m.barres.length + m.sansBorne.length, 18);
    assert.ok(m.sansBorne.every((l) => !estTracable(l)));
    assert.equal(m.plancherOrbital, 100);
  });

  it("garde la borne haute ouverte et le statut « à vérifier » du régime HEO", () => {
    const heo = m.sansBorne.find((l) => l.couche_ou_regime.startsWith("HEO"));
    assert.ok(heo);
    assert.equal(heo.borne_max_ouverte, true);
    assert.equal(heo.statut_verification, "to_verify");
    const hao = m.barres.find((l) => l.couche_ou_regime.startsWith("HAO"));
    assert.ok(hao);
    assert.equal(hao.altitude_max_km, null);
    assert.equal(hao.borne_max_ouverte, true);
  });

  it("lit l'altitude des repères dans repere_physique", () => {
    const fine = String.fromCharCode(0x202f);
    assert.deepEqual(
      segmentsRepere("ISS ~415 km ; bande dense de satellites actifs 400-600 km").map((s) => [s.minKm, s.maxKm, s.altitude]),
      [
        [415, 415, "~415 km"],
        [400, 600, "400–600 km"],
      ],
    );
    assert.deepEqual(
      segmentsRepere("Lune ~384 400 km ; L2 (Webb) ~1,5 million de km").map((s) => [s.minKm, s.maxKm]),
      [
        [384400, 384400],
        [1500000, 1500000],
      ],
    );
    assert.equal(segmentsRepere("Constellations GNSS ~19 100-23 222 km")[0]?.altitude, `~19${fine}100–23${fine}222 km`);
    assert.equal(segmentsRepere("Sentinel-2 (ESA) a 786 km")[0]?.minKm, 786);
    assert.equal(segmentsRepere("Orbite Molniya : periode de 12 h")[0]?.altitude, null);
  });

  it("place les repères du manifeste à l'altitude du fichier", () => {
    assert.equal(m.reperes.length, m.figure.reperes.length);
    const par = new Map(m.reperes.map((r) => [r.libelle, r]));
    assert.deepEqual([par.get("ISS")?.minKm, par.get("ISS")?.maxKm], [415, 415]);
    assert.deepEqual([par.get("HAPS")?.minKm, par.get("HAPS")?.maxKm], [20, 50]);
    assert.equal(par.get("Lune")?.minKm, 384400);
    assert.ok(m.reperes.every((r) => r.ligne.repere_physique.length > 0 && r.maxKm <= m.echelle.maxKm));
    assert.ok(m.reperes.every((r) => r.aVerifier === (r.ligne.repere_statut_verification === "to_verify")));
  });

  it("filtre par usage_editorial : trois choix, dont « tous »", () => {
    const filtres = m.figure.filtres_usage;
    assert.deepEqual(filtres.map((f) => f.libelle), ["Tous", "Civil & commercial", "Militaire & dual"]);
    const compter = (i: number) => c.layers.filter((l) => correspondUsage((filtres[i] as (typeof filtres)[number]).valeurs, l.usage_editorial)).length;
    assert.equal(compter(0), 18);
    assert.equal(compter(1), c.layers.filter((l) => l.usage_editorial === "Civil_Commercial" || l.usage_editorial === "Dual").length);
    assert.equal(compter(2), c.layers.filter((l) => l.usage_editorial === "Militaire_Dual" || l.usage_editorial === "Dual").length);
    const usages = new Set(c.layers.map((l) => l.usage_editorial));
    for (const f of filtres) for (const v of f.valeurs) assert.ok(usages.has(v), `usage inconnu des données : ${v}`);
  });

  it("refuse un repère sans altitude, ou des graduations désordonnées", () => {
    const k = copie();
    const f = k.manifeste.figures.find((x) => x.type === "coupe_verticale") as { -readonly [K in keyof FigureCoupe]: FigureCoupe[K] };
    f.reperes = [{ ligne: 4, segment: 0, libelle: "Météores" }];
    assert.throws(() => coupeVerticale(comme(k)), DataError);
    const k2 = copie();
    const f2 = k2.manifeste.figures.find((x) => x.type === "coupe_verticale") as { -readonly [K in keyof FigureCoupe]: FigureCoupe[K] };
    f2.graduations_km = [0, 100, 50];
    assert.throws(() => coupeVerticale(comme(k2)), DataError);
  });

  it("ne donne de libellé d'affichage qu'à des entrées présentes dans le fichier", () => {
    const noms = new Set(c.layers.map((l) => l.couche_ou_regime));
    for (const cle of Object.keys(c.manifeste.libelles.couche_ou_regime)) assert.ok(noms.has(cle), `libellé orphelin : ${cle}`);
  });
});

describe("Fig. 2.1 : frise double piste", () => {
  const f = frise(c);

  it("range les 24 événements par année, sur deux pistes", () => {
    assert.equal(f.evenements.length, 24);
    assert.ok(f.evenements.every((e, i) => i === 0 || e.annee >= (f.evenements[i - 1] as (typeof f.evenements)[number]).annee));
    assert.deepEqual([...f.pistes], ["Conquete_Industrie", "Militarisation_Droit"]);
    assert.ok(f.evenements.every((e) => f.pistes.includes(e.piste)));
    assert.equal(f.evenements[0]?.annee, 1957);
    assert.equal(f.evenements[23]?.annee, 2026);
  });

  it("appuie l'encart d'inflexion sur l'événement des satellites actifs, dans la période 2019-2025", () => {
    assert.equal(f.encart.evenement.event_id, "TL-22");
    assert.deepEqual([f.encart.debut, f.encart.fin], [2019, 2025]);
    assert.match(f.encart.evenement.titre_court, /2 200.*13 000/);
    assert.ok(dansInflexion(f, f.encart.evenement));
    assert.equal(f.evenements.filter((e) => dansInflexion(f, e)).length, c.timeline.filter((e) => e.annee >= 2019 && e.annee <= 2025).length);
  });

  it("refuse un encart sur un événement absent ou hors période", () => {
    const k = copie();
    const fig = k.manifeste.figures.find((x) => x.type === "frise") as { -readonly [K in keyof FigureFrise]: FigureFrise[K] };
    fig.encart = { ...fig.encart, event_id: "TL-99" };
    assert.throws(() => frise(comme(k)), DataError);
    const k2 = copie();
    const fig2 = k2.manifeste.figures.find((x) => x.type === "frise") as { -readonly [K in keyof FigureFrise]: FigureFrise[K] };
    fig2.encart = { ...fig2.encart, event_id: "TL-01" };
    assert.throws(() => frise(comme(k2)), DataError);
  });
});

describe("Fig. 2.2 : comparateur de périmètres", () => {
  const m = comparateur(c);

  it("ouvre six onglets, une famille d'agrégation par onglet", () => {
    assert.deepEqual(
      m.onglets.map((o) => o.libelle),
      ["Économie spatiale mondiale", "Budgets publics mondiaux", "Part des États-Unis", "Budget spatial européen", "Trajectoire militaire France", "Projections"],
    );
    assert.equal(new Set(m.onglets.map((o) => o.famille)).size, 6);
    for (const o of m.onglets) assert.ok(o.lignes.every((r) => r.famille_agregation === o.famille));
  });

  it("met côte à côte des méthodologies que le moteur refuse d'additionner ou de moyenner", () => {
    for (const o of m.onglets) {
      assert.ok(o.lignes.length >= 2, o.famille);
      assert.equal(o.refus, "famille_agregation", o.famille);
    }
  });

  it("part des États-Unis : les seules valeurs sont celles des sources, 57 % et 58 %, et la note cite 55,6 %", () => {
    const o = m.onglets.find((x) => x.famille === "part_etats_unis");
    assert.ok(o);
    assert.deepEqual(o.lignes.map((r) => [r.valeur, r.unite]), [
      [57, "%"],
      [58, "%"],
    ]);
    assert.match((o.lignes[0] as (typeof o.lignes)[number]).perimetre_inclus, /57 %.*p\. 38.*55,6 %/);
  });

  it("refuse une famille absente du fichier", () => {
    const k = copie();
    for (const r of k.economy) if (r.famille_agregation === "projections") r.famille_agregation = null;
    assert.throws(() => comparateur(comme(k)), DataError);
  });
});

describe("Fig. 6.1 : carte des dépendances", () => {
  const m = dependances(c);

  it("suit 10 verrous : 8 vérifiés, 2 à vérifier", () => {
    assert.equal(m.lignes.length, 10);
    assert.equal(m.verifiees, 8);
    assert.equal(m.aVerifier, 2);
  });

  it("filtre par type_verrou sans perdre de ligne", () => {
    assert.deepEqual([...m.types], ["Monopole", "Goulet_etranglement", "Decouplage", "Interdependance"]);
    assert.equal(m.types.reduce((n, t) => n + filtrerDependances(m.lignes, t).length, 0), 10);
    assert.equal(filtrerDependances(m.lignes, null).length, 10);
    assert.deepEqual(filtrerDependances(m.lignes, "Monopole").map((l) => l.dep_id), ["DEP-02"]);
  });

  it("déroule quatre colonnes, chacune sur un champ du fichier", () => {
    assert.deepEqual(m.figure.colonnes.map((x) => x.libelle), ["Maillon critique", "Acteur dominant", "Mécanisme", "Parades / Programmes"]);
    for (const col of m.figure.colonnes) assert.ok(m.lignes.every((l) => typeof l[col.champ] === "string" && l[col.champ].length > 0), col.champ);
  });
});

describe("libellés du manifeste", () => {
  it("couvrent chaque code présent dans les données", () => {
    for (const l of c.layers) {
      libelle(c, "type_couche", l.type);
      libelle(c, "usage_editorial", l.usage_editorial);
    }
    for (const e of c.timeline) libelle(c, "piste", e.piste);
    for (const l of c.counterspace) {
      libelle(c, "vecteur_swf", l.vecteur_swf);
      libelle(c, "vecteur_swf_court", l.vecteur_swf);
      libelle(c, "statut_capacite", l.statut_capacite);
      if (l.type_effet) libelle(c, "type_effet", l.type_effet);
    }
    for (const l of c.counterspaceContexte) libelle(c, "vecteur_swf", l.vecteur_swf);
    for (const l of c.dependencies) libelle(c, "type_verrou", l.type_verrou);
  });

  it("un code sans libellé arrête le build", () => {
    assert.throws(() => libelle(c, "type_verrou", "Inconnu"), DataError);
  });
});
