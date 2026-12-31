/*
 * « Fortschritt », la progression du cours, reprise du prototype (`renderStats`, H:2200-2216) sans
 * son « Neu anfangen » : le journal ne fait que grandir (invariant 5, décision 2), et rien ici ne le
 * remet à zéro. Dans l'ordre : ce qui est dû et les sept jours à venir (M20) ;
 * ce qu'on peut attendre de l'examen, et la charge jusque-là (M27, `VoirVenir`) ; les réponses des 14 derniers jours, avec le total, la série et ce
 * que chaque module a de réussi ; les 10 derniers examens, du plus récent au plus ancien, chacun avec ses
 * fautes à relire (M15) ; la liste
 * des éléments rebelles (M6, `ListeDesRebelles`).
 *
 * Avant la première réponse, une phrase tient lieu du graphique et des totaux, qui n'auraient que des
 * zéros. Un module que le cours n'a pas n'a pas de total. Les examens ne sont filtrés par aucune unité :
 * ils comptent tous, même si le module qui les a posés n'est plus dans le cours.
 */
import { useMemo } from 'preact/hooks';
import { ajouterJours } from '../../../domaine/journal/temps.js';
import { reponsesParJour, serie } from '../../../domaine/progression/etat.js';
import { examensRelus } from '../../../domaine/progression/fautes-d-examen.js';
import { reussis } from '../../../domaine/progression/statistiques.js';
import { duesDuJour, posablesDuCours, sansLesEcartes } from '../../../domaine/seances/heute.js';
import { textesAnnotes } from '../../../domaine/seances/textes.js';
import { useCours } from '../contexte-cours.js';
import { useNeuvesDuCours, usePortionDuCours } from '../portion-du-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';
import { CeQuiVient } from './CeQuiVient.js';
import { FautesDExamen } from './FautesDExamen.js';
import { ListeDesRebelles } from './ListeDesRebelles.js';
import { VoirVenir } from './VoirVenir.js';

const JOURS_AFFICHES = 14;
const EXAMENS_AFFICHES = 10;
/** Un jour avec des réponses reste lisible : sa barre fait au moins 6 % de la hauteur (H:2204). */
const HAUTEUR_MIN = 6;
/** Un jour sans réponse est un trait de 2 % (H:2204). */
const HAUTEUR_VIDE = 2;

/**
 * La couleur d'une note : verte à partir de la note suffisante (H:2210), rouge dessous. Sans module
 * d'examen dans le cours, le seuil est inconnu : la note n'est ni l'un ni l'autre.
 */
function couleurDeLaNote(note: number, suffisante: number | undefined): string {
  if (suffisante === undefined) return 'var(--muted)';
  return note >= suffisante ? 'var(--good)' : 'var(--bad)';
}

