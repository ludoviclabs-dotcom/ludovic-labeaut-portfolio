---
numero: 4
slug: regulation-prudentiel-comptabilite
titre: "Mesurer la solidité d'un assureur : Solvabilité II, RBC et IFRS 17"
chapo: "Un assureur n'est pas une banque : son risque principal est au passif, dans des engagements qui courent sur des décennies. Trois grilles le mesurent, et elles ne disent pas la même chose. Savoir les lire, c'est éviter les comparaisons trompeuses."
temps_lecture: 9
millesime: 2025
objectifs:
  - "Lire un bilan prudentiel et un ratio de couverture du SCR"
  - "Comprendre pourquoi un ratio RBC américain ne se compare pas à un ratio Solvabilité II"
  - "Savoir ce que protègent les fonds de garantie et la provision pour participation aux bénéfices"
---

## 4.1 Qui supervise qui

En France, l'[[acpr|Autorité de contrôle prudentiel et de résolution]], adossée à la Banque de France, agrée les organismes d'assurance, contrôle leur solvabilité et leurs pratiques commerciales, et peut prendre des mesures de résolution. L'AMF intervient sur l'information financière et sur les supports d'investissement des contrats en unités de compte.

Au niveau européen, l'[[eiopa|EIOPA]] rédige les normes techniques de Solvabilité II, coordonne les superviseurs nationaux et publie des analyses de risques. Elle ne supervise pas directement les assureurs.

Les homologues de l'ACPR sont la BaFin en Allemagne et la DNB aux Pays-Bas, où l'AFM contrôle les pratiques commerciales. Les États-Unis fonctionnent autrement : la supervision relève de chaque État, et la [[naic|NAIC]], qui réunit les commissaires des États, élabore les standards communs. Le Federal Insurance Office, rattaché au Trésor, observe le secteur sans pouvoir de supervision directe.

<Visuel id="a4-cartographie-regulateurs" titre="Qui supervise qui : France, Allemagne, Pays-Bas, États-Unis" />

## 4.2 Solvabilité II

### Trois piliers

[[solvabilite-ii|Solvabilité II]], en vigueur depuis 2016, organise le contrôle en trois piliers :

- **Pilier 1, exigences quantitatives** : un bilan en valeur économique, des provisions techniques calculées selon des règles communes, deux niveaux de capital requis.
- **Pilier 2, gouvernance** : quatre fonctions clés (gestion des risques, conformité, audit interne, actuariat) et l'[[orsa|ORSA]], évaluation par l'assureur de ses propres besoins de capital.
- **Pilier 3, transparence** : reporting détaillé au superviseur et publication d'un rapport public annuel, le [[sfcr|SFCR]].

### Le bilan prudentiel

Le [[bilan-prudentiel|bilan prudentiel]] évalue actifs et passifs à leur valeur économique. Les actifs sont pris en valeur de marché. Au passif, les provisions techniques se composent de deux éléments :

- le [[best-estimate|Best Estimate]], valeur actuelle probable de tous les flux futurs dus aux assurés, actualisée avec une courbe de taux fixée par l'EIOPA ;
- la [[marge-risque|marge de risque]], supplément qu'exigerait un repreneur pour porter ces engagements.

Les [[fonds-propres-eligibles|fonds propres éligibles]] sont le solde. Ils sont classés en trois niveaux selon leur qualité ; le [[tier1|Tier 1]], le plus solide, en représente la grande majorité dans tous les pays européens (part médiane de {{eu.prudentiel.tier1_median}} % au troisième trimestre 2025).

Fin 2025, le bilan prudentiel agrégé des organismes d'assurance français atteint {{fr.prudentiel.total_bilan}} milliards d'euros.

<Visuel id="a4-bilan-compare" titre="Du bilan comptable au bilan prudentiel" />

### SCR et MCR

Le [[scr|capital de solvabilité requis]] (SCR) correspond aux pertes qu'un assureur ne devrait subir, en moyenne, qu'une année sur deux cents. Techniquement, c'est une valeur en risque à 99,5 % à horizon d'un an. Il se calcule par la [[formule-standard|formule standard]], qui agrège des modules de risques (marché, souscription, contrepartie, opérationnel) avec des coefficients de corrélation, ou par un modèle interne approuvé par le superviseur.

Le [[mcr|minimum de capital requis]] (MCR) est un plancher plus bas. Sous ce seuil, le superviseur peut retirer l'agrément.

