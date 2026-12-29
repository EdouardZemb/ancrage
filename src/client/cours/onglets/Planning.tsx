/*
 * « Lernplan » (M4, C-D2, C-D6), la vue du semestre d'un cours qui a un planning : le compte à
 * rebours avant l'examen, puis une ligne par étape, dans l'ordre du planning, avec son jour, son
 * état (à venir, ouverte, sûre), son avancement et, pour une étape dépassée, ses cartes neuves à
 * rattraper. Tout se dérive du manifeste, du journal et du jour : rien n'est gardé (invariant 5).
 *
 * L'écran s'ouvre sur l'étape en cours, et « Lernen » ouvre les cartes d'une étape (M13-D2). Une
 * étape déjà dépassée quand la personne a commencé ne chiffre pas son retard (M13-D3).
 *
 * Toute la ligne d'une étape à cartes ouvre (U2-D4) : par un signe à côté de son texte, ou, pour
 * l'étape en cours, par le seul bouton plein de l'écran (U2-D5). Le texte a la largeur de la ligne,
 * les pastilles dessous (U2-D8). Quand l'ouverture a fait défiler la page, l'étape en cours offre le
 * retour en haut (U2-D9).
 *
 * Un programme à paliers range ses étapes sous eux, repliés sauf celui en cours, et une étape montre ses
 * objectifs, à cocher (M26-D11, M26-D12).
 *
 * Au bas, un cours qui le permet offre de décaler ce qui vient (M26-D20).
 *
 * L'étape en cours porte `aria-current="step"` et « Jetzt ». L'état se dit en toutes lettres, pas
 * par la seule couleur. Ni pourcentage, ni rouge : rien n'est bloqué, et « Heute » reste
 * l'entrée de la séance. Les titres des étapes sont des textes du cours servi (invariant 3).
 */

import { type ComponentChildren, Fragment } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { EtapeDePlanning } from '../../../domaine/contenu/modele.js';
import { etatDe } from '../../../domaine/progression/etat.js';
import { unitesDuChoix } from '../../../domaine/seances/cartes.js';
import {
  type EtatDExamenDePalier,
  etatsDesExamens,
} from '../../../domaine/seances/examen-de-palier.js';
import { posablesDuCours } from '../../../domaine/seances/heute.js';
import { unitesDeLEtape } from '../../../domaine/seances/neuves.js';
import { type PalierDuProgramme, paliersDuProgramme } from '../../../domaine/seances/paliers.js';
import { joursAvantExamen } from '../../../domaine/seances/planning.js';
import {
  chapitreDeLEtape,
  type EtapeDuSemestre,
  etapesDuSemestre,
  modulesDesPosables,
} from '../../../domaine/seances/semestre.js';
import { Barre, ligneDExamen, Ouvrir } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { useOuvrirLesCartes } from '../ouvrir-les-cartes.js';
import { usePlanningDuCours } from '../planning-du-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';
import { DecalerLeProgramme } from './DecalerLeProgramme.js';
import { ARevoir, useOuvrirLExamen } from './ExamenDePalier.js';

/**
 * La classe de la pastille de chaque état : `unit` est le gris neutre, `frei` l'accent clair, `ok`
 * le vert.
 */
const CLASSE_D_ETAT = { 'a-venir': 'unit', ouverte: 'frei', sure: 'ok' } as const;

/**
 * Ramène la page en haut, où est la barre d'onglets, et donne le focus à l'onglet choisi : le
 * clavier repart de là (U2-D9). Le focus ne fait pas défiler : la page est déjà en haut.
 */
function retournerEnHaut(): void {
  window.scrollTo(0, 0);
  document
    .querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    ?.focus({ preventScroll: true });
}

const AUCUN_MODULE: ReadonlySet<string> = new Set();

