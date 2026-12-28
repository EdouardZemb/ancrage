/*
 * Le texte que la voix dit (E1-D2) : une ligne par règle, et ses voisines qu'elle ne doit pas
 * toucher. Les textes sont inventés, ou ceux du cours d'exemple.
 */
import { expect, it } from 'vitest';
import { avecEszett, texteDit } from './texte-dit.js';

const DITS: readonly (readonly [ecrit: string, dit: string])[] = [
  // La fin de phrase.
  ['Kochtopf', 'Kochtopf.'],
  ['Wozu dient ein Sieb?', 'Wozu dient ein Sieb?'],
  ['Halt!', 'Halt!'],
  ['Es kocht.', 'Es kocht.'],
  ['Es ist da.', 'Es ist da.'],
  ['Er kocht gern.', 'Er kocht gern.'],
  ['Topf. Und Pfanne', 'Topf. Und Pfanne.'],
  // Les guillemets se taisent.
  ['die «kleine» Kelle', 'die kleine Kelle.'],
  ['die „kleine“ und "alte" Kelle', 'die kleine und alte Kelle.'],
  // Les abréviations courantes, avec ou sans espace.
  ['Gemüse, z. B. Lauch', 'Gemüse, zum Beispiel Lauch.'],
  ['Gemüse, z.B. Lauch', 'Gemüse, zum Beispiel Lauch.'],
  ['Rüben, d. h. Karotten', 'Rüben, das heißt Karotten.'],
  ['Lauch u. a. Gemüse', 'Lauch unter anderem Gemüse.'],
  ['Topf bzw. Pfanne', 'Topf beziehungsweise Pfanne.'],
  ['Salz, Öl usw.', 'Salz, Öl und so weiter.'],
  ['Salz, Öl etc.', 'Salz, Öl et cetera.'],
  ['ca. 3 Töpfe', 'circa 3 Töpfe.'],
  ['ca. 3 oder ca. 4', 'circa 3 oder circa 4.'],
  ['Barca. Und Topf', 'Barca. Und Topf.'],
  ['im 4. Jh. v. Chr.', 'im vierten Jahrhundert vor Christus.'],
  ['im 4. Jh. n. Chr.', 'im vierten Jahrhundert nach Christus.'],
  ['Kessel (gr.)', 'Kessel, griechisch.'],
  ['Kessel (lat.)', 'Kessel, lateinisch.'],
  ['Kessel (dt.)', 'Kessel, deutsch.'],
  ['Kessel (engl.)', 'Kessel, englisch.'],
  ['Rezept (Pl. Rezepte)', 'Rezept, Plural Rezepte.'],
  ['Rezepte (Sg. Rezept)', 'Rezepte, Singular Rezept.'],
  ['Kelle (f.)', 'Kelle, feminin.'],
  ['Topf (m.)', 'Topf, maskulin.'],
  ['Sieb (n.)', 'Sieb, neutrum.'],
  ['im Topf (i.T.)', 'im Topf, i T.'],
  ['im Topf (i. T.)', 'im Topf, i T.'],
  ['Salz u.v.m. im Topf', 'Salz u v m im Topf.'],
  // Les parenthèses : une pause, ou un seul mot.
  ['Sieb (rund) aus Blech', 'Sieb, rund, aus Blech.'],
  ['(rund) Sieb', 'rund, Sieb.'],
  ['Sieb (rund) / (flach) aus Blech', 'Sieb, rund, flach, aus Blech.'],
  ['Sieb (rund) · Topf', 'Sieb, rund; Topf.'],
  ['Ist das ein Sieb (rund)?', 'Ist das ein Sieb, rund?'],
  ['Rezept(e)', 'Rezepte.'],
  ['Koch(topf)', 'Kochtopf.'],
  ['(vor)kochen', 'vorkochen.'],
  ['(Vor-)Speise', 'Vorspeise.'],
  // Le tiret d'un affixe ne se dit pas, et aucun mot ne l'annonce.
  ['-heit', 'heit.'],
  ['-heit, -keit', 'heit, keit.'],
  ['Wörter auf -ung', 'Wörter auf ung.'],
  ['vor-', 'vor.'],
  ['vor-, ver- (lat.)', 'vor, ver, lateinisch.'],
  ['vor- (gr.)', 'vor, griechisch.'],
  ['vor- (dt.)', 'vor, deutsch.'],
  ['rund vor-', 'rund vor.'],
  ['vor- / nach-', 'vor, nach.'],
  ['vor- und nach-', 'vor- und nach.'],
  ['Vor- und Nachspeise', 'Vor- und Nachspeise.'],
  ['Vor-, Haupt- und Nachspeise', 'Vor-, Haupt- und Nachspeise.'],
  ['Kochlöffel und -töpfe', 'Kochlöffel und töpfe.'],
  ['Kochlöffel oder -töpfe', 'Kochlöffel oder töpfe.'],
  ['Gegenteil von vor-?', 'Gegenteil von vor?'],
  ['Back-Ofen', 'Back-Ofen.'],
  // Les signes.
  ['Topf / Pfanne', 'Topf, Pfanne.'],
  ['roh → gar', 'roh, gar.'],
  ['Topf – z. B. aus Blech', 'Topf, zum Beispiel aus Blech.'],
  ['nie — oder selten', 'nie, oder selten.'],
  ['rund um … herum', 'rund um, herum.'],
  ['Warten auf …', 'Warten auf.'],
  ['gar = weich · roh = hart', 'gar bedeutet weich; roh bedeutet hart.'],
  ['Mehl + Ei', 'Mehl plus Ei.'],
  ['2–4 Eier', '2 bis 4 Eier.'],
  ['2 – 4 Eier', '2 bis 4 Eier.'],
  ['vom 3.–4. Tag', 'vom dritten bis vierten Tag.'],
  // Un ordinal se dit en toutes lettres : son point arrêterait la voix.
  ['im 3. bis 2. oder 1. Topf', 'im dritten bis zweiten oder ersten Topf.'],
  ['im 11./12. Topf', 'im elften, zwölften Topf.'],
  ['zwischen dem 20. und dem 45. Tag', 'zwischen dem zwanzigsten und dem fünfundvierzigsten Tag.'],
  ['am 16. Tag, am 17. Tag', 'am sechzehnten Tag, am siebzehnten Tag.'],
  ['am 13. und 21. Tag', 'am dreizehnten und einundzwanzigsten Tag.'],
  ['nach dem 30. Tag', 'nach dem dreißigsten Tag.'],
  ['Die 8. Kelle', 'Die achte Kelle.'],
  ['Herde (7. Jh.) aus Ton', 'Herde, siebtes Jahrhundert, aus Ton.'],
  ['Herde (12. Jh.) aus Ton', 'Herde, zwölftes Jahrhundert, aus Ton.'],
  ['im  5. Topf', 'im fünften Topf.'],
  ['Menge: 1. Wort gross', 'Menge: erstes Wort groß.'],
  ['1. roh 2. gar', 'erstens: roh zweitens: gar.'],
  ['1. roh, 12. gar', 'erstens: roh, zwölftens: gar.'],
  ['5 % Salz', '5 Prozent Salz.'],
  ['bei 80 °C garen', 'bei 80 Grad Celsius garen.'],
  ['bei 80 ° C', 'bei 80 Grad Celsius.'],
  ['bei 80°C', 'bei 80 Grad Celsius.'],
  ['>3 Eier', 'mehr als 3 Eier.'],
  ['<3 Eier', 'weniger als 3 Eier.'],
  ['≥3 Eier', 'mindestens 3 Eier.'],
  ['≤3 Eier', 'höchstens 3 Eier.'],
  // Les unités, après un nombre seulement.
  ['85 ml Milch', '85 Milliliter Milch.'],
  ['1,5 dl', '1,5 Deziliter.'],
  ['2 l', '2 Liter.'],
  ['4 mg', '4 Milligramm.'],
  ['4 kg', '4 Kilogramm.'],
  ['75 g Zucker', '75 Gramm Zucker.'],
  ['3 mm', '3 Millimeter.'],
  ['3 cm', '3 Zentimeter.'],
  ['3 m', '3 Meter.'],
  ['7 mmol/l', '7 Millimol pro Liter.'],
  ['60/min', '60 pro Minute.'],
  ['90 km/h', '90 km, h.'],
  ['3/h', '3 pro Stunde.'],
  ['9 mmHg', '9 Millimeter Quecksilbersäule.'],
  ['5 min', '5 Minuten.'],
  ['5 h', '5 Stunden.'],
  ['3 gute Töpfe', '3 gute Töpfe.'],
  // Les sigles s'épellent, pas les mots.
  ['DVD', 'D V D.'],
  ['TV', 'T V.'],
  ['Kanal B7', 'Kanal B 7.'],
  ['Kanal 7b', 'Kanal 7 b.'],
  ['Der DVD-Spieler', 'Der D V D-Spieler.'],
  ['mDvD', 'm D v D.'],
  ['Kanal B12', 'Kanal B 12.'],
  ['Kanal 12b', 'Kanal 12 b.'],
  ['AIDS', 'AIDS.'],
  ['Ei', 'Ei.'],
  ['12 Eier', '12 Eier.'],
  ['Teil II', 'Teil 2.'],
  ['Teil III', 'Teil 3.'],
  ['Teil IV', 'Teil 4.'],
  ['Teil VI', 'Teil 6.'],
  ['Teil VII', 'Teil 7.'],
  ['Teil VIII', 'Teil 8.'],
  ['Teil IX', 'Teil 9.'],
  ['Teil XI', 'Teil 11.'],
  ['Teil XII', 'Teil 12.'],
  // « ss » redevient « ß » après une voyelle longue.
  ['grosser, tiefer Löffel', 'großer, tiefer Löffel.'],
  ['flaches Gefäss', 'flaches Gefäß.'],
  ['Eiweiss', 'Eiweiß.'],
  ['heiss giessen', 'heiß gießen.'],
  ['aussen', 'außen.'],
  ['nach aussen', 'nach außen.'],
  ['ausserdem', 'außerdem.'],
  ['äusserst süss', 'äußerst süß.'],
  ['Mass nehmen', 'Maß nehmen.'],
  ['das Mass', 'das Maß.'],
  ['ein Koch-Mass', 'ein Koch-Mass.'],
  ['ein Ausmass', 'ein Ausmaß.'],
  ['die Massnahme', 'die Maßnahme.'],
  ['auf der Strasse', 'auf der Straße.'],
  ['Wasser, Masse, Tasse', 'Wasser, Masse, Tasse.'],
  ['Eisschrank', 'Eisschrank.'],
  ['aussprechen', 'aussprechen.'],
];

