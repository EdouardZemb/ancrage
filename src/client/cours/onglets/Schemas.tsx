/*
 * « Schemata » (`renderAnat`, H:2072-2110, et les touches de H:2248-2249) : les points d'un schéma
 * à nommer (« Benennen », quatre noms au choix), à toucher (« Zeigen ») ou à étudier (« Lernansicht »,
 * sans question ni journal).
 *
 * Chaque réponse est journalisée sur le point demandé. La série (le score) et la question en cours
 * vivent dans l'écran du cours (`useEtatDOnglet`) : un détour par un autre onglet les retrouve. Elle
 * recommence au changement de schéma ou d'exercice. Un schéma sans point n'a rien à demander :
 * l'onglet le dit, et ne plante pas.
 *
 * Dix points neufs au plus entrent chaque jour dans les révisions (lot M31) : l'écran dit combien sont
 * entrés, et combien attendent leur tour.
 */

import { useMemo } from 'preact/hooks';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import { reussis } from '../../../domaine/progression/statistiques.js';
import { POINTS_NEUFS_PAR_JOUR, pointsDuJour } from '../../../domaine/seances/points-etales.js';
import { tacheDeSchema } from '../../../domaine/seances/schemas.js';
import { Morceaux, OptionsParEtape } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { DessinSchema } from '../DessinSchema.js';
import { entreesDuCours } from '../points-du-cours.js';
import type { Preferences } from '../preferences.js';
import { QuestionDeSchema, type TacheDeSchema } from '../questions/QuestionDeSchema.js';
import { serieCommencee } from '../seances-en-cours.js';
import { formater } from '../textes-cours.js';

type Mode = Preferences['schemas']['mode'];

/** `tache` est `null` en « Lernansicht », ou quand le schéma n'a aucun point. */
interface Serie {
  cle: string;
  faites: number;
  justes: number;
  tache: TacheDeSchema | null;
}

export function Schemas() {
  const { cours, preferences } = useCours();
  // Un schéma que le cours n'a plus (une préférence ancienne) laisse le premier.
  const schema =
    cours.schemas.find(({ id }) => id === preferences.schemas.schema) ?? cours.schemas[0];
  return schema === undefined ? null : <SchemaChoisi schema={schema} />;
}

function SchemaChoisi(props: { schema: ModuleServiDe<'schema'> }) {
  const { schema } = props;
  const {
    cours,
    t,
    etats,
    evenements,
    aujourdhui,
    enregistrer,
    preferences,
    changerPreferences,
    hasard,
    useEtatDOnglet,
    rebelles,
  } = useCours();
  const { mode } = preferences.schemas;
  const { points } = schema;
  const cle = `${schema.id}|${mode}`;

  const tirer = (): TacheDeSchema | null =>
    mode === 'lernen' || points.length === 0
      ? null
      : { ...tacheDeSchema(schema, etats, hasard), choisi: null };
  const demarrer = (): Serie => ({ cle, faites: 0, justes: 0, tache: tirer() });
  const [courante, setCourante] = useEtatDOnglet<Serie>('schemas', demarrer, serieCommencee);
  // Un autre schéma ou un autre exercice : on recommence.
  let serie = courante;
  if (courante.cle !== cle) serie = demarrer();
  if (serie !== courante) setCourante(serie);

  const { tache } = serie;

  const choisir = (suite: Partial<Preferences['schemas']>) =>
    changerPreferences({ ...preferences, schemas: { ...preferences.schemas, ...suite } });

  const repondre = (j: number, mode: ModeDeReponse) => {
    if (tache === null || tache.choisi !== null) return;
    const juste = j === tache.cible;
    setCourante({
      ...serie,
      faites: serie.faites + 1,
      justes: serie.justes + (juste ? 1 : 0),
      tache: { ...tache, choisi: j },
    });
    void enregistrer(points[tache.cible].id, juste, mode);
  };

  const neufs = useMemo(
    () => pointsDuJour(entreesDuCours(cours, evenements), aujourdhui),
    [cours, evenements, aujourdhui],
  );
  const acquis = formater(t.schemas_gekonnt, {
    n: reussis(
      points.map(({ id }) => id),
      etats,
    ),
    total: points.length,
  });

  return (
    <section>
      <div class="controls">
        <select
          aria-label={t.schemas_choix}
          value={schema.id}
          onChange={(e) => choisir({ schema: e.currentTarget.value })}
        >
          <OptionsParEtape
            elements={cours.schemas}
            nom={(chacun) => chacun.titre}
            su={(chacun) =>
              chacun.points.length > 0 &&
              reussis(
                chacun.points.map(({ id }) => id),
                etats,
              ) === chacun.points.length
            }
          />
        </select>
        <select
          aria-label={t.choix_exercice}
          value={mode}
          onChange={(e) => choisir({ mode: e.currentTarget.value as Mode })}
        >
          <option value="benennen">{t.schemas_benennen}</option>
          <option value="zeigen">{t.schemas_zeigen}</option>
          <option value="lernen">{t.schemas_lernansicht}</option>
        </select>
        <span class="progressline">
          <Morceaux
            morceaux={[
              ...(mode !== 'lernen'
                ? [formater(t.serie_resultat, { justes: serie.justes, faites: serie.faites })]
                : []),
              acquis,
            ]}
          />
        </span>
      </div>
      <p class="muted" style={{ fontSize: '.88rem' }}>
        {schema.note}
      </p>
      {mode !== 'lernen' && neufs.entres > 0 && (
        <p class="muted" role="status">
          {formater(t.schemas_heute_neu, { n: neufs.entres, max: POINTS_NEUFS_PAR_JOUR })}
          {neufs.enAttente > 0 &&
            ` ${neufs.enAttente === 1 ? t.schemas_spaeter_1 : formater(t.schemas_spaeter, { n: neufs.enAttente })}`}
        </p>
      )}

      {mode === 'lernen' ? (
        <div class="study">
          <DessinSchema schema={schema} />
          <ol>
            {points.map((point) => (
              <li key={point.id}>
                <b>{point.terme}</b> – {point.sens}
              </li>
            ))}
          </ol>
        </div>
      ) : tache === null ? (
        <p class="muted">{t.onglet_vide}</p>
      ) : (
        <QuestionDeSchema
          schema={schema}
          mode={mode}
          tache={tache}
          rebelle={rebelles.has(schema.points[tache.cible].id)}
          repondre={repondre}
          suivante={() => setCourante({ ...serie, tache: tirer() })}
        />
      )}
    </section>
  );
}