/** Des morceaux séparés par « · » : la ligne se coupe entre deux, jamais dans l'un (U2-D12). */
function Morceaux(props: { morceaux: readonly string[] }) {
  return props.morceaux.map((morceau, i) => (
    <Fragment key={morceau}>
      {i > 0 && ' · '}
      <span class="morceau">{morceau}</span>
    </Fragment>
  ));
}

/** Les objectifs d'une étape, à cocher (M26-D12) : l'avis de la personne, sans effet sur rien d'autre. */
function Objectifs(props: { etape: EtapeDePlanning }) {
  const { titre, objectifs } = props.etape;
  const { t, objectifsAtteints, cocherObjectif } = useCours();
  // Ce qui est gardé au moment où l'appareil refuse, et non au geste : deux touchers se suivent.
  const gardes = useRef(objectifsAtteints);
  gardes.current = objectifsAtteints;
  if (objectifs === undefined) return null;
  return (
    <ul class="objectifs" aria-label={formater(t.planning_ziele, { etape: titre })}>
      {objectifs.map(({ id, texte }) => (
        <li key={id}>
          <label class="inline">
            <input
              type="checkbox"
              checked={objectifsAtteints.has(id)}
              onChange={async ({ currentTarget }) => {
                const voulu = currentTarget.checked;
                // L'appareil a refusé de ranger la coche : la case dit ce qui est gardé.
                if (!(await cocherObjectif(id, voulu)))
                  currentTarget.checked = gardes.current.has(id);
              }}
            />
            {texte}
          </label>
        </li>
      ))}
    </ul>
  );
}

function LigneDEtape(props: {
  etape: EtapeDuSemestre;
  rang: number;
  /** Les cartes d'avant l'arrivée ne viennent que si la personne rattrape aussi ce qui précède. */
  avantAuChoix: boolean;
  retourEnHaut: boolean;
}) {
  const { etape, rang, avantAuChoix, retourEnHaut } = props;
  const { cours, t, etats, preferences } = useCours();
  const ouvrirLesCartes = useOuvrirLesCartes();
  const chapitre = chapitreDeLEtape(cours, etape.etape, etats, preferences.cartes.sens);
  const libelles = {
    'a-venir': t.planning_a_venir,
    ouverte: t.planning_ouverte,
    sure: t.planning_sure,
  };
  const meta = [
    etape.etape.genre === 'revision' ? t.planning_revision : undefined,
    formater(t.planning_ab, { datum: formatsDuCours(cours.cours.langue).date(etape.ouverture) }),
    etape.total > 0
      ? formater(t.planning_sicher, { sures: etape.sures, total: etape.total })
      : undefined,
  ].filter((morceau) => morceau !== undefined);
  const lernen = formater(t.planning_lernen, { etape: etape.etape.titre });
  // Une étape à cartes s'ouvre par le signe à côté de son texte ; en cours, par son bouton plein.
  const signe = chapitre !== undefined && !etape.enCours;
  const plein = chapitre !== undefined && etape.enCours;
  return (
    // Sans signe à côté de lui, le texte prend toute la largeur de la ligne (`entiere`).
    <li class={signe ? 'chap' : 'chap entiere'} aria-current={etape.enCours ? 'step' : undefined}>
      <span class="num">{rang}</span>
      <span class="title">
        {etape.etape.titre}
        <br />
        <span class="meta">
          <Morceaux morceaux={meta} />
        </span>
        {etape.retard > 0 && (
          <>
            <br />
            <span class="meta">
              {etape.avantLArrivee
                ? formater(avantAuChoix ? t.planning_avant_cours : t.planning_avant, {
                    heute: t.onglet_heute,
                  })
                : etape.retard === 1
                  ? t.planning_retard_1
                  : formater(t.planning_retard_n, { n: etape.retard })}
            </span>
          </>
        )}
      </span>
      {signe && <Ouvrir nom={lernen} ouvrir={() => ouvrirLesCartes(chapitre)} />}
      <span class="etat">
        {etape.enCours && <span class="pill jetzt">{t.planning_jetzt}</span>}
        <span class={`pill ${CLASSE_D_ETAT[etape.etat]}`}>{libelles[etape.etat]}</span>
        {/* Les gestes de l'étape en cours, groupés : ils passent ensemble à la ligne. Le groupe
            n'est pas positionné : la zone du bouton plein se mesure à la ligne. */}
        {(plein || retourEnHaut) && (
          <span class="gestes">
            {plein && (
              <Ouvrir
                nom={lernen}
                mot={t.apercu_lernen}
                plein={true}
                ouvrir={() => ouvrirLesCartes(chapitre)}
              />
            )}
            {retourEnHaut && (
              <button
                type="button"
                class="ghost haut"
                aria-label={t.planning_nach_oben}
                onClick={retournerEnHaut}
              >
                <span aria-hidden="true">↑</span>
              </button>
            )}
          </span>
        )}
      </span>
      {etape.total > 0 && <Barre boites={etape.boites} total={etape.total} />}
      <Objectifs etape={etape.etape} />
    </li>
  );
}

