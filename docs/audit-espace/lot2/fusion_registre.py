"""Fusionne le registre des sources (lot 0) et les ajouts du patch documentaire (lot 1), puis les ajouts du lot 2,
en un registre unique : data/sources_registry.json (UTF-8 sans BOM, LF).

Usage :
    python -I docs/audit-espace/lot2/fusion_registre.py "<chemin>/sources_registry.json"

Règles (mode_integration du lot 1, appliqué tel quel) :
- chaque objet de « ajouts » est ajouté à sources[] ; aucun source_id existant n'est supprimé ;
- pour « modifications », seuls les champs listés dans « champs » sont remplacés ;
- dédoublonnage sur source_id : un ajout dont le source_id existe déjà est refusé (arrêt en erreur) ;
- aucun champ n'est créé : chaque source garde exactement les champs de traçabilité du registre
  (source_id, emetteur, nature, titre_original, date_publication, date_coupure_donnees,
  identifiant_perenne, url_canonique, niveau, statut, note facultative).
Le lot 2 (docs/audit-espace/lot2/sources_lot2.json) et le lot 3 (docs/audit-espace/lot3/sources_lot3.json)
suivent le même format que le lot 1.
"""
import json, os, sys

sys.stdout.reconfigure(encoding='utf-8')
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, '..', '..', '..'))

CHAMPS = ['source_id', 'emetteur', 'nature', 'titre_original', 'date_publication', 'date_coupure_donnees',
          'identifiant_perenne', 'url_canonique', 'niveau', 'statut', 'note']
OBLIGATOIRES = set(CHAMPS) - {'note'}


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def check_fields(s, origine):
    keys = set(s)
    if not OBLIGATOIRES <= keys or not keys <= set(CHAMPS):
        raise SystemExit(f"{origine} {s.get('source_id')} : champs non conformes "
                         f"(manquants {sorted(OBLIGATOIRES - keys)}, en trop {sorted(keys - set(CHAMPS))})")
    return {k: s[k] for k in CHAMPS if k in s}  # ordre canonique


def apply(sources, lot, origine):
    index = {s['source_id']: i for i, s in enumerate(sources)}
    for a in lot.get('ajouts', []):
        if a['source_id'] in index:
            raise SystemExit(f"{origine} : doublon de source_id {a['source_id']}")
        index[a['source_id']] = len(sources)
        sources.append(check_fields(a, origine))
    for m in lot.get('modifications', []):
        if m['source_id'] not in index:
            raise SystemExit(f"{origine} : modification d'un source_id absent {m['source_id']}")
        s = sources[index[m['source_id']]]
        for k, v in m['champs'].items():
            if k not in CHAMPS or k == 'source_id':
                raise SystemExit(f"{origine} : champ non modifiable {k} ({m['source_id']})")
            s[k] = v
        sources[index[m['source_id']]] = check_fields(s, origine)


base = load(sys.argv[1])
sources = [check_fields(s, 'lot 0') for s in base['sources']]
apply(sources, load(os.path.join(here, '..', 'patch', 'sources_registry_ajouts.json')), 'lot 1')
lot2 = os.path.join(here, 'sources_lot2.json')
if os.path.exists(lot2):
    apply(sources, load(lot2), 'lot 2')
lot3 = os.path.join(here, '..', 'lot3', 'sources_lot3.json')
if os.path.exists(lot3):
    apply(sources, load(lot3), 'lot 3')

ids = [s['source_id'] for s in sources]
assert len(ids) == len(set(ids))
out = {
    'genere_le': '2026-12-07',
    'lot': "Registre unifié : lot 0 (consolidation documentaire), lot 1 (levée des anomalies documentaires), "
           "lot 2 (couche données : frise, dépendances, glossaire, repères physiques), "
           "lot 3 (sourçage primaire des dépendances)",
    'conventions': base['conventions'],
    'sources': sources,
}
dest = os.path.join(root, 'data', 'sources_registry.json')
os.makedirs(os.path.dirname(dest), exist_ok=True)
with open(dest, 'w', encoding='utf-8', newline='\n') as f:
    f.write(json.dumps(out, ensure_ascii=False, indent=2) + '\n')
urls = {}
for s in sources:
    u = s['url_canonique']
    if u and u != 'A_VERIFIER':
        urls.setdefault(u, []).append(s['source_id'])
dup_urls = {u: v for u, v in urls.items() if len(v) > 1}
print(f"{len(sources)} sources écrites dans {os.path.relpath(dest, root)} ; URL partagées : {dup_urls or 'aucune'}")
