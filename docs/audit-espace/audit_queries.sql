-- Annexe méthodologique — audit des données du module Espace
-- Moteur : DuckDB 1.5 (SQL standard + FILTER). Exécuter depuis le dossier qui contient les CSV.
-- Toutes les colonnes sont lues en texte (all_varchar) : aucune conversion implicite,
-- chaque CAST est explicite et précédé d'un filtre sur unite / devise.
-- Généré le 2026-12-06 sur les fichiers du dossier « 30 - Publications/Espace ».

CREATE OR REPLACE VIEW economy  AS SELECT * FROM read_csv('economy_metrics.csv',     all_varchar = true, header = true);
CREATE OR REPLACE VIEW actors   AS SELECT * FROM read_csv('actors_5countries.csv',   all_varchar = true, header = true);
CREATE OR REPLACE VIEW counter  AS SELECT * FROM read_csv('counterspace_matrix.csv', all_varchar = true, header = true);
CREATE OR REPLACE VIEW layers   AS SELECT * FROM read_csv('layers_orbits.csv',       all_varchar = true, header = true);

-- @name: q_profile
-- Profilage : lignes, lignes to_verify, lignes contenant un A_VERIFIER, par fichier.
SELECT 'economy_metrics.csv' AS fichier, count(*) AS lignes,
       count(*) FILTER (WHERE statut_verification = 'to_verify') AS lignes_to_verify,
       count(*) FILTER (WHERE CAST(t AS VARCHAR) LIKE '%A_VERIFIER%') AS lignes_a_verifier
FROM economy AS t
UNION ALL
SELECT 'actors_5countries.csv', count(*),
       count(*) FILTER (WHERE statut_verification = 'to_verify'),
       count(*) FILTER (WHERE CAST(t AS VARCHAR) LIKE '%A_VERIFIER%')
FROM actors AS t
UNION ALL
SELECT 'counterspace_matrix.csv', count(*),
       count(*) FILTER (WHERE statut_verification = 'to_verify'),
       count(*) FILTER (WHERE CAST(t AS VARCHAR) LIKE '%A_VERIFIER%')
FROM counter AS t
UNION ALL
SELECT 'layers_orbits.csv', count(*),
       NULL,  -- pas de colonne statut_verification dans ce fichier
       count(*) FILTER (WHERE CAST(t AS VARCHAR) LIKE '%A_VERIFIER%')
FROM layers AS t;

-- @name: q_mixing
-- Contrôle des pièges : pour chaque famille d'indicateurs qu'on serait tenté d'additionner
-- ou de comparer, nombre de devises, d'unités et de périodes distinctes.
-- Une famille avec plus d'une valeur dans l'une de ces colonnes ne doit jamais être agrégée telle quelle.
WITH fam AS (
  SELECT *,
    CASE
      WHEN indicateur ILIKE '%economie spatiale%' AND indicateur NOT ILIKE '%projection%'
           AND indicateur NOT ILIKE '%croissance%'                                    THEN 'Economie spatiale mondiale (niveau)'
      WHEN indicateur ILIKE 'Projection%'                                             THEN 'Projections'
      WHEN pays_ou_zone = 'Monde' AND (indicateur ILIKE '%budgets publics%' OR indicateur ILIKE 'Depenses publiques%')
           AND unite = 'Md'                                                           THEN 'Budgets publics mondiaux'
      WHEN indicateur ILIKE 'Part des budgets publics%'                               THEN 'Part des Etats-Unis'
      WHEN indicateur ILIKE 'NASA%'                                                   THEN 'NASA'
      WHEN indicateur ILIKE 'USSF%' OR indicateur ILIKE 'SDA%' OR indicateur ILIKE 'NSSL%' THEN 'USSF / DAF'
      WHEN pays_ou_zone = 'France'                                                    THEN 'France spatial'
      WHEN pays_ou_zone = 'Allemagne'                                                 THEN 'Allemagne spatial'
      WHEN pays_ou_zone = 'Europe'                                                    THEN 'Europe budget'
    END AS famille
  FROM economy
  WHERE valeur NOT IN ('A_VERIFIER', 'CLASSIFIE')
)
SELECT famille,
       count(*)                                         AS lignes,
       count(DISTINCT coalesce(devise, '(vide)'))       AS nb_devises,
       string_agg(DISTINCT coalesce(devise, '(vide)'), ', ' ORDER BY coalesce(devise, '(vide)')) AS devises,
       count(DISTINCT unite)                            AS nb_unites,
       string_agg(DISTINCT unite, ', ' ORDER BY unite)  AS unites,
       count(DISTINCT annee)                            AS nb_periodes,
       string_agg(DISTINCT annee, ', ' ORDER BY annee)  AS periodes,
       count(DISTINCT methodologie_source)              AS nb_methodologies,
       CASE WHEN count(DISTINCT coalesce(devise, '(vide)')) > 1 OR count(DISTINCT unite) > 1
                 OR count(DISTINCT annee) > 1 OR count(DISTINCT methodologie_source) > 1
            THEN 'NE PAS AGREGER' ELSE 'homogene' END   AS verdict
