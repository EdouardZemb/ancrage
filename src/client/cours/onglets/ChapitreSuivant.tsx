import type { Chapitre } from '../../../domaine/cours/prepare.js';
import { etatDe } from '../../../domaine/progression/etat.js';
import { unitesDuChoix } from '../../../domaine/seances/cartes.js';
import { type ContexteCours, useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';

/**
 * Le chapitre qui a encore des cartes neuves, au sens choisi dans Karteikarten : le premier après le
 * chapitre choisi, dans l'ordre du cours, puis en reprenant du début. Aucun quand tout est découvert,
 * ou quand le choix porte déjà sur tous les chapitres.
 */
export function chapitreSuivant({
  cours,
  etats,
  preferences,
}: Pick<ContexteCours, 'cours' | 'etats' | 'preferences'>): Chapitre | undefined {
  const { chapitre, sens } = preferences.cartes;
  const rang = cours.chapitres.findIndex(({ id }) => id === chapitre);
  if (rang === -1) return undefined;
  const ordre = [...cours.chapitres.slice(rang + 1), ...cours.chapitres.slice(0, rang)];
  return ordre.find((autre) =>
    unitesDuChoix(cours, autre.id, sens).some(({ id }) => etatDe(etats, id).boite === 0),
  );
}

/**
 * Le chapitre choisi n'a plus de carte neuve, et la journée en admet encore : l'écran le dit, et son
 * bouton plein passe au chapitre `suivant`. Le choix reste celui de la personne, un geste le change.
 */
export function ChapitreFini(props: { suivant: Chapitre; continuer(): void }) {
  const { cours, preferences, changerPreferences, t } = useCours();
  const { suivant, continuer } = props;
  const { cartes } = preferences;
  const fini = cours.chapitres.find(({ id }) => id === cartes.chapitre);
  return (
    <>
      <p>{formater(t.heute_chapitre_fini, { fini: fini?.titre ?? '', suivant: suivant.titre })}</p>
      <div class="controls">
        <button
          type="button"
          class="primary"
          onClick={() => {
            changerPreferences({ ...preferences, cartes: { ...cartes, chapitre: suivant.id } });
            continuer();
          }}
        >
          {t.heute_chapitre_suivant}
        </button>
      </div>
    </>
  );
}
