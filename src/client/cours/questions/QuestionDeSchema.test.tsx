// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import {
  barres,
  boutonsDeLaBarre,
  garderUnePlace,
  placeGardee,
} from '../barre-de-reponse.fixture.js';
import {
  blocs,
  ecranOuLeHautEstSorti,
  ecranOuToutDepasse,
  ecranOuToutTient,
  elementsDuBloc,
  poserPuisRemplacer,
} from '../bloc-de-question.fixture.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { boutons, texteDe, touche } from '../onglets/onglets.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { QuestionDeSchema, type TacheDeSchema } from './QuestionDeSchema.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const schema = contexteDeTest().cours.schemas[0] as ModuleServiDe<'schema'>;

const AIDE = 'Eine Notiz zum Testen.';

const TACHE: TacheDeSchema = { cible: 1, options: [3, 1, 0, 2], choisi: null };

type Mode = 'benennen' | 'zeigen';

/** La question d'une tâche, à rendre puis à remplacer : ses réponses ne sont pas observées. */
const laQuestion = (mode: Mode, tache: TacheDeSchema) => (
  <QuestionDeSchema
    schema={schema}
    mode={mode}
    tache={tache}
    repondre={vi.fn()}
    suivante={vi.fn()}
  />
);

function poser(
  mode: Mode,
  tache: TacheDeSchema = TACHE,
  extra: { aide?: string; rebelle?: boolean } = {},
) {
  const repondre = vi.fn();
  const suivante = vi.fn();
  rendreDansLeCours(
    <QuestionDeSchema
      schema={schema}
      mode={mode}
      tache={tache}
      aide={extra.aide}
      rebelle={extra.rebelle}
      repondre={repondre}
      suivante={suivante}
    />,
    contexteDeTest(),
  );
  return { repondre, suivante };
}

