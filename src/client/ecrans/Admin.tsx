/*
 * L'administration, en français seulement (décision 2) : un sommaire, les personnes, les invitations,
 * les groupes, les droits sur les cours, l'utilisation (AD4) et les erreurs signalées, en tête s'il y en a (AD2-D4).
 * Réservée au propriétaire : pour une autre personne, les routes de l'API n'existent pas (404). Chaque section a son propre état d'échec (pour les
 * personnes, chaque fiche), affiché près de ses boutons ; après chaque changement, toutes les
 * données sont relues, comme au retour sur la page. La section des personnes est dans `AdminPersonnes.tsx`, celle des
 * invitations dans `AdminInvitations.tsx` ; ce que les
 * sections partagent est dans `admin-commun.ts` et `composants-admin.tsx`. Les groupes et les droits
 * sont dans `AdminGroupes.tsx` et `AdminDroits.tsx`, qui corrige les cartes et les corrections faites
 * (ADR-0024) dans `AdminCorrections.tsx`, les erreurs signalées dans
 * `AdminSignalements.tsx`.
 */
import { type ComponentChildren, Fragment } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Utilisation } from '../../domaine/utilisation.js';
import { appeler, type CoursResume } from '../api.js';
import { LienInterne, MessageErreur } from '../composants.js';
import { useChargement } from '../contexte.js';
import { textes } from '../textes.js';
import { SectionCorrections, SectionEditeurs } from './AdminCorrections.js';
import { SectionDroits } from './AdminDroits.js';
import { SectionGroupes } from './AdminGroupes.js';
import { SectionInvitation } from './AdminInvitations.js';
import { SectionPersonnes } from './AdminPersonnes.js';
import { SectionSignalements } from './AdminSignalements.js';
import { SectionUtilisation } from './AdminUtilisation.js';
import {
  type Donnees,
  type Droit,
  distinguer,
  type Editeurs,
  type Groupe,
  type InvitationEnAttente,
  LIBELLES,
  lireSiConnue,
  lireSignalements,
  type Personne,
  type PropsSection,
  type Suivi,
  T,
} from './admin-commun.js';

async function charger(): Promise<Donnees> {
  const [
    personnes,
    groupes,
    droits,
    cours,
    signalements,
    invitations,
    utilisation,
    editeurs,
    suivi,
  ] = await Promise.all([
    appeler<Personne[]>('GET', '/api/admin/personnes'),
    appeler<Groupe[]>('GET', '/api/admin/groupes'),
    appeler<Droit[]>('GET', '/api/admin/autorisations'),
    // Pour le propriétaire, la liste des cours est celle de tous les cours chargés.
    appeler<CoursResume[]>('GET', '/api/cours'),
    lireSignalements(),
    lireSiConnue<InvitationEnAttente[]>('/api/admin/invitations'),
    lireSiConnue<Utilisation>('/api/admin/utilisation'),
    lireSiConnue<Editeurs>('/api/admin/editeurs'),
    lireSiConnue<Suivi>('/api/admin/corrections'),
  ]);
  return {
    personnes: distinguer(personnes),
    groupes,
    droits,
    cours,
    signalements,
    invitations,
    utilisation,
    editeurs,
    suivi,
  };
}

/** Une section, telle que le sommaire la nomme : `id` est celui de son titre. */
interface SectionAdmin {
  id: string;
  titre: string;
  nombre?: number;
  contenu: ComponentChildren;
}

/**
 * Le sommaire (AD2-D2). Il amène la section et donne le focus à son titre, sans toucher à l'adresse :
 * le « retour » du téléphone quitte l'écran, et ne remonte pas de section en section.
 */
