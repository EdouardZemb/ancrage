/*
 * « Berichte » (`renderReports`, H:2113-2170, et les touches de H:2251) : un texte annoté dont on
 * traduit d'abord les termes marqués, puis dont on répond aux questions, avant le bilan. Les mauvais
 * sens d'un terme viennent de tous les termes du module (H:1666), de même nature de préférence.
 *
 * Seul le texte entier est journalisé, à son bilan : juste si au moins `reussite` (le contenu) de
 * ses réponses le sont, termes et questions confondus (H:2166). Les termes et les questions ne
 * produisent pas d'événement (décision 8). Le sélecteur marque d'un « ✓ » les textes déjà réussis.
 *
 * Le texte en cours vit dans l'écran du cours (`useEtatDOnglet`) : un détour par un autre onglet le
 * retrouve. Commencé, et pas encore au bilan, il est une séance en cours (2a-D3) : une nouvelle
 * version de l'application ne s'applique pas sous ses yeux. Une absence longue n'abandonne pas le
 * texte en cours, car ses réponses ne sont pas encore au journal (2a-D4). Il recommence au
 * changement de texte. Un texte sans terme commence par ses questions, un texte sans question passe
 * au bilan après son dernier terme, et un cours dont les modules de textes sont vides n'a rien à proposer : l'onglet le dit,
 * et ne plante pas.
 *
 * Un cours range ses textes en autant de modules qu'il veut : le sélecteur en fait alors des groupes, et
 * l'onglet garde le titre du premier.
 *
 * Un texte qui a son son (`aEcouter`, cours de langue) s'écoute d'abord : ses questions se posent sans le
 * texte, comme à l'examen, puis il se montre et ses termes se traduisent. Un bouton le montre plus tôt.
 */
import { Fragment } from 'preact';
import { useId, useMemo } from 'preact/hooks';
import { lireLangueApprise } from '../../../domaine/cartes/phrases.js';
import type { Jeton, TexteAnnote } from '../../../domaine/contenu/modele.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import { ENTRE_REPLIQUES, estUnDialogue } from '../../../domaine/ecoute/repliques.js';
import { etatDe } from '../../../domaine/progression/etat.js';
import { reussis } from '../../../domaine/progression/statistiques.js';
import {
  jetonsDuModule,
  jetonsDuTexte,
  optionsDeJeton,
  optionsDeQuestion,
  type TexteDeModule,
  texteReussi,
  textesAnnotes,
} from '../../../domaine/seances/textes.js';
import { useTouches } from '../clavier.js';
import {
  BarreDeReponse,
  enGras,
  focaliser,
  Options,
  useQuestionPosee,
} from '../composants-cours.js';
import { CLE_DIALOGUE_DU_JOUR, CLE_TEXTES, useCours } from '../contexte-cours.js';
import { CreditDeLaVoix, EcouteDuTexte } from '../ecoute/EcouteDuTexte.js';
import { Signaler } from '../questions/Signaler.js';
import { Annonce, verdictAvecSens } from '../questions/Verdict.js';
import { texteEnCours } from '../seances-en-cours.js';
import { type CleTexteCours, formater } from '../textes-cours.js';

/** Les touches 1 à 4 choisissent la première à la quatrième option (H:2251). */
const NUMEROS_D_OPTIONS = ['1', '2', '3', '4'];

/** Un texte en cours de lecture. */
interface Lecture {
  /** L'indice du texte parmi tous ceux du cours, en texte. */
  cle: string;
  texte: TexteAnnote;
  /** La part de réponses justes qui réussit le texte, celle de son module. */
  reussite: number;
  jetons: Jeton[];
  /** Les termes du module du texte, d'où viennent les autres sens proposés. */
  sensPossibles: Jeton[];
  phase: 'jetons' | 'questions' | 'bilan';
  /** Le terme en cours ; le nombre de termes une fois qu'ils sont tous traduits. */
  etape: number;
  resultats: boolean[];
  options: string[];
  /** La question en cours ; le nombre de questions une fois qu'elles sont toutes posées. */
  question: number;
  reponses: boolean[];
  optionsDesQuestions: string[][];
  /** Un texte à écouter dont les mots sont encore cachés : ses questions se posent à l'oreille. */
  cache: boolean;
}

