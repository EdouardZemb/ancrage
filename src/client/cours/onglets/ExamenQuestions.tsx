/*
 * La liste des questions de « Prüfung », avant de rendre l'examen (U3-D5) : une ligne par question,
 * son numéro, le début de son énoncé et son état ; toucher une ligne rend sa question. Sous la
 * liste, la phrase qui compte ce qui manque (U2-D25), puis « Abgeben ». Elle tient lieu de la
 * confirmation : c'est l'état `confirmer` du passage, que l'appareil garde tel quel.
 *
 * Elle garde le haut d'une question : le bouton pour quitter, le compte des réponses données, et
 * le chrono, qui rend l'examen à l'échéance. Les touches des chiffres n'y répondent à rien : leur écoute est celle
 * d'une question (`ExamenEpreuve.tsx`), qui n'est pas montée.
 */
import { useLayoutEffect } from 'preact/hooks';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { assourdirLeCours, Ouvrir } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { compteDesReponses, HautDExamen } from './ExamenHaut.js';
import { enonceDe } from './examen-libelles.js';

export function ListeDesQuestions(props: {
  passage: Passage;
  changer(passage: Passage): void;
  quitter(): void;
  remettre(): void;
}) {
  const { passage, changer, quitter, remettre } = props;
  const { t } = useCours();
  const { examen, reponses } = passage;
  const compte = compteDesReponses(passage);
  // Ce qui manque part du nombre de questions : la liste des réponses est courte tant que la
  // dernière question n'est pas atteinte, et pleine après un rechargement (U2-D25).
  const sansReponse = compte.total - compte.n;
  // La liste remplace une question que la page pouvait montrer défilée : son haut d'abord. Un second
  // toucher n'y rend pas l'examen, pas plus qu'il ne répond à la question qu'une ligne ouvre.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    assourdirLeCours();
  }, []);

  return (
    <section>
      <HautDExamen echeance={passage.echeance} quitter={quitter} remettre={remettre}>
        <span class="progressline">{formater(t.examen_beantwortet, compte)}</span>
      </HautDExamen>

      <h2>{t.examen_alle_fragen}</h2>
      <ol class="chapters questions-d-examen">
        {examen.questions.map((question, rang) => (
          <li key={rang} class="chap">
            <span class="num">{rang + 1}</span>
            <span class="title">{enonceDe(question, t)}</span>
            {reponses[rang] === undefined ? (
              <span class="pill offen">{t.examen_frage_offen}</span>
            ) : (
              <span class="pill ok">{t.examen_frage_beantwortet}</span>
            )}
            <Ouvrir
              nom={formater(t.examen_zur_frage, { n: rang + 1 })}
              ouvrir={() => {
                changer({ ...passage, indice: rang, confirmer: false });
                // La ligne touchée peut être au bas d'une liste défilée : la question, en haut.
                window.scrollTo(0, 0);
                assourdirLeCours();
              }}
            />
          </li>
        ))}
      </ol>

      <div class="confirm">
        {sansReponse === 0
          ? t.examen_jetzt_abgeben
          : compte.n === 0
            ? t.examen_ohne_jede_antwort
            : sansReponse === 1
              ? t.examen_ohne_antwort_1
              : formater(t.examen_ohne_antwort_n, { n: sansReponse })}{' '}
        <button type="button" class="primary" onClick={remettre}>
          {t.examen_abgeben}
        </button>
      </div>
    </section>
  );
}
