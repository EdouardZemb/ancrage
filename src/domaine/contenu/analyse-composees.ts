import { citationsDe, type PhraseComposee, phrasesDeLaRegle } from '../phrases/composer.js';
import { type Analyse, noterIdentifiant, signaler, signalerDoublons } from './analyse-commun.js';
import type { RegleComposee } from './modele.js';
import type { RegleEcrite } from './schemas.js';

/*
 * La règle composée d'une famille d'exercices (lot LG6) : ses mots reçoivent les champs de leur forme, puis
 * ses phrases se composent toutes, pour que la vérification refuse ce qu'une relecture laisserait passer
 * (LG6-D11).
 */

/** En dessous, une règle se répète trop vite pour ne pas se retenir par cœur. */
export const PHRASES_AU_MOINS = 30;
/** Au-dessus, avant même d'écarter les mots qui ne vont pas ensemble, le téléphone composerait trop. */
export const TIRAGES_AU_PLUS = 5000;

function resoudreMots(
  analyse: Analyse,
  fichier: string,
  lieu: string,
  { places, formes = {} }: RegleEcrite,
): RegleComposee['places'] {
  return Object.entries(places).map(([nom, mots]) => ({
    nom,
    mots: mots.map(({ forme, sens, ...champs }, rang) => {
      if (forme !== undefined && !Object.hasOwn(formes, forme)) {
        const ici = `${lieu}.places.${nom}[${rang}].forme`;
        signaler(analyse, fichier, ici, "Cette forme n'est pas écrite dans formes.");
      }
      // Sans forme, rien à partager.
      const communs = formes[forme as string];
      return { champs: { ...communs, ...champs }, ...(sens === undefined ? {} : { sens }) };
    }),
  }));
}

/** Chaque modèle ne cite que des places de la règle et des champs que tous leurs mots ont. */
function controlerCitations(
  analyse: Analyse,
  fichier: string,
  lieu: string,
  regle: RegleComposee,
): void {
  const modeles: [string, string][] = [
    ['invite', regle.invite],
    ['reponse', regle.reponse],
    ...regle.fautes.flatMap(({ reponses, explication }, n): [string, string][] => [
      ...reponses.map((reponse, r): [string, string] => [`fautes[${n}].reponses[${r}]`, reponse]),
      [`fautes[${n}].explication`, explication],
    ]),
  ];
  const fautives = modeles.flatMap(([ou, modele]) =>
    citationsDe(modele)
      .filter(({ place, champ }) => {
        const mots = regle.places.find(({ nom }) => nom === place)?.mots;
        return !mots?.every(({ champs }) => Object.hasOwn(champs, champ));
      })
      .map(({ place, champ }): [string, string] => [ou, `{${place}.${champ}}`]),
  );
  for (const [ou, citation] of fautives) {
    const message = `${citation} manque : la place n'existe pas, ou un de ses mots n'a pas ce champ.`;
    signaler(analyse, fichier, `${lieu}.${ou}`, message);
  }
}

function controlerPhrases(
  analyse: Analyse,
  fichier: string,
  lieu: string,
  phrases: readonly PhraseComposee[],
  options: readonly string[] | undefined,
): void {
  if (phrases.length < PHRASES_AU_MOINS) {
    const message = `La règle donne ${phrases.length} phrase(s) : il en faut ${PHRASES_AU_MOINS}.`;
    signaler(analyse, fichier, lieu, message);
  }
  const reponses = new Map<string, string>();
  for (const { invite, reponse, fautes } of phrases) {
    const autre = reponses.get(invite);
    if (autre !== undefined) {
      const quoi =
        autre === reponse ? 'revient deux fois' : `a deux réponses, « ${autre} » et « ${reponse} »`;
      signaler(analyse, fichier, lieu, `« ${invite} » ${quoi}.`);
    }
    reponses.set(invite, reponse);
    if (options !== undefined && !options.includes(reponse)) {
      const message = `La réponse « ${reponse} » n'est pas une option de la famille.`;
      signaler(analyse, fichier, lieu, `${message} Phrase : « ${invite} »`);
    }
    for (const { code } of fautes.filter((faute) => faute.reponses.includes(reponse))) {
      signaler(analyse, fichier, lieu, `La faute « ${code} » est la réponse de « ${invite} ».`);
    }
  }
}

export function resoudreRegleComposee(
  analyse: Analyse,
  fichier: string,
  lieu: string,
  ecrite: RegleEcrite,
  options: readonly string[] | undefined,
): RegleComposee {
  noterIdentifiant(analyse, ecrite.id, fichier, `${lieu}.id`);
  const avant = analyse.erreurs.length;
  const codes = ecrite.fautes.map(({ code }) => code);
  signalerDoublons(analyse, fichier, codes, (n) => `${lieu}.fautes[${n}].code`, 'Code');
  const regle: RegleComposee = {
    id: ecrite.id,
    invite: ecrite.invite,
    reponse: ecrite.reponse,
    places: resoudreMots(analyse, fichier, lieu, ecrite),
    fautes: ecrite.fautes,
    ...(options === undefined ? {} : { options: [...options] }),
  };
  const tirages = regle.places.reduce((total, { mots }) => total * mots.length, 1);
  if (tirages > TIRAGES_AU_PLUS) {
    const message = `Les places font ${tirages} combinaisons : ${TIRAGES_AU_PLUS} au plus.`;
    signaler(analyse, fichier, `${lieu}.places`, message);
  }
  controlerCitations(analyse, fichier, lieu, regle);
  // Une règle en défaut ne se compose pas.
  if (analyse.erreurs.length === avant) {
    controlerPhrases(analyse, fichier, lieu, phrasesDeLaRegle(regle), options);
  }
  return regle;
}
