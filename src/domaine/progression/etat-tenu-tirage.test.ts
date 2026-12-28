import { expect, it } from 'vitest';
import type { ReglagesLeitner } from '../contenu/modele.js';
import { annulationDeTest, reponseDeTest, reponseHauteDeTest } from '../evenements.fixture.js';
import { entier, hasardDeterministe, melanger } from '../hasard.js';
import { type Evenement, type EvenementDuJournal, estPretest } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import { journalDesRevisions, journalSansDoublon } from './etat.js';
import { apresNouveaux, type EtatTenu, etatTenu } from './etat-tenu.js';
import { journalInvente } from './journal-invente.js';
import { chapitreTire, cransTires, journalTire } from './journal-tire.fixture.js';
import { type Rejeu, rejeuDe } from './ordonnanceur.js';
import { fautesDuJournal } from './rebelles.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts`.
 *
 * Écarté de la mutation (`vitest.mutation.config.ts`, M11-D6) : il rejoue des journaux entiers à
 * travers les fichiers mutés, et chaque mutant le relancerait. Il reste dans `pnpm test` et en CI.
 * Données factices, écrites à la main (invariant 7).
 */

const LEITNER: ReglagesLeitner = { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 15 };
const LEITNER_SEUL = rejeuDe({ leitner: LEITNER, cransDe: cransTires });
const FSRS_TIRE = rejeuDe({
  leitner: LEITNER,
  memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-03-20' },
  cransDe: cransTires,
});
const PAR_CHAPITRE_TIRE = rejeuDe({
  leitner: LEITNER,
  memoire: { algorithme: 'par-chapitre', retention: 0.9, examen: '2026-03-20', chapitres: ['ch'] },
  chapitreDe: chapitreTire,
  cransDe: cransTires,
});
const REJEUX: [string, Rejeu][] = [
  ['Leitner', LEITNER_SEUL],
  ['FSRS', FSRS_TIRE],
  ['par chapitre', PAR_CHAPITRE_TIRE],
];
const GRAINES = [1, 2, 3, 4];

const cles = (carte: ReadonlyMap<string, unknown>): string[] => [...carte.keys()];
const instantDe = (e: Evenement): number => Date.parse(e.repondu_a);
const reponsesHorsPretest = (lot: readonly Evenement[]): Evenement[] =>
  lot.filter((e) => e.type === 'reponse' && !estPretest(e));

/** Les réponses hors pré-test de `evenements`, par unité, dans l'ordre du journal. */
function reponsesParUnite(evenements: readonly Evenement[]): Map<string, Evenement[]> {
  const parUnite = new Map<string, Evenement[]>();
  for (const e of reponsesHorsPretest(journalDesRevisions(evenements))) {
    parUnite.set(e.unite, [...(parUnite.get(e.unite) ?? []), e]);
  }
  return parUnite;
}

/**
 * Un second modèle d'arrivée (ancrage#11) : les mêmes événements, doublons compris, dans un ordre tiré
 * au hasard, en lots de un à cinq. Les deux appareils s'y mêlent du début à la fin.
 */
function journalMelange(graine: number): Evenement[][] {
  const hasard = hasardDeterministe(graine);
  const reste = melanger(journalTire(graine).flat(), hasard);
  const lots: Evenement[][] = [];
  while (reste.length > 0) lots.push(reste.splice(0, 1 + entier(5, hasard)));
  return lots;
}

/** La copie égale le rejeu complet de `arrives`, clés comprises ; `message` dit où. */
function egaleLeRejeuComplet(
  tenu: EtatTenu,
  rejeu: Rejeu,
  arrives: readonly Evenement[],
  message: string,
): void {
  const etats = rejeu.ordonnanceur(arrives);
  const fautes = fautesDuJournal(arrives);
  expect(tenu.journal, message).toEqual(journalSansDoublon(arrives));
  expect(tenu.etats, message).toEqual(etats);
  expect(cles(tenu.etats), message).toEqual(cles(etats));
  expect(tenu.fautes, message).toEqual(fautes);
  expect(cles(tenu.fautes), message).toEqual(cles(fautes));
}