FROM fam
WHERE famille IS NOT NULL
GROUP BY famille
ORDER BY verdict, famille;

-- @name: q_sf_vs_nova
-- Vue comparative côte à côte, économie spatiale mondiale 2025.
-- Aucune moyenne, aucune somme : une ligne par méthodologie, valeurs brutes.
SELECT methodologie_source,
       CAST(valeur AS DOUBLE) AS valeur,
       unite, devise, annee,
       perimetre_inclus, date_coupure, source_id, statut_verification
FROM economy
WHERE annee = '2025'
  AND pays_ou_zone = 'Monde'
  AND indicateur = 'Economie spatiale totale'
  AND methodologie_source IN ('Space Foundation', 'Novaspace')
  AND unite = 'Md' AND devise = 'USD'
ORDER BY CAST(valeur AS DOUBLE) DESC;

-- @name: q_i1_us_share
-- Indicateur 1 : part des États-Unis dans les dépenses publiques spatiales mondiales,
-- périmètre Space Foundation uniquement. La valeur publiée est l'indicateur ;
-- le ratio recalculé n'est qu'un contrôle de cohérence (même source, même unité, même devise).
WITH sf AS (
  SELECT indicateur, pays_ou_zone, CAST(valeur AS DOUBLE) AS v, unite, devise
  FROM economy
  WHERE source_id = 'SF-GSE-2026' AND methodologie_source = 'Space Foundation' AND annee = '2025'
),
p AS (
  SELECT
    max(v) FILTER (WHERE indicateur = 'Part des budgets publics mondiaux' AND pays_ou_zone = 'Etats-Unis' AND unite = '%')                    AS part_publiee_pct,
    max(v) FILTER (WHERE indicateur = 'Budget public spatial'             AND pays_ou_zone = 'Etats-Unis' AND unite = 'Md' AND devise = 'USD') AS budget_us_md_usd,
    max(v) FILTER (WHERE indicateur = 'Budgets publics (53 pays)'         AND pays_ou_zone = 'Monde'      AND unite = 'Md' AND devise = 'USD') AS budgets_monde_md_usd
  FROM sf
)
SELECT part_publiee_pct,
       budget_us_md_usd,
       budgets_monde_md_usd,
       round(100 * budget_us_md_usd / budgets_monde_md_usd, 1)                    AS part_recalculee_pct,
       round(part_publiee_pct - 100 * budget_us_md_usd / budgets_monde_md_usd, 1) AS ecart_pts,
       round(100 * budget_us_md_usd / part_publiee_pct, 1)                        AS denominateur_implicite_md_usd
FROM p;

