/*
 * Les formes contractées de l'anglais (lot LG2, LG2-D3). Une phrase s'y compare par ses lectures, où
 * chaque forme contractée est écrite en entier : « I'm » se lit « I am ». Après un pronom, « 's » se lit
 * « is » ou « has », et « 'd », « had » ou « would » : la phrase a alors plusieurs lectures.
 */

/** Au-delà, une forme ambiguë reste telle quelle : chacune double le nombre de lectures. */
const AMBIGUES_MAXIMUM = 6;

/** Les formes qui n'ont qu'une lecture. L'ordre compte : « can't » avant toute autre négation. */
function sansAmbiguite(texte: string): string {
  const remplacements: readonly (readonly [RegExp, string])[] = [
    [/(?<!\p{L})(c)an(?:'t|not)(?!\p{L})/giu, '$1an not'],
    [/(?<!\p{L})(w)on't(?!\p{L})/giu, '$1ill not'],
    [/(?<!\p{L})(sha)n't(?!\p{L})/giu, '$1ll not'],
    [
      /(?<!\p{L})(is|are|was|were|do|does|did|have|has|had|would|could|should|might|must|need)n't(?!\p{L})/giu,
      '$1 not',
    ],
    [/(?<!\p{L})(let)'s(?!\p{L})/giu, '$1 us'],
    [/(?<!\p{L})(I)'m(?!\p{L})/giu, '$1 am'],
    [/(?<!\p{L})(you|we|they)'re(?!\p{L})/giu, '$1 are'],
    [/(?<!\p{L})(I|you|we|they|would|could|should|might|must)'ve(?!\p{L})/giu, '$1 have'],
    [/(?<!\p{L})(I|you|he|she|it|we|they|that|there|who)'ll(?!\p{L})/giu, '$1 will'],
  ];
  return remplacements.reduce((lu, [forme, entiere]) => lu.replace(forme, entiere), texte);
}

function lireLesAmbigues(texte: string, restantes: number): string[] {
  const ambigue =
    /(?<!\p{L})(?:(he|she|it|that|there|here|what|where|who|how|when|why)'(s)|(I|you|he|she|it|we|they|who|there|that)'d)(?!\p{L})/iu;
  const trouvee = ambigue.exec(texte);
  if (trouvee === null || restantes === 0) return [texte];
  const [forme, avantS, s, avantD] = trouvee;
  const verbes = s === undefined ? ['had', 'would'] : ['is', 'has'];
  const avant = texte.slice(0, trouvee.index);
  const apres = texte.slice(trouvee.index + forme.length);
  return verbes.flatMap((verbe) =>
    lireLesAmbigues(`${avant}${avantS ?? avantD} ${verbe}${apres}`, restantes - 1),
  );
}

/** Les lectures d'une phrase anglaise, telles qu'elles s'écrivent ; une au moins. */
export function lecturesAnglaises(phrase: string): string[] {
  return lireLesAmbigues(sansAmbiguite(phrase.replace(/[’‘]/g, "'")), AMBIGUES_MAXIMUM);
}
