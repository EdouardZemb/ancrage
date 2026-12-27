// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BORD_ESTOMPE,
  bordDeLaBarre,
  defilementPourVoir,
  suivreLeBord,
} from './barre-d-onglets.js';

/*
 * Le défilement de la barre des onglets (R40) et son bord estompé (U2-D24), calculés à part :
 * happy-dom ne calcule aucune géométrie. Une barre de 200 px de large, dont les onglets, de 80 px,
 * tiennent en 800 px : elle défile de 0 à 600.
 */
const LARGEUR = 200;
const CONTENU = 800;
const barre = (scrollLeft: number, scrollWidth = CONTENU) => ({
  scrollLeft,
  clientWidth: LARGEUR,
  scrollWidth,
});
const onglet = (debut: number, largeur = 80) => ({ debut, largeur });

describe('bordDeLaBarre', () => {
  it('une_barre_au_debut_s_estompe_a_la_fin', () => {
    expect(bordDeLaBarre(barre(0))).toStrictEqual({ debut: false, fin: true });
  });

  it('une_barre_au_milieu_s_estompe_des_deux_cotes', () => {
    expect(bordDeLaBarre(barre(300))).toStrictEqual({ debut: true, fin: true });
  });

  it('une_barre_a_la_fin_s_estompe_au_debut', () => {
    expect(bordDeLaBarre(barre(600))).toStrictEqual({ debut: true, fin: false });
  });

  // Un défilement s'arrête à une fraction de pixel de son bout : à un pixel près, il y est.
  it('a_un_demi_pixel_d_un_bout_la_barre_y_est', () => {
    expect(bordDeLaBarre(barre(0.5))).toStrictEqual({ debut: false, fin: true });
    expect(bordDeLaBarre(barre(1))).toStrictEqual({ debut: false, fin: true });
    expect(bordDeLaBarre(barre(1.5))).toStrictEqual({ debut: true, fin: true });
    expect(bordDeLaBarre(barre(599.5))).toStrictEqual({ debut: true, fin: false });
    expect(bordDeLaBarre(barre(599))).toStrictEqual({ debut: true, fin: false });
    expect(bordDeLaBarre(barre(598.5))).toStrictEqual({ debut: true, fin: true });
  });

  it('une_barre_qui_tient_entiere_ne_s_estompe_pas', () => {
    expect(bordDeLaBarre(barre(0, LARGEUR))).toStrictEqual({ debut: false, fin: false });
    // Un contenu plus large d'un pixel au plus : rien n'est hors de vue.
    expect(bordDeLaBarre(barre(0, LARGEUR + 1))).toStrictEqual({ debut: false, fin: false });
    expect(bordDeLaBarre(barre(0, LARGEUR + 2))).toStrictEqual({ debut: false, fin: true });
  });
});