describe('QuestionDeSchema', () => {
  it('benennen_propose_les_noms_et_un_point_bien_nomme_appelle_repondre_avec_son_rang', () => {
    const { repondre } = poser('benennen');
    expect(boutons().map(texteDe)).toEqual(['Rand', 'Mitte', 'Oberpol', 'Unterpol']);
    fireEvent.click(boutons()[1]);
    expect(repondre).toHaveBeenCalledTimes(1);
    expect(repondre).toHaveBeenCalledWith(1, 'choix');
  });

  it('benennen_les_touches_choisissent_le_nom_de_meme_rang', () => {
    const { repondre } = poser('benennen');
    touche('1');
    expect(repondre).toHaveBeenLastCalledWith(3, 'choix');
    touche('3');
    expect(repondre).toHaveBeenLastCalledWith(0, 'choix');
  });

  it('benennen_repondu_montre_le_verdict_la_suite_et_ne_repond_plus', () => {
    const { repondre, suivante } = poser('benennen', { ...TACHE, choisi: 3 });
    expect(boutons()).toHaveLength(0);
    expect(screen.getByText(t.verdict_fausse)).toBeTruthy();
    expect(screen.getByText('2 = Mitte')).toBeTruthy();
    touche('1');
    expect(repondre).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.suivante }));
    expect(suivante).toHaveBeenCalledTimes(1);
  });

  it('zeigen_nomme_le_terme_et_n_a_pas_de_touches', () => {
    const { repondre } = poser('zeigen');
    expect(document.querySelector('.card p b')?.textContent).toBe('Mitte');
    touche('1');
    expect(repondre).not.toHaveBeenCalled();
    expect(boutons()).toHaveLength(0);
  });
  it('un_point_manque_montre_l_aide_sans_etre_rebelle', () => {
    poser('benennen', { ...TACHE, choisi: 3 }, { aide: AIDE });
    expect(screen.getByText(t.verdict_fausse)).toBeTruthy();
    expect(screen.getByText(t.aide_titre)).toBeTruthy();
    expect(screen.getByText(AIDE)).toBeTruthy();
  });

  it('un_point_bien_nomme_ne_montre_pas_l_aide_sauf_a_un_rebelle', () => {
    poser('benennen', { ...TACHE, choisi: 1 }, { aide: AIDE });
    expect(screen.getByText(t.verdict_juste)).toBeTruthy();
    expect(document.querySelector('.aide')).toBeNull();
    cleanup();
    poser('benennen', { ...TACHE, choisi: 1 }, { aide: AIDE, rebelle: true });
    expect(screen.getByText(t.verdict_juste)).toBeTruthy();
    expect(screen.getByText(AIDE)).toBeTruthy();
  });

  it('l_aide_d_un_point_attend_la_reponse', () => {
    for (const rebelle of [false, true]) {
      cleanup();
      poser('benennen', TACHE, { aide: AIDE, rebelle });
      expect(boutons()).toHaveLength(4);
      expect(document.querySelector('.aide')).toBeNull();
    }
  });

  it('les_noms_d_un_schema_ne_sont_pas_dans_la_barre_de_reponse', () => {
    poser('benennen');

    expect(boutons()).toHaveLength(4);
    expect(barres()).toHaveLength(0);
  });

  it('la_suite_d_un_schema_est_dans_la_barre_et_elle_seule_dans_les_deux_modes', () => {
    for (const mode of ['benennen', 'zeigen'] as const) {
      poser(mode, { ...TACHE, choisi: 3 }, { aide: AIDE });

      expect(barres()).toHaveLength(1);
      expect(boutonsDeLaBarre()).toEqual([t.suivante]);
      // Après le verdict et l'aide, avant le signalement : l'ordre d'aujourd'hui.
      expect(barres()[0].previousElementSibling?.lastElementChild?.className).toContain('aide');
      const suite = screen.getByRole('button', { name: t.suivante });
      expect(suite.className).toBe('primary');
      expect(document.getElementById(suite.getAttribute('aria-describedby') ?? '')).not.toBeNull();
      expect(document.activeElement).toBe(suite);
      cleanup();
    }
  });

  it('la_place_gardee_a_la_barre_s_en_va_avec_le_schema', () => {
    garderUnePlace();
    poser('zeigen');
    expect(placeGardee()).not.toBe('');

    cleanup();

    expect(placeGardee()).toBe('');
  });

  it('le_bloc_d_un_schema_porte_sa_carte_ses_noms_puis_son_verdict_et_son_aide', () => {
    poser('benennen');
    expect(blocs()).toHaveLength(1);
    expect(elementsDuBloc()).toEqual(['card', 'options']);
    cleanup();

    for (const mode of ['benennen', 'zeigen'] as const) {
      poser(mode, { ...TACHE, choisi: 3 }, { aide: AIDE, rebelle: true });
      // La suite est dans la barre, hors du bloc, et le signalement la suit dans la page.
      expect(elementsDuBloc()).toEqual(['rebelle', 'card', 'verdict ko', 'aide']);
      expect(blocs()[0].querySelector('.barre-reponse, .signaler')).toBeNull();
      expect(blocs()[0].nextElementSibling?.classList.contains('barre-reponse')).toBe(true);
      expect(document.querySelector('.signaler')).not.toBeNull();
      cleanup();
    }
  });

  it('le_schema_se_place_a_son_arrivee_a_son_verdict_et_a_la_question_suivante', () => {
    const defiler = ecranOuToutDepasse();
    const question = (tache: TacheDeSchema, mode: Mode = 'zeigen') => laQuestion(mode, tache);
    const remplacer = poserPuisRemplacer(question(TACHE), contexteDeTest());
    expect(defiler).toHaveBeenCalledTimes(1);

    remplacer(question({ ...TACHE, choisi: 3 }));
    expect(defiler).toHaveBeenCalledTimes(2);

    remplacer(question({ ...TACHE, cible: 2 }));
    expect(defiler).toHaveBeenCalledTimes(3);

    remplacer(question({ ...TACHE, cible: 2 }));
    expect(defiler).toHaveBeenCalledTimes(3);

    // Un autre repère sans réponse, puis le même dans l'autre exercice : la question se place aussi.
    remplacer(question(TACHE));
    expect(defiler).toHaveBeenCalledTimes(4);
    remplacer(question(TACHE, 'benennen'));
    expect(defiler).toHaveBeenCalledTimes(5);
  });

  it('le_bloc_d_un_schema_porte_sa_marque_et_celle_des_noms_a_ranger_en_benennen', () => {
    // La feuille de style y retire les marges hautes de la carte, et range les noms sur deux
    // colonnes sous un doigt (U2-D18).
    poser('benennen');
    expect(blocs()[0].className).toBe('bloc-question schema a-nommer');
    cleanup();

    poser('zeigen');
    expect(blocs()[0].className).toBe('bloc-question schema');
  });

  it('le_verdict_d_un_schema_trop_haut_pour_l_ecran_se_montre_a_la_fin_du_bloc', () => {
    for (const mode of ['benennen', 'zeigen'] as const) {
      const defiler = ecranOuToutDepasse();
      const question = (tache: TacheDeSchema) => laQuestion(mode, tache);
      const remplacer = poserPuisRemplacer(question(TACHE), contexteDeTest());
      // À l'arrivée, le haut du bloc, à 100 px du haut de l'écran.
      expect(defiler.mock.calls).toEqual([[0, 100]]);

      // Le verdict remplace les noms ou suit la carte : la page va jusqu'à la fin du bloc, à
      // 5 000, au-dessus de la barre de la suite, haute de 4 900 comme tout sur cet écran.
      remplacer(question({ ...TACHE, choisi: 3 }));
      expect(defiler.mock.calls[1]).toEqual([0, 5000 - (window.innerHeight - 4900)]);

      // Le hasard repose le même repère, quand la page a suivi le verdict et que le haut du bloc
      // est sorti de 50 px : sa question arrive, et la page remonte à son haut.
      ecranOuLeHautEstSorti();
      remplacer(question(TACHE));
      expect(defiler.mock.calls[2]).toEqual([0, -50]);

      // De même quand la question tient, son dessin rétréci : son haut revient à l'écran. Pour le
      // repère reposé encore, après un verdict, comme pour un autre repère.
      ecranOuLeHautEstSorti(200);
      remplacer(question({ ...TACHE, choisi: 3 }));
      expect(defiler).toHaveBeenCalledTimes(3);
      remplacer(question(TACHE));
      expect(defiler.mock.calls[3]).toEqual([0, -50]);
      remplacer(question({ ...TACHE, cible: 2 }));
      expect(defiler.mock.calls[4]).toEqual([0, -50]);
      cleanup();
    }
  });

  it('le_dessin_d_un_schema_a_nommer_retrecit_a_l_arrivee_et_garde_sa_taille_au_verdict', () => {
    // La largeur du dessin au moment où la page défile : la question se place sur un dessin rétréci.
    const largeursAuDefilement: string[] = [];
    ecranOuToutDepasse().mockImplementation(() => {
      largeursAuDefilement.push(dessin().style.maxWidth);
    });
    const question = (tache: TacheDeSchema) => laQuestion('benennen', tache);
    const dessin = () => document.querySelector('.sv') as SVGElement;
    const remplacer = poserPuisRemplacer(question(TACHE), contexteDeTest());
    // Le bloc dépasse de bien plus du quart du dessin, large de 300 px : il en garde les trois quarts.
    expect(dessin().style.maxWidth).toBe('225px');
    expect(largeursAuDefilement).toEqual(['225px']);

    // Désormais tout tient : au verdict, le dessin garde pourtant la taille de son arrivée.
    ecranOuToutTient();
    remplacer(question({ ...TACHE, choisi: 3 }));
    expect(dessin().style.maxWidth).toBe('225px');

    // À la question suivante, la mesure est refaite : il retrouve sa taille.
    remplacer(question({ ...TACHE, cible: 2 }));
    expect(dessin().style.maxWidth).toBe('');

    // Le même repère reposé, ses noms tirés de nouveau, est une question qui arrive : sur l'écran
    // où tout dépasse, son dessin rétrécit, sans attendre un autre repère.
    ecranOuToutDepasse();
    remplacer(question({ ...TACHE, cible: 2, options: [0, 1, 2, 3] }));
    expect(dessin().style.maxWidth).toBe('225px');
  });

  it('le_dessin_d_un_schema_a_montrer_ne_perd_que_le_dixieme_de_sa_taille', () => {
    // Ses repères se touchent : même quand le bloc dépasse de beaucoup, il garde 270 px sur 300.
    ecranOuToutDepasse();
    poser('zeigen');
    expect((document.querySelector('.sv') as SVGElement).style.maxWidth).toBe('270px');
    cleanup();

    // Un bloc qui tient laisse le dessin à sa taille.
    ecranOuToutTient();
    poser('zeigen');
    expect((document.querySelector('.sv') as SVGElement).style.maxWidth).toBe('');
  });
});