Le ratio de couverture rapporte les fonds propres éligibles au SCR. Fin 2025, il atteint {{fr.prudentiel.scr_ratio}} % pour le marché français, contre {{fr.prudentiel.scr_ratio_2015}} % en 2015, première année du régime. Il diffère selon les métiers :

- organismes non-vie : {{fr.prudentiel.scr_ratio_non_vie}} % ;
- organismes vie et mixtes hors bancassureurs : {{fr.prudentiel.scr_ratio_vie_mixtes}} % ;
- bancassureurs : {{fr.prudentiel.scr_ratio_bancassureurs}} %.

À l'échelle européenne, le ratio médian atteint {{eu.prudentiel.scr_median_vie}} % pour les assureurs vie et {{eu.prudentiel.scr_median_non_vie}} % pour les assureurs non-vie au troisième trimestre 2025.

### Ce que le ratio ne dit pas

Un ratio de {{fr.prudentiel.scr_ratio}} % signifie que les fonds propres éligibles représentent deux fois et demie le capital requis. Il ne signifie pas que l'assureur résisterait à n'importe quel choc deux fois et demie plus fort que le scénario bicentenaire. Trois réserves s'imposent.

1. **Les mesures de long terme.** Les ratios publiés intègrent la [[correction-volatilite|correction pour volatilité]] et, pour certains organismes, la mesure transitoire sur les provisions techniques. Sans elles, les ratios seraient plus bas.
2. **La sensibilité aux taux.** Les engagements d'assurance-vie sont longs ; une variation des taux modifie à la fois l'actif et le passif, et le ratio peut bouger fortement.
3. **La liquidité.** Le ratio mesure une solvabilité, pas une capacité à payer immédiatement une vague de rachats.

<Visuel id="a4-simulateur-stress" titre="Simulateur : un bilan Solvabilité II sous stress" />

Le simulateur part d'un bilan normalisé, calé sur le ratio publié de {{fr.prudentiel.scr_ratio}} %. Les curseurs appliquent trois chocs : une hausse des taux, une baisse des actions et une catastrophe naturelle majeure ; un bouton applique le choc combiné, qui n'est pas la simple somme des trois. Les sensibilités sont des paramètres pédagogiques, pas des résultats publiés par l'ACPR. Le simulateur ne modélise ni choc immobilier ni le minimum de capital requis.

Le cadre lui-même évolue. La directive (UE) 2025/2 du 27 novembre 2024, entrée en vigueur le 28 janvier 2025, révise Solvabilité II : proportionnalité, qualité de la supervision, reporting, mesures de long terme, outils macroprudentiels, risques de durabilité, supervision des groupes et des activités transfrontières.

## 4.3 Le RBC américain : une autre philosophie

Le [[rbc|Risk-Based Capital]] américain ne part pas d'un bilan en valeur de marché. Il s'appuie sur la [[statutory|comptabilité statutaire]], prudente, où les obligations sont en général inscrites au coût amorti. Le capital requis est calculé par facteurs appliqués aux actifs, aux primes et aux provisions.

Le ratio se lit par rapport à une base, l'[[acl|Authorized Control Level]]. Le capital ajusté total est exprimé en pourcentage de l'ACL, et les seuils d'intervention aussi :

- au-dessus de {{us.rbc.seuil_sans_intervention}} % de l'ACL, aucune intervention ;
- entre {{us.rbc.seuil_intervention}} % et {{us.rbc.seuil_sans_intervention}} %, un test de tendance peut déclencher une action ;
- sous {{us.rbc.seuil_intervention}} % (Company Action Level), l'assureur doit présenter un plan de redressement ;
- sous {{us.rbc.seuil_regulatory_action}} % (Regulatory Action Level), le régulateur peut imposer des mesures correctrices ;
- sous {{us.rbc.seuil_authorized_control}} % (Authorized Control Level), il peut placer la société sous son contrôle ;
- sous {{us.rbc.seuil_prise_controle}} % (Mandatory Control Level), il doit le faire.

Pour les assureurs vie, le ratio agrégé atteint {{us.rbc.ratio_agrege_vie}} % de l'ACL fin 2025. Seules {{us.rbc.societes_niveaux_action}} sociétés se trouvent à un niveau d'action réglementaire.

<Visuel id="a4-echelle-rbc" titre="L'échelle des seuils RBC" />

### Pourquoi on ne compare pas {{us.rbc.ratio_agrege_vie}} % et {{fr.prudentiel.scr_ratio}} %

