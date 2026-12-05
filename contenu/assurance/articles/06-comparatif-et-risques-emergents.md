---
numero: 6
slug: comparatif-et-risques-emergents
titre: "France, Allemagne, États-Unis : trois marchés, trois modèles, des risques qui montent"
chapo: "Les marchés français, allemand et américain n'assurent pas les mêmes choses, ne placent pas l'argent de la même façon et ne mesurent pas leur solidité avec les mêmes règles. Le climat, les taux, le cyber et le crédit privé les mettent à l'épreuve chacun à sa manière."
temps_lecture: 7
millesime: 2025
objectifs:
  - "Comparer trois marchés en évitant les pièges de périmètre"
  - "Comprendre ce que révèlent les allocations d'actifs de chaque pays"
  - "Situer les principaux risques émergents et leur intensité selon le pays"
---

> **Avertissement de lecture.** Les chiffres des trois pays proviennent de sources nationales différentes (France Assureurs et ACPR, GDV d'après la BaFin, NAIC et Trésor américain), avec des périmètres, des devises et parfois des millésimes différents. Le tableau comparatif signale chaque écart. Les chiffres allemands de cotisations et de placements portent sur 2024, les données 2025 consolidées n'étant pas encore disponibles sur source primaire.

## 6.1 Tailles de marché

**Les États-Unis** forment de loin le premier marché mondial. Selon le Federal Insurance Office, ils représentent {{us.marche.part_mondiale}} % des primes mondiales, estimées à près de {{monde.primes_total}} milliards de dollars, santé comprise. Hors assureurs santé et hors dépôts, les primes directes vie et dommages atteignent {{us.marche.primes_vie_pc_total}} milliards de dollars en 2025. La branche dommages (« property & casualty ») pèse à elle seule {{us.pc.primes_directes}} milliards de dollars de primes directes ; les rentes (« annuities ») {{us.vie.primes_rentes}} milliards.

**L'Allemagne** a encaissé {{de.marche.cotisations_total_2024}} milliards d'euros de cotisations directes en 2024 : {{de.marche.cotisations_vie_2024}} milliards en vie, {{de.marche.cotisations_su_2024}} milliards en dommages et accidents et {{de.marche.cotisations_pkv_2024}} milliards en santé privée. Le contraste avec la France est net : l'assurance-vie y pèse moins, la santé privée beaucoup plus.

**La France** a encaissé {{fr.marche.cotisations_total}} milliards d'euros en 2025, dont près des deux tiers en vie et capitalisation (article 1).

<Visuel id="a6-moteur-comparaison" titre="Comparer les trois marchés, indicateur par indicateur" />

À l'échelle mondiale, la croissance réelle des primes a atteint {{monde.croissance_reelle_primes}} % en 2025 selon Swiss Re, qui anticipe un net ralentissement à {{monde.croissance_reelle_primes_2026p}} % en 2026.

## 6.2 Gouvernance et distribution comparées

**En Allemagne**, les sociétés par actions (AG) dominent, mais les mutuelles (VVaG) gardent une place importante, et un réseau d'assureurs de droit public, liés aux caisses d'épargne et aux collectivités, couvre une partie du marché régional. Les coopératives bancaires possèdent leur propre groupe d'assurance. La distribution passe largement par des agents exclusifs et par les réseaux bancaires. La santé privée substitutive concerne {{de.pkv.vollversicherte}} millions de personnes.

**Aux États-Unis**, les « stock companies » coexistent avec de grandes mutuelles, très présentes en automobile et en habitation. La distribution combine agents captifs, agents indépendants et vente directe. La santé y forme une industrie à part, largement liée à l'emploi.

**En France**, la particularité tient au poids des bancassureurs en vie et à la coexistence de trois codes juridiques (article 2).

La supervision diffère aussi : centralisée en France et en Allemagne, adossée à un cadre européen commun, elle relève aux États-Unis de chaque État, coordonnés par la NAIC (article 4).

## 6.3 Solvabilité II contre RBC, chiffres à l'appui

### Les ratios publiés

| | Indicateur | Valeur | Seuil réglementaire |
|---|---|---|---|
| France | Taux de couverture du SCR, marché | {{fr.prudentiel.scr_ratio}} % | 100 % du SCR |
| Union européenne | Ratio SCR médian, assureurs vie | {{eu.prudentiel.scr_median_vie}} % | 100 % du SCR |
| États-Unis | Ratio RBC agrégé, assureurs vie | {{us.rbc.ratio_agrege_vie}} % | {{us.rbc.seuil_intervention}} % de l'ACL |

Comme l'explique l'article 4, ces chiffres ne se comparent pas en niveau. Le ratio RBC rapporte un capital statutaire à une base qui n'est pas un capital calibré sur un choc bicentenaire, et les seuils s'expriment sur cette base. Ce que l'on peut dire : dans chacun des systèmes, les marchés se situent loin de leur seuil d'intervention, et leur capitalisation s'est renforcée avec la remontée des taux.

### Ce que disent les allocations d'actifs

Les portefeuilles racontent mieux que les ratios la différence entre les modèles.

- **France** (après transparisation) : {{fr.placements.alloc.obligations_total}} % d'obligations, dont {{fr.placements.alloc.souverains}} % de dette publique, et {{fr.placements.alloc.actions}} % d'actions et participations.
- **Union européenne** (médianes, en part du total actif) : {{eu.placements.obligations_median}} % d'obligations, dont {{eu.placements.souverains_median}} % de dette souveraine, et {{eu.placements.actions_median}} % d'actions.
- **États-Unis, assureurs vie** : {{us.vie.alloc.obligations}} % d'obligations, {{us.vie.alloc.prets_hypothecaires}} % de prêts hypothécaires, {{us.vie.alloc.schedule_ba}} % d'actifs alternatifs inscrits en « Schedule BA », {{us.vie.alloc.actions}} % d'actions. Les titres adossés à des actifs représentent {{us.vie.abs_part_obligations}} % des obligations.

<Visuel id="a6-allocations-comparees" titre="Trois manières de placer l'argent des assurés" />

Les assureurs vie américains, qui vendent des rentes à long terme sans participation aux bénéfices, recherchent un supplément de rendement dans le crédit : obligations d'entreprises, prêts hypothécaires commerciaux, titrisations, crédit privé. Les assureurs français, dont l'épargne est liquide et garantie, gardent davantage de dette souveraine et de titres liquides. Les montants de la comparaison ne se rapprochent pas directement : les catégories et les bases (total actif, placements, actifs investis) diffèrent.

### La rentabilité technique

En dommages, le ratio combiné atteint {{us.pc.ratio_combine}} % aux États-Unis en 2025, contre {{fr.nonvie.ratio_combine}} % en France et une médiane européenne de {{eu.nonvie.ratio_combine_median}} % au troisième trimestre 2025. Les trois marchés sont techniquement bénéficiaires, après plusieurs années difficiles marquées par l'inflation des coûts de réparation.

## 6.4 Matrice des risques émergents

<Visuel id="a6-matrice-risques" titre="Matrice probabilité × impact, par pays" />

Les positions sur la matrice sont des jugements éditoriaux fondés sur les sources citées, pas des mesures. Elles sont présentées comme telles.

### Le climat

Le risque physique est déjà dans les comptes.

- **États-Unis** : les catastrophes naturelles ont coûté environ {{us.pc.catnat}} milliards de dollars de sinistres assurés en 2025 selon la NAIC, dont une moitié environ pour les orages convectifs. En Floride et en Californie, des assureurs ont restreint leur offre ou quitté certains segments.
- **Allemagne** : les inondations de juillet 2021 ont coûté plus de {{de.climat.ahrtal_2021}} milliards d'euros aux assureurs. La faible part des logements assurés contre les inondations alimente un débat sur une assurance obligatoire.
- **France** : le régime CatNat amortit le choc par la solidarité nationale, au prix d'un déséquilibre chronique (article 3).

### Les taux et la gestion actif-passif

La remontée des taux a renforcé les ratios de solvabilité mais créé des moins-values latentes sur les portefeuilles obligataires anciens. Le risque, désormais, est double : une nouvelle hausse brutale relancerait la concurrence des placements liquides et les rachats ; une baisse durable réduirait de nouveau les rendements. La [[alm|gestion actif-passif]] reste le cœur du métier d'assureur vie.

### Le cyber

L'EIOPA classe le risque lié à la numérisation et au cyber à un niveau moyen. Pour les assureurs, le cyber est double : un risque opérationnel sur leurs propres systèmes, et un marché en croissance dont l'assurabilité est limitée par le risque d'accumulation, une même attaque pouvant toucher des milliers d'assurés à la fois.

### Le crédit privé et la réassurance offshore

Le [[credit-prive|crédit privé]] est le sujet de supervision de la décennie. Aux Pays-Bas, les grands assureurs détiennent {{nl.placements.credit_prive_assureurs}} milliards d'euros de crédit privé ; la part de leurs actifs privés est passée à {{nl.placements.prives_assureurs}} % en 2025. Aux États-Unis, les actifs alternatifs des assureurs vie représentent {{us.vie.alloc.schedule_ba}} % des actifs investis, et le rapprochement entre assureurs vie et gestionnaires d'actifs, souvent via une [[reassurance-offshore|réassurance offshore]], préoccupe le Trésor et la NAIC. Le risque tient moins au défaut qu'à l'opacité : valorisation sans prix de marché, liquidité faible, notation parfois privée.

### La géopolitique et les marchés

L'EIOPA juge les risques de marché élevés au début de 2026, avec une volatilité accrue et un risque lié à une éventuelle bulle de l'intelligence artificielle. Les tensions géopolitiques et commerciales font peser une incertitude sur les couvertures de guerre et de commerce.

---

**Pour aller plus loin.** L'article 3 détaille le régime CatNat. L'article 4 explique les règles prudentielles. L'article 7 tire les conséquences de long terme de cette matrice.
