import { expect, it } from 'vitest';
import type { LangueApprise } from '../contenu/modele.js';
import { phraseDite } from './phrase-dite.js';
import { texteDit } from './texte-dit.js';

/* Des phrases inventées (invariant 3). */

const dites = (langue: LangueApprise, cas: readonly (readonly [string, string | undefined])[]) => {
  for (const [ecrit, dit] of cas) expect(phraseDite(ecrit, langue), ecrit).toBe(dit);
};

it('une_phrase_allemande_courte_se_dit', () => {
  dites('de', [
    ['Ich male.', 'Ich male.'],
    ['Malst du?', 'Malst du?'],
    ['Ja. Ich male den Igel.', 'Ja. Ich male den Igel.'],
    ['Der „Igel“ malt', 'Der Igel malt.'],
    ['Wir malen z. B. Igel.', 'Wir malen zum Beispiel Igel.'],
    ['Er kommt am 3. Mai.', 'Er kommt am dritten Mai.'],
    ['Er malt um 8.', 'Er malt um 8.'],
    ['Igel 5a malt.', 'Igel 5 a malt.'],
  ]);
  // Hors d'un cours de langue, rien n'a changé : un mot seul et son point se taisent.
  expect(texteDit('Ja. Ich male.', 'de')).toBeUndefined();
});

it('une_date_allemande_se_dit_au_nominatif', () => {
  dites('de', [
    ['Heute ist der 3. Mai.', 'Heute ist der dritte Mai.'],
    ['Der 1. Igel malt.', 'Der erste Igel malt.'],
    ['Ist der 21. Mai frei?', 'Ist der einundzwanzigste Mai frei?'],
    ['Ist der 21. Igel da?', 'Ist der einundzwanzigste Igel da?'],
    ['War der 2. Igel da?', 'War der zweite Igel da?'],
    ['Freitag, der 7. Mai', 'Freitag, der siebte Mai.'],
    ['Ja. Der 8. Igel malt.', 'Ja. Der achte Igel malt.'],
    ['Er malt mit der 3. Schaufel.', 'Er malt mit der dritten Schaufel.'],
    ['In der 3. Woche malt er.', 'In der dritten Woche malt er.'],
    ['Er malt am Ende der 3. Woche.', 'Er malt am Ende der dritten Woche.'],
    ['Er malt den 3. Igel.', 'Er malt den dritten Igel.'],
  ]);
  for (const preposition of 'an auf von zu bei aus nach seit vor hinter neben unter über während wegen'.split(
    ' ',
  )) {
    expect(phraseDite(`Er malt ${preposition} der 3. Schaufel`, 'de')).toBe(
      `Er malt ${preposition} der dritten Schaufel.`,
    );
  }
  dites('de', [
    ['Laut der 3. Regel malt er.', 'Laut der dritten Regel malt er.'],
    ['Er malt ab der 3. Woche.', 'Er malt ab der dritten Woche.'],
    ['Er malt statt der 3. Pelle.', 'Er malt statt der dritten Pelle.'],
    ['Er malt trotz der 3. Pelle.', 'Er malt trotz der dritten Pelle.'],
    ['Er malt gegenüber der 2. Pelle.', 'Er malt gegenüber der zweiten Pelle.'],
    ['Alle malen ausser der 2. Pelle.', 'Alle malen außer der zweiten Pelle.'],
    ['Er malt nahe der 2. Pelle.', 'Er malt nahe der zweiten Pelle.'],
    ['Morgen wird der 3. Mai schön.', 'Morgen wird der dritte Mai schön.'],
    ['Wird der 3. Mai schön?', 'Wird der dritte Mai schön?'],
    ['Malt heute der 3. Mai?', 'Malt heute der dritte Mai?'],
    ['Heute ist Montag der 21. September.', 'Heute ist Montag der einundzwanzigste September.'],
    ['In der 2. Mai-Woche malt er.', 'In der zweiten Mai-Woche malt er.'],
    ['Der 1. und der 2. Oktober', 'Der erste und der zweite Oktober.'],
    ['Ende der 3. Woche malt er.', 'Ende der dritten Woche malt er.'],
    ['Anfang der 3. Woche malt er.', 'Anfang der dritten Woche malt er.'],
    ['Mitte der 3. Woche malt er.', 'Mitte der dritten Woche malt er.'],
  ]);
});

