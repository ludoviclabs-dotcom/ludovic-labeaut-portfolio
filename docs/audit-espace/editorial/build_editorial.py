# -*- coding: utf-8 -*-
"""Assemble et contrôle data/editorial_chapters.json à partir de ch1.py ... ch6.py.

Usage : python docs/audit-espace/editorial/build_editorial.py
Contrôles : balises (note, term, fig), identifiants du glossaire, sources du registre,
cohérence statut de note / statut des sources, longueur des sections (250 à 400 mots),
chapo (2 phrases au plus), 3 points « à retenir ». Sort en code 1 à la première série d'erreurs.
"""
import sys, re, json, io, os, collections
sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ch1 import CH1
from ch2 import CH2
from ch3 import CH3
from ch4 import CH4
from ch5 import CH5
from ch6 import CH6
REPO = os.path.normpath(os.path.join(HERE, '..', '..', '..')).replace(os.sep, '/') + '/'
reg = {s['source_id']: s for s in json.load(io.open(REPO + 'data/sources_registry.json', encoding='utf-8'))['sources']}
glo = {}
for th in json.load(io.open(REPO + 'docs/audit-espace/patch/fichiers/glossary.json', encoding='utf-8')):
    for k, v in th.items():
        if isinstance(v, list):
            for e in v: glo[e['id']] = e['terme']
NB, NN = '\u00a0', '\u202f'
def typo(s):
    parts = re.split(r'(\{\{[^}]*\}\})', s)
    for i in range(0, len(parts), 2):
        p = parts[i]
        while True:
            q = re.sub(r'(\d) (\d{3})(?!\d)', r'\1' + NN + r'\2', p)
            if q == p: break
            p = q
        p = re.sub(r' ([;!?])', NN + r'\1', p)
        p = p.replace(' :', NB + ':').replace('« ', '«' + NB).replace(' »', NB + '»')
        p = re.sub(r'(\d) (%|km\b|Md\b|M\b|°C|h\b|degrés|ans\b|jours\b|milliards?\b|millions?\b|miles\b|pieds\b|satellites\b|voix\b)', r'\1' + NB + r'\2', p)
        p = re.sub(r'\b(Md|M) (USD|EUR)\b', r'\1' + NB + r'\2', p)
        p = re.sub(r'\bh (\d)', 'h' + NB + r'\1', p)
        p = re.sub(r'\bp\. (?=[\dC])', 'p.' + NB, p)
        p = re.sub(r'\bno (\d)', 'n°' + NB + r'\1', p)
        parts[i] = p
    return ''.join(parts)
FIGS = {'1.1', '2.1', '2.2', '4.1', '5.1', '6.1'}
errors, report, out_ch = [], [], []
def plain(s):
    s = re.sub(r'\{\{note:[^}]*\}\}', '', s)
    s = re.sub(r'\{\{term:[^|}]*\|([^}]*)\}\}', r'\1', s)
    return re.sub(r'\{\{fig:[^}]*\}\}', '', s)
