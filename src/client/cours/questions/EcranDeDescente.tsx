/*
 * L'écran de la descente (lot N2), le même dans « Heute » et dans l'onglet des cartes : la halte sur
 * une carte manquée, avec sa réponse et les notions qu'elle suppose, puis la carte d'une notion,
 * retournée et jamais tapée. Il ne connaît ni la file ni le journal : chaque geste rend le chemin
 * d'après à l'appelant, qui range la réponse.
 */
import { useId } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import {
  type Descente,
  poserLaNotion,
  remonter,
  revenirAuDepart,
} from '../../../domaine/seances/descente.js';
import { useBlocDeQuestion } from '../bloc-de-question.js';
import {
  BarreDeReponse,
  classeDeLaQuestion,
  focaliser,
  useQuestionPosee,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import type { DescenteOuverte } from '../descente-en-cours.js';
import { PorteeOuTexte } from '../musique/Portee.js';
import { type CleTexteCours, formater } from '../textes-cours.js';
import { ETAT_DE_CARTE_NEUF, QuestionCarte } from './QuestionCarte.js';

/** Où l'on est, du départ au cran le plus bas : le repère écrit avec la carte. */
const REPERES: readonly CleTexteCours[] = ['descente_depart', 'descente_cran_1', 'descente_cran_2'];

/**
 * Le terme d'une carte, quel que soit le sens où elle est posée : c'est lui qui la nomme. Une inverse à
 * portées se nomme par son texte, jamais par sa notation (MU1-D15).
 */
const terme = (unite: UniteDeCarte): string =>
  unite.sens === 'direct' || unite.portees !== undefined ? unite.question : unite.reponse;

export function EcranDeDescente(props: {
  ouverte: DescenteOuverte;
  /** Le chemin après un geste qui ne juge rien ; `null` quand on quitte la carte de départ. */
  onChemin(suite: DescenteOuverte | null): void;
  /** La notion posée est jugée : l'appelant range la réponse, et fait avancer le chemin. */
  onReponse(notion: UniteDeCarte, juste: boolean): void;
}) {
  const { ouverte, onChemin, onReponse } = props;
  const { chemin, carte } = ouverte;
  const { t, rebelles } = useCours();
  const aller = (suite: Descente | null) =>
    onChemin(suite === null ? null : { chemin: suite, carte: ETAT_DE_CARTE_NEUF });
  const depart = chemin.haltes[0];
  const { question } = chemin;
  const cran = chemin.haltes.length - 1 + (question === null ? 0 : 1);
  const repere = t[REPERES[cran] as CleTexteCours];

  // Une explication ouverte est seule à l'écran (N5-D10).
  const lit = carte.mecanisme === 'ouvert';

  if (question === null) {
    return <Halte key={cran} chemin={chemin} repere={repere} aller={aller} />;
  }
  return (
    <>
      {!lit && <p class="muted cran">{repere}</p>}
      <QuestionCarte
        unite={question}
        saisie={false}
        etat={carte}
        onEtat={(suite) => onChemin({ chemin, carte: suite })}
        onReponse={(juste) => onReponse(question, juste)}
        rebelle={rebelles.has(question.id)}
      />
      {depart !== undefined && !lit && (
        <p class="muted retour">
          <button type="button" class="linkbtn" onClick={() => aller(revenirAuDepart(chemin))}>
            {formater(t.descente_zurueck, { carte: terme(depart.unite) })}
          </button>
        </p>
      )}
    </>
  );
}

/**
 * La halte (N2-D4) : la carte manquée et sa réponse, ou la question d'un niveau haut et la sienne
 * (N3-D12), à relire sans la rejuger, les notions qu'il
 * reste à proposer, et le bouton qui quitte le cran. Il prend le focus : Entrée continue, et un
 * lecteur d'écran dit avec lui la réponse et ce que la carte suppose. Elle se place au-dessus de la
 * barre comme une question (U2-D17).
 */
function Halte(props: { chemin: Descente; repere: string; aller(suite: Descente | null): void }) {
  const { chemin, repere, aller } = props;
  const { t } = useCours();
  useQuestionPosee();
  const idReponse = useId();
  const idTitre = useId();
  const ici = chemin.haltes.at(-1);
  const bloc = useBlocDeQuestion(ici?.unite.id ?? '', '');
  if (ici === undefined) return null;
  const { unite, notions, haute } = ici;
  const question = haute?.question ?? unite.question;
  const dOuLOnVient = chemin.haltes.at(-2);
  const suppose = notions.length > 0;
  return (
    <>
      <div class="bloc-question" ref={bloc}>
        <div class="card halte">
          <span class="meta">{repere}</span>
          <span class={classeDeLaQuestion(question)}>{question}</span>
          {haute === undefined || haute.niveau === 'discerner' ? (
            <span class="back" id={idReponse}>
              <PorteeOuTexte unite={unite} texte={(haute ?? unite).reponse} />
            </span>
          ) : (
            <ul class="back" id={idReponse}>
              {haute.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          )}
        </div>
        {suppose && (
          <>
            <h3 id={idTitre}>{t.descente_titre}</h3>
            <ul class="notions" aria-labelledby={idTitre}>
              {notions.map((notion) => (
                <li key={notion.id}>
                  <button
                    type="button"
                    class="ghost"
                    onClick={() => aller(poserLaNotion(chemin, notion))}
                  >
                    <span class="deux-lignes">{notion.question}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <BarreDeReponse contenu="halte">
        <button
          type="button"
          class="primary"
          aria-describedby={suppose ? `${idReponse} ${idTitre}` : idReponse}
          ref={focaliser}
          onClick={() => aller(remonter(chemin))}
        >
          <span class="deux-lignes">
            {dOuLOnVient === undefined
              ? t.descente_weiter
              : formater(t.descente_zurueck, { carte: terme(dOuLOnVient.unite) })}
          </span>
        </button>
      </BarreDeReponse>
    </>
  );
}

/** Ce que le bilan dit à part : les notions distinctes revues en descendant (N2-D8). */
export function BilanDeDescente(props: { revues: readonly string[] }) {
  const { t } = useCours();
  const n = props.revues.length;
  if (n === 0) return null;
  return <p class="muted">{n === 1 ? t.descente_bilan_1 : formater(t.descente_bilan_n, { n })}</p>;
}
