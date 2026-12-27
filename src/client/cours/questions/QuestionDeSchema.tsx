/*
 * L'écran d'une question de schéma (`renderAnat`, H:2072-2110, touches H:2248-2249) : le dessin et,
 * selon l'exercice, quatre noms à choisir (« Benennen ») ou un point à toucher (« Zeigen »). L'onglet
 * « Schemata » et la séance « Heute » la posent de la même façon : le composant ne connaît ni la
 * série ni le tirage de l'appelant.
 */
import { useId } from 'preact/hooks';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import { useBlocDeQuestion } from '../bloc-de-question.js';
import { useTouches } from '../clavier.js';
import {
  BarreDeReponse,
  enGras,
  focaliser,
  Options,
  useQuestionPosee,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { DessinSchema } from '../DessinSchema.js';
import { PART_A_LIRE, PART_A_TOUCHER, useDessinDansLEcran } from '../dessin-dans-l-ecran.js';
import { formater } from '../textes-cours.js';
import { AideDeLElement, MarqueDeRebelle } from './AideEtMarque.js';
import { montrerLAide } from './montrer-l-aide.js';
import { Signaler } from './Signaler.js';
import { Repere } from './Verdict.js';

/** Les touches 1 à 4 choisissent le premier à le quatrième nom (H:2248). */
const NUMEROS_D_OPTIONS = ['1', '2', '3', '4'];

/** Un point à trouver : son indice, les indices des noms proposés, et celui choisi. */
export interface TacheDeSchema {
  cible: number;
  options: number[];
  choisi: number | null;
}

/** La question en cours : le dessin et, selon l'exercice, quatre noms ou un point à toucher. */
export function QuestionDeSchema(props: {
  schema: ModuleServiDe<'schema'>;
  mode: 'benennen' | 'zeigen';
  tache: TacheDeSchema;
  /** Le point choisi, et le geste : `choix` (un nom parmi quatre) ou `pointage` (un point touché). */
  repondre(j: number, mode: ModeDeReponse): void;
  suivante(): void;
  /** Un élément rebelle (M6) : sa question porte « schwierig ». */
  rebelle?: boolean;
  /**
   * Le texte montré une fois répondu, après une faute ou à un rebelle (la note du schéma, dans
   * « Heute »). L'onglet des schémas n'en donne pas : il montre la note au-dessus de la question.
   */
  aide?: string;
}) {
  const { schema, mode, tache, repondre, suivante, rebelle, aide } = props;
  const { t } = useCours();
  useQuestionPosee();
  const idVerdict = useId();
  const point = schema.points[tache.cible];
  const repondue = tache.choisi !== null;
  const juste = tache.choisi === tache.cible;
  // Le bon point en vert ; en « Zeigen », le point touché à tort en rouge.
  const marques: Record<number, 'ok' | 'ko'> = {};
  if (repondue) {
    marques[tache.cible] = 'ok';
    if (!juste && mode === 'zeigen' && tache.choisi !== null) marques[tache.choisi] = 'ko';
  }

  const touches = Object.fromEntries(
    NUMEROS_D_OPTIONS.map((numero, i) => [
      numero,
      () => {
        const j = tache.options[i];
        if (j !== undefined) repondre(j, 'choix');
      },
    ]),
  );
  useTouches(touches, mode === 'benennen' && !repondue);
  // Le dessin prend d'abord sa taille (U2-D18), puis la page place la question. Son verdict paraît
  // à la fin du bloc, où étaient les noms, ou sous la carte : trop haut pour l'écran, il s'y montre.
  // Le même repère reposé par le hasard n'a pas de verdict : sa question arrive, et montre son haut.
  const question = `${point.id}:${mode}`;
  // Ses noms tirés de nouveau, il arrive aussi pour son dessin, mesuré avec eux.
  const carte = useDessinDansLEcran(
    `${question}:${tache.options.join()}`,
    mode === 'benennen' ? PART_A_LIRE : PART_A_TOUCHER,
  );
  const bloc = useBlocDeQuestion(question, `${repondue}`, repondue ? 'fin' : 'haut');

  const verdict = repondue && (
    <>
      <div
        id={idVerdict}
        class={`verdict ${juste ? 'ok' : 'ko'}`}
        style={{ justifySelf: 'center' }}
      >
        <span>{juste ? t.verdict_juste : t.verdict_fausse}</span>
        {!juste && <Repere de="bonne" />}
        <b>
          {tache.cible + 1} = {point.terme}
        </b>
        <span class="muted">{point.sens}</span>
      </div>
      {aide !== undefined && montrerLAide(rebelle === true, juste) && (
        <AideDeLElement aide={{ texte: aide }} />
      )}
    </>
  );
  // Hors du bloc de la question : la barre est au bas de l'écran, le signalement suit dans la page.
  const suite = repondue && (
    <>
      <BarreDeReponse contenu="suite">
        <button
          type="button"
          class="primary"
          aria-describedby={idVerdict}
          ref={focaliser}
          onClick={suivante}
        >
          {t.suivante}
        </button>
      </BarreDeReponse>
      <Signaler element={point.id} />
    </>
  );

  if (mode === 'benennen') {
    return (
      <>
        <div class="bloc-question schema a-nommer" ref={bloc}>
          {rebelle === true && <MarqueDeRebelle bloc />}
          <div class="card" ref={carte}>
            <DessinSchema
              schema={schema}
              cible={repondue ? undefined : tache.cible}
              marques={marques}
            />
            <p>
              {enGras(t.schemas_wie_heisst, {
                nummer: formater(t.schemas_nummer, { n: tache.cible + 1 }),
              })}
            </p>
          </div>
          {repondue ? (
            verdict
          ) : (
            <Options
              options={tache.options.map((j) => schema.points[j].terme)}
              choisir={(k) => repondre(tache.options[k], 'choix')}
            />
          )}
        </div>
        {suite}
      </>
    );
  }
  return (
    <>
      <div class="bloc-question schema" ref={bloc}>
        {rebelle === true && <MarqueDeRebelle bloc />}
        <div class="card" ref={carte}>
          <p>
            {enGras(t.schemas_tippe_auf, { terme: point.terme })}{' '}
            <span class="muted">({point.sens})</span>
          </p>
          <DessinSchema
            schema={schema}
            marques={marques}
            cliquable={!repondue}
            choisir={(j) => repondre(j, 'pointage')}
          />
        </div>
        {verdict}
      </div>
      {suite}
    </>
  );
}
