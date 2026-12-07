"""Exécute verify_corrige.sql sur un dossier de copies corrigées ; sort avec le code 1 si un contrôle est KO.

Usage :
    python -I docs/audit-espace/verify_corrige.py                      # copies corrigées (corrige/)
    python -I docs/audit-espace/verify_corrige.py patch/fichiers       # patch documentaire + lot 2
    python -I docs/audit-espace/verify_corrige.py patch/fichiers --registre "<chemin>/sources_registry.json"
Le dossier est relatif à docs/audit-espace/ (ou absolu).
Registre : par défaut le registre unifié data/sources_registry.json (racine du dépôt), utilisé tel quel.
Avec --registre, un autre registre est lu en lecture seule ; s'il s'agit de l'ancien registre (lot 0, sans les ajouts),
il est complété par patch/sources_registry_ajouts.json, lot2/sources_lot2.json et lot3/sources_lot3.json
(ajouts + modifications),
comme le fait lot2/fusion_registre.py.
Lot 2 : si timeline_1957_2026.csv, dependencies.csv et glossary.json sont dans le dossier, leurs contrôles s'exécutent
(bloc controles_lot2) et leurs source_id entrent dans le contrôle d'intégrité référentielle.
"""
import csv, json, os, re, sys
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
root = os.path.abspath(os.path.join(here, '..', '..'))
if registre_path is None:
    registre_path = os.path.join(root, 'data', 'sources_registry.json')
os.chdir(here)  # les chemins du SQL sont relatifs à docs/audit-espace/
folder = folder.replace('\\', '/')
sql = open("verify_corrige.sql", encoding="utf-8").read().replace('{DIR}', folder)
setup, *blocks = re.split(r"^-- @name: ", sql, flags=re.M)
con = duckdb.connect()
con.execute(setup)

has_patch = 'publier_v1' in [r[0] for r in con.execute("DESCRIBE actors").fetchall()]
LOT2 = ['timeline_1957_2026.csv', 'dependencies.csv', 'glossary.json']
has_lot2 = all(os.path.exists(os.path.join(folder, f)) for f in LOT2)

# --- registre -------------------------------------------------------------------------------------------------
CHAMPS_REGISTRE = ['source_id', 'emetteur', 'nature', 'titre_original', 'date_publication', 'date_coupure_donnees',
                   'identifiant_perenne', 'url_canonique', 'niveau', 'statut']
aj = json.load(open(os.path.join(here, 'patch', 'sources_registry_ajouts.json'), encoding='utf-8'))
lot2_path = os.path.join(here, 'lot2', 'sources_lot2.json')
lot3_path = os.path.join(here, 'lot3', 'sources_lot3.json')
ajouts_ids = {a['source_id'] for a in aj['ajouts']}
for _p in (lot2_path, lot3_path):
    if os.path.exists(_p):
        ajouts_ids |= {a['source_id'] for a in json.load(open(_p, encoding='utf-8')).get('ajouts', [])}
sources = json.load(open(registre_path, encoding='utf-8'))['sources']
reg = {}
for s in sources:
    reg.setdefault(s['source_id'], []).append(s)
if not {a['source_id'] for a in aj['ajouts']} <= set(reg):  # ancien registre (lot 0) : on applique les lots 1 à 3
    lots = [aj] + [json.load(open(_p, encoding='utf-8')) for _p in (lot2_path, lot3_path) if os.path.exists(_p)]
    for lot in lots:
        for a in lot.get('ajouts', []):
            reg.setdefault(a['source_id'], []).append(a)
        for m in lot.get('modifications', []):
            reg[m['source_id']] = [{**reg[m['source_id']][0], **m['champs']}]
con.execute("CREATE TABLE registre(source_id VARCHAR, statut VARCHAR, niveau VARCHAR, ajout BOOLEAN, champs_manquants INTEGER)")
con.executemany("INSERT INTO registre VALUES (?, ?, ?, ?, ?)",
                [(k, s.get('statut'), s.get('niveau'), k in ajouts_ids, sum(c not in s for c in CHAMPS_REGISTRE))
                 for k, lst in reg.items() for s in lst])

# --- source_id cités hors des 4 vues historiques ---------------------------------------------------------------
complement = []  # (fichier, cle, id_source, statut_verification)


def cite(fichier, cle, source_id, statut):
    for sid in (source_id or '').split(';'):
        if sid.strip():
            complement.append((fichier, cle, sid.strip(), statut))