/** La phase où commence un texte : ses questions d'abord s'il s'écoute, ses termes sinon. */
const premierePhase = ({ aEcouter, questions }: TexteAnnote, jetons: Jeton[]): Lecture['phase'] => {
  if (questions.length > 0 && (aEcouter || jetons.length === 0)) return 'questions';
  return jetons.length > 0 ? 'jetons' : 'bilan';
};

export function Textes() {
  const { cours } = useCours();
  return cours.textes.length === 0 ? null : <TextesDuCours modules={cours.textes} />;
}

function TextesDuCours(props: { modules: ModuleServiDe<'texte-annote'>[] }) {
  const { modules } = props;
  const contexte = useCours();
  const { cours, t, etats, enregistrer, preferences, changerPreferences, hasard } = contexte;
  const { useEtatDOnglet, aller } = contexte;
  const idAnnonce = useId();
  const textes = useMemo(() => textesAnnotes(cours), [cours]);
  const total = textes.length;
  // Un indice gardé au-delà du dernier texte (le contenu a rétréci) prend le dernier.
  const indice = Math.min(preferences.textes.indice, total - 1);
  const cle = String(indice);
  // Le titre de l'onglet est celui du premier module ; la consigne, celle du module du texte.
  const { titre } = modules[0];
  const module = textes[indice]?.module ?? modules[0];

  /** Le texte `rang` à son premier terme, avec des options neuves ; `null` s'il n'y en a pas. */
  const commencer = (rang: number): Lecture | null => {
    const choisi = textes[rang];
    if (choisi === undefined) return null;
    const { texte } = choisi;
    const jetons = jetonsDuTexte(texte);
    const phase = premierePhase(texte, jetons);
    const sensPossibles = jetonsDuModule(choisi.module);
    return {
      cle: String(rang),
      texte,
      reussite: choisi.module.reussite,
      jetons,
      sensPossibles,
      phase,
      cache: texte.aEcouter === true && phase === 'questions',
      etape: 0,
      resultats: [],
      options: jetons.length > 0 ? optionsDeJeton(jetons[0], sensPossibles, hasard) : [],
      question: 0,
      reponses: [],
      optionsDesQuestions: texte.questions.map((question) => optionsDeQuestion(question, hasard)),
    };
  };
  const [courante, setCourante] = useEtatDOnglet<Lecture | null>(
    CLE_TEXTES,
    () => commencer(indice),
    texteEnCours,
    'retenue',
  );
  // Ouvert depuis la journée, le texte y ramène par son bilan (LG5-D6).
  const [duJour, setDuJour] = useEtatDOnglet<number | null>(CLE_DIALOGUE_DU_JOUR, () => null);
  const revenir = () => {
    setDuJour(null);
    aller('heute');
  };
  // Un autre texte : on recommence.
  let lecture = courante;
  if (courante?.cle !== cle) lecture = commencer(indice);
  if (lecture !== courante) setCourante(lecture);

  /** Range la lecture ; au bilan, journalise le texte, réussi ou non (une lecture vide, rien). */
  const avancer = (suivante: Lecture) => {
    setCourante(suivante);
    if (suivante.phase !== 'bilan') return;
    const reponses = [...suivante.resultats, ...suivante.reponses];
    if (reponses.length > 0) {
      void enregistrer(suivante.texte.id, texteReussi(reponses, suivante.reussite), 'lecture');
    }
  };

  const repondre = (i: number) => {
    if (lecture === null) return;
    const { texte } = lecture;
    if (lecture.phase === 'jetons') {
      const option = lecture.options[i];
      if (option === undefined) return;
      const resultats = [...lecture.resultats, option === lecture.jetons[lecture.etape].sens];
      const etape = lecture.etape + 1;
      if (etape < lecture.jetons.length) {
        const options = optionsDeJeton(lecture.jetons[etape], lecture.sensPossibles, hasard);
        setCourante({ ...lecture, resultats, etape, options });
      } else {
        avancer({
          ...lecture,
          resultats,
          etape,
          phase: lecture.question < texte.questions.length ? 'questions' : 'bilan',
        });
      }
    } else if (lecture.phase === 'questions') {
      const option = lecture.optionsDesQuestions[lecture.question][i];
      if (option === undefined) return;
      const reponses = [...lecture.reponses, option === texte.questions[lecture.question].reponse];
      const question = lecture.question + 1;
      if (question < texte.questions.length) {
        setCourante({ ...lecture, reponses, question });
      } else {
        // Les questions finies, le texte se montre : ses termes, s'il en reste, se traduisent en lisant.
        const phase = lecture.etape < lecture.jetons.length ? 'jetons' : 'bilan';
        avancer({ ...lecture, reponses, question, phase, cache: false });
      }
    }
  };

  const touches = Object.fromEntries(
    NUMEROS_D_OPTIONS.map((numero, i) => [numero, () => repondre(i)]),
  );
  useTouches(touches, lecture !== null && lecture.phase !== 'bilan');

  const suivant = () => {
    const rang = (indice + 1) % total;
    changerPreferences({ ...preferences, textes: { ...preferences.textes, indice: rang } });
    // Avec un seul texte, c'est le même : il recommence tout de même.
    setCourante(commencer(rang));
  };

  const option = ({ texte }: TexteDeModule, i: number) => (
    <option key={texte.id} value={i}>
      {etatDe(etats, texte.id).justes > 0 ? '✓ ' : ''}
      {texte.titre}
    </option>
  );

  return (
    <section>
      <div class="controls">
        <select
          aria-label={titre}
          value={cle}
          onChange={(e) =>
            changerPreferences({
              ...preferences,
              textes: { ...preferences.textes, indice: Number(e.currentTarget.value) },
            })
          }
        >
          {modules.length === 1
            ? textes.map(option)
            : modules.map((groupe) => (
                <optgroup key={groupe.id} label={groupe.titre}>
                  {textes.map((choix, i) => choix.module === groupe && option(choix, i))}
                </optgroup>
              ))}
        </select>
        <span class="progressline">
          {formater(t.textes_geschafft, {
            module: titre,
            n: reussis(
              textes.map(({ texte }) => texte.id),
              etats,
            ),
            total,
          })}
        </span>
      </div>
      <p class="muted" style={{ fontSize: '.88rem' }}>
        {[module.consigne, lecture?.texte.aEcouter ? t.textes_anleitung_son : t.textes_anleitung]
          .filter(Boolean)
          .join(' ')}
      </p>

      {lecture === null ? (
        <p class="muted">{t.onglet_vide}</p>
      ) : (
        <>
          <h2>{lecture.texte.titre}</h2>
          {lecture.texte.aEcouter && (
            <EcouteDuTexte key={lecture.texte.id} texte={lecture.texte.id} />
          )}
          {lecture.cache ? (
            <div class="controls">
              <button
                type="button"
                class="ghost"
                onClick={() => setCourante({ ...lecture, cache: false })}
              >
                {t.textes_montrer}
              </button>
            </div>
          ) : (
            <div class="report">
              {texteMarque(lecture, lireLangueApprise(cours.cours.langueApprise) !== undefined)}
            </div>
          )}
          <Suite lecture={lecture} repondre={repondre} />
          <Annonce
            id={idAnnonce}
            etape={lecture.resultats.length}
            texte={verdictDuTerme(lecture, t)}
          />
          {lecture.phase === 'bilan' && (
            <Bilan
              lecture={lecture}
              idAnnonce={idAnnonce}
              suivant={suivant}
              revenir={duJour === indice ? revenir : undefined}
              recommencer={() => setCourante(commencer(indice))}
            />
          )}
          {lecture.texte.aEcouter && <CreditDeLaVoix />}
        </>
      )}
    </section>
  );
}

