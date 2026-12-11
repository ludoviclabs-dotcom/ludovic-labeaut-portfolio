// Sous-titres calés à partir des coupures du storyboard (champ subtitle_lines : une ligne = un bloc).
//
// Le texte n'est jamais modifié ni recoupé : chaque ligne du storyboard devient un bloc, dans l'ordre.
// Seul le minutage est estimé. Il suit la voix de la séquence :
//   - le poids de chaque mot est celui de sa forme parlée (tts_text), donc « 13 318 » pèse autant que
//     « treize mille trois cent dix-huit » ; les mots du sous-titre sont rattachés à ceux du tts_text
//     par alignement sur les mots communs ;
//   - les virgules et les deux-points pèsent un peu plus (petite respiration) ;
//   - les balises <break time="Xs" /> du tts_text sont des silences réels : le bloc précédent s'éteint
//     avant la pause, le suivant s'allume après.
// Le temps de parole est la durée mesurée du mp3 moins ces silences.

const POIDS_VIRGULE = 2.4; // en lettres équivalentes (≈ 0,15 s)
const POIDS_DEUX_POINTS = 5; // ≈ 0,3 s

const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]/g, "");
const aDesChiffres = (s) => /\d/.test(s);

// Mots parlés du tts_text avec leur poids et la pause qui les suit (en secondes).
const motsParles = (tts) => {
  const brut = tts.replace(/<break\s+time="([\d.]+)s"\s*\/>/g, " \u23f8$1 ").split(/\s+/).filter(Boolean);
  const mots = [];
  for (const t of brut) {
    if (t.startsWith("\u23f8")) {
      if (mots.length) mots[mots.length - 1].pauseSec += Number(t.slice(1));
      continue;
    }
    const lettres = norm(t).length;
    let poids = lettres;
    if (/[,]$/.test(t)) poids += POIDS_VIRGULE;
    if (/[:;]$/.test(t) || t === ":" || t === ";") poids += POIDS_DEUX_POINTS;
    mots.push({ texte: t, cle: norm(t), poids, pauseSec: 0 });
  }
  return mots;
};

// Rattache chaque mot du sous-titre à un morceau de la parole. Renvoie, pour chaque mot, son poids
// et la pause qui le suit.
const aligner = (motsSous, parles) => {
  const poids = motsSous.map(() => 0);
  const pause = motsSous.map(() => 0);
  const proprio = parles.map(() => -1);
  let j = 0;
  let enAttente = []; // mots chiffrés ou symboles, sans équivalent direct
  const donner = (indices, de, a) => {
    // Distribue les mots parlés [de, a[ entre les mots du sous-titre en attente (au prorata du nombre de caractères).
    const total = indices.reduce((s, i) => s + Math.max(1, motsSous[i].length), 0);
    for (let k = de; k < a; k++) {
      // Chaque mot parlé revient au mot du sous-titre qui couvre sa part de la plage.
      const frac = (k - de + 0.5) / Math.max(1, a - de);
      let cumul = 0;
      let choisi = indices[indices.length - 1];
      for (const i of indices) {
        cumul += Math.max(1, motsSous[i].length) / total;
        if (frac <= cumul) {
          choisi = i;
          break;
        }
      }
      poids[choisi] += parles[k].poids;
      proprio[k] = choisi;
    }
  };
  motsSous.forEach((mot, i) => {
    const cle = norm(mot);
    const ancrable = cle.length > 0 && !/^\d+$/.test(cle);
    if (ancrable) {
      let k = -1;
      for (let m = j; m < Math.min(parles.length, j + 40); m++) {
        if (parles[m].cle === cle) {
          k = m;
          break;
        }
      }
      if (k >= 0) {
        if (enAttente.length) {
          donner(enAttente, j, k);
        } else if (k > j) {
          // mots parlés sans équivalent écrit : ils reviennent au mot précédent
          const prec = i > 0 ? i - 1 : i;
          for (let m = j; m < k; m++) {
            poids[prec] += parles[m].poids;
            proprio[m] = prec;
          }
        }
        enAttente = [];
        poids[i] += parles[k].poids;
        proprio[k] = i;
        j = k + 1;
        return;
      }
    }
    if (aDesChiffres(mot) || cle.length === 0) enAttente.push(i);
    else poids[i] += mot.length; // mot écrit sans équivalent parlé : poids de ses lettres
  });
  if (enAttente.length) donner(enAttente, j, parles.length);
  else
    for (let m = j; m < parles.length; m++) {
      // reste de la parole : il revient au dernier mot du sous-titre
      const dernier = motsSous.length - 1;
      poids[dernier] += parles[m].poids;
      proprio[m] = dernier;
    }
  parles.forEach((p, k) => {
    if (p.pauseSec && proprio[k] >= 0) pause[proprio[k]] += p.pauseSec;
  });
  // Un mot sans poids (symbole isolé comme « % ») reçoit un poids minimal pour garder sa place dans le minutage.
  return { poids: poids.map((p, i) => (p > 0 ? p : Math.max(1, norm(motsSous[i]).length * 0.5))), pause };
};

// Espaces insécables : « 5 000 », « 60 % », « 440 M$ » ne sont jamais coupés à l'affichage.
export const insecable = (s) =>
  s.replace(/(\d) (?=\d{3}\b)/g, "$1\u00a0").replace(/ (?=(%|M\$|Md\$|\$|¥)(\s|$|[.,;:]))/g, "\u00a0");

// seq : séquence du storyboard (subtitle_lines, tts_text). paroleSec : durée de la voix (mp3) ou, sans
// audio, durée de parole estimée. debutSec : décalage du début de la voix dans la séquence.
export const blocsDepuisLignes = (seq, paroleSec, debutSec, dureeMinSec = 1.2) => {
  const lignes = seq.subtitle_lines;
  const mots = []; // { texte, ligne }
  lignes.forEach((l, n) => l.split(/\s+/).filter(Boolean).forEach((m) => mots.push({ texte: m, ligne: n })));
  const parles = motsParles(seq.tts_text);
  const { poids, pause } = aligner(mots.map((m) => m.texte), parles);
  const silences = pause.reduce((s, p) => s + p, 0);
  const parole = Math.max(paroleSec * 0.5, paroleSec - silences);
  const total = poids.reduce((s, p) => s + p, 0);
  let t = debutSec;
  const blocs = lignes.map((texte) => ({ debutSec: null, finSec: null, texte }));
  mots.forEach((m, i) => {
    const d = (poids[i] / total) * parole;
    const b = blocs[m.ligne];
    if (b.debutSec === null) b.debutSec = t;
    t += d;
    b.finSec = t;
    t += pause[i];
  });
  // Durée minimale de lecture : on prolonge un bloc trop bref dans le silence qui suit, jamais sur le suivant.
  blocs.forEach((b, i) => {
    const suivant = blocs[i + 1]?.debutSec ?? Infinity;
    if (b.finSec - b.debutSec < dureeMinSec) {
      b.finSec = Math.max(b.finSec, Math.min(b.debutSec + dureeMinSec, suivant - 0.04, debutSec + paroleSec + 0.4));
    }
  });
  return blocs.map((b) => ({
    debutSec: Math.round(b.debutSec * 100) / 100,
    finSec: Math.round(Math.max(b.finSec, b.debutSec + 0.2) * 100) / 100,
    texte: insecable(b.texte),
  }));
};
