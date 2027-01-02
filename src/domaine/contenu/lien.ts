import type { LienDeTache } from './modele.js';

/*
 * Le lien d'une tâche de fiche (ancrage#495) : une page extérieure que l'on ouvre d'un geste. Le
 * contrôle du contenu et l'écran jugent l'adresse par la même fonction : une adresse refusée ici
 * n'est jamais un lien là-bas, même servie par une autre version.
 */

/**
 * Le site de `adresse`, celui que l'on verra avant de toucher ; `undefined` si elle n'est pas une
 * adresse `https://` complète, sans espace ni identifiant de connexion. Un `exemple.org@autre.site`
 * ferait croire à un autre site que le sien.
 */
export function siteDuLien(adresse: unknown): string | undefined {
  if (typeof adresse !== 'string' || !/^https:\/\/[^\s\\]+$/.test(adresse)) return undefined;
  if (!URL.canParse(adresse)) return undefined;
  const { hostname, username, password } = new URL(adresse);
  return username === '' && password === '' ? hostname : undefined;
}

/** `tache`, avec le lien s'il y en a un ; sans lui, telle quelle : aucune clé n'apparaît. */
export function avecLien<T extends object>(
  tache: T,
  lien: LienDeTache | undefined,
): T & { lien?: LienDeTache } {
  return lien === undefined ? tache : { ...tache, lien: { ...lien } };
}
