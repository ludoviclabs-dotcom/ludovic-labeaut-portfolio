"""Exécute verify_corrige.sql sur docs/audit-espace/corrige/ ; sort avec le code 1 si un contrôle est KO.

Usage : python -I docs/audit-espace/verify_corrige.py
"""
import os, re, sys
import duckdb

sys.stdout.reconfigure(encoding='utf-8')

here = os.path.dirname(os.path.abspath(__file__))
os.chdir(here)  # les chemins du SQL sont relatifs à docs/audit-espace/
sql = open("verify_corrige.sql", encoding="utf-8").read()
setup, *blocks = re.split(r"^-- @name: ", sql, flags=re.M)
con = duckdb.connect()
con.execute(setup)

ko = 0
for b in blocks:
    name, body = b.split("\n", 1)
    cur = con.execute(body)
    cols = [d[0] for d in cur.description]
    rows = cur.fetchall()
    print(f"\n## {name.strip()}")
    print(" | ".join(cols))
    for r in rows:
        print(" | ".join("" if v is None else str(v) for v in r))
        if name.strip() == "controles" and r[-1] == "KO":
            ko += 1
print(f"\n{'ECHEC' if ko else 'OK'} : {ko} contrôle(s) KO")
sys.exit(1 if ko else 0)
