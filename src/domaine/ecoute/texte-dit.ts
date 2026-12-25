/*
 * Ce que la voix dit d'un texte écrit (lot E1, E1-D2). Un texte de carte est fait pour l'œil : la
 * voix lirait un sigle comme un mot, et tairait un tiret ou une flèche. Le texte dit les remplace par
 * des mots, une pause ou des lettres épelées. Un texte qui garde un signe ou une abréviation inconnus
 * n'a pas de son : sa carte ne s'écoute pas, plutôt que d'être mal dite.
 */

/** Les abréviations courantes. L'ordre compte : la plus longue d'abord. */
const ABREVIATIONS: readonly (readonly [string, string])[] = [
  ['v. Chr.', 'vor Christus'],
  ['n. Chr.', 'nach Christus'],
  ['z. B.', 'zum Beispiel'],
  ['d. h.', 'das heisst'],
  ['u. a.', 'unter anderem'],
  ['bzw.', 'beziehungsweise'],
  ['usw.', 'und so weiter'],
  ['etc.', 'et cetera'],
  ['ca.', 'circa'],
  ['Jh.', 'Jahrhundert'],
  ['gr.', 'griechisch'],
  ['lat.', 'lateinisch'],
  ['dt.', 'deutsch'],
  ['engl.', 'englisch'],
  ['Pl.', 'Plural'],
  ['Sg.', 'Singular'],
];

const GENRES: Readonly<Record<string, string>> = { m: 'maskulin', f: 'feminin', n: 'neutrum' };

const UNITES: Readonly<Record<string, string>> = {
  mmHg: 'Millimeter Quecksilbersäule',
  ml: 'Milliliter',
  dl: 'Deziliter',
  l: 'Liter',
  mmol: 'Millimol',
  mg: 'Milligramm',
  kg: 'Kilogramm',
  g: 'Gramm',
  mm: 'Millimeter',
  cm: 'Zentimeter',
  m: 'Meter',
  min: 'Minuten',
  h: 'Stunden',
};
const UNE_FOIS: Readonly<Record<string, string>> = { min: 'Minute', h: 'Stunde' };
const UNE_UNITE = Object.keys(UNITES).join('|');

/** Les signes qui se disent par un mot, ou par une pause. */
const SIGNES: readonly (readonly [RegExp, string])[] = [
  [/°\s?C(?!\p{L})/gu, ' Grad Celsius'],
  [/%/g, ' Prozent'],
  [/(?<=\d\.?)\s?–\s?(?=\d)/g, ' bis '],
  [/=/g, ' bedeutet '],
  [/\+/g, ' plus '],
  [/≥/g, ' mindestens '],
  [/≤/g, ' höchstens '],
  [/>/g, ' mehr als '],
  [/</g, ' weniger als '],
  [/·/g, '; '],
  [/[/→–—…]/g, ', '],
];

const CHIFFRES_ROMAINS: Readonly<Record<string, string>> = {
  II: '2',
  III: '3',
  IV: '4',
  VI: '6',
  VII: '7',
  VIII: '8',
  IX: '9',
  XI: '11',
  XII: '12',
};

/** Un sigle qui se lit comme un mot. */
const SIGLES_LUS: ReadonlySet<string> = new Set(['AIDS']);

const LANGUES: ReadonlySet<string> = new Set(['griechisch', 'lateinisch', 'deutsch']);

/**
 * Un cours suisse écrit « ss » pour « ß » : la voix raccourcirait la voyelle de « Gefäss ». Le « ß »
 * revient après une diphtongue, et dans les mots courants à voyelle longue. « -Mass » après un trait
 * d'union reste : c'est d'ordinaire le mot anglais.
 */
const ESZETT: readonly RegExp[] = [
  /(?<=ei|ie|äu)ss(?!ch|p)/giu,
  /(?<=(?<!\p{L})au)ss(?=en|er)/giu,
  /(?<=gro|grö|gefä|gemä|gesä|fu|fü|sto|stö|sü|blo|spa|mä)ss/giu,
  /(?<=(?<!-)ma)ss(?=nahm|einheit|stab|geb|(?!\p{L}))/giu,
  /(?<=stra|gliedma)ss(?=e)/giu,
];

const echapper = (texte: string): string => texte.replace(/[.]/g, '\\.').replace(/ /g, '\\s?');

function sansAbreviations(texte: string): string {
  let dit = texte;
  for (const [abreviation, mots] of ABREVIATIONS) {
    dit = dit.replace(new RegExp(`(?<![\\p{L}.])${echapper(abreviation)}`, 'gu'), mots);
  }
  return dit
    .replace(/\(([mfn])\.\)/g, (_tout, genre: string) => `(${GENRES[genre]})`)
    .replace(
      /(?<![\p{L}.])(?:\p{L}\.\s?){2,}/gu,
      // Les espaces en trop se retirent à la fin (`texteDit`).
      (lettres) => lettres.replace(/\./g, ' '),
    );
}

