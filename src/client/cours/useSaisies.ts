/*
 * Les saisies des fiches remplies avant leur correction, pour l'écran d'un cours (lot F4, F4-E8) :
 * lues de l'appareil, et les gestes qui les changent. Les onglets les reçoivent par le contexte du
 * cours, et ne touchent jamais la base eux-mêmes.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SaisiesDeFiche, ValeurSaisie } from '../../domaine/feuilles/saisies.js';
import { baseDeLaPage } from '../stockage/base-de-la-page.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import {
  ecrireLaSaisie,
  fichesAvecSaisies,
  lireLesSaisies,
  rendreLaFiche,
  retirerLaSaisie,
} from '../stockage/saisies-locales.js';
import { horodatageLocal } from './useProgression.js';

export interface SaisiesDuCours {
  /** Les saisies de chaque fiche qui en a ; vide tant qu'elles ne sont pas lues. */
  fiches: ReadonlyMap<string, SaisiesDeFiche>;
  /**
   * Les saisies de la personne et du cours sont lues (ou illisibles) : avant, l'écran n'ouvre aucune
   * fiche, car un champ ouvert vide remplacerait la saisie gardée à la première frappe.
   */
  lues: boolean;
  /**
   * Range la saisie d'un élément, à l'heure de l'appareil ; une valeur vide la retire. `false` si
   * l'appareil n'a pas pu la ranger : l'écran le dit.
   */
  ecrire(fiche: string, element: string, valeur: ValeurSaisie): Promise<boolean>;
  /** Retire la saisie d'un élément, même d'une fiche rendue (F4-C3). */
  retirer(fiche: string, element: string): Promise<boolean>;
  /** « Abgeben » : la fiche ne change plus. */
  rendre(fiche: string): Promise<boolean>;
}

const AUCUNE: ReadonlyMap<string, SaisiesDeFiche> = new Map();

/**
 * La saisie gardée de l'élément `id` (la question ouverte d'une fiche corrigée, F4-C3), et la fiche
 * qui la porte ; `undefined` s'il n'y en a pas.
 */
export function saisieGardee(
  fiches: ReadonlyMap<string, SaisiesDeFiche>,
  id: string,
): { fiche: string; texte: string } | undefined {
  for (const [fiche, { elements }] of fiches) {
    const valeur = elements[id]?.valeur;
    if (typeof valeur === 'string') return { fiche, texte: valeur };
  }
  return undefined;
}

/** Les fiches qui ont des saisies, rangées dans `fiches` : une fiche sans rien n'y est pas. */
function avec(
  fiches: ReadonlyMap<string, SaisiesDeFiche>,
  fiche: string,
  saisies: SaisiesDeFiche,
): ReadonlyMap<string, SaisiesDeFiche> {
  const suivantes = new Map(fiches);
  if (!saisies.rendue && Object.keys(saisies.elements).length === 0) suivantes.delete(fiche);
  else suivantes.set(fiche, saisies);
  return suivantes;
}

/**
 * Les saisies de `personne` dans le cours `cours`. Elles sont relues à chaque `relecture` nouvelle :
 * le jugement d'une fiche corrigée (`useProgression`) en retire. Une lecture croisée par un geste
 * est refaite, pour ne pas effacer ce geste.
 */
export function useSaisies(personne: string, cours: string, relecture: number): SaisiesDuCours {
  const [fiches, setFiches] = useState<ReadonlyMap<string, SaisiesDeFiche>>(AUCUNE);
  const [lues, setLues] = useState(false);
  // Compte les gestes : une lecture lancée avant un geste ne l'écrase pas.
  const gestes = useRef(0);
  const generation = useRef(0);
  // La personne et le cours des saisies tenues : une relecture du même cours les garde affichées
  // jusqu'à ce qu'elle finisse ; seul un autre cours, ou une autre personne, les vide d'abord.
  const tenues = useRef('');

  useEffect(() => {
    const lancee = ++generation.current;
    const cle = `${personne}/${cours}`;
    if (tenues.current !== cle) {
      tenues.current = cle;
      setFiches(AUCUNE);
      setLues(false);
    }
    void (async () => {
      try {
        const base = await baseDeLaPage();
        for (;;) {
          const avant = gestes.current;
          const lu = new Map<string, SaisiesDeFiche>();
          for (const fiche of await fichesAvecSaisies(base, personne, cours)) {
            lu.set(fiche, await lireLesSaisies(base, personne, cours, fiche));
          }
          if (lancee !== generation.current) return;
          if (avant !== gestes.current) continue;
          setFiches(lu);
          setLues(true);
          return;
        }
      } catch {
        // Illisibles : la liste les montre vides, les gestes diront s'ils passent.
        if (lancee === generation.current) setLues(true);
      }
    })();
  }, [personne, cours, relecture]);

  const geste = useCallback(
    async (fiche: string, changer: (base: BaseLocale) => Promise<SaisiesDeFiche>) => {
      gestes.current += 1;
      const lancee = generation.current;
      try {
        const saisies = await changer(await baseDeLaPage());
        if (lancee === generation.current) setFiches((avant) => avec(avant, fiche, saisies));
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const ecrire = useCallback(
    (fiche: string, element: string, valeur: ValeurSaisie) =>
      geste(fiche, (base) =>
        ecrireLaSaisie(base, personne, cours, fiche, element, valeur, horodatageLocal(Date.now())),
      ),
    [geste, personne, cours],
  );
  const retirer = useCallback(
    (fiche: string, element: string) =>
      geste(fiche, (base) => retirerLaSaisie(base, personne, cours, fiche, element)),
    [geste, personne, cours],
  );
  const rendre = useCallback(
    (fiche: string) => geste(fiche, (base) => rendreLaFiche(base, personne, cours, fiche)),
    [geste, personne, cours],
  );

  return useMemo(
    () => ({ fiches, lues, ecrire, retirer, rendre }),
    [fiches, lues, ecrire, retirer, rendre],
  );
}
