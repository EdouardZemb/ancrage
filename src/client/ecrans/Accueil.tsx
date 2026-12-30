/*
 * L'accueil (`/`) de `personne` (P1-D1 à P1-D3). Il montre la liste des cours que garde l'appareil,
 * sans attendre le serveur (H1-D4), puis lit celle du serveur, et la range. Avec un seul cours, il
 * mène à sa séance du jour ; sans cours, au compte (`destinationDeLAccueil`) : c'est une redirection,
 * le bouton « retour » ne la retrouve pas. Avec plusieurs, il les liste, et dit de chacun ce qui est dû
 * aujourd'hui. La redirection se décide sur la première liste seulement : une liste affichée ne change
 * pas d'écran sous le doigt.
 *
 * Sans réseau, ou la session expirée ou d'une autre personne, il garde la liste de l'appareil (R23) :
 * on révise hors ligne. Mené au seul cours de l'appareil, il ne lit pas celle du serveur : l'écran du
 * cours s'en charge (`RetourAuxCours`). La lecture nomme la personne sous laquelle la liste sera
 * rangée (R36) : si la session est celle d'une autre, le serveur ne rend rien, rien n'est rangé, et
 * l'application passe en reconnexion.
 *
 * Un tour dit d'abord ce que l'appareil sait. Puis, la liste venue du réseau, il relit cours par
 * cours le contenu, comme l'écran d'un cours à son ouverture (sans quoi une carte publiée depuis ne
 * serait pas comptée), synchronise le journal, et recompte. Une panne sur un cours ne prive pas les
 * autres de leur compte. Un tour neuf (le retour du
 * réseau, un autre jour) périme le précédent, et l'écran quitté le périme aussi : il n'écrit alors
 * plus rien, ni liste, ni contenu, et ne passe pas au cours suivant. L'écran est propre à une
 * personne : sa clé la contient (`App.tsx`), comme celle d'un cours.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { coursServiUtilisable } from '../../domaine/cours/servi.js';
import { type CoursResume, ErreurApi, lireCours, listerCours } from '../api.js';
import { LienInterne, MessageErreur } from '../composants.js';
import { useApp } from '../contexte.js';
import { type EtatDuCours, etatSurLAppareil } from '../cours/dues-du-cours.js';
import { formater, langueDuCours } from '../cours/textes-cours.js';
import { aujourdhuiLocal } from '../cours/useProgression.js';
import { surRetourDuReseau } from '../declencheurs.js';
import { EncartNouveautes } from '../EncartNouveautes.js';
import { messageDErreur, sessionPerdue } from '../erreurs.js';
import { surRetourAuPremierPlan, surRetourUnAutreJour } from '../retour-du-jour.js';
import { cheminDOuverture, destinationDeLAccueil, naviguer } from '../routeur.js';
import { sessionVerifiee } from '../session-verifiee.js';
import { baseDeLaPage } from '../stockage/base-de-la-page.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import {
  copieDuCours,
  enregistrerCours,
  enregistrerListe,
  listeLocale,
} from '../stockage/cours-local.js';
import { synchroniserCours } from '../synchro.js';
import type { CleTexte } from '../textes.js';

/** Ce que l'accueil dit d'un cours, dans la langue de la personne. */
function texteDeLEtat(t: Record<CleTexte, string>, etat: EtatDuCours): string {
  switch (etat.etat) {
    case 'absent':
      return t.accueil_absent;
    case 'non_synchronise':
      return t.accueil_non_synchronise;
    case 'pas_commence':
      return t.accueil_pas_commence;
    case 'dues':
      return etat.n === 0 ? t.accueil_rien : formater(t.accueil_dues, { n: etat.n });
  }
}

/** Ce qu'un tour fait savoir à l'écran. Sans effet une fois le tour périmé. */
interface Tour {
  /** Le tour est encore celui de l'écran : il peut écrire. */
  actif(): boolean;
  /** Montre la liste ; rend faux si l'écran part ailleurs, et n'a donc rien à compter. */
  lister(cours: CoursResume[]): boolean;
  dire(cours: string, etat: EtatDuCours): void;
  /** Faute d'avoir pu compter : garde ce que l'écran disait déjà, sinon « pas synchronisé ». */
  direFaute(cours: string): void;
  retirer(cours: string): void;
  perdreLaSession(): void;
}

