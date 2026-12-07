"""Patch documentaire : levée des anomalies documentaires restantes sur docs/audit-espace/corrige/.

Usage (depuis la racine du dépôt) :
    python -I docs/audit-espace/patch/patch_documentaire.py docs/audit-espace/corrige docs/audit-espace/patch/fichiers "C:\\Users\\Ludo\\Dropbox\\30 - Publications\\Espace\\sources_registry.json"

Entrée  : corrige/ (copies corrigées mécaniquement, étape précédente) et le registre des sources (lecture seule).
Sortie  : <out_dir>/ = jeu complet de remplacement de corrige/ (mêmes colonnes, même ordre ; seule exception :
          la colonne `publier_v1` ajoutée à la fin de actors_5countries.csv, demandée pour le lot Backlog),
          diff_cellules.csv, actors_lots.csv, references_exactes.csv (dans le dossier parent de <out_dir>).
Principes : aucune structure de colonne modifiée ; chaque modification porte la valeur attendue avant changement
(le script s'arrête si le fichier a bougé) ; statut `verified` seulement si toutes les sources citées sont `verified`
au registre (existant + sources_registry_ajouts.json) et sans A_VERIFIER, sauf dérogation explicite ci-dessous.
"""
import csv, json, os, re, shutil, sys

sys.stdout.reconfigure(encoding="utf-8")
corrige, out_dir, registry_path = sys.argv[1], sys.argv[2], sys.argv[3]
here = os.path.dirname(os.path.abspath(__file__))
patch_dir = os.path.dirname(os.path.abspath(out_dir))
os.makedirs(out_dir, exist_ok=True)

# ------------------------------------------------------------------ registre (existant + ajouts)
reg = {s["source_id"]: s for s in json.load(open(registry_path, encoding="utf-8"))["sources"]}
ajouts = json.load(open(os.path.join(here, "sources_registry_ajouts.json"), encoding="utf-8"))
for a in ajouts["ajouts"]:
    if a["source_id"] in reg:
        raise SystemExit(f"source_id déjà au registre : {a['source_id']}")
    reg[a["source_id"]] = a
for m in ajouts["modifications"]:
    reg[m["source_id"]] = {**reg[m["source_id"]], **m["champs"]}


def sources_ok(source_id):
    ids = [s for s in source_id.split(";") if s]
    for s in ids:
        if s not in reg:
            raise SystemExit(f"source_id inconnu du registre : {s}")
    return bool(ids) and all(reg[s]["statut"] == "verified" for s in ids)


# ------------------------------------------------------------------ lecture / écriture
def read(name):
    with open(os.path.join(corrige, name), encoding="utf-8", newline="") as f:
        r = csv.DictReader(f)
        return r.fieldnames, list(r)


