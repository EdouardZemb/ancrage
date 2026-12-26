import {
  type PublicKeyCredentialCreationOptionsJSON,
  startRegistration,
} from '@simplewebauthn/browser';
import { useState } from 'preact/hooks';
import { nomAfficheValide } from '../../domaine/nom-affiche.js';
import { appeler, type ReponseOptions } from '../api.js';
import { MessageErreur } from '../composants.js';
import { useAction, useApp } from '../contexte.js';
import { formater } from '../cours/textes-cours.js';
import { demanderPasskey } from '../erreurs.js';
import { marquerLesNouveautesVues } from '../nouveautes.js';
import { refusDuNom } from '../refus-du-nom.js';
import { naviguer } from '../routeur.js';
import { avecSynchronisationsSuspendues } from '../session-locale.js';
import { baseDeLaPage } from '../stockage/base-de-la-page.js';
import { LANGUES, type Langue, langueDuNavigateur, textes } from '../textes.js';
import { SiLeLienSert } from './lien-recu.js';

/**
 * L'invitation : le nom affiché et la langue, puis la création de la passkey, qui crée le compte.
 * Le texte de l'écran suit la langue que la personne choisit (au départ, celle du téléphone).
 *
 * Le nom validé part avec les options (1e-D6) : il devient l'étiquette de la passkey. C'est le même
 * que celui que la création du compte enverra ensuite, pour que la passkey porte le nom du compte.
 *
 * Le compte créé ouvre une session neuve, à la place de celle qui était peut-être ouverte : les
 * synchronisations sont suspendues jusqu'à ce que l'appareil soit à la nouvelle personne (R19).
 *
 * Sur un appareil qui a déjà un compte, l'écran le dit d'abord et mène aux cours : un second compte
 * ne reprend pas la progression du premier, et demande un geste de plus (M18-D2).
 */
export function Invitation(props: { jeton: string }) {
  const { moi, t } = useApp();
  // Le choix d'un autre compte tient pendant la création, qui change la personne de l'appareil.
  const [autreCompte, setAutreCompte] = useState(moi === undefined);
  if (moi === undefined || autreCompte) return <CreationDuCompte jeton={props.jeton} />;
  return (
    <section>
      <h2>{t.invitation_titre}</h2>
      <p>{formater(t.invitation_deja_un_compte, { nom: moi.nomAffiche })}</p>
      <button type="button" class="principal" onClick={() => naviguer('/', { remplacer: true })}>
        {t.invitation_mes_cours}
      </button>
      <p class="detail">{t.invitation_autre_compte_aide}</p>
      <button type="button" class="secondaire" onClick={() => setAutreCompte(true)}>
        {t.invitation_autre_compte}
      </button>
    </section>
  );
}

function CreationDuCompte(props: { jeton: string }) {
  const { actualiserMoi } = useApp();
  const [nom, setNom] = useState('');
  const [langue, setLangue] = useState<Langue>(() => langueDuNavigateur());
  const [nomRefuse, setNomRefuse] = useState(false);
  const t = textes[langue];
  const { occupe, erreur, lancer } = useAction(t);

  const creer = (evenement: Event) => {
    evenement.preventDefault();
    // La règle du serveur, appliquée avant de demander la passkey : un nom refusé après la
    // cérémonie laisserait sur le téléphone une passkey sans compte.
    const nomAffiche = nomAfficheValide(nom);
    if (nomAffiche === undefined) {
      setNomRefuse(true);
      return;
    }
    setNomRefuse(false);
    void lancer(async () => {
      const base = await baseDeLaPage().catch(() => undefined);
      await avecSynchronisationsSuspendues(base, async () => {
        const { options, ceremonie } = await appeler<
          ReponseOptions<PublicKeyCredentialCreationOptionsJSON>
        >('POST', '/api/auth/invitation/options', { jeton: props.jeton, nomAffiche });
        const reponse = await demanderPasskey(() => startRegistration({ optionsJSON: options }));
        await appeler('POST', '/api/auth/invitation', {
          jeton: props.jeton,
          ceremonie,
          nomAffiche,
          langue,
          reponse,
        });
        const moi = await actualiserMoi();
        // Un compte neuf n'a jamais connu l'application sans ses nouveautés (A1-D3).
        if (moi !== undefined) marquerLesNouveautesVues(moi.id);
        // Remplace l'entrée de l'historique : l'adresse porte le jeton, déjà consommé.
        naviguer('/', { remplacer: true });
      });
    });
  };

  return (
    <>
      <h2>{t.invitation_titre}</h2>
      <SiLeLienSert chemin="/api/auth/invitation/options" jeton={props.jeton} t={t}>
        <form onSubmit={creer} noValidate>
          <p>{t.invitation_intro}</p>

          <label for="nom-affiche">{t.nom_affiche}</label>
          <input
            id="nom-affiche"
            name="nom-affiche"
            type="text"
            value={nom}
            autocomplete="off"
            autocapitalize="words"
            enterkeyhint="done"
            aria-invalid={nomRefuse}
            aria-describedby={nomRefuse ? 'nom-affiche-erreur' : undefined}
            onInput={(evenement) => setNom(evenement.currentTarget.value)}
          />
          {nomRefuse && (
            <p class="erreur" id="nom-affiche-erreur" role="alert">
              {refusDuNom(t, nom)}
            </p>
          )}

          <fieldset class="choix-langue">
            <legend>{t.langue_choix}</legend>
            {LANGUES.map((code) => (
              <label key={code} class="choix">
                <input
                  type="radio"
                  name="langue"
                  value={code}
                  checked={langue === code}
                  onChange={() => setLangue(code)}
                />
                {textes[code][`langue_${code}`]}
              </label>
            ))}
          </fieldset>

          <p>{t.passkey_explication}</p>
          <button type="submit" class="principal" disabled={occupe}>
            {occupe ? t.creation_en_cours : t.creer_passkey}
          </button>
          <MessageErreur message={erreur} />
        </form>
      </SiLeLienSert>
    </>
  );
}
