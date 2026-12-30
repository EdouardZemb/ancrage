import { afterEach, describe, expect, it, vi } from 'vitest';
import { absenceDeTest } from '../../domaine/evenements.fixture.js';
import { hasardDeterministe } from '../../domaine/hasard.js';
import type { EvenementDuJournal } from '../../domaine/journal/evenement.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from './base-locale.fixture.js';
import type { BaseLocale } from './base-locale.js';
import { cleDeLaCopie, clesDe, reserverA, viderSaufLesFiles } from './base-locale.js';
import { ecrireLaCopie, HORS_COPIE_MAX, type JournalLu } from './copie-du-journal.js';
import { oublierCours } from './cours-local.js';
import {
  ALICE,
  AUTRE_APPAREIL_DE_TEST,
  AUTRE_COURS_DE_TEST,
  BERTHE,
  COURS_DE_TEST,
  examenDeTest,
  reponseDeTest,
} from './evenements.fixture.js';
import { ajouterEvenements, journalDuCours, recevoirEvenements } from './journal-local.js';

afterEach(() => {
  fermerLesBasesDeTest();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const rep = (n: number, juste = true) => reponseDeTest(COURS_DE_TEST, n, { juste });
const lire = (base: BaseLocale) => journalDuCours(base, ALICE, COURS_DE_TEST);
const cle = cleDeLaCopie(ALICE, COURS_DE_TEST);
const recevoir = (base: BaseLocale, evenements: EvenementDuJournal[]) =>
  recevoirEvenements(base, ALICE, COURS_DE_TEST, evenements);

/** Le journal tel qu'il est au magasin, et le dernier `id` d'Alice, tous cours compris. */
async function lu(base: BaseLocale): Promise<JournalLu> {
  const cles = await base.getAllKeys('evenements', clesDe(ALICE));
  return { evenements: await lire(base), borne: cles.at(-1)?.[1] ?? '' };
}

/** La copie du journal tel qu'il est au magasin. */
async function copier(base: BaseLocale): Promise<void> {
  await ecrireLaCopie(base, ALICE, COURS_DE_TEST, await lu(base));
}

/** Les lignes du magasin que `geste` a lues une à une. */
async function lignesLues(geste: () => Promise<unknown>): Promise<number> {
  let lues = 0;
  const compter = (rangees: { length: number }) => {
    lues += rangees.length;
  };
  const espions = [IDBObjectStore.prototype, IDBIndex.prototype].map((magasin) => {
    const vrai = magasin.getAll;
    return vi.spyOn(magasin, 'getAll').mockImplementation(function (this: never, ...args) {
      const requete = vrai.apply(this, args as never) as IDBRequest;
      requete.addEventListener('success', () => compter(requete.result));
      return requete;
    });
  });
  await geste();
  for (const espion of espions) espion.mockRestore();
  return lues;
}

describe('la copie serrée du journal (H2-D2)', () => {
  it('rend_le_meme_journal_que_le_magasin_avec_les_seules_lignes_neuves', async () => {
    const base = await ouvrirBaseDeTest();
    const absence = absenceDeTest(COURS_DE_TEST, 3, '2026-10-17T07:00:00.000+02:00');
    const anciens = [rep(1), rep(2, false), absence, examenDeTest(COURS_DE_TEST, 4)];
    await ajouterEvenements(base, ALICE, anciens);
    const avant = await lire(base);
    await copier(base);
    expect(await lire(base)).toEqual(avant);
    expect(await lignesLues(() => lire(base))).toBe(0);

    // Une réponse de ce cours, et d'autres d'ailleurs : la première seule s'ajoute.
    await ajouterEvenements(base, ALICE, [rep(5), reponseDeTest(AUTRE_COURS_DE_TEST, 6)]);
    await ajouterEvenements(base, BERTHE, [rep(7)]);
    expect(await lire(base)).toEqual([...avant, rep(5)]);
    expect(await lignesLues(() => lire(base))).toBe(2);
  });

  it('une_reponse_plus_ancienne_d_un_autre_appareil_fait_tout_relire', async () => {
    const base = await ouvrirBaseDeTest();
    await ajouterEvenements(base, ALICE, [rep(1), rep(5)]);
    await copier(base);
    const ailleurs = reponseDeTest(COURS_DE_TEST, 3, { appareil: AUTRE_APPAREIL_DE_TEST });
    await recevoir(base, [ailleurs]);
    expect(await lire(base)).toEqual([rep(1), ailleurs, rep(5)]);
    // Avec une neuve en plus, la somme ne trompe pas davantage.
    await ajouterEvenements(base, ALICE, [rep(9)]);
    expect(await lire(base)).toEqual([rep(1), ailleurs, rep(5), rep(9)]);
  });

  it('une_copie_illisible_ou_d_une_autre_forme_ne_sert_pas', async () => {
    const base = await ouvrirBaseDeTest();
    await ajouterEvenements(base, ALICE, [rep(1), rep(2)]);
    await copier(base);
    const { valeur } = (await base.get('etat', cle)) as { valeur: { contenu: string } };
    for (const abimee of [
      { ...valeur, forme: 0 },
      { ...valeur, contenu: valeur.contenu.slice(0, -5) },
      { ...valeur, contenu: '{}' },
      null,
    ]) {
      await base.put('etat', { cle, valeur: abimee } as never);
      expect(await lire(base)).toEqual([rep(1), rep(2)]);
    }
  });

  it('egale_le_magasin_apres_des_arrivees_tirees_au_hasard', async () => {
    const hasard = hasardDeterministe(431);
    for (let essai = 0; essai < 12; essai++) {
      const base = await ouvrirBaseDeTest();
      const attendus = new Map<string, EvenementDuJournal>();
      for (let tour = 0; tour < 12; tour++) {
        const lot = Array.from({ length: Math.floor(hasard() * 5) }, () => {
          const n = Math.floor(hasard() * 200);
          return hasard() < 0.1 ? examenDeTest(COURS_DE_TEST, n) : rep(n, hasard() < 0.7);
        });
        for (const evenement of lot) {
          if (!attendus.has(evenement.id)) attendus.set(evenement.id, evenement);
        }
        await (hasard() < 0.5 ? recevoir(base, lot) : ajouterEvenements(base, ALICE, lot));
        if (hasard() < 0.4) await copier(base);
        const lus = await lire(base);
        expect(lus).toHaveLength(attendus.size);
        for (const evenement of lus) expect(evenement).toEqual(attendus.get(evenement.id));
      }
    }
  });

  it.each([
    ['la déconnexion', (base: BaseLocale) => viderSaufLesFiles(base)],
    ['une autre personne', (base: BaseLocale) => reserverA(base, BERTHE)],
    ['un droit retiré', (base: BaseLocale) => oublierCours(base, ALICE, COURS_DE_TEST)],
  ])('disparait_avec_le_journal_%s', async (_nom, effacer) => {
    const base = await ouvrirBaseDeTest();
    await ajouterEvenements(base, ALICE, [rep(1)]);
    const avant = await lu(base);
    await copier(base);
    expect(await base.get('etat', cle)).toBeDefined();
    await effacer(base);
    expect(await base.get('etat', cle)).toBeUndefined();
    // Une copie en route au moment de l'effacement n'est pas rangée après lui.
    await ecrireLaCopie(base, ALICE, COURS_DE_TEST, avant);
    expect(await base.get('etat', cle)).toBeUndefined();
  });

  it('celle_de_la_meme_personne_reste_quand_l_appareil_lui_est_reserve', async () => {
    const base = await ouvrirBaseDeTest();
    await ajouterEvenements(base, ALICE, [rep(1)]);
    await copier(base);
    await reserverA(base, ALICE);
    expect(await base.get('etat', cle)).toBeDefined();
  });

  it('s_ecrit_au_repos_et_seulement_au_dela_du_seuil', async () => {
    const gestes: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (geste: () => void) => gestes.push(geste));
    const base = await ouvrirBaseDeTest();
    const tous = Array.from({ length: HORS_COPIE_MAX + 1 }, (_, n) => rep(n + 1));
    await recevoir(base, tous.slice(0, HORS_COPIE_MAX));
    await lire(base);
    expect(gestes).toHaveLength(0);

    await recevoir(base, tous.slice(HORS_COPIE_MAX));
    await lire(base);
    await lire(base);
    expect(gestes).toHaveLength(1);
    expect(await base.get('etat', cle)).toBeUndefined();
    gestes[0]();
    await vi.waitFor(async () => expect(await base.get('etat', cle)).toBeDefined());
    expect(await lignesLues(() => lire(base))).toBe(0);
    expect(gestes).toHaveLength(1);
  });

  it('un_cours_calme_ne_relit_pas_sans_fin_ce_qui_se_repond_ailleurs', async () => {
    const gestes: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (geste: () => void) => gestes.push(geste));
    const base = await ouvrirBaseDeTest();
    await ajouterEvenements(base, ALICE, [rep(1), rep(2)]);
    await copier(base);
    const ailleurs = Array.from({ length: HORS_COPIE_MAX + 1 }, (_, n) =>
      reponseDeTest(AUTRE_COURS_DE_TEST, n + 3),
    );
    await ajouterEvenements(base, ALICE, ailleurs);
    expect(await lire(base)).toEqual([rep(1), rep(2)]);
    expect(gestes).toHaveLength(1);
    const { valeur: ancienne } = (await base.get('etat', cle)) as { valeur: unknown };
    gestes[0]();
    await vi.waitFor(async () =>
      expect((await base.get('etat', cle))?.valeur).not.toEqual(ancienne),
    );
    // La copie refaite part de la dernière réponse de l'autre cours : plus rien à relire.
    expect(await lignesLues(() => lire(base))).toBe(0);
    await ajouterEvenements(base, ALICE, [rep(900)]);
    expect(await lire(base)).toEqual([rep(1), rep(2), rep(900)]);
    expect(await lignesLues(() => lire(base))).toBe(1);
  });

  it('s_ecrit_aussi_la_ou_le_navigateur_ne_dit_pas_son_repos', async () => {
    vi.stubGlobal('requestIdleCallback', undefined);
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const base = await ouvrirBaseDeTest();
    await recevoir(
      base,
      Array.from({ length: HORS_COPIE_MAX + 1 }, (_, n) => rep(n + 1)),
    );
    await lire(base);
    vi.runAllTimers();
    vi.useRealTimers();
    await vi.waitFor(async () => expect(await base.get('etat', cle)).toBeDefined());
  });
});
