/*
 * La liste des questions de « Prüfung », avant de rendre l'examen (U3-D5) : une ligne par question,
 * son numéro, le début de son énoncé et son état ; toucher une ligne rend sa question. Sous la
 * liste, la phrase qui compte ce qui manque (U2-D25), puis « Abgeben ». Elle tient lieu de la
 * confirmation : c'est l'état `confirmer` du passage, que l'appareil garde tel quel.
 *
 * Elle garde le haut d'une question : le compte des réponses données, et le chrono, qui rend
 * l'examen à l'échéance. Les touches des chiffres n'y répondent à rien : leur écoute est celle
 * d'une question (`ExamenEpreuve.tsx`), qui n'est pas montée.
 */
import { useLayoutEffect } from 'preact/hooks';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { Ouvrir } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { Minuteur } from './ExamenMinuteur.js';
import { enonceDe } from './examen-libelles.js';

export function ListeDesQuestions(props: {
  passage: Passage;
  changer(passage: Passage): void;
  remettre(): void;
}) {
  const { passage, changer, remettre } = props;
  const { t } = useCours();
  const { examen, reponses } = passage;
  const donnees = reponses.filter((x) => x !== undefined).length;
  // Ce qui manque part du nombre de questions : la liste des réponses est courte tant que la
  // dernière question n'est pas atteinte, et pleine après un rechargement (U2-D25).
  const sansReponse = examen.questions.length - donnees;
  // La liste remplace une question que la page pouvait montrer défilée : son haut d'abord.
  useLayoutEffect(() => window.scrollTo(0, 0), []);

  return (
    <section>
      <div class="controls haut-d-examen">
        <span class="progressline">
          {formater(t.examen_beantwortet, { n: donnees, total: examen.questions.length })}
        </span>
        <span style={{ flex: 1 }} />
        {passage.echeance !== null && <Minuteur echeance={passage.echeance} remettre={remettre} />}
      </div>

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
              }}
            />
          </li>
        ))}
      </ol>

      <div class="confirm">
        {sansReponse === 0
          ? t.examen_jetzt_abgeben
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
