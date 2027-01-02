/*
 * « Arbeitsblätter », les fiches d'exercices des Units (F1, ancrage-donnees#90). La liste montre les feuilles du
 * cours, de la plus récente à la plus ancienne, chacune avec son score : ses éléments dont la
 * dernière réponse est juste, sur tous ses éléments (F1-D3). Ses boutons suivent son état, lu dans
 * le journal : une fiche neuve se remplit d'abord en entier, comme une fiche à venir et sur le même
 * écran, et « Abgeben » la juge d'un coup puis ouvre son « Ergebnis » (ancrage#241) ; une fiche entamée se reprend par « Weitermachen », qui ne déroule que les
 * éléments jamais répondus, ou se refait par « Neu beginnen » ; une fiche faite offre
 * « Neu beginnen » (F1-R20) et « Ergebnis ». « Fehler wiederholen », qui n'apparaît que s'il y a
 * une erreur, dans la liste comme sur le bilan, ne déroule que les éléments dont la dernière
 * réponse est fausse.
 *
 * Dans la liste, toute la ligne ouvre (U2-D4) : une fiche à remplir, son remplissage ; une fiche
 * corrigée neuve, « Bearbeiten » ; entamée, « Weitermachen » ; faite, son « Ergebnis ». Ses autres
 * boutons sont discrets, sous son titre. Le seul bouton plein de la liste est celui de la première
 * fiche à remplir qui n'est pas rendue (U2-D5).
 *
 * Une tâche rend chaque élément dès qu'il est jugé (R17, voir `feuilles/tache.ts`) : l'onglet
 * l'enregistre aussitôt, un événement par élément (ADR-0004), si bien que « ← », un rechargement
 * ou une application fermée ne perdent aucune réponse vue. On va d'une tâche à l'autre dans l'ordre
 * que l'on veut (`feuilles/Etapes.tsx`), finie ou non ; le focus va à la consigne de la tâche ouverte,
 * qu'un lecteur d'écran lit. Un bilan clôt le déroulé, et nomme les étapes encore ouvertes.
 *
 * Le déroulé vit dans la mémoire des onglets, sans préférence stockée (F1-D10) : un changement
 * d'onglet le retrouve à la même tâche. Le quitter, par « ← » ou par « retour », le garde de même
 * s'il a commencé et qu'il lui reste une réponse à recevoir (U3-D7) : la liste revient, la ligne de
 * sa fiche le dit (« angefangen ») et le rouvre à son étape, tâche entamée comprise, quel que soit
 * l'état de la fiche. Quitté depuis son bilan, il n'est gardé que pour une tâche entamée et pas
 * jugée, et se rouvre à sa première étape ouverte. Intact ou tout répondu, il est oublié ; « Neu
 * beginnen », « Fehler », la vue du résultat et une autre fiche l'oublient aussi. Un rechargement
 * l'oublie, et la reprise se lit alors dans le journal (« Weitermachen »). Ses éléments sont figés à
 * son départ.
 * Une fiche en cours est une séance (2a-D3) : une réponse donnée et une tâche qui reste, ou la
 * tâche entamée et pas finie (2b-D5, `useEtatDesElements`). Chaque tâche garde son état jusqu'à la
 * sortie de la fiche ; au bilan, la séance prend fin si rien n'attend « Prüfen ».
 * Une tâche d'un genre que cette version n'affiche pas est sautée (F1-D11).
 *
 * Sur ses étapes, de la première au dernier écran, une fiche qui se remplit ou se déroule n'a rien
 * autour d'elle (U3-D1, U3-D6) : ni l'en-tête du cours, ni la barre d'onglets. Son haut tient en une
 * ligne (`HautDeFiche`), et la barre des étapes suit la tâche.
 *
 * Un troisième écran, après la liste et le déroulé, montre le résultat d'une fiche entamée ou faite,
 * par « Ergebnis » (F3, ancrage-donnees#175). C'est une lecture du journal, qui se dérive à chaque rendu : une
 * réponse donnée ailleurs y paraît aussitôt. Son état vit sous une sous-clé de la mémoire de
 * l'onglet, sans prédicat de séance (F3-D6) : la vue n'est jamais une séance et ne retient pas la
 * mise à jour de l'application. « Zurück » rend la liste, le focus sur le bouton « Ergebnis » de la
 * fiche quittée.
 */