for ch in (CH1, CH2, CH3, CH4, CH5, CH6):
    cid = ch['chapter_id']; order = []; terms = collections.Counter()
    texts = [p for s in ch['sections'] for p in s['paragraphes']] + ch['a_retenir']
    for t in texts + [ch['chapo'], ch['titre']] + [x for n in ch['notes'].values() for x in n[:2]]:
        if '"' in t: errors.append((cid, 'guillemet droit', t[:60]))
        if '  ' in t: errors.append((cid, 'double espace', t[:60]))
    for t in texts:
        for k in re.findall(r'\{\{note:([^}]*)\}\}', t):
            if k not in ch['notes']: errors.append((cid, 'note inconnue', k))
            elif k not in order: order.append(k)
        for k in re.findall(r'\{\{term:([^|}]*)\|', t):
            terms[k] += 1
            if k not in glo: errors.append((cid, 'terme inconnu', k))
        for k in re.findall(r'\{\{fig:([^}]*)\}\}', t):
            if k not in FIGS: errors.append((cid, 'figure inconnue', k))
        for m in re.findall(r'\{\{(?!note:|term:|fig:)[^}]*\}\}', t): errors.append((cid, 'balise inconnue', m))
    for k, n in terms.items():
        if n > 1: errors.append((cid, 'terme balisé plusieurs fois', k))
    for k in ch['notes']:
        if k not in order: errors.append((cid, 'note jamais appelée', k))
    num = {k: i + 1 for i, k in enumerate(order)}
    def renum(t): return re.sub(r'\{\{note:([^}]*)\}\}', lambda m: '{{note:%d}}' % num[m.group(1)], t)
    if len(re.findall(r'[.!?](?:\s|$)', ch['chapo'])) > 2: errors.append((cid, 'chapo > 2 phrases', ''))
    if '{{' in ch['chapo']: errors.append((cid, 'balise dans le chapo', ''))
    if not 3 <= len(ch['sections']) <= 4: errors.append((cid, 'nombre de sections', len(ch['sections'])))
    if len(ch['a_retenir']) != 3: errors.append((cid, 'a_retenir', len(ch['a_retenir'])))
    secs = []
    for s in ch['sections']:
        w = sum(len(plain(p).split()) for p in s['paragraphes'])
        report.append((cid, s['section_id'], w, len([p for p in s['paragraphes'] if not p.startswith('{{fig')])))
        if not 250 <= w <= 400: errors.append((cid, 'longueur section ' + s['section_id'], w))
        for p in s['paragraphes']:
            if '{{fig' in p and not re.fullmatch(r'\{\{fig:[\d.]+\}\}', p): errors.append((cid, 'figure hors paragraphe dédié', p[:40]))
        secs.append({'section_id': s['section_id'], 'titre': typo(s['titre']), 'paragraphes': [typo(renum(p)) for p in s['paragraphes']]})
    notes = []
    for k in order:
        titre, texte, src, statut = ch['notes'][k]
        for sid in src:
            if sid not in reg: errors.append((cid, 'source absente du registre', sid))
            elif statut == 'verified' and reg[sid]['statut'] != 'verified': errors.append((cid, 'note verified, source to_verify', k + ' / ' + sid))
        if statut == 'editorial' and src: errors.append((cid, 'note éditoriale avec source', k))
        if statut != 'editorial' and not src: errors.append((cid, 'note sans source', k))
        if statut == 'to_verify' and 'vérifier' not in texte: errors.append((cid, 'réserve absente du texte de la note', k))
        notes.append({'id': num[k], 'titre_court': typo(titre), 'texte': typo(texte), 'source_ids': src, 'statut': statut})
    out_ch.append({'chapter_id': cid, 'numero': ch['numero'], 'titre': typo(ch['titre']), 'chapo': typo(ch['chapo']),
                   'sections': secs, 'margin_notes': notes, 'a_retenir': [typo(renum(t)) for t in ch['a_retenir']]})
    report.append((cid, 'notes', len(notes), collections.Counter(n['statut'] for n in notes)))
    report.append((cid, 'termes', len(terms), sorted(terms)))
for r in report: print(r)
if errors:
    for e in errors: print('ERREUR', e)
    sys.exit(1)
doc = {
 'meta': {
  'titre': "Module éditorial Espace : texte des chapitres",
  'langue': 'fr', 'version': '0.3', 'etat': "Six chapitres rédigés et validés ; chapitre 6 révisé après la passe de sourçage primaire des dépendances (lot 3)",
  'date_coupure_dossier': '2026-12-06', 'genere_le': '2026-12-07',
  'donnees': ['docs/audit-espace/patch/fichiers/layers_orbits.csv', 'docs/audit-espace/patch/fichiers/timeline_1957_2026.csv', 'docs/audit-espace/patch/fichiers/economy_metrics.csv', 'docs/audit-espace/patch/fichiers/dependencies.csv', 'docs/audit-espace/patch/fichiers/actors_5countries.csv', 'docs/audit-espace/patch/fichiers/counterspace_matrix.csv', 'docs/audit-espace/patch/fichiers/counterspace_contexte.csv', 'docs/audit-espace/patch/fichiers/glossary.json', 'data/sources_registry.json'],
  'balises': {
   '{{term:id|texte}}': "Premier emploi, dans le chapitre, d'un terme du glossaire ; id = identifiant de glossary.json.",
   '{{note:N}}': "Renvoi à la note marginale N du même chapitre (margin_notes[].id) ; un même numéro peut être appelé plusieurs fois.",
   '{{fig:X.Y}}': "Point d'insertion d'une figure, seul dans son paragraphe. fig:2.2 désigne le comparateur de périmètres économiques."
  },
  'statuts_des_notes': {
   'verified': "Les faits cités dans le texte principal reposent sur des sources toutes vérifiées au registre.",
   'to_verify': "Au moins un fait cité repose sur une ligne ou une source à vérifier ; la réserve figure dans le texte de la note.",
   'editorial': "Choix ou calcul du dossier, sans source externe."
  },
  'typographie': "Espaces insécables (U+00A0) et fines insécables (U+202F) déjà posées dans les textes ; les balises ne sont pas modifiées."
 },
 'chapters': out_ch
}
io.open(REPO + 'data/editorial_chapters.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')
print('OK', sum(r[2] for r in report if isinstance(r[1], str) and r[1][0].isdigit()), 'mots de corps de texte')
