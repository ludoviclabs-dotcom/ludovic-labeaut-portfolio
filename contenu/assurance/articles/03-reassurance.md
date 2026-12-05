---
numero: 3
slug: reassurance
titre: "L'assurance des assureurs : comprendre la réassurance"
chapo: "Aucun assureur ne garde tous ses risques. La réassurance découpe, transfère et mutualise à l'échelle du monde ; en France, l'État s'y ajoute comme réassureur en dernier ressort des catastrophes naturelles. Lire un traité, c'est savoir qui paie quand le sinistre devient extrême."
temps_lecture: 8
millesime: 2025
objectifs:
  - "Distinguer réassurance proportionnelle et non proportionnelle"
  - "Lire la structure d'un traité en excédent de sinistre"
  - "Comprendre l'architecture et la fragilité du régime CatNat"
---

## 3.1 Pourquoi céder ses risques

Un assureur qui couvre dix mille maisons dans une même région n'a pas dix mille risques indépendants : il a un seul risque de tempête, de grêle ou d'inondation, répété dix mille fois. La [[mutualisation|mutualisation]] fonctionne mal quand les sinistres arrivent ensemble. La réassurance existe pour cela.

L'assureur, appelé [[cedante|cédante]], transfère une partie de ses risques à un réassureur contre une partie de ses primes. Il poursuit quatre objectifs :

1. **Écrêter la volatilité** de son résultat, en plafonnant le coût d'une année exceptionnelle.
2. **Protéger ses fonds propres** contre un événement qui les entamerait durablement.
3. **Réduire son besoin de capital.** Sous Solvabilité II, le risque cédé diminue le [[scr|capital de solvabilité requis]], à condition que le réassureur soit solide.
4. **Accéder à une capacité** qu'il n'aurait pas seul, pour souscrire un grand risque industriel ou une flotte d'avions.

Les réassureurs se réassurent à leur tour : c'est la [[retrocession|rétrocession]]. Au bout de la chaîne, une partie du risque est transférée aux marchés de capitaux.

<Visuel id="a3-cascade-transfert" titre="Qui paie un sinistre extrême" />

## 3.2 La réassurance proportionnelle

Dans un traité proportionnel, réassureur et cédante partagent primes et sinistres dans la même proportion.

**La [[quote-part|quote-part]]** applique un pourcentage fixe à tout un portefeuille. Le réassureur reverse à la cédante une commission qui couvre une partie de ses frais d'acquisition et de gestion.

<Exemple>Avec une quote-part de 40 %, le réassureur reçoit 40 % des primes et paie 40 % de chaque sinistre, qu'il soit de 1 000 euros ou de 10 millions d'euros.</Exemple>

La quote-part est simple et elle soulage le capital ; elle convient à un assureur jeune ou en croissance. Elle ne protège pas spécifiquement contre les gros sinistres, puisque la cédante garde la même proportion de chacun.

**L'[[excedent-de-plein|excédent de plein]]** corrige ce défaut. La cédante fixe un montant qu'elle accepte de garder sur chaque risque, le plein, et cède la part de la somme assurée qui le dépasse. La proportion cédée varie donc d'un risque à l'autre.

<Exemple>Avec un plein de 2 millions d'euros, un entrepôt assuré pour 10 millions est cédé à 80 % ; une maison assurée pour 500 000 euros est entièrement conservée.</Exemple>

## 3.3 La réassurance non proportionnelle

Dans un traité non proportionnel, le réassureur ne partage pas chaque sinistre : il n'intervient qu'au-delà d'un seuil.

