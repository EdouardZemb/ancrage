// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  indexerReponses,
  type UniteDeCarte,
  unitesDeCartes,
} from '../../../domaine/cartes/unites.js';
import { coursAvecChampsDeCarte, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { reponseDeTest, reponseHauteDeTest } from '../../../domaine/evenements.fixture.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { Cran } from '../../../domaine/progression/niveaux.js';
import {
  barres,
  boutonsDeLaBarre,
  garderUnePlace,
  placeGardee,
} from '../barre-de-reponse.fixture.js';
import {
  blocs,
  ecranOuToutDepasse,
  elementsDuBloc,
  poserPuisRemplacer,
} from '../bloc-de-question.fixture.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { ContexteDuCours } from '../contexte-cours.js';
import { touche } from '../onglets/onglets.fixture.js';
import { avecLaProprieteAutocorrect, correctionDe } from '../sans-correction.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte, QuestionCarte } from './QuestionCarte.js';

avecLaProprieteAutocorrect();

afterEach(cleanup);

const t = TEXTES_COURS.de;
const unites = unitesDeCartes(
  coursServiDeTest().modules.flatMap((m) => (m.type === 'cartes' ? [m] : [])),
  undefined,
);
const HERZ = unites.find((u) => u.id === 'c1000001');
const HERZ_INVERSE = unites.find((u) => u.id === 'c1000001:inverse');
if (HERZ === undefined || HERZ_INVERSE === undefined) throw new Error('cours de test changé');

/** La carte, avec l'état qu'un appelant en garderait. */
function Posee(props: {
  unite: UniteDeCarte;
  saisie?: boolean;
  onReponse(juste: boolean): void;
  onEtat?(e: EtatDeCarte): void;
  rebelle?: boolean;
}) {
  const [etat, setEtat] = useState<EtatDeCarte>(ETAT_DE_CARTE_NEUF);
  return (
    <QuestionCarte
      unite={props.unite}
      saisie={props.saisie ?? false}
      etat={etat}
      onEtat={(e) => {
        setEtat(e);
        props.onEtat?.(e);
      }}
      onReponse={props.onReponse}
      rebelle={props.rebelle}
    />
  );
}

/** Un terme assez long pour qu'une lettre fausse soit tolérée (M5-D1), absent de l'index du cours. */
const LONG = {
  ...HERZ_INVERSE,
  id: 'c9000001:inverse',
  question: 'Tierchen im Brummelwald',
  reponse: 'Murmelkrat',
};

const AIDE = 'Ein Murmelkrat brummt im Wald.';
const AVEC_AIDE = { ...LONG, aide: AIDE };
const GRUENWURM = { ...LONG, id: 'c9000002:inverse', question: 'Gartentier', reponse: 'Grünwurm' };
const GRUENWURM_AIDE = { ...GRUENWURM, aide: AIDE };

/** Le bloc de l'aide, ou `null` : la classe que rend `AideDeLElement`. */
const bloc = () => document.querySelector('.aide');

function saisir(valeur: string) {
  fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), { target: { value: valeur } });
  fireEvent.click(screen.getByRole('button', { name: t.cartes_verifier }));
}

