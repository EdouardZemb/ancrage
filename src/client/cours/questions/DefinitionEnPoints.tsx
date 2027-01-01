/*
 * La définition d'une carte, en points (lot N6) : une fois la carte retournée du terme vers sa définition,
 * les indispensables, ce qui est en plus et ce qu'il ne fallait pas dire prennent la place de la phrase.
 */
import {
  jugerLaDefinition,
  pointsDeLaDefinition,
  SORTES_DE_POINT,
  type SorteDePoint,
  type VerdictDeDefinition,
} from '../../../domaine/cartes/definition.js';
import { aideDeLUnite, type UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { DefinitionEnPoints } from '../../../domaine/contenu/modele.js';
import type { Cran } from '../../../domaine/progression/niveaux.js';
import { Enonce } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { type CleTexteCours, formater } from '../textes-cours.js';
import { BoiteDeLaCarte } from './BoiteDeLaCarte.js';
import type { GesteDuMecanisme } from './Mecanisme.js';
import { PointsACocher } from './Points.js';

const TITRES: Record<SorteDePoint, CleTexteCours> = {
  indispensable: 'definition_indispensable',
  en_plus: 'definition_en_plus',
  a_ne_pas_dire: 'definition_a_ne_pas_dire',
};

/** Le verdict, et sa raison : ce qui manque, ce qui était faux, ou les deux (N6-D8). */
function phraseDuVerdict(
  t: Record<CleTexteCours, string>,
  { su, manquants, faux }: VerdictDeDefinition,
): string {
  if (su) return t.definition_su;
  if (manquants === 0) return t.definition_faux;
  const un = faux ? t.definition_manque_et_faux_1 : t.definition_manque_1;
  const plusieurs = faux ? t.definition_manque_et_faux_n : t.definition_manque_n;
  return manquants === 1 ? un : formater(plusieurs, { n: manquants });
}

export function DefinitionACocher(props: {
  unite: UniteDeCarte;
  definition: DefinitionEnPoints;
  coches: readonly number[];
  onCoches(coches: readonly number[]): void;
  onReponse(juste: boolean): void;
  rebelle: boolean | undefined;
  niveau: Cran | undefined;
  mecanisme: GesteDuMecanisme | undefined;
}) {
  const { unite, definition, coches } = props;
  const { cours, t } = useCours();
  const verdict = jugerLaDefinition(definition, coches);
  const points = pointsDeLaDefinition(definition).map((point, rang) => ({ ...point, rang }));
  return (
    <PointsACocher
      element={unite.carte}
      entete={
        <>
          <Enonce unite={unite} avecChapitre niveau={props.niveau} />
          <BoiteDeLaCarte unite={unite.id} />
        </>
      }
      groupes={SORTES_DE_POINT.map((sorte) => ({
        cle: sorte,
        titre: t[TITRES[sorte]],
        faux: sorte === 'a_ne_pas_dire',
        points: points.filter((point) => point.sorte === sorte),
      })).filter((groupe) => groupe.points.length > 0)}
      coches={coches}
      onCoches={props.onCoches}
      verdict={phraseDuVerdict(t, verdict)}
      onContinuer={() => props.onReponse(verdict.su)}
      aide={aideDeLUnite(unite, cours.unites)}
      aCoteDe={props.rebelle === true ? unite : undefined}
      rebelle={props.rebelle}
      mecanisme={props.mecanisme}
    />
  );
}
