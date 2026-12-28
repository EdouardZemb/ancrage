import { etatDe } from '../../../domaine/progression/etat.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';

/** Où en est la carte : sa boîte, ou « neuve ». */
export function BoiteDeLaCarte(props: { unite: string }) {
  const { t, etats } = useCours();
  const { boite } = etatDe(etats, props.unite);
  return (
    <span class="meta">{boite > 0 ? formater(t.cartes_boite, { n: boite }) : t.cartes_neuve}</span>
  );
}
