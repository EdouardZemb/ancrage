/*
 * Le titre de la page, par écran (U1, partie E) : l'historique du navigateur et son sélecteur
 * d'onglets distinguent les écrans, et un lecteur d'écran dit où l'on arrive. Le nom de
 * l'application vient en dernier, comme dans `index.html`, qui le porte seul avant le premier écran.
 */
import { useEffect } from 'preact/hooks';
import type { Route } from './routeur.js';
import { textesAdmin } from './textes.js';

const APPLICATION = 'ancrage';

/** « Titre · ancrage », les parties vides écartées ; sans partie, le nom de l'application seul. */
export function titreDePage(...parties: readonly (string | undefined)[]): string {
  return [...parties.filter((partie) => partie !== undefined && partie !== ''), APPLICATION].join(
    ' · ',
  );
}

/** Les textes de l'application qu'un titre d'écran emploie. */
type TextesDeTitre = Record<
  | 'cours_titre'
  | 'compte_lien'
  | 'connexion_titre'
  | 'invitation_titre'
  | 'lien_titre'
  | 'appareils_titre'
  | 'notice_lien',
  string
>;

/**
 * Le titre d'un écran, ou `null` pour l'écran d'un cours : il le pose lui-même, avec son onglet et
 * le titre du cours, qu'il est seul à connaître.
 */
export function titreDeLEcran(ecran: Route, t: TextesDeTitre): string | null {
  switch (ecran.ecran) {
    case 'cours':
      return null;
    case 'accueil':
      return titreDePage(t.cours_titre);
    case 'compte':
      return titreDePage(t.compte_lien);
    case 'connexion':
      return titreDePage(t.connexion_titre);
    case 'invitation':
      return titreDePage(t.invitation_titre);
    case 'lien':
      return titreDePage(t.lien_titre);
    case 'appareils':
      return titreDePage(t.appareils_titre);
    case 'admin':
      return titreDePage(textesAdmin.admin_titre);
    case 'confidentialite':
      return titreDePage(t.notice_lien);
    case 'mesure':
    case 'essai-micro':
      return titreDePage();
  }
}

/** Pose le titre de la page ; `null` le laisse comme il est. */
export function useTitreDePage(titre: string | null): void {
  useEffect(() => {
    if (titre !== null) document.title = titre;
  }, [titre]);
}