export function Progression() {
  const { cours, t, evenements, etats, aujourdhui, ecartes, joursLibres } = useCours();
  const f = formatsDuCours(cours.cours.langue);
  const parJour = useMemo(() => reponsesParJour(evenements), [evenements]);
  const examens = useMemo(
    () => examensRelus(evenements).slice(-EXAMENS_AFFICHES).reverse(),
    [evenements],
  );

  const toutesLesDues = useMemo(
    () => duesDuJour(posablesDuCours(cours), etats, aujourdhui),
    [cours, etats, aujourdhui],
  );
  // Un rebelle déjà répondu aujourd'hui ne se repose plus aujourd'hui : il est pour demain.
  const dues = sansLesEcartes(toutesLesDues, ecartes);
  const { jours: actifs, portion, gardees, capacite } = usePortionDuCours();
  const posables = useMemo(() => sansLesEcartes(posablesDuCours(cours), ecartes), [cours, ecartes]);
  const { candidates, quota } = useNeuvesDuCours(
    posables,
    capacite,
    portion !== undefined && dues.length > 0 ? gardees : undefined,
  );
  const prevues = useMemo(() => candidates.slice(0, quota), [candidates, quota]);
  const horsPortion = portion === undefined ? 0 : dues.filter(({ id }) => !portion.has(id)).length;
  // Un jour libre (M24), la prévision n'attend rien : tout ce qui est dû passe aux jours suivants.
  const reste = joursLibres(aujourdhui)
    ? toutesLesDues.length
    : horsPortion + toutesLesDues.length - dues.length;

  const jours = Array.from({ length: JOURS_AFFICHES }, (_, i) =>
    ajouterJours(aujourdhui, i + 1 - JOURS_AFFICHES),
  );
  const maximum = Math.max(1, ...jours.map((jour) => parJour.get(jour) ?? 0));
  const reponses = [...parJour.values()].reduce((somme, n) => somme + n, 0);

  // Le total de chaque module que le cours a, dans l'ordre du prototype (H:2209).
  const { morphologie, schemas, textes, exercices, examen } = cours;
  const enChaine = serie(parJour, aujourdhui, joursLibres);
  const totaux = [
    formater(t.progression_antworten, { n: reponses }),
    enChaine === 1 ? t.progression_serie_1 : formater(t.progression_serie, { n: enChaine }),
  ];
  const modules: [ids: string[] | undefined, libelle: string, module?: string][] = [
    [morphologie?.mots.map(({ id }) => id), t.progression_mots, morphologie?.titre],
    [
      schemas.length > 0
        ? schemas.flatMap((schema) => schema.points.map(({ id }) => id))
        : undefined,
      t.progression_schemas,
    ],
    [
      textes.length > 0 ? textesAnnotes(cours).map(({ texte }) => texte.id) : undefined,
      t.progression_textes,
      textes[0]?.titre,
    ],
    [
      exercices?.familles.flatMap((famille) => famille.exercices.map(({ id }) => id)),
      t.progression_exercices,
      exercices?.titre,
    ],
  ];
  for (const [ids, libelle, module = ''] of modules) {
    if (ids !== undefined) {
      // Chaque phrase cite le titre de son propre module, celui du contenu (P1-D5).
      totaux.push(formater(libelle, { module, n: reussis(ids, etats), total: ids.length }));
    }
  }

  return (
    <section>
      <p>{formater(t.progression_dues, { n: dues.length })}</p>
      <CeQuiVient jours={actifs} reste={reste} prevues={prevues} titre="h2" />
      <VoirVenir jours={actifs} neuves={prevues.length} dues={dues.length - horsPortion} />
      <h2>{t.progression_jours}</h2>
      {reponses === 0 ? (
        <p class="muted">{formater(t.progression_aucune_reponse, { onglet: t.onglet_heute })}</p>
      ) : (
        <>
          <div>
            <div class="days">
              {jours.map((jour) => {
                const n = parJour.get(jour) ?? 0;
                const titre = formater(t.progression_jour, { jour: f.date(jour), n });
                return (
                  <div
                    key={jour}
                    role="img"
                    aria-label={titre}
                    title={titre}
                    class={n > 0 ? '' : 'zero'}
                    style={{
                      height: `${n > 0 ? Math.max(HAUTEUR_MIN, (n / maximum) * 100) : HAUTEUR_VIDE}%`,
                    }}
                  />
                );
              })}
            </div>
            <div class="dayl" aria-hidden="true">
              {jours.map((jour) => (
                <span key={jour}>{Number(jour.slice(8))}</span>
              ))}
            </div>
          </div>
          <ul class="muted totaux">
            {totaux.map((total) => (
              <li key={total}>{total}</li>
            ))}
          </ul>
        </>
      )}

      {(examen !== undefined || examens.length > 0) && (
        <>
          <h2>{t.progression_examens}</h2>
          {examens.length > 0 ? (
            <div class="table">
              {examens.map((examenPasse, i) => {
                const { jour, resultat } = examenPasse;
                return (
                  <div key={`${i}|${jour}`}>
                    <b>{f.date(jour)}</b>
                    <span>
                      {formater(t.progression_examen, {
                        points: resultat.points,
                        questions: resultat.questions,
                        chapitres: resultat.chapitres,
                        minutes: resultat.minutes,
                      })}
                    </span>
                    <em style={{ color: couleurDeLaNote(resultat.note, examen?.noteSuffisante) }}>
                      {formater(t.progression_note, { note: f.note(resultat.note) })}
                    </em>
                    <FautesDExamen examen={examenPasse} />
                  </div>
                );
              })}
            </div>
          ) : (
            <p class="muted">
              {formater(t.progression_aucun_examen, { onglet: examen?.titre ?? '' })}
            </p>
          )}
        </>
      )}

      <ListeDesRebelles />
    </section>
  );
}
