/*
 * L'écran d'un cours (`/cours/<id>[/<onglet>]`) : en tête le titre du cours et l'état de la
 * synchronisation, puis la barre des onglets (H:195-208), puis l'onglet courant. Les écrans du cours
 * sont dans la langue du cours (décision 3), le reste de l'application dans celle de la personne.
 *
 * Le contenu est d'abord lu dans IndexedDB, pour s'afficher sans attendre le réseau, puis toujours
 * demandé au serveur, qui ne le renvoie que s'il a changé (`lireCours`), et rangé : un contenu qui
 * change, ou un cours dont le droit revient, est ainsi à jour. Si le serveur dit le cours
 * introuvable, l'écran ne montre que cela, même s'il en a une copie : effacer la copie est le
 * travail de la synchronisation (`synchroniserCours`).
 *
 * Un contenu neuf n'interrompt pas ce qui est commencé (H1-D5) : il est rangé, et prend effet à la
 * série suivante, à la sortie de l'onglet si rien n'y reste en cours, ou à l'ouverture suivante.
 * L'onglet de l'examen le prend tout de suite, et y garde son passage (H1-D6).
 *
 * Un contenu qui n'a pas la forme que cet écran sait afficher (`coursServiUtilisable`) n'est ni
 * rangé ni affiché : c'est celui d'un serveur d'une autre version, après un retour arrière vers la
 * v0.3.0 par exemple. La copie de l'appareil reste alors affichée ; sans copie utilisable, l'écran
 * dit le cours indisponible.
 *
 * L'écran est propre à une personne (sa clé la contient, `App.tsx`) : une fois démonté, rien de ce
 * qu'il a lu ne s'écrit plus.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { lireLangueApprise } from '../../domaine/cartes/phrases.js';
import {
  type CoursPrepare,
  type Onglet,
  ongletsDuCours,
  preparerCours,
} from '../../domaine/cours/prepare.js';
import { type CoursServi, coursServiUtilisable } from '../../domaine/cours/servi.js';
import type { SeanceCartes } from '../../domaine/seances/cartes.js';
import type { Passage } from '../../domaine/seances/examen-garde.js';
import { departDuPlanning } from '../../domaine/seances/planning.js';
import {
  type CoursResume,
  ErreurApi,
  type LectureDuCours,
  lireCours,
  lireSon,
  listerCours,
} from '../api.js';
import { identifiantAppareil } from '../appareil.js';
import { LienInterne, MessageErreur, Rattrapage } from '../composants.js';
import { useApp } from '../contexte.js';
import { EncartNouveautesTenu, useEncartNouveautes } from '../EncartNouveautes.js';
import { messageDErreur, sessionPerdue } from '../erreurs.js';
import { cheminDuCours, naviguer } from '../routeur.js';
import { declarerSeance } from '../seance.js';
import { sessionVerifiee } from '../session-verifiee.js';
import { baseDeLaPage } from '../stockage/base-de-la-page.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import {
  type CopieDuCours,
  copieDuCours,
  enregistrerCours,
  enregistrerListe,
  listeLocale,
} from '../stockage/cours-local.js';
import { titreDePage, useTitreDePage } from '../titre-de-page.js';
import { useBarreDOnglets } from './barre-d-onglets.js';
import type { CalculsGardes } from './calcul-garde.js';
import { assourdirLeCours } from './composants-cours.js';
import {
  CLE_EXAMEN,
  CLE_SEANCE_IMPOSEE,
  type ContexteCours,
  ContexteDuCours,
  etatDOngletSur,
  oubliDOngletSur,
  type PredicatsDeSeance,
  seanceDansLaMemoire,
  seanceSousCleSur,
  useCours,
} from './contexte-cours.js';
import { type Brouillon, CorrigerCarte } from './correction/CorrigerCarte.js';
import type { LireSon } from './ecoute/charger.js';
import { ListeDesMots, useToucherDesMots } from './ecoute/EcouteDesMots.js';
import { ContexteDeLOreille, useOreilleDuCours } from './ecoute/oreille-du-cours.js';
import { Apercu } from './onglets/Apercu.js';
import { Cartes } from './onglets/Cartes.js';
import { Examen } from './onglets/Examen.js';
import { CLE_PALIER_VISE } from './onglets/ExamenDePalier.js';
import { Exercices } from './onglets/Exercices.js';
import { Feuilles } from './onglets/Feuilles.js';
import { Heute } from './onglets/Heute.js';
import { Mots } from './onglets/Mots.js';
import { Planning } from './onglets/Planning.js';
// Le type `Progression` de `useProgression` porte déjà ce nom.
import { Progression as OngletProgression } from './onglets/Progression.js';
import { Quiz } from './onglets/Quiz.js';
import { Recherche } from './onglets/Recherche.js';
import { Schemas } from './onglets/Schemas.js';
import { Textes } from './onglets/Textes.js';
import { ecrirePassage, lirePassage } from './passage-garde.js';
import {
  avecLesListesRelues,
  ecrirePreferences,
  lirePreferences,
  type Preferences,
} from './preferences.js';
import { examenEnCours } from './seances-en-cours.js';
import { type CleTexteCours, formater, langueDuCours, textesDuCours } from './textes-cours.js';
import { useNotesManquees } from './useNotesManquees.js';
import { type Progression, useProgression } from './useProgression.js';
import { useSaisies } from './useSaisies.js';
import { useSignalements } from './useSignalements.js';

type Contenu =
  | { etat: 'chargement' }
  // `duReseau` : le serveur vient de rendre ce contenu, ou de le dire inchangé (ménage des saisies).
  | { etat: 'pret'; cours: CoursServi; duReseau: boolean }
  | { etat: 'introuvable' }
  | { etat: 'erreur'; message: string };

/** Deux contenus identiques : le second ne remplace pas le premier, les onglets ne bougent pas. */
function memeContenu(a: CoursServi, b: CoursServi): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Le texte de l'état de la synchronisation, en tête du cours. Il dit ce qui compte pour la
 * personne : ses réponses sont-elles chez le serveur ? La file vide, elles le sont toutes, même si
 * la dernière synchronisation n'a pas pu lire celles des autres appareils. Une réponse pas encore
 * partie n'attend la connexion que si le serveur ne répond pas ou si la session est à rouvrir ; sinon
 * elle s'enregistre (M17-D2). Sans stockage sur l'appareil, rien n'est gardé : il le dit, et jamais « Gespeichert ».
 */
