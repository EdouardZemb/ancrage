/*
 * Une tâche d'orthographe (`orthographe`) : chaque mot est montré sous sa forme fautive, et l'on tape
 * la bonne graphie. Un mot répond aussitôt (`t.pruefen`) : la casse et les accents comptent, pas les
 * espaces de bord (F1-D4). Le champ n'a ni majuscule automatique ni correcteur, car la graphie tapée
 * est celle qui est jugée. Chaque mot jugé est rendu aussitôt à l'onglet (R17). Une saisie vide (ou
 * faite d'espaces) est ignorée : ce n'est pas une réponse fausse, elle n'est jamais enregistrée (R16).
 *
 * Ce qui a été tapé vit dans la mémoire de l'onglet, rangé par identifiant de mot (`null` tant que
 * le mot attend).
 */
import type { MotACorriger } from '../../../domaine/contenu/modele.js';
import { egalOrthographe } from '../../../domaine/feuilles/correction.js';
import { SaisieDeLaReponse } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { Signaler } from '../questions/Signaler.js';
import { idDuVerdict, Repere, VerdictCache } from '../questions/Verdict.js';
import { CLE_FEUILLES, type PropsDeTache, useEtatDesElements } from './tache.js';

export function TacheOrthographe(props: PropsDeTache<'orthographe'>) {
  const { tache, onRepondu } = props;
  const { useEtatDOnglet } = useCours();
  const [saisies, changer] = useEtatDesElements<MotACorriger, string | null>(
    tache,
    tache.mots,
    () => null,
  );

  // Les textes tapés sans « Prüfen » : on les retrouve en revenant à la tâche.
  const [brouillons, garder] = useEtatDOnglet<Record<string, string>>(
    `${CLE_FEUILLES}/${tache.id}/brouillons`,
    () => ({}),
    (textes) =>
      tache.mots.some(({ id }) => saisies[id] === null && (textes[id] ?? '').trim() !== ''),
  );

  const verifier = (mot: MotACorriger, saisie: string) => {
    if (saisies[mot.id] !== null || saisie.trim() === '') return;
    changer(mot.id, saisie);
    onRepondu([{ id: mot.id, juste: egalOrthographe(saisie, mot.reponse), mode: 'saisie' }]);
  };

  return (
    <>
      {tache.mots.map((mot) => {
        const saisie = saisies[mot.id];
        const juste = saisie !== null && egalOrthographe(saisie, mot.reponse);
        return (
          <div key={mot.id} class="element">
            <p class="enonce">{mot.fautif}</p>
            {saisie === null && (
              <SaisieDeLaReponse
                etiquette={mot.fautif}
                sansFocus
                brouillon={{
                  texte: brouillons[mot.id] ?? '',
                  garder: (texte) => garder({ ...brouillons, [mot.id]: texte }),
                }}
                onVerifier={(tapee) => verifier(mot, tapee)}
              />
            )}
            <div id={idDuVerdict(mot.id)} role="status">
              {saisie !== null && (
                <div class={juste ? 'verdict ok' : 'verdict ko'}>
                  <VerdictCache juste={juste} />
                  {!juste && (
                    <>
                      <Repere de="donnee" />
                      <s>{saisie}</s>
                      <Repere de="bonne" />
                    </>
                  )}
                  <b>{mot.reponse}</b>
                </div>
              )}
            </div>
            {saisie !== null && <Signaler element={mot.id} quoi={mot.fautif} />}
          </div>
        );
      })}
    </>
  );
}
