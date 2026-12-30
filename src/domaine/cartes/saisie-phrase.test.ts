import { expect, it } from 'vitest';
import { jugerLaCarte } from './saisie.js';
import { motEnCause } from './saisie-phrase.js';
import { indexerReponses, type UniteDeCarte } from './unites.js';

/* Phrases factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

function phrase(reponse: string, reponses?: string[]): UniteDeCarte {
  return {
    id: `${reponse}:inverse`,
    carte: reponse,
    module: 'm1',
    numero: 1,
    type: 'p',
    sens: 'inverse',
    langueApprise: 'de',
    question: `question de ${reponse}`,
    reponse,
    ...(reponses === undefined ? {} : { reponses }),
  };
}

const enFrancais = (reponse: string): UniteDeCarte => ({
  ...phrase(reponse),
  langueApprise: 'fr',
});

const VERDICTS = {
  juste: { juste: true, presque: false, frappe: false },
  frappe: { juste: true, presque: false, frappe: true },
  presque: { juste: false, presque: true, frappe: false },
  faux: { juste: false, presque: false, frappe: false },
};

/** Le nom du verdict, dont les trois champs sont comparés. */
function juger(saisie: string, unite: UniteDeCarte, ...autres: UniteDeCarte[]): string {
  const jugement = JSON.stringify(jugerLaCarte(saisie, unite, indexerReponses([unite, ...autres])));
  const nom = Object.entries(VERDICTS).find(([, verdict]) => JSON.stringify(verdict) === jugement);
  return nom?.[0] ?? jugement;
}

it('une_phrase_exacte_ou_sans_ponctuation_est_juste', () => {
  const unite = phrase('Ja, der Frosch grüsst.', ['Klar, er grüsst']);
  expect(juger('Ja, der Frosch grüsst.', unite)).toBe('juste');
  expect(juger('ja der frosch gruesst', unite)).toBe('juste');
  expect(juger('Ja der Frosch grüßt', unite)).toBe('juste');
  expect(juger('Klar er grüsst', unite)).toBe('juste');
  // Un morceau de la phrase n'est pas la phrase.
  expect(juger('Ja', unite)).toBe('faux');
  expect(juger('', unite)).toBe('faux');
});

it('une_terminaison_ou_un_article_faux_n_est_pas_une_frappe', () => {
  for (const [attendu, saisie] of [
    ['Ich male einen Frosch.', 'Ich male einem Frosch'],
    ['Ich male einen Frosch.', 'Ich male eine Frosch'],
    ['Ich male keinen Frosch.', 'Ich male einen Frosch'],
    ['Ich male meinen Frosch.', 'Ich male deinen Frosch'],
    ['Wir malten gern.', 'Wir malen gern'],
    ['Du arbeitest viel.', 'Du arbeitet viel'],
    ['Der Fisch schwimmt.', 'Der Tisch schwimmt'],
    ['Er malt den Hund.', 'Er malt der Hund'],
  ]) {
    expect(juger(saisie, phrase(attendu)), saisie).toBe('presque');
  }
});

it('un_mot_outil_ne_se_confond_pas_avec_son_voisin', () => {
  for (const [attendu, saisie] of [
    ['Ich male keinen Hund.', 'Ich male kleinen Hund'],
    ['Ich male kleinen Hund.', 'Ich male keinen Hund'],
    ['Er malt unseren Hund.', 'Er malt unsseren Hund'],
    ['Er malt welche Hunde?', 'Er malt wellche Hunde'],
    ['Er hilft ihnen.', 'Er hilft ihhnen'],
    ['Keinen Hund malt er.', 'Kleinen Hund malt er'],
    ['Er malt seinen Hund.', 'Er malt seiinen Hund'],
    ['Il peint votre chien.', 'Il peint vottre chien'],
    ['Il ne peint aucune herbe.', 'Il ne peint auccune herbe'],
  ]) {
    expect(juger(saisie, phrase(attendu)), saisie).toBe('presque');
  }
  // Un mot qui en contient un garde sa tolérance.
  expect(juger('Er malt Unseriöses', phrase('Er malt Unserriöses'))).toBe('frappe');
  expect(juger('Er wohnt daheim', phrase('Er wohnt daaheim'))).toBe('frappe');
  expect(juger('Er trinkt Weein', phrase('Er trinkt Weeein'))).toBe('frappe');
});

