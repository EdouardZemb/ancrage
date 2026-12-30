/*
 * « Répondre à voix haute », avant une séance à écouter (E2-D9) : charger le modèle, dont la taille est
 * dite, choisir de répondre, ou l'effacer. Rien ne s'affiche si le serveur ne propose pas la voix, ou si
 * l'appareil n'en est pas capable.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { type DescriptionDuModele, lireLaVoix } from '../../api.js';
import { sessionVerifiee } from '../../session-verifiee.js';
import {
  appareilCapable,
  descriptionGardee,
  effacerLeModele,
  prendreLeModele,
} from '../../voix/modele.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';

type Etat =
  | { etape: 'rien' }
  | { etape: 'a-prendre'; modele: DescriptionDuModele; echec?: boolean }
  | { etape: 'prise'; part: number }
  | { etape: 'garde'; modele: DescriptionDuModele };

/**
 * Le modèle de l'appareil, s'il est celui du serveur. Sans réseau, celui de l'appareil sert ; que le
 * serveur n'en propose plus, il s'efface.
 */
async function regarder(): Promise<Etat> {
  if (!appareilCapable()) return { etape: 'rien' };
  const garde = await descriptionGardee();
  const propose = await sessionVerifiee()
    .then(() => lireLaVoix())
    .catch(() => garde);
  if (garde !== undefined && garde.empreinte === propose?.empreinte) {
    return { etape: 'garde', modele: garde };
  }
  if (garde !== undefined) await effacerLeModele();
  return propose === undefined ? { etape: 'rien' } : { etape: 'a-prendre', modele: propose };
}

const enMegaoctets = ({ taille }: DescriptionDuModele): number => Math.round(taille / 1_000_000);

export function ChoixDeLaVoix(props: { voulue: boolean; vouloir(voulue: boolean): void }) {
  const { t } = useCours();
  const [etat, setEtat] = useState<Etat>({ etape: 'rien' });
  const monte = useRef(true);
  useEffect(() => {
    regarder().then(
      (vu) => monte.current && setEtat(vu),
      () => undefined,
    );
    return () => {
      monte.current = false;
    };
  }, []);

  const prendre = async (modele: DescriptionDuModele) => {
    setEtat({ etape: 'prise', part: 0 });
    let suivant: Etat = { etape: 'garde', modele };
    try {
      let dit = 0;
      await prendreLeModele(modele, (part) => {
        // Des milliers de morceaux : un affichage par centième suffit.
        if (!monte.current || Math.floor(part * 100) === dit) return;
        dit = Math.floor(part * 100);
        setEtat({ etape: 'prise', part });
      });
    } catch {
      suivant = { etape: 'a-prendre', modele, echec: true };
    }
    if (!monte.current) return;
    setEtat(suivant);
    props.vouloir(suivant.etape === 'garde');
  };

  const effacer = async (modele: DescriptionDuModele) => {
    await effacerLeModele();
    props.vouloir(false);
    setEtat({ etape: 'a-prendre', modele });
  };

  if (etat.etape === 'rien') return null;
  return (
    <>
      <h3>{t.voix_titre}</h3>
      <p>{t.voix_erklaerung}</p>
      {etat.etape === 'a-prendre' && (
        <>
          {etat.echec && (
            <p class="erreur" role="alert">
              {t.voix_fehler_laden}
            </p>
          )}
          <div class="controls">
            <button type="button" class="ghost" onClick={() => void prendre(etat.modele)}>
              {formater(t.voix_laden, { n: enMegaoctets(etat.modele) })}
            </button>
          </div>
        </>
      )}
      {etat.etape === 'prise' && (
        <p role="status">{formater(t.voix_laedt, { n: Math.floor(etat.part * 100) })}</p>
      )}
      {etat.etape === 'garde' && (
        <div class="controls">
          <label class="inline">
            <input
              type="checkbox"
              checked={props.voulue}
              onChange={(e) => props.vouloir(e.currentTarget.checked)}
            />
            {t.voix_an}
          </label>
          <button type="button" class="ghost" onClick={() => void effacer(etat.modele)}>
            {formater(t.voix_loeschen, { n: enMegaoctets(etat.modele) })}
          </button>
        </div>
      )}
      <p class="muted">
        {t.voix_quelle}{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer">
          CC BY 4.0
        </a>
      </p>
    </>
  );
}
