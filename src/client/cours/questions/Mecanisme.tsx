/*
 * « So funktioniert es » (lot N5) : le mécanisme derrière une notion, en une à trois listes d'étapes, de
 * l'idée à la théorie, puis les cartes qui en naissent. Il se lit une fois la réponse vue, à la place de
 * la question ou de la liste de la recherche : rien n'y est jugé, et rien n'entre au journal.
 */
import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { etagesDe } from '../../../domaine/contenu/explication-de-carte.js';
import type {
  EtageDExplication,
  EtapeDExplication,
  ExplicationDeCarte,
} from '../../../domaine/contenu/modele.js';
import { etatDe } from '../../../domaine/progression/etat.js';
import { useEtapeDHistorique } from '../../etape-dhistorique.js';
import { useTouches } from '../clavier.js';
import {
  assourdirLeCours,
  BarreDeReponse,
  focaliser,
  useQuestionPosee,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { DessinSeul } from '../DessinSchema.js';
import { type CleTexteCours, formater } from '../textes-cours.js';
import type { EtatDeCarte } from './QuestionCarte.js';
import { HorsEcran } from './Verdict.js';

const NOMS: Record<EtageDExplication, CleTexteCours> = {
  idee: 'mecanisme_idee',
  formule: 'mecanisme_formule',
  theorie: 'mecanisme_theorie',
};

/**
 * Le bouton qui ouvre l'explication. `terme` le distingue dans une liste, pour un lecteur d'écran ;
 * `repere` lui rend le focus au retour.
 */
export function OuvrirLeMecanisme(props: {
  ouvrir(): void;
  terme?: string;
  repere?: typeof focaliser;
}) {
  const { t } = useCours();
  return (
    <button type="button" class="ghost mecanisme-ouvrir" ref={props.repere} onClick={props.ouvrir}>
      {t.mecanisme_ouvrir}
      {props.terme !== undefined && <HorsEcran> {props.terme}</HorsEcran>}
    </button>
  );
}

/** Ce qui ouvre l'explication de la carte posée ; `undefined` si elle n'en a pas, ou avant la réponse. */
export interface GesteDuMecanisme {
  ouvrir(): void;
  /** On en revient : le bouton prend le focus, à la place de ce que la question focalise (N5-D11). */
  relu: boolean;
}

/**
 * La question d'une carte, ou son explication à sa place (N5-D10). La question est démontée tant que
 * l'explication est ouverte : ses touches ne jugent pas, et sa barre rend sa place. « Ouverte » est dans
 * l'état de la carte, que l'onglet garde, et ne vaut qu'une fois la réponse vue.
 */
export function QuestionOuMecanisme(props: {
  unite: UniteDeCarte;
  etat: EtatDeCarte;
  onEtat(etat: EtatDeCarte): void;
  children(geste: GesteDuMecanisme | undefined): ComponentChildren;
}) {
  const { unite, etat, onEtat, children } = props;
  const { explication } = unite;
  const { t } = useCours();
  const possible = explication !== undefined && (etat.retournee || etat.verdict !== null);
  const ouverte = possible && etat.mecanisme === 'ouvert';
  const fermer = useEtapeDHistorique(ouverte, () => {
    assourdirLeCours();
    onEtat({ ...etat, mecanisme: 'lu' });
  });
  if (explication !== undefined && ouverte) {
    return (
      <Mecanisme
        carte={unite.carte}
        explication={explication}
        retour={t.mecanisme_retour}
        fermer={fermer}
      />
    );
  }
  return (
    <>
      {children(
        possible
          ? {
              ouvrir: () => {
                assourdirLeCours();
                onEtat({ ...etat, mecanisme: 'ouvert' });
              },
              relu: etat.mecanisme === 'lu',
            }
          : undefined,
      )}
    </>
  );
}

/** L'écran de l'explication ; `retour` nomme ce que `fermer` retrouve. */
export function Mecanisme(props: {
  carte: string;
  explication: ExplicationDeCarte;
  retour: string;
  fermer(): void;
}) {
  const { carte, explication, retour, fermer } = props;
  const { cours, t } = useCours();
  useQuestionPosee();
  useTouches({ Escape: fermer }, true);
  const etages = useMemo(() => etagesDe(explication), [explication]);
  const [rang, setRang] = useState(0);
  const idTitre = useId();
  const titreDeLEtage = useRef<HTMLHeadingElement>(null);
  // Le titre de l'écran a le focus à l'ouverture, celui de l'étage quand on en change.
  const change = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `rang` n'est pas lu, c'est son changement qui mène au titre.
  useLayoutEffect(() => {
    if (!change.current) return;
    change.current = false;
    titreDeLEtage.current?.focus();
  }, [rang]);
  const aller = (suivant: number) => {
    if (suivant === rang) return;
    change.current = true;
    setRang(suivant);
  };
  const { etage, etapes } = etages[rang];
  const suivant = etages[rang + 1];
  const terme = cours.unites.find(({ id }) => id === carte)?.question;
  // Un lien vers une carte que le cours reçu n'a pas ne se montre pas (N5-D8).
  const aRetenir = (explication.retenir ?? []).flatMap((id) =>
    cours.unites.filter((unite) => unite.id === id && unite.sens === 'direct'),
  );
  return (
    <article class="mecanisme" aria-labelledby={idTitre}>
      <h2 id={idTitre} tabIndex={-1} ref={focaliser}>
        <span class="meta">{t.mecanisme_ouvrir}</span> {terme}
      </h2>
      {etages.length > 1 && (
        <fieldset class="accoles">
          <legend class="hors-ecran">{t.mecanisme_etages}</legend>
          {etages.map((celui, n) => (
            <button
              key={celui.etage}
              type="button"
              class="accole"
              aria-pressed={n === rang}
              onClick={() => aller(n)}
            >
              {t[NOMS[celui.etage]]}
            </button>
          ))}
        </fieldset>
      )}
      <h3 tabIndex={-1} ref={titreDeLEtage}>
        {t[NOMS[etage]]}
      </h3>
      {etapes.map((etape, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: les étapes d'un étage ne changent ni d'ordre ni de nombre.
        <Etape key={`${etage}-${n}`} etape={etape} />
      ))}
      {suivant !== undefined && (
        <button type="button" class="ghost" onClick={() => aller(rang + 1)}>
          {formater(t.mecanisme_suite, { etage: t[NOMS[suivant.etage]] })}
        </button>
      )}
      {aRetenir.length > 0 && <ARetenir cartes={aRetenir} />}
      <BarreDeReponse contenu="mecanisme">
        <button type="button" class="primary" onClick={fermer}>
          {retour}
        </button>
      </BarreDeReponse>
    </article>
  );
}

/** Une étape : son texte, et ce qui l'appuie, dans l'ordre où elle se lit. */
function Etape(props: { etape: EtapeDExplication }) {
  const { titre, texte, dessin, formule, symboles, calcul, tableau } = props.etape;
  return (
    <section class="etape-de-mecanisme">
      {titre !== undefined && <h4>{titre}</h4>}
      <p>{texte}</p>
      {dessin !== undefined && <DessinSeul dessin={dessin} nom={titre ?? texte} />}
      {formule !== undefined && <p class="formule">{formule}</p>}
      {symboles !== undefined && (
        <dl class="symboles">
          {symboles.map(({ signe, nom }) => (
            <div key={signe}>
              <dt>{signe}</dt>
              <dd>{nom}</dd>
            </div>
          ))}
        </dl>
      )}
      {calcul !== undefined && (
        <ol class="calcul">
          {calcul.map((ligne, n) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: deux pas d'un calcul peuvent s'écrire pareil, et leur ordre ne change pas.
            <li key={n}>{ligne}</li>
          ))}
        </ol>
      )}
      {tableau !== undefined && (
        <table class="tableau">
          <thead>
            <tr>
              {tableau.colonnes.map((colonne, n) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: une colonne tient à sa place.
                <th key={n} scope="col">
                  {colonne}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableau.lignes.map((ligne, n) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: une ligne tient à sa place.
              <tr key={n}>
                {ligne.map((valeur, m) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: une case tient à sa place.
                  <td key={m}>{valeur}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Les cartes nées de l'explication : le terme et ce qu'on en sait, puis la définition au toucher. */
function ARetenir(props: { cartes: readonly UniteDeCarte[] }) {
  const { t, etats } = useCours();
  return (
    <section class="a-retenir">
      <h3>{t.mecanisme_retenir}</h3>
      {props.cartes.map(({ id, question, reponse }) => {
        const { boite } = etatDe(etats, id);
        return (
          <details key={id}>
            <summary>
              {question}{' '}
              <span class="meta">
                {boite > 0 ? formater(t.cartes_boite, { n: boite }) : t.cartes_neuve}
              </span>
            </summary>
            <p>{reponse}</p>
          </details>
        );
      })}
    </section>
  );
}