it('en_francais_une_terminaison_fausse_n_est_pas_une_frappe', () => {
  for (const [attendu, saisie] of [
    ['Nous peignons ici.', 'Nous peignions ici'],
    ['Nous chanterons ici.', 'Nous chanterions ici'],
    ['Tu plongeais ici.', 'Tu plongerais ici'],
  ]) {
    expect(juger(saisie, enFrancais(attendu)), saisie).toBe('presque');
    // Le même français, en réponse au sens direct d'un cours d'allemand.
    expect(juger(saisie, { ...phrase(attendu), sens: 'direct' }), saisie).toBe('presque');
    // La règle de l'allemand, à trois lettres, les admettrait.
    expect(juger(saisie, phrase(attendu)), saisie).toBe('frappe');
    expect(juger(saisie, { ...enFrancais(attendu), sens: 'direct' }), saisie).toBe('frappe');
  }
  expect(juger('Nous chonterons ici', enFrancais('Nous chanterons ici.'))).toBe('frappe');
});

it('une_lettre_fausse_au_milieu_d_un_mot_long_est_une_frappe', () => {
  const unite = phrase('Der Frosch schwimmt heute.');
  expect(juger('Der Frosch schwemmt heute', unite)).toBe('frappe');
  expect(juger('Der Frosch schhwimmt heute', unite)).toBe('frappe');
  // Deux mots touchés, ou deux lettres : ce n'est plus une frappe.
  expect(juger('Der Frrosch schwemmt heute', unite)).toBe('presque');
  expect(juger('Der Frosch schwenmt heute', unite)).toBe('presque');
  // Le même début et la même fin ne suffisent pas.
  expect(juger('Der Frosch schlummt heute', unite)).toBe('presque');
  // La fin du mot dit la grammaire : une lettre qui la touche compte.
  expect(juger('Der Frosch schwimt heute', unite)).toBe('presque');
  // Cinq lettres des deux côtés ; quatre d'un seul ne suffisent pas.
  expect(juger('Der Sallat', phrase('Der Salat'))).toBe('frappe');
  expect(juger('Der Muund', phrase('Der Mund'))).toBe('presque');
  expect(juger('Der Mund', phrase('Der Muund'))).toBe('presque');
});

it('un_autre_mot_ou_une_autre_phrase_du_cours_n_est_pas_une_frappe', () => {
  const unite = phrase('Wir liegen hier.');
  expect(juger('Wir legen hier', unite)).toBe('frappe');
  expect(juger('Wir legen hier', unite, phrase('Sie legen Karten.'))).toBe('presque');
  const schon = phrase('Er ist schön.');
  expect(juger('Er ist schon', schon)).toBe('frappe');
  expect(juger('Er ist schon', schon, phrase('Er ist schon.'))).toBe('presque');
});

it('un_accent_oublie_se_tolere_mot_par_mot', () => {
  expect(juger('Fur schone Frosche', phrase('Für schöne Frösche'))).toBe('frappe');
  // Un mot écrit avec un digramme et un autre sans tréma, dans la même phrase.
  expect(juger('Fuer schone Frösche', phrase('Für schöne Frösche'))).toBe('frappe');
  // Un tréma, un « ß », une ligature ou une apostrophe dans la même phrase, ou dans le même mot.
  expect(juger('Schone Fusse', phrase('Schöne Füße'))).toBe('frappe');
  expect(juger('Tout ecoeure', phrase('Tout écœuré'))).toBe('frappe');
  expect(juger("l'ete, a l'ecole", phrase('L’été, à l’école'))).toBe('frappe');
  expect(juger('l‘ete a l’ecole', phrase("L'été, à l'école"))).toBe('frappe');
  // « a » ne vaut pas « ae », ni « u » « ue ».
  expect(juger('Die nue Tür', phrase('Die neue Tür'))).toBe('presque');
  expect(juger('Er mag Brat', phrase('Er mag Braet'))).toBe('presque');
  // La phrase entière compte, pas un seul de ses mots.
  expect(juger('Fur ihn', phrase('Für uns'))).not.toBe('frappe');
});