/**
 * Un palier et ses étapes (M26-D11), repliés sauf celui en cours. Le repli que la personne a choisi se
 * garde tant que l'onglet est affiché ; au retour, l'étape en cours est de nouveau visible.
 */
function PalierDuPlan(props: {
  palier: PalierDuProgramme;
  examen: EtatDExamenDePalier | undefined;
  children: ComponentChildren;
}) {
  const { examen } = props;
  const { palier, etapes, ouvertes, objectifs, atteints, courant } = props.palier;
  const { cours, t } = useCours();
  const ouvrirLExamen = useOuvrirLExamen();
  const [choisi, choisir] = useState<boolean>();
  const ouvert = choisi ?? courant;
  const avancement = [
    formater(t.planning_palier_etapes, { n: ouvertes, total: etapes.length }),
    ...(objectifs === 0
      ? []
      : [formater(t.planning_palier_ziele, { n: atteints, total: objectifs })]),
    ...(examen === undefined
      ? []
      : [
          examen.verdict === 'valide'
            ? t.palier_examen_valide
            : examen.verdict === 'a-repasser'
              ? t.palier_examen_a_repasser
              : examen.ouvert
                ? t.palier_examen_ouvert
                : formater(t.palier_examen_ab, {
                    datum: formatsDuCours(cours.cours.langue).date(examen.ouverture),
                  }),
        ]),
  ];
  return (
    <details
      class="palier"
      open={ouvert}
      onToggle={({ currentTarget }) => {
        // L'écran qui l'ouvre lui-même passe aussi par ici : ce n'est pas un choix.
        if (currentTarget.open !== ouvert) choisir(currentTarget.open);
      }}
    >
      <summary>
        {palier.titre}
        <span class="meta">{palier.but}</span>
        <span class="meta">
          <Morceaux morceaux={avancement} />
        </span>
      </summary>
      <ol class="chapters" aria-label={palier.titre}>
        {props.children}
      </ol>
      {examen?.ouvert && (
        <div class="examen-de-palier">
          <ARevoir modules={examen.aRevoir} />
          <button type="button" class="ghost" onClick={() => ouvrirLExamen(examen.palier)}>
            {formater(t.palier_zur_pruefung, { palier: palier.titre })}
          </button>
        </div>
      )}
    </details>
  );
}

/**
 * Amène l'étape en cours au milieu de l'écran, à l'ouverture, si elle n'y est pas déjà en entier.
 * Par le défilement de la page, jamais par `scrollIntoView` ni `focus()` : le point de départ du
 * clavier ne bouge pas (comme la barre des onglets, R40). Sous l'encart des nouveautés, la page
 * reste en haut (U2-D3) : elle ne défile qu'une fois l'encart refermé. `defilee` dit que
 * l'ouverture a fait défiler la page : l'étape en cours offre alors le retour en haut (U2-D9).
 */