export function texteDeSynchro(
  t: Record<CleTexteCours, string>,
  progression: Pick<Progression, 'enAttente' | 'enCours' | 'stockageIndisponible' | 'synchro'>,
): string {
  if (progression.stockageIndisponible) return t.synchro_stockage_indisponible;
  if (progression.enCours) return t.synchro_en_cours;
  if (progression.enAttente === 0) return t.synchro_a_jour;
  if (progression.synchro !== 'hors_ligne' && progression.synchro !== 'reconnexion') {
    return t.synchro_en_cours;
  }
  // La session à rouvrir : les réponses attendent la personne, pas le réseau (U5-D6).
  const aReconnecter = progression.synchro === 'reconnexion';
  if (progression.enAttente === 1) {
    return aReconnecter ? t.synchro_une_a_reconnecter : t.synchro_une_en_attente;
  }
  return formater(aReconnecter ? t.synchro_a_reconnecter : t.synchro_en_attente, {
    n: progression.enAttente,
  });
}

/**
 * L'état calme de l'enregistrement : tout est gardé, ou le sera sans que la personne fasse rien.
 * Il change à chaque réponse ; l'en-tête du cours le tait (U2-D1), pour tenir en une ligne qui ne
 * bouge pas. Ce qui attend la personne (hors ligne, sans stockage) n'est pas calme.
 */
export function synchroCalme(
  progression: Pick<Progression, 'enAttente' | 'enCours' | 'stockageIndisponible' | 'synchro'>,
): boolean {
  if (progression.stockageIndisponible) return false;
  if (progression.enCours || progression.enAttente === 0) return true;
  return progression.synchro !== 'hors_ligne' && progression.synchro !== 'reconnexion';
}

/**
 * Ce que la personne a choisi, pour sa journée ou pour l'onglet qu'elle ouvre : un contenu neuf ne le
 * change pas, à la différence d'une série, faite des unités d'avant.
 */
const CHOIX_GARDES = ['heute/libre', 'heute/courte', 'heute/pose', CLE_PALIER_VISE];

/**
 * Les états que la sortie de l'onglet peut perdre pour un contenu neuf (H1-D5). Ces séries n'ont pas de
 * fin, et chaque réponse y est au journal dès qu'elle est donnée ; une explication lue dans la recherche
 * se relit. Toute autre séance commencée attend sa fin : une fiche, une carte vérifiée et pas encore
 * comptée s'y perdraient.
 */
const SANS_FIN = ['quiz', 'mots', 'schemas', 'exercices', 'recherche/mecanisme'];

/** Ce que l'écran du cours dit à celui qui lit le contenu, et l'inverse (H1-D5). */
interface ContenuNeuf {
  /** Quelque chose est commencé : un contenu neuf attendrait. Posé par l'écran du cours. */
  retenu: { current: () => boolean };
  /** Le contenu neuf qui attend prend effet ; rend `false` s'il n'y en a pas. */
  prendre(): boolean;
}

/** Dans un cours, l'encart des nouveautés montre une ligne et replie les autres (U2-D2). */
const LIGNES_DE_L_ENCART = 1;

