# -*- coding: utf-8 -*-
"""Lot 3 : passe de sourçage primaire sur dependencies.csv (2026-12-07).

Écrit docs/audit-espace/lot3/sources_lot3.json (même format que les lots 1 et 2 : ajouts + modifications),
à partir du registre unifié courant. Chaque source listée ici a été ouverte directement par l'audit le 2026-12-07
(texte de la page lu dans le navigateur, extrait recopié dans la note) : c'est le recoupement d'audit que la
convention du registre exige pour passer à « verified ».

Usage : python -I docs/audit-espace/lot3/build_lot3.py   (puis lot2/fusion_registre.py pour régénérer le registre)
"""
import io, json, os, sys
sys.stdout.reconfigure(encoding='utf-8')
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, '..', '..', '..'))
lot2 = {s['source_id']: s for s in json.load(io.open(os.path.join(here, '..', 'lot2', 'sources_lot2.json'), encoding='utf-8'))['ajouts']}
LU = "Ouverte et lue par l'audit le 2026-12-07."
RELU = "Relue par l'audit le 2026-12-07 (page ouverte, extrait concordant)."
AGENT = "Lue par un agent de recherche le 2026-12-07 ; à recouper."

def src(sid, emetteur, nature, titre, date, ident, url, note, niveau='primary', coupure=None):
    return {'source_id': sid, 'emetteur': emetteur, 'nature': nature, 'titre_original': titre, 'date_publication': date,
            'date_coupure_donnees': coupure, 'identifiant_perenne': ident, 'url_canonique': url, 'niveau': niveau,
            'statut': 'verified', 'note': note + ' ' + LU}

