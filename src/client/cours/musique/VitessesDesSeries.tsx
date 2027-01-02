/*
 * La vue d'ensemble d'un cours à cartes tirées (lot MU2, MU2-D9) : pour chaque carte tirée déjà
 * répondue, la dernière vitesse et la meilleure. Le journal du contexte est sans réponse annulée.
 */
import { estTiree } from '../../../domaine/cartes/unites.js';
import { vitessesDeLaCarte } from '../../../domaine/journal/evenement.js';
import { vitessesRetenues } from '../../../domaine/musique/tirage.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';

export function VitessesDesSeries() {
  const { cours, t, evenements } = useCours();
  const lignes = cours.unites.filter(estTiree).flatMap((unite) => {
    const vitesses = vitessesRetenues(vitessesDeLaCarte(evenements, unite.id));
    return vitesses === undefined ? [] : [{ unite, vitesses }];
  });
  if (lignes.length === 0) return null;
  return (
    <div class="vitesses">
      <h3>{t.apercu_vitesses}</h3>
      <ul>
        {lignes.map(({ unite, vitesses }) => (
          <li key={unite.id}>
            <b>{unite.question}</b>{' '}
            <span class="muted">{formater(t.apercu_vitesse, vitesses)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