/** Une panne du stockage ou d'un calcul sur un cours : son lien reste, et le tour continue. */
function signaler(erreur: unknown): void {
  console.error('ancrage : l’accueil n’a pas pu compter ce qui est dû', erreur);
}

/** Range le contenu du cours tel que le serveur le sert aujourd'hui, s'il a changé. */
async function prendreLeContenu(
  base: BaseLocale,
  personne: string,
  id: string,
  tour: Tour,
): Promise<void> {
  const copie = await copieDuCours(base, personne, id);
  const lu = await lireCours(id, personne, copie?.empreinte);
  if (lu === 'inchange' || !tour.actif() || !coursServiUtilisable(lu.contenu)) return;
  await enregistrerCours(base, personne, lu.contenu, lu.empreinte);
}

/** Met un cours à jour depuis le serveur ; rend faux si le tour doit s'arrêter là. */
async function mettreAJour(
  base: BaseLocale,
  personne: string,
  id: string,
  tour: Tour,
): Promise<boolean> {
  try {
    await prendreLeContenu(base, personne, id, tour);
  } catch (echec) {
    if (!tour.actif()) return false;
    if (sessionPerdue(echec)) {
      tour.perdreLaSession();
      return false;
    }
    if (echec instanceof ErreurApi && echec.code === 'reseau') return false;
    // Un contenu introuvable ou illisible : la synchronisation dira si le droit est retiré.
  }
  if (!tour.actif()) return false;
  // Une panne n'empêche pas de recompter : le contenu vient d'être rangé.
  const { etat } = await synchroniserCours(base, personne, id).catch((erreur) => {
    signaler(erreur);
    return { etat: 'erreur' as const };
  });
  if (!tour.actif()) return false;
  if (etat === 'indisponible') {
    tour.retirer(id);
    return true;
  }
  if (etat === 'reconnexion') tour.perdreLaSession();
  tour.dire(id, await etatSurLAppareil(base, personne, id, aujourdhuiLocal()));
  return etat !== 'reconnexion' && etat !== 'hors_ligne';
}

/** La liste du réseau, rangée. @throws l'échec du réseau. */
async function lireLaListe(
  base: BaseLocale | undefined,
  personne: string,
  tour: Tour,
): Promise<CoursResume[]> {
  const cours = await listerCours(personne);
  if (base !== undefined && tour.actif()) {
    // La liste rangée sert hors ligne ; ne pas pouvoir la ranger n'empêche pas d'avancer.
    await enregistrerListe(base, personne, cours).catch(() => {});
  }
  return cours;
}

/** Dit ce que l'appareil sait de chaque cours. */
async function direLesCours(
  base: BaseLocale,
  personne: string,
  cours: readonly CoursResume[],
  tour: Tour,
): Promise<void> {
  for (const { id } of cours) {
    try {
      tour.dire(id, await etatSurLAppareil(base, personne, id, aujourdhuiLocal()));
    } catch (erreur) {
      signaler(erreur);
      tour.direFaute(id);
    }
  }
}

async function faireLeTour(personne: string, tour: Tour): Promise<void> {
  const base = await baseDeLaPage().catch(() => undefined);
  const gardee =
    base === undefined ? undefined : await listeLocale(base, personne).catch(() => undefined);
  if (!tour.actif()) return;
  // Une liste vide ne décide de rien : un cours a pu s'ouvrir depuis.
  const connue = gardee !== undefined && gardee.length > 0 ? gardee : [];
  if (connue.length > 0 && !tour.lister(connue)) return;
  if (base !== undefined) await direLesCours(base, personne, connue, tour);
  await sessionVerifiee();
  if (!tour.actif()) return;
  let cours: CoursResume[];
  try {
    cours = await lireLaListe(base, personne, tour);
  } catch (echec) {
    if (gardee === undefined) throw echec;
    if (sessionPerdue(echec)) tour.perdreLaSession();
    if (connue.length === 0) tour.lister(gardee);
    return;
  }
  if (!tour.actif()) return;
  if (!tour.lister(cours)) return;
  if (base === undefined) {
    for (const { id } of cours) tour.dire(id, { etat: 'absent' });
    return;
  }
  const dits = new Set(connue.map(({ id }) => id));
  await direLesCours(
    base,
    personne,
    cours.filter(({ id }) => !dits.has(id)),
    tour,
  );
  for (const { id } of cours) {
    if (!tour.actif()) return;
    try {
      if (!(await mettreAJour(base, personne, id, tour))) return;
    } catch (erreur) {
      signaler(erreur);
    }
  }
}