function useOuvertureSurLEtapeEnCours() {
  const liste = useRef<HTMLElement>(null);
  const { encartOuvert } = useCours();
  const [defilee, setDefilee] = useState(false);
  useLayoutEffect(() => {
    if (encartOuvert) return;
    const courante = liste.current?.querySelector('[aria-current="step"]');
    if (!courante) return;
    const { top, bottom, height } = courante.getBoundingClientRect();
    if (top >= 0 && bottom <= window.innerHeight) return;
    window.scrollTo(0, window.scrollY + top - (window.innerHeight - height) / 2);
    setDefilee(true);
  }, [encartOuvert]);
  return { liste, defilee };
}

export function Planning() {
  const { cours, t, etats, aujourdhui, preferences, evenements, objectifsAtteints } = useCours();
  const posables = useMemo(() => posablesDuCours(cours), [cours]);
  const modules = useMemo(() => modulesDesPosables(cours), [cours]);
  const { planning, depart, examen } = usePlanningDuCours();
  const { liste, defilee } = useOuvertureSurLEtapeEnCours();
  const sens = preferences.cartes.sens;
  const etapes = useMemo(
    () =>
      planning === undefined
        ? []
        : etapesDuSemestre(
            posables,
            modules,
            etats,
            { planning, depart, examen },
            aujourdhui,
            sens,
          ),
    [posables, modules, etats, planning, depart, examen, aujourdhui, sens],
  );
  // Au but « à jour », l'étape en cours passe seule, sauf si elle n'a pas de carte (M22-D2, M25-D1) :
  // les modules dont les cartes neuves attendent alors que la personne rattrape aussi le reste.
  const { but } = preferences.rythme;
  const auChoix = useMemo(() => {
    if (planning === undefined || but !== 'cours') return AUCUN_MODULE;
    const lu = { planning, depart, examen };
    const unites = unitesDuChoix(cours, 'tous', sens);
    const { deLEtape, autres } = unitesDeLEtape(unites, lu, aujourdhui);
    if (deLEtape.length === 0) return AUCUN_MODULE;
    const neuves = autres.filter(({ id }) => etatDe(etats, id).boite === 0);
    return new Set(neuves.map(({ module }) => module));
  }, [cours, etats, planning, depart, examen, aujourdhui, sens, but]);
  const examens = useMemo(
    () =>
      planning === undefined
        ? []
        : etatsDesExamens(cours, planning, depart, evenements, aujourdhui),
    [cours, planning, depart, evenements, aujourdhui],
  );
  if (planning === undefined) return null;
  const compte = ligneDExamen(joursAvantExamen(examen, aujourdhui), t);
  const valides = new Set(
    examens.flatMap(({ palier, verdict }) => (verdict === 'valide' ? [palier.id] : [])),
  );
  const paliers = paliersDuProgramme(planning, etapes, objectifsAtteints, valides, aujourdhui);
  const ligne = (etape: EtapeDuSemestre, rang: number) => (
    <LigneDEtape
      key={`${rang}-${etape.etape.titre}`}
      etape={etape}
      rang={rang}
      avantAuChoix={etape.etape.modules.some((module) => auChoix.has(module))}
      retourEnHaut={defilee && etape.enCours}
    />
  );
  return (
    <section ref={liste}>
      {compte !== null && <div class="controls">{compte}</div>}
      {paliers.length === 0 ? (
        <ol class="chapters" aria-label={t.onglet_planning}>
          {etapes.map((etape, place) => ligne(etape, place + 1))}
        </ol>
      ) : (
        paliers.map((palier) => (
          <PalierDuPlan
            key={palier.palier.id}
            palier={palier}
            examen={examens.find((examen) => examen.palier.id === palier.palier.id)}
          >
            {palier.etapes.map(({ etape, rang }) => ligne(etape, rang))}
          </PalierDuPlan>
        ))
      )}
      <DecalerLeProgramme />
    </section>
  );
}
