# Rapport d'audit — données du module Espace

Audit du 2026-12-06 sur `economy_metrics.csv`, `actors_5countries.csv`, `counterspace_matrix.csv`, `layers_orbits.csv` (et `divergences.csv`, `sources_registry.json` pour les renvois), dossier `30 - Publications/Espace`. Moteur : DuckDB 1.5.2. **Les fichiers sources n'ont pas été modifiés.**

Page d'audit interactive : https://claude.ai/artifact/7LLhzyhU1JDrVHyufu26HS

## Verdict

**À corriger avant publication.** 30 anomalies : 3 bloquantes, 18 majeures, 9 mineures. Aucun doublon exact ni doublon de clé naturelle. Les quatre indicateurs demandés sont calculables proprement, avec les réserves ci-dessous.

| Fichier | Lignes | to_verify | Lignes avec A_VERIFIER |
|---|---:|---:|---:|
| economy_metrics.csv | 48 | 16 | 7 |
| actors_5countries.csv | 71 | 64 | 64 |
| counterspace_matrix.csv | 32 | 19 | 10 |
| layers_orbits.csv | 18 | (pas de colonne) | 10 |

## Indicateurs certifiés

| Indicateur | Valeur | Réserve |
|---|---|---|
| Part des États-Unis, dépenses publiques spatiales mondiales (SF 2025) | **57 %** (valeur publiée) | Contrôle interne : 78,3 / 141 = 55,5 %, et 55,6 % sur le tableau p. 38 du même rapport. Écart non expliqué par la SF : valeur publiée conservée, avec note de bas de tableau (patch, A-ECO-01). |
| Spatial militaire France d'ici 2030 | **10,2 Md EUR** = 6 (LPM 2024-2030) + 4,2 (rallonge 2026-2030) | Enveloppe cumulée, pas une annuité ; hors 16 Md EUR civil et dual (A-ECO-09). |
| Acteurs par pays × catégorie | US 20, FR 16, CN 14, DE 10, RU 10, FR/DE 1 sur les originaux ; **sur les copies corrigées : US 20, FR 16, CN 14, DE 11, RU 10** | 7 lignes vérifiées sur 71 (24 après le patch, seules publiées) ; groupes et filiales comptés séparément (A-ACT-03, A-ACT-04). Pas de graphique par pays dans le front-end : répertoire filtrable (voir « Patch documentaire »). |
| Couverture contre-espace (5 × 5) | 11 cases vérifiées, 5 à vérifier, 9 non renseignées | Une case documentée n'est pas une capacité (A-CS-01 à A-CS-04). Lecture après le patch DEW : voir « Patch documentaire ». |

Économie spatiale 2025 : Space Foundation 686 Md USD (verified) et Novaspace 626,4 Md USD (to_verify) restent côte à côte, sans moyenne (D4).

## (a) Anomalies à corriger dans les CSV

Liste complète, avec lignes et correction proposée : `anomalies.json` (et la section 4 de la page). Originaux intacts. Dans les copies corrigées (`corrige/`) : 16 corrigées, 4 partiellement, 10 restent à corriger à partir des sources (dont la bloquante A-ACT-04). Après le patch documentaire (`patch/`) : 22 corrigées, 7 partielles, 1 à corriger (A-LAY-04).

**Bloquantes**
- A-ECO-07 — 7 lignes sans valeur numérique (6 `A_VERIFIER`, NRO `CLASSIFIE`) : à exclure de l'import.
- A-ACT-04 — 64 acteurs sur 71 sans source.
- A-CS-04 — 9 cases de la matrice ne contiennent qu'un gabarit : « non renseigné » ≠ « aucune capacité ».