describe('QuestionCarte', () => {
  it('retourner_puis_su_repond_juste', () => {
    const onReponse = vi.fn();
    rendreDansLeCours(<Posee unite={HERZ} onReponse={onReponse} />, contexteDeTest());
    expect(screen.getByText(t.cartes_indice)).toBeTruthy();
    expect(screen.getByText(t.cartes_neuve)).toBeTruthy();
    expect(screen.getByText(t.cartes_touches)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.cartes_retourner }));
    fireEvent.click(screen.getByRole('button', { name: t.cartes_su }));
    expect(onReponse).toHaveBeenCalledTimes(1);
    expect(onReponse).toHaveBeenCalledWith(true, 'retournee');
  });

  it('pas_su_repond_faux_et_les_touches_repondent', () => {
    const onReponse = vi.fn();
    rendreDansLeCours(<Posee unite={HERZ} onReponse={onReponse} />, contexteDeTest());
    touche('1');
    expect(onReponse).not.toHaveBeenCalled();
    touche(' ');
    touche('1');
    expect(onReponse).toHaveBeenLastCalledWith(false, 'retournee');
    touche('2');
    expect(onReponse).toHaveBeenLastCalledWith(true, 'retournee');
  });

  it('une_saisie_fausse_montre_le_verdict_et_aussi_juste_repond_juste', () => {
    const onReponse = vi.fn();
    rendreDansLeCours(
      <Posee unite={HERZ_INVERSE} saisie onReponse={onReponse} />,
      contexteDeTest(),
    );
    expect(screen.getByText(t.cartes_touches_saisie)).toBeTruthy();
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), {
      target: { value: 'Xyz' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.cartes_verifier }));
    expect(onReponse).not.toHaveBeenCalled();
    expect(screen.getByText(t.cartes_fausse)).toBeTruthy();
    expect(screen.getByText('Xyz')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.cartes_aussi_juste }));
    expect(onReponse).toHaveBeenCalledTimes(1);
    expect(onReponse).toHaveBeenCalledWith(true, 'corrigee');
  });

  it('le_champ_d_une_carte_a_saisir_nomme_la_touche_qui_verifie', () => {
    // Là où le clavier du téléphone recouvre « Prüfen », sa touche de validation vérifie (U2-D16).
    rendreDansLeCours(<Posee unite={HERZ_INVERSE} saisie onReponse={vi.fn()} />, contexteDeTest());
    const champ = screen.getByLabelText(t.cartes_saisie_etiquette);
    expect(champ.getAttribute('enterkeyhint')).toBe('done');
    // Le clavier n'y corrige rien (U2-D21).
    expect(correctionDe(champ)).toBe('off');

    // La touche envoie le formulaire du champ, comme Entrée : la saisie est jugée.
    fireEvent.input(champ, { target: { value: 'Xyz' } });
    fireEvent.submit(champ.closest('form') as HTMLFormElement);
    expect(screen.getByText(t.cartes_fausse)).toBeTruthy();
  });

  it('une_saisie_fausse_puis_suivante_repond_faux', () => {
    const onReponse = vi.fn();
    rendreDansLeCours(
      <Posee unite={HERZ_INVERSE} saisie onReponse={onReponse} />,
      contexteDeTest(),
    );
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), {
      target: { value: 'Xyz' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.cartes_verifier }));
    fireEvent.click(screen.getByRole('button', { name: t.cartes_suivante }));
    expect(onReponse).toHaveBeenCalledTimes(1);
    expect(onReponse).toHaveBeenCalledWith(false, 'saisie');
  });

  it('la_saisie_ne_vaut_que_pour_une_inverse', () => {
    rendreDansLeCours(<Posee unite={HERZ} saisie onReponse={vi.fn()} />, contexteDeTest());
    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    expect(screen.getByText(t.cartes_indice)).toBeTruthy();
  });

  it('retourner_ne_rappelle_que_l_etat', () => {
    const onReponse = vi.fn();
    const onEtat = vi.fn();
    rendreDansLeCours(
      <Posee unite={HERZ} onReponse={onReponse} onEtat={onEtat} />,
      contexteDeTest(),
    );
    touche('Enter');
    expect(onEtat).toHaveBeenCalledTimes(1);
    expect(onEtat).toHaveBeenCalledWith({ retournee: true, verdict: null });
    expect(onReponse).not.toHaveBeenCalled();
  });

  it('une_faute_de_frappe_est_signalee_sans_bouton_de_correction_et_repond_juste', () => {
    const onReponse = vi.fn();
    const { container } = rendreDansLeCours(
      <Posee unite={LONG} saisie onReponse={onReponse} />,
      contexteDeTest(),
    );
    saisir('Murmelkat');
    expect(screen.getByText(t.cartes_frappe)).toBeTruthy();
    expect(container.querySelector('.verdict.ok')).not.toBeNull();
    expect(container.querySelector('s')?.textContent).toBe('Murmelkat');
    expect(container.querySelector('b')?.textContent).toBe('Murmelkrat');
    expect(screen.queryByRole('button', { name: t.cartes_aussi_juste })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.cartes_suivante }));
    expect(onReponse).toHaveBeenCalledTimes(1);
    expect(onReponse).toHaveBeenCalledWith(true, 'saisie');
  });

  it('une_saisie_exacte_n_affiche_pas_la_saisie_barree', () => {
    const { container } = rendreDansLeCours(
      <Posee unite={LONG} saisie onReponse={vi.fn()} />,
      contexteDeTest(),
    );
    saisir('murmelkrat');
    expect(screen.getByText(t.cartes_juste)).toBeTruthy();
    expect(screen.queryByText(t.cartes_frappe)).toBeNull();
    expect(container.querySelector('s')).toBeNull();
  });

  it('une_saisie_fausse_garde_le_bouton_de_correction_et_corrigee', () => {
    const onReponse = vi.fn();
    rendreDansLeCours(<Posee unite={LONG} saisie onReponse={onReponse} />, contexteDeTest());
    saisir('Zimbolwesp');
    expect(screen.queryByText(t.cartes_frappe)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.cartes_aussi_juste }));
    expect(onReponse).toHaveBeenCalledWith(true, 'corrigee');
  });

  it('une_reponse_admise_differente_du_recto_affiche_la_saisie_non_barree_et_le_recto', () => {
    const autre = { ...LONG, reponses: ['Brummelwicht'] };
    const { container } = rendreDansLeCours(
      <Posee unite={autre} saisie onReponse={vi.fn()} />,
      contexteDeTest(),
    );
    saisir('Brummelwicht');
    expect(screen.getByText(t.cartes_juste)).toBeTruthy();
    expect(container.querySelector('s')).toBeNull();
    const saisieAffichee = [...container.querySelectorAll('.verdict span')].find(
      (e) => e.textContent === 'Brummelwicht',
    );
    expect(saisieAffichee).toBeTruthy();
    const recto = container.querySelector('b');
    expect(recto?.textContent).toBe('Murmelkrat');
    // La saisie vient avant le recto.
    expect(saisieAffichee?.compareDocumentPosition(recto as Element)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('une_saisie_qui_ne_differe_que_par_un_repli_de_digramme_n_affiche_pas_la_saisie', () => {
    const { container } = rendreDansLeCours(
      <Posee unite={{ ...LONG, reponse: 'Grünwurm' }} saisie onReponse={vi.fn()} />,
      contexteDeTest(),
    );
    saisir('Gruenwurm');
    expect(screen.getByText(t.cartes_juste)).toBeTruthy();
    expect(container.querySelectorAll('.verdict span')).toHaveLength(1);
  });

  it('une_saisie_egale_au_recto_a_la_casse_pres_n_affiche_pas_la_saisie', () => {
    const { container } = rendreDansLeCours(
      <Posee unite={LONG} saisie onReponse={vi.fn()} />,
      contexteDeTest(),
    );
    saisir('MURMELKRAT');
    expect(container.querySelectorAll('.verdict span')).toHaveLength(1);
    expect(container.querySelector('s')).toBeNull();
  });
  it('une_carte_retournee_montre_son_aide_au_verso_sans_etre_rebelle', () => {
    rendreDansLeCours(<Posee unite={AVEC_AIDE} onReponse={vi.fn()} />, contexteDeTest());
    expect(bloc()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: t.cartes_retourner }));

    expect(screen.getByText(t.aide_titre)).toBeTruthy();
    expect(screen.getByText(AIDE)).toBeTruthy();
    const carte = document.querySelector('.card') as HTMLElement;
    const reponses = document.querySelector('.answer') as HTMLElement;
    expect(carte.compareDocumentPosition(bloc() as Element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      (bloc() as Element).compareDocumentPosition(reponses) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('une_saisie_fausse_montre_l_aide_avec_le_verdict', () => {
    rendreDansLeCours(<Posee unite={AVEC_AIDE} saisie onReponse={vi.fn()} />, contexteDeTest());
    expect(bloc()).toBeNull();

    saisir('Zimbolwesp');

    expect(screen.getByText(t.cartes_fausse)).toBeTruthy();
    expect(screen.getByText(t.aide_titre)).toBeTruthy();
    expect(screen.getByText(AIDE)).toBeTruthy();
  });

  it('l_aide_d_une_saisie_fausse_est_dans_la_carte_avant_weiter', () => {
    rendreDansLeCours(<Posee unite={AVEC_AIDE} saisie onReponse={vi.fn()} />, contexteDeTest());
    saisir('Zimbolwesp');

    const aide = bloc() as Element;
    const suivante = screen.getByRole('button', { name: t.cartes_suivante });
    expect(aide.closest('.card')).not.toBeNull();
    expect(aide.closest('.card')?.contains(suivante)).toBe(true);
    expect(aide.compareDocumentPosition(suivante)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('une_saisie_presque_juste_montre_l_aide', () => {
    rendreDansLeCours(<Posee unite={AVEC_AIDE} saisie onReponse={vi.fn()} />, contexteDeTest());

    saisir('Murmelkrattt');

    expect(screen.getByText(t.cartes_presque)).toBeTruthy();
    expect(screen.getByText(AIDE)).toBeTruthy();
  });

  it('la_réponse_d_une_autre_carte_se_dit_et_compte_fausse', () => {
    const autre = { ...AVEC_AIDE, id: 'autre:inverse', carte: 'autre', question: 'Ein Topf' };
    const index = indexerReponses([AVEC_AIDE, { ...autre, reponse: 'Murmelkraft' }]);
    const onReponse = vi.fn();
    const contexte = contexteDeTest();
    rendreDansLeCours(<Posee unite={AVEC_AIDE} saisie onReponse={onReponse} />, {
      ...contexte,
      cours: { ...contexte.cours, index },
    });

    saisir('Murmelkraft');

    expect(screen.getByText(t.cartes_autre)).toBeTruthy();
    expect(screen.queryByText(t.cartes_presque)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.cartes_suivante }));
    expect(onReponse).toHaveBeenCalledWith(false, 'saisie');
  });

  it('une_saisie_juste_ne_montre_pas_l_aide', () => {
    rendreDansLeCours(<Posee unite={AVEC_AIDE} saisie onReponse={vi.fn()} />, contexteDeTest());

    saisir('murmelkrat');

    expect(screen.getByText(t.cartes_juste)).toBeTruthy();
    expect(bloc()).toBeNull();
  });

  it('une_saisie_toleree_ne_montre_pas_l_aide_sauf_a_un_rebelle', () => {
    const cas: [typeof AVEC_AIDE, string, string][] = [
      [AVEC_AIDE, 'Murmelkat', t.cartes_frappe],
      [GRUENWURM_AIDE, 'Grunwurm', t.cartes_frappe],
      [GRUENWURM_AIDE, 'Gruenwurm', t.cartes_juste],
    ];
    for (const rebelle of [false, true]) {
      for (const [unite, saisie, verdict] of cas) {
        cleanup();
        rendreDansLeCours(
          <Posee unite={unite} saisie rebelle={rebelle} onReponse={vi.fn()} />,
          contexteDeTest(),
        );
        saisir(saisie);
        expect(screen.getByText(verdict)).toBeTruthy();
        expect(bloc() !== null).toBe(rebelle);
      }
    }
  });

  it('une_carte_sans_aide_ne_montre_rien_apres_une_faute', () => {
    rendreDansLeCours(<Posee unite={LONG} saisie onReponse={vi.fn()} />, contexteDeTest());

    saisir('Zimbolwesp');

    expect(screen.getByText(t.cartes_fausse)).toBeTruthy();
    expect(bloc()).toBeNull();
  });

  it('la_confusion_s_affiche_apres_une_faute_sans_etre_rebelle', () => {
    const confondue = { ...LONG, confonduAvec: HERZ.id };
    rendreDansLeCours(<Posee unite={confondue} saisie onReponse={vi.fn()} />, contexteDeTest());

    saisir('Zimbolwesp');

    expect(screen.getByText(t.cartes_fausse)).toBeTruthy();
    expect(screen.getByText(/Nicht verwechseln mit:/)).toBeTruthy();
    expect(screen.getByText(HERZ.question)).toBeTruthy();
  });

  describe('une carte difficile qui a une jumelle (M30)', () => {
    const colonnes = () =>
      [...document.querySelectorAll('.jumelles > div')].map((carte) =>
        [...carte.children].map((cote) => cote.textContent),
      );
    const JUMELLE = { confonduAvec: 'c1000002' };
    // Posée du verso vers le recto, une définition à tiret se pose raccourcie.
    const ENTIERE = 'Hohlmuskel – pumpt Blut durch den Körper';
    const cours = coursAvecChampsDeCarte(coursServiDeTest(), HERZ.id, { verso: ENTIERE });
    const poser = (rebelle: boolean, unite: UniteDeCarte, saisie = true) => {
      rendreDansLeCours(
        <Posee unite={unite} saisie={saisie} rebelle={rebelle} onReponse={vi.fn()} />,
        contexteDeTest({ cours }),
      );
    };
    const INVERSE = { ...HERZ_INVERSE, ...JUMELLE, question: 'Hohlmuskel' };
    const LES_DEUX = [
      ['Herz', ENTIERE],
      ['Leber', expect.any(String)],
    ];

    it('apres_une_faute_les_deux_se_lisent_cote_a_cote_avec_ce_qui_les_distingue', () => {
      poser(true, { ...INVERSE, aide: 'Nur eines davon schlägt.' });
      expect(colonnes()).toEqual([]);
      saisir('Zimbolwesp');
      expect(colonnes()).toEqual(LES_DEUX);
      expect(bloc()?.textContent).toContain('Nur eines davon schlägt.');
      expect(screen.queryByText(/Nicht verwechseln mit:/)).toBeNull();
    });

    it('retournee_aussi_dans_l_un_et_l_autre_sens', () => {
      for (const unite of [INVERSE, { ...HERZ, ...JUMELLE }]) {
        cleanup();
        poser(true, unite, false);
        fireEvent.click(screen.getByRole('button', { name: t.cartes_retourner }));
        expect(colonnes()).toEqual(LES_DEUX);
      }
    });

    it('juste_ou_sans_etre_difficile_la_jumelle_reste_sur_une_ligne', () => {
      poser(true, { ...LONG, ...JUMELLE });
      saisir(LONG.reponse);
      expect(colonnes()).toEqual([]);
      expect(screen.getByText(/Nicht verwechseln mit:/)).toBeTruthy();
      cleanup();
      poser(false, { ...LONG, ...JUMELLE });
      saisir('Zimbolwesp');
      expect(colonnes()).toEqual([]);
      expect(screen.getByText(/Nicht verwechseln mit:/)).toBeTruthy();
    });

    it('sans_jumelle_la_correction_ne_change_pas', () => {
      poser(true, AVEC_AIDE);
      saisir('Zimbolwesp');
      expect(bloc()).not.toBeNull();
      expect(colonnes()).toEqual([]);
    });
  });

  it('la_paire_d_une_carte_retournee_est_dans_la_barre_de_reponse_et_elle_seule', () => {
    rendreDansLeCours(<Posee unite={HERZ} onReponse={vi.fn()} />, contexteDeTest());
    // La carte se touche pour se retourner : elle n'a pas de barre.
    expect(barres()).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: t.cartes_retourner }));

    // Ni le signalement, ni la carte : les deux boutons qui jugent, dans leur ordre.
    expect(barres()).toHaveLength(1);
    expect(boutonsDeLaBarre()).toEqual([t.cartes_pas_su, t.cartes_su]);
    expect(barres()[0].firstElementChild?.className).toBe('answer');
  });

  it('pruefen_d_une_carte_a_saisir_est_dans_la_barre_et_reste_dans_son_formulaire', () => {
    rendreDansLeCours(<Posee unite={HERZ_INVERSE} saisie onReponse={vi.fn()} />, contexteDeTest());

    expect(barres()).toHaveLength(1);
    expect(boutonsDeLaBarre()).toEqual([t.cartes_verifier]);
    const [barre] = barres();
    expect(barre.parentElement?.matches('form.typed')).toBe(true);
    // Après le champ, comme aujourd'hui : l'ordre du focus ne change pas.
    expect(barre.previousElementSibling?.tagName).toBe('INPUT');
    expect(barre.querySelector('button')?.getAttribute('type')).toBe('submit');
  });

  it('la_suite_d_une_saisie_est_dans_la_barre_dans_sa_carte_sans_le_bouton_qui_corrige', () => {
    rendreDansLeCours(<Posee unite={HERZ_INVERSE} saisie onReponse={vi.fn()} />, contexteDeTest());
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), { target: { value: 'Xyz' } });
    fireEvent.click(screen.getByRole('button', { name: t.cartes_verifier }));

    // « Meine Antwort war auch richtig » reste dans son verdict, le signalement après la carte.
    expect(screen.getByRole('button', { name: t.cartes_aussi_juste })).toBeTruthy();
    expect(barres()).toHaveLength(1);
    expect(boutonsDeLaBarre()).toEqual([t.cartes_suivante]);
    const [barre] = barres();
    expect(barre.parentElement?.className).toBe('card');
    expect(barre.previousElementSibling?.className).toContain('verdict');
    const suite = screen.getByRole('button', { name: t.cartes_suivante });
    expect(suite.className).toBe('primary');
    expect(document.getElementById(suite.getAttribute('aria-describedby') ?? '')).not.toBeNull();
    expect(document.activeElement).toBe(suite);
  });

  it('deux_touches_du_clavier_de_suite_comptent_sans_attendre_la_barre', () => {
    const onReponse = vi.fn();
    rendreDansLeCours(<Posee unite={HERZ} onReponse={onReponse} />, contexteDeTest());

    touche(' ');
    // La barre vient de paraître : elle n'écoute pas encore le doigt (U2-D15), mais le clavier si.
    expect(barres()[0].hasAttribute('data-sourde')).toBe(true);
    touche('2');

    expect(onReponse).toHaveBeenCalledWith(true, 'retournee');
  });

  it('la_place_gardee_a_la_barre_s_en_va_avec_la_carte', () => {
    garderUnePlace();
    rendreDansLeCours(<Posee unite={HERZ} onReponse={vi.fn()} />, contexteDeTest());
    expect(placeGardee()).not.toBe('');

    cleanup();

    expect(placeGardee()).toBe('');
  });

  it('le_bloc_d_une_carte_retournee_porte_sa_marque_sa_carte_et_son_aide_et_rien_d_autre', () => {
    rendreDansLeCours(<Posee unite={AVEC_AIDE} rebelle onReponse={vi.fn()} />, contexteDeTest());
    fireEvent.click(screen.getByRole('button', { name: t.cartes_retourner }));

    // Ni la paire, qui est dans la barre, ni le signalement, ni la ligne des touches (U2-D17).
    expect(blocs()).toHaveLength(1);
    expect(elementsDuBloc()).toEqual(['rebelle', 'card flip', 'hors-ecran', 'aide']);
    expect(blocs()[0].querySelector('.barre-reponse, .signaler, .kbd')).toBeNull();
    expect(document.querySelector('.signaler')).not.toBeNull();
  });

  it('le_bloc_d_une_carte_a_saisir_porte_sa_carte_entiere', () => {
    rendreDansLeCours(<Posee unite={AVEC_AIDE} saisie onReponse={vi.fn()} />, contexteDeTest());
    saisir('x');

    // Le verdict, l'aide et la suite sont dans la carte ; le signalement et les touches la suivent.
    expect(elementsDuBloc()).toEqual(['card']);
    expect(blocs()[0].querySelector('.verdict')).not.toBeNull();
    expect(blocs()[0].querySelector('.aide')).not.toBeNull();
    expect(blocs()[0].querySelector('.signaler, .kbd')).toBeNull();
  });

  it('la_carte_se_place_a_son_arrivee_quand_elle_se_retourne_et_a_la_carte_suivante', () => {
    const defiler = ecranOuToutDepasse();
    const remplacer = poserPuisRemplacer(
      <Posee unite={HERZ} onReponse={vi.fn()} />,
      contexteDeTest(),
    );
    expect(defiler).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: t.cartes_retourner }));
    expect(defiler).toHaveBeenCalledTimes(2);

    // La carte suivante arrive dans le même composant, sans le remonter.
    remplacer(<Posee unite={LONG} onReponse={vi.fn()} />);
    expect(defiler).toHaveBeenCalledTimes(3);

    // Un rendu de plus de la même carte ne déplace rien.
    remplacer(<Posee unite={LONG} onReponse={vi.fn()} />);
    expect(defiler).toHaveBeenCalledTimes(3);
  });

  it('la_carte_a_saisir_se_place_quand_son_verdict_parait', () => {
    const defiler = ecranOuToutDepasse();
    rendreDansLeCours(<Posee unite={LONG} saisie onReponse={vi.fn()} />, contexteDeTest());
    expect(defiler).toHaveBeenCalledTimes(1);

    saisir('x');
    expect(defiler).toHaveBeenCalledTimes(2);
  });

  it('une_phrase_fausse_nomme_le_mot_en_cause', () => {
    const phrase = {
      ...HERZ_INVERSE,
      langueApprise: 'de' as const,
      question: 'Je peins une grenouille.',
      reponse: 'Ich male einen Frosch.',
    };
    const mots = () => document.querySelector('.verdict small')?.textContent;
    const rendre = (saisie: string) => {
      cleanup();
      rendreDansLeCours(<Posee unite={phrase} saisie onReponse={vi.fn()} />, contexteDeTest());
      saisir(saisie);
    };
    rendre('Ich male eine Frosch');
    expect(mots()).toBe('Achte auf dieses Wort: einen');
    rendre('Ich male da einen Frosch');
    expect(mots()).toBe('Ein Wort zu viel: da');
    rendre('Nein');
    expect(mots()).toBeUndefined();
    // Juste, sans sa ponctuation : rien à nommer, et la saisie n'est pas « une autre réponse ».
    rendre('ich male, einen Frosch');
    expect(mots()).toBeUndefined();
    expect(document.querySelector('.verdict')?.textContent).not.toContain('ich male,');
  });
});

