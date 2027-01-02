import type { MotCompose, RegleComposee } from '../contenu/modele.js';
import { graineDe, hasardDeterministe, melanger } from '../hasard.js';

/*
 * Les phrases d'une règle composée (lot LG6) : des modèles remplis avec les mots de ses places. Le code ne
 * connaît aucune langue : tout ce qui s'accorde ou se conjugue est écrit dans le cours (LG6-D2). L'analyse
 * du contenu refuse un modèle qui cite un champ absent et une règle qui donne trop de phrases : ici, une
 * règle se compose toujours, en entier.
 */

/** Une faute prévue (LG6-D5) : ce que la personne a pu écrire, et pourquoi c'est faux. */
export interface FautePrevue {
  code: string;
  reponses: readonly string[];
  explication: string;
}

export interface PhraseComposee {
  invite: string;
  reponse: string;
  /** Dans l'ordre du cours : la première qui rend la saisie la nomme. */
  fautes: readonly FautePrevue[];
}

/** `{place}` : le mot de la place ; `{place.champ}` : un de ses champs. */
const CITATION = /\{([^{}.]+)(?:\.([^{}.]+))?\}/g;

/** Le champ que `{place}` cite. */
const CHAMP_DU_MOT = 'texte';

/** Les champs que cite un modèle, dans leur ordre. */
export function citationsDe(modele: string): { place: string; champ: string }[] {
  return [...modele.matchAll(CITATION)].map(([, place, champ = CHAMP_DU_MOT]) => ({
    place,
    champ,
  }));
}

/** Deux mots vont ensemble si l'un n'a pas de sens écrit, ou s'ils en partagent un (LG6-D3). */
function vontEnsemble({ sens: uns }: MotCompose, { sens: autres }: MotCompose): boolean {
  return uns === undefined || autres === undefined || uns.some((sens) => autres.includes(sens));
}

type Tirage = ReadonlyMap<string, MotCompose>;

/** Les choix d'un mot par place qui vont tous ensemble, deux à deux, dans l'ordre du cours. */
function tirages({ places }: RegleComposee): Tirage[] {
  return places.reduce<Tirage[]>(
    (avant, { nom, mots }) =>
      avant.flatMap((tirage) =>
        mots
          .filter((mot) => [...tirage.values()].every((autre) => vontEnsemble(autre, mot)))
          .map((mot) => new Map([...tirage, [nom, mot]])),
      ),
    [new Map()],
  );
}

/** Toutes les phrases d'une règle, dans l'ordre du cours. */
export function phrasesDeLaRegle(regle: RegleComposee): PhraseComposee[] {
  return tirages(regle).map((tirage) => {
    const remplir = (modele: string) =>
      modele.replace(
        CITATION,
        (_, place: string, champ = CHAMP_DU_MOT) => tirage.get(place)?.champs[champ] as string,
      );
    return {
      invite: remplir(regle.invite),
      reponse: remplir(regle.reponse),
      fautes: regle.fautes.map(({ code, reponses, explication }) => ({
        code,
        reponses: reponses.map(remplir),
        explication: remplir(explication),
      })),
    };
  });
}

/**
 * Les phrases d'une règle dans l'ordre où elles se posent : tiré de son identifiant seul, le même sur tout
 * appareil (LG6-D4).
 */
export function phrasesDansLOrdre(regle: RegleComposee): PhraseComposee[] {
  return melanger(phrasesDeLaRegle(regle), hasardDeterministe(graineDe(regle.id)));
}

/** La phrase de rang `rang`, depuis 0 ; passé la dernière, elles reviennent dans le même ordre. */
export function phraseDuRang(ordre: readonly PhraseComposee[], rang: number): PhraseComposee {
  return ordre[rang % ordre.length];
}
