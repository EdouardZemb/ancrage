/*
 * La vue « Ergebnis » d'une fiche (F3, ancrage-donnees#175) : un écran de lecture seule qui montre, pour chaque
 * exercice, l'énoncé, la bonne réponse (« Lösung »), le verdict de la dernière réponse et le jour où
 * elle a été donnée, dans l'ordre du papier. Il se dérive du journal à chaque rendu : une réponse
 * donnée ailleurs (le Quiz, la Prüfung) y paraît aussitôt. Il n'écrit rien (ADR-0004, ADR-0007).
 * Le verdict se dit en texte ; la couleur de la pastille ne fait que le doubler.
 * Un trou garde ses « ___ » à l'œil, et se dit « Lücke n » au lecteur d'écran, comme dans le déroulé.
 * Il montre toujours l'explication de la bonne réponse, répondue ou non (lot M10).
 * Ouvert par « Abgeben » (ancrage#241), il reçoit ce qui vient d'être rendu, et le montre là où la
 * réponse n'est pas juste ; rien n'en est gardé, et une vue rouverte plus tard ne l'a plus.
 * La barre des étapes dit les fautes de chaque tâche et y mène ; la vue peut ne montrer que les
 * fautes ; « refaire les fautes » et « recommencer » sont en tête et en fin (U1, partie C). Une
 * réponse « je ne sais pas » qu'on vient de rendre se dit telle quelle, sans la couleur du faux.
 */
import { Fragment } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { MARQUE_DE_TROU, morceauxDePhrase } from '../../../domaine/contenu/feuille.js';
import type { Tache } from '../../../domaine/contenu/modele.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import {
  dernieresReponsesDatees,
  resultatsDeFeuille,
} from '../../../domaine/feuilles/deroulement.js';
import {
  type ElementExplique,
  explicationsDErgebnis,
} from '../../../domaine/feuilles/explications.js';
import {
  NE_SAIT_PAS,
  type SaisiesDeFiche,
  type ValeurSaisie,
} from '../../../domaine/feuilles/saisies.js';
import { jourDe } from '../../../domaine/journal/temps.js';
import { modulesDeLExamen } from '../../../domaine/seances/examen.js';
import { focaliser } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { Explication } from '../questions/Explication.js';
import { Signaler } from '../questions/Signaler.js';
import { type CleTexteCours, formater, formatsDuCours, phraseLue } from '../textes-cours.js';
import { LienDeTache } from './LienDeTache.js';

interface Ligne {
  id: string;
  enonce: string;
  loesung: string;
  /** L'explication qui suit une bonne réponse « Falsch », s'il y en a une. */
  korrektur?: string;
  /** L'élément qui peut porter des explications : une question, une phrase ou une paire. */
  element?: ElementExplique;
}

/** Les lignes d'une tâche, dans l'ordre du papier : l'énoncé et la bonne réponse de chaque élément. */
function lignesDeTache(tache: Tache, t: Record<CleTexteCours, string>): Ligne[] {
  switch (tache.genre) {
    case 'appariement':
      return tache.paires.map((p) => ({ id: p.id, enonce: p.terme, loesung: p.cible, element: p }));
    case 'classement':
      return tache.elements.map((e) => ({ id: e.id, enonce: e.terme, loesung: e.categorie }));
    case 'qcm':
      return tache.questions.map((q) => ({
        id: q.id,
        enonce: q.question,
        loesung: q.reponse,
        element: q,
      }));
    case 'vrai-faux':
      return tache.affirmations.map((a) => ({
        id: a.id,
        enonce: a.affirmation,
        loesung: a.vrai ? t.feuille_richtig : t.feuille_falsch,
        korrektur: a.correction,
      }));
    case 'trous':
      return tache.phrases.map((p) => ({
        id: p.id,
        enonce: p.texte,
        loesung: p.reponses.join(' · '),
        element: p,
      }));
    case 'orthographe':
      return tache.mots.map((m) => ({ id: m.id, enonce: m.fautif, loesung: m.reponse }));
    case 'ouverte':
      return tache.questions.map((q) => ({ id: q.id, enonce: q.question, loesung: q.reponse }));
    default: {
      const _exhaustif: never = tache;
      return [];
    }
  }
}

