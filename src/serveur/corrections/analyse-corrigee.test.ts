import { describe, expect, it } from 'vitest';
import { cartesSituees } from '../../domaine/corrections/cours-corrige.js';
import { coursDExemple, DOSSIER_EXEMPLE } from '../contenus/exemple.disque.fixture.js';
import { analyserAPart, analyserIci } from './analyse-corrigee.js';

const CARTE = 'pg1458ga';
const FICHIER = 'kueche/cartes/03-zubereitung.yaml';
const corriger = (recto: string) => [
  { fichier: FICHIER, carte: CARTE, valeurs: { recto }, verifieLe: null },
];

describe('le contrôle d’un cours corrigé', () => {
  it('le_processus_a_part_rend_le_meme_cours_que_le_controle_sur_place', async () => {
    const ici = await analyserIci(DOSSIER_EXEMPLE)(corriger('überbrühen'));
    const ailleurs = await analyserAPart(DOSSIER_EXEMPLE)(corriger('überbrühen'));

    expect(ailleurs).toStrictEqual(ici);
    expect(ici.erreurs).toStrictEqual([]);
    expect(ici.cours?.id).toBe(coursDExemple().id);
    const carte = ici.cours && cartesSituees(ici.cours).get(CARTE)?.carte;
    expect(carte).toMatchObject({ recto: 'überbrühen', statut: 'à vérifier' });
  }, 30_000);

  it('un_cours_refuse_rend_ses_erreurs_sans_cours', async () => {
    const refuse = await analyserIci(DOSSIER_EXEMPLE)(corriger('rüsten'));

    expect(refuse).not.toHaveProperty('cours');
    expect(refuse.erreurs).toMatchObject([{ fichier: FICHIER }]);
  });

  it('un_processus_en_echec_rejette', async () => {
    const inconnue = [{ ...corriger('x')[0], carte: 'zzzzzzz1' }];

    await expect(analyserAPart(DOSSIER_EXEMPLE)(inconnue)).rejects.toThrow('introuvable');
  }, 30_000);

  it('un_processus_trop_long_rejette', async () => {
    const presse = analyserAPart(DOSSIER_EXEMPLE, { delai: 1 });

    await expect(presse(corriger('x'))).rejects.toThrow('SIGKILL');
  });

  it('un_processus_sans_assez_de_memoire_rejette', async () => {
    const etroit = analyserAPart(DOSSIER_EXEMPLE, { memoire: 5 });

    await expect(etroit(corriger('x'))).rejects.toThrow('sans réponse');
  }, 30_000);
});