it('les_journaux_tires_portent_chaque_cas', () => {
  for (const graine of [1, 2, 3, 4]) {
    const lots = journalTire(graine);
    const message = `graine ${graine}`;
    expect(lots, message).toEqual(journalTire(graine));

    const tous = lots.flat();
    expect(new Set(tous.map((e) => e.appareil)).size, message).toBe(2);
    expect(tous.some(estPretest), message).toBe(true);
    const hautes = tous.filter((e) => e.type === 'reponse' && e.resultat.niveau !== undefined);
    expect(new Set(hautes.map((e) => e.type === 'reponse' && e.resultat.juste)).size, message).toBe(
      2,
    );

    const examens = tous.filter((e) => e.type === 'examen');
    expect(new Set(examens.map((e) => e.id)).size, message).toBe(1);
    const lotDeLExamen = lots.find((lot) => lot.some((e) => e.type === 'examen'));
    expect(
      lotDeLExamen?.map((e) => e.type),
      message,
    ).toEqual(['reponse', 'reponse', 'reponse', 'reponse', 'examen']);

    expect(tous.length - new Set(tous.map((e) => e.id)).size, message).toBeGreaterThan(0);

    const uniques = journalSansDoublon(tous);
    const parInstant = new Map<number, Set<string>>();
    for (const e of uniques) {
      parInstant.set(instantDe(e), (parInstant.get(instantDe(e)) ?? new Set()).add(e.id));
    }
    expect(
      [...parInstant.values()].some((identifiants) => identifiants.size > 1),
      message,
    ).toBe(true);

    const jourQuiRecule = [...reponsesParUnite(uniques).values()].some((reponses) =>
      reponses.some(
        (e, rang) => rang > 0 && jourDe(e.repondu_a) < jourDe(reponses[rang - 1].repondu_a),
      ),
    );
    expect(jourQuiRecule, message).toBe(true);

    // Une réponse qui arrive après une réponse plus tardive de la même unité.
    const tardive = tous.some((e, rang) =>
      tous
        .slice(0, rang)
        .some((avant) => avant.unite === e.unite && instantDe(avant) > instantDe(e)),
    );
    expect(tardive, message).toBe(true);

    // Les deux branches de M11-D5 : un lot qui apporte une réponse antérieure à celles déjà
    // arrivées de son unité (ii), et la première d'une unité antérieure à la première d'une autre (v).
    let datee = false;
    let neuveDatee = false;
    const arrives: Evenement[] = [];
    for (const lot of lots) {
      const deja = reponsesParUnite(arrives);
      for (const e of reponsesHorsPretest(lot)) {
        const reponses = deja.get(e.unite);
        if (reponses?.every((autre) => instantDe(e) < instantDe(autre))) {
          datee = true;
        }
        if (
          reponses === undefined &&
          [...deja.values()].some((autres) => instantDe(e) < instantDe(autres[0]))
        ) {
          neuveDatee = true;
        }
      }
      arrives.push(...lot);
    }
    expect(datee, message).toBe(true);
    expect(neuveDatee, message).toBe(true);
  }
  expect(journalTire(1)).not.toEqual(journalTire(2));
});

it.each([
  ['journaux_tires', journalTire],
  ['journaux_melanges', journalMelange],
])('la_copie_egale_le_rejeu_complet_sur_des_%s', (_modele, lotsDe) => {
  for (const graine of GRAINES) {
    for (const [nom, rejeu] of REJEUX) {
      let tenu = etatTenu([], rejeu);
      const arrives: Evenement[] = [];
      for (const [i, lot] of lotsDe(graine).entries()) {
        const message = `graine ${graine}, ${nom}, lot ${i}`;
        const dejaVus = new Set(arrives.map((e) => e.id));
        const attendues = new Set(
          reponsesHorsPretest(lot)
            .filter((e) => !dejaVus.has(e.id))
            .map((e) => e.unite),
        );
        const suite = apresNouveaux(tenu, lot);
        tenu = suite.tenu;
        arrives.push(...lot);

        expect(suite.recalculees, message).toEqual(attendues);
        egaleLeRejeuComplet(tenu, rejeu, arrives, message);
        const attendu = reponsesParUnite(arrives);
        expect(new Set(cles(tenu.parUnite)), message).toEqual(new Set(cles(attendu)));
        for (const [unite, reponses] of attendu) {
          expect(tenu.parUnite.get(unite), `${message}, ${unite}`).toEqual(reponses);
        }
      }
      egaleLeRejeuComplet(etatTenu(arrives, rejeu), rejeu, arrives, `graine ${graine}, ${nom}`);
      expect(etatTenu(arrives, rejeu)).toEqual(tenu);
    }
  }
});