import type { ComponentChild } from 'preact';
import { useId, useMemo, useRef, useState } from 'preact/hooks';
import { idsDeFeuille, idsDeTache } from '../../../domaine/contenu/feuille.js';
import type { Tache } from '../../../domaine/contenu/modele.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import { etatDEtape } from '../../../domaine/feuilles/avancement.js';
import {
  dernieresReponses,
  type EtatDeFeuille,
  etatDeFeuille,
  type ModeDeDeroule,
  scoreDeFeuille,
  tachesADerouler,
} from '../../../domaine/feuilles/deroulement.js';
import { correctionFermee, ficheARemplir } from '../../../domaine/feuilles/premier-passage.js';
import type { SaisiesDeFiche } from '../../../domaine/feuilles/saisies.js';
import { useEtapeDHistorique } from '../../etape-dhistorique.js';
import { Avancement, assourdirLeCours, focaliser, Ouvrir } from '../composants-cours.js';
import { useCours, useSansRienAutour } from '../contexte-cours.js';
import { ErgebnisDeFeuille } from '../feuilles/ErgebnisDeFeuille.js';
import {
  BarreDesEtapes,
  EtapesQuiRestent,
  HautDeFiche,
  PiedDEtape,
  useConsigneALire,
} from '../feuilles/Etapes.js';
import { ficheDeLaSuite, useFichesDuCours } from '../feuilles/fiche-suivante.js';
import { LienDeTache } from '../feuilles/LienDeTache.js';
import { RemplirFiche, rangDeReprise } from '../feuilles/RemplirFiche.js';
import { TacheAChoix, TacheVraiFaux } from '../feuilles/TacheAChoix.js';
import { TacheAGlisser } from '../feuilles/TacheAGlisser.js';
import { TacheATrous } from '../feuilles/TacheATrous.js';
import { TacheOrthographe } from '../feuilles/TacheOrthographe.js';
import { TacheOuverte } from '../feuilles/TacheOuverte.js';
import { CLE_FEUILLES, type ResultatDElement, TacheFaite } from '../feuilles/tache.js';
import { HorsEcran, idDuVerdict } from '../questions/Verdict.js';
import { feuilleEnCours } from '../seances-en-cours.js';
import { type CleTexteCours, formater } from '../textes-cours.js';
import { saisieGardee } from '../useSaisies.js';

/** L'écran « Ergebnis » : l'`id` de la fiche affichée, ou `null`. Ce n'est pas une séance (F3-D6). */
const CLE_ERGEBNIS = `${CLE_FEUILLES}/ergebnis`;

/**
 * Le remplissage d'une fiche à venir : la fiche ouverte et le rang de sa tâche, ou `null`. Ce n'est
 * pas une séance (F4-E10) : ses saisies sont rangées à chaque geste, rien n'attend la fin.
 */
export const CLE_REMPLIR = `${CLE_FEUILLES}/remplir`;

type Feuille = ModuleServiDe<'feuille'>;
/** Ce que la personne vient de rendre, pour l'« Ergebnis » qui s'ouvre : en mémoire seule. */
const CLE_RENDUES = `${CLE_FEUILLES}/rendues`;

type FicheAVenir = ModuleServiDe<'feuille-a-venir'>;
type Dernieres = ReadonlyMap<string, boolean>;
type Repondu = (resultats: readonly ResultatDElement[]) => void;

/** Une fiche en cours : son mode, le rang de la tâche affichée et les réponses déjà données. */
interface Deroule {
  feuille: string;
  mode: ModeDeDeroule;
  rang: number;
  resultats: Record<string, boolean>;
  /**
   * Les éléments du déroulé, figés à son départ : une réponse donnée ailleurs en route (le Quiz,
   * la Prüfung, F1-D3) ne change ni ses tâches ni leurs éléments.
   */
  elements: string[];
  /**
   * La personne l'a quitté, des réponses encore à donner (U3-D7) : l'onglet montre la liste, et la
   * ligne de sa fiche le rouvre à son étape, ses tâches telles qu'elles étaient.
   */
  quitte?: boolean;
}