it('un_ordinal_au_cas_incertain_n_a_pas_de_son', () => {
  dites('de', [
    ['Malt der 3. Igel?', undefined],
    ['Ja. Malt der 3. Igel?', undefined],
    ['Dann malt der 3. Igel', undefined],
    ['Und der 3. Maikäfer?', undefined],
    ['— Malt der 3. Igel?', undefined],
    ['Gut: Malt der 3. Igel?', undefined],
    ['Lies Seite 5 der 2. Lektion.', undefined],
    ['In der 2. und der 3. Woche', undefined],
    ['Er dankt der 1. Igelin.', undefined],
    // Un mot qui contient une préposition ou « ist » n'en est pas une.
    ['Er sitzt darin der 3. Igel', undefined],
    ['Er grinst der 3. Igelin', undefined],
    ['Er malt anders der 3. Igelin', undefined],
    ['Er malt warm der 3. Igelin', undefined],
    ['Er malt meist der 3. Igelin', undefined],
    ['Er eMalt der 3. Igelin', undefined],
    ['Er kennt Mistral der 3. Woche', 'Er kennt Mistral der dritten Woche.'],
  ]);
});

it('une_annotation_n_a_pas_de_son', () => {
  dites('de', [
    ['Hallo (ugs.)', undefined],
    ['Maler(in)', undefined],
    ['die Igel (Pl.)', 'die Igel, Plural.'],
    ['der Igel (Sg.)', 'der Igel, Singular.'],
    ['der Igel (m.)', 'der Igel, maskulin.'],
    ['Igel, Maler (etc.)', 'Igel, Maler, et cetera.'],
    ['Igel, Maler (usw.)', 'Igel, Maler, und so weiter.'],
    ['Hallo (Paul)', 'Hallo, Paul.'],
  ]);
  dites('fr', [
    ['Salut (fam.)', undefined],
    ['un(e) ami(e)', undefined],
    ['un hérisson (etc.)', 'un hérisson, et cetera.'],
  ]);
});

it('une_heure_allemande_se_dit', () => {
  dites('de', [
    ['Um 8:30 Uhr.', 'Um 8 Uhr 30.'],
    ['Um 08:05.', 'Um 8 Uhr 5.'],
    ['Um 14.15 Uhr.', 'Um 14 Uhr 15.'],
    ['Von 8.30 bis 9.15 Uhr.', 'Von 8 Uhr 30 bis 9 Uhr 15.'],
    ['Von 8.30 bis 9 Uhr.', 'Von 8 Uhr 30 bis 9 Uhr.'],
    ['Um 9:00 Uhr.', 'Um 9 Uhr.'],
    ['Um 9 Uhr.', 'Um 9 Uhr.'],
    ['Der Igel grüsst.', 'Der Igel grüßt.'],
  ]);
});

it('ce_que_la_voix_dirait_mal_n_a_pas_de_son', () => {
  dites('de', [
    ['', undefined],
    ['Ich male ★', undefined],
    ['A. Igel malt', undefined],
    ['St. Igel malt', undefined],
    ['Der Igel xyz. malt', undefined],
    ['Der Igel ung., malt', undefined],
    ['Der Igel nam. 3 malt', undefined],
  ]);
  dites('fr', [
    ['', undefined],
    ['Je peins ★', undefined],
    ['La 2e pelle', undefined],
    ['Le Dr. Hérisson', undefined],
    ['Le n. peint', undefined],
    ['Un hérisson adj. gris', undefined],
    ['Au 3. il peint', undefined],
    ['Le hérissenv. peint', undefined],
  ]);
});

it('une_phrase_francaise_se_dit_sans_ses_signes', () => {
  dites('fr', [
    ['je peins', 'je peins.'],
    ['Tu  peins ?', 'Tu peins?'],
    ['à 8  h 30', 'à 8 heures 30.'],
    ['Non. Je peins !', 'Non. Je peins!'],
    ['Il dit : « peins »', 'Il dit: peins.'],
    ['Tu peins ? (à une amie)', 'Tu peins? à une amie.'],
    ['Tu peins ?(à une amie)', 'Tu peins? à une amie.'],
    ['le hérisson (gris)', 'le hérisson, gris.'],
    ['peindre / dessiner', 'peindre, dessiner.'],
    ['Je peins… demain', 'Je peins, demain.'],
    ['50 % à 3 €', '50 pour cent à 3 euros.'],
    ['un + un = deux', 'un plus un veut dire deux.'],
    ['l’OMS', 'l’O M S.'],
  ]);
});