/** Le libellé d'un onglet : un texte d'interface, ou le titre de son module (décision 19). */
function libelleDOnglet(
  onglet: Onglet,
  cours: CoursPrepare,
  t: Record<CleTexteCours, string>,
): string {
  switch (onglet) {
    case 'heute':
      return t.onglet_heute;
    case 'planning':
      return t.onglet_planning;
    case 'apercu':
      return t.onglet_apercu;
    case 'cartes':
      return t.onglet_cartes;
    case 'quiz':
      return t.onglet_quiz;
    case 'mots':
      return cours.morphologie?.titre ?? '';
    case 'schemas':
      return t.onglet_schemas;
    case 'textes':
      return cours.textes[0]?.titre ?? '';
    case 'exercices':
      return cours.exercices?.titre ?? '';
    case 'feuilles':
      return t.onglet_feuilles;
    case 'examen':
      return cours.examen?.titre ?? '';
    case 'progression':
      return t.onglet_progression;
    case 'recherche':
      return t.recherche_ouvrir;
  }
}

/**
 * Les cartes, avec la séance que l'examen leur a imposée, s'il en a imposé une (« Fehler als
 * Karteikarten üben »). La séance est gardée dans la mémoire des onglets : c'est toujours le même
 * objet, que `Cartes` reconnaît à sa référence.
 */
function CartesDuCours() {
  const { useEtatDOnglet } = useCours();
  const [imposee] = useEtatDOnglet<SeanceCartes | undefined>(CLE_SEANCE_IMPOSEE, () => undefined);
  return <Cartes seanceImposee={imposee} />;
}

/** L'onglet courant. */
function OngletCourant(props: { onglet: Onglet }) {
  const { onglet } = props;
  switch (onglet) {
    case 'heute':
      return <Heute />;
    case 'planning':
      return <Planning />;
    case 'apercu':
      return <Apercu />;
    case 'cartes':
      return <CartesDuCours />;
    case 'quiz':
      return <Quiz />;
    case 'mots':
      return <Mots />;
    case 'schemas':
      return <Schemas />;
    case 'textes':
      return <Textes />;
    case 'exercices':
      return <Exercices />;
    case 'feuilles':
      return <Feuilles />;
    case 'examen':
      return <Examen />;
    case 'progression':
      return <OngletProgression />;
    case 'recherche':
      return <Recherche />;
    default: {
      // Un onglet oublié ici ne s'afficherait pas, sans erreur : `pnpm types` le signale.
      const _exhaustif: never = onglet;
      return null;
    }
  }
}