/**
 * La vue d'une tâche selon son genre, ou `undefined` pour un genre que cette version n'affiche
 * pas : la tâche est alors sautée, comme un genre inconnu (F1-D11).
 */
function vueDeTache(tache: Tache): ((onRepondu: Repondu) => ComponentChild) | undefined {
  switch (tache.genre) {
    case 'qcm':
      return (onRepondu) => <TacheAChoix key={tache.id} tache={tache} onRepondu={onRepondu} />;
    case 'vrai-faux':
      return (onRepondu) => <TacheVraiFaux key={tache.id} tache={tache} onRepondu={onRepondu} />;
    case 'trous':
      return (onRepondu) => <TacheATrous key={tache.id} tache={tache} onRepondu={onRepondu} />;
    case 'orthographe':
      return (onRepondu) => <TacheOrthographe key={tache.id} tache={tache} onRepondu={onRepondu} />;
    case 'ouverte':
      return (onRepondu) => <TacheOuverte key={tache.id} tache={tache} onRepondu={onRepondu} />;
    case 'appariement':
    case 'classement':
      return (onRepondu) => <TacheAGlisser key={tache.id} tache={tache} onRepondu={onRepondu} />;
    default: {
      // Un genre nouveau du modèle doit être placé ici : `pnpm types` échoue tant qu'il ne l'est
      // pas. Une tâche d'un genre inconnu, servie par une version suivante, arrive ici.
      const _exhaustif: never = tache;
      return undefined;
    }
  }
}

/** Les tâches à dérouler que cette version sait afficher, dans l'ordre du papier. */
function tachesAffichees(feuille: Feuille, mode: ModeDeDeroule, dernieres: Dernieres) {
  return tachesADerouler(feuille, mode, dernieres).filter(
    ({ tache }) => vueDeTache(tache) !== undefined,
  );
}

/** La feuille a au moins un élément dont la dernière réponse est fausse : « Fehler wiederholen ». */
function aDesErreurs(feuille: Feuille, dernieres: Dernieres): boolean {
  return tachesAffichees(feuille, 'erreurs', dernieres).length > 0;
}

/** L'état de la feuille, en ne comptant que les tâches que cette version sait afficher. */
function etatAffiche(feuille: Feuille, dernieres: Dernieres) {
  const parties = feuille.parties.map((partie) => ({
    ...partie,
    taches: partie.taches.filter((tache) => vueDeTache(tache) !== undefined),
  }));
  return etatDeFeuille({ parties }, dernieres);
}

/** Le déroulé qui commence : ses éléments sont ceux des tâches à faire à cet instant. */
function deroulement(feuille: Feuille, mode: ModeDeDeroule, dernieres: Dernieres): Deroule {
  const elements = tachesAffichees(feuille, mode, dernieres).flatMap(({ tache }) =>
    idsDeTache(tache),
  );
  return { feuille: feuille.id, mode, rang: 0, resultats: {}, elements };
}

/**
 * Les tâches d'un déroulé, réduites à ses éléments figés, sans relire le journal. Le mode
 * `erreurs` de `tachesADerouler` garde les éléments marqués faux : on n'y marque que ceux-là.
 */
function tachesDuDeroule(feuille: Feuille, deroule: Deroule) {
  const duDeroule: Dernieres = new Map(deroule.elements.map((id) => [id, false]));
  return tachesAffichees(feuille, 'erreurs', duDeroule);
}

/**
 * L'étape où reprendre un déroulé qu'on quitte : la sienne, ou depuis son bilan la première encore
 * ouverte. `undefined` si tous ses éléments ont leur réponse : il n'y a rien à reprendre.
 */