describe('une autre carte (H1-D7)', () => {
  it('ce_qui_etait_tape_ne_passe_pas_a_la_carte_suivante', () => {
    const AUTRE = unites.find((u) => u.sens === 'inverse' && u.id !== HERZ_INVERSE.id);
    if (AUTRE === undefined) throw new Error('cours de test changé');
    const poser = (unite: UniteDeCarte) => (
      <ContexteDuCours.Provider value={contexteDeTest()}>
        <Posee unite={unite} saisie onReponse={() => {}} />
      </ContexteDuCours.Provider>
    );
    const { rerender } = render(poser(HERZ_INVERSE));
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Her' } });
    rerender(poser(HERZ_INVERSE));
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('Her');
    rerender(poser(AUTRE));
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('');
  });
});

describe('dire d’abord la réponse d’une définition manquée (M33)', () => {
  const JUSTE = reponseDeTest(1, HERZ.id, true, '2026-10-15T08:00:00+02:00');
  const MANQUEE = reponseDeTest(2, HERZ.id, false, '2026-10-16T08:00:00+02:00');
  const RESUE = reponseDeTest(3, HERZ.id, true, '2026-10-17T08:00:00+02:00');
  const apres = (...evenements: Evenement[]) => contexteDeTest({ evenements });
  const poser = (
    contexte = apres(JUSTE, MANQUEE),
    unite: UniteDeCarte = HERZ,
    reste: { saisie?: boolean; niveau?: Cran } = {},
  ) => {
    cleanup();
    rendreDansLeCours(
      <QuestionCarte
        unite={unite}
        saisie={false}
        etat={ETAT_DE_CARTE_NEUF}
        onEtat={vi.fn()}
        onReponse={vi.fn()}
        {...reste}
      />,
      contexte,
    );
  };
  const invite = () => screen.queryByText(t.cartes_dire_d_abord) !== null;

  it('l_invitation_prend_la_place_de_l_indice_et_se_lit_avec_la_question', () => {
    poser();
    expect(document.querySelectorAll('.card .hint')).toHaveLength(1);
    expect(document.querySelector('.card .hint')?.textContent).toBe(
      `${t.cartes_dire_d_abord}${t.cartes_dire_d_abord_suite}`,
    );
    expect(screen.queryByText(t.cartes_indice)).toBeNull();
    const decrite = screen.getByRole('button', { name: t.cartes_retourner });
    const lus = (decrite.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '');
    expect(lus.join(' ')).toContain(HERZ.question);
    expect(lus.join(' ')).toContain(t.cartes_dire_d_abord);
  });

  it('seule_la_derniere_reponse_compte', () => {
    poser(contexteDeTest());
    expect(invite(), 'une carte neuve').toBe(false);
    poser(apres(JUSTE));
    expect(invite(), 'sue').toBe(false);
    poser(apres(JUSTE, MANQUEE, RESUE));
    expect(invite(), 'sue depuis').toBe(false);
    poser(apres(MANQUEE));
    expect(invite(), 'manquée dès la première fois').toBe(true);
  });

  it('une_faute_a_un_niveau_haut_n_est_pas_une_definition_manquee', () => {
    poser(
      apres(JUSTE, reponseHauteDeTest(2, HERZ.id, 'discerner', false, '2026-10-16T08:00:00+02:00')),
    );
    expect(invite()).toBe(false);
    poser(apres(JUSTE, MANQUEE), HERZ, { niveau: 'discerner' });
    expect(invite(), 'la question d’un niveau haut').toBe(false);
    poser(apres(JUSTE, MANQUEE), HERZ, { niveau: 'retenir' });
    expect(invite(), 'la définition d’une notion à niveaux').toBe(true);
  });

  it('ni_l_autre_sens_ni_une_langue_ni_la_musique', () => {
    const inverse = { ...MANQUEE, unite: HERZ_INVERSE.id } as Evenement;
    poser(apres(inverse), HERZ_INVERSE);
    expect(invite(), 'un terme, retourné').toBe(false);
    poser(apres(inverse), HERZ_INVERSE, { saisie: true });
    expect(invite(), 'un terme, tapé').toBe(false);
    poser(apres(MANQUEE), { ...HERZ, langueApprise: 'de' });
    expect(invite(), 'un cours de langue').toBe(false);
    poser(apres(MANQUEE), { ...HERZ, musique: { question: undefined } as never });
    expect(invite(), 'un extrait de musique').toBe(false);
  });
});
