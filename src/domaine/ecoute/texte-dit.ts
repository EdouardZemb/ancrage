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

/**
 * Un cours suisse écrit « ss » pour « ß » : la voix raccourcirait la voyelle de « Gefäss ». Le « ß »
 * revient après une diphtongue, et dans les mots courants à voyelle longue. « -Mass » après un trait
 * d'union reste : c'est d'ordinaire le mot anglais.
 */
const ESZETT: readonly RegExp[] = [
  /(?<=ei|ie|äu)ss(?!ch|p)/giu,
  /(?<=(?<!\p{L})au)ss(?=en|er)/giu,
  /(?<=gro|grö|grü|gefä|gemä|gesä|fu|fü|sto|stö|sü|blo|spa|mä)ss/giu,
  /(?<=(?<!-)ma)ss(?=nahm|einheit|stab|geb|(?!\p{L}))/giu,
  /(?<=stra|gliedma)ss(?=e)/giu,
];

/** Un texte écrit à la suisse, ses « ß » revenus : « Gefäss » devient « Gefäß ». */
export const avecEszett = (texte: string): string =>
  ESZETT.reduce((dit, double) => dit.replace(double, 'ß'), texte);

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

/**
 * Le tiret d'un affixe ne se dit pas, ni aucun mot à sa place : « -heit » se dit « heit », et le thème
 * annoncé avant la carte dit qu'il s'agit de suffixes (ancrage-donnees#327). Celui d'un préfixe
 * s'enlève aussi : il ôterait son accent à « ver- ». Une élision (« Vor- und Nachspeise ») garde le sien.
 */
function sansTiretsDAffixe(texte: string): string {
  return texte
    .replace(/(?<![\p{L}\d])-(?=\p{L})/gu, '')
    .replace(/(?<=(?<!\p{L})\p{Ll}+)-(?=\s*(?:[,/?]|$))/gu, '');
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

/** Un ordinal de 1 à 99, sans sa terminaison : « fünft », « vierundzwanzigst ». */
export function ordinal(chiffres: string): string {
  const jusquADouze =
    ' erst zweit dritt viert fünft sechst siebt acht neunt zehnt elft zwölft'.split(' ');
  const unites = ' ein zwei drei vier fünf sechs sieben acht neun'.split(' ');
  const dizaines = '  zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig'.split(' ');
  const nombre = Number(chiffres);
  if (nombre < jusquADouze.length) return jusquADouze[nombre];
  const unite = unites[nombre % 10];
  // « sechzehnt » et « siebzehnt » perdent la fin de leur unité.
  if (nombre < 20) return `${unite.replace(/(?<=sech)s|(?<=sieb)en/, '')}zehnt`;
  return `${unite === '' ? '' : `${unite}und`}${dizaines[Math.floor(nombre / 10)]}st`;
}

/** Les ordinaux qui suivent un mot, à la suite : « im 3. bis 2. Jahrhundert ». */
const ordinauxApres = (mots: string): RegExp =>
  new RegExp(
    `(?<=(?<!\\p{L})(?:${mots})\\s(?:\\d{1,2}\\.(?:,|\\s(?:bis|und|oder))\\s)*)([1-9]\\d?)\\.(?=[\\s,])`,
    'giu',
  );

/**
 * Le point d'un ordinal arrêterait la voix (« im 5. Jahrhundert ») : l'ordinal se dit en toutes
 * lettres, décliné après son article. Une liste numérotée se dit « erstens, … zweitens, … ».
 */
function ordinauxDits(texte: string): string {
  const declinaisons: readonly (readonly [RegExp, string])[] = [
    [ordinauxApres('im|am|zum|zur|vom|beim|dem|den|der|des'), 'en'],
    [ordinauxApres('die|das'), 'e'],
    [/(?<![\d.])([1-9]\d?)\.(?=\s(?:Jahrhundert|Wort)(?!\p{L}))/gu, 'es'],
  ];
  const declines = declinaisons.reduce(
    (dit, [motif, fin]) => dit.replace(motif, (_tout, n: string) => ordinal(n) + fin),
    texte,
  );
  return /^1\.\s\p{Ll}/u.test(declines)
    ? declines.replace(
        /(?<!\S)([1-9]\d?)\.(?=\s\p{Ll})/gu,
        (_tout, n: string) => `${ordinal(n)}ens:`,
      )
    : declines;
}

/** Un mot à épeler : au moins deux capitales, une capitale après une minuscule, ou un chiffre collé. */
function motDit(mot: string): string {
  if (SIGLES_LUS.has(mot)) return mot;
  const romain = CHIFFRES_ROMAINS[mot];
  if (romain !== undefined) return romain;
  const aEpeler = /\p{L}.*\p{Lu}|\p{L}\d|\d\p{L}/u.test(mot);
  return aEpeler ? [...mot.matchAll(/\d+|\p{L}/gu)].join(' ') : mot;
}

/**
 * Un signe que la voix ne dirait pas, une abréviation que rien n'a remplacée, ou un point au milieu
 * du texte, que la voix prendrait pour une fin de phrase.
 */
function indicible(texte: string): boolean {
  return (
    /[^\p{Script=Latin}\d\s.,;:?!'’-]/u.test(texte) ||
    /(?<!\p{L})\p{L}{1,3}\.(?!$)/u.test(texte) ||
    /\d\.[\s,;:]|\p{L}\.(?:[,;:]|\s\p{Ll})/u.test(texte) ||
    /^\p{L}+\.$/u.test(texte) ||
    // En fin de texte, « da. » est un mot ; deux ou trois consonnes sont une abréviation.
    /(?<!\p{L})[b-df-hj-np-tv-xz]{2,3}\./iu.test(texte)
  );
}

/** Un texte allemand, ses abréviations, ses signes et ses nombres mis en mots. */
export function texteAllemand(texte: string): string {
  const sansGuillemets = texte.replace(/[«»„“”"]/g, '');
  const enMots = sansTiretsDAffixe(sansParentheses(sansAbreviations(sansGuillemets)));
  let dit = unitesDites(avecEszett(enMots));
  for (const [signe, mots] of SIGNES) dit = dit.replace(signe, mots);
  return ordinauxDits(dit.replace(/\s+/g, ' '));
}

/**
 * Les sigles épelés, la ponctuation nettoyée et la phrase finie : ce qui part à la voix, ou
 * `undefined` s'il ne reste rien, ou quelque chose que `estIndicible` refuse.
 */
export function finirLeTexte(
  texte: string,
  estIndicible: (texte: string) => boolean,
  epeler = true,
): string | undefined {
  const dit = texte
    .replace(/[\p{L}\d]+/gu, (mot) => (epeler ? motDit(mot) : mot))
    .replace(/\s+/g, ' ')
    .replace(/\s(?=[,;:.?!])/g, '')
    .replace(/[,;]{2,}/g, (suite) => (suite.includes(';') ? ';' : ','))
    .replace(/^[,;\s]+|[,;:\s]+$/g, '')
    .replace(/,(?=[.?!:])/g, '');
  if (dit === '' || estIndicible(dit)) return undefined;
  return /[.?!]$/.test(dit) ? dit : `${dit}.`;
}

/**
 * Le texte que la voix dit pour `texte`, ou `undefined` s'il n'a pas de son : le cours n'est pas en
 * allemand, ou le texte garde quelque chose d'indicible. Un cours de langue passe par `phraseDite`.
 */
export function texteDit(texte: string, langue: string): string | undefined {
  return langue === 'de' ? finirLeTexte(texteAllemand(texte), indicible) : undefined;
}