**Majeures (extraits)**
- A-ECO-01 — part US 57 % incohérente avec 78,3 / 141.
- A-ECO-02 / 03 — USSF FY2026 : 26,1 + 5,9 = 32,0 ≠ 31,9 ; le « +124 % » DAF suppose une base de 31,7.
- A-ECO-05 — NASA et USSF P-1 en M USD, le reste en Md USD.
- A-ECO-06 — colonne `annee` mêlant CY, FY, périodes et projections.
- A-ECO-08 — paquet allemand 6,7 Md EUR probablement inclus dans les 35 Md EUR.
- A-ECO-10 — FY2027 commission Chambre = FY2026 voté (24 438) : copier-coller possible.
- A-ACT-01 / 02 / 03 — pays hybride `France/Allemagne`, agences civiles classées `Public_Militaire`, maisons mères et filiales comptées à part.
- A-CS-01 — renoncement français DA-ASAT codé `Destructif`.
- A-CS-03 — DEW renseigné pour la France et l'Allemagne, pas pour la Chine, les États-Unis et la Russie.
- A-LAY-01 / 02 / 03 — pas de `statut_verification`, altitudes non numériques, minimum 0 km des régimes orbitaux = borne de périgée.

## Copies corrigées (corrections mécaniques)

Générées par [`corriger.py`](corriger.py) dans [`corrige/`](corrige/), sans toucher aux originaux. Chaque ligne garde son numéro d'origine (`ligne_source`) ; chaque valeur modifiée est consignée dans `corrige/corrections_appliquees.csv` (avant, après, règle, anomalie).

```powershell
python -I docs/audit-espace/corriger.py "C:\Users\Ludo\Dropbox\30 - Publications\Espace" docs/audit-espace/corrige
```

| Fichier | Ce qui change |
|---|---|
| `economy_metrics.csv` (41 lignes) | Les 7 lignes sans valeur numérique partent dans `economy_metrics_exclues.csv`. Colonnes ajoutées : `valeur_md` (M ramenés en Md, sans conversion de devise), `periode_debut`, `periode_fin`, `type_periode`, `date_coupure_precision`, `code_indicateur`, `famille_agregation`. |
| `actors_5countries.csv` (71) | `A_VERIFIER` vidé dans `programme_phare`, `statut_juridique_ou_jv`, `source_id`. Ajouts : `groupe_parent` (+ `_a_confirmer`, tiré du texte existant), `sous_categorie` Civil / Militaire pour `Public_Militaire` (déduite de `domaine_principal`, CMSA arbitrée Militaire), `incertitude_texte`, `pays_secondaire` (renseignée pour une seule ligne, voir Arbitrages). `categorie` et `statut_verification` inchangés. |
| `counterspace_matrix.csv` (30) | Inde et Monde partent dans `counterspace_contexte.csv`. Ajouts : `id`, `statut_capacite` (documentee, planifiee, interet, doctrine, preoccupation, engagement, non_renseigne), `evenement_parent` (KA-SAT). Renoncement français : `type_effet` → `Sans_objet`. Gabarits vidés. |
| `layers_orbits.csv` (18) | Ajouts : `type` (couche, convention, regime_orbital, zone), `statut_verification` (verified seulement si toutes les sources sont verified au registre et sans `A_VERIFIER`), `borne_max_ouverte`, `bornes_definies_par`. `SANS_BORNE` et les minima à 0 des régimes orbitaux deviennent vides. |

Contrôles sur les copies : 0 valeur non numérique dans `valeur`, 0 altitude non numérique, 0 cellule `A_VERIFIER` pleine. Restent 6 mentions « (A_VERIFIER) » dans du texte libre de `layers_orbits.csv`, sur des lignes en `to_verify` (levées par le patch documentaire).

**Non corrigé à ce stade, demandait une source** : A-ECO-01, 02, 03, 04, 10, 12 (valeurs chiffrées), A-ACT-04 (sourcer 64 acteurs), A-CS-03 (lignes DEW), A-LAY-04, A-LAY-05 ; traités dans le patch documentaire ci-dessous, sauf A-LAY-04. Les requêtes de `audit_queries.sql` visent les fichiers originaux : sur les copies, la couverture contre-espace se lit avec `statut_capacite`.

### Arbitrages éditoriaux appliqués (décisions de l'éditeur, non issues d'une source)