def read_rows(name):
    p = os.path.join(folder, name)
    if not os.path.exists(p):
        return []
    with open(p, encoding='utf-8-sig', newline='') as f:  # un BOM éventuel est signalé par le contrôle d'encodage
        return list(csv.DictReader(f))


for r in read_rows('counterspace_contexte.csv'):
    cite('counter_contexte', r['id'], r['source_id'], r['statut_verification'])
exclues_sans_source = 0  # lignes écartées de l'import faute de source : A_VERIFIER est la valeur inconnue du registre
for r in read_rows('economy_metrics_exclues.csv'):
    if (r['source_id'] or 'A_VERIFIER') == 'A_VERIFIER':
        exclues_sans_source += 1
    else:
        cite('economy_exclues', r['ligne_source'], r['source_id'], r['statut_verification'])
con.execute(f"CREATE TABLE exclues_sans_source AS SELECT {exclues_sans_source} AS n")
for r in read_rows('layers_orbits.csv'):
    if 'repere_source_id' in r:
        cite('layers_repere', r['ligne_source'], r['repere_source_id'], r['repere_statut_verification'])

# --- lot 2 ------------------------------------------------------------------------------------------------------
PHRASE = re.compile(r'[.!?…](?=\s+[«"A-ZÀ-ÖØ-Þ0-9]|\s*$)')


def phrases(t):
    return len(PHRASE.findall((t or '').strip()))


if has_lot2:
    con.execute("CREATE TABLE fichiers(fichier VARCHAR, bom BOOLEAN, crlf BOOLEAN, utf8_ok BOOLEAN)")
    for f in LOT2 + ['layers_orbits.csv']:
        raw = open(os.path.join(folder, f), 'rb').read()
        try:
            raw.decode('utf-8')
            ok = True
        except UnicodeDecodeError:
            ok = False
        con.execute("INSERT INTO fichiers VALUES (?, ?, ?, ?)", (f, raw.startswith(b'\xef\xbb\xbf'), b'\r\n' in raw, ok))
    glo = json.load(open(os.path.join(folder, 'glossary.json'), encoding='utf-8-sig'))
    con.execute("""CREATE TABLE glossaire(theme VARCHAR, id VARCHAR, terme VARCHAR, sigle VARCHAR, definition_courte VARCHAR,
                   explication_detaillee VARCHAR, source_id VARCHAR, statut_verification VARCHAR,
                   phrases_definition INTEGER, phrases_explication INTEGER)""")
    for t in glo:
        for e in t['entrees']:
            con.execute("INSERT INTO glossaire VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        (t['theme'], e.get('id'), e.get('terme'), e.get('sigle'), e.get('definition_courte'),
                         e.get('explication_detaillee'), e.get('source_id'), e.get('statut_verification'),
                         phrases(e.get('definition_courte')), phrases(e.get('explication_detaillee'))))
            cite('glossary', e.get('id'), e.get('source_id'), e.get('statut_verification'))
    for r in read_rows('timeline_1957_2026.csv'):
        cite('timeline', r['event_id'], r['source_id'], r['statut_verification'])
    for r in read_rows('dependencies.csv'):
        cite('dependencies', r['dep_id'], r['source_id'], r['statut_verification'])

con.execute("CREATE TABLE cites_complement(fichier VARCHAR, cle VARCHAR, id_source VARCHAR, statut_verification VARCHAR)")
if complement:
    con.executemany("INSERT INTO cites_complement VALUES (?, ?, ?, ?)", complement)

PATCH_ONLY = {'controles_patch', 'acteurs_publies'}
LOT2_ONLY = {'vues_lot2', 'controles_lot2'}
ko = 0
for b in blocks:
    name, body = b.split("\n", 1)
    name = name.strip()
    if name in PATCH_ONLY and not has_patch:
        continue
    if name in LOT2_ONLY and not has_lot2:
        continue
    if name.startswith('vues_'):
        con.execute(body)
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
print(f"\nRegistre : {os.path.relpath(registre_path, root) if registre_path.startswith(root) else registre_path}"
      f" ; lot 2 {'contrôlé' if has_lot2 else 'absent du dossier'}")
print(f"\n{'ECHEC' if ko else 'OK'} : {ko} contrôle(s) KO")
sys.exit(1 if ko else 0)