function Sommaire({ sections }: { sections: readonly SectionAdmin[] }) {
  const aller = (evenement: Event, id: string) => {
    const titre = document.getElementById(id);
    if (titre === null) {
      return;
    }
    evenement.preventDefault();
    titre.tabIndex = -1;
    titre.scrollIntoView();
    titre.focus({ preventScroll: true });
  };
  return (
    <nav class="sommaire" aria-label={T.admin_sommaire}>
      {sections.map(({ id, titre, nombre }) => (
        <a key={id} href={`#${id}`} onClick={(evenement) => aller(evenement, id)}>
          {titre}
          {nombre !== undefined && ` (${nombre})`}
        </a>
      ))}
    </nav>
  );
}

function sectionsDe(props: PropsSection, signalementsEnTete: boolean): SectionAdmin[] {
  const { donnees } = props;
  const signalements: SectionAdmin = {
    id: 'titre-signalements',
    titre: T.signalements_titre,
    nombre: donnees.signalements.length,
    contenu: <SectionSignalements {...props} />,
  };
  const autres: SectionAdmin[] = [
    {
      id: 'titre-personnes',
      titre: T.personnes_titre,
      nombre: donnees.personnes.length,
      contenu: <SectionPersonnes {...props} />,
    },
    {
      id: 'titre-inviter',
      titre: T.inviter_titre,
      contenu: <SectionInvitation {...props} />,
    },
    {
      id: 'titre-groupes',
      titre: T.groupes_titre,
      nombre: donnees.groupes.length,
      contenu: <SectionGroupes {...props} />,
    },
    { id: 'titre-droits', titre: T.droits_titre, contenu: <SectionDroits {...props} /> },
  ];
  if (donnees.editeurs !== undefined) {
    autres.push({
      id: 'titre-editeurs',
      titre: T.editeurs_titre,
      contenu: <SectionEditeurs {...props} editeurs={donnees.editeurs} />,
    });
  }
  if (donnees.suivi !== undefined) {
    autres.push({
      id: 'titre-corrections',
      titre: T.corrections_titre,
      nombre: donnees.suivi.enAttente,
      contenu: <SectionCorrections {...props} suivi={donnees.suivi} />,
    });
  }
  if (donnees.utilisation !== undefined) {
    autres.push({
      id: 'titre-utilisation',
      titre: T.utilisation_titre,
      contenu: <SectionUtilisation donnees={donnees} utilisation={donnees.utilisation} />,
    });
  }
  return signalementsEnTete ? [signalements, ...autres] : [...autres, signalements];
}

export function Admin() {
  const { donnees, erreur, recharger } = useChargement(charger, LIBELLES);
  // L'écran se relit quand on y revient : il a pu rester ouvert pendant que la classe s'inscrivait.
  useEffect(() => {
    const auRetour = () => {
      if (document.visibilityState === 'visible') {
        void recharger();
      }
    };
    document.addEventListener('visibilitychange', auRetour);
    return () => document.removeEventListener('visibilitychange', auRetour);
  }, [recharger]);
  // Une fois en tête, la section y reste jusqu'à la sortie de l'écran : traiter le dernier
  // signalement ne la fait pas partir sous le doigt.
  const enTete = useRef(false);
  enTete.current ||= (donnees?.signalements.length ?? 0) > 0;
  const sections = donnees === undefined ? [] : sectionsDe({ donnees, recharger }, enTete.current);

  return (
    <>
      <p>
        <LienInterne vers="/">{textes.fr.retour_accueil}</LienInterne>
      </p>
      <h2>{T.admin_titre}</h2>
      <MessageErreur message={erreur} />
      {erreur !== undefined && (
        <button type="button" class="secondaire" onClick={() => recharger()}>
          {textes.fr.reessayer}
        </button>
      )}
      {donnees === undefined && erreur === undefined && <p>{textes.fr.chargement}</p>}
      {donnees !== undefined && (
        <>
          <Sommaire sections={sections} />
          {sections.map(({ id, contenu }) => (
            <Fragment key={id}>{contenu}</Fragment>
          ))}
        </>
      )}
    </>
  );
}
