/** Monthly medallion names and colours (plain data: also read by scripts/gen-review.ts). Names verified: false. */
export interface MonthMedal {
  /** Motif name (Slovenian place or thing). */
  name: string;
  /** One line in English about the motif. */
  note: string;
  /** Face background (also used to tint the Quests header). */
  face: string;
  /** A darker partner for the header (text and bar edge). */
  deep: string;
}

/** Index 0 = January. */
export const MONTH_MEDALS: MonthMedal[] = [
  { name: 'Pohorje', note: 'Snowy forests and ski slopes right above Maribor.', face: '#cfe6fb', deep: '#2568c4' },
  { name: 'Kurent', note: 'Shaggy carnival figures who chase winter away in Ptuj.', face: '#ffe6cc', deep: '#d9650a' },
  { name: 'Planica', note: 'The valley of giant ski jumps under the Julian Alps.', face: '#dbeafe', deep: '#2568c4' },
  { name: 'Blejski otok', note: "Lake Bled's island church, ringed by mountains.", face: '#d4f5dc', deep: '#24934a' },
  { name: 'Kranjska čebela', note: 'The Carniolan honey bee. Slovenia is a land of beekeepers.', face: '#fff0c4', deep: '#a86800' },
  { name: 'Lent', note: "Maribor's riverside and its summer festival by the Water Tower.", face: '#c6f1ee', deep: '#0a8783' },
  { name: 'Triglav', note: 'The three-headed peak, the highest in Slovenia.', face: '#dbeafe', deep: '#2568c4' },
  { name: 'Piran', note: 'Venetian rooftops and a bell tower on the Adriatic.', face: '#c6f1ee', deep: '#0a8783' },
  { name: 'Stara trta', note: "Maribor's Old Vine, over 400 years old and still bearing grapes.", face: '#f7cf9c', deep: '#a86800' },
  { name: 'Drava', note: 'The river through Maribor, once floated by timber rafts.', face: '#ffe6cc', deep: '#d9650a' },
  { name: 'Kozolec', note: 'The Slovenian hayrack, drying hay under its own roof.', face: '#d4f5dc', deep: '#24934a' },
  { name: 'Potica', note: 'The rolled walnut cake on every holiday table.', face: '#ffe2e0', deep: '#d93b3f' },
];
