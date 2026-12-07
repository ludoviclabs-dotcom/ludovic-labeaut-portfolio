"""Lot 2 : ajoute à patch/fichiers/layers_orbits.csv les colonnes usage_editorial, repere_physique,
repere_source_id et repere_statut_verification, et journalise chaque cellule dans corrections_appliquees.csv.

Usage : python -I docs/audit-espace/lot2/colonnes_layers.py   (idempotent : ne réécrit que si les valeurs changent)

usage_editorial est un CLASSEMENT ÉDITORIAL du dossier, pas un champ natif de l'ESA, de l'UNOOSA ni d'aucune source :
il pilote le filtre de la coupe verticale (Tous / Civil & Commercial / Militaire & Dual). Règles et justification :
docs/audit-espace/lot2/RAPPORT_LOT2.md.
repere_physique est un repère court et sourcé : repere_source_id cite le registre data/sources_registry.json et
repere_statut_verification suit la règle de statut de l'audit (verified seulement si toutes les sources citées sont
verified au registre). Ces deux colonnes compagnes évitent de dégrader le statut des bornes d'altitude de la ligne.
"""
import csv, io, os

here = os.path.dirname(os.path.abspath(__file__))
fichiers = os.path.join(here, '..', 'patch', 'fichiers')
LAYERS = os.path.join(fichiers, 'layers_orbits.csv')
JOURNAL = os.path.join(fichiers, 'corrections_appliquees.csv')

# ligne_source : (usage_editorial, repere_physique, repere_source_id, repere_statut_verification)
VALEURS = {
    '2':  ('Aucun', 'Aviation commerciale ~10-12 km', 'EUROCONTROL-CRUISELEVELS-2021;NASA-ATMOSLAYERS-2019', 'to_verify'),
    '3':  ('Dual', "Couche d'ozone ; HAPS a 20-50 km (definition UIT)", 'NOAA-LAYERS-2026;ITU-RR-2024', 'verified'),
    '4':  ('Aucun', "Les meteores s'y consument", 'NOAA-LAYERS-2026', 'verified'),
    '5':  ('Aucun', "Limite conventionnelle de l'espace a 100 km (FAI)", 'FAI-KARMAN', 'verified'),
    '6':  ('Aucun', 'ISS ~415 km ; aurores polaires', 'NASA-ATMOSLAYERS-2019;NASA-ISSFAQ-2024', 'to_verify'),
    '7':  ('Aucun', 'Les satellites y orbitent (NOAA : 600-10 000 km)', 'NOAA-LAYERS-2026', 'verified'),
    '8':  ('Dual', "GOCE (ESA) : 254 km, puis jusqu'a 224 km", 'ESA-GOCEOPS-2010', 'to_verify'),
    '9':  ('Dual', 'ISS ~415 km ; bande dense de satellites actifs 400-600 km', 'NASA-ISSFAQ-2024;ESA-SENV-2026', 'to_verify'),
    '10': ('Dual', 'Sentinel-2 (ESA) a 786 km', 'ESA-SENTINEL2-2026', 'verified'),
    '11': ('Dual', 'Constellations GNSS ~19 100-23 222 km',
           'ESA-GALILEO-2026;UNOOSA-STSPACE75-2021;CSNO-BDSICD-2019', 'verified'),
    '12': ('Dual', 'GPS : 20 200 km, 6 plans orbitaux', 'GPS-CGSIC-2026', 'verified'),
    '13': ('Dual', 'Galileo 23 222 km ; GLONASS 19 100 km ; BeiDou 21 528 km',
           'ESA-GALILEO-2026;UNOOSA-STSPACE75-2021;CSNO-BDSICD-2019', 'verified'),
    '14': ('Dual', 'Telecoms et meteo a 35 786 km', 'ESA-ORBITS-2020', 'verified'),
    '15': ('Dual', 'Apogee a 35 786 km, puis circularisation en GEO', 'ESA-ORBITS-2020', 'verified'),
    '16': ('Militaire_Dual', 'Orbite Molniya : periode de 12 h', 'NASA-ORBITCAT-2009', 'to_verify'),
    '17': ('Civil_Commercial', 'TESS (NASA) : orbite de 13,7 jours au-dela du GEO', 'NASA-TESSORBIT-2013', 'to_verify'),
    '18': ('Aucun', 'Fixent la limite haute de la LEO a 2 000 km (ESA)', 'ESA-ORBITS-2020', 'verified'),
    '19': ('Civil_Commercial', 'Lune ~384 400 km ; L2 (Webb) ~1,5 million de km',
           'NASA-MOONFACTS-2026;NASA-WEBBL2-2021', 'to_verify'),
}
COLS = ['usage_editorial', 'repere_physique', 'repere_source_id', 'repere_statut_verification']
REGLES = {
    'usage_editorial': ('lot 2 : classement editorial du dossier (non natif ESA/UNOOSA), pilote le filtre de la coupe',
                        'LOT2-USAGE'),
    'repere_physique': ('lot 2 : repere physique court, source dans repere_source_id', 'LOT2-REPERE'),
    'repere_source_id': ('lot 2 : source du repere physique (registre unifie)', 'LOT2-REPERE'),
    'repere_statut_verification': ('lot 2 : verified seulement si toutes les sources du repere sont verified au registre',
                                   'LOT2-REPERE'),
}


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return list(csv.reader(f))


def write(p, rows):
    buf = io.StringIO()
    csv.writer(buf, lineterminator='\n').writerows(rows)
    data = buf.getvalue().encode('utf-8')
    if not os.path.exists(p) or open(p, 'rb').read() != data:
        open(p, 'wb').write(data)
        return True
    return False


rows = read(LAYERS)
head, body = rows[0], rows[1:]
for c in COLS:
    if c not in head:
        head.append(c)
        for r in body:
            r.append('')
ix = {c: head.index(c) for c in head}
assert {r[ix['ligne_source']] for r in body} == set(VALEURS), 'lignes de layers_orbits.csv inattendues'
for r in body:
    for c, v in zip(COLS, VALEURS[r[ix['ligne_source']]]):
        r[ix[c]] = v
changed = write(LAYERS, [head] + body)

journal = read(JOURNAL)
deja = {(j[0], j[1], j[2]) for j in journal[1:]}
for r in body:
    for c in COLS:
        cle = ('layers_orbits.csv', r[ix['ligne_source']], c)
        if cle not in deja:
            journal.append([*cle, '(colonne absente)', r[ix[c]], *REGLES[c]])
changed |= write(JOURNAL, journal)
print('layers_orbits.csv et journal', 'mis à jour' if changed else 'inchangés')
