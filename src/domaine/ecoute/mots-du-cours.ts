/*
 * Les mots d'un cours de langue qui ont un son (lot LG3). Rien ne s'écrit au contenu : le lexique se tire
 * des textes du cours. Les rectos et les textes annotés sont dans la langue apprise, les versos et les sens
 * dans l'autre ; le reste mêle les deux, et se trie passage par passage.
 */
import type { Cours, FamilleExercices, LangueApprise } from '../contenu/modele.js';
import { phrasesDeLaRegle } from '../phrases/composer.js';
import { formeDuMot, motsDe, passagesDe } from './mots.js';
import { phraseDite } from './phrase-dite.js';

/** Un mot du cours qui se dit : son texte pour la voix, et s'il s'écrit aussi dans l'autre langue. */
export interface MotDit {
  texte: string;
  langue: LangueApprise;
  ambigu: boolean;
}

/** Les textes d'un cours, rangés d'après ce qu'on sait de leur langue. */
interface TextesRanges {
  appris: string[];
  autres: string[];
  /** Les mots à choisir ou à placer d'un exercice : appris, sauf ceux de l'autre langue. */
  listes: string[];
  meles: string[];
}

/** Ce qu'un module porte sans le montrer, ou qui n'est pas un mot : une faute à corriger n'en est pas un. */
const estMuette = (cle: string): boolean =>
  ['id', 'type', 'fichier', 'code', 'statut', 'genre', 'dessin', 'niveau', 'fautif'].includes(
    cle,
  ) || ['emploie', 'confonduAvec', 'verifieLe', 'variantes', 'unites'].includes(cle);

/** Chaque texte d'un objet du contenu, avec le nom de sa clé ; une liste garde celui de la sienne. */
function textesDe(valeur: unknown, cle?: string): { cle: string | undefined; texte: string }[] {
  if (typeof valeur === 'string') return [{ cle, texte: valeur }];
  if (Array.isArray(valeur)) return valeur.flatMap((element) => textesDe(element, cle));
  return Object.entries(valeur ?? {}).flatMap(([nom, suite]) =>
    estMuette(nom) ? [] : textesDe(suite, nom),
  );
}

/** Une famille telle qu'elle s'affiche : ses phrases composées, et non les modèles qui les font (LG6). */
function familleAffichee({ compose, ...famille }: FamilleExercices): object {
  if (compose === undefined) return famille;
  const noms = compose.fautes.map(({ nom }) => nom);
  return { ...famille, noms, phrases: phrasesDeLaRegle(compose) };
}

function rangerLesTextes(cours: Cours): TextesRanges {
  const rang: TextesRanges = { appris: [], autres: [], listes: [], meles: [] };
  const meler = (valeur: unknown) => rang.meles.push(...textesDe(valeur).map(({ texte }) => texte));
  for (const module of cours.modules) {
    if (module.type === 'cartes') {
      meler(module.titre);
      for (const { recto, verso, distracteurs, reponses: _, ...reste } of module.cartes) {
        rang.appris.push(recto, ...(distracteurs?.recto ?? []));
        rang.autres.push(verso, ...(distracteurs?.verso ?? []));
        meler(reste);
      }
    } else if (module.type === 'texte-annote') {
      const { textes, ...reste } = module;
      meler(reste);
      for (const { titre, segments, questions } of textes) {
        meler([titre, questions]);
        for (const segment of segments) {
          if ('texte' in segment) rang.appris.push(segment.texte);
          else {
            rang.appris.push(segment.jeton.forme);
            rang.autres.push(segment.jeton.sens);
          }
        }
      }
    } else {
      // Un mot à choisir, ou la réponse d'un trou : d'un seul tenant, sans passage où le juger.
      const deListe = module.type === 'exercices' ? ['options', 'reponse'] : ['liste', 'reponses'];
      const affiche =
        module.type === 'exercices'
          ? { ...module, familles: module.familles.map(familleAffichee) }
          : module;
      for (const { cle, texte } of textesDe(affiche)) {
        (deListe.includes(String(cle)) ? rang.listes : rang.meles).push(texte);
      }
    }
  }
  return rang;
}

/** Des mots courants de l'autre langue que les versos d'un cours peuvent ne jamais porter. */
function motsCommuns(langue: LangueApprise): string[] {
  const communs: Record<LangueApprise, string> = {
    de: 'an art as brille des dessert dort du es fort garage hier la mal man net orange par pension rat son sort sport tant ticket ton tour',
    en: 'a art as but car cause change chat chose client comment court dire fin four if main me message on or page pain par part phrase possible pour pull sale sans service situation son sort table ton',
    fr: 'am an art die hat hier man mit rat tag',
  };
  return communs[langue].split(' ');
}