it('un_accent_de_trop_ne_se_tolere_pas', () => {
  expect(juger('Der Frösch malt', phrase('Der Frosch malt'))).not.toBe('frappe');
  expect(juger('Er mälte grün', phrase('Er malte grün'))).not.toBe('frappe');
  expect(juger('Er malte grun', phrase('Er malte grün'))).toBe('frappe');
  // « ue » vaut « ü » : l'accent est de trop sous cette écriture aussi.
  expect(juger('Der Froesch malt', phrase('Der Frosch malt'))).not.toBe('frappe');
  expect(juger('Die Schuele malt', phrase('Die Schule malt'))).not.toBe('frappe');
  // Un « e » oublié n'est pas un accent.
  expect(juger('Das béqueme Tier', phrase('Das bequeme Tier'))).not.toBe('frappe');
  expect(juger('La qustion verte', enFrancais('La question verte'))).toBe('frappe');
  expect(juger('Er maelte grün', phrase('Er malte grün'))).not.toBe('frappe');
  expect(juger('Le hérisson rève', enFrancais('Le hérisson rêvé'))).not.toBe('frappe');
  expect(juger('Le hérisson reve', enFrancais('Le hérisson rêvé'))).toBe('frappe');
  expect(juger('Le hérisson rêve', enFrancais('Le hérisson rêvé'))).toBe('frappe');
  expect(juger('Lete du hérisson', enFrancais('L’été du hérisson'))).toBe('frappe');
  expect(motEnCause('Der Frösch malt', phrase('Der Frosch malt'))).toEqual({
    role: 'attendu',
    mot: 'Frosch',
  });
});

it('une_capitale_ecrite_nue_accepte_son_accent', () => {
  expect(juger('Élan gris', enFrancais('Elan gris'))).toBe('frappe');
  expect(juger('Ça peint', enFrancais('Ca peint'))).toBe('frappe');
  expect(juger('L’Élan peint', enFrancais('L’Elan peint'))).toBe('frappe');
  // Ni une minuscule, ni une autre lettre du mot, ni un tréma.
  expect(juger('élan gris', enFrancais('elan gris'))).not.toBe('frappe');
  expect(juger('éLan gris', enFrancais('eLan gris'))).not.toBe('frappe');
  expect(juger('L’élan peint', enFrancais('L’elan peint'))).not.toBe('frappe');
  expect(juger('Pélle grise', enFrancais('Pelle grise'))).not.toBe('frappe');
  expect(juger('Äste malen', phrase('Aste malen'))).not.toBe('frappe');
});

it('un_nombre_ecrit_avec_un_autre_trait_se_tolere', () => {
  expect(juger('Der Frosch malt 2-3 Tage', phrase('Der Frosch malt 2–3 Tage'))).toBe('frappe');
  expect(juger('Der Frosch malt 2 - 3 Tage', phrase('Der Frosch malt 2-3 Tage'))).toBe('frappe');
  expect(juger('Nummer 079 12 34', phrase('Nummer 079-12-34'))).toBe('frappe');
  expect(juger('Nummer 0791234', phrase('Nummer 079 12 34'))).toBe('frappe');
  // Le trait n'est pas rien : « 2-3 » n'est pas « 23 ».
  expect(juger('Der Frosch malt 23 Tage', phrase('Der Frosch malt 2-3 Tage'))).not.toBe('frappe');
  expect(juger('Der Frosch malt 2-3 Tage', phrase('Der Frosch malt 23 Tage'))).not.toBe('frappe');
  expect(juger('Der Frosch malt B2', phrase('Der Frosch malt B-2'))).toBe('frappe');
  expect(juger('Der Frosch malt 2B', phrase('Der Frosch malt 2-B'))).toBe('frappe');
});

