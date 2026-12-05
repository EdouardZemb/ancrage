/*
 * Une tâche à question ouverte (`ouverte`) : la question, puis « Antwort zeigen », la réponse modèle
 * et enfin « Nicht gewusst » / « Gewusst », comme une carte. C'est la personne qui juge : l'appli ne
 * corrige pas un texte libre. Chaque question jugée est rendue aussitôt à l'onglet (R17).
 *
 * L'état de chaque question (réponse montrée, jugement) vit dans la mémoire de l'onglet, rangé par
 * identifiant de question.
 *
 * Une question remplie avant la correction de sa fiche (F4-C3, F4-E11) garde sa saisie sur
 * l'appareil : elle paraît au-dessus de la réponse modèle, sous « Deine Antwort vor der Korrektur »,
 * et part au jugement, qui reste celui de la personne.
 */
import type { QuestionOuverte } from '../../../domaine/contenu/modele.js';
import { useCours } from '../contexte-cours.js';
import type { SaisiesDuCours } from '../useSaisies.js';
import { type PropsDeTache, useEtatDesElements } from './tache.js';

interface Etat {
  montree: boolean;
  /** Le jugement de la personne, `null` tant qu'elle n'a pas jugé. */
  juste: boolean | null;
}

/** La saisie gardée de la question `id`, et la fiche qui la porte ; `undefined` s'il n'y en a pas. */
function saisieGardee(
  saisies: SaisiesDuCours,
  id: string,
): { fiche: string; texte: string } | undefined {
  for (const [fiche, { elements }] of saisies.fiches) {
    const valeur = elements[id]?.valeur;
    if (typeof valeur === 'string') return { fiche, texte: valeur };
  }
  return undefined;
}

export function TacheOuverte(props: PropsDeTache<'ouverte'>) {
  const { tache, onRepondu } = props;
  const { t, saisies } = useCours();
  const [etats, changer] = useEtatDesElements<QuestionOuverte, Etat>(
    tache,
    tache.questions,
    () => ({ montree: false, juste: null }),
  );

  const juger = (question: QuestionOuverte, juste: boolean) => {
    changer(question.id, { montree: true, juste });
    onRepondu([{ id: question.id, juste, mode: 'montree' }]);
    const gardee = saisieGardee(saisies, question.id);
    if (gardee !== undefined) void saisies.retirer(gardee.fiche, question.id);
  };

  return (
    <>
      {tache.questions.map((question) => {
        const { montree, juste } = etats[question.id];
        const gardee = saisieGardee(saisies, question.id);
        return (
          <div key={question.id} class="element">
            <p class="enonce">{question.question}</p>
            {gardee !== undefined && (
              <div class="avant-correction">
                <span class="kind">{t.feuilles_antwort_vor_der_korrektur}</span>
                <p>{gardee.texte}</p>
              </div>
            )}
            {!montree && (
              <button
                type="button"
                class="small-btn"
                onClick={() => changer(question.id, { montree: true, juste: null })}
              >
                {t.feuilles_zeigen}
              </button>
            )}
            {montree && <p class="correction">{question.reponse}</p>}
            {montree && juste === null && (
              <div class="boutons-jugement">
                <button type="button" class="ghost" onClick={() => juger(question, false)}>
                  {t.cartes_pas_su}
                </button>
                <button type="button" class="small-btn" onClick={() => juger(question, true)}>
                  {t.cartes_su}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
