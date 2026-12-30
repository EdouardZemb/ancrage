import { expect, it } from 'vitest';
import { lecturesAnglaises } from './contractions.js';

/* Phrases factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

it('une_forme_contractee_se_lit_en_entier', () => {
  for (const [ecrite, lue] of [
    ["I'm here", 'I am here'],
    ['I’m here', 'I am here'],
    ['I‘m here', 'I am here'],
    ["You're late, we're late, they're late", 'You are late, we are late, they are late'],
    ["I've, you've, we've, they've", 'I have, you have, we have, they have'],
    [
      "would've could've should've might've must've",
      'would have could have should have might have must have',
    ],
    ["I'll you'll he'll she'll it'll", 'I will you will he will she will it will'],
    ["we'll they'll that'll there'll who'll", 'we will they will that will there will who will'],
    ["Let's paint", 'Let us paint'],
    ["Can't you? You cannot.", 'Can not you? You can not.'],
    ["Won't he? He won't.", 'Will not he? He will not.'],
    ["I shan't", 'I shall not'],
    ["isn't aren't wasn't weren't", 'is not are not was not were not'],
    ["don't doesn't didn't", 'do not does not did not'],
    ["haven't hasn't hadn't", 'have not has not had not'],
    ["wouldn't couldn't shouldn't", 'would not could not should not'],
    ["mightn't mustn't needn't", 'might not must not need not'],
  ]) {
    expect(lecturesAnglaises(ecrite), ecrite).toEqual([lue]);
  }
});

it('une_forme_ambigue_a_ses_deux_lectures', () => {
  for (const mot of 'he she it that there here what where who how when why'.split(' ')) {
    expect(lecturesAnglaises(`So ${mot}'s late`)).toEqual([
      `So ${mot} is late`,
      `So ${mot} has late`,
    ]);
  }
  for (const mot of 'I you he she it we they who there that'.split(' ')) {
    expect(lecturesAnglaises(`${mot}'d go`)).toEqual([`${mot} had go`, `${mot} would go`]);
  }
  expect(lecturesAnglaises("He's sure she'd go")).toEqual([
    'He is sure she had go',
    'He is sure she would go',
    'He has sure she had go',
    'He has sure she would go',
  ]);
});

it('tout_autre_mot_reste_tel_quel', () => {
  for (const phrase of [
    'She is here',
    "The frog's hat",
    'its hat',
    "l'été, c'est qu'il",
    "Geht's gut?",
    "éhe's",
    "he'sé",
    'cant',
    "xcan't",
    "xwon't",
    "xshan't",
    "xisn't",
    "xlet's",
    "xI'm",
    "xyou're",
    "xI've",
    "xI'll",
    "can'té won'té shan'té isn'té let'sé I'mé you'reé I'veé I'llé",
  ]) {
    expect(lecturesAnglaises(phrase), phrase).toEqual([phrase]);
  }
});

it('les_lectures_d_un_texte_long_restent_peu_nombreuses', () => {
  const lues = lecturesAnglaises("he's ".repeat(30));
  expect(lues).toHaveLength(64);
  expect(lues[0]).toBe(`${'he is '.repeat(6)}${"he's ".repeat(24)}`);
});
