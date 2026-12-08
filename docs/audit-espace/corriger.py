"""Copies corrigées des CSV du module Espace : corrections mécaniques uniquement.

Usage : python -I corriger.py <dossier des CSV originaux> <dossier de sortie>

Ne modifie jamais les originaux. Ne touche à aucune valeur qui demande de relire
une source (57 %, 31,9, +124 %, 24 438, pays de The Exploration Company...).
Chaque changement de valeur est consigné dans corrections_appliquees.csv ;
chaque ligne garde son numéro d'origine dans ligne_source (en-tête = ligne 1).
"""
import json, os, re, sys
import pandas as pd

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
AV = "A_VERIFIER"
journal = []


def load(name):
    df = pd.read_csv(os.path.join(src, name), dtype=str, keep_default_na=False)
    df.insert(0, "ligne_source", range(2, len(df) + 2))
    return df


def log(fichier, ligne, colonne, avant, apres, regle, anomalie):
    journal.append(dict(fichier=fichier, ligne_source=ligne, colonne=colonne,
                        avant=avant, apres=apres, regle=regle, anomalie=anomalie))


def blank_placeholders(df, fichier, cols, anomalie):
    for c in cols:
        for i in df.index[df[c] == AV]:
            log(fichier, df.at[i, "ligne_source"], c, AV, "", "A_VERIFIER remplacé par une valeur vide", anomalie)
            df.at[i, c] = ""


def has_doubt(text):
    return bool(re.search(r"a confirmer|a verifier", text))


def save(df, name):
    df.to_csv(os.path.join(out, name), index=False, encoding="utf-8", lineterminator="\n")


reg = json.load(open(os.path.join(src, "sources_registry.json"), encoding="utf-8"))
src_status = {s["source_id"]: s["statut"] for s in reg["sources"]}

# ---------------------------------------------------------------- economy_metrics
F = "economy_metrics.csv"
eco = load(F)
num = eco["valeur"].str.fullmatch(r"-?\d+(\.\d+)?")
excl = eco[~num].copy()
excl["motif_exclusion"] = excl["valeur"].map(lambda v: "valeur classifiée" if v == "CLASSIFIE" else "valeur à vérifier")
for _, r in excl.iterrows():
    log(F, r["ligne_source"], "(ligne)", r["valeur"], "déplacée vers economy_metrics_exclues.csv",
        "ligne sans valeur numérique exclue de l'import", "A-ECO-07")
eco = eco[num].copy()

# valeur_md : la valeur ramenée en milliards de sa devise (aucune conversion de devise)
def to_md(r):
    v = float(r["valeur"])
    if r["unite"] == "M":
        return round(v / 1000, 6)
    if r["unite"] == "Md":
        return v
    return None
eco["valeur_md"] = eco.apply(to_md, axis=1)

# période : debut, fin, type
def periode(r):
    a, ind, per = r["annee"], r["indicateur"], r["perimetre_inclus"]
    if m := re.fullmatch(r"FY(\d{4})", a):
        return m[1], m[1], "exercice_federal"
    if m := re.fullmatch(r"(\d{4})-(\d{4})", a):
        return m[1], m[2], "cumul_pluriannuel"
    if re.fullmatch(r"\d{4}", a):
        if ind.lower().startswith("projection"):
            return a, a, "projection"
        if "d'ici" in per.lower() or "trajectoire" in ind.lower():
            return "", a, "horizon"
        return a, a, "annee_civile"
    return "", "", ""
eco[["periode_debut", "periode_fin", "type_periode"]] = eco.apply(lambda r: pd.Series(periode(r)), axis=1)

# précision de date_coupure (valeur inchangée)
eco["date_coupure_precision"] = eco["date_coupure"].map(
    lambda d: "jour" if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) else "mois" if re.fullmatch(r"\d{4}-\d{2}", d)
    else "annee" if re.fullmatch(r"\d{4}", d) else "")

# code_indicateur stable (le libellé de la source reste dans indicateur)
CODES = {
    "Economie spatiale totale": "economie_spatiale_totale",
    "Economie spatiale": "economie_spatiale_totale",
    "Budgets publics (53 pays)": "budgets_publics_spatiaux_monde",
    "Depenses publiques": "budgets_publics_spatiaux_monde",
    "Budgets publics spatiaux": "budgets_publics_spatiaux_monde",
    "Part des budgets publics mondiaux": "part_budgets_publics_monde",
}
def slug(s):
    s = re.sub(r"\(.*?\)", "", s.lower())
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")
eco["code_indicateur"] = eco["indicateur"].map(lambda s: CODES.get(s, slug(s)))

