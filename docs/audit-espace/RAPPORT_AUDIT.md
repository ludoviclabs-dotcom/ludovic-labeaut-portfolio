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
| Part des États-Unis, dépenses publiques spatiales mondiales (SF 2025) | **57 %** (valeur publiée) | Contrôle interne : 78,3 / 141 = 55,5 %. Dénominateur implicite 137,4 Md USD, à relire dans le PDF (A-ECO-01). |
| Spatial militaire France d'ici 2030 | **10,2 Md EUR** = 6 (LPM 2024-2030) + 4,2 (rallonge 2026-2030) | Enveloppe cumulée, pas une annuité ; hors 16 Md EUR civil et dual (A-ECO-09). |
| Acteurs par pays × catégorie | US 20, FR 16, CN 14, DE 10, RU 10, FR/DE 1 sur les originaux ; **sur les copies corrigées : US 20, FR 16, CN 14, DE 11, RU 10** | 7 lignes vérifiées sur 71 ; groupes et filiales comptés séparément (A-ACT-03, A-ACT-04). |
| Couverture contre-espace (5 × 5) | 11 cases vérifiées, 5 à vérifier, 9 non renseignées | Une case documentée n'est pas une capacité (A-CS-01 à A-CS-04). |

Économie spatiale 2025 : Space Foundation 686 Md USD (verified) et Novaspace 626,4 Md USD (to_verify) restent côte à côte, sans moyenne (D4).

## (a) Anomalies à corriger dans les CSV

Liste complète, avec lignes et correction proposée : `anomalies.json` (et la section 4 de la page). Originaux intacts. Dans les copies corrigées : 16 corrigées, 4 partiellement, 10 restent à corriger à partir des sources (dont la bloquante A-ACT-04).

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

Contrôles sur les copies : 0 valeur non numérique dans `valeur`, 0 altitude non numérique, 0 cellule `A_VERIFIER` pleine. Restent 6 mentions « (A_VERIFIER) » dans du texte libre de `layers_orbits.csv`, sur des lignes en `to_verify`.

**Non corrigé, demande une source** : A-ECO-01, 02, 03, 04, 10, 12 (valeurs chiffrées), A-ACT-04 (sourcer 64 acteurs), A-CS-03 (lignes DEW), A-LAY-04, A-LAY-05. Les requêtes de `audit_queries.sql` visent les fichiers originaux : sur les copies, la couverture contre-espace se lit avec `statut_capacite`.

### Arbitrages éditoriaux appliqués (décisions de l'éditeur, non issues d'une source)

- **A-ACT-01, The Exploration Company** : `pays = Allemagne` (siège social GmbH à Munich), `pays_secondaire = France` (établissement majeur à Mérignac). **Règle : tous les comptages par pays s'appuient uniquement sur la colonne `pays`** ; `pays_secondaire` est un champ d'affichage, jamais compté. Effet : Allemagne passe de 10 à 11 acteurs (NewSpace 5 → 6), le pays « France/Allemagne » disparaît, 5 pays distincts.
- **A-ACT-02, CMSA** : `sous_categorie = Militaire`, par rattachement organique à l'APL, malgré les missions de vols habités. La `categorie` d'origine (`Public_Militaire`) est conservée. Chaque arbitrage a son entrée dans `corrections_appliquees.csv`.

### Non-régression

[`verify_corrige.sql`](verify_corrige.sql), lancé par [`verify_corrige.py`](verify_corrige.py) (code de sortie 1 si un contrôle est KO), vérifie les copies :

```powershell
python -I docs/audit-espace/verify_corrige.py
```

Résultat du 2026-12-06 : 0 contrôle KO. `valeur`, `valeur_md` et les altitudes sont numériques ; aucune cellule `A_VERIFIER` isolée ; 5 pays distincts, aucun libellé composé. Volumes verified / to_verify : economy 32 / 9, actors 7 / 64, contre-espace 12 / 18, couches 8 / 10. Information non bloquante : 6 mentions « (A_VERIFIER) » dans du texte libre de `layers_orbits.csv`. La matrice contre-espace se lit via `statut_capacite` (requête `matrice_contre_espace`) : sur les 25 couples pays × vecteur : 9 avec capacité documentée (8 vérifiés, 1 à vérifier), 7 sans capacité démontrée (planifiée, intérêt, doctrine ou engagement), 9 non renseignés.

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
