# Lot 2 : couche données du module Espace

Date : 2026-12-07. Point de départ : les fichiers validés de `docs/audit-espace/patch/fichiers/` (commit 45c23f8). Aucun contrôle de non-régression existant n'a été retiré ni assoupli ; le contrôle termine à **0 KO**.

## 1. Registre unifié des sources

- **Fichier** : [`data/sources_registry.json`](../../../data/sources_registry.json) (racine du dépôt), généré par [`fusion_registre.py`](fusion_registre.py).
- **Contenu** : 144 sources, réparties ainsi :
  - 40 du registre d'origine (lot 0, Dropbox) ;
  - 45 ajouts du lot 1, plus 5 modifications appliquées champ par champ ;
  - 59 ajouts du lot 2 ([`sources_lot2.json`](sources_lot2.json)).
- **Dédoublonnage** : sur `source_id`. Un doublon arrête la fusion en erreur ; il n'y en a aucun, et aucune URL canonique n'est partagée entre deux sources.
- **Champs** : chaque source garde exactement les champs de traçabilité du registre, dans le même ordre (`source_id`, `emetteur`, `nature`, `titre_original`, `date_publication`, `date_coupure_donnees`, `identifiant_perenne`, `url_canonique`, `niveau`, `statut`, `note` facultative). Aucun champ n'est créé ; le script le vérifie.
- **Statut des sources du lot 2** : toutes sont `to_verify`. Elles ont été ouvertes et lues par un agent de recherche le 2026-12-07, sans recoupement d'audit. La convention du registre (« verified = source ouverte et recoupée par l'audit ») ne permet donc pas de les passer à `verified`. Chaque note donne l'extrait lu, et les limites rencontrées : page en 403, PDF trop lourd, date ambiguë.

Commande pour régénérer le registre :

```
python -I docs/audit-espace/lot2/fusion_registre.py "<chemin>/sources_registry.json"
```

Le registre d'origine reste en lecture seule.

## 2. `layers_orbits.csv` : `usage_editorial` et `repere_physique`

Le script [`colonnes_layers.py`](colonnes_layers.py) ajoute quatre colonnes en fin de fichier. Il est idempotent. Chaque cellule ajoutée est journalisée dans `corrections_appliquees.csv`, sous les codes `LOT2-USAGE` et `LOT2-REPERE`.

### `usage_editorial` : classement éditorial, pas un champ source

**`usage_editorial` est un classement éditorial du dossier. Ce n'est pas un champ natif de l'ESA, de l'UNOOSA ni d'aucune source citée.** Aucune source ne qualifie une couche ou un régime orbital de « civil » ou de « militaire ». La colonne existe pour que le filtre de la coupe verticale (Tous / Civil & Commercial / Militaire & Dual) soit piloté par la donnée et non codé en dur dans l'interface. Pour cette raison, elle n'a pas de `source_id`.

| Valeur | Règle | Lignes |
|---|---|---|
| `Aucun` | Élément de contexte physique ou conventionnel, sans activité spatiale propre. Toujours affiché, quel que soit le filtre. | Troposphère, mésosphère, ligne de Kármán, thermosphère, exosphère, ceintures de Van Allen |
| `Dual` | Régime partagé par des systèmes civils ou commerciaux et militaires, ou systèmes eux-mêmes à double usage (GNSS). | Stratosphère (HAPS), VLEO, LEO, SSO, MEO, NSO, Galileo / GLONASS / BeiDou, GEO, GTO |
| `Militaire_Dual` | Régime dont l'usage cité par le dossier est surtout militaire, avec des usages civils secondaires. | HEO (orbite Molniya) |
| `Civil_Commercial` | Régime occupé, dans le périmètre du dossier, par des missions surtout scientifiques ou civiles. | HAO (TESS), cislunaire et points de Lagrange (Webb) |

Lecture conseillée pour l'interface :
- le filtre « Civil & Commercial » affiche `Civil_Commercial` et `Dual` ;
- le filtre « Militaire & Dual » affiche `Militaire_Dual` et `Dual` ;
- `Aucun` reste toujours visible.

Le résultat (9 lignes sur 18 en `Dual`) est en soi un constat éditorial : la plupart des régimes orbitaux sont duaux. Le contrôle interdit de classer un `regime_orbital` en `Aucun`.

### `repere_physique` et ses colonnes compagnes