# famille d'agrégation : même règle que q_mixing ; deux lignes de la même famille ne se somment pas
def famille(r):
    ind, z, u = r["indicateur"], r["pays_ou_zone"], r["unite"]
    il = ind.lower()
    if "economie spatiale" in il and "projection" not in il and "croissance" not in il:
        return "economie_spatiale_monde"
    if il.startswith("projection"):
        return "projections"
    if z == "Monde" and ("budgets publics" in il or il.startswith("depenses publiques")) and u == "Md":
        return "budgets_publics_monde"
    if il.startswith("part des budgets publics"):
        return "part_etats_unis"
    if il.startswith("nasa"):
        return "nasa"
    if il.startswith(("ussf", "sda", "nssl")):
        return "ussf_daf"
    return {"France": "france_spatial", "Allemagne": "allemagne_spatial", "Europe": "europe_budget"}.get(z, "")
eco["famille_agregation"] = eco.apply(famille, axis=1)

save(eco, F)
save(excl, "economy_metrics_exclues.csv")

# ---------------------------------------------------------------- actors_5countries
F = "actors_5countries.csv"
act = load(F)
act["incertitude_texte"] = act.apply(lambda r: has_doubt(r["statut_juridique_ou_jv"]) or has_doubt(r["programme_phare"]), axis=1)
blank_placeholders(act, F, ["programme_phare", "statut_juridique_ou_jv", "source_id"], "A-ACT-05")

# groupe_parent : extrait du texte déjà présent dans statut_juridique_ou_jv
def parent(s):
    if m := re.match(r"Filiale (.+?)( \(a confirmer\))?$", s):
        return m[1], bool(m[2])
    if m := re.match(r"JV (.+?)( ;.*)?$", s):
        return m[1].replace(" / ", " + "), False
    if m := re.match(r"Groupe (.+?)( \(a confirmer\))?$", s):
        return m[1], bool(m[2])
    if m := re.match(r"Rachat par (\S+)", s):
        return m[1], "a confirmer" in s
    return "", False
act[["groupe_parent", "groupe_parent_a_confirmer"]] = act.apply(lambda r: pd.Series(parent(r["statut_juridique_ou_jv"])), axis=1)

# sous_categorie pour Public_Militaire, déduite de domaine_principal (categorie inchangée)
def sous_cat(r):
    if r["categorie"] != "Public_Militaire":
        return ""
    d = r["domaine_principal"].lower()
    if re.search(r"militaire|defense|renseignement|armement", d):
        return "Militaire"
    if re.search(r"civil|agence spatiale|recherche", d):
        return "Civil"
    return ""
act["sous_categorie"] = act.apply(sous_cat, axis=1)

# Arbitrage A-ACT-02 (décision éditoriale) : la CMSA est classée Militaire, par rattachement organique à l'APL,
# malgré ses missions de vols habités. Sans cette règle, sa sous-catégorie resterait vide.
for i in act.index[(act["nom_acteur"] == "CMSA") & (act["sous_categorie"] != "Militaire")]:
    log(F, act.at[i, "ligne_source"], "sous_categorie", act.at[i, "sous_categorie"], "Militaire",
        "arbitrage éditorial : rattachement organique à l'APL", "A-ACT-02")
    act.at[i, "sous_categorie"] = "Militaire"

# Arbitrage A-ACT-01 (décision éditoriale) : The Exploration Company est comptée en Allemagne
# (siège social GmbH à Munich) ; la France (établissement majeur à Mérignac) va dans pays_secondaire.
# RÈGLE : tous les comptages par pays s'appuient UNIQUEMENT sur la colonne `pays`.
# pays_secondaire est une information d'affichage : ne jamais la compter, sous peine de double comptage.
act["pays_secondaire"] = ""
for i in act.index[act["pays"] == "France/Allemagne"]:
    if act.at[i, "nom_acteur"] != "The Exploration Company":
        raise SystemExit("libellé France/Allemagne inattendu : arbitrage à revoir")
    log(F, act.at[i, "ligne_source"], "pays", "France/Allemagne", "Allemagne",
        "arbitrage éditorial : siège social GmbH à Munich ; comptage sur la seule colonne pays", "A-ACT-01")
    log(F, act.at[i, "ligne_source"], "pays_secondaire", "", "France",
        "arbitrage éditorial : établissement majeur à Mérignac", "A-ACT-01")
    act.at[i, "pays"] = "Allemagne"
    act.at[i, "pays_secondaire"] = "France"
save(act, F)

# ---------------------------------------------------------------- counterspace_matrix
F = "counterspace_matrix.csv"
cs = load(F)
cs.insert(1, "id", [f"CS-{n:02d}" for n in cs["ligne_source"]])
ctx = cs[~cs["pays"].isin(["Etats-Unis", "Chine", "Russie", "France", "Allemagne"])].copy()
for _, r in ctx.iterrows():
    log(F, r["ligne_source"], "(ligne)", r["pays"], "déplacée vers counterspace_contexte.csv",
        "ligne hors périmètre des cinq pays", "A-CS-06")
