# -*- coding: utf-8 -*-
"""Lot 3 : met à jour patch/fichiers/dependencies.csv (sources primaires, formulations corrigées, statuts).

Aucune colonne n'est ajoutée, retirée ni renommée. Une ligne passe à « verified » quand chaque fait qu'elle énonce
repose sur une source primaire « verified » du registre ; elle reste « to_verify » si un chiffre n'est porté que par
une source secondaire (DEP-01, DEP-02).
Usage : python -I docs/audit-espace/lot3/maj_dependencies.py
"""
import csv, io, json, os, sys
sys.stdout.reconfigure(encoding='utf-8')
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, '..', '..', '..'))
path = os.path.join(here, '..', 'patch', 'fichiers', 'dependencies.csv')
raw = io.open(path, encoding='utf-8', newline='').read()
rows = list(csv.DictReader(io.StringIO(raw)))
cols = list(rows[0].keys())
buf = io.StringIO(); w = csv.DictWriter(buf, cols, lineterminator='\n'); w.writeheader(); w.writerows(rows)
assert buf.getvalue() == raw, "le fichier d'origine ne se réécrit pas à l'identique"

MAJ = {
 'DEP-01': {
  'mecanisme_concret': "En 2025, BryceTech recense 325 lancements orbitaux dans le monde ; selon un relais du même rapport, SpaceX en réalise 165 (environ 51 %) et lance 85 % des satellites mis en orbite.",
  'source_id': 'BRYCE-YIR-2025;VIASAT-BRYCE-LAUNCH-2026', 'statut_verification': 'to_verify'},
 'DEP-02': {
  'mecanisme_concret': "Au 1er octobre 2025, Starlink compte 8 366 des 13 026 satellites actifs (environ 64 %, selon un relais du baromètre Look Up) ; l'Ukraine a reçu plus de 50 000 terminaux Starlink au 3 avril 2025, dont 29 500 fournis par la Pologne ; le Pentagone confirme le 21 septembre 2023 qu'il contracte avec Starlink pour des services au profit de l'Ukraine, et une vente possible de 150 M USD, notifiée le 29 août 2025, doit prolonger les services des terminaux ukrainiens.",
  'source_id': 'LOOKUP-BAROMETRE-2025;UA-MINTSYFRA-STARLINK-2025;DOD-BRIEFING-2023-09-21;DOD-BRIEFING-2022-10-14;DSCA-UKRAINE-SATCOM-2025;CRS-R48067;EU-REG-2023-588;CE-IRIS-CONCESSION-2024',
  'statut_verification': 'to_verify'},
 'DEP-03': {
  'mecanisme_concret': "Roscosmos retire ses personnels de Kourou (l'ESA en prend acte le 28 février 2022) ; le 17 mars 2022, l'ESA suspend toutes les missions prévues sur Soyouz, dont Galileo M10 et M11 ; le Conseil de l'UE constate que l'annulation de deux lancements Soyouz et le retard d'Ariane 6 imposent de trouver d'urgence des alternatives (décision 2024/1213 du 19 mars 2024, accord de sécurité avec les États-Unis) ; deux satellites Galileo partent sur Falcon 9 le 28 avril 2024.",
  'source_id': 'ESA-RUSSIE-2022;ESA-EXOMARS-SUSPENDED-2022;EU-DEC-2024-1213;EU-US-GALILEO-LAUNCH-2024;ESA-GALILEO-L12-2024;ESA-GALILEO-ARIANE6-2025',
  'statut_verification': 'verified'},
 'DEP-04': {
  'mecanisme_concret': "La section 1608 de la NDAA pour 2015 (Pub. L. 113-291, 19 décembre 2014) interdit, sauf dérogation et exceptions, d'attribuer ou de renouveler un contrat du programme EELV (devenu NSSL) reposant sur des moteurs conçus ou fabriqués en Russie ; en mars 2022 (le 3, selon Interfax), la Russie annonce l'arrêt des livraisons et de la maintenance des 24 RD-180 restant aux États-Unis.",
  'parade_ou_programme': "Vulcan, propulsé par deux moteurs américains BE-4, certifié pour les lancements de sécurité nationale (annonce du 26 mars 2025)",
  'source_id': 'US-PL113-291-SEC1608;CRS-IF11531;INTERFAX-RD180-2022;ULA-VULCAN-NSSL-2025;USSF-VULCAN-CERT-2025',
  'statut_verification': 'verified'},
 'DEP-05': {
  'mecanisme_concret': "Une part des composants électroniques qualifiés pour l'espace est non européenne et souvent soumise à des restrictions d'exportation, notamment la réglementation américaine ITAR ; dès 2004, l'ESA vise l'autonomie des industriels européens sur ces composants.",
  'parade_ou_programme': "European Components Initiative de l'ESA (remplacement des composants sous ITAR), puis listes d'actions 2024-2026 de non-dépendance de la Commission, de l'ESA et de l'Agence européenne de défense, finalisées en juillet 2024",
  'statut_verification': 'verified'},
 'DEP-06': {'statut_verification': 'verified'},
 'DEP-07': {
  'mecanisme_concret': "Une partie du spectre est attribuée par coordination selon le principe « premier arrivé, premier servi » ; depuis la CMR-19, les constellations non géostationnaires doivent déployer 10 %, 50 % puis 100 % de leurs satellites dans les 2, 5 et 7 ans qui suivent la fin du délai réglementaire de mise en service.",
  'statut_verification': 'verified'},
 'DEP-08': {
  'mecanisme_concret': "En 2017, l'ESA constate que les Européens dépendent surtout de données américaines pour localiser les débris ; un accord de partage de données entre le commandement stratégique américain et l'ESA a été signé fin octobre 2014.",
  'source_id': 'ESA-SST-KATALOG-2017;USSTRATCOM-ESA-2014;AFM-STRATCOM-ESA-2014;CE-EUSST-PARTNERSHIP-2022;CE-EUSST-10ANS-2026',
  'statut_verification': 'verified'},
 'DEP-09': {
  'source_id': 'ESA-ARIANE5-LAST-2023;ESA-ARIANE6-VA262-2024;ESA-ARIANE6-UPDATE-2024;ESA-VEGAC-RTF-2024;ESA-VEGAC-VV25-2024',
  'statut_verification': 'verified'},
 'DEP-10': {
  'mecanisme_concret': "Le GPS est opéré par l'US Space Force ; la Commission présente Galileo comme un système sous contrôle civil, conçu pour éviter la dépendance envers un autre continent et utilisé par près de 4 milliards d'appareils ; un accord GPS-Galileo, signé le 26 juin 2004 et entré en vigueur le 12 décembre 2011, organise la coopération entre les deux systèmes.",
  'source_id': 'GPS-CGSIC-2026;CE-GALILEO-INTRO-2025;EUSPA-GALILEO;EUSPA-PRS-FAQ;DOC-GPS-GALILEO-2004;EU-DEC-2024-1213',
  'statut_verification': 'verified'},
}
reg = {s['source_id']: s for s in json.load(io.open(os.path.join(root, 'data', 'sources_registry.json'), encoding='utf-8'))['sources']}
for r in rows:
    for k, v in MAJ[r['dep_id']].items():
        assert k in cols
        r[k] = v
    for sid in r['source_id'].split(';'):
        assert sid in reg, sid
        if r['statut_verification'] == 'verified':
            assert reg[sid]['statut'] == 'verified', (r['dep_id'], sid)
    if r['statut_verification'] == 'verified':
        assert any(reg[s]['niveau'] == 'primary' for s in r['source_id'].split(';'))
buf = io.StringIO(); w = csv.DictWriter(buf, cols, lineterminator='\n'); w.writeheader(); w.writerows(rows)
io.open(path, 'w', encoding='utf-8', newline='').write(buf.getvalue())
import collections
print(collections.Counter(r['statut_verification'] for r in rows))