it('un_chiffre_change_n_est_pas_une_frappe', () => {
  for (const [attendu, saisie, mot] of [
    ['Der Frosch malt um 14:30 Uhr.', 'Der Frosch malt um 15:30 Uhr', '14:30'],
    ['Der Frosch kostet 12500 Franken.', 'Der Frosch kostet 13500 Franken', '12500'],
  ]) {
    expect(juger(saisie, phrase(attendu)), saisie).not.toBe('frappe');
    expect(motEnCause(saisie, phrase(attendu))).toEqual({ role: 'attendu', mot });
  }
});

it('une_autre_phrase_du_cours_a_un_accent_pres_nomme_son_mot', () => {
  expect(juger('Er malt grun', phrase('Er malt grün'), phrase('Er malt grun'))).not.toBe('frappe');
  expect(motEnCause('Er malt grun', phrase('Er malt grün'))).toEqual({
    role: 'attendu',
    mot: 'grün',
  });
});

it('une_espace_en_trop_ou_en_moins_se_tolere', () => {
  const unite = phrase('Der Frosch isst zu viel.');
  expect(juger('Der Frosch isst zuviel', unite)).toBe('frappe');
  expect(juger('Der Fro sch isst zu viel', unite)).toBe('frappe');
  for (const saisie of ['Mein Tee Glas ist da', 'Mein Teeglas ist da', 'Mein Tee-Glas-ist da']) {
    expect(juger(saisie, phrase('Mein Tee-Glas ist da.')), saisie).toBe('frappe');
  }
  expect(juger('Mein Tee-Glas-Set', phrase('Mein Tee Glas Set.'))).toBe('frappe');
});

it('une_autre_ecriture_de_la_carte_a_la_meme_tolerance', () => {
  const unite = phrase('Der Frosch schwimmt.', ['Die Kröte schwimmt.']);
  expect(juger('Die Krote schwimmt', unite)).toBe('frappe');
  expect(juger('Die Kröte schwemmt', unite)).toBe('frappe');
});

it('le_mot_remplace_ou_oublie_se_nomme_tel_qu_il_s_ecrit', () => {
  const unite = phrase('Ich male einen Frosch.');
  expect(motEnCause('ich male eine frosch', unite)).toEqual({ role: 'attendu', mot: 'einen' });
  expect(motEnCause('Ich male Frosch', unite)).toEqual({ role: 'attendu', mot: 'einen' });
  expect(motEnCause('Ich male einen', unite)).toEqual({ role: 'attendu', mot: 'Frosch' });
  expect(motEnCause('male einen Frosch', unite)).toEqual({ role: 'attendu', mot: 'Ich' });
});

it('un_mot_en_trop_se_nomme_tel_qu_il_fut_tape', () => {
  const unite = phrase('Ich male einen Frosch.');
  expect(motEnCause('Ich male da einen Frosch', unite)).toEqual({ role: 'en-trop', mot: 'da' });
  expect(motEnCause('Ich male einen Frosch Da', unite)).toEqual({ role: 'en-trop', mot: 'Da' });
});

it('un_accent_oublie_ne_cache_pas_le_mot_en_cause', () => {
  const unite = phrase('Ich höre einen Frosch.');
  expect(motEnCause('Ich hore eine Frosch', unite)).toEqual({ role: 'attendu', mot: 'einen' });
  expect(motEnCause('Ich hore Frosch', unite)).toEqual({ role: 'attendu', mot: 'einen' });
});

it('le_mot_en_cause_se_cherche_dans_toutes_les_ecritures', () => {
  const unite = phrase('Der Frosch malt gern Bilder.', ['Er malt einen Hund.']);
  expect(motEnCause('Er malt ein Hund', unite)).toEqual({ role: 'attendu', mot: 'einen' });
});

it('aucun_mot_n_est_nomme_quand_plus_d_un_manque_ou_que_la_reponse_n_en_a_qu_un', () => {
  const unite = phrase('Ich male einen Frosch.');
  for (const saisie of [
    '',
    'Ich male',
    'Du malst einen Frosch',
    'male einen Frosch Ich',
    'Ich male da so einen Frosch',
    'Frosch da so',
  ]) {
    expect(motEnCause(saisie, unite), saisie).toBeUndefined();
  }
  expect(motEnCause('Hund', phrase('Frosch'))).toBeUndefined();
  expect(motEnCause('der Frosch', phrase('Frosch'))).toBeUndefined();
  // Deux mots suffisent.
  expect(motEnCause('die Frosch', phrase('der Frosch'))).toEqual({ role: 'attendu', mot: 'der' });
});