describe('defilementPourVoir', () => {
  it('onglet_hors_de_vue_a_droite_s_arrete_avant_le_bord_estompe', () => {
    // L'onglet va de 400 à 480 ; la barre montre 0 à 200 : il vient à 24 px du bord droit.
    expect(defilementPourVoir(barre(0), onglet(400))).toBe(480 - LARGEUR + BORD_ESTOMPE);
    expect(defilementPourVoir(barre(0), onglet(400))).toBe(304);
    // À cheval sur le bord droit : le défilement le plus court.
    expect(defilementPourVoir(barre(0), onglet(150))).toBe(54);
  });

  it('onglet_hors_de_vue_a_gauche_s_arrete_avant_le_bord_estompe', () => {
    // La barre montre 300 à 500 ; l'onglet va de 40 à 120 : il vient à 24 px du bord gauche.
    expect(defilementPourVoir(barre(300), onglet(40))).toBe(16);
    // À cheval sur le bord gauche.
    expect(defilementPourVoir(barre(300), onglet(250))).toBe(226);
  });

  // Du côté où il ne reste aucun onglet, rien ne s'estompe : l'onglet vient au bord même.
  it('le_dernier_onglet_vient_au_bord_meme', () => {
    expect(defilementPourVoir(barre(0), onglet(720))).toBe(600);
    // À un pixel de la fin, la barre y va : elle ne s'arrête pas à un bord qui s'estomperait.
    expect(defilementPourVoir(barre(0), onglet(695))).toBe(600);
    expect(defilementPourVoir(barre(0), onglet(694))).toBe(598);
  });

  it('le_premier_onglet_vient_au_bord_meme', () => {
    expect(defilementPourVoir(barre(300), onglet(0))).toBe(0);
    expect(defilementPourVoir(barre(300), onglet(20))).toBe(0);
    // À un pixel du début, la barre y va.
    expect(defilementPourVoir(barre(300), onglet(25))).toBe(0);
    expect(defilementPourVoir(barre(300), onglet(26))).toBe(2);
  });

  it('onglet_deja_hors_des_bords_estompes_rien_ne_bouge', () => {
    // Au début, seul le bord droit s'estompe : l'onglet se voit de 0 à 176.
    expect(defilementPourVoir(barre(0), onglet(0))).toBe(0);
    expect(defilementPourVoir(barre(0), onglet(96))).toBe(0);
    // Au milieu, les deux : il se voit de 124 à 276.
    expect(defilementPourVoir(barre(100), onglet(124))).toBe(100);
    expect(defilementPourVoir(barre(100), onglet(196))).toBe(100);
    // À la fin, seul le bord gauche : il se voit jusqu'à 800.
    expect(defilementPourVoir(barre(600), onglet(720))).toBe(600);
    expect(defilementPourVoir(barre(600), onglet(624))).toBe(600);
  });

  it('onglet_dans_un_bord_estompe_en_sort', () => {
    // De 100 à 180, il entre de 4 px dans le bord droit.
    expect(defilementPourVoir(barre(0), onglet(100))).toBe(4);
    // De 120 à 200, il entre de 4 px dans le bord gauche d'une barre qui montre 100 à 300.
    expect(defilementPourVoir(barre(100), onglet(120))).toBe(96);
    // À la fin, le bord gauche seul s'estompe.
    expect(defilementPourVoir(barre(600), onglet(620))).toBe(596);
  });

  it('onglet_trop_large_pour_tenir_entre_les_bords_montre_son_debut', () => {
    // 180 px ne tiennent pas dans les 152 px que laissent les deux bords.
    expect(defilementPourVoir(barre(0), onglet(300, 180))).toBe(276);
    expect(defilementPourVoir(barre(500), onglet(300, 180))).toBe(276);
    expect(defilementPourVoir(barre(300), onglet(0, 180))).toBe(0);
    // Plus large que la barre même.
    expect(defilementPourVoir(barre(0), onglet(300, 260))).toBe(276);
    // Entier au début de la barre, où un seul bord s'estompe, il ne bouge pas.
    expect(defilementPourVoir(barre(0), onglet(0, 170))).toBe(0);
  });

  // Mesuré au sous-pixel près, l'onglet ramené n'entre pas d'une fraction dans le bord estompé.
  it('onglet_au_sous_pixel_arrondi_vers_l_exterieur', () => {
    // L'onglet va de 400,3 à 480,8 : la barre montre 305 à 505, et s'estompe à partir de 481.
    expect(defilementPourVoir(barre(0), onglet(400.3, 80.5))).toBe(305);
    // L'onglet commence à 40,6 : la barre commence à 16, et s'estompe jusqu'à 40.
    expect(defilementPourVoir(barre(300), onglet(40.6))).toBe(16);
    // Déjà hors des bords au sous-pixel près : rien ne bouge.
    expect(defilementPourVoir(barre(100), onglet(124.5, 151.5))).toBe(100);
  });

  it('une_barre_qui_tient_entiere_ne_defile_pas', () => {
    expect(defilementPourVoir(barre(0, LARGEUR), onglet(120))).toBe(0);
  });
});