/** L'énoncé d'une ligne : chaque trou y porte un nom. Un énoncé sans trou est un seul morceau. */
function Enonce({ texte }: { texte: string }) {
  const { t } = useCours();
  return (
    <p class="enonce">
      {morceauxDePhrase(texte).map((morceau, rang) => (
        <Fragment key={rang}>
          {rang > 0 && (
            <span role="img" aria-label={formater(t.feuilles_luecke, { n: rang })}>
              {MARQUE_DE_TROU}
            </span>
          )}
          {morceau}
        </Fragment>
      ))}
    </p>
  );
}

/** Une saisie, telle que la personne l'a donnée. */
function saisieLue(valeur: ValeurSaisie, t: Record<CleTexteCours, string>): string {
  if (valeur === NE_SAIT_PAS) return t.feuilles_weiss_nicht;
  if (typeof valeur === 'boolean') return valeur ? t.feuille_richtig : t.feuille_falsch;
  return typeof valeur === 'string' ? valeur : valeur.join(' · ');
}

export function ErgebnisDeFeuille(props: {
  feuille: ModuleServiDe<'feuille'>;
  retour(): void;
  /** Les saisies de la fiche que la personne vient de rendre. */
  rendues?: SaisiesDeFiche['elements'];
  /** Juger ses réponses aux questions ouvertes, s'il en reste. */
  evaluer?: () => void;
  /** Refaire les éléments faux, s'il y en a. */
  refaire?: () => void;
  /** Recommencer la fiche entière. */
  recommencer?: () => void;
}) {
  const { feuille, retour, rendues, evaluer, refaire, recommencer } = props;
  const { cours, evenements, t } = useCours();
  const [seulementFautes, setSeulementFautes] = useState(false);
  const resultats = useMemo(
    () => resultatsDeFeuille(feuille, dernieresReponsesDatees(evenements)),
    [feuille, evenements],
  );
  const elements = resultats.flatMap((resultat) => resultat.elements);
  const hinweis =
    cours.chapitres.length === 0
      ? 'feuilles_ergebnis_hinweis_allein'
      : modulesDeLExamen(cours).includes('feuilles')
        ? 'feuilles_ergebnis_hinweis'
        : 'feuilles_ergebnis_hinweis_quiz';
  const justes = elements.filter(({ derniere }) => derniere?.juste === true).length;

  /** Les actions de la vue, en tête et en fin ; le focus va au retour de la tête. */
  const actions = (enTete: boolean) => (
    <div class="controls">
      <button type="button" class="ghost" ref={enTete ? focaliser : undefined} onClick={retour}>
        {t.feuilles_zurueck}
      </button>
      {refaire !== undefined && (
        <button type="button" class="ghost" onClick={refaire}>
          {t.feuilles_fehler}
        </button>
      )}
      {recommencer !== undefined && (
        <button type="button" class="ghost" onClick={recommencer}>
          {t.feuilles_neu_beginnen}
        </button>
      )}
    </div>
  );
  const fautesDe = (dernieres: (typeof resultats)[number]['elements']) =>
    dernieres.filter(({ derniere }) => derniere?.juste === false).length;
  const montrees = resultats.filter(
    ({ elements: dernieres }) => !seulementFautes || fautesDe(dernieres) > 0,
  );

  return (
    <section class="ergebnis">
      {actions(true)}
      <h2>{feuille.titre}</h2>
      <p class="meta">{formater(t.feuilles_score, { justes, total: elements.length })}</p>
      <p class="meta">{t[hinweis]}</p>
      {evaluer !== undefined && (
        <div class="controls">
          <button type="button" class="primary" onClick={evaluer}>
            {t.feuilles_offene_bewerten}
          </button>
        </div>
      )}
      <nav class="etapes" aria-label={t.feuilles_etapes}>
        {resultats.map(({ tache, elements: dernieres }, i) => {
          const fautes = fautesDe(dernieres);
          return (
            <button
              key={tache.id}
              type="button"
              class={fautes > 0 ? 'avec-fautes' : undefined}
              disabled={seulementFautes && fautes === 0}
              aria-label={`${formater(t.feuilles_aufgabe, { n: i + 1, total: resultats.length })}, ${formater(t.feuilles_ergebnis_fehler, { n: fautes })}`}
              onClick={() => document.getElementById(`ergebnis-${tache.id}`)?.focus()}
            >
              {i + 1}
              {fautes > 0 && <span class="fautes">{fautes}</span>}
            </button>
          );
        })}
      </nav>
      <label class="choix">
        <input
          type="checkbox"
          checked={seulementFautes}
          onChange={(e) => setSeulementFautes(e.currentTarget.checked)}
        />
        {t.feuilles_ergebnis_nur_fehler}
      </label>
      {seulementFautes && montrees.length === 0 && (
        <p class="meta">{t.feuilles_ergebnis_keine_fehler}</p>
      )}
      {montrees.map(({ partie, tache, elements: dernieres }) => {
        const idConsigne = `ergebnis-${tache.id}`;
        const derniere = new Map(dernieres.map((e) => [e.id, e.derniere]));
        const lignes = lignesDeTache(tache, t).filter(
          (ligne) => !seulementFautes || derniere.get(ligne.id)?.juste === false,
        );
        return (
          <div key={tache.id} class="tache">
            <span class="kind">{partie}</span>
            <p class="consigne" id={idConsigne} tabIndex={-1}>
              {tache.consigne}
            </p>
            <LienDeTache lien={tache.lien} />
            {tache.genre === 'ouverte' && <p class="meta">{t.feuilles_ergebnis_selbst}</p>}
            <ul class="resultats" aria-labelledby={idConsigne}>
              {lignes.map((ligne) => {
                const reponse = derniere.get(ligne.id) ?? null;
                const datum =
                  reponse === null
                    ? ''
                    : formatsDuCours(cours.cours.langue).date(jourDe(reponse.reponduA));
                return (
                  <li key={ligne.id} class="element">
                    <Enonce texte={ligne.enonce} />
                    <p class="loesung">
                      {formater(t.feuilles_ergebnis_loesung, { loesung: ligne.loesung })}
                    </p>
                    {reponse?.juste !== true && rendues?.[ligne.id] !== undefined && (
                      <p class="meta">
                        {formater(t.feuilles_deine_antwort, {
                          antwort: saisieLue(rendues[ligne.id].valeur, t),
                        })}
                      </p>
                    )}
                    {ligne.korrektur !== undefined && <p class="correction">{ligne.korrektur}</p>}
                    {ligne.element !== undefined && (
                      <Explication {...explicationsDErgebnis(ligne.element, reponse)} />
                    )}
                    {reponse === null ? (
                      <span class="pill offen">{t.feuilles_ergebnis_offen}</span>
                    ) : reponse.juste ? (
                      <span class="pill ok">
                        {formater(t.feuilles_ergebnis_richtig, { datum })}
                      </span>
                    ) : rendues?.[ligne.id]?.valeur === NE_SAIT_PAS ? (
                      <span class="pill offen">
                        {formater(t.feuilles_ergebnis_weiss_nicht, { datum })}
                      </span>
                    ) : (
                      <span class="pill ko">{formater(t.feuilles_ergebnis_falsch, { datum })}</span>
                    )}
                    <Signaler element={ligne.id} quoi={phraseLue(ligne.enonce, t)} />
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {actions(false)}
    </section>
  );
}