function rangAReprendre(feuille: Feuille, deroule: Deroule): number | undefined {
  const taches = tachesDuDeroule(feuille, deroule);
  const ouverte = taches.findIndex(({ tache }) =>
    idsDeTache(tache).some((id) => !Object.hasOwn(deroule.resultats, id)),
  );
  if (ouverte === -1) return undefined;
  return deroule.rang < taches.length ? deroule.rang : ouverte;
}

export function Feuilles() {
  const {
    cours,
    evenements,
    saisies,
    rendreLaFiche,
    useEtatDOnglet,
    oublierEtatDOnglet,
    seanceSousCle,
  } = useCours();
  const [deroule, setDeroule] = useEtatDOnglet<Deroule | null>(
    CLE_FEUILLES,
    () => null,
    (d) => {
      const fiche = cours.feuilles.find(({ id }) => id === d?.feuille);
      return (
        d !== null && fiche !== undefined && feuilleEnCours(d, tachesDuDeroule(fiche, d).length)
      );
    },
  );
  const [ergebnis, setErgebnis] = useEtatDOnglet<string | null>(CLE_ERGEBNIS, () => null);
  /** `rend` : « Abgeben » est en route, la fiche reste à l'écran jusqu'à ce que tout soit rangé. */
  const [remplie, setRemplie] = useEtatDOnglet<{
    fiche: string;
    rang: number;
    rend?: boolean;
  } | null>(CLE_REMPLIR, () => null);
  const [rendues, setRendues] = useEtatDOnglet<{
    fiche: string;
    elements: SaisiesDeFiche['elements'];
  } | null>(CLE_RENDUES, () => null);
  /** La fiche dont on vient de quitter la vue : la liste rend le focus à son bouton « Ergebnis ». */
  const [vueQuittee, setVueQuittee] = useState<string | null>(null);
  const dernieres = useMemo(() => dernieresReponses(evenements), [evenements]);
  const feuille = cours.feuilles.find(({ id }) => id === deroule?.feuille);
  /** Le déroulé affiché : celui que l'onglet garde, tant que la personne ne l'a pas quitté. */
  const deroulee = deroule !== null && deroule.quitte !== true ? feuille : undefined;

  /** Un autre déroulé, ou la liste (`null`) : l'état des tâches du précédent est oublié. */
  const ouvrir = (suivant: Deroule | null) => {
    oublierEtatDOnglet(CLE_FEUILLES);
    setVueQuittee(null);
    setDeroule(suivant);
  };
  const commencer = (choisie: Feuille, mode: ModeDeDeroule) => {
    // « Fehler », depuis un écran de fin, change de déroulé sans que rien ne revienne autour.
    assourdirLeCours();
    ouvrir(deroulement(choisie, mode, dernieres));
  };
  /** Le déroulé quitté que l'onglet garde se rouvre à son étape, quel que soit son mode (U3-D7). */
  const reprendre = () => {
    if (deroule === null) return;
    setVueQuittee(null);
    setDeroule({ ...deroule, quitte: false });
  };

  /** La vue d'une fiche : l'état du déroulé est oublié, puis l'`id` de la fiche est rangé. */
  const voir = (choisie: Feuille) => {
    oublierEtatDOnglet(CLE_FEUILLES);
    setErgebnis(choisie.id);
  };

  const vue = cours.feuilles.find(({ id }) => id === ergebnis);
  /** Sa correction reste cachée : ni réponse au journal, ni fiche rendue (que des questions ouvertes). */
  const fermee = (fiche: Feuille) =>
    correctionFermee(fiche, dernieres) && saisies.fiches.get(fiche.id)?.rendue !== true;
  const corrigee =
    remplie === null
      ? undefined
      : cours.feuilles.find((f) => f.id === remplie.fiche && (remplie.rend === true || fermee(f)));
  const corrigeeARemplir = useMemo(
    () => (corrigee === undefined ? undefined : ficheARemplir(corrigee)),
    [corrigee],
  );
  const aRemplir =
    remplie !== null && saisies.lues
      ? (cours.fichesAVenir.find(({ id }) => id === remplie.fiche) ?? corrigeeARemplir)
      : undefined;
  const rendre = async (fiche: Feuille, rang: number): Promise<boolean> => {
    if (remplie?.rend === true) return true;
    const elements = saisies.fiches.get(fiche.id)?.elements ?? {};
    setRemplie({ fiche: fiche.id, rang, rend: true });
    const rangee = await rendreLaFiche(fiche);
    if (rangee) {
      setRendues({ fiche: fiche.id, elements });
      setErgebnis(fiche.id);
    }
    setRemplie(rangee ? null : { fiche: fiche.id, rang });
    return rangee;
  };
  // Une fiche ouverte est une étape de l'historique (M17-D3) : « retour » la ferme comme le bouton.
  const quitter = useEtapeDHistorique(
    vue !== undefined || aRemplir !== undefined || deroulee !== undefined,
    () => {
      if (vue === undefined && aRemplir !== undefined) {
        setVueQuittee(null);
        setRemplie(null);
        return;
      }
      // Un déroulé en cours qui a de quoi être repris reste en mémoire, ses tâches aussi. Intact, il
      // est oublié : l'ouvrir pour voir ne dit pas la fiche commencée.
      if (vue === undefined && deroule !== null && deroulee && seanceSousCle(CLE_FEUILLES)) {
        const rang = rangAReprendre(deroulee, deroule);
        if (rang !== undefined) {
          setVueQuittee(null);
          setDeroule({ ...deroule, rang, quitte: true });
          return;
        }
      }
      ouvrir(null);
      if (vue !== undefined) setVueQuittee(vue.id);
    },
  );
  // Sur ses étapes, une fiche n'a rien autour d'elle (U3-D1, U3-D6) ; sa vue, où l'on lit, si.
  useSansRienAutour(vue === undefined && (aRemplir !== undefined || deroulee !== undefined));

  // La vue, si sa fiche est encore au contenu ; sinon la fiche à venir qu'on remplit, tant qu'elle
  // est à venir et ses saisies lues ; sinon le déroulé ; sinon la liste.
  if (vue !== undefined) {
    const reste = idsDeFeuille(vue).some(
      (id) => !dernieres.has(id) && saisieGardee(saisies.fiches, id) !== undefined,
    );
    return (
      <ErgebnisDeFeuille
        feuille={vue}
        retour={quitter}
        rendues={rendues?.fiche === vue.id ? rendues.elements : undefined}
        evaluer={reste ? () => commencer(vue, 'nouveaux') : undefined}
        refaire={aDesErreurs(vue, dernieres) ? () => commencer(vue, 'erreurs') : undefined}
        recommencer={() => commencer(vue, 'tout')}
      />
    );
  }
  if (remplie !== null && aRemplir !== undefined) {
    return (
      <RemplirFiche
        key={aRemplir.id}
        fiche={aRemplir}
        rang={remplie.rang}
        changerRang={(rang) => setRemplie({ fiche: aRemplir.id, rang })}
        retour={quitter}
        rendre={corrigee === undefined ? undefined : () => rendre(corrigee, remplie.rang)}
      />
    );
  }
  if (deroule === null || deroulee === undefined) {
    return (
      <ListeDesFeuilles
        dernieres={dernieres}
        gardee={feuille?.id}
        reprendre={reprendre}
        commencer={commencer}
        voir={voir}
        fermee={fermee}
        remplir={(fiche) => {
          // Une autre fiche s'ouvre : le déroulé quitté est oublié, avec ses tâches (U3-D7).
          oublierEtatDOnglet(CLE_FEUILLES);
          setRemplie({ fiche: fiche.id, rang: rangDeReprise(fiche, saisies.fiches.get(fiche.id)) });
        }}
        vueQuittee={vueQuittee}
      />
    );
  }
  return (
    <DerouleDeFeuille
      feuille={deroulee}
      deroule={deroule}
      changer={setDeroule}
      retour={quitter}
      repeter={aDesErreurs(deroulee, dernieres) ? () => commencer(deroulee, 'erreurs') : undefined}
    />
  );
}

