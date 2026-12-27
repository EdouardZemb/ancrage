/*
 * Là où l'on tape une réponse, et dans la recherche, le clavier du téléphone ne corrige rien et ne
 * souligne rien (U2-D21) : un terme du cours n'est pas dans son dictionnaire, et il le remplacerait
 * par un mot voisin. Les majuscules automatiques, elles, restent à chaque champ.
 *
 * L'état s'écrit ici, pour tous ces champs, et par la voie de l'attribut. Preact pose une propriété
 * quand l'élément la connaît : `autocorrect="off"` deviendrait `champ.autocorrect = 'off'`, une chaîne
 * non vide, que le navigateur lit vraie. `autoCorrect` n'est le nom d'aucune propriété : Preact
 * écrit l'attribut, dont HTML ignore la casse, et le navigateur lit la correction coupée.
 */
export const SANS_CORRECTION = { autoCorrect: 'off', spellcheck: false } as const;