describe('suivreLeBord', () => {
  /** Une barre dont la géométrie se règle à la main : happy-dom n'en calcule aucune. */
  function barreMesuree(scrollLeft: number, scrollWidth = CONTENU) {
    const element = document.createElement('div');
    const mesures = { scrollLeft, clientWidth: LARGEUR, scrollWidth };
    for (const nom of ['scrollLeft', 'clientWidth', 'scrollWidth'] as const) {
      Object.defineProperty(element, nom, { get: () => mesures[nom] });
    }
    document.body.append(element);
    return { element, mesures };
  }

  let observateurs: { rappel: () => void; arrete: boolean; cible?: Element }[] = [];
  let polices: () => void = () => {};

  beforeEach(() => {
    observateurs = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        readonly etat: (typeof observateurs)[number];
        constructor(rappel: () => void) {
          this.etat = { rappel, arrete: false };
          observateurs.push(this.etat);
        }
        observe(cible: Element) {
          this.etat.cible = cible;
        }
        disconnect() {
          this.etat.arrete = true;
        }
      },
    );
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        ready: new Promise<void>((tenir) => {
          polices = tenir;
        }),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
    document.body.replaceChildren();
  });

  /** Laisse passer les observateurs de mutations et les promesses. */
  const laisserPasser = () => new Promise((suite) => setTimeout(suite, 0));

  it('le_bord_s_ecrit_sur_la_barre_des_le_depart', () => {
    const { element } = barreMesuree(0);
    suivreLeBord(element);
    expect(element.dataset.estompe).toBe('fin');
  });

  it('une_barre_qui_tient_entiere_ne_porte_rien', () => {
    const { element } = barreMesuree(0, LARGEUR);
    suivreLeBord(element);
    expect(element.hasAttribute('data-estompe')).toBe(false);
  });

  it('le_bord_suit_le_defilement', () => {
    const { element, mesures } = barreMesuree(0);
    suivreLeBord(element);
    mesures.scrollLeft = 300;
    element.dispatchEvent(new Event('scroll'));
    expect(element.dataset.estompe).toBe('debut fin');
    mesures.scrollLeft = 600;
    element.dispatchEvent(new Event('scroll'));
    expect(element.dataset.estompe).toBe('debut');
  });

  it('le_bord_suit_la_taille_de_la_barre', () => {
    const { element, mesures } = barreMesuree(0);
    suivreLeBord(element);
    expect(observateurs.map(({ cible }) => cible)).toStrictEqual([element]);
    mesures.clientWidth = CONTENU;
    observateurs[0].rappel();
    expect(element.hasAttribute('data-estompe')).toBe(false);
  });

  it('le_bord_suit_le_nombre_d_onglets_et_leur_texte', async () => {
    const { element, mesures } = barreMesuree(0, LARGEUR);
    const premier = document.createElement('button');
    premier.textContent = 'un';
    element.append(premier);
    suivreLeBord(element);
    expect(element.hasAttribute('data-estompe')).toBe(false);

    mesures.scrollWidth = CONTENU;
    element.append(document.createElement('button'));
    await laisserPasser();
    expect(element.dataset.estompe).toBe('fin');

    mesures.scrollWidth = LARGEUR;
    (premier.firstChild as Text).data = 'u';
    await laisserPasser();
    expect(element.hasAttribute('data-estompe')).toBe(false);
  });

  // Les polices arrivent après le premier rendu, et élargissent les onglets sans que la taille de
  // la barre change.
  it('le_bord_se_relit_a_l_arrivee_des_polices', async () => {
    const { element, mesures } = barreMesuree(0, LARGEUR);
    suivreLeBord(element);
    mesures.scrollWidth = CONTENU;
    polices();
    await laisserPasser();
    expect(element.dataset.estompe).toBe('fin');
  });

  it('un_navigateur_sans_polices_a_attendre_suit_quand_meme_le_bord', () => {
    Reflect.deleteProperty(document, 'fonts');
    const { element } = barreMesuree(300);
    suivreLeBord(element);
    expect(element.dataset.estompe).toBe('debut fin');
  });

  it('une_barre_partie_n_ecoute_plus_rien', async () => {
    const { element, mesures } = barreMesuree(0);
    const arreter = suivreLeBord(element);
    arreter();
    // Un observateur arrêté ne rappelle plus.
    expect(observateurs[0].arrete).toBe(true);

    mesures.scrollLeft = 300;
    element.dispatchEvent(new Event('scroll'));
    expect(element.dataset.estompe).toBe('fin');
    element.append(document.createElement('button'));
    await laisserPasser();
    expect(element.dataset.estompe).toBe('fin');
    polices();
    await laisserPasser();
    expect(element.dataset.estompe).toBe('fin');
  });
});
