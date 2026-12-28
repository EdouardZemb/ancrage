/*
 * L'adresse fausse (U5-D9) : la personne a ouvert un chemin que l'application ne connaît pas. L'écran
 * le plus proche s'affiche, et une ligne le dit. La marque vit dans le `sessionStorage` : elle passe
 * le rechargement d'une mise à jour, et ne vaut que pour lui. Rien ici ne lève : sans stockage, la
 * ligne tient seulement à la mémoire de la page.
 */

const CLE = 'ancrage.adresse-fausse';

/** Si la page vient d'être rechargée (une mise à jour de l'application, ou la personne). */
function pageRechargee(): boolean {
  const [chargement] = performance.getEntriesByType('navigation');
  return (chargement as PerformanceNavigationTiming | undefined)?.type === 'reload';
}

/**
 * Si la ligne se montre dès l'ouverture de la page : la marque est posée, et la page a été
 * rechargée. Une adresse ouverte autrement dans le même onglet (corrigée dans la barre, un lien
 * suivi) n'hérite pas de la marque d'avant : elle est retirée. `false` sans stockage lisible.
 */
export function adresseFausseRetenue(): boolean {
  try {
    if (sessionStorage.getItem(CLE) === null) return false;
    if (pageRechargee()) return true;
    sessionStorage.removeItem(CLE);
    return false;
  } catch {
    return false;
  }
}

/** Pose ou retire la marque. */
export function retenirAdresseFausse(fausse: boolean): void {
  try {
    if (fausse) sessionStorage.setItem(CLE, '1');
    else sessionStorage.removeItem(CLE);
  } catch {
    // Pas de stockage : la page s'en souvient seule.
  }
}
