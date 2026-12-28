/* L'oreille d'une séance à la voix : le micro et le juge, ouverts et rendus ensemble. */
import type { ADire } from '../../domaine/voix/dicible.js';
import { mettreEnRoute } from './juge.js';
import type { Entendu } from './messages.js';
import { ouvrirLeMicro } from './micro.js';
import { modeleGarde } from './modele.js';

/** Une réponse que la personne est en train de dire. */
export interface Reponse {
  juger(aDire: ADire): Promise<Entendu>;
  abandonner(): void;
}

export interface Oreille {
  /** Commence à enregistrer ; lève si le micro n'est plus là. */
  ecouter(): Reponse;
  fermer(): void;
}

/** La personne, ou l'appareil, refuse le micro. */
export class MicroRefuse extends Error {}

/** Demande le micro, puis met le modèle rangé en route. Rejette en rendant ce qui était ouvert. */
export async function ouvrirLOreille(): Promise<Oreille> {
  const micro = await ouvrirLeMicro().catch(() => {
    throw new MicroRefuse();
  });
  try {
    const modele = await modeleGarde();
    if (modele === undefined) throw new Error('modèle absent');
    const juge = await mettreEnRoute(modele);
    return {
      ecouter() {
        const prise = micro.enregistrer();
        return {
          juger: async (aDire) => juge.juger(await prise.finir(), aDire),
          abandonner: prise.abandonner,
        };
      },
      fermer() {
        micro.fermer();
        juge.fermer();
      },
    };
  } catch (erreur) {
    micro.fermer();
    throw erreur;
  }
}
