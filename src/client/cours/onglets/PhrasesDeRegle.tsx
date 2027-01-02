/*
 * Les phrases d'une règle composée (lot LG6), dans les étapes de la journée : une révision, ou le bilan
 * d'une faute qui revient. Chaque réponse est juste, ou reçoit l'explication de la faute prévue qu'elle est,
 * ou la règle. Le journal garde la règle et le code de la faute, jamais la phrase (ADR-0027) : quitter ne
 * perd que la phrase posée, et la suivante vient du nombre de réponses déjà données.
 */
import { lireLangueApprise } from '../../../domaine/cartes/phrases.js';
import type { LangueApprise } from '../../../domaine/contenu/modele.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import type { PhraseComposee } from '../../../domaine/phrases/composer.js';
import { type Correction, corriger } from '../../../domaine/phrases/corriger.js';
import type { FamilleComposee, RevisionDeRegle } from '../../../domaine/phrases/regles-du-jour.js';
import { useCours } from '../contexte-cours.js';
import { QuestionDExercice, type ReponseDExercice } from '../questions/QuestionDExercice.js';
import { formater } from '../textes-cours.js';
import { CadreDEtape, useRangement } from './CadreDEtape.js';

export interface PhrasesEnCours {
  genre: 'phrases';
  famille: FamilleComposee;
  /** La phrase posée, puis celles qui suivent. */
  file: readonly PhraseComposee[];
  /** La faute que le bilan nomme, avant la première phrase. */
  faute?: string;
  reponse: (ReponseDExercice & Correction) | null;
  faites: number;
}

export function phrasesCommencees({ famille, phrases, faute }: RevisionDeRegle): PhrasesEnCours {
  return {
    genre: 'phrases',
    famille,
    file: phrases,
    ...(faute === undefined ? {} : { faute }),
    reponse: null,
    faites: 0,
  };
}

export function PhrasesDeRegle(props: {
  etat: PhrasesEnCours;
  changer(suivant: PhrasesEnCours | null): void;
}) {
  const { etat, changer } = props;
  const { t, cours } = useCours();
  const { ranger, finir } = useRangement(changer);
  const { famille, file, faute, reponse, faites } = etat;
  const { compose, libelle, regle } = famille;
  const phrase = file[0];
  if (phrase === undefined) return null;

  const titre = formater(t.etape_phrases_reste, {
    regle: libelle,
    faites,
    restantes: file.length,
  });
  if (faute !== undefined) {
    const { faute: _lue, ...suite } = etat;
    return (
      <CadreDEtape titre={titre} quitter={finir}>
        <div class="pretest">
          <p>
            <b>{faute}</b>
          </p>
          <p>{regle}</p>
          <div class="controls">
            <button type="button" class="primary" onClick={() => changer(suite)}>
              {t.etape_regle_lue}
            </button>
          </div>
        </div>
      </CadreDEtape>
    );
  }
  // Une étape ne se propose que dans un cours de langue.
  const langue = lireLangueApprise(cours.cours.langueApprise) as LangueApprise;
  const repondre = ({ donnee }: ReponseDExercice, mode: ModeDeReponse) => {
    const correction = corriger(donnee, phrase, langue, cours.index);
    ranger(compose.id, correction.juste, mode, correction.faute?.code);
    changer({ ...etat, reponse: { donnee, ...correction }, faites: faites + 1 });
  };
  const suivante = () => {
    const reste = file.slice(1);
    if (reste.length === 0) finir();
    else changer({ ...etat, file: reste, reponse: null });
  };
  const exercice = {
    id: compose.id,
    invite: phrase.invite,
    reponse: phrase.reponse,
    ...(compose.options === undefined ? {} : { options: compose.options }),
    regle: reponse?.faute?.explication ?? regle,
    statut: 'source' as const,
  };
  return (
    <CadreDEtape titre={titre} quitter={finir}>
      {/* Une phrase par clé : la saisie et le focus d'une phrase ne passent pas à la suivante. */}
      <QuestionDExercice
        key={phrase.invite}
        famille={famille}
        exercice={exercice}
        juger={(donnee) => corriger(donnee, phrase, langue, cours.index).juste}
        reponse={reponse}
        onReponse={repondre}
        onSuivante={suivante}
      />
    </CadreDEtape>
  );
}
