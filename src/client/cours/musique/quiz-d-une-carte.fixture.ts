/* Le quiz réduit aux unités d'une carte, dans le sens inverse : sa seule question y est celle de cette carte. */
import type { ContexteCours } from '../contexte-cours.js';

export function reduireLeQuizALInverse(contexte: ContexteCours, carte: string): void {
  const unite = contexte.cours.unites.find((x) => x.id === `${carte}:inverse`);
  contexte.cours = {
    ...contexte.cours,
    unites: contexte.cours.unites.filter((x) => x.carte === carte),
  };
  contexte.preferences = {
    ...contexte.preferences,
    quiz: { chapitre: unite?.module as string, sens: 'inverse' },
  };
}