/**
 * Ce que la ligne d'une fiche corrigée ouvre, selon son état (U2-D4) : neuve, « Bearbeiten » ;
 * entamée, « Weitermachen » ; faite, son résultat, « Ergebnis ».
 */
function ouvertureDeFeuille(
  t: Record<CleTexteCours, string>,
  etat: EtatDeFeuille,
): { libelle: string; mode: ModeDeDeroule | 'resultat' } {
  if (etat === 'neuve') return { libelle: t.feuilles_bearbeiten, mode: 'tout' };
  if (etat === 'entamee') return { libelle: t.feuilles_weitermachen, mode: 'nouveaux' };
  return { libelle: t.feuilles_ergebnis, mode: 'resultat' };
}

/**
 * Les autres boutons d'une fiche corrigée (F1-R20), discrets : « Neu beginnen » dès qu'elle est
 * commencée, puis « Fehler » si elle a des erreurs.
 */
function boutonsDeFeuille(
  t: Record<CleTexteCours, string>,
  etat: EtatDeFeuille,
  avecErreurs: boolean,
): { libelle: string; mode: ModeDeDeroule }[] {
  const boutons: { libelle: string; mode: ModeDeDeroule }[] = [];
  if (etat !== 'neuve') boutons.push({ libelle: t.feuilles_neu_beginnen, mode: 'tout' });
  if (avecErreurs) boutons.push({ libelle: t.feuilles_fehler, mode: 'erreurs' });
  return boutons;
}

