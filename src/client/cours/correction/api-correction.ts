/* Les appels de l'écran de correction (ADR-0024), toujours au nom de la personne de l'écran. */
import type { Champ, Valeur, ValeursDeCarte } from '../../../domaine/corrections/champs.js';
import type { CorrectionProposee } from '../../../domaine/corrections/proposition.js';
import { appeler, entetePersonne } from '../../api.js';

/** Une correction de la personne : ce que sa carte en dit (`GET …/cartes/:carte`). */
export interface SaCorrection {
  id: string;
  champs: { champ: Champ; avant: Valeur; apres: Valeur }[];
  creeLe: string;
  etat: 'active' | 'reportee' | 'annulee' | 'ecartee' | 'absente';
}

/** La carte telle que le serveur la montre, et les corrections que la personne y a faites. */
export interface CarteLue {
  valeurs: ValeursDeCarte;
  siennes: SaCorrection[];
}

const cheminDuCours = (cours: string) => `/api/cours/${encodeURIComponent(cours)}`;
const cheminDeLaCarte = (cours: string, carte: string) =>
  `${cheminDuCours(cours)}/cartes/${encodeURIComponent(carte)}`;

export const lireLaCarte = (
  cours: string,
  carte: string,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<CarteLue> =>
  appeler('GET', cheminDeLaCarte(cours, carte), undefined, recuperer, entetePersonne(personne));

/** @throws `ErreurApi` `carte_changee` ou `correction_refusee`, dont `corps` dit la suite. */
export const corrigerLaCarte = (
  cours: string,
  carte: string,
  champs: CorrectionProposee,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<CarteLue> =>
  appeler(
    'POST',
    `${cheminDeLaCarte(cours, carte)}/corrections`,
    { champs },
    recuperer,
    entetePersonne(personne),
  );

export const annulerSaCorrection = (
  cours: string,
  correction: string,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<CarteLue> =>
  appeler(
    'POST',
    `${cheminDuCours(cours)}/corrections/${encodeURIComponent(correction)}/annulation`,
    undefined,
    recuperer,
    entetePersonne(personne),
  );