ajouts = [
 src('EU-DEC-2024-1213', "Conseil de l'Union européenne", 'public',
     "Council Decision (EU) 2024/1213 of 19 March 2024 on the signing, on behalf of the Union, and provisional application of the Agreement between the European Union and the United States of America setting forth security procedures for the launch of Galileo satellites from United States' territory",
     '2024-03-19', 'Décision (UE) 2024/1213 (JO L, 2024/1213, 3.5.2024)', 'https://eur-lex.europa.eu/eli/dec/2024/1213/oj/eng',
     "Considérant 1 : « The cancellation of two Soyuz launches from the Guiana Space Centre in April and September 2022 and the announced delay of Ariane-6 necessitate that the Union finds alternatives in order to resume urgently the launches of Galileo satellites. » Considérant 2 : coopération ancienne avec les États-Unis en navigation par satellite ; l'accord GPS-Galileo est entré en vigueur le 12 décembre 2011. Considérant 3 : négociations autorisées le 23 novembre 2023. Le texte ne nomme ni SpaceX ni Falcon 9."),
 src('EU-US-GALILEO-LAUNCH-2024', "Union européenne et États-Unis d'Amérique", 'public',
     "Agreement between the European Union and the United States of America setting forth security procedures for the launch of Galileo satellites from United States' territory",
     '2024-05-03', 'JO L, 2024/1214, 3.5.2024', 'https://eur-lex.europa.eu/eli/agree_internation/2024/1214/oj/eng',
     "Article 1 : l'accord s'applique aux lancements de satellites Galileo depuis le territoire des États-Unis ; le préambule vise les prestataires de lancement commerciaux américains et rappelle l'accord GPS-Galileo signé à Dromoland Castle le 26 juin 2004. Date = publication au Journal officiel. Le lanceur n'est pas nommé."),
 src('EP-OEIL-GALILEO-US-2023', 'Parlement européen (Observatoire législatif)', 'public',
     "EU/USA Agreement: setting forth security procedures for the launch of Galileo satellites from U.S. territory", None,
     None, 'https://oeil.europarl.europa.eu/oeil/en/document-summary?id=1776798',
     "Résumé officiel de la proposition de décision : retrait unilatéral des personnels russes du Centre spatial guyanais, annulation de deux lancements Soyouz en avril et septembre 2022, retard annoncé d'Ariane 6 ; « the Commission concluded that the only launch vehicles compatible with Galileo satellites are provided by manufacturers in the United States » ; visite de sites de lancement américains en janvier 2023. Source secondaire (résumé) : le fait principal est porté par EU-DEC-2024-1213. Date de la page non relevée.",
     niveau='secondary'),
 src('EU-REG-2023-588', "Parlement européen et Conseil de l'Union européenne", 'public',
     "Regulation (EU) 2023/588 of the European Parliament and of the Council of 15 March 2023 establishing the Union Secure Connectivity Programme for the period 2023-2027",
     '2023-03-15', 'Règlement (UE) 2023/588 (JO L 79 du 17.3.2023, p. 1)', 'https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R0588',
     "Texte intégral lu sur EUR-Lex. Objectifs : « avoiding excessive reliance on non-Union based solutions, in particular for critical infrastructure and access to space ». Article 13 : enveloppe de 1,65 Md EUR pour 2023-2027 (1 + 0,5 + 0,15 Md EUR). Remplace, pour dependencies.csv, le résumé EP-OEIL-2023-588."),
 src('DOD-BRIEFING-2023-09-21', 'U.S. Department of Defense', 'public',
     "Pentagon Press Secretary Air Force Gen. Pat Ryder Holds an On-Camera Press Briefing", '2023-09-21', None,
     'https://www.war.gov/News/Transcripts/Transcript/Article/3534413/pentagon-press-secretary-air-force-gen-pat-ryder-holds-an-on-camera-press-brief/',
     "Transcription officielle : « We have acknowledged publicly that we do contract with Starlink for services in support of Ukraine » ; « with the ultimate objective to be ensuring that Ukraine has the satellite communication infrastructure that it needs ». Montant et détails du contrat de juin 2023 non communiqués. Site renommé war.gov (U.S. Department of War)."),
 src('DOD-BRIEFING-2022-10-14', 'U.S. Department of Defense', 'public',
     "Sabrina Singh, Deputy Pentagon Press Secretary, Holds a Press Briefing", '2022-10-14', None,
     'https://www.war.gov/News/Transcripts/Transcript/Article/3189495/sabrina-singh-deputy-pentagon-press-secretary-holds-a-press-briefing/',
     "Transcription officielle : le département confirme être en contact avec SpaceX au sujet de Starlink ; « we understand the fragility in those communications » ; Starlink aurait servi à des usages civils et militaires (« I think it has been used for both »). Aucune annonce de financement à cette date."),
 src('DSCA-UKRAINE-SATCOM-2025', 'Defense Security Cooperation Agency', 'public',
     "Ukraine - Satellite Communications Services", '2025-08-29', 'Transmittal No. 25-58',
     'https://www.dsca.mil/Press-Media/Major-Arms-Sales/Article-Display/Article/4290506/ukraine-satellite-communications-services',
     "Notification au Congrès d'une vente possible (Foreign Military Sale) estimée à 150 M USD : « The Government of Ukraine has requested to buy an extension of satellite communications services for its Starlink terminals » ; contractant principal : Starlink Services (Hawthorne, Californie). Vente possible, non conclue à cette date."),
 src('CRS-R48067', 'Congressional Research Service', 'public',
     "Attacks on Ukraine's Electric Grid: Insights for U.S. Infrastructure Security and Resilience", '2024-05-17', 'R48067',
     'https://www.congress.gov/crs_external_products/R/HTML/R48067.html',
     "« Wartime improvisation—such as the use of Starlink stations to fill communications gaps during grid emergencies—also played a role. » Au moins une fois, la constellation a permis de rétablir l'alimentation électrique après des attaques, selon un responsable ukrainien cité par Reuters (note 77 du rapport).", coupure='2024-05-17'),
 src('CRS-IF11531', 'Congressional Research Service', 'public',
     "Defense Primer: National Security Space Launch", '2023-10-10', 'IF11531',
     'https://www.congress.gov/crs_external_products/IF/HTML/IF11531.html',
     "RD-180 : « the rocket engine used by ULA's Atlas V ». « In March 2022 [...] Russia announced that it would no longer deliver RD-180s to the United States. Russia additionally stated that it would no longer service the 24 RD-180s remaining in the U.S. inventory. » Le programme EELV a été renommé NSSL par la NDAA pour 2019. Le CRS rattache la Pub. L. 113-291 à l'exercice 2014 ; il s'agit de la NDAA pour 2015. Date = dernière mise à jour.", coupure='2023-10-10'),
 src('USSF-VULCAN-CERT-2025', 'US Space Force (Space Systems Command Public Affairs)', 'public',
     "US Space Force certifies United Launch Alliance Vulcan for National Security Space Launch missions", '2025-03-27', None,
     'https://www.spaceforce.mil/News/Article-Display/Article/4137549/us-space-force-certifies-united-launch-alliance-vulcan-for-national-security-sp/',
     "« Space Systems Command's Assured Access to Space organization has announced the certification of United Launch Alliance's Vulcan launch system for National Security Space Launch missions. ULA is now eligible to launch NSSL missions as one of two certified providers. » Article publié le 27 mars 2025 ; le communiqué d'ULA est daté du 26. Ne mentionne ni le BE-4 ni le RD-180."),
 src('USSTRATCOM-ESA-2014', 'U.S. Strategic Command', 'public',
     "USSTRATCOM signs Space-Data Sharing Agreement with ESA", '2014-10-31', None,
     'https://www.stratcom.mil/Media/News/News-Article-View/Article/983728/usstratcom-signs-space-data-sharing-agreement-with-esa/',
     "« U.S. Strategic Command (USSTRATCOM) entered into a new Space Situational Awareness (SSA) data-sharing agreement with the European Space Agency (ESA) today », accord signé au bureau de l'ESA à Washington. Page datée du 31 octobre 2014 ; le relais AFM-STRATCOM-ESA-2014 date la signature du 30 octobre : écart d'un jour non tranché."),
 src('DOC-GPS-GALILEO-2004', 'U.S. Department of Commerce (Office of Space Commerce)', 'public',
     "GPS-Galileo Agreement", '2004-06-26', None, 'https://www.space.commerce.gov/gps-galileo-agreement/',
     "« On June 26, 2004, the United States, the European Commission, and the Member States of the European Union signed the landmark Agreement on the Promotion, Provision and Use of Galileo and GPS Satellite-Based Navigation Systems and Related Applications. » Engagements : accès ouvert aux signaux du service ouvert, non-discrimination commerciale, pas de redevance directe ; quatre groupes de travail bilatéraux. Date = signature de l'accord ; la page n'est pas datée. Entrée en vigueur le 12 décembre 2011 selon EU-DEC-2024-1213."),
 src('ESA-VEGAC-VV25-2024', 'ESA', 'organisation internationale',
     "Double win for Europe: Sentinel-1C and Vega-C take to the skies", '2024-12-05', None,
     'https://www.esa.int/articles/about-us/directorates/earth-observation-programmes/copernicus/sentinel-1/double-win-for-europe-sentinel-1c-and-vega-c-take-to-the-skies',
     "Article (distinct du communiqué n° 70-2024) : décollage le 5 décembre 2024 à 22 h 20 CET ; « This launch marks Vega-C's return to flight, a key step in restoring Europe's independent access to space. The first commercial flight in December 2022 failed »."),
 src('BRYCE-YIR-2025', 'BryceTech', 'prive',
     "BryceTech's 2025 Year in Review (Orbital Launches Year in Review 2025)", None, None,
     'https://brycetech.com/reports/report-documents/global-orbital-activity-2025/',
     "Page de présentation du rapport : « 325 orbital launches and 4,544 spacecraft deployed, representing approximately a 25% increase in launches and a 54% increase in spacecraft relative to 2024 ». La page ne donne ni le nombre de lancements de SpaceX ni sa part des satellites : ces chiffres ne sont connus que par le relais VIASAT-BRYCE-LAUNCH-2026 (PDF du rapport non ouvert). Page non datée.", coupure='2025-12-31'),
]