it('une_abreviation_francaise_se_dit_en_entier', () => {
  dites('fr', [
    ['une bête, p. ex. un hérisson', 'une bête, par exemple un hérisson.'],
    ['une bête, p.ex. un hérisson', 'une bête, par exemple un hérisson.'],
    ['le hérisson, etc.', 'le hérisson, et cetera.'],
    ['env. dix pelles', 'environ dix pelles.'],
    ['peindre qqch.', 'peindre quelque chose.'],
    ['peindre qch à qqn', 'peindre quelque chose à quelqu’un.'],
    ['voir qqn demain', 'voir quelqu’un demain.'],
    ['chez M. Pelle', 'chez monsieur Pelle.'],
    ['M. Hérisson et Mme Pelle', 'monsieur Hérisson et madame Pelle.'],
    ['un aide (m.)', 'un aide, masculin.'],
    ['une aide (f.)', 'une aide, féminin.'],
    ['des aides (pl.)', 'des aides, pluriel.'],
    ['vous (plur.)', 'vous, pluriel.'],
    ['tu (sg.)', 'tu, singulier.'],
    ['toi (sing.)', 'toi, singulier.'],
    ['le 1er hérisson', 'le premier hérisson.'],
    ['la 1re pelle', 'la première pelle.'],
  ]);
});

it('une_heure_francaise_se_dit', () => {
  dites('fr', [
    ['à 8 h 30', 'à 8 heures 30.'],
    ['à 8h05', 'à 8 heures 5.'],
    ['à 14:15', 'à 14 heures 15.'],
    ['à 1 h', 'à 1 heure.'],
    ['à 2 h', 'à 2 heures.'],
    ['à 9 h 00.', 'à 9 heures.'],
    ['21 hérissons', '21 hérissons.'],
  ]);
});

it('une_phrase_anglaise_se_dit', () => {
  dites('en', [
    ["I'm  painting", "I'm painting."],
    ['The “owl” paints!', 'The owl paints!'],
    ['raise sth with sb', 'raise something with somebody.'],
    ['Owls, e.g. grey ones', 'Owls, for example, grey ones.'],
    ['Owls, i.e. birds', 'Owls, that is, birds.'],
    ['Owls, frogs, etc.', 'Owls, frogs, et cetera.'],
    ['Mr. Frog and Mrs Owl', 'mister Frog and missis Owl.'],
    ['Dr Owl paints.', 'doctor Owl paints.'],
    ['At 9 am or 5pm.', 'At 9 a m or 5 p m.'],
    ['At 9:00, 9:05 or 9:30.', 'At 9, 9 oh 5 or 9 30.'],
    ['It costs £5, $6 or €7.', 'It costs 5 pounds, 6 dollars or 7 euros.'],
    ['8 € is 5% + 3', '8 euros is 5 percent plus 3.'],
    ['Owls & frogs (green)', 'Owls and frogs, green.'],
    ['owl = bird', 'owl means bird.'],
    ['An OK for the UK', 'An OK for the UK.'],
    ['Owls, e. g. grey ones, i. e. birds', 'Owls, for example, grey ones, that is, birds.'],
    ['Ask sb for sth new', 'Ask somebody for something new.'],
    ['Ask Mr  Frog or Dr. Owl', 'Ask mister Frog or doctor Owl.'],
    ['I am here at 9am and 5 pm today', 'I am here at 9 a m and 5 p m today.'],
    ['From 9 a.m. to 5 p.m. here', 'From 9 a m to 5 p m here.'],
    ['It costs £12.50 now', 'It costs 12.50 pounds now.'],
    ['It costs $12.50 now', 'It costs 12.50 dollars now.'],
    ['It costs €12.50 or 13€ now', 'It costs 12.50 euros or 13 euros now.'],
    ['It costs 8 € now', 'It costs 8 euros now.'],
    ['The € is here', undefined],
    ['Owls (etc.)', 'Owls, et cetera.'],
    ['The 2nd owl', undefined],
    ['an owl (adj.)', undefined],
    ['owl ★', undefined],
  ]);
});
