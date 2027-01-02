/*
 * Les sons des mots d'un cours partent par paquets (LG3-D6) : quelques dizaines de mots par demande, et un
 * nom qui change avec ce qu'il contient. Un mot se range d'après la clé de son son : un mot de plus ne
 * renouvelle qu'un paquet, et le téléphone garde les autres.
 */
import type { Cours } from '../contenu/modele.js';
import { motsDits } from './mots-du-cours.js';
import { cleDuSon, empreinte } from './sons.js';

/** Assez pour qu'un paquet reste sous quelque cent kilo-octets dans un cours de deux mille mots. */
const PAQUETS = 64;

/** Un mot d'un paquet, avec la clé de son son. */
export interface MotDePaquet {
  forme: string;
  cle: string;
  ambigu: boolean;
}

/** Les mots du cours qui ont leur son, par nom de paquet. L'ordre d'un paquet est celui de ses clés. */
export function paquetsDuCours(cours: Cours): ReadonlyMap<string, readonly MotDePaquet[]> {
  const paquets = new Map<number, MotDePaquet[]>();
  for (const [forme, { texte, langue, ambigu }] of motsDits(cours)) {
    const cle = cleDuSon(texte, langue);
    if (cours.sons?.has(cle) !== true) continue;
    const rang = Number.parseInt(cle.slice(0, 4), 16) % PAQUETS;
    paquets.set(rang, [...(paquets.get(rang) ?? []), { forme, cle, ambigu }]);
  }
  return new Map(
    [...paquets.values()].map((mots) => {
      const ranges = mots.toSorted((a, b) => a.cle.localeCompare(b.cle));
      return [empreinte(ranges.map(({ cle }) => cle).join()), ranges] as const;
    }),
  );
}
