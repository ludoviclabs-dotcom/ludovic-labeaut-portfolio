"""Exécute verify_corrige.sql sur un dossier de copies corrigées ; sort avec le code 1 si un contrôle est KO.

Usage :
    python -I docs/audit-espace/verify_corrige.py                      # copies corrigées (corrige/)
    python -I docs/audit-espace/verify_corrige.py patch/fichiers --registre "<chemin>/sources_registry.json"
Le dossier est relatif à docs/audit-espace/ (ou absolu). Avec --registre, le registre existant est lu en lecture seule
et complété par patch/sources_registry_ajouts.json (ajouts + modifications) pour contrôler les source_id cités.
"""
import json, os, re, sys
import duckdb

sys.stdout.reconfigure(encoding='utf-8')

args = sys.argv[1:]
registre_path = None
if '--registre' in args:
    i = args.index('--registre')
    registre_path = os.path.abspath(args[i + 1])
    del args[i:i + 2]
folder = args[0] if args else 'corrige'

here = os.path.dirname(os.path.abspath(__file__))
os.chdir(here)  # les chemins du SQL sont relatifs à docs/audit-espace/
folder = folder.replace('\\', '/')
sql = open("verify_corrige.sql", encoding="utf-8").read().replace('{DIR}', folder)
setup, *blocks = re.split(r"^-- @name: ", sql, flags=re.M)
con = duckdb.connect()
con.execute(setup)

has_patch = 'publier_v1' in [r[0] for r in con.execute("DESCRIBE actors").fetchall()]
if registre_path:
    reg = {s['source_id']: {'statut': s['statut'], 'ajout': False}
           for s in json.load(open(registre_path, encoding='utf-8'))['sources']}
    aj = json.load(open(os.path.join(here, 'patch', 'sources_registry_ajouts.json'), encoding='utf-8'))
    for a in aj['ajouts']:
        reg[a['source_id']] = {'statut': a['statut'], 'ajout': True}
    for m in aj['modifications']:
        reg[m['source_id']] = {**reg[m['source_id']], **({'statut': m['champs']['statut']} if 'statut' in m['champs'] else {})}
    con.execute("CREATE TABLE registre(source_id VARCHAR, statut VARCHAR, ajout BOOLEAN)")
    con.executemany("INSERT INTO registre VALUES (?, ?, ?)", [(k, v['statut'], v['ajout']) for k, v in reg.items()])

PATCH_ONLY = {'controles_patch', 'acteurs_publies'}
ko = 0
for b in blocks:
    name, body = b.split("\n", 1)
    name = name.strip()
    if name in PATCH_ONLY and not has_patch:
        continue
    if name == 'controles_registre' and not registre_path:
        continue
    cur = con.execute(body)
    cols = [d[0] for d in cur.description]
    rows = cur.fetchall()
    print(f"\n## {name}")
    print(" | ".join(cols))
    for r in rows:
        print(" | ".join("" if v is None else str(v) for v in r))
        if name.startswith("controles") and r[-1] == "KO":
            ko += 1
print(f"\n{'ECHEC' if ko else 'OK'} : {ko} contrôle(s) KO")
sys.exit(1 if ko else 0)
