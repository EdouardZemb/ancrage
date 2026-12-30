/*
 * Le chargement d'une séance à écouter (E1-D5) : les sons des cartes, dans l'ordre, jusqu'à la durée
 * voulue. Tout reste en mémoire : une fois chargée, la séance se joue sans réseau, et rien n'est à
 * effacer de l'appareil.
 */
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { CoteDemande } from '../../../domaine/ecoute/cotes.js';
import {
  dureeDeCarte,
  monter,
  type Repere,
  type SonsDeCarte,
} from '../../../domaine/ecoute/montage.js';
import type { CarteAEcouter } from '../../../domaine/ecoute/seance.js';
import type { ADire } from '../../../domaine/voix/dicible.js';

/** Ce que la voix dit d'un côté d'une unité, ou d'un texte ; `undefined` sans son. Rejette sans réseau. */
export type LireSon = (unite: string, cote: CoteDemande) => Promise<Uint8Array | undefined>;

export interface SeanceAEcouter {
  cartes: CarteAEcouter[];
  reperes: Repere[];
  /** Ce que chaque carte fait dire à voix haute, par rang ; `undefined` pour une carte à écouter. */
  aDire: (ADire | undefined)[];
  son: Blob;
}

/** Les cartes demandées ensemble : une dizaine de sons à la fois. */
const CARTES_A_LA_FOIS = 6;

/**
 * Charge les premières `cartes` qui ont leurs deux sons, jusqu'à `minutes`, avec le thème de chacune
 * s'il se dit. `undefined` si aucune n'en a. `surAvance` reçoit la part chargée, de 0 à 1. `aDireDe` dit ce
 * qu'une carte fait dire à voix haute ; sans lui, la séance s'écoute seulement.
 */
export async function chargerLaSeance(
  cartes: readonly CarteAEcouter[],
  minutes: number,
  lireSon: LireSon,
  surAvance: (part: number) => void,
  aDireDe: (unite: UniteDeCarte) => ADire | undefined = () => undefined,
): Promise<SeanceAEcouter | undefined> {
  const voulue = minutes * 60;
  const retenues: { carte: CarteAEcouter; sons: SonsDeCarte; aDire: ADire | undefined }[] = [];
  let duree = 0;

  // Un chapitre n'a qu'un thème : il ne se charge qu'une fois, par une carte qui se dit. Le serveur ne
  // le connaît pas pour les autres.
  const themes = new Map<string, Promise<Uint8Array | undefined>>();
  const lireLeTheme = ({ id, unite }: CarteAEcouter) => {
    const theme = themes.get(unite.module) ?? lireSon(id, 'theme');
    themes.set(unite.module, theme);
    return theme;
  };

  const lire = async (carte: CarteAEcouter) => {
    const [question, reponse] = await Promise.all([
      lireSon(carte.id, 'question'),
      lireSon(carte.id, 'reponse'),
    ]);
    if (question === undefined || reponse === undefined) return undefined;
    const aDire = aDireDe(carte.unite);
    const theme = await lireLeTheme(carte);
    return { carte, aDire, sons: { theme, question, reponse, aDire: aDire !== undefined } };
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
    aDire: retenues.map(({ aDire }) => aDire),
    son: new Blob(morceaux as BlobPart[], { type: 'audio/mpeg' }),
  };
}
