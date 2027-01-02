/*
 * « Karteikarten », la séance de révision (`renderLearn`, H:1742-1818, et les touches de H:2238-2246) :
 * les cartes dues d'abord, à l'échéance que donne l'algorithme du cours (`ordonnanceur.ts`), puis
 * des neuves. Une unité directe se retourne ; une unité inverse se
 * retourne aussi, sauf si « Begriffe eintippen » est cochée (H:1767) : on tape alors le terme, qui
 * est jugé juste, juste malgré une faute de frappe (signalée, M5), presque juste ou faux. Une
 * réponse fausse remet la carte en fin de file. Chaque réponse entre au journal ; la fin de la série
 * déclenche la synchronisation (décision 15).
 *
 * La séance se construit une fois, au premier affichage et à chaque changement de chapitre ou de
 * sens, puis vit dans l'écran du cours (`useEtatDOnglet`) : les réponses qui arrivent au journal ne
 * la changent pas, et un détour par un autre onglet la retrouve telle quelle. Une seule exception : ce
 * que la personne vient de faire sur un autre appareil en sort, sauf la carte à l'écran (H3-D3).
 *
 * La descente (lot N2) : une carte manquée qui en emploie d'autres propose ses notions avant la carte
 * suivante, comme dans « Heute ». Une notion sue sort de la file ; la carte manquée, elle, y attend
 * toujours : la série ne finit jamais en descendant.
 */
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import {
  avecLaManquee,
  faitesAilleurs,
  fileSansLesFaites,
  reponsesDuJour,
} from '../../../domaine/seances/ailleurs.js';
import {
  apresReponse,
  construireSeance,
  type SeanceCartes,
  sansLUnite,
  seanceDeNouvelles,
  unitesAFeuilleter,
} from '../../../domaine/seances/cartes.js';
import { LigneDesCompteurs, type OffreDAnnuler, sansOffre, useAnnulation } from '../annulation.js';
import { assourdirLeCours, ChoixDeCartes } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import {
  apresUneFaute,
  apresUneNotion,
  SANS_DESCENTE,
  type SuiviDeDescente,
} from '../descente-en-cours.js';
import { ReglageDeLaReponse } from '../ecoute/EntendreLaCarte.js';
import { usePreparation } from '../ecoute/oreille-du-cours.js';
import type { Preferences } from '../preferences.js';
import { BilanDeDescente, EcranDeDescente } from '../questions/EcranDeDescente.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte, QuestionCarte } from '../questions/QuestionCarte.js';
import { cartesEnCours } from '../seances-en-cours.js';
import { formater } from '../textes-cours.js';

/**
 * Une série en cours. `cle` (chapitre et sens) et `imposee` (la séance imposée reçue alors) disent
 * de quoi elle est issue : si l'un des deux change, la série est à refaire.
 */
interface Serie {
  cle: string;
  imposee: SeanceCartes | undefined;
  seance: SeanceCartes;
  carte: EtatDeCarte;
  descente: SuiviDeDescente;
  /** Ce qu'un autre appareil avait déjà fait au début de la série, ou de la carte manquée ici (H3-D3). */
  ailleurs: readonly string[];
  /** La dernière réponse, qui peut encore s'annuler (U4-D7) ; absente dès qu'un geste la fait tomber. */
  annulable?: OffreDAnnuler<Serie>;
}

