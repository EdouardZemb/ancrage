/*
 * Le dernier chemin de l'application montré hors de la notice de confidentialité (U5-D10) :
 * `App` le retient à chaque écran, la notice y ramène. Il ne vit que dans la page : une notice
 * ouverte directement, ou rechargée, n'en a pas, et ramène à l'accueil.
 */

let dernier: string | undefined;

/** Retient `chemin` ; `undefined` l'oublie. */
export function retenirLeChemin(chemin: string | undefined): void {
  dernier = chemin;
}

/** Où la notice ramène, ou `undefined` si rien n'a été montré avant elle. */
export function cheminDAvantLaNotice(): string | undefined {
  return dernier;
}
