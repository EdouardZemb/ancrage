/*
 * Les fautes d'une Prüfung passée, dans « Fortschritt » (M15-D6) : un bouton les ouvre sous sa ligne,
 * avec la bonne réponse et l'aide. Elles viennent du journal, qui ne sait que juste ou faux : ce que la
 * personne avait répondu n'y est pas. Une question sans réponse au journal, ou que le cours n'a plus,
 * se compte sans se montrer.
 */
import { useId, useMemo, useState } from 'preact/hooks';
import type { ExamenRelu } from '../../../domaine/progression/fautes-d-examen.js';
import { posablesDuCours } from '../../../domaine/seances/heute.js';
import { useCours } from '../contexte-cours.js';
import { LigneDElement } from '../questions/LigneDElement.js';
import { formater } from '../textes-cours.js';

export function FautesDExamen(props: { examen: ExamenRelu }) {
  const { resultat, manquees } = props.examen;
  const { cours, t } = useCours();
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  const posables = useMemo(() => {
    if (!ouvert) return [];
    const parId = new Map(posablesDuCours(cours).map((posable) => [posable.id, posable]));
    return manquees.flatMap((unite) => parId.get(unite) ?? []);
  }, [ouvert, cours, manquees]);
  const fautes = resultat.questions - resultat.points;
  if (fautes <= 0) return null;
  const sansDetail = fautes - posables.length;

  return (
    <div class="fautes-passees">
      <button
        type="button"
        class="linkbtn"
        aria-expanded={ouvert}
        aria-controls={id}
        onClick={() => setOuvert(!ouvert)}
      >
        {formater(t.progression_fehler, { n: fautes })}
      </button>
      <div id={id} hidden={!ouvert}>
        {posables.length > 0 && (
          <ul class="rebelles">
            {posables.map((posable) => (
              <LigneDElement key={posable.id} posable={posable} />
            ))}
          </ul>
        )}
        {ouvert && sansDetail > 0 && (
          <p class="muted">{formater(t.progression_fehler_ohne, { n: sansDetail })}</p>
        )}
      </div>
    </div>
  );
}
