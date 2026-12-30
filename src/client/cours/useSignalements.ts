/*
 * Les signalements d'une erreur de contenu, pour l'écran d'un cours (ADR-0016). Un signalement est
 * d'abord rangé sur l'appareil, puis envoyé : tout de suite, à l'ouverture du cours, au retour du
 * réseau, au passage en arrière-plan et au retour au premier plan.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Motif } from '../../domaine/signalements.js';
import { envoyerSignalement } from '../api.js';
import { installerDeclencheurs } from '../declencheurs.js';
import { sessionVerifiee } from '../session-verifiee.js';
import { baseDeLaPage } from '../stockage/base-de-la-page.js';
import { ajouterSignalement, envoyerLesSignalements } from '../stockage/signalements-locaux.js';

export interface SignalementsDuCours {
  /** Les éléments signalés depuis l'ouverture du cours : leur bouton ne revient pas. */
  faits: ReadonlySet<string>;
  /** Signale l'élément ; `false` si l'appareil n'a pas pu le ranger. Ne rejette jamais. */
  signaler(element: string, motif: Motif): Promise<boolean>;
}

const AUCUN: ReadonlySet<string> = new Set();

export function useSignalements(personne: string, cours: string): SignalementsDuCours {
  const [faits, setFaits] = useState(AUCUN);
  // Un envoi à la fois ; un signalement donné pendant l'envoi part avec lui, ou juste après.
  const enCours = useRef(false);
  const redemande = useRef(false);

  const envoyer = useCallback(async () => {
    redemande.current = true;
    await sessionVerifiee();
    if (enCours.current) return;
    enCours.current = true;
    try {
      while (redemande.current) {
        redemande.current = false;
        await envoyerLesSignalements(await baseDeLaPage(), personne, cours, (signalement) =>
          envoyerSignalement(cours, signalement, personne),
        );
      }
    } catch {
      // L'appareil ne se lit pas : le prochain déclencheur réessaiera.
    } finally {
      enCours.current = false;
    }
  }, [personne, cours]);

  useEffect(() => {
    setFaits(AUCUN);
    void envoyer();
    return installerDeclencheurs(() => void envoyer());
  }, [envoyer]);

  const signaler = useCallback(
    async (element: string, motif: Motif) => {
      try {
        // Un UUID version 4 : une version 7 porterait l'heure du geste (ADR-0016).
        const signalement = { id: crypto.randomUUID(), element, motif };
        await ajouterSignalement(await baseDeLaPage(), personne, cours, signalement);
      } catch {
        return false;
      }
      setFaits((avant) => new Set([...avant, element]));
      void envoyer();
      return true;
    },
    [envoyer, personne, cours],
  );

  return useMemo(() => ({ faits, signaler }), [faits, signaler]);
}