/**
 * Le texte, ses termes déjà traduits en vert ou en rouge avec leur sens, celui en cours mis en
 * avant, les suivants soulignés (H:2138-2143). Dans un cours de langue, un texte qui commence par
 * « — » est un dialogue : chaque réplique ouvre une ligne (LG1-D11).
 */
function texteMarque(lecture: Lecture, coursDeLangue: boolean) {
  const dialogue = coursDeLangue && estUnDialogue(lecture.texte.segments);
  let rang = 0;
  return lecture.texte.segments.map((segment, i) => {
    if ('texte' in segment) {
      if (!dialogue) return segment.texte;
      return segment.texte.split(ENTRE_REPLIQUES).map((replique, n) => (
        <Fragment key={`${i}-${n}`}>
          {n > 0 && <br />}
          {replique}
        </Fragment>
      ));
    }
    const { forme, sens } = segment.jeton;
    const n = rang++;
    if (n < lecture.etape) {
      return (
        <Fragment key={i}>
          <span class={lecture.resultats[n] ? 'tk ok' : 'tk ko'}>{forme}</span>
          <span class="gloss">{sens}</span>
        </Fragment>
      );
    }
    const enCours = n === lecture.etape && lecture.phase === 'jetons';
    return (
      <span key={i} class={enCours ? 'tk cur' : 'tk'}>
        {forme}
      </span>
    );
  });
}