/**
 * Un mot qu'une explication en français écrit sans guillemets, tout près d'un mot appris : ceux dont la
 * graphie le trahit, et ceux, courants dans une règle de grammaire, qui n'ont pas d'autre voisin.
 */
function estDExplication(forme: string): boolean {
  const courants =
    'adjectif administratif adoucir adoucit aux auxiliaire devient deviennent dirait donc neutre ni nier nom nu ou pareil participe prennent reformule renforce renseignements seuls suive suivi superlatif veulent';
  return /[àâçèéêîôûœ]|^(?:[cdjlmnst]|qu)'/u.test(forme) || courants.split(' ').includes(forme);
}

/** Les mots qui se disent de deux façons d'après leur sens : muets, faute de savoir laquelle (LG3-D4). */
function motsADeuxVoix(langue: LangueApprise): string[] {
  const deuxVoix: Record<LangueApprise, string> = {
    de: 'modern rast sucht übersetzen umfahren umschreiben weg',
    en: 'abuse bow close conduct content contract desert estimate excuse invalid lead live lives minute object perfect permit present produce project read record refuse row separate subject tear tears use used wind wound',
    fr: 'as est fils plus président tous vis',
  };
  return deuxVoix[langue].split(' ');
}

/** Un mot d'une seule lettre, sauf un nom de lettre ou un reste d'abréviation. */
function seDit(forme: string, langue: LangueApprise): boolean {
  const dUneLettre: Record<LangueApprise, string> = { de: '', en: 'ai', fr: 'aày' };
  return forme.length > 1 || dUneLettre[langue].includes(forme);
}

const formesDe = (texte: string): string[] => motsDe(texte).map(({ mot }) => formeDuMot(mot));

/**
 * Les mots du cours dans la langue apprise, par forme. Un mot des textes mêlés prend la langue des passages
 * où il est : chacun vote pour celle dont il porte le plus de mots connus, et le mot suit la majorité. Il sert
 * alors à reconnaître les passages du tour suivant. `ecarter` : les explications sont en français.
 */
function lexiqueDe(
  { appris, autres, listes, meles }: TextesRanges,
  ecarter: boolean,
): ReadonlySet<string> {
  const lexique = new Set(appris.flatMap(formesDe));
  const autre = new Set(autres.flatMap(formesDe));
  const passages = meles.flatMap(passagesDe).map(formesDe);
  for (const _tour of [1, 2, 3]) {
    const votes = new Map<string, number>();
    for (const formes of passages) {
      const penche = formes.reduce(
        (somme, forme) => somme + Number(lexique.has(forme)) - Number(autre.has(forme)),
        0,
      );
      for (const forme of formes) votes.set(forme, (votes.get(forme) ?? 0) + Math.sign(penche));
    }
    for (const [forme, voix] of votes) {
      if (lexique.has(forme) || autre.has(forme)) continue;
      if (voix > 0 && !(ecarter && estDExplication(forme))) lexique.add(forme);
      else if (voix !== 0) autre.add(forme);
    }
  }
  for (const forme of listes.flatMap(formesDe)) if (!autre.has(forme)) lexique.add(forme);
  return lexique;
}

/**
 * La façon d'écrire un mot que la voix reçoit : sans majuscule si un texte de la langue apprise l'écrit
 * ainsi. Les textes mêlés ne servent qu'aux mots que les autres n'ont pas : le français écrit « pause ».
 */
function graphies({ appris, listes, meles }: TextesRanges): ReadonlyMap<string, string> {
  const par = new Map<string, string>();
  for (const { mot } of [...appris, ...listes].flatMap(motsDe)) {
    const forme = formeDuMot(mot);
    if (!par.has(forme) || mot === mot.toLowerCase()) par.set(forme, mot);
  }
  for (const { mot } of meles.flatMap(motsDe)) {
    if (!par.has(formeDuMot(mot))) par.set(formeDuMot(mot), mot);
  }
  return par;
}

/** Chaque mot affiché du cours qui doit avoir un son, par sa forme ; aucun hors d'un cours de langue. */
export function motsDits(cours: Cours): ReadonlyMap<string, MotDit> {
  const { langueApprise: langue } = cours;
  if (langue === undefined) return new Map();
  const ranges = rangerLesTextes(cours);
  const communs = new Set([...ranges.autres.flatMap(formesDe), ...motsCommuns(langue)]);
  const muets = new Set(motsADeuxVoix(langue));
  const ecrits = graphies(ranges);
  return new Map(
    [...lexiqueDe(ranges, langue !== 'fr' && cours.langue === 'fr')]
      .filter((forme) => seDit(forme, langue) && !muets.has(forme))
      .flatMap((forme) => {
        const texte = phraseDite(ecrits.get(forme) as string, langue);
        return texte === undefined
          ? []
          : [[forme, { texte, langue, ambigu: communs.has(forme) }] as const];
      }),
  );
}
