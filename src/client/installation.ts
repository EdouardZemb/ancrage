/*
 * L'invitation à poser l'application sur l'écran d'accueil (lot U2, U2-D29 et U2-D30).
 *
 * Chromium offre de lancer l'installation par un évènement, `beforeinstallprompt`, qu'il envoie tôt :
 * `main.tsx` l'écoute dès son évaluation, et ce module le retient jusqu'à la fin d'une séance. Safari
 * n'offre rien, ni un autre navigateur d'un iPhone : l'écran dit alors le geste. L'application installée ne s'invite pas elle-même.
 *
 * Refermée, l'invitation ne revient pas sur cet appareil : une clé du `localStorage`,
 * `ancrage.installation`, le dit. Elle ne nomme personne, et reste après la déconnexion, le
 * changement de personne et la suppression du compte, comme le code de l'appareil (la notice le
 * dit). Si le stockage refuse, la fermeture vaut le temps de la page.
 */
const CLE = 'ancrage.installation';

/** L'évènement `beforeinstallprompt` de Chromium, que le DOM de TypeScript ne décrit pas. */
interface OffreDInstallation extends Event {
  prompt(): Promise<unknown>;
}

/** Ce que l'écran propose : le bouton du navigateur, ou le geste à dire. */
export type GesteDInstallation = 'bouton' | 'partage' | 'menu';

let offre: OffreDInstallation | null = null;
let lancementEnCours = false;
let refermeeDansLaPage = false;
const abonnes = new Set<() => void>();

function prevenir(): void {
  for (const abonne of abonnes) abonne();
}

/** Prévient `abonne` quand ce qu'il faut montrer change ; rend de quoi se désabonner. */
export function suivreLInvitation(abonne: () => void): () => void {
  abonnes.add(abonne);
  return () => {
    abonnes.delete(abonne);
  };
}

/** Écoute ce que le navigateur dit de l'installation. À appeler une fois, avant le chargement. */
export function ecouterLInstallation(
  fenetre: { addEventListener(nom: string, ecoute: (evenement: Event) => void): unknown } = window,
): void {
  fenetre.addEventListener('beforeinstallprompt', (evenement) => {
    // Sans cela, Chromium montre sa propre bannière au chargement : l'invitation vient à la fin
    // d'une séance, pas avant.
    evenement.preventDefault();
    offre = evenement as OffreDInstallation;
    prevenir();
  });
  fenetre.addEventListener('appinstalled', () => {
    offre = null;
    refermerLInvitation();
  });
}

/** Vrai dans l'application installée : par l'affichage, ou par la propriété propre à Safari. */
export function estInstallee(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function refermee(): boolean {
  if (refermeeDansLaPage) return true;
  try {
    return localStorage.getItem(CLE) !== null;
  } catch {
    return false;
  }
}

/** Referme l'invitation sur cet appareil, pour de bon. Ne lève jamais. */
export function refermerLInvitation(): void {
  refermeeDansLaPage = true;
  try {
    localStorage.setItem(CLE, '1');
  } catch {
    // Pas de stockage : la fermeture vaut jusqu'au prochain chargement.
  }
  prevenir();
}

/** Un iPhone, ou un iPad, qui se présente comme un Mac mais se touche. */
function estUnAppareilApple(): boolean {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}

/** Ce que l'écran de fin montre : rien, le bouton que le navigateur offre, ou le geste à dire. */
export function invitationAMontrer(): GesteDInstallation | null {
  if (estInstallee() || refermee()) return null;
  if (offre !== null) return 'bouton';
  return estUnAppareilApple() ? 'partage' : 'menu';
}

/**
 * Lance l'installation que le navigateur a offerte. L'offre ne sert qu'une fois : quelle que soit
 * la réponse, l'invitation se referme sur cet appareil, une fois la réponse donnée. D'ici là,
 * l'écran garde son bouton, qui ne relance rien.
 */
export async function lancerLInstallation(): Promise<void> {
  const retenue = offre;
  if (retenue === null || lancementEnCours) return;
  lancementEnCours = true;
  try {
    await retenue.prompt();
  } catch {
    // Une offre déjà lancée, ou que le navigateur retire : il n'y a plus rien à proposer.
  }
  offre = null;
  lancementEnCours = false;
  refermerLInvitation();
}

/** Pour les tests : la page oublie l'offre retenue et la fermeture qu'elle garde. */
export function oublierLInstallation(): void {
  offre = null;
  lancementEnCours = false;
  refermeeDansLaPage = false;
  abonnes.clear();
}