it('un_gros_lot_egale_le_rejeu_complet', () => {
  const j = journalInvente(600, 40, 3);
  const apres = new Set(j.slice(200).map((e) => e.unite));
  for (const rejeu of [LEITNER_SEUL, FSRS_TIRE]) {
    const { tenu, recalculees } = apresNouveaux(etatTenu(j.slice(0, 200), rejeu), [...j].reverse());
    egaleLeRejeuComplet(tenu, rejeu, j, 'gros lot');
    expect(recalculees).toEqual(apres);
  }
});

it('une_premiere_synchronisation_egale_le_rejeu_complet', () => {
  const j = journalInvente(600, 40, 4);
  const unites = new Set(j.map((e) => e.unite));
  for (const [nom, rejeu] of REJEUX) {
    const { tenu, recalculees } = apresNouveaux(etatTenu([], rejeu), [...j].reverse());
    egaleLeRejeuComplet(tenu, rejeu, j, nom);
    expect(recalculees, nom).toEqual(unites);
  }
});

it('une_notion_qui_monte_egale_le_rejeu_complet_meme_quand_une_haute_arrive_en_retard', () => {
  const le = (jour: string) => `2026-03-${jour}T12:00:00.000+01:00`;
  // Les échéances de Leitner, puis une question tranchée à son échéance.
  const suite = ['01', '02', '04', '08'].map((jour, n) =>
    reponseDeTest(n + 1, 't0', true, le(jour)),
  );
  const montee = [...suite, reponseHauteDeTest(5, 't0', 'discerner', true, le('16'))];
  const enRetard = reponseHauteDeTest(6, 't0', 'discerner', false, le('12'));
  for (const [nom, rejeu] of REJEUX) {
    let tenu = etatTenu([], rejeu);
    const arrives: Evenement[] = [];
    const niveaux: unknown[] = [];
    for (const evenement of [...montee, enRetard]) {
      tenu = apresNouveaux(tenu, [evenement]).tenu;
      arrives.push(evenement);
      egaleLeRejeuComplet(tenu, rejeu, arrives, nom);
      niveaux.push(tenu.etats.get('t0')?.notion?.niveau);
    }
    expect(niveaux, nom).toContain('discerner');
    // La faute du 12, connue après coup, ramène à la définition la notion que le 16 avait trouvée.
    expect(tenu.etats.get('t0')?.notion?.niveau, nom).toBe('retenir');
  }
});

it('des_annulations_melees_a_l_arrivee_egalent_le_rejeu_complet_de_ce_qui_reste', () => {
  for (const graine of GRAINES) {
    const hasard = hasardDeterministe(graine);
    const reponses = journalSansDoublon(journalTire(graine).flat()).filter(
      (e) => e.type === 'reponse',
    );
    const annulees = melanger([...reponses], hasard).slice(0, Math.ceil(reponses.length / 3));
    const annulations = annulees.map((e, n) => annulationDeTest(90_000 + n, e, e.repondu_a));
    const reste = melanger<EvenementDuJournal>(
      [...journalTire(graine).flat(), ...annulations],
      hasard,
    );
    for (const [nom, rejeu] of REJEUX) {
      let tenu = etatTenu([], rejeu);
      const arrives: EvenementDuJournal[] = [];
      for (let i = 0; i < reste.length; ) {
        const lot = reste.slice(i, i + 1 + entier(5, hasard));
        i += lot.length;
        tenu = apresNouveaux(tenu, lot).tenu;
        arrives.push(...lot);
        const nommees = new Set(
          arrives.flatMap((e) => (e.type === 'annulation' ? [e.resultat.reponse] : [])),
        );
        const comptent = arrives.filter(
          (e): e is Evenement =>
            (e.type === 'reponse' && !nommees.has(e.id)) || e.type === 'examen',
        );
        egaleLeRejeuComplet(tenu, rejeu, comptent, `graine ${graine}, ${nom}, après ${i}`);
      }
      expect(etatTenu(arrives, rejeu), `graine ${graine}, ${nom}`).toEqual(tenu);
      expect(tenu.annulees.size).toBe(annulees.length);
    }
  }
});