/** « Rezept(e) » se dit d'un seul mot ; toute autre parenthèse se dit entre deux pauses. */
function sansParentheses(texte: string): string {
  return texte
    .replace(/(?<=\p{L})\((\p{Ll}+)\)/gu, '$1')
    .replace(
      /\((\p{L}+)-?\)(\p{L})/gu,
      (_tout, debut: string, lettre: string) => debut + lettre.toLowerCase(),
    )
    .replace(/[()]/g, ', ');
}

/** Les morceaux d'un texte entre ses virgules et ses barres, sans les vides. */
const morceaux = (texte: string): string[] =>
  texte
    .split(/[,/]|\sund\s/)
    .map((morceau) => morceau.trim())
    .filter((morceau) => morceau !== '');

/**
 * Un suffixe s'annonce : « Endung heit ». Un préfixe aussi, mais seulement quand le texte n'est fait
 * que de préfixes : « Vor- und Nachspeise » en porte un qui n'en est pas un, comme la fin de
 * « Kochlöffel und -töpfe ».
 */
function affixesAnnonces(texte: string): string {
  const parties = morceaux(texte).filter((partie) => !LANGUES.has(partie));
  const queDesPrefixes = parties.every((partie) => /^\p{L}+-$/u.test(partie));
  const dit = queDesPrefixes ? texte.replace(/(\p{L}+)-/gu, 'Vorsilbe $1') : texte;
  return dit
    .replace(/(?<=\p{L}\s(?:und|oder)\s)-(?=\p{L})/gu, '')
    .replace(/(?<![\p{L}\d])-(?=\p{L})/gu, 'Endung ');
}

/** « 5 mg/l » : les unités se disent après un nombre, ou après une autre unité. */
function unitesDites(texte: string): string {
  const mot = (unite: string): string => UNITES[unite];
  const pro = (unite: string): string => ` pro ${UNE_FOIS[unite] ?? UNITES[unite]}`;
  return texte
    .replace(
      new RegExp(`(?<=\\d)\\s?(${UNE_UNITE})?/(${UNE_UNITE})(?!\\p{L})`, 'gu'),
      (_tout, une: string | undefined, autre: string) =>
        (une === undefined ? '' : ` ${mot(une)}`) + pro(autre),
    )
    .replace(
      new RegExp(`(?<=\\d)\\s?(${UNE_UNITE})(?!\\p{L})`, 'gu'),
      (_tout, une: string) => ` ${mot(une)}`,
    );
}

/** Un mot à épeler : au moins deux capitales, une capitale après une minuscule, ou un chiffre collé. */
function motDit(mot: string): string {
  if (SIGLES_LUS.has(mot)) return mot;
  const romain = CHIFFRES_ROMAINS[mot];
  if (romain !== undefined) return romain;
  const aEpeler = /\p{L}.*\p{Lu}|\p{L}\d|\d\p{L}/u.test(mot);
  return aEpeler ? [...mot.matchAll(/\d+|\p{L}/gu)].join(' ') : mot;
}

/** Un signe que la voix ne dirait pas, ou une abréviation que rien n'a remplacée. */
function indicible(texte: string): boolean {
  return (
    /[^\p{Script=Latin}\d\s.,;:?!'’-]/u.test(texte) ||
    /(?<!\p{L})\p{L}{1,3}\.(?!$)/u.test(texte) ||
    /^\p{L}+\.$/u.test(texte) ||
    // En fin de texte, « da. » est un mot ; deux ou trois consonnes sont une abréviation.
    /(?<!\p{L})[b-df-hj-np-tv-xz]{2,3}\./iu.test(texte)
  );
}

/**
 * Le texte que la voix dit pour `texte`, ou `undefined` s'il n'a pas de son : le cours n'est pas en
 * allemand, seule langue de la voix, ou le texte garde quelque chose d'indicible.
 */
export function texteDit(texte: string, langue: string): string | undefined {
  if (langue !== 'de') return undefined;
  const sansGuillemets = texte.replace(/[«»„“”"]/g, '');
  let dit = affixesAnnonces(sansParentheses(sansAbreviations(sansGuillemets)));
  for (const double of ESZETT) dit = dit.replace(double, 'ß');
  dit = unitesDites(dit);
  for (const [signe, mots] of SIGNES) dit = dit.replace(signe, mots);
  dit = dit
    .replace(/[\p{L}\d]+/gu, motDit)
    .replace(/\s+/g, ' ')
    .replace(/\s(?=[,;:.?!])/g, '')
    .replace(/[,;]{2,}/g, (suite) => (suite.includes(';') ? ';' : ','))
    .replace(/^[,;\s]+|[,;:\s]+$/g, '')
    .replace(/,(?=[.?!:])/g, '');
  if (dit === '' || indicible(dit)) return undefined;
  return /[.?!]$/.test(dit) ? dit : `${dit}.`;
}
