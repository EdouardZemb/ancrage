import type { NotionServie, PontServi } from './ponts-servis.js';

/* Des ponts inventés, tels que le serveur les rend, pour les tests. Exclu de la construction. */

export const notionDeTest = (cours: string, carte: string): NotionServie => ({
  cours: { id: cours, titre: `Cours ${cours}`, langue: 'fr' },
  carte: { id: carte, recto: `Terme ${carte}`, verso: `Définition ${carte}` },
});

/** Un pont entre la carte `a` du cours `A` et la carte `b` du cours `B`. */
export const pontDeTest = (id: string, a = 'a', b = 'b', cours = ['A', 'B']): PontServi => ({
  id,
  question: `Question ${id}`,
  points: ['Un', 'Deux'],
  notions: [notionDeTest(cours[0], a), notionDeTest(cours[1], b)],
});

/** Deux ponts : entre les cours `A` et `B`, puis entre `C` et `D`. */
export const pontsServisDeTest = (): PontServi[] => [
  pontDeTest('p1'),
  { ...pontDeTest('p2', 'c', 'd', ['C', 'D']), aide: 'Un indice' },
];