/** Le terme à traduire ou la question à répondre, avec ses options (H:2144-2152). */
function Suite(props: { lecture: Lecture; repondre(i: number): void }) {
  const { lecture, repondre } = props;
  const { t } = useCours();
  if (lecture.phase === 'jetons') {
    const { forme } = lecture.jetons[lecture.etape];
    return (
      <>
        <p>
          {enGras(
            formater(t.textes_begriff, { n: lecture.etape + 1, total: lecture.jetons.length }),
            { forme: `«${forme}»` },
          )}
        </p>
        <Options options={lecture.options} choisir={repondre} />
      </>
    );
  }
  if (lecture.phase === 'questions') {
    const { questions } = lecture.texte;
    return (
      <>
        <p>
          {enGras(formater(t.textes_frage, { n: lecture.question + 1, total: questions.length }), {
            frage: questions[lecture.question].question,
          })}
        </p>
        <Options options={lecture.optionsDesQuestions[lecture.question]} choisir={repondre} />
      </>
    );
  }
  return null;
}

/**
 * Le verdict du dernier terme traduit, avec son sens (L1-D4) : la lecture passe aussitôt au suivant.
 * Il se tait dès la première question, dont le verdict attend le bilan, à l'écran aussi. Dans un texte à
 * écouter, les questions sont déjà passées : il se dit toujours.
 */
function verdictDuTerme(lecture: Lecture, t: Record<CleTexteCours, string>): string | undefined {
  const { resultats, reponses, jetons, texte } = lecture;
  if (resultats.length === 0 || (reponses.length > 0 && !texte.aEcouter)) return undefined;
  const { forme, sens } = jetons[resultats.length - 1];
  return verdictAvecSens(t, resultats[resultats.length - 1], `${forme} = ${sens}`);
}

/** Le bilan : les chiffres, chaque question avec sa réponse, puis la suite (H:2153-2159). */
function Bilan(props: {
  lecture: Lecture;
  /** Le verdict du dernier terme : le focus passe au bilan avant qu'il soit dit. */
  idAnnonce: string;
  suivant(): void;
  /** Le texte est une étape de la journée : le bouton plein y ramène, à la place du texte suivant. */
  revenir: (() => void) | undefined;
  recommencer(): void;
}) {
  const { lecture, idAnnonce, suivant, revenir, recommencer } = props;
  const { t } = useCours();
  useQuestionPosee();
  const idTitre = useId();
  const idChiffres = useId();
  const termesJustes = lecture.resultats.filter(Boolean).length;
  const questionsJustes = lecture.reponses.filter(Boolean).length;
  const toutJuste =
    termesJustes + questionsJustes === lecture.resultats.length + lecture.reponses.length;
  return (
    <div class="done">
      <h2 id={idTitre}>{toutJuste ? t.textes_alles_richtig : t.textes_abgeschlossen}</h2>
      <p id={idChiffres}>
        {formater(t.textes_bilan, {
          termes_justes: termesJustes,
          termes: lecture.resultats.length,
          questions_justes: questionsJustes,
          questions: lecture.reponses.length,
        })}
      </p>
      {lecture.texte.questions.map((question, i) => (
        <div key={question.id}>
          <p class="muted">
            {lecture.reponses[i] ? '✓' : '✗'} {question.question} → <b>{question.reponse}</b>
          </p>
          <Signaler element={question.id} quoi={question.question} />
        </div>
      ))}
      <BarreDeReponse contenu="bilan">
        <div class="controls">
          <button
            type="button"
            class="primary"
            aria-describedby={`${idAnnonce} ${idTitre} ${idChiffres}`}
            ref={focaliser}
            onClick={revenir ?? suivant}
          >
            {revenir === undefined ? t.textes_naechster : t.heute_pretest_zurueck}
          </button>
          <button type="button" class="ghost" onClick={recommencer}>
            {t.textes_nochmals}
          </button>
        </div>
      </BarreDeReponse>
      <Signaler element={lecture.texte.id} quoi={lecture.texte.titre} />
      {lecture.jetons.length > 0 && (
        <details>
          <summary>{t.signaler_termes}</summary>
          <ul>
            {lecture.jetons.map(({ id, forme, sens }) => (
              <li key={id}>
                {forme} = {sens}
                <Signaler element={id} quoi={forme} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