/**
 * La ligne d'une fiche à venir (F4-E9) : la marque « vor der Korrektur » à la place du score, et un
 * seul bouton, selon ses saisies : « Ausfüllen », « Weiter ausfüllen », ou « Ansehen » une fois
 * rendue. Une fiche corrigée jamais commencée a la même ligne, « noch nicht abgegeben » : la liste ne
 * montre d'elle ni score ni correction. Sa marque dit aussi qu'elle est commencée ou rendue : hors
 * de la suite, son bouton n'est qu'un signe (U2-D4). `suite`, c'est la première fiche à remplir qui
 * n'est pas rendue : son bouton est le seul bouton plein de la liste (U2-D5).
 */
function LigneAVenir(props: {
  fiche: FicheAVenir;
  marque: string;
  suite: boolean;
  remplir(fiche: FicheAVenir): void;
}) {
  const { fiche, marque, suite, remplir } = props;
  const { t, saisies } = useCours();
  const siennes = saisies.fiches.get(fiche.id);
  // Son état suit sa marque : le signe d'ouverture ne porte son mot que pour un lecteur d'écran.
  let libelle = t.feuilles_ausfuellen;
  let etat: string | undefined;
  if (siennes?.rendue) {
    libelle = t.feuilles_ansehen;
    etat = t.feuilles_marque_abgegeben;
  } else if (siennes !== undefined) {
    libelle = t.feuilles_weiter_ausfuellen;
    etat = t.feuilles_marque_angefangen;
  }
  return (
    <li class="chap">
      <span class="title">
        {fiche.titre}
        <br />
        <span class="meta">{etat === undefined ? marque : `${marque} · ${etat}`}</span>
      </span>
      {/* Ses saisies pas encore lues, la fiche ne s'ouvre pas : un champ vide les remplacerait. */}
      <Ouvrir nom={libelle} plein={suite} eteint={!saisies.lues} ouvrir={() => remplir(fiche)} />
    </li>
  );
}