`repere_physique` est un repère court (70 caractères au plus) : aviation commerciale vers 10-12 km, ISS vers 415 km, bande dense 400-600 km, GNSS de 19 100 à 23 222 km, Lune à 384 400 km, etc. Deux colonnes compagnes le sourcent :

- **`repere_source_id`** : sources du repère, toutes inscrites au registre unifié ;
- **`repere_statut_verification`** : `verified` seulement si toutes ces sources sont `verified` au registre (même règle que l'audit). Résultat : 11 `verified`, 7 `to_verify`.

**Pourquoi des colonnes séparées.** Ajouter la source du repère à `source_id` aurait fait passer à `to_verify` des bornes d'altitude déjà vérifiées.

**Écarts relevés lors de la recherche :**
- NOAA ne mentionne ni l'aviation, ni l'ISS, ni les aurores. Ces repères viennent d'EUROCONTROL et de la NASA.
- GOCE volait à 254 km (et non 255), puis jusqu'à 224 km.
- La bande dense de 400 à 600 km vient du rapport de l'ESA, qui ne nomme pas Starlink : le repère ne le nomme donc pas.
- Les bornes de couches diffèrent entre la NASA et NOAA ; les bornes du fichier restent celles de NOAA.

## 3. Trois fichiers de données créés

Les trois fichiers sont dans `patch/fichiers/`, en UTF-8 sans BOM avec des fins de ligne LF. `.gitattributes` impose LF aux CSV et JSON de `docs/audit-espace/` et de `data/`, pour que Git ne les convertisse pas en CRLF sous Windows.

### `timeline_1957_2026.csv` : 24 jalons, de 1957 à 2026

- **Répartition** : 9 jalons `Conquete_Industrie`, 15 `Militarisation_Droit` ; 9 `verified`, 15 `to_verify`.
- **Règle de statut** : un jalon n'est `verified` que s'il reprend un fait déjà vérifié par l'audit, avec une source `verified` au registre. C'est le cas de :
  - la création du CNES ;
  - la Convention sur l'immatriculation ;
  - le Weltraumkommando ;
  - l'essai Nudol ;
  - l'attaque KA-SAT ;
  - le veto russe de 2024 ;
  - le ravitaillement SJ-21 / SJ-25 ;
  - la LPM (+4,2 Md EUR) ;
  - le premier lancement orbital d'Isar Aerospace.
- **Essai chinois de 2007 (FY-1C)** : il reste `to_verify`, comme la ligne CS-04 de la matrice.

Points de vigilance :
- **Satellites actifs (TL-22).** Les deux bornes viennent d'une seule série, le catalogue de Jonathan McDowell : 2 181 au 30 septembre 2019, 12 910 au 1er octobre 2025. Le « 2 200 → 13 000 » du brief correspond donc à ces dates. À la date de coupure, la même série donne 17 317 (26 novembre 2026), et un « 13 000 » présenté comme actuel serait daté. Les autres décomptes (UCS 2 218 ; Look Up 13 026 ; ESA DISCOS environ 15 700) suivent d'autres méthodes : ne pas les mélanger.
- **GPS (TL-05).** La pleine capacité opérationnelle est atteinte le 27 avril 1995 et annoncée le 17 juillet 1995.
- **Commandement de l'espace (TL-10).** L'arrêté du 3 septembre 2019 est publié au JORF le 7 septembre.
- **Fin des Soyouz à Kourou (TL-15).** Le 26 février 2022 vient du CNES ; l'ESA ne publie que le 28 février.
- **Ariane 6 (TL-18).** Le vol inaugural a connu une anomalie de l'étage supérieur : il ne faut pas parler de « succès complet ».
- **Olympic Defender (TL-19).** L'Allemagne rejoint l'opération le 11 octobre 2024 ; l'adhésion de la France est reconnue le 14 octobre 2024.
- **Golden Dome (TL-20).** Il combine l'EO 14186 (27 janvier 2025) et l'annonce du 20 mai 2025 (175 Md USD). Le CRS est verified pour le montant, mais les deux sources primaires nouvelles laissent le jalon en `to_verify`.

### `dependencies.csv` : 10 dépendances

Toutes sont `to_verify`, car elles s'appuient sur des sources du lot 2. Répartition par type de verrou :
- `Goulet_etranglement` (5) : cadence de lancement, composants EEE et ITAR, gallium et germanium, fréquences UIT, accès autonome de l'Europe ;
- `Decouplage` (2) : Soyouz à Kourou, RD-180 ;
- `Interdependance` (2) : surveillance de l'espace (SSA), GNSS ;
- `Monopole` (1) : connectivité LEO.

Seules des pages effectivement ouvertes sont citées. Quatre sources sont secondaires, faute de source primaire accessible : la part de SpaceX dans les lancements (relais BryceTech), la part de Starlink (relais Look Up), l'arrêt des RD-180 (Interfax) et l'accord SSA de 2014 (Air & Space Forces Magazine).

Limites signalées dans les notes du registre :
- le corps de la section 1608 de la NDAA 2015 n'a pas été lu (seulement le titre et la date) ;
- EUR-Lex était inaccessible : le règlement 2023/588 est cité via l'Observatoire législatif du Parlement européen ;
- la suspension chinoise visant les États-Unis court jusqu'au 27 janvier 2027 (annonce MOFCOM du 24 novembre 2026).

### `glossary.json` : 49 entrées en 4 thèmes

Le fichier est un tableau de 4 objets `{theme, entrees}` :

| Thème | Entrées |
|---|---|
| Orbitographie et physique | 16 |
| Militarisation et contre-espace | 13 |
| Économie et industrie | 10 |
| Droit et gouvernance | 10 |

Chaque entrée contient les champs demandés (`id`, `terme`, `sigle`, `definition_courte`, `explication_detaillee`, `source_id`), plus **`statut_verification`**. Ce champ est ajouté pour appliquer la règle « to_verify si non lu en primaire » ; il est `null` quand `source_id` est `null`.

Répartition :
- **40 `verified`** : l'ancrage (borne, chiffre, date) est déjà vérifié par l'audit dans une source `verified` ;
- **7 `to_verify`** ;
- **2 définitions éditoriales sans source** : maître d'œuvre (« prime ») et exercice budgétaire fédéral.

Les définitions sont des reformulations du dossier : `verified` porte sur l'ancrage factuel, pas sur la formulation pédagogique.

## 4. Contrôle de non-régression

Fichiers : [`verify_corrige.sql`](../verify_corrige.sql) et [`verify_corrige.py`](../verify_corrige.py).

- **Bloc `controles_lot2`** (31 contrôles bloquants, plus 4 lignes d'information) :
  - encodage (BOM, CRLF, UTF-8) des quatre fichiers touchés ;
  - vocabulaire et complétude de `usage_editorial` et `repere_*` ;
  - frise : 18 à 24 jalons, bornes 1957-2026, ordre chronologique des `event_id`, deux pistes, `source_id` obligatoire ;
  - dépendances : 8 à 10, vocabulaire de `type_verrou`, `source_id` obligatoire ;
  - glossaire : 4 thèmes exacts, `id` uniques, une phrase pour `definition_courte`, 2 à 3 phrases pour `explication_detaillee`, cohérence entre `source_id` et statut.
- **Bloc `controles_registre`**, désormais par défaut sur `data/sources_registry.json` (plus besoin de `--registre`) :
  - unicité des `source_id` et vocabulaire du registre ;
  - intégrité référentielle de **tous** les `source_id` cités, y compris `counterspace_contexte`, `economy_metrics_exclues`, la frise, les dépendances, le glossaire et `repere_source_id` ;
  - règle « une ligne `verified` ne cite que des sources `verified` ».
- **`economy_metrics_exclues`** : les 6 lignes `A_VERIFIER` ou vides restent hors import et sont signalées en information.
- **Ancien registre** : avec `--registre <ancien registre>`, le script le complète par les lots 1 et 2, comme la fusion.

Résultats au 2026-12-07 :

```
python -I docs/audit-espace/verify_corrige.py                    # corrige/ : OK, 0 KO
python -I docs/audit-espace/verify_corrige.py patch/fichiers     # patch + lot 2 : OK, 0 KO
python -I docs/audit-espace/verify_corrige.py patch/fichiers --registre "<registre Dropbox>"   # OK, 0 KO
```

**Test de mutation** (copie hors dépôt). Six erreurs ont été injectées : BOM, CRLF, `source_id` inventé, année 2027, `type_verrou` hors vocabulaire, `usage_editorial` hors vocabulaire. Les six sont détectées (6 KO).

## 5. Reste à faire

- Recouper les 59 sources du lot 2 (lecture humaine ou audit), puis passer à `verified` celles qui le méritent. Les statuts des lignes suivront.
- Faire valider par l'éditeur le classement `usage_editorial`, en particulier HEO en `Militaire_Dual` et la stratosphère en `Dual`.
- Brancher le filtre de la coupe sur `usage_editorial` dans l'interface.