# --- sources du lot 2 relues : statut et note --------------------------------------------------------------------
SPECIFIQUE = {
 'ESA-RUSSIE-2022': None, 'ESA-GALILEO-L12-2024': None, 'ESA-GALILEO-ARIANE6-2025': None, 'ESA-ECI-2004': None,
 'ESA-GERMANIUM-2022': None, 'ESA-SST-KATALOG-2017': None, 'ESA-ARIANE5-LAST-2023': None, 'ESA-ARIANE6-VA262-2024': None,
 'ESA-ARIANE6-UPDATE-2024': None, 'CE-IRIS-CONCESSION-2024': None, 'CE-EUSST-PARTNERSHIP-2022': None,
 'CE-EUSST-10ANS-2026': None, 'EUSPA-GALILEO': None, 'EUSPA-PRS-FAQ': None, 'UA-MINTSYFRA-STARLINK-2025': None,
 'ITU-SPACEPLANS-2023': None, 'ITU-NGSO-BACKGROUNDER': None, 'MOFCOM-GA-GE-2023': None, 'MOFCOM-US-DUALUSE-2024': None,
 'MOFCOM-SUSP-2025': None,
 'ESA-EXOMARS-SUSPENDED-2022': "« all missions scheduled for launch by Soyuz have been put on hold. These concern essentially four institutional missions for which ESA is the launch service procurement entity (Galileo M10, Galileo M11, Euclid and EarthCare) and one additional institutional launch. »",
 'ESA-ECI-2011': "Composants étrangers « often subject to export restrictions, most notably the US International Traffic in Arms Regulations (ITAR) » ; l'European Components Initiative a d'abord visé des remplacements directs ; 20 M EUR approuvés par le Conseil de l'ESA le 17 mars 2011 pour 2011-2012. Aucune source ESA récente ne chiffre la dépendance actuelle.",
 'CE-NONDEPENDANCE': "« In 2008, the Commission, ESA and EDA established a Joint Task Force (JTF) » ; deux listes d'actions 2024-2026 finalisées en juillet 2024 (JTF Action List et COM-EDA Action List) ; FPGA durci « entirely based on a European supply chain ». Page non datée (document le plus récent du 2026-03-02).",
 'CE-GALILEO-INTRO-2025': "« the critical need to avoid dependence on another continent » ; « free of charge and under civilian control » ; « nearly four billion devices ». Correction : la page nomme le GPS (« one of the four existing Global Navigation Satellite Systems, the other three being the US GPS, the Russian GLONASS, and the Chinese Beidou ») ; elle ne dit pas de quel continent il s'agit.",
 'ESA-VEGAC-RTF-2024': "Communiqué n° 70-2024 du 5 décembre 2024 : Sentinel-1C lancé « today on a Vega-C rocket ». Le communiqué ne mentionne pas le retour en vol ; l'article ESA-VEGAC-VV25-2024 le fait.",
 'ITU-NGSO-MILESTONES-2020': "« deploy 10% of their constellation within 2 years after the end of the current regulatory period for bringing into use, 50% within 5 years and complete the deployment within 7 years ». Les délais courent donc à partir de la fin du délai réglementaire de mise en service. La page ne cite pas le numéro de la résolution (Résolution 35, CMR-19).",
 'MOFCOM-SUSP-2026': "Suspension du paragraphe 2 de l'annonce n° 46/2024 du 28 novembre 2026 au 27 janvier 2027. Annonce n° 59 de 2026, publiée le 24 novembre 2026 ; le texte est signé du 23 novembre.",
 'ULA-VULCAN-NSSL-2025': "Communiqué daté du 26 mars 2025 : Vulcan « has been certified by the United States Space Force to fly National Security Space Launch (NSSL) missions » ; propulsion par deux moteurs BE-4 ; « ULA's move to this American-made engine for Vulcan concluded the United States' reliance on the RD-180 Russian rocket engine ». Recoupé par USSF-VULCAN-CERT-2025.",
 'US-PL113-291-SEC1608': "Corps de la section 1608 lu (128 Stat. 3626 ; note sous 10 U.S.C. 2271) : « the Secretary of Defense may not award or renew a contract for the procurement of property or services for space launch activities under the evolved expendable launch vehicle program if such contract carries out such space launch activities using rocket engines designed or manufactured in the Russian Federation », sauf dérogation (b) et exceptions (c). Loi approuvée le 19 décembre 2014. Amendements ultérieurs (Pub. L. 114-92, s. 1607 ; Pub. L. 114-328, s. 1602) non lus.",
 'INTERFAX-RD180-2022': "Dépêche du 3 mars 2022 : « Roscosmos has stopped maintaining Russian RD-180 rocket engines supplied to the United States » (Dmitri Rogozine, sur Rossiya-24) ; « This is a matter of 24 RD-180 engines ». Source secondaire, recoupée par CRS-IF11531 (mars 2022, 24 moteurs) ; elle seule donne le jour.",
 'VIASAT-BRYCE-LAUNCH-2026': "Relais du rapport BryceTech : 325 lancements orbitaux en 2025 ; « SpaceX dominates here, completing 165 orbital launches in 2025 — accounting for nearly 51% of the global total of launches. SpaceX launched 85% of all satellites in 2025. » Le total de 325 est confirmé par BRYCE-YIR-2025 ; les chiffres de SpaceX ne le sont pas (PDF du rapport non ouvert). Source secondaire : une ligne qui s'y adosse pour ces chiffres reste to_verify.",
 'LOOKUP-BAROMETRE-2025': "Communiqué de Look Up Space relayé par ATC Network : 13 026 satellites actifs au 1er octobre 2025, dont 8 366 Starlink (64 %). Aucune page du site de Look Up Space n'a été trouvée. Méthode distincte de MCDOWELL-ACTIVE-2026 (12 910 à la même date) : ne pas mélanger les séries. Source secondaire : une ligne qui s'y adosse pour ce chiffre reste to_verify.",
 'AFM-STRATCOM-ESA-2014': "Relais du communiqué du commandement : accord « signed Oct. 30 at the ESA office in Washington, D.C. ». Le communiqué primaire (USSTRATCOM-ESA-2014) a été ouvert : il est daté du 31 octobre 2014.",
}
modifications = []
for sid, texte in SPECIFIQUE.items():
    old = lot2[sid]['note']
    if texte is None:
        assert AGENT in old, sid
        note = old.replace(AGENT, RELU)
    else:
        note = texte + ' ' + RELU
    modifications.append({'source_id': sid, 'champs': {'statut': 'verified', 'note': note}})