it('hors_d_un_cours_de_langue_aucun_mot_n_est_nomme', () => {
  const { langueApprise: _, ...terme } = phrase('der Frosch');
  expect(motEnCause('die Frosch', terme)).toBeUndefined();
});

const enAnglais = (reponse: string, reponses?: string[]): UniteDeCarte => ({
  ...phrase(reponse, reponses),
  langueApprise: 'en',
});

it('en_anglais_une_forme_contractee_vaut_sa_forme_longue', () => {
  for (const [attendu, saisie] of [
    ['I’m painting.', 'I am painting'],
    ['I am painting.', "I'm painting"],
    ["I don't paint.", 'I do not paint'],
    ["She's painted it.", 'She has painted it'],
    ["She's painted it.", 'She is painted it'],
    ['She has painted it.', "She's painted it"],
    ["He'd paint.", 'He would paint'],
    ["He'd paint.", 'He had paint'],
  ]) {
    expect(juger(saisie, enAnglais(attendu)), saisie).toBe('juste');
  }
  // En entier, une forme ne vaut qu'elle-même.
  expect(juger('She is painted it', enAnglais('She has painted it.'))).not.toBe('juste');
  expect(juger('He had paint', enAnglais('He would paint.'))).toBe('faux');
  expect(juger("I'm painting", phrase('I am painting'))).not.toBe('juste');
});

it('en_anglais_la_grammaire_n_est_pas_une_frappe', () => {
  for (const [attendu, saisie, mot] of [
    ['He draws two spoons.', 'He draws two spoon', 'spoons'],
    ['It depends on the frog.', 'It depends of the frog', 'on'],
    ['She has painted here.', 'She as painted here', 'has'],
    ['He painted an owl.', 'He painted a owl', 'an'],
    ['They lived here.', 'They loved here', 'lived'],
    ['He walked through the pond.', 'He walked though the pond', 'through'],
    ["I'm used to painting.", 'I am used to paint', 'painting'],
    ['The frog brought it.', 'The frog bought it', 'brought'],
  ]) {
    expect(['presque', 'faux'], saisie).toContain(juger(saisie, enAnglais(attendu)));
    expect(motEnCause(saisie, enAnglais(attendu)), saisie).toEqual({ role: 'attendu', mot });
  }
  expect(motEnCause('I am agree', enAnglais('I agree.'))).toEqual({ role: 'en-trop', mot: 'am' });
  // Une autre lettre reste une frappe, aussi sous une forme contractée.
  expect(juger('The frog is woking', enAnglais('The frog is working.'))).toBe('frappe');
  expect(juger("The frog isn't woking", enAnglais('The frog is not working.'))).toBe('frappe');
  // Les couples de l'anglais ne valent que pour lui.
  expect(juger('Er mag talking', phrase('Er mag taking'))).toBe('frappe');
  // Le sens direct répond dans la langue du cours, sous la règle la plus stricte.
  const direct = { ...enAnglais('Nous peignons ici.'), sens: 'direct' as const };
  expect(juger('Nous peignions ici', direct)).toBe('presque');
});

