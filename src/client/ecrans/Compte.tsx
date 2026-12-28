import { useLayoutEffect, useState } from 'preact/hooks';
import { nomAfficheValide } from '../../domaine/nom-affiche.js';
import { listerCours, modifierMoi } from '../api.js';
import { EchecDeChargement, LienInterne, MessageErreur, SeulementEnLigne } from '../composants.js';
import { useAction, useApp, useChargement, useRelanceAuRetour } from '../contexte.js';
import { formater } from '../cours/textes-cours.js';
import { ToutesLesNouveautes } from '../EncartNouveautes.js';
import { signalerNom } from '../passkeys-signal.js';
import { refusDuNom } from '../refus-du-nom.js';
import { cheminDOuverture } from '../routeur.js';
import { declarerSeance } from '../seance.js';
import { LANGUES, type Langue } from '../textes.js';
import { lireSignalements } from './admin-commun.js';
import { ChoixApparence } from './CompteApparence.js';
import { SectionDeconnexion, useDeconnexion } from './CompteDeconnexion.js';
import { SectionDonnees, useActionDonnees } from './CompteDonnees.js';

/**
 * Le compte d'une personne connectée (`/compte`, l'ancien accueil) : son nom, les cours qu'elle a
 * le droit de voir (leurs titres viennent de l'API ; chacun mène à son cours), le nom affiché
 * qu'elle peut changer, la langue de l'interface, le mode clair ou sombre de l'appareil
 * (`ChoixApparence`), les liens vers ses appareils et l'administration
 * (propriétaire seulement), la déconnexion (`SectionDeconnexion`), et ses données (1e-D4, 1e-D5) :
 * leur export, et la suppression du compte (`SectionDonnees`). L'en-tête de l'application y mène
 * depuis tout écran. Les nouveautés de l'application s'y relisent (A1-D7).
 *
 * Le nom affiché (1e-D6) suit la règle du serveur, appliquée avant la requête (`nomAfficheValide`).
 * Une fois enregistré, il devient celui de l'écran et de l'appareil (`definirMoi`), et le
 * téléphone l'apprend pour les passkeys (`signalerNom`). Le nom et la langue se changent au nom de
 * la personne de l'écran (`modifierMoi`) : si la session est devenue celle d'une autre personne
 * (un autre onglet, sur un téléphone partagé), rien n'est changé, ni sur l'écran, ni sur le
 * téléphone, et l'application passe en reconnexion. Seul un profil qui nomme la personne de
 * l'écran est pris et signalé.
 *
 * La déconnexion et les données ont leurs fichiers (1f-D14). L'écran garde ce qu'il partage avec
 * elles. D'abord, un seul geste à la fois : l'opération en cours de l'une des trois actions
 * (`occupe`) désactive tous les boutons, ceux des sections comprises. Ensuite, le choix de la
 * langue prend l'action de la déconnexion (`useDeconnexion`), donc son message d'échec, et retire
 * son bouton d'abandon (1e-D11).
 *
 * Tant que l'écran est occupé, il déclare une séance retenue (2b-D5) : la nouvelle version de
 * l'application attend, car un rechargement couperait une déconnexion ou une suppression du compte
 * en cours. Un changement de nom ou de langue en cours la retient de même, le temps d'une requête.
 */
