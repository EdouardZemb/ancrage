/*
 * La notation courte d'un extrait de musique (lot MU1, MU1-D3) : un sous-ensemble de la notation ABC,
 * dont l'unité est la noire. « C » est le do du milieu, « c » celui d'au-dessus ; une virgule descend
 * une majuscule d'une octave, une apostrophe monte une minuscule. « ^ », « _ » et « = » précèdent la
 * note qu'ils altèrent. Un accord s'écrit entre crochets, un silence « z ». La durée suit : « 2 » une
 * blanche, « /2 » ou « / » une croche, « 3/2 » une noire pointée. « | » ferme une mesure, « & » ouvre
 * une seconde voix. Deux notes collées sont liées par leur barre, comme en ABC.
 */

export type Lettre = 'c' | 'd' | 'e' | 'f' | 'g' | 'a' | 'b';

/** Une note écrite : `octave` 4 est celle du do du milieu ; `alteration` n'existe que si elle est écrite. */
export interface NoteEcrite {
  lettre: Lettre;
  octave: number;
  alteration?: -1 | 0 | 1;
}

/** Une note, un accord, ou un silence (`notes` vide). `duree` se compte en doubles croches. */
export interface Evenement {
  notes: NoteEcrite[];
  duree: number;
  /** Collé à l'événement d'avant, dans la même mesure. */
  liee: boolean;
}

/** Les voix d'une portée, chacune en mesures. */
export type Lecture =
  { ok: true; voix: Evenement[][][] } | { ok: false; position: number; raison: string };

const OCTAVE_LA_PLUS_BASSE = 1;
const OCTAVE_LA_PLUS_HAUTE = 8;
const NOTES_D_UN_ACCORD = 5;

class Refus extends Error {
  constructor(
    readonly position: number,
    readonly raison: string,
  ) {
    super(raison);
  }
}

function inattendu(texte: string, position: number): Refus {
  // Le caractère entier : un signe hors du plan de base tient en deux unités.
  const caractere = String.fromCodePoint(texte.codePointAt(position) as number);
  return new Refus(position, `caractère inattendu « ${caractere} »`);
}

function estUneLettre(x: string | undefined): boolean {
  // Stryker disable next-line ConditionalExpression: équivalent, la fin du texte n'est pas dans la liste non plus
  return x !== undefined && 'CDEFGABcdefgab'.includes(x);
}

/** Une note, son altération et ses marques d'octave comprises. Rend la position qui la suit. */
function lireUneNote(texte: string, depart: number): [NoteEcrite, number] {
  let i = depart;
  const signe = texte[i];
  const alteration = signe === '^' ? 1 : signe === '_' ? -1 : signe === '=' ? 0 : undefined;
  if (alteration !== undefined) i++;
  const ecrite = texte[i];
  if (!estUneLettre(ecrite)) throw new Refus(depart, 'altération sans note');
  i++;
  const haute = ecrite === ecrite.toLowerCase();
  const marque = haute ? "'" : ',';
  let octave = haute ? 5 : 4;
  while (texte[i] === marque) {
    octave += haute ? 1 : -1;
    i++;
  }
  if (octave < OCTAVE_LA_PLUS_BASSE || octave > OCTAVE_LA_PLUS_HAUTE) {
    throw new Refus(depart, 'note hors de la portée');
  }
  const note: NoteEcrite = { lettre: ecrite.toLowerCase() as Lettre, octave };
  if (alteration !== undefined) note.alteration = alteration;
  return [note, i];
}

function lireUnAccord(texte: string, depart: number): [NoteEcrite[], number] {
  const notes: NoteEcrite[] = [];
  let i = depart + 1;
  while (texte[i] !== ']') {
    if (i >= texte.length) throw new Refus(depart, 'accord sans crochet fermant');
    if (!estUneLettre(texte[i]) && !'^_='.includes(texte[i])) throw inattendu(texte, i);
    const [note, suite] = lireUneNote(texte, i);
    if (notes.some((x) => x.lettre === note.lettre && x.octave === note.octave)) {
      throw new Refus(i, 'note répétée dans un accord');
    }
    notes.push(note);
    i = suite;
  }
  if (notes.length === 0) throw new Refus(depart, 'accord vide');
  if (notes.length > NOTES_D_UN_ACCORD) throw new Refus(depart, 'accord de plus de cinq notes');
  return [notes, i + 1];
}

/** La durée écrite à `depart`, en doubles croches. `debut` est la place de ce qu'elle suit. */
function lireUneDuree(texte: string, depart: number, debut: number): [number, number] {
  // Le motif accepte le vide : il se lit toujours, et dès le premier caractère.
  const ecrite = (/\d*(?:\/\d*)?/.exec(texte.slice(depart)) as RegExpExecArray)[0];
  // Une seule écriture par durée, sauf la croche : deux extraits égaux s'écrivent pareil.
  const durees: Record<string, number> = {
    '/4': 1,
    '/2': 2,
    '/': 2,
    '3/4': 3,
    '': 4,
    '3/2': 6,
    '2': 8,
    '3': 12,
    '4': 16,
  };
  if (!Object.hasOwn(durees, ecrite)) throw new Refus(debut, `durée inconnue « ${ecrite} »`);
  return [durees[ecrite], depart + ecrite.length];
}

function lire(texte: string): Evenement[][][] {
  const voix: Evenement[][][] = [[[]]];
  let separateur: number | undefined;
  let colle = false;
  const mesure = () => voix[voix.length - 1][voix[voix.length - 1].length - 1];
  const fermer = (position: number) => {
    if (mesure().length === 0) throw new Refus(position, 'mesure vide');
    separateur = position;
    colle = false;
  };
  let i = 0;
  while (i < texte.length) {
    const x = texte[i];
    if (/\s/.test(x)) {
      colle = false;
      i++;
    } else if (x === '|') {
      fermer(i);
      voix[voix.length - 1].push([]);
      i++;
    } else if (x === '&') {
      fermer(i);
      if (voix.length === 2) throw new Refus(i, 'plus de deux voix');
      voix.push([[]]);
      i++;
    } else {
      let notes: NoteEcrite[] = [];
      let suite = i + 1;
      if (x === '[') [notes, suite] = lireUnAccord(texte, i);
      else if (estUneLettre(x) || '^_='.includes(x)) {
        const [note, apres] = lireUneNote(texte, i);
        [notes, suite] = [[note], apres];
      } else if (x !== 'z') throw inattendu(texte, i);
      const [duree, fin] = lireUneDuree(texte, suite, i);
      mesure().push({ notes, duree, liee: colle });
      colle = true;
      i = fin;
    }
  }
  if (mesure().length === 0) {
    if (separateur === undefined) throw new Refus(0, 'aucune note');
    throw new Refus(separateur, 'mesure vide');
  }
  return voix;
}

/** Les voix écrites dans `texte`, ou la place et la raison du premier refus. */
export function lireLesVoix(texte: string): Lecture {
  try {
    return { ok: true, voix: lire(texte) };
  } catch (erreur) {
    if (erreur instanceof Refus) {
      return { ok: false, position: erreur.position, raison: erreur.raison };
    }
    throw erreur;
  }
}