function CoursOuvert(props: {
  personne: string;
  servi: CoursServi;
  duReseau: boolean;
  onglet: Onglet;
  neuf: ContenuNeuf;
  /** La personne corrige les cartes de ce cours (ADR-0024). */
  modifiable: boolean;
  /** Redemande le cours au serveur : une correction l'a changé. */
  relire(): void;
}) {
  const { personne, servi, neuf, modifiable, relire } = props;
  const app = useApp();
  const cours = useMemo(() => preparerCours(servi), [servi]);
  const id = cours.cours.id;
  const { langue, langueApprise } = cours.cours;
  const t = useMemo(
    () => textesDuCours(langue, lireLangueApprise(langueApprise)),
    [langue, langueApprise],
  );
  const progression = useProgression(personne, cours, props.duReseau);
  const saisies = useSaisies(personne, id, progression.jugementsDesFiches);
  const signalements = useSignalements(personne, id);
  const notesManquees = useNotesManquees(personne, id);
  const lireSonDuCours = useCallback<LireSon>(
    (unite, cote) => sessionVerifiee().then(() => lireSon(id, unite, cote, personne)),
    [id, personne],
  );

  // La mémoire des onglets : un autre contenu du cours la remet à zéro, car les unités d'une série
  // gardée ne seraient plus celles du cours. Seule une Prüfung y revient, sur les questions de ce
  // contenu, après un rechargement comme après un contenu neuf (M15-D4).
  const memoireDAvant = useRef<ReadonlyMap<string, unknown>>(new Map());
  const memoireDesOnglets = useMemo(() => {
    const memoire = new Map<string, unknown>(
      [...memoireDAvant.current].filter(([cle]) => CHOIX_GARDES.includes(cle)),
    );
    memoireDAvant.current = memoire;
    const passage = lirePassage(personne, cours);
    if (passage !== null) memoire.set(CLE_EXAMEN, passage);
    return memoire;
  }, [cours, personne]);
  // Les choix de la personne, relus quand le cours change (il peut ne plus connaître un choix gardé) ou
  // le jour. Les listes s'ouvrent sur l'étape en cours, qui suit le départ et les décalages (M26-D18) :
  // le journal lu, ou décalé, on relit aussi.
  const { aujourdhui: jourDuCours, evenements: journal, decalages: poses } = progression;
  const depart = useMemo(() => departDuPlanning(journal, jourDuCours), [journal, jourDuCours]);
  const dernieres = useRef<
    { jour: string; memoire: unknown; preferences: Preferences } | undefined
  >(undefined);
  const lues = useMemo(() => {
    const relues = lirePreferences(personne, cours, jourDuCours, depart, poses);
    const avant = dernieres.current;
    if (avant?.memoire !== memoireDesOnglets || avant.jour !== jourDuCours) return relues;
    return avecLesListesRelues(avant.preferences, relues, memoireDesOnglets);
  }, [personne, cours, memoireDesOnglets, jourDuCours, depart, poses]);
  const [choix, setChoix] = useState<{ de: Preferences; preferences: Preferences }>();
  const preferences = choix?.de === lues ? choix.preferences : lues;
  dernieres.current = { jour: jourDuCours, memoire: memoireDesOnglets, preferences };
  const changerPreferences = useCallback(
    (choisies: Preferences) => {
      setChoix({ de: lues, preferences: choisies });
      ecrirePreferences(personne, id, choisies);
    },
    [personne, id, lues],
  );

  // Les prédicats de séance (2a-D3) vont avec elle : ils sont remis à zéro ensemble.
  const predicatsDeSeance = useMemo<PredicatsDeSeance>(() => new Map(), [memoireDesOnglets]);
  // Une Prüfung qui commence ou finit change l'en-tête (M14-D5), hors de l'onglet qui l'écrit.
  const [, redessiner] = useState(0);
  const useEtatDOnglet = useMemo(
    () =>
      etatDOngletSur(memoireDesOnglets, predicatsDeSeance, (cle) => {
        if (cle !== CLE_EXAMEN) return;
        const passage = (memoireDesOnglets.get(cle) ?? null) as Passage | null;
        // Remise, elle ne se garde qu'une fois au journal (`enregistrerExamen`, plus bas) : rechargée
        // avant, la page rend la Prüfung à remettre, et non une correction que le journal n'a pas.
        if (passage === null || passage.resultat === null) ecrirePassage(personne, id, passage);
        redessiner((n) => n + 1);
      }),
    [memoireDesOnglets, predicatsDeSeance, personne, id],
  );
  const onglets = useMemo(() => ongletsDuCours(cours), [cours]);
  // Chercher un terme (M14) : dans les cartes, et pas pendant une Prüfung.
  const enExamen = examenEnCours((memoireDesOnglets.get(CLE_EXAMEN) ?? null) as Passage | null);
  const peutChercher = cours.chapitres.length > 0 && !enExamen;
  // Entendre un mot, une réponse (LG3) : dans un cours de langue, et jamais pendant une Prüfung.
  const oreilleDuCours = useOreilleDuCours(personne, cours, lireSonDuCours);
  const oreille = enExamen ? undefined : oreilleDuCours;
  const ecran = useRef<HTMLDivElement>(null);
  useToucherDesMots(ecran, oreille);
  // Un onglet que ce cours n'a pas (un module retiré, une adresse ancienne) : l'aperçu.
  const ouvrable = props.onglet === 'recherche' ? peutChercher : onglets.includes(props.onglet);
  const onglet = ouvrable ? props.onglet : 'apercu';
  // Ce qui est commencé retient un contenu neuf (H1-D5) : la personne a touché l'onglet, même sans
  // répondre encore, ou une séance y est gardée. Un examen n'en est pas (H1-D6).
  const touche = useRef(false);
  const retientHors = (exclues: readonly string[]): boolean => {
    const comptees = new Map([...predicatsDeSeance].filter(([cle]) => !exclues.includes(cle)));
    if (seanceDansLaMemoire(memoireDesOnglets, comptees) !== null) return true;
    // Une carte cherchée ou des fautes à revoir, posées pour l'onglet des cartes : pas encore finies.
    const cartes = memoireDesOnglets.get('cartes') as { seance: SeanceCartes } | undefined;
    return (
      memoireDesOnglets.get(CLE_SEANCE_IMPOSEE) !== undefined &&
      (cartes === undefined || cartes.seance.file.length > 0)
    );
  };
  neuf.retenu.current = () => onglet !== 'examen' && (touche.current || retientHors([CLE_EXAMEN]));
  const panneau = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const noter = () => {
      touche.current = true;
    };
    const noeud = panneau.current;
    noeud?.addEventListener('click', noter, true);
    noeud?.addEventListener('input', noter, true);
    // Les touches d'une carte jouent pour tout l'écran (`useTouches`).
    window.addEventListener('keydown', noter, true);
    return () => {
      noeud?.removeEventListener('click', noter, true);
      noeud?.removeEventListener('input', noter, true);
      window.removeEventListener('keydown', noter, true);
    };
  }, []);
  const { prendre } = neuf;
  // Une série finie laisse la place au contenu neuf, sauf si une séance d'un autre onglet s'y perdrait.
  const finRetenue = useRef<() => boolean>(() => false);
  finRetenue.current = () => retientHors([CLE_EXAMEN, ...SANS_FIN]);
  const prendreLeContenuNeuf = useCallback(() => {
    if (finRetenue.current()) return false;
    touche.current = false;
    return prendre();
  }, [prendre]);
  const ongletDAvant = useRef(onglet);
  useLayoutEffect(() => {
    if (ongletDAvant.current === onglet) return;
    ongletDAvant.current = onglet;
    touche.current = false;
    if (!finRetenue.current()) prendre();
  });
  // Le titre de la page : l'onglet, puis le cours (U1, partie E).
  useTitreDePage(titreDePage(libelleDOnglet(onglet, cours, t), cours.cours.titre));
  // L'onglet choisi, ramené dans la barre qui défile, par son seul défilement (R40) : ni
  // `scrollIntoView` ni `focus()`, le point de départ du clavier ne bouge pas. La barre est suivie
  // tant qu'elle est montée : son bord dit qu'elle continue (U2-D24).
  const tenirLaBarre = useBarreDOnglets(onglet);
  useEffect(() => {
    if (onglet !== props.onglet) naviguer(cheminDuCours(id), { remplacer: true });
  }, [onglet, props.onglet, id]);
  const aller = useCallback((vers: Onglet) => naviguer(cheminDuCours(id, vers)), [id]);

  const oublierEtatDOnglet = useMemo(
    () => oubliDOngletSur(memoireDesOnglets, predicatsDeSeance),
    [memoireDesOnglets, predicatsDeSeance],
  );
  const seanceSousCle = useMemo(
    () => seanceSousCleSur(memoireDesOnglets, predicatsDeSeance),
    [memoireDesOnglets, predicatsDeSeance],
  );
  // Tant qu'un état de la mémoire est une séance en cours, l'application ne se met pas à jour.
  // `useLayoutEffect`, car sa fin passe au démontage même : la règle d'une navigation, évaluée une
  // tâche après le rendu (2a-D2), ne voit plus la séance d'un cours quitté. Celle d'un `useEffect`
  // attendrait l'affichage suivant, et la version ne s'appliquerait pas à la sortie du cours.
  useLayoutEffect(
    () => declarerSeance(() => seanceDansLaMemoire(memoireDesOnglets, predicatsDeSeance)),
    [memoireDesOnglets, predicatsDeSeance],
  );

  // La session a expiré, ou elle est celle d'une autre personne : l'application le dit (bandeau),
  // la révision continue, la file attend (décision 14).
  const sessionTerminee = progression.synchro === 'reconnexion';
  const { definirMoi } = app;
  useEffect(() => {
    if (sessionTerminee) definirMoi(undefined);
  }, [sessionTerminee, definirMoi]);

  const {
    evenements,
    etats,
    aujourdhui,
    fautes,
    rebelles,
    ecartes,
    enregistrer,
    annuler,
    enregistrerExamen: journaliserExamen,
    rendreLaFiche,
    finDeSeance,
    joursLibres,
    absence,
    changerAbsence,
    objectifsAtteints,
    cocherObjectif,
    decalages,
    decalerLeProgramme,
  } = progression;
  const enregistrerExamen = useCallback<ContexteCours['enregistrerExamen']>(
    async (resultat, reponses) => {
      const range = await journaliserExamen(resultat, reponses);
      // Un passage effacé entre-temps (déconnexion, « Neue Prüfung ») ne revient pas.
      const passage = (memoireDesOnglets.get(CLE_EXAMEN) ?? null) as Passage | null;
      if (range && passage !== null && lirePassage(personne, cours) !== null) {
        ecrirePassage(personne, id, passage);
      }
      return range;
    },
    [journaliserExamen, memoireDesOnglets, personne, cours, id],
  );
  // L'écran monté dans l'onglet dit qu'il n'a rien autour (U3-D1) : un examen ouvert, une fiche
  // ouverte sur ses étapes. Le temps de son montage, ce cours ne rend ni son en-tête, ni la barre
  // d'onglets, ni l'encart ; à l'entrée, la page est ramenée en haut.
  const [sansRienAutour, setSansRienAutour] = useState(false);
  const direSansRienAutour = useCallback(() => {
    setSansRienAutour(true);
    window.scrollTo(0, 0);
    return () => setSansRienAutour(false);
  }, []);
  // L'encart des nouveautés : l'écran le tient, pour dire aux onglets s'il est ouvert (U2-D3). Il
  // compte comme fermé pour un onglet qui n'a rien autour : il n'est pas rendu, sans être lu.
  const encart = useEncartNouveautes();
  const calculsGardes = useRef<CalculsGardes>(new Map());
  const encartOuvert = encart.aMontrer !== undefined && !sansRienAutour;
  // La carte ouverte à la correction, et ce qui y est tapé, gardé tant que le cours est ouvert.
  const [aCorriger, setACorriger] = useState<string>();
  const brouillons = useRef(new Map<string, Brouillon>());
  const cartesModifiables = useMemo(
    () =>
      new Map(
        cours.unites
          .filter(({ sens, explication }) => sens === 'direct' && explication === undefined)
          .map((unite) => [unite.carte, unite]),
      ),
    [cours],
  );
  const corriger = useMemo(
    () =>
      modifiable ? { cartes: new Set(cartesModifiables.keys()), ouvrir: setACorriger } : undefined,
    [modifiable, cartesModifiables],
  );
  const carteOuverte = aCorriger === undefined ? undefined : cartesModifiables.get(aCorriger);
  const contexte = useMemo<ContexteCours>(
    () => ({
      cours,
      t,
      langueDeLaPersonne: app.langue,
      evenements,
      etats,
      aujourdhui,
      appareil: identifiantAppareil(),
      historiqueAttendu: progression.historiqueAttendu,
      fautes,
      rebelles,
      ecartes,
      enregistrer,
      annuler,
      enregistrerExamen,
      rendreLaFiche,
      finDeSeance,
      joursLibres,
      absence,
      changerAbsence,
      objectifsAtteints,
      cocherObjectif,
      decalages,
      decalerLeProgramme,
      preferences,
      changerPreferences,
      hasard: Math.random,
      aller,
      saisies,
      signalements,
      notesManquees,
      corriger,
      lireSon: lireSonDuCours,
      useEtatDOnglet,
      oublierEtatDOnglet,
      seanceSousCle,
      prendreLeContenuNeuf,
      calculsGardes: calculsGardes.current,
      encartOuvert,
      sansRienAutour: direSansRienAutour,
    }),
    [
      cours,
      t,
      app.langue,
      evenements,
      etats,
      aujourdhui,
      progression.historiqueAttendu,
      fautes,
      rebelles,
      ecartes,
      enregistrer,
      annuler,
      enregistrerExamen,
      rendreLaFiche,
      finDeSeance,
      joursLibres,
      absence,
      changerAbsence,
      objectifsAtteints,
      cocherObjectif,
      decalages,
      decalerLeProgramme,
      preferences,
      changerPreferences,
      aller,
      saisies,
      signalements,
      notesManquees,
      corriger,
      lireSonDuCours,
      useEtatDOnglet,
      oublierEtatDOnglet,
      seanceSousCle,
      prendreLeContenuNeuf,
      encartOuvert,
      direSansRienAutour,
    ],
  );

  // Le droit a été retiré : la synchronisation a oublié le cours (décision 13), et la Prüfung part
  // avec lui (M15-D5).
  const retire = progression.synchro === 'indisponible';
  useEffect(() => {
    if (retire) ecrirePassage(personne, id, null);
  }, [retire, personne, id]);
  // L'en-tête du cours tient lieu de celui de l'application, qui s'efface (U2-D1) : `body` porte la
  // marque tant que cet en-tête est rendu. Un cours au droit retiré n'en a pas, et garde l'autre.
  useLayoutEffect(() => {
    if (retire) return;
    document.body.classList.add('dans-un-cours');
    return () => document.body.classList.remove('dans-un-cours');
  }, [retire]);
  // Sans rien autour, le retour aux cours, rendu hors de ce cours, s'efface par une marque de plus.
  // À l'ouverture comme à la sortie, ce qui paraît sous le doigt ne l'écoute pas d'abord.
  useLayoutEffect(() => {
    if (retire || !sansRienAutour) return;
    document.body.classList.add('sans-rien-autour');
    assourdirLeCours();
    return () => {
      document.body.classList.remove('sans-rien-autour');
      assourdirLeCours();
    };
  }, [retire, sansRienAutour]);
  if (retire) {
    return <p>{app.t.cours_introuvable}</p>;
  }

  return (
    <div class="cours" lang={cours.cours.langue} ref={ecran}>
      {sansRienAutour ? (
        // Ce qui reste de l'en-tête (U3-D1) : le titre de la page, hors de l'écran, où il ne prend
        // pas de rang dans la colonne, et l'état de l'enregistrement quand il n'est pas calme, sur
        // sa ligne.
        <>
          <h1 class="hors-ecran">{cours.cours.titre}</h1>
          {!synchroCalme(progression) && (
            <span class="save" data-testid="etat-synchro">
              {texteDeSynchro(t, progression)}
            </span>
          )}
        </>
      ) : (
        <header class="top">
          {/* Le titre de la page : celui de l'application n'est pas affiché dans un cours. */}
          <h1 class="titre-cours">{cours.cours.titre}</h1>
          <span class="outils">
            <span
              class={synchroCalme(progression) ? 'save calme' : 'save'}
              data-testid="etat-synchro"
            >
              {texteDeSynchro(t, progression)}
            </span>
            {peutChercher && (
              <LienInterne
                vers={cheminDuCours(id, 'recherche')}
                class="chercher"
                id="onglet-recherche"
                courant={onglet === 'recherche'}
              >
                {t.recherche_ouvrir}
              </LienInterne>
            )}
            {/* Le lien vers le compte, que portait l'en-tête de l'application : dans la langue de la
              personne, sous un cours qui a la sienne. */}
            <LienInterne vers="/compte" langue={app.langue}>
              {app.t.compte_lien}
            </LienInterne>
          </span>
        </header>
      )}
      {progression.erreurEnregistrement && (
        <p class="erreur" role="alert" data-testid="erreur-enregistrement">
          {t.erreur_enregistrement}
        </p>
      )}
      {!sansRienAutour && (
        <div class="tabs" role="tablist" aria-label={cours.cours.titre} ref={tenirLaBarre}>
          {onglets.map((chacun) => (
            <button
              key={chacun}
              type="button"
              role="tab"
              id={`onglet-${chacun}`}
              aria-selected={chacun === onglet ? 'true' : 'false'}
              aria-controls="onglet-courant"
              onClick={() => aller(chacun)}
            >
              {libelleDOnglet(chacun, cours, t)}
            </button>
          ))}
        </div>
      )}
      {/* Sous la barre d'onglets, qui ne bouge donc pas quand il s'ouvre ou se referme, et après le
          titre du cours (U2-D2). */}
      {!sansRienAutour && (
        <EncartNouveautesTenu
          langue={langueDuCours(cours.cours.langue)}
          languesDesCours={[langueDuCours(cours.cours.langue)]}
          etat={encart}
          lignesEnTete={LIGNES_DE_L_ENCART}
        />
      )}
      {/* Le panneau porte le nom de son onglet : par la barre, ou lui-même quand elle n'est pas
          rendue. */}
      <div
        role="tabpanel"
        ref={panneau}
        id="onglet-courant"
        {...(sansRienAutour
          ? { 'aria-label': libelleDOnglet(onglet, cours, t) }
          : { 'aria-labelledby': `onglet-${onglet}` })}
      >
        {/* Un onglet se construit d'après le journal : il attend de l'avoir lu sur l'appareil. */}
        {progression.charge && (
          <ContexteDuCours.Provider value={contexte}>
            <ContexteDeLOreille.Provider value={oreille}>
              {/* Un onglet dont le rendu échoue ne prend pas l'écran avec lui : la barre reste, et un
                autre onglet remet le filet à neuf (1e-D13). */}
              <Rattrapage key={onglet} message={t.onglet_en_erreur} libelleRecharger={t.recharger}>
                <OngletCourant onglet={onglet} />
              </Rattrapage>
              <ListeDesMots panneau={panneau} />
              {carteOuverte !== undefined && (
                <CorrigerCarte
                  key={carteOuverte.carte}
                  personne={personne}
                  carte={carteOuverte}
                  brouillons={brouillons.current}
                  onFermer={() => setACorriger(undefined)}
                  onChange={relire}
                />
              )}
            </ContexteDeLOreille.Provider>
          </ContexteDuCours.Provider>
        )}
      </div>
    </div>
  );
}

