/*
 * Le plafond des événements qu'une personne ajoute à son journal en un jour. Une journée de révision en
 * fait quelques centaines, et un téléphone qui renvoie tout après une restauration quelques milliers :
 * le plafond est loin au-dessus. Il borne ce qu'un seul compte, ou un téléphone en boucle, peut
 * écrire sur un disque que tous partagent.
 *
 * Le compte est en mémoire, par personne, sur une fenêtre de 24 heures qui commence à son premier
 * ajout ; un redémarrage l'oublie. Seuls les événements nouveaux comptent : un renvoi de ce que le
 * serveur a déjà ne coûte rien. Un envoi refusé n'est pas perdu : le téléphone garde sa file, comme
 * pour toute erreur du serveur, et la renvoie plus tard.
 */
export const EVENEMENTS_PAR_JOUR = 20_000;

const UN_JOUR_MS = 24 * 60 * 60 * 1000;

export interface PlafondDuJour {
  /** Vrai si la personne a déjà atteint son plafond : son envoi se refuse avant toute écriture. */
  atteint(personne: string, instant: Date): boolean;
  /** Compte `nombre` événements nouveaux de cette personne. */
  compter(personne: string, nombre: number, instant: Date): void;
}

export function creerPlafondDuJour(plafond = EVENEMENTS_PAR_JOUR): PlafondDuJour {
  const fenetres = new Map<string, { debut: number; nombre: number }>();

  /** La fenêtre en cours de la personne ; une fenêtre finie ne compte plus, la suivante la remplace. */
  function enCours(personne: string, instant: Date) {
    const fenetre = fenetres.get(personne);
    const finie = fenetre !== undefined && instant.getTime() - fenetre.debut >= UN_JOUR_MS;
    return finie ? undefined : fenetre;
  }

  return {
    atteint(personne, instant) {
      return (enCours(personne, instant)?.nombre ?? 0) >= plafond;
    },

    compter(personne, nombre, instant) {
      const fenetre = enCours(personne, instant);
      if (fenetre === undefined) {
        fenetres.set(personne, { debut: instant.getTime(), nombre });
      } else {
        fenetre.nombre += nombre;
      }
    },
  };
}
