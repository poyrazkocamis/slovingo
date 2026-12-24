import type { Sentence } from './types.ts';
import { A1_SENTENCES } from './a1/index.ts';
import { A2_SENTENCES } from './a2/index.ts';

/**
 * Sentence bank. Short, common, high-confidence sentences only.
 * Tiles are built from the primary `sl`/`en` text; alternatives are also accepted when typed.
 */
const S = (s: Omit<Sentence, 'verified'>): Sentence => ({ ...s, verified: false });

const BASE: Sentence[] = [
  // Unit 1
  S({ id: 'zivjo_nika', sl: 'Živjo, Nika!', en: 'Hi, Nika!', enAlts: ['Hello, Nika!', 'Hey, Nika!'], words: ['zivjo'] }),
  S({ id: 'dober_dan', sl: 'Dober dan!', en: 'Good day!', enAlts: ['Hello!', 'Good afternoon!'], words: ['dober_dan'] }),
  S({ id: 'hvala_nasvidenje', sl: 'Hvala, nasvidenje!', en: 'Thank you, goodbye!', enAlts: ['Thanks, goodbye!', 'Thanks, bye!', 'Thank you, bye!'], slAlts: ['Hvala, na svidenje!'], words: ['hvala', 'nasvidenje'] }),
  S({ id: 'dobro_jutro_luka', sl: 'Dobro jutro, Luka!', en: 'Good morning, Luka!', words: ['dobro_jutro'] }),
  S({ id: 'lahko_noc_zlatko', sl: 'Lahko noč, Zlatko!', en: 'Good night, Zlatko!', words: ['lahko_noc'] }),
  S({ id: 'dober_vecer_marta', sl: 'Dober večer, Marta!', en: 'Good evening, Marta!', words: ['dober_vecer'] }),
  S({ id: 'kako_si', sl: 'Kako si?', en: 'How are you?', slAlts: ['Kako ste?'], words: ['kako_si'] }),
  S({ id: 'kako_ste', sl: 'Kako ste?', en: 'How are you?', slAlts: ['Kako si?'], words: ['kako_ste'], notes: 'Formal' }),
  S({ id: 'dobro_hvala_in_ti', sl: 'Dobro, hvala. In ti?', en: 'Good, thanks. And you?', enAlts: ['Good, thank you. And you?', 'Fine, thanks. And you?', 'Well, thanks. And you?'], words: ['dobro', 'hvala', 'in', 'ti'] }),
  S({ id: 'zelo_dobro', sl: 'Zelo dobro, hvala.', en: 'Very good, thanks.', enAlts: ['Very good, thank you.', 'Very well, thanks.', 'Very well, thank you.'], words: ['zelo', 'dobro', 'hvala'] }),
  S({ id: 'jaz_sem_nika', sl: 'Jaz sem Nika.', slAlts: ['Sem Nika.'], en: 'I am Nika.', enAlts: ["I'm Nika."], words: ['jaz', 'sem'] }),
  S({ id: 'ime_mi_je_luka', sl: 'Ime mi je Luka.', en: 'My name is Luka.', words: ['ime_mi_je'] }),
  S({ id: 'kako_ti_je_ime', sl: 'Kako ti je ime?', en: 'What is your name?', enAlts: ["What's your name?"], slAlts: ['Kako vam je ime?'], words: ['kako_ti_je_ime'] }),
  S({ id: 'me_veseli', sl: 'Me veseli!', en: 'Nice to meet you!', enAlts: ['Pleased to meet you!'], slAlts: ['Veseli me!'], words: ['me_veseli'] }),
  S({ id: 'sem_student', sl: 'Sem študent.', en: 'I am a student.', enAlts: ["I'm a student."], slAlts: ['Jaz sem študent.', 'Sem študentka.', 'Jaz sem študentka.'], words: ['sem', 'student'] }),
  S({ id: 'nika_je_studentka', sl: 'Nika je študentka.', en: 'Nika is a student.', words: ['studentka'] }),
  S({ id: 'ne_razumem', sl: 'Ne razumem.', en: "I don't understand.", enAlts: ['I do not understand.'], words: ['ne_razumem'] }),
  S({ id: 'pocasi_prosim', sl: 'Počasi, prosim.', en: 'Slowly, please.', slAlts: ['Prosim, počasi.'], words: ['pocasi', 'prosim'] }),
  S({ id: 'govoris_anglesko', sl: 'Govoriš angleško?', slAlts: ['Govorite angleško?', 'Ali govoriš angleško?', 'Ali govorite angleško?'], en: 'Do you speak English?', words: ['govoris', 'anglesko'] }),
  S({ id: 'ja_malo', sl: 'Ja, malo.', en: 'Yes, a little.', enAlts: ['Yes, a bit.'], slAlts: ['Da, malo.'], words: ['ja', 'malo'] }),
  S({ id: 'oprostite_ne_razumem', sl: 'Oprostite, ne razumem.', en: "Excuse me, I don't understand.", enAlts: ["Sorry, I don't understand.", 'Excuse me, I do not understand.', 'Sorry, I do not understand.'], slAlts: ['Oprosti, ne razumem.'], words: ['oprostite', 'ne_razumem'] }),

  // Unit 2
  S({ id: 'kruh_prosim', sl: 'Kruh, prosim.', en: 'Bread, please.', slAlts: ['Prosim kruh.'], words: ['kruh', 'prosim'] }),
  S({ id: 'caj_prosim', sl: 'Čaj, prosim.', en: 'Tea, please.', words: ['caj', 'prosim'] }),
  S({ id: 'voda_prosim', sl: 'Vodo, prosim.', en: 'Water, please.', words: ['voda', 'prosim'], notes: 'voda → vodo when ordering' }),
  S({ id: 'eno_kavo', sl: 'Eno kavo, prosim.', en: 'One coffee, please.', enAlts: ['A coffee, please.'], slAlts: ['Prosim eno kavo.'], words: ['kava', 'prosim'], notes: 'kava → kavo when ordering (accusative)' }),
  S({ id: 'en_rogljic', sl: 'En rogljič, prosim.', en: 'One croissant, please.', enAlts: ['A croissant, please.'], words: ['rogljic', 'prosim'] }),
  S({ id: 'dva_rogljica', sl: 'Dva rogljiča, prosim.', en: 'Two croissants, please.', words: ['dva', 'rogljic'], notes: 'Dual form' }),
  S({ id: 'kavo_z_mlekom', sl: 'Kavo z mlekom, prosim.', en: 'Coffee with milk, please.', enAlts: ['A coffee with milk, please.'], words: ['kava', 'z_mlekom'] }),
  S({ id: 'se_kaj', sl: 'Še kaj?', en: 'Anything else?', words: ['se_kaj'] }),
  S({ id: 'to_je_vse', sl: 'To je vse, hvala.', en: "That's all, thanks.", enAlts: ["That's all, thank you.", 'That is all, thanks.', 'That is all, thank you.'], words: ['to_je_vse', 'hvala'] }),
  S({ id: 'izvolite', sl: 'Izvolite.', en: 'Here you go.', enAlts: ['Here you are.'], words: ['izvolite'] }),
  S({ id: 'koliko_stane', sl: 'Koliko stane?', en: 'How much does it cost?', enAlts: ['How much is it?'], slAlts: ['Koliko to stane?'], words: ['koliko', 'stane'] }),
  S({ id: 'koliko_stane_kava', sl: 'Koliko stane kava?', en: 'How much is the coffee?', enAlts: ['How much does the coffee cost?', 'How much is a coffee?', 'How much does a coffee cost?'], words: ['koliko', 'stane', 'kava'] }),
  S({ id: 'stane_en_evro', sl: 'Stane en evro.', en: 'It costs one euro.', enAlts: ['It costs a euro.'], slAlts: ['To stane en evro.'], words: ['stane', 'evro'] }),
  S({ id: 'stane_dva_evra', sl: 'Stane dva evra.', en: 'It costs two euros.', slAlts: ['To stane dva evra.'], words: ['stane', 'dva', 'evro'], notes: 'Dual form' }),
  S({ id: 'stane_pet_evrov', sl: 'Stane pet evrov.', en: 'It costs five euros.', slAlts: ['To stane pet evrov.'], words: ['stane', 'pet', 'evro'] }),
  S({ id: 'kartica', sl: 'Lahko plačam s kartico?', en: 'Can I pay by card?', enAlts: ['Can I pay with a card?', 'Can I pay with card?'], slAlts: ['Ali lahko plačam s kartico?'], words: ['lahko_placam', 's_kartico'] }),
  S({ id: 'ja_seveda', sl: 'Ja, seveda.', en: 'Yes, of course.', enAlts: ['Yes, sure.'], slAlts: ['Da, seveda.'], words: ['ja', 'seveda'] }),
  S({ id: 'dober_tek', sl: 'Dober tek!', en: 'Enjoy your meal!', enAlts: ['Bon appetit!'], words: ['dober_tek'] }),
  S({ id: 'burek_je_dober', sl: 'Burek je dober.', en: 'The burek is good.', enAlts: ['Burek is good.'], words: ['burek'] }),
  S({ id: 'kava_je_dobra', sl: 'Kava je dobra.', en: 'The coffee is good.', enAlts: ['Coffee is good.'], words: ['kava'] }),
  // Unit 3
  S({ id: 'kje_je_postaja', sl: 'Kje je postaja?', en: 'Where is the stop?', enAlts: ['Where is the bus stop?', 'Where is the station?'], words: ['kje', 'je', 'postaja'] }),
  S({ id: 'kje_je_univerza', sl: 'Kje je univerza?', en: 'Where is the university?', words: ['kje', 'je', 'univerza'] }),
  S({ id: 'postaja_je_tukaj', sl: 'Postaja je tukaj.', en: 'The stop is here.', enAlts: ['The bus stop is here.', 'The station is here.'], slAlts: ['Tukaj je postaja.', 'Postaja je tu.'], words: ['postaja', 'je', 'tukaj'] }),
  S({ id: 'univerza_je_tam', sl: 'Univerza je tam.', en: 'The university is there.', words: ['univerza', 'je', 'tam'] }),
  S({ id: 'naravnost_potem_levo', sl: 'Naravnost, potem levo.', en: 'Straight ahead, then left.', enAlts: ['Straight on, then left.', 'Straight, then left.'], words: ['naravnost', 'potem', 'levo'] }),
  S({ id: 'desno_potem_naravnost', sl: 'Desno, potem naravnost.', en: 'Right, then straight ahead.', enAlts: ['Right, then straight on.', 'Right, then straight.'], words: ['desno', 'potem', 'naravnost'] }),
  S({ id: 'eno_vozovnico', sl: 'Eno vozovnico, prosim.', en: 'One ticket, please.', enAlts: ['A ticket, please.'], slAlts: ['Prosim eno vozovnico.'], words: ['vozovnica', 'prosim'], notes: 'vozovnica → vozovnico when ordering' }),
  S({ id: 'koliko_stane_vozovnica', sl: 'Koliko stane vozovnica?', en: 'How much is a ticket?', enAlts: ['How much does a ticket cost?', 'How much is the ticket?', 'How much does the ticket cost?'], words: ['koliko', 'stane', 'vozovnica'] }),
  S({ id: 'gre_v_center', sl: 'Ali gre ta avtobus v center?', en: 'Does this bus go to the centre?', enAlts: ['Does this bus go to the center?', 'Does this bus go to the city centre?', 'Does this bus go downtown?'], slAlts: ['Gre ta avtobus v center?'], words: ['ali', 'gre', 'ta', 'avtobus', 'v', 'center'] }),
  S({ id: 'ja_gre', sl: 'Ja, gre.', en: 'Yes, it does.', enAlts: ['Yes, it goes.'], slAlts: ['Da, gre.'], words: ['ja', 'gre'] }),
  S({ id: 'avtobus_sest', sl: 'Avtobus številka šest.', en: 'Bus number six.', words: ['avtobus', 'stevilka', 'sest'] }),
  // Unit 4
  S({ id: 'to_je_moja_soba', sl: 'To je moja soba.', en: 'This is my room.', words: ['to', 'je', 'moja', 'soba'] }),
  S({ id: 'imam_kljuc', sl: 'Imam ključ.', en: 'I have the key.', enAlts: ['I have a key.'], words: ['imam', 'kljuc'] }),
  S({ id: 'kje_je_kuhinja', sl: 'Kje je kuhinja?', en: 'Where is the kitchen?', words: ['kje', 'kuhinja'] }),
  S({ id: 'kuhinja_je_tam', sl: 'Kuhinja je tam.', en: 'The kitchen is there.', words: ['kuhinja', 'tam'] }),
  S({ id: 'kje_je_stranisce', sl: 'Kje je stranišče?', en: 'Where is the toilet?', enAlts: ['Where is the restroom?', 'Where is the bathroom?'], words: ['kje', 'stranisce'] }),
  S({ id: 'kje_je_lekarna', sl: 'Kje je lekarna?', en: 'Where is the pharmacy?', words: ['kje', 'lekarna'] }),
  S({ id: 'na_pomoc', sl: 'Na pomoč!', en: 'Help!', words: ['na_pomoc'] }),
  S({ id: 'slabo_mi_je', sl: 'Slabo mi je.', en: 'I feel sick.', enAlts: ['I feel unwell.', "I don't feel well.", 'I feel ill.'], words: ['slabo_mi_je'] }),
  S({ id: 'poklicite_112', sl: 'Pokličite 112!', en: 'Call 112!', enAlts: ['Please call 112!'], words: ['poklicite'] }),
  S({ id: 'eno_jabolko', sl: 'Eno jabolko, prosim.', en: 'One apple, please.', enAlts: ['An apple, please.'], words: ['jabolko', 'prosim'] }),
  S({ id: 'dve_jabolki', sl: 'Dve jabolki, prosim.', en: 'Two apples, please.', words: ['dve', 'jabolko'], notes: 'Dual form' }),
  S({ id: 'koliko_stane_sir', sl: 'Koliko stane sir?', en: 'How much is the cheese?', enAlts: ['How much does the cheese cost?'], words: ['koliko', 'stane', 'sir'] }),
  S({ id: 'imate_banane', sl: 'Imate banane?', slAlts: ['Imaš banane?', 'Ali imate banane?', 'Ali imaš banane?'], en: 'Do you have bananas?', enAlts: ['Do you have any bananas?'], words: ['imate', 'banana'] }),
  S({ id: 'to_je_drago', sl: 'To je drago.', en: 'That is expensive.', enAlts: ["That's expensive.", 'It is expensive.', "It's expensive.", 'This is expensive.'], words: ['to', 'drago'] }),
  S({ id: 'to_je_poceni', sl: 'To je poceni.', en: 'That is cheap.', enAlts: ["That's cheap.", 'It is cheap.', "It's cheap.", 'This is cheap.'], words: ['to', 'poceni'] }),
  S({ id: 'kje_je_knjiznica', sl: 'Kje je knjižnica?', en: 'Where is the library?', words: ['kje', 'knjiznica'] }),
  S({ id: 'ne_vem', sl: 'Ne vem.', en: "I don't know.", enAlts: ['I do not know.'], words: ['ne_vem'] }),
  S({ id: 'imam_vprasanje', sl: 'Imam vprašanje.', en: 'I have a question.', words: ['imam', 'vprasanje'] }),
  S({ id: 'govorite_anglesko', sl: 'Govorite angleško?', slAlts: ['Govoriš angleško?', 'Ali govorite angleško?', 'Ali govoriš angleško?'], en: 'Do you speak English?', words: ['govorite', 'anglesko'], notes: 'Formal' }),
  S({ id: 'profesor_je_tukaj', sl: 'Profesor je tukaj.', en: 'The professor is here.', enAlts: ['The teacher is here.'], words: ['profesor', 'tukaj'] }),
  S({ id: 'mleko_je_dobro', sl: 'Mleko je dobro.', en: 'The milk is good.', enAlts: ['Milk is good.'], words: ['mleko'] }),
  // Unit 4: neighbours & weekend
  S({ id: 'od_kod_ste', sl: 'Od kod ste?', slAlts: ['Od kod si?'], en: 'Where are you from?', words: ['od_kod_ste'], notes: 'Formal' }),
  S({ id: 'od_kod_si', sl: 'Od kod si?', slAlts: ['Od kod ste?'], en: 'Where are you from?', words: ['od_kod_si'] }),
  S({ id: 'sem_iz_ljubljane', sl: 'Sem iz Ljubljane.', en: 'I am from Ljubljana.', enAlts: ["I'm from Ljubljana."], words: ['sem_iz'] }),
  S({ id: 'zivim_v_mariboru', sl: 'Živim v Mariboru.', en: 'I live in Maribor.', words: ['zivim', 'v'] }),
  S({ id: 'kje_zivis', sl: 'Kje živiš?', en: 'Where do you live?', slAlts: ['Kje živite?'], words: ['kje_zivis'] }),
  S({ id: 'marta_je_moja_soseda', sl: 'Marta je moja soseda.', en: 'Marta is my neighbour.', enAlts: ['Marta is my neighbor.'], words: ['moja', 'soseda'] }),
  S({ id: 'luka_je_moj_prijatelj', sl: 'Luka je moj prijatelj.', en: 'Luka is my friend.', words: ['moj', 'prijatelj'] }),
  S({ id: 'gremo_na_kavo', sl: 'Gremo na kavo?', en: 'Shall we go for a coffee?', enAlts: ['Shall we go for coffee?', "Let's go for a coffee?", 'Are we going for a coffee?'], slAlts: ['Greva na kavo?'], words: ['gremo', 'na_kavo'] }),
  S({ id: 'danes_je_lepo', sl: 'Danes je lepo.', en: 'It is nice today.', enAlts: ["It's nice today.", 'Today it is nice.', 'The weather is nice today.'], slAlts: ['Lepo je danes.'], words: ['danes', 'lepo'] }),
  S({ id: 'jutri_gremo_na_pohorje', sl: 'Jutri gremo na Pohorje.', en: 'Tomorrow we are going to Pohorje.', enAlts: ['We are going to Pohorje tomorrow.', 'Tomorrow we go to Pohorje.', "We're going to Pohorje tomorrow."], slAlts: ['Jutri greva na Pohorje.'], words: ['jutri', 'gremo'] }),
  S({ id: 'lep_vikend', sl: 'Lep vikend!', en: 'Have a nice weekend!', enAlts: ['Nice weekend!', 'Have a good weekend!'], words: ['lep_vikend'] }),
];

export const SENTENCES: Sentence[] = [...BASE, ...A1_SENTENCES, ...A2_SENTENCES];

export const SENTENCE_BY_ID: Record<string, Sentence> = Object.fromEntries(SENTENCES.map((s) => [s.id, s]));