/**
 * La liste des cours que garde l'appareil : y en a-t-il plusieurs (P1-D4), et celui-ci se corrige-t-il
 * (ADR-0024). L'accueil, qui n'a trouvé qu'un cours sur l'appareil, y mène sans lire la liste du serveur
 * (H1-D4) : elle se relit alors ici, et se range.
 */
function useListeDesCours(personne: string | undefined): readonly CoursResume[] {
  const [liste, setListe] = useState<readonly CoursResume[]>([]);
  // Sa fin passe au démontage même : l'écran d'une autre personne venu, rien ne se range (R36).
  useLayoutEffect(() => {
    if (personne === undefined) return;
    let actif = true;
    const lire = async () => {
      // Sans stockage, la liste du serveur sert seule.
      const base = await baseDeLaPage().catch(() => undefined);
      const gardee = (base && (await listeLocale(base, personne).catch(() => undefined))) ?? [];
      if (!actif) return;
      setListe(gardee);
      if (gardee.length > 1) return;
      await sessionVerifiee();
      if (!actif) return;
      const lue = await listerCours(personne);
      if (!actif) return;
      setListe(lue);
      if (base) await enregistrerListe(base, personne, lue);
    };
    // Sans réseau, celle de l'appareil suffit.
    lire().catch(() => {});
    return () => {
      actif = false;
    };
  }, [personne]);
  return liste;
}

