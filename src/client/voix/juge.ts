/* Le worker de la voix, vu de la page : une promesse par demande. */
import type { ADire } from '../../domaine/voix/dicible.js';
import type { Demande, Entendu, Reponse } from './messages.js';
import type { ModeleGarde } from './modele.js';

export interface Juge {
  juger(son: Float32Array, aDire: ADire): Promise<Entendu>;
  fermer(): void;
}

const nouveauTravailleur = (): Worker =>
  new Worker(new URL('./travailleur.ts', import.meta.url), { type: 'module' });

/** Met le modèle en route, ce qui prend quelques secondes. Rejette s'il ne se charge pas. */
export async function mettreEnRoute(
  modele: ModeleGarde,
  travailleur: Worker = nouveauTravailleur(),
): Promise<Juge> {
  const attentes = new Map<
    number,
    { resoudre(entendu: Entendu | undefined): void; rejeter(erreur: Error): void }
  >();
  let suivant = 0;
  travailleur.onmessage = ({ data }: MessageEvent<Reponse>) => {
    const attente = attentes.get(data.rang);
    attentes.delete(data.rang);
    if ('erreur' in data) attente?.rejeter(new Error(data.erreur));
    else attente?.resoudre(data.entendu);
  };
  // Un worker qui meurt ne répond plus à rien.
  travailleur.onerror = () => {
    for (const { rejeter } of attentes.values()) rejeter(new Error('worker de la voix arrêté'));
    attentes.clear();
  };
  const demander = (demande: Demande, cedes: Transferable[]) =>
    new Promise<Entendu | undefined>((resoudre, rejeter) => {
      const rang = suivant++;
      attentes.set(rang, { resoudre, rejeter });
      travailleur.postMessage({ rang, demande }, cedes);
    });
  try {
    await demander({ genre: 'charger', modele }, [modele.octets]);
  } catch (erreur) {
    travailleur.terminate();
    throw erreur;
  }
  return {
    juger: async (son, aDire) => (await demander({ genre: 'juger', son, aDire }, [])) ?? 'doute',
    fermer: () => travailleur.terminate(),
  };
}
