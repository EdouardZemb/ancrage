/*
 * Le tour de parole d'une séance à la voix (E2-D4, E2-D6) : à chaque carte à dire, un bip, le micro, le
 * jugement, puis la réponse. Tout se règle sur la position du son, seule horloge qui tient écran
 * verrouillé, et jamais par une pause, qui rendrait la main à l'écran.
 *
 * Le verdict attend la fin de la carte avant d'aller au journal, qui n'efface rien : d'ici là, un appui le
 * corrige.
 */
import { ouEnEst, RETARD_ADMIS_S } from '../../domaine/ecoute/gestes.js';
import type { Repere } from '../../domaine/ecoute/montage.js';
import type { ADire } from '../../domaine/voix/dicible.js';
import type { Entendu } from './messages.js';
import type { Oreille, Reponse } from './oreille.js';

/** Le temps donné pour dire la réponse, une fois le micro ouvert. */
export const POUR_PARLER_S = 4.5;
/** Un jugement qui tarde : à cette distance de la réponse, le son recule dans le silence. */
const PRES_DE_LA_REPONSE_S = 1.2;
const RECUL_S = 1.5;
/** Un jugement qui n'arrive pas après ces reculs, une dizaine de secondes en tout, n'arrivera plus. */
const RECULS_AU_PLUS = 6;
/** Laissé avant la réponse, pour le bip du verdict. */
export const POUR_LE_BIP_S = 0.5;

/** Ce que l'essai doit apprendre (E2-D12). */
export interface BilanDeLaVoix {
  /** Combien de fois chaque verdict est tombé. */
  entendus: Readonly<Record<Entendu, number>>;
  /** La durée de chaque jugement, en millisecondes. */
  durees: readonly number[];
}

/** Ce que l'écran montre de la carte en cours. */
export type Moment = 'question' | 'parle' | 'juge' | Entendu;

export interface TourDeParole {
  /** À chaque avancée du son. Rend où le placer, ou `undefined` pour le laisser. */
  avancer(position: number): number | undefined;
  /** Oublie le verdict de la carte `rang`, en attente ou à venir : un appui la juge, ou l'annule. */
  corriger(rang: number): void;
  /** Range le verdict en attente, s'il y en a un, et rend le bilan. */
  finir(): BilanDeLaVoix;
}

interface Tour {
  rang: number;
  etape: 'bip' | 'parle' | 'juge' | 'fini';
  /** La position du son à l'ouverture du micro. */
  depuis: number;
  reponse?: Reponse;
  /** Combien de fois le son a reculé pour attendre le jugement. */
  reculs: number;
}

export function commencerLesTours(options: {
  reperes: readonly Repere[];
  /** Ce que chaque carte fait dire, par rang. */
  aDire: readonly (ADire | undefined)[];
  oreille: Pick<Oreille, 'ecouter'>;
  position(): number;
  /** Joue le bip qui donne la parole ; se résout quand il est fini. */
  donnerLaParole(): Promise<void>;
  /** Place le son, le verdict tombé. */
  allerA(position: number): void;
  /** Montre où en est la carte ; `rang` nomme celle dont le tour s'est conclu. */
  montrer(moment: Moment, rang?: number): void;
  /** Range un verdict au journal. */
  ranger(rang: number, juste: boolean): void;
  maintenant?: () => number;
}): TourDeParole {
  const { reperes, aDire, oreille, montrer } = options;
  const maintenant = options.maintenant ?? (() => performance.now());
  const entendus: Record<Entendu, number> = { juste: 0, autre: 0, doute: 0, silence: 0 };
  const durees: number[] = [];
  let tour: Tour | undefined;
  let enAttente: { rang: number; juste: boolean } | undefined;

  const quitter = () => {
    if (tour?.etape === 'parle') tour.reponse?.abandonner();
    tour = undefined;
    montrer('question');
  };

  /** Le jugement est là, ou n'a pas pu se faire : la réponse se donne. */
  const conclure = (celui: Tour, entendu?: Entendu, duree = 0) => {
    if (tour !== celui || celui.etape === 'fini') return;
    celui.etape = 'fini';
    if (entendu !== undefined) {
      entendus[entendu]++;
      durees.push(duree);
      if (entendu === 'juste' || entendu === 'autre') {
        enAttente = { rang: celui.rang, juste: entendu === 'juste' };
      }
    }
    montrer(entendu ?? 'question', celui.rang);
    const avantLaReponse = reperes[celui.rang].reponse - POUR_LE_BIP_S;
    if (options.position() < avantLaReponse) options.allerA(avantLaReponse);
  };

  const ouvrir = (rang: number) => {
    const celui: Tour = { rang, etape: 'bip', depuis: 0, reculs: 0 };
    tour = celui;
    void options.donnerLaParole().then(() => {
      if (tour !== celui) return;
      try {
        celui.reponse = oreille.ecouter();
      } catch {
        conclure(celui);
        return;
      }
      celui.etape = 'parle';
      celui.depuis = options.position();
      montrer('parle');
    });
  };

  const juger = (celui: Tour, reponse: Reponse, attendu: ADire) => {
    celui.etape = 'juge';
    montrer('juge');
    const debut = maintenant();
    reponse.juger(attendu).then(
      (entendu) => conclure(celui, entendu, maintenant() - debut),
      () => conclure(celui),
    );
  };

  const rangerLAttente = () => {
    if (enAttente !== undefined) options.ranger(enAttente.rang, enAttente.juste);
    enAttente = undefined;
  };

  return {
    avancer(position) {
      const { rang, reponse } = ouEnEst(reperes, position);
      const repere = reperes[rang];
      // Tant qu'un appui peut encore juger la carte d'avant, son verdict attend.
      if (enAttente && rang !== enAttente.rang && position - repere.debut >= RETARD_ADMIS_S) {
        rangerLAttente();
      }
      const attendu = aDire[rang];
      if (tour !== undefined) {
        const parti =
          tour.rang !== rang ||
          position < (repere.parole ?? 0) ||
          // Un jugement qui tombe pendant la réponse compte encore.
          (reponse && (tour.etape === 'bip' || tour.etape === 'parle'));
        if (parti) quitter();
      }
      if (repere.parole === undefined || attendu === undefined || reponse) return undefined;
      if (position < repere.parole) return undefined;
      if (tour === undefined) {
        ouvrir(rang);
      } else if (tour.etape === 'parle' && position - tour.depuis >= POUR_PARLER_S) {
        if (tour.reponse) juger(tour, tour.reponse, attendu);
      } else if (tour.etape === 'juge' && position > repere.reponse - PRES_DE_LA_REPONSE_S) {
        if (tour.reculs++ < RECULS_AU_PLUS) return position - RECUL_S;
        conclure(tour);
      }
      return undefined;
    },
    corriger(rang) {
      if (enAttente?.rang === rang) enAttente = undefined;
      if (tour?.rang === rang) quitter();
    },
    finir() {
      if (tour !== undefined) quitter();
      rangerLAttente();
      return { entendus, durees };
    },
  };
}