/**
 * Le retour à la liste des cours (P1-D4). Il est hors du cours : dans la langue de la personne, et là
 * aussi quand le cours ne s'ouvre pas.
 */
function RetourAuxCours() {
  const { t } = useApp();
  return (
    <LienInterne vers="/" class="retour-cours">
      ← {t.cours_titre}
    </LienInterne>
  );
}

export function EcranCours(props: { cours: string; onglet: Onglet }) {
  const personne = useApp().moi?.id;
  const liste = useListeDesCours(personne);
  if (personne === undefined) return null;
  return (
    <>
      {liste.length > 1 && <RetourAuxCours />}
      <ContenuDuCours
        {...props}
        personne={personne}
        modifiable={liste.some(({ id, modifiable }) => id === props.cours && modifiable === true)}
      />
    </>
  );
}

function ContenuDuCours(props: {
  personne: string;
  cours: string;
  onglet: Onglet;
  modifiable: boolean;
}) {
  const app = useApp();
  // Les libellés et `definirMoi` du moment, sans relancer la lecture quand ils changent.
  const appCourante = useRef(app);
  appCourante.current = app;
  const { t } = app;
  const { personne, cours: id } = props;
  const [contenu, setContenu] = useState<Contenu>({ etat: 'chargement' });
  const [essai, setEssai] = useState(0);
  // Une relecture garde ce qui est affiché, et suit la règle d'un contenu neuf (H1-D5).
  const [relectures, setRelectures] = useState(0);
  const relecturesVues = useRef(0);
  const relire = useCallback(() => setRelectures((n) => n + 1), []);
  const affiche = useRef(contenu);
  affiche.current = contenu;
  // Le contenu neuf qui attend la fin de ce qui est commencé (H1-D5) ; il est déjà rangé.
  const enAttente = useRef<CoursServi | undefined>(undefined);
  const retenu = useRef(() => false);
  const neuf = useMemo<ContenuNeuf>(
    () => ({
      retenu,
      prendre() {
        const cours = enAttente.current;
        if (cours === undefined) return false;
        enAttente.current = undefined;
        setContenu({ etat: 'pret', cours, duReseau: true });
        return true;
      },
    }),
    [],
  );
  // Faux dès le démontage. Preact ne passe la fin d'un `useEffect` démonté qu'après l'affichage
  // suivant ; celle d'un `useLayoutEffect`, tout de suite.
  const monte = useRef(true);
  useLayoutEffect(() => {
    monte.current = true;
    return () => {
      monte.current = false;
    };
  }, []);

  useEffect(() => {
    let actif = true;
    if (relecturesVues.current === relectures) {
      // Rien de ce qui a été lu pour une autre personne, ou un autre cours, ne reste affiché.
      setContenu({ etat: 'chargement' });
      enAttente.current = undefined;
    }
    relecturesVues.current = relectures;
    void (async () => {
      let base: BaseLocale | undefined;
      let copie: CopieDuCours | undefined;
      try {
        base = await baseDeLaPage();
        copie = await copieDuCours(base, personne, id);
        const local = copie?.contenu;
        if (actif && local !== undefined) {
          setContenu((avant) =>
            avant.etat === 'chargement' ? { etat: 'pret', cours: local, duReseau: false } : avant,
          );
        }
      } catch {
        // Pas de base locale (stockage refusé) : le réseau seul.
      }

      // La copie s'affiche sans attendre le serveur ; lui demander le cours attend la session (H1-D3).
      await sessionVerifiee();
      if (!actif || !monte.current) return;
      let lu: LectureDuCours;
      try {
        // La personne nommée : sous la session d'une autre, le serveur ne rend rien (R36).
        lu = await lireCours(id, personne, copie?.empreinte);
      } catch (echec) {
        if (!actif) return;
        if (echec instanceof ErreurApi && echec.code === 'introuvable') {
          ecrirePassage(personne, id, null);
          setContenu({ etat: 'introuvable' });
          return;
        }
        if (sessionPerdue(echec)) appCourante.current.definirMoi(undefined);
        // La copie de l'appareil reste affichée ; sans copie, l'échec et « Réessayer ».
        setContenu((avant) =>
          avant.etat === 'pret'
            ? avant
            : { etat: 'erreur', message: messageDErreur(echec, appCourante.current.t) },
        );
        return;
      }
      // L'écran quitté (une autre personne s'est connectée, par exemple), plus rien ne s'écrit.
      if (!actif || !monte.current) return;
      // Inchangé : la copie lue plus haut est celle du serveur. Elle ne se range pas de nouveau : si
      // une déconnexion l'a effacée entre-temps, elle doit le rester.
      const servi = lu === 'inchange' ? copie?.contenu : lu.contenu;
      if (!coursServiUtilisable(servi)) {
        // Un serveur d'une autre version : la copie de l'appareil reste, rien n'est rangé.
        setContenu((avant) =>
          avant.etat === 'pret'
            ? avant
            : { etat: 'erreur', message: appCourante.current.t.cours_indisponible },
        );
        return;
      }
      if (base !== undefined && lu !== 'inchange') {
        // Ranger la copie ne doit pas empêcher d'afficher le cours : un échec ici la laisse
        // seulement plus ancienne.
        await enregistrerCours(base, personne, servi, lu.empreinte).catch(() => {});
      }
      if (actif) {
        const { current: vu } = affiche;
        if (vu.etat === 'pret' && !memeContenu(vu.cours, servi) && retenu.current()) {
          enAttente.current = servi;
          return;
        }
        setContenu((avant) =>
          avant.etat === 'pret' && memeContenu(avant.cours, servi)
            ? avant.duReseau
              ? avant
              : { ...avant, duReseau: true }
            : { etat: 'pret', cours: servi, duReseau: true },
        );
      }
    })();
    return () => {
      actif = false;
    };
  }, [personne, id, essai, relectures]);

  switch (contenu.etat) {
    case 'chargement':
      return <p>{t.chargement}</p>;
    case 'introuvable':
      return <p>{t.cours_introuvable}</p>;
    case 'erreur':
      return (
        <>
          <MessageErreur message={contenu.message} />
          <button type="button" class="secondaire" onClick={() => setEssai((n) => n + 1)}>
            {t.reessayer}
          </button>
        </>
      );
    case 'pret':
      return (
        <CoursOuvert
          personne={personne}
          servi={contenu.cours}
          duReseau={contenu.duReseau}
          onglet={props.onglet}
          neuf={neuf}
          modifiable={props.modifiable}
          relire={relire}
        />
      );
  }
}