it.each(DITS)('« %s » se dit « %s »', (ecrit, dit) => {
  expect(texteDit(ecrit, 'de')).toBe(dit);
});

it.each([
  // Une abréviation que la voix ne connaît pas.
  'Kd.',
  'grlk.',
  'Kd. / Kdd.',
  'ein Kd. am Rand',
  'ein Kd.',
  'ein Topf, grl.',
  'Topf T. rund',
  'Pfann. / Töpf.',
  'Pfann. rund',
  'Abb. Topf',
  // Un nombre suivi d'un point, sans rien qui dise comment le décliner.
  'Topf 5. Rang',
  'Stufe 1. kochen',
  'Wasser: 2. kalt',
  'ein Tel. am Herd',
  // Un signe qui ne se dit pas.
  '4 m² Fläche',
  'α',
  '★',
  // Rien à dire.
  '',
  '…',
  '«»',
])('« %s » n’a pas de son', (ecrit) => {
  expect(texteDit(ecrit, 'de')).toBeUndefined();
});

it('la voix ne parle qu’allemand', () => {
  expect(texteDit('Kochtopf', 'fr')).toBeUndefined();
});

it('un texte de Suisse retrouve ses eszett, les autres restent tels quels', () => {
  expect(avecEszett('eine grosse Strasse')).toBe('eine große Straße');
  expect(avecEszett('Wasser')).toBe('Wasser');
});
