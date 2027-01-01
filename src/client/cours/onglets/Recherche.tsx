/*
 * « Suchen » (M14) : chercher une carte par son terme ou par sa définition, au fil de la frappe. Un
 * résultat dit le terme, la définition, l'aide de la carte, son chapitre et son étape. En lecture
 * seule : ni journal, ni réseau (M14-D6). La saisie est gardée tant que l'écran du cours est ouvert,
 * avec le nombre de résultats montrés (U5-D4). Un résultat ouvre sa carte dans Karteikarten (U5-D3).
 */
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import {
  indexerPourRecherche,
  LETTRES_MINIMALES,
  rechercher,
} from '../../../domaine/cartes/recherche.js';
import { aideDeLUnite, estTiree, type UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { nomDuChapitre } from '../../../domaine/cours/manuels.js';
import type { CoursPrepare } from '../../../domaine/cours/prepare.js';
import { planningDuCours } from '../../../domaine/seances/planning.js';
import { useEtapeDHistorique } from '../../etape-dhistorique.js';
import { assourdirLeCours, Ouvrir } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { useOuvrirLaCarte } from '../ouvrir-les-cartes.js';
import { AideDeLElement } from '../questions/AideEtMarque.js';
import { Mecanisme, OuvrirLeMecanisme } from '../questions/Mecanisme.js';
import { SANS_CORRECTION } from '../sans-correction.js';
import { formater } from '../textes-cours.js';

/** Le nombre de résultats montrés d'abord (M14-D4), et à chaque demande de la suite (U5-D4). */
const LIMITE = 30;

/** Le nombre de résultats montrés, gardé avec la saisie : une sous-clé de la sienne. */
const CLE_MONTRES = 'recherche/montres';

/** L'explication lue à la place de la liste, gardée de même (lot N5). */
const CLE_MECANISME = 'recherche/mecanisme';

/** Une explication ouverte depuis un résultat, ou dont on revient, et où était la page. */
interface ExplicationLue {
  carte: string;
  defilement: number;
  ouverte: boolean;
}

/** Où se trouve chaque module de cartes : son chapitre, et la première étape qui le nomme. */
function lieuxDesModules(cours: CoursPrepare): ReadonlyMap<string, string> {
  const etapes = planningDuCours(cours.cours)?.etapes ?? [];
  return new Map(
    cours.chapitres.map((chapitre) => {
      const etape = etapes.find(({ modules }) => modules.includes(chapitre.id));
      const nom = nomDuChapitre(chapitre);
      if (etape === undefined) return [chapitre.id, nom];
      // Le nom d'un chapitre peut finir par ce qui ouvre le titre de son étape (« … · Unit 2 », puis
      // « Unit 2 – … ») : ce morceau ne s'écrit qu'une fois (U1, partie C).
      const morceaux = nom.split(' · ');
      const dernier = morceaux.at(-1) as string;
      const debut = etape.titre.startsWith(dernier) ? morceaux.slice(0, -1) : morceaux;
      return [chapitre.id, [...debut, etape.titre].join(' · ')];
    }),
  );
}

/** Les autres écritures du terme ; le recto, souvent repris parmi elles, ne se redit pas. */
function AutresEcritures(props: { unite: UniteDeCarte }) {
  const { question, autresTermes = [] } = props.unite;
  const autres = autresTermes.filter((terme) => terme !== question);
  return autres.length === 0 ? null : <span class="meta">{autres.join(' · ')}</span>;
}

export function Recherche() {
  const { cours, t, useEtatDOnglet, encartOuvert } = useCours();
  const [saisie, setSaisie] = useEtatDOnglet('recherche', () => '');
  const [montres, setMontres] = useEtatDOnglet(CLE_MONTRES, () => LIMITE);
  const ouvrirLaCarte = useOuvrirLaCarte();
  const champ = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  // Le rang du premier résultat que « en montrer plus » vient d'ajouter : il prend le focus, que
  // le bouton emporterait en disparaissant avec les derniers résultats.
  const ajouteDepuis = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    const rang = ajouteDepuis.current;
    ajouteDepuis.current = undefined;
    if (rang !== undefined) (liste.current?.children[rang] as HTMLElement | undefined)?.focus();
  });
  // L'explication d'un résultat (N5-D9) prend la place de la liste. Au retour, la page retrouve son
  // défilement, et le bouton du résultat le focus. Lue, elle retient encore la mise à jour, que la
  // fermeture, une navigation, appliquerait : la recherche serait perdue (N5-D11).
  const [lue, setLue] = useEtatDOnglet<ExplicationLue | null>(
    CLE_MECANISME,
    () => null,
    (explication) => explication !== null,
  );
  const explication = lue?.ouverte
    ? cours.unites.find(({ id }) => id === lue.carte)?.explication
    : undefined;
  const revient = useRef(false);
  const lire = (carte: string) => {
    assourdirLeCours();
    setLue({ carte, defilement: window.scrollY, ouverte: true });
  };
  const fermer = useEtapeDHistorique(
    explication !== undefined,
    () => {
      if (lue === null) return;
      revient.current = true;
      assourdirLeCours();
      setLue({ ...lue, ouverte: false });
    },
    { gererLeDefilement: true },
  );
  // Le clavier s'ouvre avec l'écran, sauf au retour sur des résultats, qu'il cacherait, et sous
  // l'encart des nouveautés, que le défilement jusqu'au champ ôterait de la vue (U2-D3) : il
  // s'ouvre alors quand l'encart se referme.
  useLayoutEffect(() => {
    if (!encartOuvert && champ.current?.value === '') champ.current.focus();
  }, [encartOuvert]);

  const index = useMemo(() => indexerPourRecherche(cours.unites), [cours]);
  const lieux = useMemo(() => lieuxDesModules(cours), [cours]);
  const { assezLongue, unites, reste } = useMemo(
    () => rechercher(index, saisie, montres),
    [index, saisie, montres],
  );
  useLayoutEffect(() => {
    if (!revient.current || lue === null || lue.ouverte) return;
    revient.current = false;
    const rang = unites.findIndex(({ id }) => id === lue.carte);
    window.scrollTo(0, lue.defilement);
    liste.current?.children[rang]
      ?.querySelector<HTMLElement>('.mecanisme-ouvrir')
      ?.focus({ preventScroll: true });
  });
  const total = unites.length + reste;
  const bilan = !assezLongue
    ? formater(t.recherche_consigne, { n: LETTRES_MINIMALES })
    : total === 0
      ? t.recherche_aucun
      : total === 1
        ? t.recherche_une
        : formater(t.recherche_n, { n: total });

  if (lue !== null && explication !== undefined) {
    return (
      <Mecanisme
        carte={lue.carte}
        explication={explication}
        retour={t.mecanisme_retour_recherche}
        fermer={fermer}
      />
    );
  }

  return (
    <div class="recherche">
      <h2>{t.recherche_titre}</h2>
      <search>
        <form
          class="typed"
          onSubmit={(evenement) => {
            // La recherche est déjà faite : « Entrée » ferme le clavier, qui cache les résultats.
            evenement.preventDefault();
            champ.current?.blur();
          }}
        >
          <label for="recherche-champ">{t.recherche_champ}</label>
          <input
            ref={champ}
            id="recherche-champ"
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            autocapitalize="off"
            {...SANS_CORRECTION}
            value={saisie}
            onInput={(evenement) => {
              // Une autre recherche repart de trente résultats, et de rien de lu.
              setSaisie(evenement.currentTarget.value);
              setMontres(LIMITE);
              setLue(null);
            }}
          />
        </form>
      </search>
      <p class="muted" role="status">
        {bilan}
      </p>
      {unites.length > 0 && (
        <ul class="rebelles" ref={liste}>
          {unites.map((unite) => (
            <li key={unite.id} tabIndex={-1}>
              <div class="corps">
                <div class="ligne">
                  <b>{unite.question}</b>
                  <span>{unite.reponse}</span>
                </div>
                <AutresEcritures unite={unite} />
                <AideDeLElement aide={aideDeLUnite(unite, cours.unites)} />
                <span class="meta">{lieux.get(unite.module)}</span>
                {unite.explication !== undefined && (
                  <OuvrirLeMecanisme terme={unite.question} ouvrir={() => lire(unite.id)} />
                )}
              </div>
              {/* Une carte tirée ne se feuillette pas (MU2-D8). */}
              {!estTiree(unite) && (
                <Ouvrir nom={t.apercu_lernen} ouvrir={() => ouvrirLaCarte(unite)} />
              )}
            </li>
          ))}
        </ul>
      )}
      {reste > 0 && (
        <>
          <p class="muted">{formater(t.recherche_reste, { n: reste })}</p>
          <button
            type="button"
            class="ghost"
            onClick={() => {
              ajouteDepuis.current = unites.length;
              setMontres(montres + LIMITE);
            }}
          >
            {formater(t.recherche_plus, { n: Math.min(reste, LIMITE) })}
          </button>
        </>
      )}
    </div>
  );
}
