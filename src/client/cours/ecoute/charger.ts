/*
 * Le chargement d'une séance à écouter (E1-D5) : les sons des cartes, dans l'ordre, jusqu'à la durée
 * voulue. Tout reste en mémoire : une fois chargée, la séance se joue sans réseau, et rien n'est à
 * effacer de l'appareil.
 */
import {
  dureeDeCarte,
  monter,
  type Repere,
  type SonsDeCarte,
} from '../../../domaine/ecoute/montage.js';
import type { CarteAEcouter } from '../../../domaine/ecoute/seance.js';
import { sonsDeLUnite } from '../../../domaine/ecoute/sons.js';

/** Le son d'une clé, ou `undefined` si le cours ne l'a pas. Rejette sans réseau. */
export type LireSon = (cle: string) => Promise<Uint8Array | undefined>;

export interface SeanceAEcouter {
  cartes: CarteAEcouter[];
  reperes: Repere[];
  son: Blob;
}

/** Les cartes demandées ensemble : une dizaine de sons à la fois. */
const CARTES_A_LA_FOIS = 6;

/**
 * Charge les premières `cartes` qui ont leurs deux sons, jusqu'à `minutes`. `undefined` si aucune n'en
 * a. `surAvance` reçoit la part chargée, de 0 à 1.
 */
export async function chargerLaSeance(
  cartes: readonly CarteAEcouter[],
  langue: string,
  minutes: number,
  lireSon: LireSon,
  surAvance: (part: number) => void,
): Promise<SeanceAEcouter | undefined> {
  const voulue = minutes * 60;
  const retenues: { carte: CarteAEcouter; sons: SonsDeCarte }[] = [];
  let duree = 0;

  const lire = async (carte: CarteAEcouter) => {
    const cles = sonsDeLUnite(carte.unite, langue);
    if (cles === undefined) return undefined;
    const [question, reponse] = await Promise.all([lireSon(cles.question), lireSon(cles.reponse)]);
    if (question === undefined || reponse === undefined) return undefined;
    return { carte, sons: { question, reponse } };
  };

  for (let i = 0; i < cartes.length && duree < voulue; i += CARTES_A_LA_FOIS) {
    for (const lue of await Promise.all(cartes.slice(i, i + CARTES_A_LA_FOIS).map(lire))) {
      if (lue === undefined || duree >= voulue) continue;
      retenues.push(lue);
      duree += dureeDeCarte(lue.sons);
    }
    surAvance(Math.min(1, duree / voulue));
  }
  if (retenues.length === 0) return undefined;
  const { morceaux, reperes } = monter(retenues.map(({ sons }) => sons));
  return {
    cartes: retenues.map(({ carte }) => carte),
    reperes,
    son: new Blob(morceaux as BlobPart[], { type: 'audio/mpeg' }),
  };
}
