/*
 * Une requête qui n'attend pas sans fin (H1-D1). Un téléphone peut se croire connecté alors que rien
 * ne passe : `fetch` n'a pas de limite de temps, et l'écran attendrait avec lui. La limite porte sur le
 * silence du serveur, non sur la durée : un cours qui arrive lentement, mais arrive, n'est pas coupé.
 *
 * Importé aussi par le service worker, qui envoie la file : ni `window`, ni `document`.
 */

/** Le temps sans rien recevoir au bout duquel une requête est abandonnée. */
export const SILENCE_MAX_MS = 15_000;

/** Le débit supposé d'un envoi, en octets par milliseconde (4 Ko par seconde) : il a le temps de monter. */
const OCTETS_PAR_MS = 4;

/** Le serveur s'est tu trop longtemps : la requête est abandonnée. */
export class SilenceDuServeur extends Error {
  constructor() {
    super('Le serveur ne répond pas.');
    this.name = 'SilenceDuServeur';
  }
}

/** Attend `promesse` au plus `ms`. Le silence rejette, et abandonne la requête. */
function sansSilence<T>(promesse: Promise<T>, ms: number, abandon: AbortController): Promise<T> {
  return new Promise((resolve, reject) => {
    const minuteur = setTimeout(() => {
      // Le refus d'abord : l'abandon ferait rejeter `promesse` par une erreur du navigateur.
      reject(new SilenceDuServeur());
      abandon.abort();
    }, ms);
    promesse.then(resolve, reject).finally(() => clearTimeout(minuteur));
  });
}

export interface ReponseLimitee {
  reponse: Response;
  /** Passe chaque morceau du corps à `surMorceau`. @throws `SilenceDuServeur`, ou l'échec du réseau. */
  parcourir(surMorceau: (morceau: Uint8Array) => void): Promise<void>;
  /** Le corps entier ; vide sans corps. @throws comme `parcourir`. */
  lire(): Promise<Uint8Array<ArrayBuffer>>;
}

/**
 * `recuperer(chemin, init)`, abandonnée si le serveur se tait plus de `silence` ms, avant sa réponse ou
 * au milieu du corps. Un envoi a en plus le temps de monter ses octets.
 */
export async function requeteLimitee(
  recuperer: typeof fetch,
  chemin: string,
  init: RequestInit = {},
  silence: number = SILENCE_MAX_MS,
): Promise<ReponseLimitee> {
  const abandon = new AbortController();
  const montee = typeof init.body === 'string' ? init.body.length / OCTETS_PAR_MS : 0;
  const reponse = await sansSilence(
    recuperer(chemin, { ...init, signal: abandon.signal }),
    silence + montee,
    abandon,
  );
  const parcourir = async (surMorceau: (morceau: Uint8Array) => void) => {
    const lecteur = reponse.body?.getReader();
    if (lecteur === undefined) return;
    for (;;) {
      const { done, value } = await sansSilence(lecteur.read(), silence, abandon);
      if (done) return;
      surMorceau(value);
    }
  };
  return {
    reponse,
    parcourir,
    async lire() {
      const morceaux: Uint8Array[] = [];
      let taille = 0;
      await parcourir((morceau) => {
        morceaux.push(morceau);
        taille += morceau.length;
      });
      const octets = new Uint8Array(taille);
      let rang = 0;
      for (const morceau of morceaux) {
        octets.set(morceau, rang);
        rang += morceau.length;
      }
      return octets;
    },
  };
}
