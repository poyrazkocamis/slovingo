/**
 * The pocket phrasebook: ready-made sentences for the moments you need one right now, whatever lesson you are on.
 * Only sentence ids from the course, so there is nothing new to check or record: `say` is what you say, `hear` is what
 * people are likely to say back.
 */
import type { PicId } from './picIds';

export interface Situation {
  id: string;
  title: string;
  /** Picture id (see Pic), or 'sos' for the drawn 112 badge. */
  pic: PicId | 'sos';
  color: 'soca' | 'gold' | 'sea' | 'alpine' | 'gentian' | 'terracotta' | 'teran';
  say: string[];
  hear?: string[];
  note?: string;
}

export const SITUATIONS: Situation[] = [
  {
    id: 'basics',
    title: 'Getting by',
    pic: 'wave',
    color: 'soca',
    say: ['dober_dan', 'govorite_anglesko', 'oprostite_ne_razumem', 'pocasi_prosim', 'govorim_malo_slovensko', 'ne_vem', 'hvala_nasvidenje'],
    note: 'Start with Dober dan, even before you switch to English. It opens doors.',
  },
  {
    id: 'cafe',
    title: 'Bakery and café',
    pic: 'croissant',
    color: 'gold',
    say: ['eno_kavo', 'kavo_z_mlekom', 'kavo_brez_sladkorja', 'caj_prosim', 'kozarec_vode_prosim', 'en_rogljic', 'dva_rogljica', 'kruh_prosim', 'to_je_vse', 'racun_prosim'],
    hear: ['kaj_zelite', 'se_kaj', 'izvolite', 'dober_tek'],
  },
  {
    id: 'paying',
    title: 'Prices and paying',
    pic: 'card',
    color: 'alpine',
    say: ['koliko_stane', 'kartica', 'to_je_drago', 'to_je_poceni'],
    hear: ['stane_dva_evra', 'stane_pet_evrov', 'stane_dvanajst', 'stane_trideset', 'ja_seveda'],
  },
  {
    id: 'bus',
    title: 'Bus and directions',
    pic: 'bus',
    color: 'sea',
    say: ['eno_vozovnico', 'koliko_stane_vozovnica', 'gre_v_center', 'kdaj_gre_avtobus', 'kje_je_postaja', 'kje_je_univerza'],
    hear: ['ja_gre', 'avtobus_ob_desetih', 'naravnost_potem_levo', 'desno_potem_naravnost', 'postaja_je_tukaj', 'univerza_je_tam'],
  },
  {
    id: 'shop',
    title: 'Market and shops',
    pic: 'apple',
    color: 'terracotta',
    say: ['imate_banane', 'eno_jabolko', 'dve_jabolki', 'koliko_stane_sir', 'imate_kape', 'rdeco_majico', 'to_je_predrago', 'ali_je_odprto'],
    hear: ['danes_je_zaprto', 'v_nedeljo_zaprto', 'majica_deset'],
    note: 'Most supermarkets are closed on Sundays in Slovenia. Shop on Saturday.',
  },
  {
    id: 'dorm',
    title: 'At the dorm',
    pic: 'key',
    color: 'gentian',
    say: ['kje_je_kuhinja', 'kje_je_stranisce', 'to_je_moja_soba', 'imam_kljuc', 'kje_tvoja_soba'],
    hear: ['kuhinja_je_tam', 'kje_tvoj_kljuc'],
  },
  {
    id: 'uni',
    title: 'At university',
    pic: 'university',
    color: 'sea',
    say: ['imam_vprasanje', 'ne_razumem', 'kje_je_knjiznica', 'sem_student', 'ucim_se_slovensko', 'ne_morem_izpit'],
    hear: ['profesor_je_tukaj'],
  },
  {
    id: 'people',
    title: 'Meeting people',
    pic: 'student',
    color: 'teran',
    say: ['kako_ti_je_ime', 'me_veseli', 'kako_si', 'dobro_hvala_in_ti', 'od_kod_si', 'zivim_v_mariboru', 'gremo_na_kavo', 'imas_cas_jutri', 'vse_najboljse', 'lep_vikend'],
    hear: ['kje_zivis', 'gremo_v_kino', 'lahko_jutri'],
  },
  {
    id: 'health',
    title: 'Doctor and pharmacy',
    pic: 'pharmacy',
    color: 'alpine',
    say: ['potrebujem_zdravnika', 'sem_bolan', 'slabo_mi_je', 'imam_vrocino', 'boli_me_glava', 'boli_me_grlo', 'boli_me_trebuh', 'imate_kaj_za_glavobol', 'imate_kaj_za_grlo', 'kje_je_lekarna'],
    hear: ['kaj_vas_boli', 'eno_tableto', 'pijte_veliko_vode', 'pocivajte_doma', 'pridite_jutri'],
  },
  {
    id: 'sos',
    title: 'Emergency',
    pic: 'sos',
    color: 'teran',
    say: ['na_pomoc', 'poklicite_112', 'potrebujem_zdravnika', 'govorite_anglesko'],
    note: 'Ambulance and fire brigade: 112. Police: 113. Both are free to call.',
  },
];
