/*
 * « Prüfung », l'examen blanc (`renderExam`, H:2004-2069, `finishExam`, H:1973-1991) : on règle les
 * chapitres, la taille, le chrono et les modules, on répond aux questions en pouvant revenir en
 * arrière, on remet l'examen depuis la liste de ses questions (ou quand le temps est écoulé),
 * puis on lit la note, les groupes et les fautes. Ce fichier choisit l'écran, remet l'examen et
 * rend sa correction ; les réglages sont dans `ExamenReglages.tsx`, la question en cours et ses
 * touches dans `ExamenEpreuve.tsx`, la liste des questions, d'où l'examen se rend, dans
 * `ExamenQuestions.tsx`, le chrono dans `ExamenMinuteur.tsx`, et la phrase d'avant d'une question
 * de fiche dans `ExamenContexte.tsx`.
 *
 * L'écran du cours garde le passage le temps d'un rechargement (M15, `passage-garde.ts`).
 *
 * Un examen ouvert n'a rien autour de lui (lot U3) : ni l'en-tête du cours, ni la barre d'onglets.
 * On le quitte par son bouton ou par « retour », sans rien perdre, et l'onglet propose alors de le
 * reprendre (`ExamenHaut.tsx`).
 *
 * L'examen en cours vit dans l'écran du cours (`useEtatDOnglet`), comme la variable `exam` du
 * prototype : questions, réponses, question courante, échéance du chrono (un instant absolu) et
 * résultat survivent à un détour par un autre onglet. Le chrono se calcule depuis l'échéance : au
 * retour, il montre le temps restant, et s'il est écoulé l'examen est remis (H:2001). Un chrono ne
 * court que pendant que l'onglet est affiché.
 *
 * La remise journalise une réponse par question, puis l'examen (`enregistrerExamen`), puis demande
 * la synchronisation (`finDeSeance`, décision 15). Elle a lieu une fois par examen. Sa durée est la
 * durée réelle arrondie, d'au moins une minute (H:1986) ; remis par le chrono, après une absence,
 * l'examen compte la durée accordée et non le temps passé ailleurs. Commencé et pas remis, l'examen
 * est une séance retenue (2a-D3) : une absence longue ne l'abandonne pas, car ses réponses ne sont
 * pas encore au journal (2a-D4).
 *
 * Les questions de feuille (F1) portent le titre de leur feuille, dans la question en cours ; un
 * vrai/faux y montre « Richtig » et « Falsch », jusque dans la liste des fautes (F1-D7).
 *
 * Rendu sans une seule réponse, par la personne ou par son chrono, l'examen ne compte pas (lot M29) :
 * rien ne va au journal, et l'onglet le dit au-dessus des réglages.
 *
 * « Fehler als Karteikarten üben » (H:2041-2045) range une séance de cartes dans la mémoire des
 * onglets, sous une sous-clé de celle des cartes (`CLE_SEANCE_IMPOSEE`), puis ouvre l'onglet des
 * cartes : l'écran du cours la lui passe, et c'est son objet, jamais une copie, qu'il reconnaît.
 */
import { useRef, useState } from 'preact/hooks';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import {
  type CorrectionExamen,
  corrigerExamen,
  type Examen as ExamenComposee,
  elementDeQuestion,
  groupeDeQuestion,
  type ReponseExamen,
  reponseAttendue,
  sansAucuneReponse,
} from '../../../domaine/seances/examen.js';
import {
  modulesARevoir,
  type PalierAExamen,
  paliersAExamen,
} from '../../../domaine/seances/examen-de-palier.js';
import type { Passage, Remis } from '../../../domaine/seances/examen-garde.js';
import { atteintLaBarre, paliersValides } from '../../../domaine/seances/paliers.js';
import { useEtapeDHistorique } from '../../etape-dhistorique.js';
import { CLE_EXAMEN, CLE_SEANCE_IMPOSEE, useCours, useSansRienAutour } from '../contexte-cours.js';
import { PorteeOuTexte } from '../musique/Portee.js';
import { usePlanningDuCours } from '../planning-du-cours.js';
import { Signaler } from '../questions/Signaler.js';
import { examenEnCours } from '../seances-en-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';
import { Contexte } from './ExamenContexte.js';
import { ARevoir, ReglagesDePalier, usePalierVise } from './ExamenDePalier.js';
import { Epreuve } from './ExamenEpreuve.js';
import { Reprise } from './ExamenHaut.js';
import { ListeDesQuestions } from './ExamenQuestions.js';
import { MS_PAR_MINUTE, Reglages } from './ExamenReglages.js';
import { enonceDe, libelleDe, libelleDuGroupe, uniteDe } from './examen-libelles.js';