def write(name, fields, rows, folder=None):
    with open(os.path.join(folder or out_dir, name), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


DIFF = []  # (fichier, cle, colonne, avant, apres, regle, anomalie, sources)


def setc(fichier, rows, key, keycol, col, expect, new, anomalie, regle, sources=""):
    """Modifie une cellule après vérification de la valeur attendue ; journalise si la valeur change."""
    hit = [r for r in rows if r[keycol] == key]
    if len(hit) != 1:
        raise SystemExit(f"{fichier} : clé {keycol}={key} introuvable ou ambiguë")
    r = hit[0]
    if expect is not None and r[col] != expect:
        raise SystemExit(f"{fichier} {keycol}={key} {col} : attendu {expect!r}, trouvé {r[col]!r} (le fichier a changé)")
    if r[col] != new:
        DIFF.append((fichier, key, col, r[col], new, regle, anomalie, sources))
        r[col] = new


def add_row(fichier, rows, row, key, anomalie, regle, sources):
    rows.append(row)
    DIFF.append((fichier, key, "(ligne ajoutée)", "", row.get("capacite_ou_evenement") or row.get("indicateur") or "", regle, anomalie, sources))


# ================================================================== 1. CONTRE-ESPACE : DEW (A-CS-03)
cf, cs = read("counterspace_matrix.csv")
F = "counterspace_matrix.csv"
SWF = "SWF-2026"


def dew(rid, pays, capacite, annee, effet, statut_cap, verif):
    return {"ligne_source": "", "id": rid, "pays": pays, "vecteur_swf": "DEW", "capacite_ou_evenement": capacite,
            "annee": annee, "type_effet": effet, "source_id": SWF, "statut_verification": verif,
            "statut_capacite": statut_cap, "evenement_parent": ""}


def fill(rid, row, anomalie, regle):
    for col in ("capacite_ou_evenement", "annee", "type_effet", "statut_capacite", "statut_verification"):
        setc(F, cs, rid, "id", col, None, row[col], anomalie, regle, SWF)


R = "DEW documentée depuis SWF 2026 (références exactes dans references_exactes.csv)"
# États-Unis
fill("CS-12", dew("CS-12", "Etats-Unis",
     "Lasers sol de faible puissance capables d'eblouir, voire d'aveugler, des satellites d'imagerie (capacite potentielle, aucune operationnalisation constatee)",
     "2025", "Dual", "documentee", "verified"), "A-CS-03", R)
# Chine
fill("CS-06", dew("CS-06", "Chine",
     "Lasers sol chinois allegues aptes a perturber, degrader ou endommager des capteurs de satellites (evaluations americaines relayees par SWF) ; details publics rares",
     "2025", "Dual", "preoccupation", "verified"), "A-CS-03", R)
# Russie
fill("CS-18", dew("CS-18", "Russie",
     "Laser mobile Peresvet declare en service de combat experimental (dec. 2018) ; SWF juge probable un eblouissement temporaire, non une destruction",
     "2018", "Non_destructif", "documentee", "verified"), "A-CS-03", R)
# France (CS-25 : de « intérêt » à BLOOMLASE planifié) et Allemagne (CS-30 : année 2026)
fill("CS-25", dew("CS-25", "France",
     "BLOOMLASE : lasers au sol pour eblouir un satellite d'observation, issus de la LPM 2024-2030 (avril 2023)",
     "2023", "Non_destructif", "planifiee", "verified"), "A-CS-03",
     "CS-25 : SWF ne parle pas d'intérêt pour des lasers non destructifs mais de projets (BLOOMLASE) ; année 2025 portée par d'autres éléments, scindés en lignes distinctes")
fill("CS-30", dew("CS-30", "Allemagne",
     "Interet exprime en fevrier 2026 (general Traut) pour des lasers pouvant brouiller des engins adverses sans creer de debris ; technologie absente de la strategie de novembre 2025",
     "2026", "Non_destructif", "interet", "verified"), "A-CS-03",
     "CS-30 : année 2026 (déclaration de février 2026), pas 2025 ; 'sans débris' n'est pas 'non destructif' (inférence conservée, signalée)")
# CS-15 : arbitrage de l'éditeur (2026-12-07) : vecteur aligné sur la taxonomie SWF 2026 (§2.4, arme nucléaire potentielle classée DEW)
setc(F, cs, "CS-15", "id", "vecteur_swf", "Co-orbital", "DEW", "A-CS-03", "arbitrage éditorial : vecteur aligné sur SWF 2026 (Kosmos 2553 classé DEW, §2.4)", SWF)
setc(F, cs, "CS-15", "id", "source_id", "UN-SPV9630", "UN-SPV9630;SWF-2026", "A-CS-03", "SWF 2026 ajouté comme source du classement en DEW", SWF)
NEW_DEW = [
    dew("CS-34", "Etats-Unis", "Tir du laser chimique MIRACL sur le satellite MSTI-3 en fin de mission (oct. 1997) ; resultats non publies, capacite de dommage apparemment demontree",
        "1997", "Destructif", "documentee", "verified"),
    dew("CS-35", "Etats-Unis", "Interet de l'US Space Force pour l'energie dirigee ; evaluation DoD de son role dans Iron Dome (fev. 2025) ; aucune preuve publique de DEW spatiale",
        "2025", "", "interet", "verified"),
    dew("CS-36", "Chine", "Essai d'aveuglement laser d'un satellite en orbite basse (600 km) en 2005, rapporte par une revue scientifique chinoise en 2013 ; non corrobore",
        "2005", "", "documentee", "to_verify"),
    dew("CS-37", "Chine", "DEW spatiale chinoise impliquee par une declaration du chef des operations spatiales USSF (audition, avril 2025) ; aucune autre information publique",
        "2025", "", "preoccupation", "verified"),
    dew("CS-38", "Russie", "Laser aeroporte antisatellite A-60 : illumination reputee d'un satellite japonais en 2009 ; programme annule en 2020 ; aucune capacite operationnelle constatee",
        "2009", "Dual", "documentee", "to_verify"),
    dew("CS-39", "Russie", "Modernisation presumee du complexe optique Krona (projet Kalina) vers un laser d'eblouissement ou d'aveuglement partiel de satellites, travaux depuis aout 2019",
        "2019", "Non_destructif", "planifiee", "verified"),
    dew("CS-40", "France", "FLAMHE : capacites spatiales de neutralisation de satellites en orbite par DEW, sans debris ; SWF juge indetermine s'il s'agit d'armes destructives ou de contre-mesures",
        "2023", "Dual", "planifiee", "verified"),
]
for row in NEW_DEW:
    add_row(F, cs, row, row["id"], "A-CS-03", "ligne DEW ajoutée (ligne_source vide : absente du fichier d'origine)", SWF)

# ================================================================== 2. ÉCONOMIE
ef, ec = read("economy_metrics.csv")
F = "economy_metrics.csv"
SF, POST, AERO, HOUSE = "SF-GSE-2026", "DAF-POSTURE-FY27", "AERO-CSPS-FY27", "HOUSE-HRPT119-652"
# A-ECO-01 : valeur publiée 57 % conservée ; note de bas de tableau exacte
setc(F, ec, "5", "ligne_source", "indicateur", "Budgets publics (53 pays)", "Budgets publics (53 budgets)", "A-ECO-01",
     "libellé aligné sur le texte SF p. 2 ('53 global government space budgets')", SF)
setc(F, ec, "5", "ligne_source", "perimetre_inclus", "Civil + defense ; +7,4 % vs 131 Md$ en 2024 (p. 37)",
     "Civil + defense ; +7,4 % vs 131 Md$ en 2024 (p. 37) ; valeur non arrondie 140,866 Md$ (tableau p. 38)", "A-ECO-01 / A-ECO-04",
     "valeur non arrondie notée (SF p. 38)", SF)
setc(F, ec, "6", "ligne_source", "perimetre_inclus", "Financement public americain",
     "Financement public americain ; valeur non arrondie 78,344 Md$ (tableau p. 38)", "A-ECO-01 / A-ECO-04", "valeur non arrondie notée (SF p. 38)", SF)
# Note destinée au front-end : uniquement la valeur publiée et le ratio du tableau p. 38.
NOTE_57 = ("57 % : valeur publiée par la Space Foundation (Global Space Economy 2025, p. 1). "
           "Le tableau « Government Space Budgets, 2025 » du même rapport (p. 38) donne un ratio de 55,6 % ; la source n'explique pas l'écart.")
# Annexe d'audit seulement (jamais affichée dans le front-end).
HYPOTHESE_57 = ("Hypothèse analytique non documentée par la Space Foundation : 78 343 695 218 / 140 865 565 685 USD = 55,6 % ; l'écart n'est pas un arrondi "
                "(55,6 % s'arrondit à 56 %). Un dénominateur de 137,6 Md USD, obtenu en retirant du total les lignes Union européenne et EUMETSAT, "
                "donnerait 56,9 %, soit 57 %.")
setc(F, ec, "7", "ligne_source", "perimetre_inclus", "Part des depenses publiques spatiales mondiales (perimetre SF)",
     "Part publiee par SF (p. 1) : 57 % ; ratio du tableau p. 38 du meme rapport : 55,6 % ; ecart non explique par la source ; valeur publiee conservee",
     "A-ECO-01", "note de bas de tableau ; valeur 57 inchangée", SF)
setc(F, ec, "8", "ligne_source", "perimetre_inclus", "Estimation SF ; annee exacte a relire dans le PDF",
     "Estimation SF (non officielle), 2025, +10,3 % vs 2024 (p. 37)", "A-ECO-04", "année et estimation confirmées dans SF p. 37", SF)
setc(F, ec, "8", "ligne_source", "statut_verification", "to_verify", "verified", "A-ECO-04", "valeur 19 Md$ confirmée dans SF p. 37", SF)
# A-ECO-10 : NASA FY2027 commission de la Chambre = reconduction exacte du FY2026
setc(F, ec, "32", "ligne_source", "source_id", "CRS-R43419", HOUSE, "A-ECO-10", "source primaire (rapport de la commission) à la place du résumé CRS", HOUSE)
setc(F, ec, "32", "ligne_source", "date_coupure", "2026-06-22", "2026-05-15", "A-ECO-10", "date du rapport de la commission", HOUSE)
setc(F, ec, "32", "ligne_source", "perimetre_inclus", "NASA total ; aucun credit FY2027 vote au 2026-12-06",
     "NASA total ; reconduction exacte du FY2026 (24 438,336 M$) selon la commission des credits de la Chambre (H.R. 8845, H. Rept. 119-652, 2026-05-15) ; aucun credit FY2027 vote au 2026-12-06",
     "A-ECO-10", "reconduction confirmée : pas une erreur de saisie", HOUSE)
nasa32 = [r for r in ec if r["ligne_source"] == "32"][0]
sci = dict(nasa32)
sci.update({"ligne_source": "", "indicateur": "NASA Science proposition commission Chambre (house_cmte)", "valeur": "6000", "valeur_md": "6.0",
            "perimetre_inclus": "Compte Science ; 1 250 M$ sous le vote FY2026 (7 250 M$) ; H. Rept. 119-652 p. 95",
            "code_indicateur": "nasa_science_proposition_commission_chambre"})
add_row(F, ec, sci, "(NASA Science)", "A-ECO-10", "ligne ajoutée : la reconduction du total NASA masque une baisse de 1,25 Md$ du compte Science", HOUSE)
# A-ECO-02 / A-ECO-03 : USSF FY2026 voté et +124 %
setc(F, ec, "34", "ligne_source", "valeur", "31.9", "32.0", "A-ECO-02", "aligné sur le libellé (26,1 + 5,9) et sur l'unique source de la ligne (Aerospace : 32 Md$)", AERO)
setc(F, ec, "34", "ligne_source", "valeur_md", "31.9", "32.0", "A-ECO-02", "idem", AERO)
setc(F, ec, "34", "ligne_source", "perimetre_inclus", "USSF",
     "USSF ; 26,1 base + 5,9 reconciliation (Aerospace CSPS, source secondaire) ; base primaire DAF non relue",
     "A-ECO-02", "traçabilité : la valeur reste to_verify tant que le Rollout Brief DAF n'est pas relu", AERO)
setc(F, ec, "35", "ligne_source", "source_id", "DAF-FY27-ROLLOUT", POST, "A-ECO-03", "71,1 Md$ confirmé dans un document DAF primaire relu (Posture Statement)", POST)
setc(F, ec, "35", "ligne_source", "date_coupure", "2026-04-21", "2026-04-30", "A-ECO-03", "date du Posture Statement", POST)
setc(F, ec, "35", "ligne_source", "perimetre_inclus", "USSF ; +124 % vs FY2026 vote (selon DAF)",
     "USSF ; +124 % selon DAF (Posture Statement, PDF p. 2 : 'over the FY26 request') ; base FY2026 non chiffree par le DAF (implicite ~31,7 Md$) ; base a confirmer sur le Rollout Brief (non relu)",
     "A-ECO-03", "le +124 % est rattaché à la 'FY26 request' et non au voté", POST)
setc(F, ec, "36", "ligne_source", "statut_verification", "verified", "to_verify", "A-ECO-12", "source secondaire (Aerospace) : jamais verified", AERO)

# ================================================================== 3. COUCHES ET ORBITES (A-LAY-05 + mentions)
lf, ly = read("layers_orbits.csv")
F = "layers_orbits.csv"


def lay(key, col, expect, new, anomalie, regle, sources):
    setc(F, ly, key, "ligne_source", col, expect, new, anomalie, regle, sources)


M = "mention (A_VERIFIER) remplacée par une formulation sourcée"
lay("3", "types_satellites", "HAPS (A_VERIFIER)", "HAPS (station a 20-50 km d'altitude, point fixe nominal : definition UIT, RR 1.66A)", "A-LAY-05", M, "ITU-RR-2024")
lay("3", "source_id", "NOAA-LAYERS-2026", "NOAA-LAYERS-2026;ITU-RR-2024", "A-LAY-05", "source ajoutée", "ITU-RR-2024")
lay("6", "types_satellites", "VLEO / LEO (A_VERIFIER)",
    "VLEO (moins de 450 km selon l'ESA) ; la LEO ESA (moins de 2 000 km) depasse le sommet de la thermosphere", "A-LAY-05", M, "ESA-VLEO-2024;ESA-ORBITS-2020")
lay("6", "source_id", "NOAA-LAYERS-2026", "NOAA-LAYERS-2026;ESA-VLEO-2024;ESA-ORBITS-2020", "A-LAY-05", "sources ajoutées", "ESA-VLEO-2024;ESA-ORBITS-2020")
lay("8", "altitude_max_km", "", "450", "A-LAY-05", "borne ESA (VLEO < 450 km)", "ESA-VLEO-2024")
lay("8", "milieu_physique", "", "Altitudes inferieures a 450 km selon l'ESA (de 100 a environ 450 km, le plus souvent 250-350 km)", "A-LAY-05", "ligne sourcée", "ESA-VLEO-2024;ESA-VLEO-2023")
lay("8", "source_id", "", "ESA-VLEO-2024;ESA-VLEO-2023", "A-LAY-05", "source ajoutée", "ESA-VLEO-2024;ESA-VLEO-2023")
lay("10", "altitude_min_km", "", "600", "A-LAY-05", "altitude usuelle ESA (non une définition)", "ESA-ORBITS-2020")
lay("10", "altitude_max_km", "", "800", "A-LAY-05", "altitude usuelle ESA (non une définition)", "ESA-ORBITS-2020")
lay("10", "bornes_definies_par", "perigee_apogee", "altitude_typique", "A-LAY-05", "la SSO n'est pas définie par une altitude : bornes typiques", "ESA-ORBITS-2020")
lay("10", "milieu_physique", "", "Orbite heliosynchrone (Sentinel-2 : passage a 10:30 heure solaire locale moyenne) ; altitude usuelle de 600 a 800 km selon l'ESA", "A-LAY-05", "ligne sourcée", "ESA-ORBITS-2020;ESA-SENTINEL2-2026")
lay("10", "exemples_concrets", "", "Sentinel-2 (ESA) : 786 km, inclinaison 98,62 deg", "A-LAY-05", "exemple sourcé", "ESA-SENTINEL2-2026")
lay("10", "source_id", "", "ESA-ORBITS-2020;ESA-SENTINEL2-2026", "A-LAY-05", "source ajoutée", "ESA-ORBITS-2020;ESA-SENTINEL2-2026")
lay("11", "contraintes_principales", "Ceintures de radiations (A_VERIFIER)",
    "Ceintures de radiations de Van Allen, au-dessus de la LEO : l'ESA en fait la cause de la limite haute de 2 000 km", "A-LAY-05", M, "ESA-ORBITS-2020")
lay("11", "source_id", "ESA-SDUP-2026", "ESA-SDUP-2026;ESA-ORBITS-2020", "A-LAY-05", "source ajoutée", "ESA-ORBITS-2020")
lay("13", "exemples_concrets", "Altitudes 23 222 / 19 100 / 21 500 km a confirmer sur sources officielles",
    "Galileo : 23 222 km (ESA) ; GLONASS : 19 100 km nominal (ONU, ST/SPACE/75/Rev.1) ; BeiDou MEO : 21 528 km (CSNO)", "A-LAY-05",
    "altitudes confirmées ; BeiDou 21 528 km (et non 21 500)", "ESA-GALILEO-2026;UNOOSA-STSPACE75-2021;CSNO-BDSICD-2019")
lay("13", "altitude_min_km", "", "19100", "A-LAY-05", "altitude nominale la plus basse (GLONASS)", "UNOOSA-STSPACE75-2021")
lay("13", "altitude_max_km", "", "23222", "A-LAY-05", "altitude nominale la plus haute (Galileo)", "ESA-GALILEO-2026")
lay("13", "bornes_definies_par", "perigee_apogee", "altitude_typique", "A-LAY-05", "altitudes nominales de trois constellations, non une définition de régime", "")
lay("13", "source_id", "", "ESA-GALILEO-2026;UNOOSA-STSPACE75-2021;CSNO-BDSICD-2019", "A-LAY-05", "sources ajoutées", "ESA-GALILEO-2026;UNOOSA-STSPACE75-2021;CSNO-BDSICD-2019")
lay("14", "milieu_physique", "Inclinaison inferieure a 25 deg ; valeur 35 786 km non relevee explicitement (A_VERIFIER)",
    "Inclinaison inferieure a 25 deg ; bande de 35 586 a 35 986 km (ESA, rapport 2026) ; altitude nominale de 35 786 km selon l'ESA et la NASA", "A-LAY-05",
    "35 786 km sourcé (ESA, NASA) ; l'UIT ne fournit aucune altitude", "ESA-ORBITS-2020;NASA-ODSTD-2021")
lay("14", "types_satellites", "Telecoms, meteo, alerte", "Telecoms, meteo", "A-LAY-05", "'alerte' retiré : non sourcé (à rétablir avec une source)", "")
lay("14", "source_id", "ESA-SDUP-2026", "ESA-SDUP-2026;ESA-ORBITS-2020;NASA-ODSTD-2021", "A-LAY-05", "sources ajoutées", "ESA-ORBITS-2020;NASA-ODSTD-2021")
lay("16", "exemples_concrets", "Molniya (A_VERIFIER)", "Molniya (classee HEO par arbitrage editorial) : inclinaison 63,4 deg, excentricite 0,722, periode de 12 h (NASA)", "A-LAY-05", M, "NASA-ORBITCAT-2009")
lay("16", "source_id", "ESA-SDUP-2026", "ESA-SDUP-2026;NASA-ORBITCAT-2009", "A-LAY-05", "source ajoutée", "NASA-ORBITCAT-2009")
lay("18", "milieu_physique", "Particules piegees",
    "Particules energetiques piegees par le champ magnetique terrestre (NASA) ; bornes en altitude variables selon les documents NASA, non reprises ici", "A-LAY-05", "ligne sourcée (qualitative)", "NASA-RADBELTS-2013")
lay("18", "source_id", "", "NASA-RADBELTS-2013;ESA-ORBITS-2020", "A-LAY-05", "sources ajoutées", "NASA-RADBELTS-2013;ESA-ORBITS-2020")
lay("19", "milieu_physique", "Ordre de grandeur ~1,5 million de km pour L1/L2 (A_VERIFIER)",
    "Points de Lagrange Soleil-Terre L1 et L2 : environ 1,5 million de km de la Terre (NASA, ESA) ; espace cislunaire (NASA) : au-dela de l'orbite geosynchrone, sous influence Terre-Lune",
    "A-LAY-05", M, "NASA-WEBBL2-2021;NASA-ORBITCAT-2009;ESA-ORBITS-2020;NASA-CAHB-2026")
lay("19", "source_id", "", "NASA-WEBBL2-2021;NASA-ORBITCAT-2009;ESA-ORBITS-2020;NASA-CAHB-2026", "A-LAY-05", "sources ajoutées", "NASA-WEBBL2-2021;NASA-ORBITCAT-2009;ESA-ORBITS-2020;NASA-CAHB-2026")
# statut : règle générale, sauf dérogation
LAY_TO_VERIFY = {"16": "Molniya classée regime_orbital / HEO par arbitrage de l'éditeur ; reste to_verify tant que ses bornes (apogée ~39 400 km, calcul de l'audit, sous le seuil ESA de 40 002 km) ne sont pas sourcées en primaire"}
for r in ly:
    if r["ligne_source"] not in {d[1] for d in DIFF if d[0] == F}:
        continue
    free_text = json.dumps(r, ensure_ascii=False)
    new = "verified" if (sources_ok(r["source_id"]) and "A_VERIFIER" not in free_text and r["ligne_source"] not in LAY_TO_VERIFY) else "to_verify"
    reason = "règle : toutes les sources verified au registre et aucune mention A_VERIFIER" if new == "verified" else LAY_TO_VERIFY.get(r["ligne_source"], "une source n'est pas verified au registre")
    setc(F, ly, r["ligne_source"], "ligne_source", "statut_verification", None, new, "A-LAY-05", reason, r["source_id"])

# ================================================================== 4. ACTEURS (A-ACT-04)
af, ac = read("actors_5countries.csv")
F = "actors_5countries.csv"


def doubt(*cells):
    return any(re.search(r"a confirmer|a verifier", c) for c in cells)


def act(key, anomalie="A-ACT-04", **cols):
    """cols : colonne=(attendu, nouveau) ; 'sources' = (None, source_id) ; statut_verification calculé ensuite."""
    for col, (expect, new) in cols.items():
        setc(F, ac, key, "ligne_source", col, expect, new, anomalie, "sourcé (voir references_exactes.csv)", cols.get("source_id", (None, ""))[1])


act("7", programme_phare=("", "Orion ; GPS III ; Next Gen OPIR ; NGI"), source_id=("", "LMT-10K-2025"))
act("13", domaine_principal=("Lancement, connectivite LEO", "Lancement, connectivite LEO, IA"),
    statut_juridique_ou_jv=("Societe privee", "Societe cotee (Nasdaq : SPCX ; introduction en bourse en juin 2026)"), source_id=("", "SPCX-10Q-2026"))
act("15", source_id=("", "RKLB-10K-2025"))
act("22", source_id=("", "CNSA-ORG-2025"))
act("23", source_id=("", "CMSE-SITE-2026"))
act("24", statut_juridique_ou_jv=("Creation en avril 2024 a confirmer",
    "Arme de l'APL issue de la reforme annoncee par le ministere de la Defense le 2024-04-19 ; date de creation propre non precisee par la source"),
    source_id=("", "MND-PRESSER-2024"))
act("25", source_id=("", "CASC-PROFILE-2018"))
act("26", source_id=("", "CHINADAILY-CASIC-2019"))
act("29", programme_phare=("", "Zhuque-3"),
    statut_juridique_ou_jv=("Societe privee", "Societe par actions ; actionnariat et introduction en bourse (STAR Market) a confirmer"),
    source_id=("", "LANDSPACE-SITE-2026;SSE-LANDSPACE-2025"))
act("63", source_id=("", "RU-LAW215-2015"))
act("65", source_id=("", "INTERFAX-RKKE-2026;COMNEWS-ENERGIA-2025"))
act("66", source_id=("", "EU-REG429-2023"))
act("67", source_id=("", "OFAC-ACTION-2022"))
act("70", statut_juridique_ou_jv=("", "Societe a responsabilite limitee (OOO), groupe IKS Holding selon Kommersant (2025-01-18)"), source_id=("", "KOMMERSANT-1440-2025"))
act("36", source_id=("", "CNES-ENBREF-2026"))
act("38", source_id=("", "LEGIFRANCE-DGA-DECRET-2009;LEGIFRANCE-DGA-ARRETE-2024"))
act("39", statut_juridique_ou_jv=("JV Airbus / Safran", "JV Airbus / Safran (50 % / 50 %)"), source_id=("", "ARIANEGROUP-GOVERNANCE-2026;AIRBUS-PRINCIPAL-INVEST-2025"))
act("40", nom_acteur=("Airbus Defence and Space", "Airbus Defence and Space SAS"),
    statut_juridique_ou_jv=("Filiale Airbus", "Filiale Airbus (SAS ; integration globale a 100 %)"), source_id=("", "AIRBUS-PRINCIPAL-INVEST-2025"))
act("41", statut_juridique_ou_jv=("JV Thales / Leonardo ; projet Bromo a verifier",
    "JV Thales (67 %) / Leonardo (33 %) ; projet Bromo : MoU du 2025-10-23, conclusion definitive non constatee dans les sources lues"),
    source_id=("", "THALES-ALENIA-WHOWEARE-2026;AIRBUS-MOU-SPACE-2025"))
act("44", statut_juridique_ou_jv=("Filiale ArianeGroup (a confirmer)", "Filiale a 100 % d'ArianeGroup"), programme_phare=("", "Maia"),
    groupe_parent_a_confirmer=("True", "False"), source_id=("", "ARIANEGROUP-GROUPE-2026"))
act("52", statut_juridique_ou_jv=("Societe privee (franco-allemande)", "Societe privee (GmbH allemande ; filiale francaise a 100 %)"), source_id=("", "TEC-IMPRINT-2026"))
act("53", statut_juridique_ou_jv=("", "Association enregistree (e. V., droit prive) ; agence spatiale allemande par delegation legale (RAUEG)"),
    source_id=("", "DLR-IMPRESSUM-2026;GESETZE-RAUEG-1998"))
act("55", statut_juridique_ou_jv=("Societe cotee", "Societe cotee (SE ; Prime Standard Francfort)"), source_id=("", "OHB-LEGAL-NOTICE-2026;OHB-ADHOC-2026"))
act("56", statut_juridique_ou_jv=("Filiale Airbus", "Filiale Airbus (GmbH ; integration globale a 100 %)"), source_id=("", "AIRBUS-PRINCIPAL-INVEST-2025"))
act("58", source_id=("", "ESA-ISAR-SPECTRUM-2026"))
act("59", statut_juridique_ou_jv=("", "Societe par actions (AG) ; participation d'OHB SE de 56,8 % selon son rapport 2025"), groupe_parent=("", "OHB"),
    source_id=("", "OHB-GB-2025"))

# statut_verification : règle générale sur les lignes touchées, dérogations explicites
ACT_TO_VERIFY = {
    "23": "la source officielle n'établit ni le rattachement ni le caractère civil ou militaire ; arbitrage 'Militaire' non confirmé",
    "26": "source secondaire seulement (casic.com et SASAC inaccessibles)",
    "29": "statut privé et introduction en bourse non confirmés (prospectus SSE non ouvert)",
    "38": "aucun texte lu ne dit 'direction du ministère des Armées' : ouvrir defense.gouv.fr/dga à la main",
    "58": "forme juridique (SE) et caractère privé non établis par une source lue (fiches du registre des lobbyistes illisibles)",
    "63": "loi 215-FZ lue sur des copies tierces ; pravo.gov.ru à confirmer",
    "65": "sources secondaires seulement",
    "67": "l'OFAC confirme nom, forme JSC et lieu, pas le rattachement à Roscosmos",
    "70": "source secondaire seulement (Kommersant)",
}
touched = {d[1] for d in DIFF if d[0] == F}
for r in ac:
    k = r["ligne_source"]
    if k not in touched:
        continue
    ok = sources_ok(r["source_id"]) and k not in ACT_TO_VERIFY and not doubt(r["statut_juridique_ou_jv"], r["programme_phare"])
    new = "verified" if ok else "to_verify"
    reason = "règle : sources verified au registre, aucun doute résiduel" if ok else ACT_TO_VERIFY.get(k, "une source n'est pas verified au registre ou un doute subsiste dans le texte")
    setc(F, ac, k, "ligne_source", "statut_verification", None, new, "A-ACT-04", reason, r["source_id"])
    setc(F, ac, k, "ligne_source", "incertitude_texte", None, str(doubt(r["statut_juridique_ou_jv"], r["programme_phare"])), "A-ACT-04",
         "recalculé (même règle que corriger.py)", "")

# lots et indicateur publier_v1 (nouvelle colonne, en dernière position)
V1 = {"Etats-Unis": ["2", "3", "4", "5", "7", "13", "15"], "Chine": ["22", "23", "24", "25", "26", "29", "35"],
      "Russie": ["63", "64", "65", "66", "67", "68", "70"], "France": ["36", "37", "38", "39", "40", "41", "44"],
      "Allemagne": ["52", "53", "54", "55", "56", "58", "59"]}
v1_keys = {k for v in V1.values() for k in v}
af = af + ["publier_v1"]
lots = []
for r in ac:
    k = r["ligne_source"]
    in_v1 = k in v1_keys
    if in_v1 and r["statut_verification"] == "verified":
        r["publier_v1"], lot, motif = "true", "V1", ""
    elif in_v1:
        r["publier_v1"], lot, motif = "false", "V1 non confirme", ACT_TO_VERIFY.get(k, "source primaire non confirmée")
    else:
        r["publier_v1"], lot, motif = "false", "Backlog", "hors V1 : non sourcé, masqué tant qu'il n'est pas sourcé"
    lots.append({"ligne_source": k, "pays": r["pays"], "nom_acteur": r["nom_acteur"], "lot": lot,
                 "statut_verification": r["statut_verification"], "publier_v1": r["publier_v1"], "motif": motif, "source_id": r["source_id"]})
    DIFF.append((F, k, "publier_v1", "(colonne absente)", r["publier_v1"], f"lot {lot}", "A-ACT-04", r["source_id"]))

# ================================================================== écriture
write("counterspace_matrix.csv", cf, cs)
write("economy_metrics.csv", ef, ec)
write("layers_orbits.csv", lf, ly)
write("actors_5countries.csv", af, ac)
for name in ("economy_metrics_exclues.csv", "counterspace_contexte.csv"):
    shutil.copyfile(os.path.join(corrige, name), os.path.join(out_dir, name))
# journal complet = journal d'origine + entrées du patch (même schéma que corrections_appliquees.csv)
jf, jrows = read("corrections_appliquees.csv")
for d in DIFF:
    jrows.append({"fichier": d[0], "ligne_source": d[1], "colonne": d[2], "avant": d[3], "apres": d[4], "regle": "patch documentaire : " + d[5], "anomalie": d[6]})
write("corrections_appliquees.csv", jf, jrows)
write("diff_cellules.csv", ["fichier", "cle", "colonne", "avant", "apres", "regle", "anomalie", "sources"],
      [dict(zip(["fichier", "cle", "colonne", "avant", "apres", "regle", "anomalie", "sources"], d)) for d in DIFF], folder=patch_dir)
write("actors_lots.csv", ["ligne_source", "pays", "nom_acteur", "lot", "statut_verification", "publier_v1", "motif", "source_id"], lots, folder=patch_dir)

# ================================================================== références exactes (aucune colonne de page dans les CSV)
# Pagination SWF : « PDF p. N » = rang de page dans le PDF ; « (imprimé X) » = numéro chapitre-page ; SF : imprimé = PDF - 2 ; rapport de la Chambre : imprimé = PDF.
REFS = [
    # (fichier, cle, champ, source_id, reference exacte)
    ("counterspace_matrix.csv", "CS-12", "ligne", "SWF-2026", "§1.4 « Assessment », PDF p. 82 (imprimé 01-33), aucune note sur ce passage ; complément PDF p. 86 (01-37) : le site DoD de Stafford serait le plus probable, mais « no indication » que cela ait eu lieu ; synthèse PDF p. 22 (xxiv). SWF décrit une capacité technique (« possesses low-power laser systems »), sans essai ni emploi : statut 'documentee' ; « dazzle, and possibly blind » et frontière éblouissement/dommage imprévisible (PDF p. 83, 01-34) : type 'Dual' (arbitrage de l'éditeur, deux axes distincts)."),
    ("counterspace_matrix.csv", "CS-34", "ligne", "SWF-2026", "§1.4 « US-Specific DEW Program for Counterspace », PDF p. 84 (01-35), notes 259-261 ; suite MIRACL PDF p. 85 (01-36), notes 262-263. Événement historique (1997)."),
    ("counterspace_matrix.csv", "CS-35", "ligne", "SWF-2026", "§1.4 « Assessment », PDF p. 82 (01-33) ; « Current US DEW Developments », PDF p. 86-87 (01-37 et 01-38), notes 276-277 ; Raymond, juin 2021 : PDF p. 87 (01-38), notes 278-279 ; synthèse PDF p. 23 (xxv). Incohérence interne SWF : texte « fin février 2025 », note 277 datée du 6 février 2025 : seule l'année est sûre."),
    ("counterspace_matrix.csv", "CS-06", "ligne", "SWF-2026", "§3.4 « Specifics », PDF p. 188 (imprimé 03-27), notes 213 (DIA 2022) et 214 (fiche USSF, déc. 2025) ; cadre : « Assessment », PDF p. 187 (03-26) ; synthèse PDF p. 26 (xxviii). Allégation américaine relayée par SWF ; fiche USSF non ouverte (HTTP 403). SWF : « no additional evidence of real-world systems » (03-27)."),
    ("counterspace_matrix.csv", "CS-36", "ligne", "SWF-2026", "§3.4, PDF p. 188 (03-27), notes 208-209 (Chinese Optics, déc. 2013). Essai rapporté, non corroboré ; SWF écrit seulement « blinding »."),
    ("counterspace_matrix.csv", "CS-37", "ligne", "SWF-2026", "§3.4, PDF p. 189 (03-28), note 226 (NTD News, 3 avr. 2025) ; cadre : PDF p. 187 (03-26), « USSF officials have claimed… no further information has emerged »."),
    ("counterspace_matrix.csv", "CS-18", "ligne", "SWF-2026", "§2.4, PDF p. 149-150 (imprimé 02-36 et 02-37), notes 305-310 ; synthèse PDF p. 25 (xxvii). SWF : Peresvet « unlikely powerful enough to destroy », « likely capable of temporarily dazzling » ; l'opérationnalité en 2020 est une déclaration russe, « no evidence to support that claim » (02-37)."),
    ("counterspace_matrix.csv", "CS-38", "ligne", "SWF-2026", "§2.4, PDF p. 148 (02-35), notes 294-301 (essai 2009, annulation 2020) ; PDF p. 149 (02-36), notes 302-304. SWF : on ignore si la mission était d'éblouir ou d'endommager (d'où 'Dual') ; « no indication that an operational capability has been yet achieved » (02-35)."),
    ("counterspace_matrix.csv", "CS-39", "ligne", "SWF-2026", "§2.4 « Kalina Upgrade to Krona », PDF p. 150 (02-37), notes 313-314 ; imagerie : fig. 17-27, PDF p. 337 (17-27). SWF : « indications that Russia may be upgrading » : présumé."),
    ("counterspace_matrix.csv", "CS-25", "ligne", "SWF-2026", "§7.4, PDF p. 225 (imprimé 07-04), notes 32-43 ; BLOOMLASE : note 38 (LPM 2024-2030, avril 2023). Ligne scindée : BLOOMLASE (cette ligne), FLAMHE (CS-40)."),
    ("counterspace_matrix.csv", "CS-40", "ligne", "SWF-2026", "§7.4, PDF p. 225 (07-04), note 39 ; §7.1, PDF p. 222 (07-01), notes 5 et 9 (moyen non cinétique, sans débris). SWF : « It is unclear whether these are meant to be destructive laser weapons or those used as countermeasures » : d'où 'Dual'."),
    ("counterspace_matrix.csv", "CS-30", "ligne", "SWF-2026", "§8.4, PDF p. 236 (imprimé 08-02), note 15 (Reuters, 6 févr. 2026). Année 2026 (et non 2025). SWF écrit « interfere with… but not create debris » : 'Non_destructif' est une inférence signalée. Chapitre Allemagne entièrement nouveau en 2026 (changelog PDF p. 38)."),
    ("counterspace_matrix.csv", "CS-15", "vecteur_swf ; source_id", "SWF-2026", "SWF 2026 classe le satellite nucléaire russe (Kosmos 2553) en DEW : §2.4 « Potential Nuclear Directed Energy Weapon », PDF p. 151-152 (02-38 et 02-39), notes 327-343 ; changelog PDF p. 35 (xxxvii). Vecteur passé de 'Co-orbital' à 'DEW' (arbitrage de l'éditeur : alignement sur la taxonomie SWF) ; statut 'preoccupation' et type 'Destructif' soutenus par SWF. La ligne reste to_verify : UN-SPV9630 n'est pas verified au registre."),
    ("economy_metrics.csv", "5", "valeur ; perimetre_inclus", "SF-GSE-2026", "PDF p. 4 (imprimé p. 2) : « 141 billion » et « 53 global government space budgets » ; tableau « Government Space Budgets, 2025 », PDF p. 40 (imprimé p. 38) : total 140 865 565 685 USD, +7,4 %. Le tableau est une image : lue à l'écran."),
    ("economy_metrics.csv", "6", "valeur ; perimetre_inclus", "SF-GSE-2026", "PDF p. 4 (imprimé p. 2) ; tableau PDF p. 40 (imprimé p. 38) : États-Unis 78 343 695 218 USD, +1,4 %."),
    ("economy_metrics.csv", "7", "note_bas_de_tableau", "SF-GSE-2026", "NOTE DE BAS DE TABLEAU (front-end) : " + NOTE_57 + " Références : 57 % : PDF p. 3 (imprimé p. 1), une seule occurrence, sans note ni méthode ; tableau PDF p. 40 (imprimé p. 38)."),
    ("economy_metrics.csv", "7", "annexe_audit", "SF-GSE-2026", "ANNEXE D'AUDIT (ne pas afficher) : " + HYPOTHESE_57),
    ("economy_metrics.csv", "8", "valeur ; perimetre_inclus", "SF-GSE-2026", "PDF p. 39 (imprimé p. 37) : Chine, estimation SF, 19 Md USD ; tableau PDF p. 40 (imprimé p. 38) : 19 003 684 306 USD, +10,3 %, source « Space Foundation estimate based on GDP »."),
    ("economy_metrics.csv", "32", "source_id ; perimetre_inclus", "HOUSE-HRPT119-652", "H. Rept. 119-652 (H.R. 8845), PDF p. 94 : NASA 24 438 336 000 USD, « equal to the fiscal year 2026 enacted level ». Reconduction exacte du FY2026 : pas une erreur de saisie. Pas de crédit FY2027 voté au 2026-12-06."),
    ("economy_metrics.csv", "(NASA Science)", "ligne ajoutée", "HOUSE-HRPT119-652", "H. Rept. 119-652, PDF p. 95 : Science 6 000 000 000 USD, soit 1 250 000 000 USD sous le niveau FY2026 voté (7 250 M USD). La reconduction du total NASA masque cette baisse."),
    ("economy_metrics.csv", "34", "valeur ; perimetre_inclus", "AERO-CSPS-FY27", "Aerospace CSPS (source secondaire), PDF p. 2 et p. 7 : FY2026 = 26,1 Md USD de crédits de base + environ 5,9 Md USD de réconciliation = 32 Md USD. Le 31,9 d'origine n'avait aucune source qui le porte ; la ligne reste to_verify jusqu'à lecture du Rollout Brief DAF."),
    ("economy_metrics.csv", "35", "source_id ; perimetre_inclus", "DAF-POSTURE-FY27", "Posture Statement DAF FY2027, PDF p. 2 : USSF 71,1 Md USD, « a 124% increase over the FY26 request » ; DAF 338,8 Md USD (+38 % sur un FY26 voté de 246,3 Md USD). Le +124 % porte sur la demande FY26, non sur le voté ; aucun montant FY26 voté pour l'USSF dans ce document. Rollout Brief DAF non relu."),
    ("economy_metrics.csv", "36", "statut_verification", "AERO-CSPS-FY27", "Aerospace CSPS, PDF p. 2 et p. 7 : FY2027 = 59,2 + 12,1 = 71,3 Md USD. Source secondaire : passe à to_verify."),
]
refs_rows = [dict(zip(("fichier", "cle", "champ", "source_id", "reference_exacte", "origine"), r + ("page exacte relevée",))) for r in REFS]
new_ids = {a["source_id"] for a in ajouts["ajouts"]}
for fichier, rows in (("layers_orbits.csv", ly), ("actors_5countries.csv", ac)):
    done = {d[1] for d in DIFF if d[0] == fichier and d[2] != "publier_v1"}
    for r in rows:
        if r["ligne_source"] not in done:
            continue
        for s in r["source_id"].split(";"):
            if s in new_ids:
                refs_rows.append({"fichier": fichier, "cle": r["ligne_source"], "champ": "source_id", "source_id": s,
                                  "reference_exacte": reg[s]["note"], "origine": "note du registre (page exacte quand elle y figure)"})
write("references_exactes.csv", ["fichier", "cle", "champ", "source_id", "reference_exacte", "origine"], refs_rows, folder=patch_dir)

# contrôle : tous les source_id cités existent au registre
cited = set()
for rows in (ec, ly, ac, cs):
    for r in rows:
        cited |= {s for s in r["source_id"].split(";") if s}
missing = sorted(s for s in cited if s not in reg)
if missing:
    raise SystemExit(f"source_id cités mais absents du registre : {missing}")
print(f"{len(DIFF)} modifications journalisées ; {len(cited)} source_id cités, tous au registre (existant ou ajouts).")
for fich in ("economy_metrics.csv", "counterspace_matrix.csv", "layers_orbits.csv", "actors_5countries.csv"):
    n = len([d for d in DIFF if d[0] == fich])
    print(f"  {fich} : {n} entrées")
pub = [r for r in lots if r["publier_v1"] == "true"]
print(f"publier_v1 = true : {len(pub)} / {len(lots)} (V1 = {len(v1_keys)})")
