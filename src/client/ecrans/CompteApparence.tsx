import { useState } from 'preact/hooks';
import { APPARENCES, apparenceChoisie, choisirApparence } from '../apparence.js';
import { useApp } from '../contexte.js';

/** Le mode clair, sombre ou celui du téléphone : un réglage de l'appareil, sans requête. */
export function ChoixApparence() {
  const { t } = useApp();
  const [choisie, setChoisie] = useState(apparenceChoisie);

  return (
    <fieldset class="choix-langue">
      <legend>{t.apparence}</legend>
      <div class="accoles">
        {APPARENCES.map((choix) => (
          <button
            key={choix}
            type="button"
            class="accole"
            aria-pressed={choisie === choix}
            onClick={() => {
              choisirApparence(choix);
              setChoisie(choix);
            }}
          >
            {t[`apparence_${choix}`]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