function ListeDesFeuilles(props: {
  dernieres: Dernieres;
  /**
   * La fiche dont l'onglet garde le déroulé quitté (U3-D7) : sa ligne le reprend, « Weitermachen »,
   * quel que soit son état, et son résultat reste à côté. Les autres gestes l'oublient.
   */
  gardee: string | undefined;
  reprendre(): void;
  commencer(feuille: Feuille, mode: ModeDeDeroule): void;
  voir(feuille: Feuille): void;
  fermee(feuille: Feuille): boolean;
  remplir(fiche: FicheAVenir): void;
  vueQuittee: string | null;
}) {
  const { dernieres, gardee, reprendre, commencer, voir, fermee, remplir, vueQuittee } = props;
  const { t, saisies } = useCours();
  // Les fiches corrigées et les fiches à venir, de la plus récente à la plus ancienne (F4-E9,
  // M17-D6).
  const { fiches, ouvertes } = useFichesDuCours();
  // La suite (U2-D5) : la première fiche ouverte à remplir qui n'est pas rendue. Avant la lecture des
  // saisies, aucune : le bouton plein ne se pose pas sur une fiche que la lecture dirait rendue.
  const suite = ficheDeLaSuite(ouvertes, dernieres, saisies);
  return (
    <section>
      <ul class="chapters fiches" aria-label={t.onglet_feuilles}>
        {fiches.map((feuille) => {
          if (feuille.type === 'feuille-a-venir' || fermee(feuille)) {
            const corrigee = feuille.type === 'feuille';
            return (
              <LigneAVenir
                key={feuille.id}
                fiche={corrigee ? ficheARemplir(feuille) : feuille}
                marque={corrigee ? t.feuilles_nicht_abgegeben : t.feuilles_vor_der_korrektur}
                suite={feuille === suite}
                remplir={remplir}
              />
            );
          }
          const { justes, total } = scoreDeFeuille(feuille, dernieres);
          const avecErreurs = aDesErreurs(feuille, dernieres);
          const etat = etatAffiche(feuille, dernieres);
          const reprise = feuille.id === gardee;
          const ouverture = reprise
            ? { libelle: t.feuilles_weitermachen, mode: 'reprise' as const }
            : ouvertureDeFeuille(t, etat);
          const { mode } = ouverture;
          const ouvrir = () => {
            if (mode === 'resultat') voir(feuille);
            else if (mode === 'reprise') reprendre();
            else commencer(feuille, mode);
          };
          const autres = boutonsDeFeuille(t, etat, avecErreurs);
          // Au retour d'un résultat, le focus revient sur « Ergebnis », où qu'il soit sur la ligne.
          const repere = feuille.id === vueQuittee ? focaliser : undefined;
          return (
            <li key={feuille.id} class="chap">
              <span class="title">
                {feuille.titre}
                <br />
                <span class="meta">
                  {formater(t.feuilles_score, { justes, total })}
                  {/* Son déroulé gardé se dit, comme une fiche à remplir commencée (U3-D7). */}
                  {reprise && ` · ${t.feuilles_marque_angefangen}`}
                </span>
              </span>
              <Ouvrir
                nom={ouverture.libelle}
                repere={mode === 'resultat' ? repere : undefined}
                ouvrir={ouvrir}
              />
              {etat !== 'neuve' && (
                <span class="boutons-feuille">
                  {autres.map((autre) => (
                    <button
                      key={autre.libelle}
                      type="button"
                      class="ghost"
                      onClick={() => commencer(feuille, autre.mode)}
                    >
                      {autre.libelle}
                    </button>
                  ))}
                  {mode !== 'resultat' && (
                    <button type="button" class="ghost" ref={repere} onClick={() => voir(feuille)}>
                      {t.feuilles_ergebnis}
                    </button>
                  )}
                </span>
              )}
              <Avancement faits={justes} total={total} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Les genres dont chaque élément annonce son verdict au geste, sous `idDuVerdict` (L1-D8). */
const GENRES_ANNONCES: ReadonlySet<Tache['genre']> = new Set(['qcm', 'vrai-faux', 'orthographe']);

function DerouleDeFeuille(props: {
  feuille: Feuille;
  deroule: Deroule;
  changer(deroule: Deroule): void;
  retour(): void;
  /** « Fehler wiederholen » sur le bilan, quand la feuille a des erreurs ; sinon absent. */
  repeter: (() => void) | undefined;
}) {
  const { feuille, deroule, changer, retour, repeter } = props;
  const { t, enregistrer, saisies } = useCours();
  const idCompte = useId();
  /**
   * Le dernier élément répondu : son verdict décrit « Weiter », qui prend le focus (L1-D8). Un détour
   * par un autre onglet l'oublie : le compte reste.
   */
  const dernier = useRef<string | null>(null);
  const [consigne, aller] = useConsigneALire((rang) => {
    dernier.current = null;
    changer({ ...deroule, rang });
  });
  // Les tâches ne dépendent que des éléments figés au départ : une erreur corrigée en route, ici ou
  // ailleurs, ne raccourcit ni n'allonge le déroulé, et `rang` désigne toujours la même tâche.
  const taches = tachesDuDeroule(feuille, deroule);
  const courante = taches[deroule.rang];
  const dejaRepondu = (id: string) => Object.hasOwn(deroule.resultats, id);
  const etapes = taches.map(({ tache }) =>
    etatDEtape(idsDeTache(tache).map((id) => (dejaRepondu(id) ? 'fait' : 'vide'))),
  );
  const haut = <HautDeFiche rang={deroule.rang} total={taches.length} quitter={retour} />;
  const barre = <BarreDesEtapes etapes={etapes} rang={deroule.rang} aller={aller} />;

  if (courante === undefined) {
    const reponses = Object.values(deroule.resultats);
    const justes = reponses.filter((juste) => juste).length;
    return (
      <section>
        {haut}
        <div class="done">
          <h2>{feuille.titre}</h2>
          <div id={idCompte}>
            {reponses.length > 0 && (
              <p>{formater(t.feuilles_bilan, { justes, total: reponses.length })}</p>
            )}
            <EtapesQuiRestent etapes={etapes} />
          </div>
          <div class="controls">
            <button
              type="button"
              class="primary"
              aria-describedby={idCompte}
              ref={focaliser}
              onClick={retour}
            >
              {t.feuilles_zurueck}
            </button>
            {repeter !== undefined && (
              <button type="button" class="ghost" onClick={repeter}>
                {t.feuilles_fehler}
              </button>
            )}
          </div>
        </div>
        {barre}
      </section>
    );
  }

  const { partie, tache } = courante;
  const repondu: Repondu = (resultats) => {
    const nouveaux = resultats.filter(({ id }) => !dejaRepondu(id));
    if (nouveaux.length === 0) return;
    dernier.current = GENRES_ANNONCES.has(tache.genre) ? nouveaux[nouveaux.length - 1].id : null;
    const ajoutes = Object.fromEntries(nouveaux.map(({ id, juste }) => [id, juste]));
    changer({ ...deroule, resultats: { ...deroule.resultats, ...ajoutes } });
    for (const { id, juste, mode } of nouveaux) {
      // La saisie gardée d'avant la correction (F4-C3) ne part qu'une fois la réponse rangée : un
      // rangement refusé la laisse, et la question la remontre à la reprise.
      const gardee = saisieGardee(saisies.fiches, id);
      void enregistrer(id, juste, mode).then((rangee) => {
        if (rangee && gardee !== undefined) void saisies.retirer(gardee.fiche, id);
      });
    }
  };

  const elements = idsDeTache(tache);
  const faite = etapes[deroule.rang] === 'faite';
  const decritPar = [
    ...(dernier.current === null ? [] : [idDuVerdict(dernier.current)]),
    idCompte,
  ].join(' ');

  return (
    <section>
      {haut}
      <div class="tache">
        <span class="kind">{partie}</span>
        <p class="consigne" ref={consigne} tabIndex={-1}>
          {tache.consigne}
        </p>
        <LienDeTache lien={tache.lien} />
        <TacheFaite.Provider value={faite}>{vueDeTache(tache)?.(repondu)}</TacheFaite.Provider>
      </div>
      {faite && (
        <HorsEcran id={idCompte}>
          {formater(t.feuilles_bilan, {
            justes: elements.filter((id) => deroule.resultats[id]).length,
            total: elements.length,
          })}
        </HorsEcran>
      )}
      {barre}
      <PiedDEtape
        key={tache.id}
        rang={deroule.rang}
        aller={aller}
        finie={faite ? { decritPar } : undefined}
        discret
      />
    </section>
  );
}