**L'[[xs|excédent de sinistre]] (XS)** se définit par deux paramètres : la [[priorite-portee|priorité]], montant que la cédante garde à sa charge, et la portée, montant maximal que le réassureur prend en charge au-delà. Le traité peut s'appliquer par risque (un incendie d'usine) ou par événement (une tempête qui touche des milliers de contrats).

<Exemple>Un traité « 40 XS 10 » par événement couvre, pour une tempête, la tranche de sinistres comprise entre 10 et 50 millions d'euros. Si la tempête coûte 35 millions, la cédante paie 10 millions et le réassureur 25 millions. Si elle coûte 70 millions, la cédante paie 10 millions, le réassureur 40 millions, et les 20 millions restants reviennent à la cédante, sauf si une tranche supérieure les couvre.</Exemple>

Les programmes réels empilent plusieurs tranches, chacune placée auprès de réassureurs différents. Après un sinistre, la portée consommée peut être rétablie par une [[reconstitution|reconstitution]], en général contre une prime supplémentaire.

**Le [[stop-loss|stop-loss]]** protège un résultat annuel plutôt qu'un sinistre : le réassureur intervient si le ratio sinistres à primes de l'année dépasse un seuil. Il est utilisé en grêle agricole ou en santé, là où une accumulation de petits sinistres peut ruiner une année.

<Visuel id="a3-simulateur-traite" titre="Simulateur de traité : part cédée, part conservée" />

Le simulateur permet de choisir un traité, d'en régler les paramètres et de faire varier le montant du sinistre. Les montants y sont pédagogiques.

## 3.4 Le marché mondial de la réassurance

La réassurance est un marché mondial et concentré. Une poignée de groupes européens, américains et bermudiens réalise l'essentiel des primes. Les prix suivent un cycle : après une année de lourdes pertes catastrophiques, la capacité se raréfie et les tarifs montent ; après plusieurs années calmes, les capitaux affluent et les prix baissent. Les renouvellements du 1er janvier, où se négocie une grande partie des traités européens, donnent le ton de l'année.

Les réassureurs professionnels américains ont affiché un ratio combiné de {{us.reass.ratio_combine}} % en 2025 selon la NAIC.

## 3.5 Le régime CatNat et la Caisse centrale de réassurance

### Une architecture unique en Europe

Le [[catnat|régime des catastrophes naturelles]], créé en 1982, repose sur quatre éléments.

1. **Une garantie obligatoire.** Tout contrat d'assurance de dommages aux biens inclut la garantie catastrophes naturelles ; l'assureur ne peut pas la refuser.
2. **Une [[surprime-catnat|surprime]] à taux unique**, appliquée à la prime des garanties dommages, quel que soit le niveau d'exposition du bien. C'est un choix de solidarité nationale : la maison en zone inondable paie le même taux que celle qui ne l'est pas.
3. **Une reconnaissance administrative.** L'indemnisation n'est déclenchée que si un arrêté interministériel reconnaît l'état de catastrophe naturelle sur la commune.
4. **Une réassurance publique illimitée.** La [[ccr|Caisse centrale de réassurance]], détenue par l'État, propose aux assureurs une couverture combinant quote-part et stop-loss, adossée à la garantie de l'État.

<Visuel id="a3-schema-catnat" titre="Les flux du régime CatNat" />

En moyenne, la CCR a absorbé {{fr.catnat.part_ccr_moyenne}} % des sinistres du régime sur la période récente. Le taux de la surprime, fixé à {{fr.catnat.surprime_taux_avant}} % depuis 1999, a été porté à {{fr.catnat.surprime_taux}} % au 1er janvier 2025.

### Une sinistralité qui a changé d'échelle

Sur la période 1982-2024, le coût cumulé des sinistres CatNat hors automobile atteint {{fr.catnat.cout_cumule_1982_2024}} milliards d'euros en valeur 2024, soit {{fr.catnat.cout_moyen_1982_2024}} milliard par an en moyenne. Sur 2016-2024, la moyenne annuelle passe à {{fr.catnat.cout_moyen_2016_2024}} milliards. L'année 2022 a établi un record à {{fr.catnat.cout_2022}} milliards d'euros, presque entièrement dû à la sécheresse.

La sécheresse agit à travers le [[rga|retrait-gonflement des argiles]] : les sols argileux se rétractent en période sèche et gonflent au retour de l'humidité, fissurant les fondations des maisons. Le phénomène est lent, diffus et coûteux à indemniser. Selon le Sénat, {{fr.catnat.maisons_rga}} millions de maisons individuelles sont exposées à un aléa moyen ou fort.

Le régime n'était plus équilibré. Sur 2016-2024, son ratio sinistres à primes atteint {{fr.catnat.sp_2016_2024}} %, avec un résultat technique déficitaire huit années sur neuf selon la CCR. Le relèvement de la surprime visait à reconstituer les réserves du régime sur une décennie.

<Visuel id="a3-courbe-catnat" titre="Coût annuel moyen du régime CatNat : la rupture des années 2010" />

### Et demain

La CCR estime que le changement climatique pourrait accroître le coût des catastrophes naturelles de {{fr.catnat.projection_2050}} % d'ici 2050, et davantage si l'on intègre la croissance des biens assurés dans les zones exposées. L'article 7 discute ce que cette trajectoire implique pour l'assurabilité.

Les catastrophes naturelles ne se limitent pas au régime CatNat. La grêle et les tempêtes relèvent de la garantie contractuelle des assureurs, réassurée sur le marché privé. Tous régimes confondus, France Assureurs évalue le coût des événements naturels de 2025 à {{fr.catnat.cout_evenements_naturels}} milliards d'euros, dont une large part de grêle.

## 3.6 Le transfert alternatif du risque

Depuis les années 1990, une partie du risque catastrophique est transférée directement aux investisseurs.

- **Les [[cat-bond|obligations catastrophe]]** versent un coupon élevé ; leur capital est perdu, en tout ou partie, si une catastrophe définie à l'avance survient. Le déclencheur peut être la perte réelle de l'assureur, une perte de marché ou un paramètre physique.
- **La réassurance collatéralisée et les side-cars** permettent à des fonds de porter une part d'un portefeuille de réassurance, avec un capital déposé en garantie.
- **L'[[parametrique|assurance paramétrique]]** paie un montant fixé d'avance dès qu'un indice franchit un seuil, sans expertise du dommage.

Ces instruments, regroupés sous le nom d'[[ils|insurance-linked securities]], apportent une capacité décorrélée des marchés financiers. Ils ne remplacent pas la réassurance traditionnelle, mais ils plafonnent ses prix sur les tranches les plus hautes.

Une autre forme de transfert inquiète les superviseurs américains : la [[reassurance-offshore|réassurance offshore]] de portefeuilles de rentes vers des réassureurs affiliés, souvent aux Bermudes, adossés à des gestionnaires d'actifs. Le Federal Insurance Office a signé en 2026 un protocole de coopération avec le superviseur bermudien. L'article 6 y revient. Les [[captive|captives]], filiales de réassurance de grands groupes industriels, complètent le paysage.

---

**Pour aller plus loin.** L'article 4 montre comment la réassurance réduit le capital requis. L'article 6 compare l'exposition climatique de la France, de l'Allemagne et des États-Unis. L'article 7 discute l'avenir du régime CatNat.