/** Ce que la liste des fautes montre d'une question sans réponse (H:1979). */
const SANS_REPONSE = '—';

export function Examen() {
  const { cours } = useCours();
  return cours.examen === undefined ? null : <ExamenDuModule module={cours.examen} />;
}

function ExamenDuModule(props: { module: ModuleServiDe<'examen'> }) {
  const { module } = props;
  const { cours, t, enregistrerExamen, finDeSeance, useEtatDOnglet } = useCours();
  const [passage, setPassage] = useEtatDOnglet<Passage | null>(
    CLE_EXAMEN,
    () => null,
    examenEnCours,
    'retenue',
  );
  // L'examen déjà remis. Un double clic, ou le chrono qui expire pendant une remise, repasse par
  // ici avec le même état de départ : seul cet objet, lu à l'instant même, les distingue.
  const remis = useRef<ExamenComposee | null>(null);
  // Le palier visé (M26-D17) : un examen commencé passe avant lui, un examen déjà remis s'efface.
  const { planning } = usePlanningDuCours();
  const [vise, viser] = usePalierVise();
  const paliers = planning === undefined ? [] : paliersAExamen(planning);
  const palierDe = (id: string | null | undefined) => paliers.find((palier) => palier.id === id);
  const palierVise = palierDe(vise);

  // Un examen s'ouvre par un geste, commencer ou reprendre, et « ouvert » n'est gardé nulle part :
  // remonté après un détour ou un rechargement, l'onglet propose la reprise (U3-D3). Ouvert, il n'a
  // rien autour de lui (U3-D1), et il est une étape de l'historique : « retour » le quitte comme
  // son bouton (U3-D4).
  const [ouvert, setOuvert] = useState(false);
  // On vient de le quitter : le bouton de la reprise prend le focus.
  const [quitte, setQuitte] = useState(false);
  // Le dernier examen a été rendu sans réponse : l'onglet le dit, jusqu'au suivant (M29-D2).
  const [laisseVide, setLaisseVide] = useState(false);
  const saisieEnCours = useRef<(() => ReponseExamen[]) | null>(null);
  const affiche = ouvert && passage !== null && passage.resultat === null;
  useSansRienAutour(affiche);
  const quitter = useEtapeDHistorique(affiche, () => {
    // La remise repasse par ici pour défaire l'étape : l'examen rendu n'est plus affiché, et il
    // n'y a alors plus rien à quitter.
    if (affiche && remis.current !== passage.examen) {
      // Une saisie tapée et pas encore validée est gardée comme la réponse de sa question.
      const reponses = saisieEnCours.current?.();
      if (reponses !== undefined) setPassage({ ...passage, reponses });
      setQuitte(true);
    }
    setOuvert(false);
  });
  const ouvrir = () => setOuvert(true);

  const remettre = () => {
    if (passage === null || passage.resultat !== null || remis.current === passage.examen) return;
    remis.current = passage.examen;
    // Rendu depuis la proposition de reprise (son chrono expire), l'examen n'a pas d'étape.
    const avaitSonEtape = affiche;
    const maintenant = Date.now();
    const fin = passage.echeance === null ? maintenant : Math.min(maintenant, passage.echeance);
    const minutes = Math.max(1, Math.round((fin - passage.debut) / MS_PAR_MINUTE));
    // Le temps finit pendant que l'on tape : la saisie compte comme la réponse de sa question.
    const reponses = saisieEnCours.current?.() ?? passage.reponses;
    if (sansAucuneReponse(reponses)) {
      // Le même palier se propose encore, sauf si l'on venait en passer un autre (M29-D2).
      viser(vise ?? passage.examen.palier ?? null);
      setPassage(null);
      setLaisseVide(true);
      window.scrollTo(0, 0);
      if (avaitSonEtape) quitter();
      return;
    }
    const correction = corrigerExamen(cours, passage.examen, reponses);
    setPassage({ ...passage, reponses, confirmer: false, resultat: { correction, minutes } });
    // Rendu par son chrono depuis la reprise, il s'efface devant le palier que l'on venait passer.
    if (affiche) viser(null);
    // « Abgeben » est au bas de la liste des questions, défilée : la correction, par son haut.
    window.scrollTo(0, 0);
    // La synchronisation lit la file : elle attend que l'examen y soit.
    void enregistrerExamen(
      {
        points: correction.points,
        questions: correction.questions,
        note: correction.note,
        minutes,
        chapitres: correction.chapitres,
        ...(passage.examen.palier === undefined ? {} : { palier: passage.examen.palier }),
      },
      correction.reponses,
    ).then((range) => {
      // L'étape de l'examen ouvert se défait une fois le journal servi, et pas s'il refuse : ce
      // recul est une navigation, où une version neuve de l'application peut se poser (U3-D4).
      if (range && avaitSonEtape) quitter();
      finDeSeance();
    });
  };

  const commencer = (neuf: Passage) => {
    viser(null);
    setLaisseVide(false);
    setPassage(neuf);
    ouvrir();
  };
  const libre = () => {
    viser(null);
    setPassage(null);
  };
  const avis = laisseVide && passage === null && <p role="status">{t.examen_leer}</p>;
  if (palierVise !== undefined && (passage === null || passage.resultat !== null)) {
    return (
      <>
        {avis}
        <ReglagesDePalier palier={palierVise} commencer={commencer} libre={libre} />
      </>
    );
  }
  if (passage === null) {
    return (
      <>
        {avis}
        <Reglages module={module} commencer={commencer} />
      </>
    );
  }
  if (passage.resultat !== null) {
    const palier = palierDe(passage.examen.palier);
    return (
      <Resultat
        module={module}
        remis={passage.resultat}
        palier={palier}
        recommencer={palier === undefined ? libre : () => viser(palier.id)}
      />
    );
  }
  if (!ouvert) {
    return <Reprise passage={passage} focus={quitte} reprendre={ouvrir} remettre={remettre} />;
  }
  // Avant de rendre, la liste des questions tient lieu de la confirmation (U3-D5).
  return passage.confirmer ? (
    <ListeDesQuestions
      passage={passage}
      changer={setPassage}
      quitter={quitter}
      remettre={remettre}
    />
  ) : (
    <Epreuve
      passage={passage}
      changer={setPassage}
      quitter={quitter}
      remettre={remettre}
      saisieEnCours={saisieEnCours}
    />
  );
}