export function Accueil(props: { personne: string }) {
  const { personne } = props;
  const app = useApp();
  const { t } = app;
  const appCourante = useRef(app);
  appCourante.current = app;
  // La première liste décide de la redirection ; `cours` est celle qu'on affiche.
  const [premiere, setPremiere] = useState<CoursResume[] | undefined>();
  const [cours, setCours] = useState<CoursResume[]>([]);
  const [etats, setEtats] = useState<ReadonlyMap<string, EtatDuCours>>(new Map());
  const [erreur, setErreur] = useState<string | undefined>();
  const [essai, setEssai] = useState(0);
  // Une liste a été affichée : l'écran reste, même si elle tombe à un cours.
  const affichee = useRef(false);

  // `useLayoutEffect` : sa fin passe au démontage même, avant toute écriture d'un tour périmé.
  useLayoutEffect(() => {
    let courant = true;
    const siCourant = (faire: () => void) => {
      if (courant) faire();
    };
    const tour: Tour = {
      actif: () => courant,
      lister: (lus) => {
        siCourant(() => {
          affichee.current ||= lus.length > 1;
          setPremiere((avant) => avant ?? lus);
          setCours(lus);
          setErreur(undefined);
        });
        return courant && affichee.current;
      },
      dire: (id, etat) => siCourant(() => setEtats((avant) => new Map(avant).set(id, etat))),
      direFaute: (id) =>
        siCourant(() =>
          setEtats((avant) =>
            avant.has(id) ? avant : new Map(avant).set(id, { etat: 'non_synchronise' }),
          ),
        ),
      retirer: (id) => siCourant(() => setCours((avant) => avant.filter((c) => c.id !== id))),
      perdreLaSession: () => siCourant(() => appCourante.current.definirMoi(undefined)),
    };
    faireLeTour(personne, tour).catch((echec) => {
      if (sessionPerdue(echec)) tour.perdreLaSession();
      siCourant(() => setErreur(messageDErreur(echec, appCourante.current.t)));
    });
    return () => {
      courant = false;
    };
  }, [personne, essai]);

  useEffect(() => {
    const relire = () => setEssai((n) => n + 1);
    const retirerLeRetour = surRetourDuReseau(relire);
    const retirer = surRetourUnAutreJour(aujourdhuiLocal, relire);
    const retirerLePremierPlan = surRetourAuPremierPlan(relire);
    return () => {
      retirerLeRetour();
      retirer();
      retirerLePremierPlan();
    };
  }, []);

  const cible = useMemo(
    () => (premiere === undefined ? undefined : destinationDeLAccueil(premiere)),
    [premiere],
  );
  useEffect(() => {
    if (cible !== undefined) naviguer(cible, { remplacer: true });
  }, [cible]);

  if (erreur !== undefined && premiere === undefined) {
    return (
      <>
        <MessageErreur message={erreur} />
        <button type="button" class="secondaire" onClick={() => setEssai((n) => n + 1)}>
          {t.reessayer}
        </button>
      </>
    );
  }
  if (premiere === undefined || cible !== undefined) return <p>{t.chargement}</p>;
  return (
    <>
      {/* Un nom d'un cours que l'encart cite prend la langue des cours de la personne (U2-D26). */}
      <EncartNouveautes
        langue={app.langue}
        languesDesCours={cours.map(({ langue }) => langueDuCours(langue))}
      />
      <h2>{t.cours_titre}</h2>
      {cours.length === 0 && <p>{t.cours_aucun}</p>}
      <nav class="menu" aria-label={t.cours_titre} data-testid="accueil-cours">
        {cours.map(({ id, titre, langue }) => {
          const etat = etats.get(id);
          return (
            <LienInterne key={id} vers={cheminDOuverture(id)}>
              <span lang={langue}>{titre}</span>
              <span class="detail">{etat === undefined ? '…' : texteDeLEtat(t, etat)}</span>
            </LienInterne>
          );
        })}
      </nav>
    </>
  );
}