modifications.append({'source_id': 'US-22USC9532', 'champs': {
    'titre_original': "22 U.S. Code § 9532 - Rule of construction",
    'identifiant_perenne': "22 U.S.C. 9532 (Pub. L. 115-44, § 238)", 'statut': 'verified',
    'note': "Correction : cet article n'est pas la codification de la section 1608. C'est une règle d'interprétation de la loi de sanctions de 2017, qui renvoie à la section 1608 de la NDAA pour 2015 (128 Stat. 3626 ; note sous 10 U.S.C. 2271), modifiée par la s. 1607 de la Pub. L. 114-92 et la s. 1602 de la Pub. L. 114-328. Reproduction non officielle du U.S. Code ; retirée de dependencies.csv. " + RELU}})

doc = {
 'genere_le': '2026-12-07',
 'lot': "Lot 3 - sourçage primaire des dépendances (dependencies.csv) et des rapprochements du chapitre 6",
 'mode_integration': "Même règle que les lots 1 et 2 : les ajouts sont ajoutés à sources[], les modifications remplacent les seuls champs listés ; aucun source_id n'est supprimé. Toutes les sources de ce lot ont été ouvertes et lues par l'audit le 2026-12-07 : statut verified. Une source secondaire verified ne suffit pas à vérifier une ligne pour un chiffre qu'elle est seule à porter.",
 'ajouts': ajouts, 'modifications': modifications,
}
dest = os.path.join(here, 'sources_lot3.json')
io.open(dest, 'w', encoding='utf-8', newline='\n').write(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')
print(len(ajouts), 'ajouts,', len(modifications), 'modifications ->', os.path.relpath(dest, root))
