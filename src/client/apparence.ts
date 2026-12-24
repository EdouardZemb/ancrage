/*
 * Le mode clair ou sombre choisi dans « Compte ». Sans choix, l'application suit le téléphone
 * (`prefers-color-scheme`) ; un choix pose `data-theme` sur la page, que `styles.css` connaît.
 *
 * Le choix est propre à l'appareil, et non à une personne : il vaut dès l'écran de connexion, avant
 * que l'application sache qui l'ouvre (`public/apparence.js` le pose avant le premier affichage).
 * La déconnexion le retire, comme les préférences. Le serveur n'en sait rien.
 */

/** Les choix, dans l'ordre des boutons ; `telephone` suit le réglage du téléphone. */
export const APPARENCES = ['light', 'dark', 'telephone'] as const;
export type Apparence = (typeof APPARENCES)[number];

const CLE = 'ancrage.apparence';

/** Ce que la page montre : le choix posé sur elle, même si l'appareil n'a pas pu le garder. */
export function apparenceChoisie(): Apparence {
  const { theme } = document.documentElement.dataset;
  return theme === 'light' || theme === 'dark' ? theme : 'telephone';
}

/** Pose le choix sur la page, tout de suite, et le garde sur l'appareil. Ne lève jamais. */
export function choisirApparence(choix: Apparence): void {
  if (choix === 'telephone') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = choix;
  try {
    if (choix === 'telephone') localStorage.removeItem(CLE);
    else localStorage.setItem(CLE, choix);
  } catch {
    // Pas de stockage : le choix vaut jusqu'au prochain chargement.
  }
}