/**
 * Le palier est validé, ou ce qu'il faut revoir (M26-D14, M26-D15) : d'après la correction affichée,
 * sans attendre le journal, et les passages d'avant.
 */
function VerdictDuPalier(props: { palier: PalierAExamen; correction: CorrectionExamen }) {
  const { palier, correction } = props;
  const { cours, t, evenements } = useCours();
  const { planning } = usePlanningDuCours();
  const atteint = atteintLaBarre(correction, palier.examen.barre);
  const dejaValide =
    !atteint && planning !== undefined && paliersValides(planning, evenements).has(palier.id);
  const aRevoir = modulesARevoir(
    cours,
    correction.reponses.filter(({ juste }) => !juste).map(({ unite }) => unite),
  );
  return (
    <>
      <span class={`pill ${atteint || dejaValide ? 'ok' : 'ko'}`}>
        {atteint ? t.palier_valide : dejaValide ? t.palier_deja_valide : t.palier_pas_valide}
      </span>
      {!atteint && !dejaValide && <ARevoir modules={aRevoir} />}
    </>
  );
}

/** Le résultat d'un examen remis (H:2030-2048). */
function Resultat(props: {
  module: ModuleServiDe<'examen'>;
  remis: Remis;
  /** Le palier que l'examen jugeait, si le programme l'a encore. */
  palier: PalierAExamen | undefined;
  recommencer(): void;
}) {
  const { module, remis, palier, recommencer } = props;
  const { cours, t, aller, useEtatDOnglet } = useCours();
  const [, imposer] = useEtatDOnglet<SeanceCartes | undefined>(CLE_SEANCE_IMPOSEE, () => undefined);
  const { correction, minutes } = remis;
  const bestanden = correction.note >= module.noteSuffisante;

  // Les cartes fausses, dans l'ordre de l'examen : les autres questions n'ont pas de carte, et une
  // inverse à portées ne se feuillette pas (MU1-D15).
  const cartesFausses = correction.fautes.flatMap(({ question }) =>
    question.genre === 'carte' && question.unite.portees === undefined ? [question.unite] : [],
  );
  // Les fautes de chaque groupe, dans l'ordre du tableau « par chapitre » et, dans un groupe, dans
  // celui de l'examen (U5-D1). Un groupe sans faute n'a pas de ligne.
  const fautesParGroupe = [...correction.parGroupe.keys()].flatMap((groupe) => {
    const fautes = correction.fautes.filter(
      ({ question }) => groupeDeQuestion(question) === groupe,
    );
    return fautes.length > 0 ? [[groupe, fautes] as const] : [];
  });
  const reviser = () => {
    imposer({ file: cartesFausses, faites: 0, justes: 0, deLExamen: true });
    aller('cartes');
  };

  return (
    <section>
      <div class="done" style={{ justifyItems: 'center', textAlign: 'center' }}>
        <span class="kind">{palier?.titre ?? t.examen_resultat}</span>
        <span class="grade">{formatsDuCours(cours.cours.langue).note(correction.note)}</span>
        {palier === undefined ? (
          <span class={`pill ${bestanden ? 'ok' : 'ko'}`}>
            {bestanden ? t.examen_bestanden : t.examen_nicht_bestanden}
          </span>
        ) : (
          <VerdictDuPalier palier={palier} correction={correction} />
        )}
        <p>
          {formater(t.examen_punkte, {
            points: correction.points,
            questions: correction.questions,
            // Au-dessous de la barre d'un palier, l'arrondi ne doit pas l'atteindre.
            pourcent: (palier === undefined ? Math.round : Math.floor)(
              (correction.points * 100) / correction.questions,
            ),
            minutes,
          })}
        </p>
      </div>

      <div class="controls suite-du-resultat">
        {cartesFausses.length > 0 && (
          <button type="button" class="primary" onClick={reviser}>
            {t.examen_fehler_ueben}
          </button>
        )}
        <button type="button" class="ghost" onClick={recommencer}>
          {palier === undefined ? t.examen_neue : t.palier_nochmal}
        </button>
      </div>

      <h2>{t.examen_nach_kapitel}</h2>
      <div class="table groupes">
        {[...correction.parGroupe].map(([groupe, { justes, total }]) => (
          <div key={groupe}>
            <b>{libelleDuGroupe(groupe, cours, t)}</b>
            <span>{formater(t.examen_richtig, { justes, total })}</span>
            <em
              style={{
                color: `var(${justes / total >= module.seuilChapitre ? '--good' : '--bad'})`,
              }}
            >
              {Math.round((justes / total) * 100)} %
            </em>
          </div>
        ))}
      </div>

      {correction.fautes.length > 0 ? (
        <>
          <h2>{formater(t.examen_fehler, { n: correction.fautes.length })}</h2>
          <div class="fautes-par-groupe">
            {fautesParGroupe.map(([groupe, fautes]) => (
              <details
                key={groupe}
                class="groupe-de-fautes"
                open={fautesParGroupe.length === 1 ? true : undefined}
              >
                <summary>
                  {formater(t.examen_fehler_im_kapitel, {
                    groupe: libelleDuGroupe(groupe, cours, t),
                    n: fautes.length,
                  })}
                </summary>
                <div class="table fautes">
                  {fautes.map(({ question, donnee }, i) => (
                    <div key={`${i}|${enonceDe(question, t)}`}>
                      <Contexte question={question} />
                      <b>{enonceDe(question, t)}</b>
                      <span>
                        <PorteeOuTexte
                          unite={uniteDe(question)}
                          texte={libelleDe(question, reponseAttendue(question), t)}
                        />
                      </span>
                      <em>
                        {donnee === undefined ? (
                          SANS_REPONSE
                        ) : (
                          <PorteeOuTexte
                            unite={uniteDe(question)}
                            texte={libelleDe(question, donnee, t)}
                          />
                        )}
                      </em>
                      <Signaler
                        element={elementDeQuestion(question)}
                        quoi={enonceDe(question, t)}
                      />
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </>
      ) : (
        <p>{t.examen_keine_fehler}</p>
      )}
    </section>
  );
}