- **A-ACT-01, The Exploration Company** : `pays = Allemagne` (siège social de la GmbH ; le siège statutaire est à Gauting, près de Munich, d'après ses mentions légales, source `TEC-IMPRINT-2026`), `pays_secondaire = France` (établissement majeur à Mérignac). **Règle : tous les comptages par pays s'appuient uniquement sur la colonne `pays`** ; `pays_secondaire` est un champ d'affichage, jamais compté. Effet : Allemagne passe de 10 à 11 acteurs (NewSpace 5 → 6), le pays « France/Allemagne » disparaît, 5 pays distincts.
- **A-ACT-02, CMSA** : `sous_categorie = Militaire`, par rattachement organique à l'APL, malgré les missions de vols habités. La `categorie` d'origine (`Public_Militaire`) est conservée. Chaque arbitrage a son entrée dans `corrections_appliquees.csv`.

### Non-régression

[`verify_corrige.sql`](verify_corrige.sql), lancé par [`verify_corrige.py`](verify_corrige.py) (code de sortie 1 si un contrôle est KO), vérifie les copies :

```powershell
python -I docs/audit-espace/verify_corrige.py
```

Résultat du 2026-12-06 : 0 contrôle KO. `valeur`, `valeur_md` et les altitudes sont numériques ; aucune cellule `A_VERIFIER` isolée ; 5 pays distincts, aucun libellé composé. Volumes verified / to_verify : economy 32 / 9, actors 7 / 64, contre-espace 12 / 18, couches 8 / 10. Information non bloquante : 6 mentions « (A_VERIFIER) » dans du texte libre de `layers_orbits.csv`. La matrice contre-espace se lit via `statut_capacite` (requête `matrice_contre_espace`) : sur les 25 couples pays × vecteur : 9 avec capacité documentée (8 vérifiés, 1 à vérifier), 7 sans capacité démontrée (planifiée, intérêt, doctrine ou engagement), 9 non renseignés.

## Patch documentaire (levée des anomalies restantes)

Date : 2026-12-06. Le patch part de `corrige/` (non modifié) et du registre des sources de Dropbox (lu seulement, non modifié). Il ne change aucune structure de colonne, à une exception près, demandée pour le lot Backlog : la colonne `publier_v1` ajoutée à la fin de `actors_5countries.csv`.

| Livrable | Contenu |
|---|---|
| [`patch/fichiers/`](patch/fichiers/) | Jeu complet de remplacement de `corrige/` : 4 CSV + `corrections_appliquees.csv` prolongé (222 entrées, dont 71 pour `publier_v1`) |
| [`patch/sources_registry_ajouts.json`](patch/sources_registry_ajouts.json) | 45 sources à ajouter au registre + 5 modifications de champs (`SWF-2026`, `SF-GSE-2026`, `DAF-POSTURE-FY27`, `AERO-CSPS-FY27`, `DAF-FY27-ROLLOUT`), à intégrer à la main : aucun identifiant existant supprimé ni en collision |
| [`patch/diff_cellules.csv`](patch/diff_cellules.csv) | Chaque cellule modifiée : avant, après, règle, anomalie, sources |
| [`patch/references_exactes.csv`](patch/references_exactes.csv) | Pages exactes (aucune colonne de page n'existe dans les CSV) |
| [`patch/actors_lots.csv`](patch/actors_lots.csv) | Lot de chaque acteur et motif |
| [`patch/patch_documentaire.py`](patch/patch_documentaire.py) | Script qui produit tout cela, avec les valeurs attendues avant modification (il s'arrête si `corrige/` a changé) |

```powershell
python -I docs/audit-espace/patch/patch_documentaire.py docs/audit-espace/corrige docs/audit-espace/patch/fichiers "C:\Users\Ludo\Dropbox\30 - Publications\Espace\sources_registry.json"
python -I docs/audit-espace/verify_corrige.py patch/fichiers --registre "C:\Users\Ludo\Dropbox\30 - Publications\Espace\sources_registry.json"
```

**Règle de statut.** Une ligne passe à `verified` seulement si toutes les sources qu'elle cite sont `verified` au registre (source ouverte et recoupée par l'audit) et si elle ne contient ni `A_VERIFIER` ni « à confirmer ». Une source lue seulement par un agent de recherche, ou secondaire, laisse la ligne en `to_verify`. Le contrôle `controles_registre` de `verify_corrige.py` applique cette règle sur le patch.

Résultat du contrôle de non-régression sur `patch/fichiers/` : **0 KO**. Volumes verified / to_verify : economy 33 / 9, actors 24 / 47, contre-espace 20 / 17, couches 17 / 1. Zéro mention `A_VERIFIER`. Au passage, le contrôle a révélé un défaut du script précédent : DuckDB lit les champs vides comme `NULL`, ce qui rendait vides les tests `= ''` ; corrigé par `nullstr` (sur `corrige/`, aucun résultat ne change).

### 1. Contre-espace : énergie dirigée (A-CS-03)

Source : Secure World Foundation, *Global Counterspace Capabilities* (édition 2026, publiée le 2026-04-08, données arrêtées au 2026-02-28, `SWF-2026`). Le PDF (371 p.) a été lu en mémoire, sans téléchargement. Pagination : « PDF p. N » est le rang de la page ; « (imprimé X) » le numéro chapitre-page.

| id | Pays | Statut | Effet | Année | Source SWF | Vérif. |
|---|---|---|---|---|---|---|
| CS-12 | États-Unis | documentée | Dual | 2025 | §1.4, PDF p. 82 (01-33) : lasers sol de faible puissance, aucune opérationnalisation | verified |
| CS-34 (ajoutée) | États-Unis | documentée | Destructif | 1997 | §1.4, PDF p. 84 (01-35) : MIRACL sur MSTI-3 | verified |
| CS-35 (ajoutée) | États-Unis | intérêt | (vide) | 2025 | §1.4, PDF p. 82, 86-87 | verified |
| CS-06 | Chine | préoccupation | Dual | 2025 | §3.4, PDF p. 188 (03-27) : allégation américaine relayée par SWF | verified |
| CS-36 (ajoutée) | Chine | documentée | (vide) | 2005 | §3.4, PDF p. 188 : essai rapporté en 2013, non corroboré | to_verify |
| CS-37 (ajoutée) | Chine | préoccupation | (vide) | 2025 | §3.4, PDF p. 189 (03-28) : audition USSF | verified |
| CS-18 | Russie | documentée | Non destructif | 2018 | §2.4, PDF p. 149-150 (02-36, 02-37) : Peresvet | verified |
| CS-38 (ajoutée) | Russie | documentée | Dual | 2009 | §2.4, PDF p. 148 (02-35) : laser aéroporté A-60, annulé en 2020 | to_verify |
| CS-39 (ajoutée) | Russie | planifiée | Non destructif | 2019 | §2.4, PDF p. 150 (02-37) : Krona/Kalina | verified |
| CS-25 | France | planifiée | Non destructif | 2023 | §7.4, PDF p. 225 (07-04), note 38 : BLOOMLASE | verified |
| CS-40 (ajoutée) | France | planifiée | Dual | 2023 | §7.4, PDF p. 225, note 39 : FLAMHE | verified |
| CS-30 | Allemagne | intérêt | Non destructif | 2026 | §8.4, PDF p. 236 (08-02), note 15 | verified |

- **Effet sur la matrice.** La case DEW n'est plus « non renseignée » pour aucun des 5 pays : l'inversion visuelle (France et Allemagne remplies, États-Unis, Chine, Russie vides) disparaît. Lecture par `statut_capacite` : États-Unis et Russie `capacite_verifiee`, Chine `capacite_a_verifier`, France et Allemagne `hors_capacite_demontree`. Sur les 25 cases pays × vecteur : 10 capacités vérifiées, 2 à vérifier, 7 hors capacité démontrée, 6 non renseignées (contre 8 / 1 / 7 / 9 sur `corrige/`).
- **Réserve sur les États-Unis.** SWF écrit qu'il n'y a aucune preuve publique de DEW spatiale. La lecture « capacité vérifiée » repose sur un essai de 1997 (CS-34) et sur une capacité de faible puissance décrite par SWF, sans essai ni emploi (CS-12). Arbitrage : les deux axes restent distincts, `statut_capacite = documentee` (capacité décrite par SWF) et `type_effet = Dual` (éblouir, « possibly blind », frontière avec le dommage imprévisible selon SWF, PDF p. 83).
- **CS-25 et CS-30 corrigées.** CS-25 portait « intérêt » et une année 2025 ; SWF documente des projets (BLOOMLASE, FLAMHE) de la loi de programmation militaire d'avril 2023, d'où la scission en deux lignes. CS-30 : année 2026, pas 2025 ; « sans débris » n'est pas « non destructif » (inférence conservée, signalée).
- **CS-15 passée en `DEW` (arbitrage de l'éditeur, 2026-12-07).** SWF 2026 classe le satellite nucléaire russe (Kosmos 2553) en DEW (§2.4, PDF p. 151-152 ; changelog PDF p. 35) : le vecteur passe de `Co-orbital` à `DEW` pour rester aligné sur la taxonomie SWF, et `SWF-2026` s'ajoute à `source_id`. Statut `preoccupation` et effet `Destructif` inchangés. La ligne reste `to_verify` (`UN-SPV9630` ne l'est pas au registre). La case Russie × Co-orbital reste « capacité vérifiée » (autre ligne documentée) ; les totaux de la matrice ne changent pas.
- **Limites.** Aucune source citée par SWF n'a été ouverte (fiche USSF de décembre 2025 : HTTP 403 ; rapports DIA) : « verified » signifie « SWF écrit X », pas « le fait est établi ». Les lignes CS-34 à CS-40 n'ont pas de `ligne_source` (absentes du fichier d'origine) ; `verify_corrige.sql` n'exige l'unicité que sur les valeurs non vides, et le journal compte les 8 lignes ajoutées. Le PDF est servi par un lien de partage Dropbox à jeton, non pérenne : l'`url_canonique` reste la page officielle de SWF ; archiver une copie locale (licence CC BY-NC 4.0). La divergence D1 (un relais date le rapport de mai 2026) n'est pas soutenue par la source primaire (2026-04-08).

### 2. Économie : quatre contrôles chiffrés

- **A-ECO-01, part des États-Unis : 57 % est la valeur publiée, pas un arrondi.** Le 57 % apparaît une seule fois (SF p. 1, sans note ni méthode). Le tableau « Government Space Budgets, 2025 » (p. 38, une image, lue à l'écran) donne 78 343 695 218 USD pour les États-Unis et 140 865 565 685 USD au total, soit 55,6 % ; le dénominateur de 137,4 Md USD n'est écrit nulle part. Une hypothèse analytique figure en annexe d'audit ci-dessous, hors note front-end. Valeur conservée. **Note de bas de tableau :**

  > 57 % : valeur publiée par la Space Foundation (Global Space Economy 2025, p. 1). Le tableau « Government Space Budgets, 2025 » du même rapport (p. 38) donne un ratio de 55,6 % ; la source n'explique pas l'écart.

  Cette note, destinée au front-end, ne cite que le chiffre publié et le ratio du tableau. Elle est dans `references_exactes.csv` (champ `note_bas_de_tableau`) ; la cellule `perimetre_inclus` de la ligne 7 en porte une version courte, sans hypothèse.

  *Annexe d'audit (à ne pas afficher) — hypothèse analytique non documentée par la Space Foundation :* 78 343 695 218 / 140 865 565 685 USD = 55,6 %, et 55,6 % s'arrondit à 56 %, donc l'écart n'est pas un arrondi. Un dénominateur de 137,6 Md USD, obtenu en retirant du total les lignes Union européenne et EUMETSAT, donnerait 56,9 %, soit 57 %. Dans `references_exactes.csv`, champ `annexe_audit`.
- **A-ECO-02 et A-ECO-03, USSF : alignement partiel, un document officiel reste à lire.** Le Posture Statement du DAF (`DAF-POSTURE-FY27`, PDF p. 2, relu) donne USSF FY2027 = 71,1 Md USD, « 124 % au-dessus de la **demande** FY26 » (et non du voté), mais aucun montant FY26 voté pour l'USSF ni décomposition. Le +124 % suppose une base implicite de 31,7 Md USD. La ligne 35 cite désormais ce document (primaire, `verified`). La ligne 34 passe de 31,9 à **32,0** (26,1 + 5,9, Aerospace CSPS, source secondaire) et reste `to_verify`. Le *Rollout Brief* du DAF (af.mil), qui devrait porter le FY26 voté, **n'a pas été lu** : l'accès automatisé est refusé (HTTP 403) et son ouverture dans le navigateur déclenche un téléchargement que je n'ai pas effectué sans votre accord.
- **A-ECO-10, NASA FY2027 : reconduction exacte, pas une erreur de saisie.** Le rapport de la commission des crédits de la Chambre (H. Rept. 119-652, H.R. 8845, PDF p. 94) donne 24 438 336 000 USD, « égal au niveau FY2026 voté ». La ligne 32 cite maintenant ce rapport (au lieu du résumé CRS), date de coupure 2026-05-15. Ligne ajoutée : **NASA Science 6 000 M USD** (PDF p. 95), soit 1 250 M USD sous le FY2026 voté (7 250 M) : la reconduction du total masque cette baisse. Proposition de commission, pas un crédit voté.
- **Au passage (A-ECO-04, A-ECO-12).** Ligne 8 (Chine, 19 Md USD) : estimation SF confirmée (p. 37 et tableau p. 38 : 19 003 684 306 USD, +10,3 %) → `verified`. Ligne 36 (USSF FY2027 71,3, Aerospace) : source secondaire → `to_verify`.

### 3. Couches et orbites (A-LAY-05)

- **GEO à 35 786 km sourcé** : ESA (page « Types of orbits », étiquetée « ARCHIVE CONTENT ») et NASA (*Process for Limiting Orbital Debris*, NASA-STD-8719.14C, 2021, PDF p. 14, altitude nominale d'une GEO circulaire ; p. 48, région GEO ± 200 km). L'UIT ne donne aucune altitude (son Règlement n'apporte que la définition des HAPS, 20-50 km, utilisée ligne 3). Le document de l'UNOOSA sur le volume de service spatial des GNSS (ST/SPACE/75/Rev.1, 2021) est utilisé pour GLONASS (19 100 km, p. 60) et BeiDou MEO (21 528 km, p. 67) ; ses légendes de figures citent « 35 887 km » : coquille, non reprise.
- **5 lignes sourcées** : VLEO (< 450 km, ESA), SSO (600-800 km usuels, ESA ; Sentinel-2 à 786 km), MEO de navigation (Galileo 23 222 km, GLONASS 19 100 km, BeiDou 21 528 km), ceintures de Van Allen (NASA, qualitatif), cislunaire et L1/L2 (≈ 1,5 million de km, NASA et ESA). Pour SSO et MEO de navigation, `bornes_definies_par` passe de `perigee_apogee` à `altitude_typique` : ce sont des altitudes usuelles, pas des définitions de régime.
- **6 mentions `(A_VERIFIER)` remplacées** (lignes 3, 6, 11, 14, 16, 19) par des formulations sourcées. Sur la ligne 14, « alerte » a été retiré des types de satellites (non sourcé, à rétablir avec une source).
- **Molniya (arbitrage de l'éditeur, 2026-12-07)** : classée en `regime_orbital`, sous-catégorie HEO (ligne 16, « HEO (definition ESA) », dont le `type` est déjà `regime_orbital`). La ligne reste `to_verify` tant que ses bornes ne sont pas sourcées en primaire : le catalogue NASA range Molniya sous « medium Earth orbit », et son apogée (≈ 39 400 km, calcul de l'audit, non sourcé) est sous le seuil ESA de 40 002 km.
- **Autres réserves** : les bornes en altitude des ceintures de Van Allen diffèrent selon les pages NASA et ne sont pas reprises. A-LAY-04 (chevauchement) reste à traiter.

### 4. Acteurs (A-ACT-04) : deux lots

- **Lot V1 : 35 acteurs, 7 par pays** (sélection proposée par l'audit ; listée dans `actors_lots.csv`). **Arbitrage (2026-12-07) : seuls les 24 acteurs vérifiés sont publiés (`publier_v1 = true`)**. Sourcés par site officiel, dépôt réglementaire (10-K, 10-Q SpaceX, rapport annuel OHB, liste des participations Airbus), texte légal ou registre : **24 passent à `verified` et `publier_v1 = true`** ; 11 restent `publier_v1 = false` avec motif (9 avec une source encore `to_verify`, 2 sans source).
- **Lot Backlog : 36 acteurs**, `publier_v1 = false`, masqués tant qu'ils ne sont pas sourcés.
- **Par pays, publiables** : États-Unis 7, Allemagne 6, France 6, Chine 3, Russie 2. La cible de 6 à 7 par pays n'est pas atteinte pour la Chine (CMSA, CASIC, LandSpace, Shanghai Spacecom à confirmer) ni pour la Russie (Roscosmos, RKK Energia, ISS Reshetnev, RKTs Progress, Bureau 1440 à confirmer).
- **Piège de comptage et décision d'affichage.** Les 35 acteurs de la V1 sont une sélection (7 par pays), pas la population : leurs comptages ne mesurent pas la distribution des acteurs par pays. Et la Chine (3 publiés) et la Russie (2) sont sous-sourcées. **Décision : le front-end n'affichera pas de graphique « nombre d'acteurs par pays » (biais de sourçage sur la Chine et la Russie), mais un répertoire filtrable** (pays, catégorie, sous-catégorie, groupe parent) des seuls acteurs publiés. Le bloc `acteurs_publies` de `verify_corrige.sql` sert au contrôle, pas à l'affichage.
- **Corrections issues des sources** : SpaceX est cotée (Nasdaq : SPCX, introduction en bourse en juin 2026), le statut « Société privée » était faux ; ArianeGroup est détenue à 50/50 par Airbus et Safran ; MaiaSpace est détenue à 100 % par ArianeGroup (le doute « à confirmer » est levé) ; Thales Alenia Space : Thales 67 % / Leonardo 33 % ; The Exploration Company : siège statutaire de la GmbH à Gauting, filiale française à 100 % ; la ligne 40 est renommée « Airbus Defence and Space SAS » (libellé d'affichage seulement). La clé technique des acteurs est `ligne_source`, stable et indépendante du libellé : le front-end doit s'appuyer sur elle, jamais sur `nom_acteur`. Les lignes 40 (SAS) et 56 (GmbH), deux entités d'une même division, partagent exactement le même `groupe_parent` (« Airbus ») : un regroupement par groupe ne les compte qu'une fois. Deux contrôles le vérifient (clé non vide, même `groupe_parent`).
- **Restent à confirmer à la main** : CMSA (la source officielle n'établit ni le rattachement ni le caractère civil ou militaire : l'arbitrage « Militaire » n'est pas confirmé), CASIC, LandSpace (actionnariat, introduction en bourse), Isar Aerospace (forme juridique), DGA (aucun texte lu ne dit « direction du ministère des Armées » : ouvrir defense.gouv.fr), Roscosmos (loi 215-FZ lue sur des copies tierces : pravo.gov.ru), RKK Energia, ISS Reshetnev (l'OFAC confirme nom et lieu, pas le rattachement), Bureau 1440. Ces lignes ont une source, mais elle est secondaire ou incomplète.

### Arbitrages de l'éditeur appliqués (2026-12-07)

1. CS-15 : vecteur `DEW` (taxonomie SWF 2026).
2. CS-12 : `statut_capacite = documentee`, `type_effet = Dual`.
3. Molniya : `regime_orbital`, sous-catégorie HEO, statut `to_verify`.
4. Acteurs : seuls les 24 vérifiés sont publiés ; répertoire filtrable, pas de graphique par pays.
5. Ligne 40 : libellé « Airbus Defence and Space SAS » ; clé technique `ligne_source` ; lignes 40 et 56 sous le même `groupe_parent`.

Chaque arbitrage figure dans `diff_cellules.csv` et `corrections_appliquees.csv`, et `verify_corrige.sql` contrôle CS-15, CS-12, la clé et le groupe parent.

### Reste à faire

1. *Rollout Brief* du DAF (montant USSF FY26 voté, base du +124 %) : à récupérer à la main (pas de téléchargement automatique) ; A-ECO-02 et A-ECO-03 restent partielles d'ici là.
2. ~~Intégrer `patch/sources_registry_ajouts.json` au registre~~ : fait au lot 2 (registre unifié [`data/sources_registry.json`](../../data/sources_registry.json), voir ci-dessous). Reste à archiver une copie locale du PDF de SWF.
3. Sourcer en primaire les 11 acteurs V1 non confirmés (dont 4 chinois et 5 russes) et les bornes de Molniya.
4. Page d'audit interactive : elle n'est pas dans le dépôt (page claude.ai) ; son jeu `anomalies` montre encore 16 / 4 / 10. `anomalies.json` du dépôt est à jour (22 / 7 / 1).

## Lot 2 : couche données (2026-12-07)

Registre unifié des sources (`data/sources_registry.json`, 144 sources), colonnes `usage_editorial` (classement éditorial, non natif ESA/UNOOSA) et `repere_physique` dans `layers_orbits.csv`, frise `timeline_1957_2026.csv` (24 jalons), `dependencies.csv` (10 dépendances), `glossary.json` (49 entrées, 4 thèmes), et contrôles étendus. Le registre unifié est désormais le registre par défaut de `verify_corrige.py` :

```
python -I docs/audit-espace/verify_corrige.py patch/fichiers
```

Détail, règles de statut et limites : [`lot2/RAPPORT_LOT2.md`](lot2/RAPPORT_LOT2.md).

## Risques d'agrégation et de double comptage

- Ne jamais sommer ni moyenner SF, Novaspace, WEF/McKinsey ; 2023 → 2025 entre sources ≠ croissance (D4).
- Budgets publics mondiaux : 3 méthodologies, 2 devises (USD, EUR), tendances opposées (D5, D6).
- NASA (M) vs USSF (Md) ; request vs enacted (D9) ; USSF FY2027 DAF 71,1 vs CSPS 71,3 à ne pas cumuler (D8).
- Allemagne 35 + 6,7 ; France 10,2 + 16 : ne pas additionner.
- Acteurs : groupes et filiales ; contre-espace : KA-SAT compté deux fois, Inde et Monde hors périmètre.

## (b) Requêtes exactes (annexe méthodologique)

Toutes dans [`audit_queries.sql`](audit_queries.sql), exécutées par [`run_audit.py`](run_audit.py) :

```powershell
python -I docs/audit-espace/run_audit.py "C:\Users\Ludo\Dropbox\30 - Publications\Espace" docs/audit-espace/out
```

| Requête | Objet |
|---|---|
| `q_profile` | Profilage : lignes, to_verify, A_VERIFIER par fichier |
| `q_mixing` | Devises, unités, périodes et méthodologies par famille d'indicateurs |
| `q_sf_vs_nova` | Économie spatiale 2025, SF et Novaspace côte à côte |
| `q_i1_us_share` | Indicateur 1 : part US (SF), valeur publiée et contrôle |
| `q_i2_france` | Indicateur 2 : trajectoire militaire France, cumul avec garde-fous devise/unité |
| `q_i3_actors` | Indicateur 3 : acteurs par pays × catégorie |
| `q_i4_matrix` | Indicateur 4 : couverture contre-espace par pays × vecteur |

Principes : lecture en texte (`all_varchar`), `CAST` explicites après filtre sur `unite` et `devise`, aucune moyenne entre méthodologies, le cumul France ne s'exécute que si devise et unité sont uniques.