export function Cartes(props: {
  /**
   * Une séance toute faite, les erreurs d'un examen révisées en cartes (« Fehler als Karteikarten
   * üben ») : elle remplace la première série. Dès qu'elle est finie, ou que le chapitre ou le
   * sens change, les séries sont à nouveau celles du choix. L'onglet la reconnaît à sa référence :
   * l'appelant garde le même objet tant que la séance est la même.
   */
  seanceImposee?: SeanceCartes;
}) {
  const { seanceImposee } = props;
  const {
    cours,
    t,
    etats,
    evenements,
    aujourdhui,
    appareil,
    enregistrer,
    finDeSeance,
    preferences,
    changerPreferences,
    hasard,
    aller,
    useEtatDOnglet,
    oublierEtatDOnglet,
    rebelles,
    prendreLeContenuNeuf,
  } = useCours();
  const { chapitre, sens, saisie } = preferences.cartes;
  const cle = `${chapitre}|${sens}`;
  const nouvelles = cours.cours.leitner.nouvellesParSeance;

  // Ce que la personne fait aujourd'hui sur un autre appareil (H3).
  const faitesLaBas = useMemo(
    () => faitesAilleurs(reponsesDuJour(evenements, aujourdhui), appareil, etats, aujourdhui),
    [evenements, etats, aujourdhui, appareil],
  );

  // Une inverse à portées se choisit parmi des portées : elle ne se feuillette pas (MU1-D15).
  const aFeuilleter = () => unitesAFeuilleter(cours, chapitre, sens);
  const demarrer = (depart: SeanceCartes | undefined): Serie => ({
    cle,
    imposee: seanceImposee,
    seance: depart ?? construireSeance(aFeuilleter(), etats, aujourdhui, nouvelles, hasard),
    carte: ETAT_DE_CARTE_NEUF,
    descente: SANS_DESCENTE,
    ailleurs: faitesLaBas,
  });
  const [courante, setCourante] = useEtatDOnglet<Serie>(
    'cartes',
    () => demarrer(seanceImposee),
    cartesEnCours,
  );
  // Un autre choix de chapitre ou de sens, ou une autre séance imposée : on recommence.
  let serie = courante;
  if (courante.imposee !== seanceImposee) serie = demarrer(seanceImposee);
  else if (courante.cle !== cle) serie = demarrer(undefined);
  // Un détour par un autre onglet fait tomber l'offre d'annuler (U4-D7).
  const aMonter = useRef(true);
  if (aMonter.current) serie = sansOffre(serie);
  aMonter.current = false;
  // Faites sur un autre appareil depuis le début, les cartes suivantes sortent de la file.
  const file = fileSansLesFaites(serie.seance.file, faitesLaBas, serie.ailleurs);
  if (file !== serie.seance.file) serie = { ...serie, seance: { ...serie.seance, file } };
  if (serie !== courante) setCourante(serie);

  const { seance, descente } = serie;
  const unite = seance.file[0];
  usePreparation(seance.file);
  const { bouton: annuler } = useAnnulation(serie.annulable, ({ avant }) => setCourante(avant));
  // L'écran de fin arrive sous le doigt : un second toucher n'y annule rien, et n'y relance rien.
  const finie = unite === undefined && descente.ouverte === null;
  const etaitFinie = useRef(finie);
  useLayoutEffect(() => {
    if (finie && !etaitFinie.current) assourdirLeCours();
    etaitFinie.current = finie;
  }, [finie]);
  // Une explication ouverte est seule sous la ligne des compteurs (N5-D10).
  const lit = (descente.ouverte?.carte ?? serie.carte).mecanisme === 'ouvert';
  const choisir = (suite: Partial<Preferences['cartes']>) =>
    changerPreferences({ ...preferences, cartes: { ...preferences.cartes, ...suite } });

  const repondre = (juste: boolean, mode: ModeDeReponse) => {
    if (unite === undefined) return;
    const suivante = apresReponse(seance, juste);
    const rangee = enregistrer(unite.id, juste, mode);
    setCourante({
      ...serie,
      seance: suivante,
      carte: ETAT_DE_CARTE_NEUF,
      ...(juste
        ? {}
        : {
            descente: apresUneFaute(descente, unite, { unites: cours.unites, etats }),
            ailleurs: avecLaManquee(serie.ailleurs, faitesLaBas, unite.id),
          }),
      annulable: { rangee, avant: sansOffre(serie) },
    });
    // La synchronisation lit la file : elle attend que cette dernière réponse y soit.
    if (suivante.file.length === 0) void rangee.then(() => finDeSeance());
  };
  const repondreALaNotion = ({ id }: UniteDeCarte, juste: boolean) => {
    const rangee = enregistrer(id, juste, 'retournee');
    setCourante({
      ...serie,
      seance: juste ? sansLUnite(seance, id) : seance,
      descente: apresUneNotion(descente, id, juste, { unites: cours.unites, etats }),
      annulable: { rangee, avant: sansOffre(serie) },
    });
  };
  const plusDeCartes = () => {
    if (prendreLeContenuNeuf()) return;
    setCourante({
      ...sansOffre(serie),
      seance: seanceDeNouvelles(aFeuilleter(), etats, nouvelles, hasard),
      carte: ETAT_DE_CARTE_NEUF,
      descente: SANS_DESCENTE,
      ailleurs: faitesLaBas,
    });
  };
  const versLeQuiz = () => {
    changerPreferences({ ...preferences, quiz: { ...preferences.quiz, chapitre } });
    // Une question neuve, même sur le chapitre du quiz en cours (H:1766).
    oublierEtatDOnglet('quiz');
    aller('quiz');
  };

  return (
    <section>
      <div class="controls">
        {/* En descendant, et sous une explication ouverte, les choix de la série se taisent : la halte
            tient alors sur un petit écran. */}
        {descente.ouverte === null && !lit && (
          <>
            <ChoixDeCartes chapitre={chapitre} sens={sens} choisir={choisir} />
            <label class="inline">
              <input
                type="checkbox"
                checked={saisie}
                onChange={(e) => {
                  choisir({ saisie: e.currentTarget.checked, saisieChoisie: true });
                  setCourante({
                    ...sansOffre(serie),
                    carte: { ...serie.carte, verdict: null, mecanisme: undefined },
                  });
                }}
              />{' '}
              {t.cartes_saisie}
            </label>
            <ReglageDeLaReponse />
          </>
        )}
        <LigneDesCompteurs bouton={!finie && !lit && annuler}>
          <span class="progressline">
            {formater(t.cartes_progression, {
              faites: seance.faites,
              restantes: seance.file.length,
            })}
            {seance.deLExamen && ` · ${t.cartes_de_l_examen}`}
          </span>
        </LigneDesCompteurs>
      </div>

      {descente.ouverte !== null ? (
        <EcranDeDescente
          ouverte={descente.ouverte}
          onChemin={(ouverte) => setCourante({ ...serie, descente: { ...descente, ouverte } })}
          onReponse={repondreALaNotion}
        />
      ) : unite === undefined ? (
        <div class="done">
          <h2>{seance.faites > 0 ? t.cartes_serie_finie : t.cartes_rien_a_reviser}</h2>
          <p class="muted">
            {seance.faites > 0 &&
              `${formater(t.cartes_resultat, { justes: seance.justes, faites: seance.faites })} `}
            {t.cartes_retour_des_dues}
          </p>
          <BilanDeDescente revues={descente.revues} />
          {annuler}
          <div class="controls">
            <button type="button" class="primary" onClick={plusDeCartes}>
              {t.cartes_plus}
            </button>
            <button type="button" class="ghost" onClick={versLeQuiz}>
              {t.cartes_vers_quiz}
            </button>
          </div>
        </div>
      ) : (
        <QuestionCarte
          unite={unite}
          saisie={saisie}
          etat={serie.carte}
          onEtat={(carte) => setCourante({ ...serie, carte })}
          onReponse={repondre}
          rebelle={rebelles.has(unite.id)}
        />
      )}
    </section>
  );
}