export function Compte() {
  const { t, langue, moi, definirMoi, horsLigne } = useApp();
  // La liste nomme la personne affichée : sous la session d'une autre, le serveur ne rend rien
  // (R36), et l'application passe en reconnexion.
  const cours = useChargement(async () => (moi === undefined ? [] : listerCours(moi.id)));
  // Pour le propriétaire, le nombre d'éléments signalés (AD2-D3). Un échec se tait : l'administration
  // le dira. Le compte d'une autre personne ne demande rien.
  const signales = useChargement(async () =>
    moi?.proprietaire ? (await lireSignalements()).length : 0,
  );
  const nbSignales = signales.donnees ?? 0;
  useRelanceAuRetour(cours);
  useRelanceAuRetour(signales);
  // Le nom, la déconnexion et les données ont chacun leur message d'échec, sous leurs boutons.
  const nomAction = useAction();
  const deconnexion = useDeconnexion();
  const donneesAction = useActionDonnees();
  const [nom, setNom] = useState(moi?.nomAffiche ?? '');
  const [nomRefuse, setNomRefuse] = useState(false);
  // Un seul geste à la fois : une opération en cours désactive tous les boutons.
  const occupe = deconnexion.action.occupe || nomAction.occupe || donneesAction.occupe;
  // `useLayoutEffect`, comme l'écran du cours (2a-R3) : la séance prend fin au rendu même qui suit
  // l'opération, et non à l'affichage suivant.
  useLayoutEffect(() => (occupe ? declarerSeance(() => 'retenue') : undefined), [occupe]);
  // Hors ligne, ce qui appelle le serveur est inactif, et l'écran le dit une fois (U5-D5).
  const eteint = occupe || horsLigne;

  if (moi === undefined) {
    return null;
  }

  const choisirLangue = (choix: Langue) => {
    deconnexion.setEnAttente(undefined);
    return deconnexion.action.lancer(async () => {
      definirMoi(await modifierMoi(moi.id, { langue: choix }));
    });
  };

  const enregistrerLeNom = (evenement: Event) => {
    evenement.preventDefault();
    // La règle du serveur, appliquée avant la requête : le message dit ce qu'elle attend.
    const nomAffiche = nomAfficheValide(nom);
    if (nomAffiche === undefined) {
      setNomRefuse(true);
      return;
    }
    setNomRefuse(false);
    void nomAction.lancer(async () => {
      // Le profil rendu nomme la personne de l'écran (`modifierMoi` refuse sinon) : c'est son nom
      // que le téléphone apprend, jamais celui d'une autre.
      const modifie = await modifierMoi(moi.id, { nomAffiche });
      definirMoi(modifie);
      setNom(modifie.nomAffiche);
      // Sans attendre, et sans bruit : le signal ne retient rien (1e-D6).
      void signalerNom(modifie);
    });
  };

  return (
    <>
      <h2>
        {t.bonjour} {moi.nomAffiche}
      </h2>

      <SeulementEnLigne />

      <section aria-labelledby="titre-cours">
        <h3 id="titre-cours">{t.cours_titre}</h3>
        <EchecDeChargement message={cours.erreur} reessayer={() => cours.recharger()} />
        {cours.donnees === undefined && cours.erreur === undefined && <p>{t.chargement}</p>}
        {cours.donnees?.length === 0 && <p>{t.cours_aucun}</p>}
        {cours.donnees !== undefined && cours.donnees.length > 0 && (
          <ul class="liste" data-testid="liste-cours">
            {cours.donnees.map((unCours) => (
              <li key={unCours.id}>
                <LienInterne vers={cheminDOuverture(unCours.id)}>{unCours.titre}</LienInterne>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav class="menu" aria-label="ancrage">
        <LienInterne vers="/appareils">{t.appareils_titre}</LienInterne>
        {moi.proprietaire && (
          <LienInterne vers="/admin">
            {t.admin_lien}
            {nbSignales > 0 && (
              <>
                {' '}
                <span class="badge">
                  {nbSignales === 1
                    ? t.admin_signalements_un
                    : formater(t.admin_signalements, { n: nbSignales })}
                </span>
              </>
            )}
          </LienInterne>
        )}
      </nav>

      <section aria-labelledby="titre-nom">
        <h3 id="titre-nom">{t.nom_titre}</h3>
        <form onSubmit={enregistrerLeNom} noValidate>
          <label for="compte-nom-affiche">{t.nom_affiche}</label>
          <input
            id="compte-nom-affiche"
            name="nom-affiche"
            type="text"
            value={nom}
            autocomplete="off"
            autocapitalize="words"
            enterkeyhint="done"
            aria-invalid={nomRefuse}
            aria-describedby={nomRefuse ? 'compte-nom-affiche-erreur' : undefined}
            onInput={(evenement) => setNom(evenement.currentTarget.value)}
          />
          {nomRefuse && (
            <p class="erreur" id="compte-nom-affiche-erreur" role="alert">
              {refusDuNom(t, nom)}
            </p>
          )}
          <button type="submit" class="principal" disabled={eteint}>
            {t.enregistrer}
          </button>
          {!horsLigne && <MessageErreur message={nomAction.erreur} />}
        </form>
      </section>

      <fieldset class="choix-langue">
        <legend>{t.langue_interface}</legend>
        <div class="accoles">
          {LANGUES.map((code) => (
            <button
              key={code}
              type="button"
              class="accole"
              aria-pressed={langue === code}
              disabled={eteint}
              onClick={() => choisirLangue(code)}
            >
              {t[`langue_${code}`]}
            </button>
          ))}
        </div>
        {/* Ce choix ne traduit pas un cours, qui est écrit dans sa langue (U2-D27). */}
        <p class="muted">{t.langue_des_cours}</p>
      </fieldset>

      <ChoixApparence />

      <ToutesLesNouveautes />

      <SectionDeconnexion moi={moi} etat={deconnexion} occupe={occupe} />
      <SectionDonnees moi={moi} action={donneesAction} occupe={eteint} />
    </>
  );
}
