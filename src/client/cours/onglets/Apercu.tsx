/*
 * « Übersicht », l'aperçu du cours, repris du prototype (`renderHome`, H:1712-1739) : quatre
 * chiffres, la série, un chapitre par module de cartes avec sa barre et « Lernen », la légende des
 * boîtes, puis les autres exercices du cours avec leur sous-titre (décision 19), les feuilles
 * comprises (F1-D12).
 *
 * Quand le cours range ses chapitres par manuel, il y a une section par manuel, dans l'ordre de
 * `manuels`, puis « Übungen » ; sinon « Kapitel » puis « Weitere Übungen » (A2-D5 à A2-D9).
 *
 * Dans un cours qui a un plan, les chapitres d'une section se rangent par étape, en groupes qui se
 * replient : celui de l'étape en cours est ouvert, et un groupe replié ne rend pas ses lignes
 * (U2-D6). Une première tuile dit cette étape (U2-D7), et la ligne du chapitre que le plan
 * ouvrirait pour elle porte le seul bouton plein de l'écran (U2-D5). Sans plan, rien de cela.
 *
 * Un chiffre, une ligne ou une section n'apparaît que si le cours a le module qu'elle décrit : un
 * cours sans mots n'a pas de « Wörter zerlegt », un cours sans examen pas de note.
 */
