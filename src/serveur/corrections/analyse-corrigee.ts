/*
 * Le contrôle d'un cours corrigé (ED1-D4) : les corrections écrites dans le texte des fichiers, puis le
 * même contrôle que celui du dépôt de données. Seul le cours corrigé se relit : une correction ne
 * touche ni les autres cours, ni un identifiant, donc rien de ce que garde `ids.lock`.
 *
 * Il prend une seconde sur un grand cours : en service, il tourne dans un processus à part (ED1-D5).
 */
import { fork } from 'node:child_process';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import type { ErreurContenu } from '../../domaine/contenu/erreurs.js';
import type { Cours } from '../../domaine/contenu/modele.js';
import { FICHIER_NOTICE } from '../../domaine/contenu/notice.js';
import { FICHIER_VERROU } from '../../domaine/contenu/verrou.js';
import { type CarteCorrigee, ecrireCorrections } from '../../domaine/corrections/ecrire.js';
import { lireFichiersContenus } from '../contenus/chargeur.js';

export interface CoursCorrige {
  /** Absent si le contrôle refuse. */
  cours?: Cours;
  erreurs: ErreurContenu[];
}

/** Contrôle un cours avec ces corrections. Les fichiers se relisent à chaque fois : ils ne changent pas. */
export type Analyser = (corrigees: readonly CarteCorrigee[]) => Promise<CoursCorrige>;

export interface DemandeDAnalyse {
  /** Le dossier du contenu. */
  dossier: string;
  /** Les cartes corrigées d'un seul cours. */
  corrigees: readonly CarteCorrigee[];
}

export type ReponseDAnalyse = { corrige: CoursCorrige } | { echec: string };

export function analyserCorrige({ dossier, corrigees }: DemandeDAnalyse): CoursCorrige {
  const duCours = corrigees[0].fichier.split('/')[0];
  const fichiers = [...lireFichiersContenus(dossier)].filter(
    ([chemin]) => chemin.startsWith(`${duCours}/`) || chemin === FICHIER_NOTICE,
  );
  const resultat = analyserContenus(ecrireCorrections(new Map(fichiers), corrigees));
  const erreurs = resultat.erreurs.filter(({ fichier }) => fichier !== FICHIER_VERROU);
  return erreurs.length > 0 ? { erreurs } : { cours: resultat.cours[0], erreurs };
}

/** Le contrôle dans le fil de l'appelant : pour les tests. */
export const analyserIci =
  (dossier: string): Analyser =>
  async (corrigees) =>
    analyserCorrige({ dossier, corrigees });

// Un grand cours tient dans la moitié. Au-delà, le processus meurt et la demande échoue, sans que
// celui du serveur n'y perde rien.
const MEMOIRE_MO = 128;
const DELAI_MS = 60_000;

/**
 * Le contrôle dans un processus neuf, qui rend sa mémoire en finissant. Rejette s'il échoue, dépasse sa
 * mémoire, ou ne répond pas à temps. Il ne reçoit rien de l'environnement du serveur, qui a des secrets.
 */
export const analyserAPart =
  (dossier: string, { delai = DELAI_MS, memoire = MEMOIRE_MO } = {}): Analyser =>
  (corrigees) => {
    // Depuis la source (développement, tests), le module est en TypeScript, que `tsx` sait lire.
    const source = import.meta.url.endsWith('.ts');
    const module = new URL(`./processus-d-analyse.${source ? 'ts' : 'js'}`, import.meta.url);
    return new Promise<CoursCorrige>((resoudre, rejeter) => {
      const processus = fork(module, {
        env: {},
        execArgv: [`--max-old-space-size=${memoire}`, ...(source ? ['--import', 'tsx'] : [])],
        serialization: 'advanced',
        // Une panne de mémoire écrit une trace longue, et le refus la dit déjà.
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        timeout: delai,
        killSignal: 'SIGKILL',
      });
      processus.once('message', (reponse: ReponseDAnalyse) => {
        if ('corrige' in reponse) resoudre(reponse.corrige);
        else rejeter(new Error(`contrôle du cours corrigé : ${reponse.echec}`));
      });
      processus.once('error', rejeter);
      // Sans effet si le processus a répondu. `close` attend la fin du canal, donc le message.
      processus.once('close', (code, signal) => {
        rejeter(new Error(`contrôle du cours corrigé : arrêté sans réponse (${signal ?? code})`));
      });
      processus.send({ dossier, corrigees } satisfies DemandeDAnalyse, () => undefined);
    });
  };