it('en_anglais_une_apostrophe_oubliee_se_tolere_sauf_si_le_mot_en_devient_un_autre', () => {
  expect(juger('Im painting', enAnglais('I’m painting.'))).toBe('frappe');
  expect(juger('He dont paint', enAnglais("He don't paint."))).toBe('frappe');
  expect(juger('The frogs hat', enAnglais("The frog's hat."))).toBe('frappe');
  expect(juger('i’m painting', enAnglais("I'm painting."))).toBe('juste');
  for (const [attendu, saisie, mot] of [
    ["It's late.", 'Its late', "It's"],
    ['The owl eats its hat.', "The owl eats it's hat", 'its'],
    ["We're late.", 'Were late', "We're"],
    ['We’ll paint.', 'Well paint', 'We’ll'],
    ["He'll paint.", 'Hell paint', "He'll"],
    ["She'll paint.", 'Shell paint', "She'll"],
    ["I'll paint.", 'Ill paint', "I'll"],
    ["We'd paint.", 'Wed paint', "We'd"],
    ["I'd paint.", 'Id paint', "I'd"],
    ["She'd paint.", 'Shed paint', "She'd"],
    ["Let's paint.", 'Lets paint', "Let's"],
    ['Two frogs paint.', "Two frog's paint", 'frogs'],
  ]) {
    expect(juger(saisie, enAnglais(attendu)), saisie).toBe('presque');
    expect(motEnCause(saisie, enAnglais(attendu)), saisie).toEqual({ role: 'attendu', mot });
  }
  // Une autre réponse de la carte peut l'écrire ainsi.
  const deux = enAnglais("It's late.", ['Its late.']);
  expect(juger('Its late', deux)).toBe('juste');
  expect(juger('Its late', enAnglais("It's late.", ["Its' late."]))).toBe('presque');
  expect(juger('Im late', enAnglais("I'm, late", ["I'm late."]))).toBe('frappe');
});

it('en_anglais_chaque_lecture_et_chaque_reponse_compte', () => {
  // Une saisie ambiguë : une seule de ses lectures est proche.
  expect(juger("She's woking", enAnglais('She is working.'))).toBe('frappe');
  expect(juger("She's woking", enAnglais('She is working.'), enAnglais('She has woking.'))).toBe(
    'presque',
  );
  const accentue = enAnglais('She is résumé.');
  expect(juger("She's resume", accentue)).toBe('frappe');
  expect(juger("She's resume", accentue, enAnglais('She has resume.'))).toBe('presque');
  expect(juger("She's painted an ow", enAnglais('She has painted an owl.'))).toBe('presque');
  // Une réponse la refuse, l'autre la tolère.
  const deux = enAnglais("It's the frogs hat.", ["Its the frog's hat."]);
  expect(juger('Its the frogs hat', deux)).toBe('frappe');
  // Un mot juste, avec son apostrophe, n'est pas en faute.
  expect(juger("I'm sure we dont paint", enAnglais("I'm sure we don't paint."))).toBe('frappe');
  expect(juger('The frog', enAnglais('The frog paints.'))).toBe('faux');
  expect(juger('He is setting', enAnglais('He is sitting.'))).toBe('presque');
});

it('hors_de_l_anglais_l_apostrophe_ne_compte_pas', () => {
  const unite = phrase('Wie gehts dir?');
  expect(juger("Wie geht's dir", unite)).toBe('juste');
  expect(motEnCause("Wie geht's dir", unite)).toBeUndefined();
  const direct = { ...phrase('Nous chanterons ici.'), sens: 'direct' as const };
  expect(juger('Nous chonterons ici', direct)).toBe('frappe');
});

it('en_anglais_l_apostrophe_d_un_possesseur_se_juge_aussi_en_forme_longue', () => {
  const chapeau = enAnglais("It's the frog's hat.");
  expect(juger("It is the frog's hat", chapeau)).toBe('juste');
  expect(juger('It is the frogs hat', chapeau)).toBe('frappe');
  const grenouilles = enAnglais("It's near the frogs.");
  expect(juger("It is near the frog's", grenouilles)).toBe('presque');
  expect(motEnCause("It is near the frog's", grenouilles)).toEqual({
    role: 'attendu',
    mot: 'frogs',
  });
  // Un possessif du cours est un de ses mots, avec ou sans son apostrophe.
  const cruches = enAnglais('The crocks are here.');
  expect(juger('The clocks are here', cruches)).toBe('frappe');
  expect(juger('The clocks are here', cruches, enAnglais("The clocks' hands."))).toBe('presque');
});

it('en_anglais_la_reponse_d_une_autre_carte_a_la_meme_question_vaut_par_une_lecture', () => {
  const unite = enAnglais('The owl paints.');
  const autre = { ...enAnglais('She is painting.'), question: unite.question };
  expect(juger("She's painting", unite, autre)).toBe('juste');
});