import { useMemo } from 'preact/hooks';
import type { EtapeDePlanning } from '../../../domaine/contenu/modele.js';
import { divisionsDuCours, numeroAffiche, titreNumerote } from '../../../domaine/cours/manuels.js';
import type { Chapitre, CoursPrepare, Onglet } from '../../../domaine/cours/prepare.js';
import { dernieresReponses, scoreDeFeuille } from '../../../domaine/feuilles/deroulement.js';
import { examensPasses, reponsesParJour, serie } from '../../../domaine/progression/etat.js';
import { reussis, statistiquesDeChapitre } from '../../../domaine/progression/statistiques.js';
import { unitesDuChoix } from '../../../domaine/seances/cartes.js';
import { duesDuJour, posablesDuCours, sansLesEcartes } from '../../../domaine/seances/heute.js';
import {
  type GroupeDEtape,
  groupeEnCours,
  rangementParEtape,
} from '../../../domaine/seances/planning.js';
import { chapitreDeLEtape } from '../../../domaine/seances/semestre.js';
import { textesAnnotes } from '../../../domaine/seances/textes.js';
import {
  Avancement,
  Barre,
  COULEUR_DES_BOITES,
  enGras,
  Morceaux,
  Ouvrir,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import {
  CLE_REBELLES_REPONDUS,
  ecartesDuMoment,
  type RebellesRepondus,
} from '../ecartes-du-jour.js';
import { VitessesDesSeries } from '../musique/VitessesDesSeries.js';
import { useOuvrirLesCartes } from '../ouvrir-les-cartes.js';
import { usePlanningDuCours } from '../planning-du-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';

/** La note quand aucun examen n'a été remis. */
const SANS_NOTE = '–';

/**
 * Les groupes ouverts ou repliés à la main : gardés le temps de l'écran du cours, comme les autres
 * états d'onglet (U2-D6). La clé d'un groupe est le rang de son étape dans le planning, que deux
 * étapes au même titre ne partagent pas ; celle de ce qu'aucune étape ne cite, l'`id` de sa section.
 * Une étape à cheval sur deux sections s'y ouvre et s'y replie d'un seul geste. Un groupe qui n'y
 * est pas suit le plan : ouvert s'il est celui de la dernière étape ouverte. L'écran du cours remet
 * cette mémoire à zéro quand le contenu change : un rang ne désigne pas une autre étape.
 */
type GroupesChoisis = Readonly<Record<string, boolean>>;
const CLE_GROUPES = 'apercu/groupes';

/** Ce que les sections lisent du plan : leurs groupes, ceux qui sont ouverts, le bouton plein. */
interface Rangement {
  /**
   * Des chapitres rangés par étape, ou `undefined` si le plan n'en cite aucun. Toutes les sections
   * passent par le même planning lu : l'étape d'un groupe se reconnaît de l'une à l'autre.
   */
  ranger(chapitres: readonly Chapitre[]): GroupeDEtape<Chapitre>[] | undefined;
  /** Le groupe est ouvert : à la main, ou d'office s'il est celui de la dernière étape ouverte. */
  estOuvert(groupe: GroupeDEtape<Chapitre>, section: string): boolean;
  basculer(groupe: GroupeDEtape<Chapitre>, section: string): void;
  /** Le chapitre que le plan ouvrirait pour cette étape : sa ligne porte le bouton plein (U2-D5). */
  suite: string | undefined;
}

/** Les questions des chapitres donnés, les deux sens comptés : la somme de leurs lignes. */
function questionsDe(cours: CoursPrepare, chapitres: readonly Chapitre[]) {
  return chapitres.flatMap(({ id }) => unitesDuChoix(cours, id, 'mix'));
}

function Chiffre(props: { valeur: string | number; sur?: number; libelle: string }) {
  return (
    <div class="stat">
      <b>
        {props.valeur}
        {props.sur !== undefined && <span class="muted sur"> / {props.sur}</span>}
      </b>
      <span>{props.libelle}</span>
    </div>
  );
}

/** Une ligne d'exercice : un module qui n'est pas un chapitre, et son geste d'ouverture. */
interface AutreExercice {
  onglet: Onglet;
  nom: string;
  sousTitre: string | undefined;
  faits: number;
  total: number;
  ouvrir: () => void;
}

/** Une section de l'écran : son intertitre, ses chapitres, puis ses lignes d'exercices. */
interface Section {
  id: string;
  titre: string;
  chapitres: Chapitre[];
  exercices: AutreExercice[];
}

function LigneDeChapitre(props: { chapitre: Chapitre; avecUnit: boolean; plein?: boolean }) {
  const { chapitre, avecUnit, plein = false } = props;
  const { cours, t, etats, aujourdhui } = useCours();
  const ouvrirLesCartes = useOuvrirLesCartes();
  const st = statistiquesDeChapitre(unitesDuChoix(cours, chapitre.id, 'mix'), etats, aujourdhui);
  return (
    <li class="chap">
      <span class="num">{titreNumerote(chapitre) ? null : numeroAffiche(chapitre)}</span>
      <span class="title">
        {chapitre.titre}
        {avecUnit && chapitre.unit !== undefined && (
          <>
            {' '}
            <span class="pill unit">{formater(t.apercu_unit, { n: chapitre.unit })}</span>
          </>
        )}
        <br />
        <span class="meta nombres">
          <Morceaux
            morceaux={formater(t.apercu_chapitre, {
              sures: st.sures,
              total: st.total,
              dues: st.dues,
              neues: st.boites[0],
            }).split(' · ')}
          />
        </span>
      </span>
      <Ouvrir nom={t.apercu_lernen} plein={plein} ouvrir={() => ouvrirLesCartes(chapitre.id)} />
      <Barre boites={st.boites} total={st.total} />
    </li>
  );
}

function LigneDExercice(props: { exercice: AutreExercice }) {
  const { exercice } = props;
  const { t } = useCours();
  return (
    <li class="chap">
      <span class="num" aria-hidden="true">
        ·
      </span>
      <span class="title">
        {exercice.nom}
        <br />
        <span class="meta nombres">
          {[exercice.sousTitre, `${exercice.faits}/${exercice.total}`]
            .filter((morceau) => morceau !== undefined && morceau !== '')
            .join(' · ')}
        </span>
      </span>
      <Ouvrir nom={t.apercu_ueben} ouvrir={exercice.ouvrir} />
      <Avancement faits={exercice.faits} total={exercice.total} />
    </li>
  );
}

/**
 * Les chapitres d'une étape dans une section : un en-tête qui les replie, avec le titre de l'étape
 * et le compte de ses lignes, les questions sûres sur leur total, écrit court comme celui d'une
 * ligne d'exercice ; puis ces lignes si le groupe est ouvert (U2-D6).
 */
function GroupeDeChapitres(props: {
  id: string;
  groupe: GroupeDEtape<Chapitre>;
  avecUnit: boolean;
  ouvert: boolean;
  basculer(): void;
  /** Le chapitre au bouton plein, s'il est de ce groupe. */
  suite: string | undefined;
}) {
  const { id, groupe, avecUnit, ouvert, basculer, suite } = props;
  const { cours, t, etats, aujourdhui } = useCours();
  const titre = groupe.etape?.titre ?? t.liste_autres;
  const { sures, total } = statistiquesDeChapitre(
    questionsDe(cours, groupe.elements),
    etats,
    aujourdhui,
  );
  return (
    <div class="groupe">
      <h3>
        <button
          type="button"
          class="entete"
          aria-expanded={ouvert}
          aria-controls={ouvert ? id : undefined}
          onClick={basculer}
        >
          <span class="title">{titre}</span>
          <span class="meta nombres">
            {sures}/{total}
          </span>
          {/* Ce que compte le chiffre, pour qui ne voit pas les lignes : hors de l'écran. */}
          <span class="hors-ecran"> {t.apercu_sures}</span>
        </button>
      </h3>
      {ouvert && (
        <ul class="chapters" id={id} aria-label={titre}>
          {groupe.elements.map((chapitre) => (
            <LigneDeChapitre
              key={chapitre.id}
              chapitre={chapitre}
              avecUnit={avecUnit}
              plein={chapitre.id === suite}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function SectionDeLApercu(props: { section: Section; avecUnit: boolean; rangement: Rangement }) {
  const { section, avecUnit, rangement } = props;
  // Par étape si le plan cite un chapitre de la section ; sinon à plat, comme sans plan (U2-D6).
  const groupes = rangement.ranger(section.chapitres);
  if (section.chapitres.length + section.exercices.length === 0) return null;
  const aPlat = groupes === undefined ? section.chapitres : [];
  return (
    <>
      <h2 id={section.id}>{section.titre}</h2>
      {groupes !== undefined && (
        // Un seul bloc pour les groupes : ils se suivent sans l'écart des blocs de l'écran.
        <div class="par-etape">
          {groupes.map((groupe, rang) => (
            <GroupeDeChapitres
              // Le rang : deux étapes peuvent porter le même titre.
              key={`${rang}-${groupe.etape?.titre ?? ''}`}
              id={`${section.id}-etape-${rang}`}
              groupe={groupe}
              avecUnit={avecUnit}
              ouvert={rangement.estOuvert(groupe, section.id)}
              basculer={() => rangement.basculer(groupe, section.id)}
              suite={rangement.suite}
            />
          ))}
        </div>
      )}
      {aPlat.length + section.exercices.length > 0 && (
        <ul class="chapters" aria-labelledby={section.id}>
          {aPlat.map((chapitre) => (
            <LigneDeChapitre key={chapitre.id} chapitre={chapitre} avecUnit={avecUnit} />
          ))}
          {section.exercices.map((exercice) => (
            <LigneDExercice key={exercice.onglet} exercice={exercice} />
          ))}
        </ul>
      )}
    </>
  );
}

function Legende() {
  const { t } = useCours();
  return (
    <div class="legend">
      <span>
        <i style={{ background: 'var(--box1)' }} />
        {t.apercu_legende_neu}
      </span>
      {[2, 3].map((boite) => (
        <span key={boite}>
          <i style={{ background: `var(${COULEUR_DES_BOITES[boite]})` }} />
          {formater(t.apercu_legende_fach, { n: boite })}
        </span>
      ))}
      {[4, 5].map((boite) => (
        <span key={boite}>
          <i style={{ background: `var(${COULEUR_DES_BOITES[boite]})` }} />
          {formater(t.apercu_legende_sicher, { n: boite })}
        </span>
      ))}
    </div>
  );
}

export function Apercu() {
  const {
    cours,
    t,
    evenements,
    etats,
    aujourdhui,
    joursLibres,
    preferences,
    changerPreferences,
    aller,
    ecartes: ecartesDuJournal,
    useEtatDOnglet,
  } = useCours();
  // Les rebelles que « Heute » ne pose plus aujourd'hui : ceux du journal, et ceux qu'il a notés.
  const [repondus] = useEtatDOnglet<RebellesRepondus>(CLE_REBELLES_REPONDUS, () => ({
    jour: aujourdhui,
    ids: [],
  }));
  const parJour = useMemo(() => reponsesParJour(evenements), [evenements]);
  const enChaine = serie(parJour, aujourdhui, joursLibres);
  const dernierExamen = useMemo(() => examensPasses(evenements).at(-1), [evenements]);
  const dernieres = useMemo(() => dernieresReponses(evenements), [evenements]);

  const tout = statistiquesDeChapitre(cours.unites, etats, aujourdhui);
  // « À revoir aujourd'hui » est le compte de « Heute » : tout ce que la séance peut poser (M2-P5),
  // sans les rebelles écartés pour aujourd'hui (M6). La ligne « fällig » d'un chapitre ne change pas :
  // Karteikarten pose encore ces cartes.
  const dues = useMemo(() => {
    const ecartes = ecartesDuMoment(ecartesDuJournal, repondus, aujourdhui);
    return duesDuJour(sansLesEcartes(posablesDuCours(cours), ecartes), etats, aujourdhui).length;
  }, [cours, etats, aujourdhui, ecartesDuJournal, repondus]);
  const { morphologie, textes, exercices, feuilles } = cours;

  // Le groupe ouvert d'office : celui de la dernière étape ouverte qui cite un chapitre du cours,
  // toutes sections confondues, même une fois le plan fini (U2-D6). Sa tuile compte tous ses
  // chapitres (U2-D7).
  const [choisis, choisir] = useEtatDOnglet<GroupesChoisis>(CLE_GROUPES, () => ({}));
  const { planning, depart } = usePlanningDuCours();
  const ranger = (chapitres: readonly Chapitre[]) =>
    rangementParEtape(planning, depart, aujourdhui, chapitres);
  const enCours = groupeEnCours(ranger(cours.chapitres) ?? []);
  const etapes: readonly EtapeDePlanning[] = planning?.etapes ?? [];
  const cleDe = ({ etape }: GroupeDEtape<Chapitre>, section: string): string =>
    etape === undefined ? section : String(etapes.indexOf(etape));
  const estOuvert = (groupe: GroupeDEtape<Chapitre>, section: string): boolean =>
    choisis[cleDe(groupe, section)] ??
    (groupe.etape !== undefined && groupe.etape === enCours?.etape);
  const rangement: Rangement = {
    ranger,
    estOuvert,
    basculer: (groupe, section) =>
      choisir({ ...choisis, [cleDe(groupe, section)]: !estOuvert(groupe, section) }),
    suite:
      enCours?.etape === undefined
        ? undefined
        : chapitreDeLEtape(cours, enCours.etape, etats, preferences.cartes.sens),
  };
  const deLEtape = statistiquesDeChapitre(
    questionsDe(cours, enCours?.elements ?? []),
    etats,
    aujourdhui,
  );

  /**
   * La ligne des schémas donnés. « Üben » choisit d'abord le premier schéma de la ligne si le
   * choix gardé n'en est pas un (A2-D9) ; avec tous les schémas du cours, le choix gardé en est
   * toujours un.
   */
  const ligneDeSchemas = (schemas: CoursPrepare['schemas']) => {
    const points = schemas.flatMap((schema) => schema.points.map(({ id }) => id));
    return {
      onglet: 'schemas',
      nom: t.onglet_schemas,
      sousTitre: schemas.map(({ titre }) => titre).join(' · '),
      faits: reussis(points, etats),
      total: points.length,
      ouvrir: () => {
        if (!schemas.some(({ id }) => id === preferences.schemas.schema)) {
          changerPreferences({
            ...preferences,
            schemas: { ...preferences.schemas, schema: schemas[0].id },
          });
        }
        aller('schemas');
      },
    } satisfies AutreExercice;
  };

  /** Les lignes d'exercices, à leur place d'aujourd'hui ; la ligne des schémas est donnée. */
  const lignesDExercices = (schemas: AutreExercice | undefined): AutreExercice[] => {
    const lignes: AutreExercice[] = [];
    const ajouter = (
      onglet: Onglet,
      bloc: { titre: string; description?: string },
      ids: string[],
    ) =>
      lignes.push({
        onglet,
        nom: bloc.titre,
        sousTitre: bloc.description,
        faits: reussis(ids, etats),
        total: ids.length,
        ouvrir: () => aller(onglet),
      });
    if (morphologie !== undefined) {
      ajouter(
        'mots',
        morphologie,
        morphologie.mots.map(({ id }) => id),
      );
    }
    if (schemas !== undefined) lignes.push(schemas);
    // Tous les groupes de textes sur une ligne : elle nomme les groupes s'il y en a plusieurs.
    if (textes.length > 0) {
      ajouter(
        'textes',
        textes.length === 1
          ? textes[0]
          : { titre: textes[0].titre, description: textes.map(({ titre }) => titre).join(' · ') },
        textesAnnotes(cours).map(({ texte }) => texte.id),
      );
    }
    if (exercices !== undefined) {
      ajouter(
        'exercices',
        exercices,
        exercices.familles.flatMap((famille) => famille.exercices.map(({ id }) => id)),
      );
    }
    // Toutes les feuilles sur une ligne (F1-D12), avec le score de leur onglet : la dernière
    // réponse de chaque élément fait foi (F1-D3, R15).
    if (feuilles.length > 0) {
      const scores = feuilles.map((feuille) => scoreDeFeuille(feuille, dernieres));
      lignes.push({
        onglet: 'feuilles',
        nom: t.onglet_feuilles,
        sousTitre:
          feuilles.length === 1
            ? t.apercu_feuille_une
            : formater(t.apercu_feuilles, { n: feuilles.length }),
        faits: scores.reduce((n, { justes }) => n + justes, 0),
        total: scores.reduce((n, { total }) => n + total, 0),
        ouvrir: () => aller('feuilles'),
      });
    }
    return lignes;
  };

  // Les divisions par manuel, ou `undefined` : l'écran d'aujourd'hui, « Kapitel » puis « Weitere
  // Übungen », sans étiquette de Unit (A2-D6, A2-D8). La dernière section est toujours celle des
  // exercices, vide ou non : la légende des boîtes vient juste avant elle (A2-D8).
  const divisions = divisionsDuCours(cours);
  const sections: Section[] =
    divisions === undefined
      ? [
          {
            id: 'apercu-chapitres',
            titre: t.apercu_chapitres,
            chapitres: cours.chapitres,
            exercices: [],
          },
          {
            id: 'apercu-weitere',
            titre: t.apercu_weitere,
            chapitres: [],
            exercices: lignesDExercices(
              cours.schemas.length > 0 ? ligneDeSchemas(cours.schemas) : undefined,
            ),
          },
        ]
      : divisions.map(({ manuel, chapitres, schemas }) => {
          const ligne = schemas.length > 0 ? ligneDeSchemas(schemas) : undefined;
          return manuel === undefined
            ? {
                id: 'apercu-uebungen',
                titre: t.division_uebungen,
                chapitres,
                exercices: lignesDExercices(ligne),
              }
            : {
                id: `apercu-manuel-${manuel.id}`,
                titre: manuel.titre,
                chapitres,
                exercices: ligne === undefined ? [] : [ligne],
              };
        });
  const derniere = sections.at(-1) as Section;
  // Les mots réussis font aussi l'un des quatre chiffres.
  const idsDesMots = morphologie?.mots.map(({ id }) => id) ?? [];

  return (
    <section>
      {enCours?.etape !== undefined && deLEtape.total > 0 && (
        // Avant la grille des chiffres du cours, et non dedans : elle a la largeur de l'écran.
        <div class="stat etape">
          <span class="de-l-etape">{enCours.etape.titre}</span>
          <b>
            {deLEtape.sures}
            <span class="muted sur"> / {deLEtape.total}</span>
          </b>
          <span>{t.apercu_sures_etape}</span>
        </div>
      )}
      <div class="stats">
        <Chiffre valeur={tout.sures} sur={tout.total} libelle={t.apercu_sures} />
        <Chiffre valeur={dues} libelle={t.apercu_dues} />
        {morphologie !== undefined && (
          <Chiffre
            valeur={reussis(idsDesMots, etats)}
            sur={idsDesMots.length}
            libelle={t.apercu_mots}
          />
        )}
        {cours.examen !== undefined && (
          <Chiffre
            valeur={
              dernierExamen === undefined
                ? SANS_NOTE
                : formatsDuCours(cours.cours.langue).note(dernierExamen.resultat.note)
            }
            libelle={dernierExamen === undefined ? t.apercu_aucun_examen : t.apercu_derniere_note}
          />
        )}
      </div>

      <VitessesDesSeries />

      <p class="muted">
        {cours.chapitres.length > 0 && (
          <>{enGras(t.apercu_deux_sens, { direct: t.sens_direct, inverse: t.sens_inverse })} </>
        )}
        {formater(enChaine === 1 ? t.apercu_serie_1 : t.apercu_serie, {
          serie: enChaine,
          aujourdhui: parJour.get(aujourdhui) ?? 0,
        })}
      </p>

      {sections.slice(0, -1).map((section) => (
        <SectionDeLApercu
          key={section.id}
          section={section}
          avecUnit={divisions !== undefined}
          rangement={rangement}
        />
      ))}
      {cours.chapitres.length > 0 && <Legende />}
      <SectionDeLApercu
        section={derniere}
        avecUnit={divisions !== undefined}
        rangement={rangement}
      />
    </section>
  );
}