cs = cs[cs["pays"].isin(["Etats-Unis", "Chine", "Russie", "France", "Allemagne"])].copy()

def statut_cap(r):
    t = r["capacite_ou_evenement"].lower()
    if r["capacite_ou_evenement"] == AV:
        return "non_renseigne"
    if "renoncement" in t:
        return "engagement"
    if "interet pour" in t:
        return "interet"
    if "doctrine" in t:
        return "doctrine"
    if "preoccupation" in t:
        return "preoccupation"
    if re.search(r"prevu|envisage", t) or (r["annee"].isdigit() and int(r["annee"]) > 2026):
        return "planifiee"
    return "documentee"
cs["statut_capacite"] = cs.apply(statut_cap, axis=1)

for i in cs.index[cs["statut_capacite"] == "engagement"]:
    log(F, cs.at[i, "ligne_source"], "type_effet", cs.at[i, "type_effet"], "Sans_objet",
        "un renoncement n'a pas d'effet", "A-CS-01")
    cs.at[i, "type_effet"] = "Sans_objet"

cs["evenement_parent"] = ""
kasat = cs[cs["capacite_ou_evenement"].str.contains("KA-SAT")]
first = kasat[~kasat["capacite_ou_evenement"].str.startswith("Effet")]
if len(first) == 1:
    for i in kasat.index[kasat["capacite_ou_evenement"].str.startswith("Effet")]:
        cs.at[i, "evenement_parent"] = first.iloc[0]["id"]
        log(F, cs.at[i, "ligne_source"], "evenement_parent", "", first.iloc[0]["id"],
            "effet rattaché à l'événement KA-SAT", "A-CS-05")

blank_placeholders(cs, F, ["capacite_ou_evenement", "annee", "type_effet"], "A-CS-04")
save(cs, F)
save(ctx, "counterspace_contexte.csv")

# ---------------------------------------------------------------- layers_orbits
F = "layers_orbits.csv"
lay = load(F)
TYPES = {"Troposphere": "couche", "Stratosphere": "couche", "Mesosphere": "couche", "Thermosphere": "couche",
         "Exosphere": "couche", "Ligne de Karman (convention)": "convention",
         "Ceintures de Van Allen": "zone", "Cislunaire / points de Lagrange L1-L2": "zone"}
lay.insert(2, "type", lay["couche_ou_regime"].map(lambda n: TYPES.get(n, "regime_orbital")))

def row_status(r):
    ids = [s.strip() for s in r["source_id"].split(";") if s.strip()]
    ok = ids and all(src_status.get(s) == "verified" for s in ids)
    doubt = any(AV in str(r[c]) for c in lay.columns if c not in ("ligne_source", "type"))
    return "verified" if ok and not doubt else "to_verify"
lay["statut_verification"] = lay.apply(row_status, axis=1)

lay["borne_max_ouverte"] = lay["altitude_max_km"] == "SANS_BORNE"
for i in lay.index[lay["borne_max_ouverte"]]:
    log(F, lay.at[i, "ligne_source"], "altitude_max_km", "SANS_BORNE", "", "borne ouverte -> borne_max_ouverte = true", "A-LAY-02")
    lay.at[i, "altitude_max_km"] = ""

# régimes orbitaux ESA : un minimum à 0 n'est pas une altitude, c'est l'absence de borne de périgée
lay["bornes_definies_par"] = lay["type"].map(lambda t: "altitude" if t in ("couche", "convention") else "perigee_apogee" if t == "regime_orbital" else "")
for i in lay.index[(lay["type"] == "regime_orbital") & (lay["altitude_min_km"] == "0")]:
    log(F, lay.at[i, "ligne_source"], "altitude_min_km", "0", "", "régime orbital : pas de borne basse de périgée", "A-LAY-03")
    lay.at[i, "altitude_min_km"] = ""

blank_placeholders(lay, F, ["altitude_min_km", "altitude_max_km", "source_id", "milieu_physique",
                             "contraintes_principales", "types_satellites", "exemples_concrets"], "A-LAY-02")
save(lay, F)

# ---------------------------------------------------------------- journal
pd.DataFrame(journal).to_csv(os.path.join(out, "corrections_appliquees.csv"), index=False,
                             encoding="utf-8", lineterminator="\n")
print(f"{len(journal)} changements consignés")
for n in sorted(os.listdir(out)):
    print(" ", n, len(pd.read_csv(os.path.join(out, n), dtype=str)), "lignes")