-- @name: q_i2_france
-- Indicateur 2 : trajectoire budgétaire militaire française d'ici 2030.
-- Socle LPM 2024-2030 + rallonge de l'actualisation (novembre 2025, 2026-2030).
-- Garde-fous : une seule devise, une seule unité ; le cumul n'est calculé que si les deux sont respectées.
-- Le cumul est une enveloppe pluriannuelle, PAS une annuité ; le spatial civil (16 Md EUR, Elysée) est exclu.
WITH fr AS (
  SELECT annee AS periode, indicateur, CAST(valeur AS DOUBLE) AS md_eur, unite, devise,
         date_coupure, source_id, statut_verification
  FROM economy
  WHERE pays_ou_zone = 'France'
    AND indicateur IN ('Spatial militaire LPM', 'Spatial militaire supplement actualisation LPM')
)
SELECT periode, indicateur, md_eur, date_coupure, source_id, statut_verification, 1 AS ordre
FROM fr
UNION ALL
SELECT '2024-2030', 'Enveloppe cumulee d''ici 2030 (socle + rallonge)', sum(md_eur),
       max(date_coupure), string_agg(DISTINCT source_id, ' + '),
       CASE WHEN bool_and(statut_verification = 'verified') THEN 'verified' ELSE 'to_verify' END, 2
FROM fr
HAVING count(DISTINCT devise) = 1 AND max(devise) = 'EUR'
   AND count(DISTINCT unite)  = 1 AND max(unite)  = 'Md'
   AND count(*) = 2
ORDER BY ordre, periode;

-- @name: q_i3_actors
-- Indicateur 3 : répartition des acteurs par pays et par catégorie.
-- Sur les FICHIERS ORIGINAUX, le libellé hybride 'France/Allemagne' est conservé tel quel (anomalie A-ACT-01) :
-- il n'est ni éclaté ni réaffecté, pour ne pas compter l'acteur deux fois.
-- Sur les COPIES CORRIGÉES (corrige/), l'arbitrage est appliqué : The Exploration Company est comptée en
-- Allemagne (pays) et la France figure dans pays_secondaire. RÈGLE : tous les comptages par pays
-- s'appuient uniquement sur la colonne pays ; pays_secondaire n'est jamais comptée (voir verify_corrige.sql).
SELECT pays,
       count(*) FILTER (WHERE categorie = 'Public_Militaire')     AS public_militaire,
       count(*) FILTER (WHERE categorie = 'Prime')                AS prime,
       count(*) FILTER (WHERE categorie = 'NewSpace')             AS newspace,
       count(*)                                                   AS total,
       count(*) FILTER (WHERE statut_verification = 'verified')   AS verifies
FROM actors
GROUP BY pays
ORDER BY total DESC, pays;

-- @name: q_i4_matrix
-- Indicateur 4 : matrice de couverture des 5 vecteurs de contre-espace (taxonomie SWF 2026) par pays.
-- Périmètre : les 5 pays du module (Inde et Monde exclus).
-- Couverture d'une case :
--   'verifie'     au moins une ligne documentée (capacite <> A_VERIFIER) au statut verified
--   'a_verifier'  au moins une ligne documentée, aucune verified
--   'vide'        seulement des lignes gabarit A_VERIFIER
-- Une ligne documentée n'est pas forcément une capacité : voir la colonne lignes_non_capacite
-- (renoncement, intérêt, projet, doctrine) et les anomalies A-CS-01 à A-CS-04.
WITH c AS (
  SELECT *,
         capacite_ou_evenement <> 'A_VERIFIER' AS documentee,
         regexp_matches(lower(capacite_ou_evenement),
                        'renoncement|interet pour|prevu|envisage|doctrine|preoccupation')
           OR coalesce(try_cast(annee AS INTEGER) > 2026, false)                    AS non_capacite
  FROM counter
  WHERE pays IN ('Etats-Unis', 'Chine', 'Russie', 'France', 'Allemagne')
)
SELECT pays, vecteur_swf,
       count(*)                                                         AS lignes,
       count(*) FILTER (WHERE documentee)                               AS lignes_documentees,
       count(*) FILTER (WHERE documentee AND statut_verification = 'verified') AS lignes_verifiees,
       count(*) FILTER (WHERE documentee AND non_capacite)              AS lignes_non_capacite,
       CASE WHEN count(*) FILTER (WHERE documentee AND statut_verification = 'verified') > 0 THEN 'verifie'
            WHEN count(*) FILTER (WHERE documentee) > 0                                     THEN 'a_verifier'
            ELSE 'vide' END                                             AS couverture
FROM c
GROUP BY pays, vecteur_swf
ORDER BY pays, vecteur_swf;