Il est tentant de conclure que les assureurs vie américains sont trois fois mieux capitalisés que les français. Ce serait une erreur. Le dénominateur RBC n'est pas calibré sur un choc bicentenaire et il n'utilise pas la même comptabilité ; les seuils sont d'ailleurs exprimés sur une base différente. Seules les évolutions d'un même ratio dans le temps, ou la distance de chaque ratio à son propre seuil, ont un sens. L'article 6 reprend cette comparaison avec prudence.

## 4.4 Les filets de sécurité

### Les fonds de garantie

Si un assureur de personnes fait défaut, le [[fgap|Fonds de garantie des assurances de personnes]] indemnise les assurés dans la limite de {{fr.garantie.fgap_plafond}} euros par assuré et par assureur, toutes garanties confondues, ou {{fr.garantie.fgap_plafond_rentes}} euros pour les rentes d'invalidité et les rentes issues de contrats décès. Le fonds paritaire de garantie joue le même rôle pour les institutions de prévoyance.

Le [[fgao|FGAO]] intervient, lui, en cas de retrait d'agrément d'un assureur de dommages, pour les sinistres de responsabilité civile automobile et d'assurance dommages-ouvrage. Il indemnise par ailleurs les victimes d'accidents causés par des personnes non assurées ou non identifiées, une mission distincte de la garantie contre la défaillance.

### La provision pour participation aux bénéfices

La [[ppb|provision pour participation aux bénéfices]] est un amortisseur propre à l'assurance-vie française. Les assureurs y mettent en réserve une partie des bénéfices dus aux épargnants, qu'ils doivent redistribuer dans un délai fixé par la réglementation. Fin 2025, elle atteint {{fr.vie.ppb}} milliards d'euros, soit environ {{fr.vie.ppb_ratio_euros}} % des encours en euros. Elle permet de soutenir les taux servis quand les marchés se retournent, et donc de limiter les rachats.

### Les pouvoirs de l'ACPR

Le pouvoir le plus spectaculaire n'appartient pas à l'ACPR seule. L'article L.631-2-1 du Code monétaire et financier permet au Haut Conseil de stabilité financière, pour prévenir une « menace grave et caractérisée » pour la stabilité du système financier, de « limiter temporairement » le paiement des valeurs de rachat des contrats d'assurance-vie, après avis de l'ACPR. La mesure vaut trois mois au plus, renouvelables, sans pouvoir dépasser six mois consécutifs.

### Le contrepoint allemand : la ZZR

L'Allemagne a choisi une autre voie pour gérer les taux garantis élevés accordés dans le passé. Depuis 2011, la [[zzr|Zinszusatzreserve]] oblige les assureurs-vie à constituer une réserve supplémentaire quand les taux de marché passent sous les taux garantis. Elle a absorbé une large part des résultats pendant les années de taux bas, avant d'être progressivement libérée avec la remontée des taux.

## 4.5 IFRS 17 : relire le résultat

Depuis 2023, les groupes cotés appliquent [[ifrs17|IFRS 17]] à leurs comptes consolidés. La norme répond à une critique ancienne : les comptes d'assurance étaient illisibles et incomparables d'un pays à l'autre.

IFRS 17 regroupe les contrats par portefeuilles et par année de souscription, puis évalue chaque groupe par trois blocs : la valeur actuelle des flux futurs, un ajustement pour risque non financier et la [[csm|marge sur services contractuels]]. La CSM est le profit attendu, non encore gagné ; elle est reconnue au résultat au fil de la durée du service rendu. Une perte attendue, en revanche, est constatée immédiatement.

Deux variantes adaptent le modèle : la VFA pour les contrats d'épargne avec participation, la PAA, simplifiée, pour les contrats courts ([[vfa-paa|voir la note]]).

<Visuel id="a4-deroule-csm" titre="Comment la CSM se libère année après année" />

IFRS 17 et Solvabilité II partagent une logique de valeur actuelle des flux, mais diffèrent sur l'objet : Solvabilité II mesure ce qu'il faut pour survivre à un choc ; IFRS 17 mesure le profit d'une période. La marge de risque prudentielle et l'ajustement pour risque IFRS 17 ne se calculent pas de la même façon, et la CSM n'a pas d'équivalent prudentiel : sous Solvabilité II, les profits futurs attendus ne sont pas différés mais figurent directement dans les fonds propres.

---

**Pour aller plus loin.** L'article 3 montre comment la réassurance réduit le SCR. L'article 5 suit la PPB et les rachats au fil des cycles de taux. L'article 6 compare les ratios des trois pays.
