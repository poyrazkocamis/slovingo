/** CEFR sections of the course (Duolingo-style): each is a run of units. See CURRICULUM.md. */
export interface Section {
  index: number;
  cefr: string;
  title: string;
  description: string;
  /** What you can do by the end, said by Zlatko on the Sections page (#/sections). Short, simple, first person. */
  ican: { sl: string; en: string; verified: boolean };
}

export const SECTIONS: Section[] = [
  {
    index: 1,
    cefr: 'A1',
    title: 'Survival in Maribor',
    description: 'Greet, order, find your way, and settle into Erasmus life.',
    ican: { sl: 'Znam pozdraviti in naročiti kavo.', en: 'I can say hello and order a coffee.', verified: false },
  },
  {
    index: 2,
    cefr: 'A2',
    title: 'Living like a local',
    description: 'Talk about yesterday and tomorrow, offices, travel and holidays.',
    ican: { sl: 'Znam govoriti o svojem dnevu.', en: 'I can talk about my day.', verified: false },
  },
  {
    index: 3,
    cefr: 'B1',
    title: 'Fluent in everyday life',
    description: 'Opinions, stories, problems and plans.',
    ican: { sl: 'Znam povedati svoje mnenje.', en: 'I can give my opinion.', verified: false },
  },
  {
    index: 4,
    cefr: 'B2',
    title: 'Independent in Slovenian',
    description: 'Nuance, long texts, lectures and real conversations.',
    ican: { sl: 'Razumem predavanja v slovenščini.', en: 'I can follow lectures in Slovenian.', verified: false },
  },
];
