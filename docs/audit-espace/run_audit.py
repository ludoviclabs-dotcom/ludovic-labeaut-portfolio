"""Exécute audit_queries.sql sur les CSV du module Espace et écrit un JSON par requête.

Usage : python run_audit.py <dossier des CSV> <dossier de sortie>
Chaque JSON vaut {rows, meta} ; meta contient le texte SQL exact de la requête.
"""
import json, os, re, sys, math
import duckdb

csv_dir, out_dir = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
sql = open(os.path.join(here, "audit_queries.sql"), encoding="utf-8").read()
setup, *blocks = re.split(r"^-- @name: ", sql, flags=re.M)

os.makedirs(out_dir, exist_ok=True)
os.chdir(csv_dir)
con = duckdb.connect()
con.execute(setup)

INPUTS = {
    "q_profile": "economy_metrics.csv, actors_5countries.csv, counterspace_matrix.csv, layers_orbits.csv",
    "q_mixing": "economy_metrics.csv", "q_sf_vs_nova": "economy_metrics.csv",
    "q_i1_us_share": "economy_metrics.csv", "q_i2_france": "economy_metrics.csv",
    "q_i3_actors": "actors_5countries.csv", "q_i4_matrix": "counterspace_matrix.csv",
}

def clean(v):
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    return v

for b in blocks:
    name, body = b.split("\n", 1)
    name = name.strip()
    text = "-- " + name + "\n" + body.strip()
    cur = con.execute(body)
    cols = [d[0] for d in cur.description]
    rows = [{c: clean(v) for c, v in zip(cols, r)} for r in cur.fetchall()]
    meta = [
        {"label": "audit_queries.sql", "value": setup.strip() + "\n\n" + text, "type": "code", "lang": "sql"},
        {"label": "Input", "value": INPUTS.get(name, "")},
        {"label": "Moteur", "value": "DuckDB " + duckdb.__version__},
    ]
    with open(os.path.join(out_dir, name + ".json"), "w", encoding="utf-8") as f:
        json.dump({"rows": rows, "columns": cols, "meta": meta}, f, ensure_ascii=False, indent=1)
    print(f"\n## {name} ({len(rows)} lignes)")
    for r in rows:
        print("  ", r)
