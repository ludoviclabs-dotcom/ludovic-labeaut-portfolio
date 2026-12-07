-- Contrôles de non-régression sur les copies corrigées (docs/audit-espace/corrige/) et sur le patch documentaire
-- (docs/audit-espace/patch/fichiers/). {DIR} est remplacé par le dossier passé à verify_corrige.py.
-- Exécution : python -I docs/audit-espace/verify_corrige.py [dossier] [--registre sources_registry.json]
--             (code de sortie 1 si un contrôle est KO ; dossier par défaut : corrige)
-- Chemins relatifs à docs/audit-espace/. Statuts : OK, KO (bloquant), INFO (à lire, non bloquant).
-- Les blocs « controles_patch » et « acteurs_publies » ne s'exécutent que si actors contient la colonne publier_v1 ;
-- le bloc « controles_registre » que si --registre est fourni.
-- Règle de comptage : tous les comptages par pays s'appuient uniquement sur la colonne `pays`
-- (pays_secondaire est une information d'affichage, jamais comptée : sinon double comptage).

-- nullstr : sans lui, DuckDB lit les champs vides comme NULL et les tests `= ''` ou `<> ''` passent à vide.
CREATE OR REPLACE VIEW economy AS SELECT * FROM read_csv('{DIR}/economy_metrics.csv',      all_varchar = true, header = true, nullstr = '<NULL>');
CREATE OR REPLACE VIEW actors  AS SELECT * FROM read_csv('{DIR}/actors_5countries.csv',    all_varchar = true, header = true, nullstr = '<NULL>');
CREATE OR REPLACE VIEW counter AS SELECT * FROM read_csv('{DIR}/counterspace_matrix.csv',  all_varchar = true, header = true, nullstr = '<NULL>');
CREATE OR REPLACE VIEW layers  AS SELECT * FROM read_csv('{DIR}/layers_orbits.csv',        all_varchar = true, header = true, nullstr = '<NULL>');
CREATE OR REPLACE VIEW journal AS SELECT * FROM read_csv('{DIR}/corrections_appliquees.csv', all_varchar = true, header = true, nullstr = '<NULL>');

-- @name: controles
WITH checks(controle, attendu, obtenu, niveau) AS (
  -- 1. valeurs numériques ------------------------------------------------------------------
  SELECT 'economy.valeur non numérique', '0',
         CAST((SELECT count(*) FROM economy WHERE try_cast(valeur AS DOUBLE) IS NULL) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'economy.valeur_md non numérique (hors unité %)', '0',
         CAST((SELECT count(*) FROM economy WHERE unite <> '%' AND try_cast(valeur_md AS DOUBLE) IS NULL) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'economy.valeur_md renseignée pour une unité %', '0',
         CAST((SELECT count(*) FROM economy WHERE unite = '%' AND valeur_md <> '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'economy.valeur_md incohérente avec valeur et unité (M/1000, Md)', '0',
         CAST((SELECT count(*) FROM economy
               WHERE unite IN ('M','Md')
                 AND abs(try_cast(valeur_md AS DOUBLE) - CASE unite WHEN 'M' THEN try_cast(valeur AS DOUBLE) / 1000 ELSE try_cast(valeur AS DOUBLE) END) > 1e-6) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'economy.devise vide sur une ligne en M ou Md', '0',
         CAST((SELECT count(*) FROM economy WHERE unite IN ('M','Md') AND devise = '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'layers.altitude_min_km non numérique', '0',
         CAST((SELECT count(*) FROM layers WHERE altitude_min_km <> '' AND try_cast(altitude_min_km AS INTEGER) IS NULL) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'layers.altitude_max_km non numérique', '0',
         CAST((SELECT count(*) FROM layers WHERE altitude_max_km <> '' AND try_cast(altitude_max_km AS INTEGER) IS NULL) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'layers.min > max', '0',
         CAST((SELECT count(*) FROM layers WHERE try_cast(altitude_min_km AS INTEGER) > try_cast(altitude_max_km AS INTEGER)) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'layers.borne_max_ouverte sans altitude_max vide', '0',
         CAST((SELECT count(*) FROM layers WHERE borne_max_ouverte = 'True' AND altitude_max_km <> '') AS VARCHAR), 'bloquant'
  -- 2. A_VERIFIER ---------------------------------------------------------------------------
  UNION ALL SELECT 'A_VERIFIER isolé (cellule entière) : economy', '0',
         CAST((SELECT count(*) FROM economy t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%:"A_VERIFIER"%') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'A_VERIFIER isolé (cellule entière) : actors', '0',
         CAST((SELECT count(*) FROM actors t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%:"A_VERIFIER"%') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'A_VERIFIER isolé (cellule entière) : counter', '0',
         CAST((SELECT count(*) FROM counter t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%:"A_VERIFIER"%') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'A_VERIFIER isolé (cellule entière) : layers', '0',
         CAST((SELECT count(*) FROM layers t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%:"A_VERIFIER"%') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'mentions A_VERIFIER dans du texte libre (4 fichiers)', '0 visé',
         CAST((SELECT count(*) FROM layers t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%')
            + (SELECT count(*) FROM actors t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%')
            + (SELECT count(*) FROM counter t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%')
            + (SELECT count(*) FROM economy t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%') AS VARCHAR), 'info'
  -- 3. arbitrages et règles de comptage -----------------------------------------------------
  UNION ALL SELECT 'actors : nombre de pays distincts dans pays', '5',
         CAST((SELECT count(DISTINCT pays) FROM actors) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : libellé composé dans pays (contient "/")', '0',
         CAST((SELECT count(*) FROM actors WHERE pays LIKE '%/%') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : pays_secondaire renseigné hors The Exploration Company', '0',
         CAST((SELECT count(*) FROM actors WHERE pays_secondaire <> '' AND nom_acteur <> 'The Exploration Company') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : The Exploration Company = Allemagne / France', 'Allemagne/France',
         coalesce((SELECT string_agg(pays || '/' || pays_secondaire, '') FROM actors WHERE nom_acteur = 'The Exploration Company'), 'absent'), 'bloquant'
  UNION ALL SELECT 'actors : CMSA sous_categorie', 'Militaire',
         coalesce((SELECT string_agg(sous_categorie, '') FROM actors WHERE nom_acteur = 'CMSA'), 'absent'), 'bloquant'
  UNION ALL SELECT 'actors : Public_Militaire sans sous_categorie', '0',
         CAST((SELECT count(*) FROM actors WHERE categorie = 'Public_Militaire' AND sous_categorie = '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : somme des comptages par pays = nombre de lignes', 'égal',
         CASE WHEN (SELECT sum(n) FROM (SELECT count(*) n FROM actors GROUP BY pays)) = (SELECT count(*) FROM actors) THEN 'égal' ELSE 'écart' END, 'bloquant'
  UNION ALL SELECT 'actors : doublons de nom_acteur', '0',
         CAST((SELECT count(*) - count(DISTINCT nom_acteur) FROM actors) AS VARCHAR), 'bloquant'
  -- 4. traçabilité --------------------------------------------------------------------------
  UNION ALL SELECT 'ligne_source dupliquée (economy)', '0',
         CAST((SELECT count(*) FILTER (WHERE ligne_source <> '') - count(DISTINCT ligne_source) FILTER (WHERE ligne_source <> '') FROM economy) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'ligne_source dupliquée (actors)', '0',
         CAST((SELECT count(*) FILTER (WHERE ligne_source <> '') - count(DISTINCT ligne_source) FILTER (WHERE ligne_source <> '') FROM actors) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'ligne_source dupliquée (counter)', '0',
         CAST((SELECT count(*) FILTER (WHERE ligne_source <> '') - count(DISTINCT ligne_source) FILTER (WHERE ligne_source <> '') FROM counter) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'ligne_source dupliquée (layers)', '0',
         CAST((SELECT count(*) FILTER (WHERE ligne_source <> '') - count(DISTINCT ligne_source) FILTER (WHERE ligne_source <> '') FROM layers) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'journal : entrées pour les arbitrages A-ACT-01 et A-ACT-02', '3',
         CAST((SELECT count(*) FROM journal WHERE anomalie IN ('A-ACT-01', 'A-ACT-02')) AS VARCHAR), 'bloquant'
  -- 5. matrice contre-espace ----------------------------------------------------------------
  UNION ALL SELECT 'counter : couples pays × vecteur présents', '25',
         CAST((SELECT count(*) FROM (SELECT DISTINCT pays, vecteur_swf FROM counter)) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'counter : id dupliqué ou vide', '0',
         CAST((SELECT count(*) - count(DISTINCT id) + count(*) FILTER (WHERE id = '') FROM counter) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'counter : statut_capacite hors vocabulaire', '0',
         CAST((SELECT count(*) FROM counter WHERE statut_capacite NOT IN
               ('documentee','planifiee','interet','doctrine','preoccupation','engagement','non_renseigne')) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'counter : engagement avec type_effet <> Sans_objet', '0',
         CAST((SELECT count(*) FROM counter WHERE statut_capacite = 'engagement' AND type_effet <> 'Sans_objet') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'counter : ligne non_renseigne avec année ou capacité renseignée', '0',
         CAST((SELECT count(*) FROM counter WHERE statut_capacite = 'non_renseigne' AND (annee <> '' OR capacite_ou_evenement <> '')) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'counter : pays hors des 5 pays', '0',
         CAST((SELECT count(*) FROM counter WHERE pays NOT IN ('Etats-Unis','Chine','Russie','France','Allemagne')) AS VARCHAR), 'bloquant'
  -- 6. volumes verified / to_verify (information) -------------------------------------------
  UNION ALL SELECT 'economy : verified / to_verify', 'info',
         (SELECT count(*) FILTER (WHERE statut_verification = 'verified') || ' / ' || count(*) FILTER (WHERE statut_verification = 'to_verify') FROM economy), 'info'
  UNION ALL SELECT 'actors : verified / to_verify', 'info',
         (SELECT count(*) FILTER (WHERE statut_verification = 'verified') || ' / ' || count(*) FILTER (WHERE statut_verification = 'to_verify') FROM actors), 'info'
  UNION ALL SELECT 'counter : verified / to_verify', 'info',
         (SELECT count(*) FILTER (WHERE statut_verification = 'verified') || ' / ' || count(*) FILTER (WHERE statut_verification = 'to_verify') FROM counter), 'info'
  UNION ALL SELECT 'layers : verified / to_verify', 'info',
         (SELECT count(*) FILTER (WHERE statut_verification = 'verified') || ' / ' || count(*) FILTER (WHERE statut_verification = 'to_verify') FROM layers), 'info'
  UNION ALL SELECT 'statut_verification hors vocabulaire (4 fichiers)', '0',
         CAST((SELECT count(*) FROM economy WHERE statut_verification NOT IN ('verified','to_verify'))
            + (SELECT count(*) FROM actors  WHERE statut_verification NOT IN ('verified','to_verify'))
            + (SELECT count(*) FROM counter WHERE statut_verification NOT IN ('verified','to_verify'))
            + (SELECT count(*) FROM layers  WHERE statut_verification NOT IN ('verified','to_verify')) AS VARCHAR), 'bloquant'
)
SELECT controle, attendu, obtenu,
       CASE WHEN niveau = 'info' THEN 'INFO'
            WHEN attendu = obtenu THEN 'OK' ELSE 'KO' END AS statut
FROM checks;

-- @name: acteurs_par_pays
-- Comptage par pays et par catégorie, sur la seule colonne `pays`.
SELECT pays,
       count(*) FILTER (WHERE categorie = 'Public_Militaire') AS public_militaire,
       count(*) FILTER (WHERE categorie = 'Prime')            AS prime,
       count(*) FILTER (WHERE categorie = 'NewSpace')         AS newspace,
       count(*)                                               AS total,
       count(*) FILTER (WHERE statut_verification = 'verified') AS verifies
FROM actors GROUP BY pays ORDER BY total DESC, pays;

-- @name: matrice_contre_espace
-- Lecture de la matrice via statut_capacite. Une case est « capacité documentée » seulement si
-- au moins une ligne a le statut 'documentee' ; engagement, intérêt, doctrine, préoccupation et
-- planification ne sont pas des capacités démontrées. 'non_renseigne' n'est pas « aucune capacité ».
SELECT pays, vecteur_swf,
       count(*) FILTER (WHERE statut_capacite = 'documentee')     AS documentee,
       count(*) FILTER (WHERE statut_capacite = 'planifiee')      AS planifiee,
       count(*) FILTER (WHERE statut_capacite IN ('interet','doctrine','preoccupation','engagement')) AS hors_capacite,
       count(*) FILTER (WHERE statut_capacite = 'non_renseigne')  AS non_renseigne,
       count(*) FILTER (WHERE statut_verification = 'verified' AND statut_capacite <> 'non_renseigne') AS verifiees,
       CASE WHEN count(*) FILTER (WHERE statut_capacite = 'documentee' AND statut_verification = 'verified') > 0 THEN 'capacite_verifiee'
            WHEN count(*) FILTER (WHERE statut_capacite = 'documentee') > 0                                      THEN 'capacite_a_verifier'
            WHEN count(*) FILTER (WHERE statut_capacite IN ('planifiee','interet','doctrine','preoccupation','engagement')) > 0 THEN 'hors_capacite_demontree'
            ELSE 'non_renseigne' END AS lecture
FROM counter GROUP BY pays, vecteur_swf ORDER BY pays, vecteur_swf;

-- @name: controles_patch
-- Contrôles propres au patch documentaire (colonne publier_v1, lignes ajoutées, DEW, règle verified).
WITH checks(controle, attendu, obtenu, niveau) AS (
  SELECT 'actors : publier_v1 hors vocabulaire (true/false)', '0',
         CAST((SELECT count(*) FROM actors WHERE publier_v1 NOT IN ('true','false')) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : publier_v1 = true sans statut verified', '0',
         CAST((SELECT count(*) FROM actors WHERE publier_v1 = 'true' AND statut_verification <> 'verified') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : publier_v1 = true sans source_id', '0',
         CAST((SELECT count(*) FROM actors WHERE publier_v1 = 'true' AND source_id = '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : publier_v1 = true avec incertitude_texte ou A_VERIFIER', '0',
         CAST((SELECT count(*) FROM actors WHERE publier_v1 = 'true' AND (incertitude_texte = 'True' OR CAST(to_json(actors) AS VARCHAR) LIKE '%A_VERIFIER%')) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : lignes verified sans source_id', '0',
         CAST((SELECT count(*) FROM actors WHERE statut_verification = 'verified' AND source_id = '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : publier_v1 = true, minimum par pays (V1 visée : 6 à 7)', 'info',
         CAST((SELECT min(n) FROM (SELECT count(*) FILTER (WHERE publier_v1 = 'true') n FROM actors GROUP BY pays)) AS VARCHAR), 'info'
  UNION ALL SELECT 'actors : ligne_source (clé technique, indépendante du libellé) vide', '0',
         CAST((SELECT count(*) FROM actors WHERE ligne_source = '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'actors : groupe_parent des lignes 40 et 56 (Airbus Defence and Space SAS / GmbH)', 'Airbus',
         coalesce((SELECT CASE WHEN count(DISTINCT groupe_parent) = 1 AND count(*) = 2 THEN min(groupe_parent) ELSE 'écart' END
                   FROM actors WHERE ligne_source IN ('40', '56')), 'absent'), 'bloquant'
  UNION ALL SELECT 'counter : vecteur de CS-15 (arbitrage : taxonomie SWF 2026)', 'DEW',
         coalesce((SELECT string_agg(vecteur_swf, '') FROM counter WHERE id = 'CS-15'), 'absent'), 'bloquant'
  UNION ALL SELECT 'counter : CS-12 statut / effet (arbitrage)', 'documentee/Dual',
         coalesce((SELECT string_agg(statut_capacite || '/' || type_effet, '') FROM counter WHERE id = 'CS-12'), 'absent'), 'bloquant'
  UNION ALL SELECT 'economy / counter / layers : lignes verified sans source_id', '0',
         CAST((SELECT count(*) FROM economy WHERE statut_verification = 'verified' AND source_id = '')
            + (SELECT count(*) FROM counter WHERE statut_verification = 'verified' AND source_id = '')
            + (SELECT count(*) FROM layers  WHERE statut_verification = 'verified' AND source_id = '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'mentions A_VERIFIER dans le texte libre (4 fichiers)', '0',
         CAST((SELECT count(*) FROM layers t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%')
            + (SELECT count(*) FROM actors t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%')
            + (SELECT count(*) FROM counter t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%')
            + (SELECT count(*) FROM economy t WHERE CAST(to_json(t) AS VARCHAR) LIKE '%A_VERIFIER%') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'lignes sans ligne_source = lignes ajoutées au journal', 'égal',
         CASE WHEN (SELECT count(*) FROM economy WHERE ligne_source = '') + (SELECT count(*) FROM counter WHERE ligne_source = '')
                   + (SELECT count(*) FROM actors WHERE ligne_source = '') + (SELECT count(*) FROM layers WHERE ligne_source = '')
                 = (SELECT count(*) FROM journal WHERE colonne = '(ligne ajoutée)') THEN 'égal' ELSE 'écart' END, 'bloquant'
  UNION ALL SELECT 'counter : DEW renseignée (hors non_renseigne) pour les 5 pays', '5',
         CAST((SELECT count(DISTINCT pays) FROM counter WHERE vecteur_swf = 'DEW' AND statut_capacite <> 'non_renseigne') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'counter : DEW de la Chine, des États-Unis et de la Russie, ligne sans année', '0',
         CAST((SELECT count(*) FROM counter WHERE vecteur_swf = 'DEW' AND pays IN ('Chine','Etats-Unis','Russie') AND statut_capacite <> 'non_renseigne' AND annee = '') AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'counter : DEW documentee sans type_effet', '0',
         CAST((SELECT count(*) FROM counter WHERE vecteur_swf = 'DEW' AND statut_capacite = 'documentee' AND type_effet = '') AS VARCHAR), 'info'
  UNION ALL SELECT 'economy : USSF FY2026 voté (valeur_md)', '32.0',
         coalesce((SELECT string_agg(valeur_md, '') FROM economy WHERE indicateur LIKE 'USSF%' AND valeur = '32.0' AND perimetre_inclus LIKE '%26,1 base%'), 'absent'), 'bloquant'
)
SELECT controle, attendu, obtenu,
       CASE WHEN niveau = 'info' THEN 'INFO'
            WHEN attendu = obtenu THEN 'OK' ELSE 'KO' END AS statut
FROM checks;

-- @name: acteurs_publies
-- Acteurs publiables en V1 (publier_v1 = true), par pays et catégorie, sur la seule colonne `pays`.
-- ATTENTION : la V1 est une sélection sourcée (au plus 7 acteurs par pays, choisis par l'éditeur), pas un échantillon
-- de la population : ces comptages ne doivent pas être lus comme une distribution des acteurs spatiaux par pays.
SELECT pays,
       count(*) FILTER (WHERE publier_v1 = 'true')                                       AS publies_v1,
       count(*) FILTER (WHERE publier_v1 = 'true' AND categorie = 'Public_Militaire')    AS public_militaire,
       count(*) FILTER (WHERE publier_v1 = 'true' AND categorie = 'Prime')               AS prime,
       count(*) FILTER (WHERE publier_v1 = 'true' AND categorie = 'NewSpace')            AS newspace,
       count(*) FILTER (WHERE publier_v1 = 'false' AND statut_verification = 'to_verify' AND source_id <> '') AS masques_a_confirmer,
       count(*) FILTER (WHERE publier_v1 = 'false' AND source_id = '')                   AS masques_non_sources,
       count(*)                                                                          AS total
FROM actors GROUP BY pays ORDER BY pays;

-- @name: controles_registre
-- Cohérence avec le registre des sources (existant + ajouts du patch), table `registre` fournie par verify_corrige.py.
WITH cites AS (
  SELECT 'economy' AS fichier, ligne_source, id_source, statut_verification FROM (
    SELECT ligne_source, statut_verification, unnest(string_split(source_id, ';')) AS id_source FROM economy WHERE source_id <> '')
  UNION ALL SELECT 'actors', ligne_source, id_source, statut_verification FROM (
    SELECT ligne_source, statut_verification, unnest(string_split(source_id, ';')) AS id_source FROM actors WHERE source_id <> '')
  UNION ALL SELECT 'counter', coalesce(nullif(ligne_source, ''), id), id_source, statut_verification FROM (
    SELECT ligne_source, id, statut_verification, unnest(string_split(source_id, ';')) AS id_source FROM counter WHERE source_id <> '')
  UNION ALL SELECT 'layers', ligne_source, id_source, statut_verification FROM (
    SELECT ligne_source, statut_verification, unnest(string_split(source_id, ';')) AS id_source FROM layers WHERE source_id <> '')
), checks(controle, attendu, obtenu, niveau) AS (
  SELECT 'source_id cités absents du registre', '0',
         CAST((SELECT count(*) FROM cites c WHERE NOT EXISTS (SELECT 1 FROM registre r WHERE r.source_id = c.id_source)) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'lignes verified citant une source non verified au registre', '0',
         CAST((SELECT count(*) FROM (SELECT DISTINCT fichier, ligne_source FROM cites c
               WHERE statut_verification = 'verified'
                 AND EXISTS (SELECT 1 FROM registre r WHERE r.source_id = c.id_source AND r.statut <> 'verified'))) AS VARCHAR), 'bloquant'
  UNION ALL SELECT 'sources du registre citées par aucune ligne (ajouts du patch)', 'info',
         CAST((SELECT count(*) FROM registre r WHERE r.ajout AND NOT EXISTS (SELECT 1 FROM cites c WHERE c.id_source = r.source_id)) AS VARCHAR), 'info'
)
SELECT controle, attendu, obtenu,
       CASE WHEN niveau = 'info' THEN 'INFO'
            WHEN attendu = obtenu THEN 'OK' ELSE 'KO' END AS statut
FROM checks;
