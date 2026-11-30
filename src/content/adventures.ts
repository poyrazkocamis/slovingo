import type { CastId } from '../characters/names.ts';
import type { PicId } from './picIds.ts';
import type { Mood } from './stories.ts';

/**
 * Maribor Adventures: free-roam scenes, a flat cousin of Duolingo's Adventures (no 3D, no walking).
 * One illustrated backdrop with tappable hotspots, one goal with a 2–3 item checklist (any order), an optional
 * bonus goal, and branching chats with the cast. No hearts, no timer. Stars at the end come from replies that
 * fitted first time.
 *
 * Everything about a scene is data, so a new scene needs no code beyond its backdrop:
 * - `hotspots` sit on the backdrop in % of its box. `talk` opens the first chat whose `requires` goals are done and
 *   whose `unless` goals aren't; `read` shows a card (a price board); `pick` lets you tap items to hear them;
 *   `listen` plays a line.
 * - `nodes` is the dialogue graph. A node says its `lines`, then (if it has options) waits for a reply. Each option
 *   is tagged `correct`, `acceptable` (moves on, with a friendly note) or `off` (an in-world reaction, then the same
 *   node asks again: never a red X). Options may complete goals and lead to another node; no `next` ends the chat.
 * - `learn` goes into SRS when the scene is finished.
 *
 * Accuracy first: short, common lines the course already teaches. Off replies are real Slovenian that simply
 * doesn't fit the moment. Everything is in REVIEW.md with verified: false. Register: vi with Gregor (a shopkeeper)
 * and with Babica Marta; ti with Nika.
 */

export type ReplyTag = 'correct' | 'acceptable' | 'off';

/**
 * A line. `who: 'you'` is the learner and `'narrator'` a voice-over (both in the narrator voice);
 * `'think'` is an English thought bubble, not spoken.
 */
export interface AdvLine {
  who: CastId | 'you' | 'narrator' | 'think';
  sl?: string;
  en: string;
  mood?: Mood;
}

export interface AdvOption {
  sl: string;
  en: string;
  tag: ReplyTag;
  /** Node to go to; none ends the chat. (Ignored for `off`: the same node asks again.) */
  next?: string;
  /** Goals this reply completes. */
  done?: string[];
  /** `off`: the in-world reaction. `acceptable`: the gentle note shown as you move on. */
  react?: AdvLine;
  note?: string;
}

export interface AdvNode {
  id: string;
  lines: AdvLine[];
  /** English task above the reply options. */
  prompt?: string;
  options?: AdvOption[];
}

export type HotspotKind = 'talk' | 'read' | 'pick' | 'listen';

export interface Hotspot {
  id: string;
  kind: HotspotKind;
  label: string;
  /** Centre of the tap target, in % of the backdrop box. */
  x: number;
  y: number;
  /** Tap target radius in % of the backdrop width. */
  r?: number;
  /** Where the pin sits (% of the box), so it doesn't cover a face; defaults to the top of the target. */
  pin?: { x: number; y: number };
  /** talk: who you talk to, and the chats in priority order. */
  who?: CastId;
  chats?: { start: string; requires?: string[]; unless?: string[] }[];
  /** talk: what they say when no chat is open (just a line, no reply). */
  idle?: AdvLine;
  /** read: a card. */
  card?: { title: string; en: string; rows: { sl: string; en: string; price: string }[] };
  /** pick: items to tap and hear. */
  items?: { sl: string; en: string; pic?: PicId }[];
  /** listen: a line to play. */
  line?: AdvLine;
  /** Goals this hotspot completes just by opening it (e.g. reading the board). */
  done?: string[];
}

export interface Goal {
  id: string;
  /** Short Slovenian chip label (an imperative: Pozdravi, Naroči, Plačaj). */
  sl: string;
  en: string;
  bonus?: boolean;
  /** Hint shown while this is the next goal to do. */
  hint?: string;
}

export interface Adventure {
  id: string;
  title: string;
  blurb: string;
  /** The big goal line shown at the top. */
  goal: string;
  /** Hint line shown under the goal while nothing else is happening. */
  hint: string;
  /** Backdrop id (scene SVG in src/adventure/scenes). */
  backdrop: string;
  /** Lesson id that unlocks it (its map node sits right after that lesson). */
  after: string;
  /** Wallet shown in the HUD (euros), if the scene has a budget; `spend` empties it when that goal is done. */
  budget?: number;
  spend?: { goal: string; amount: number };
  /** Heading on the end card. */
  outro: string;
  goals: Goal[];
  hotspots: Hotspot[];
  nodes: AdvNode[];
  /** Vocab ids that go into SRS. */
  learn: string[];
  verified: boolean;
}

const L = (who: AdvLine['who'], sl: string, en: string, mood?: Mood): AdvLine => ({ who, sl, en, mood });
const think = (en: string): AdvLine => ({ who: 'think', en });
const A = (a: Omit<Adventure, 'verified'>): Adventure => ({ ...a, verified: false });

/** What a cast member says to a reply that makes no sense here ("Pardon?"). */
export const PARDON = { sl: 'Prosim?', en: 'Pardon?' };
const pardon = (who: CastId): AdvLine => L(who, PARDON.sl, PARDON.en, 'sad');

export const ADVENTURES: Adventure[] = [
  A({
    id: 'adv-pekarna',
    title: 'Breakfast budget',
    blurb: 'Buy a burek and a coffee at Gregor’s. You have 5 €.',
    goal: 'Buy a burek and a coffee with 5 €',
    hint: 'Tap Gregor at the counter. The board shows the prices.',
    backdrop: 'pekarna',
    after: 'u2l5',
    budget: 5,
    spend: { goal: 'placaj', amount: 5 },
    outro: 'Breakfast sorted!',
    goals: [
      { id: 'pozdravi', sl: 'Pozdravi', en: 'Say hello', hint: 'Tap Gregor behind the counter and say hello.' },
      { id: 'naroci', sl: 'Naroči', en: 'Order', hint: 'Order a burek and a coffee. Check the board: you have 5 €.' },
      { id: 'placaj', sl: 'Plačaj', en: 'Pay', hint: 'Ask Gregor how much it is, then pay.' },
      { id: 'marta', sl: 'Marta', en: 'Bonus: chat with Marta', bonus: true, hint: 'Bonus: Babica Marta is in the queue. Say hello!' },
    ],
    hotspots: [
      {
        id: 'gregor',
        kind: 'talk',
        label: 'Gregor',
        who: 'gregor',
        x: 40,
        y: 45,
        r: 17,
        pin: { x: 62, y: 45 },
        chats: [
          { start: 'g-hello', unless: ['pozdravi'] },
          { start: 'g-order', unless: ['naroci'] },
          { start: 'g-pay', requires: ['naroci'], unless: ['placaj'] },
        ],
        idle: L('gregor', 'Dober tek!', 'Enjoy your meal!', 'happy'),
      },
      {
        id: 'cenik',
        kind: 'read',
        label: 'Cenik',
        x: 76,
        y: 18,
        r: 15,
        pin: { x: 78, y: 34 },
        card: {
          title: 'Cenik',
          en: 'Price list',
          rows: [
            { sl: 'burek', en: 'burek', price: '3 €' },
            { sl: 'kava', en: 'coffee', price: '2 €' },
            { sl: 'kava z mlekom', en: 'coffee with milk', price: '3 €' },
            { sl: 'rogljič', en: 'croissant', price: '1 €' },
            { sl: 'čaj', en: 'tea', price: '1 €' },
          ],
        },
      },
      {
        id: 'marta',
        kind: 'talk',
        label: 'Babica Marta',
        who: 'marta',
        x: 86,
        y: 86,
        r: 15,
        pin: { x: 69, y: 71 },
        chats: [{ start: 'm-hello', unless: ['marta'] }],
        idle: L('marta', 'Nasvidenje!', 'Goodbye!', 'happy'),
      },
      {
        id: 'vitrina',
        kind: 'pick',
        label: 'Vitrina',
        x: 34,
        y: 74,
        r: 15,
        pin: { x: 11, y: 62 },
        items: [
          { sl: 'burek', en: 'burek', pic: 'burek' },
          { sl: 'rogljič', en: 'croissant', pic: 'croissant' },
          { sl: 'kruh', en: 'bread', pic: 'bread' },
        ],
      },
      {
        id: 'kavomat',
        kind: 'listen',
        label: 'Kava',
        x: 11,
        y: 51,
        r: 9,
        pin: { x: 11, y: 39 },
        line: L('narrator', 'Kava je dobra.', 'The coffee is good.'),
      },
    ],
    nodes: [
      // ── Gregor: hello ──
      {
        id: 'g-hello',
        lines: [L('gregor', 'Dober dan!', 'Good day!', 'happy')],
        prompt: 'Greet Gregor back',
        options: [
          { sl: 'Dober dan!', en: 'Good day!', tag: 'correct', done: ['pozdravi'], next: 'g-order' },
          { sl: 'Živjo!', en: 'Hi!', tag: 'acceptable', done: ['pozdravi'], next: 'g-order', note: 'Gregor smiles. In a shop, “Dober dan!” is the polite hello.' },
          { sl: 'Lahko noč!', en: 'Good night!', tag: 'off', react: pardon('gregor'), note: '“Lahko noč” is for bedtime. It’s morning in the pekarna!' },
        ],
      },
      // ── Gregor: the order (burek and coffee, either first) ──
      {
        id: 'g-order',
        lines: [L('gregor', 'Izvolite?', 'What would you like?', 'neutral')],
        prompt: 'Order a burek or a coffee',
        options: [
          { sl: 'En burek, prosim.', en: 'One burek, please.', tag: 'correct', next: 'g-more-kava' },
          { sl: 'Eno kavo, prosim.', en: 'One coffee, please.', tag: 'correct', next: 'g-more-burek' },
          { sl: 'To je vse, hvala.', en: "That's all, thanks.", tag: 'off', react: pardon('gregor'), note: 'You haven’t ordered anything yet!' },
        ],
      },
      {
        id: 'g-more-kava',
        lines: [L('gregor', 'Še kaj?', 'Anything else?', 'talking')],
        prompt: 'Now order a coffee (mind your 5 €)',
        options: [
          { sl: 'Eno kavo, prosim.', en: 'One coffee, please.', tag: 'correct', next: 'g-order-done' },
          { sl: 'Kavo z mlekom, prosim.', en: 'Coffee with milk, please.', tag: 'off', react: think('Burek 3 € + kava z mlekom 3 € = 6 €. You only have 5 €!') },
          { sl: 'Dober tek!', en: 'Enjoy your meal!', tag: 'off', react: pardon('gregor'), note: '“Dober tek” is what you wish someone who is about to eat.' },
        ],
      },
      {
        id: 'g-more-burek',
        lines: [L('gregor', 'Še kaj?', 'Anything else?', 'talking')],
        prompt: 'Now order a burek',
        options: [
          { sl: 'En burek, prosim.', en: 'One burek, please.', tag: 'correct', next: 'g-order-done' },
          { sl: 'Dva rogljiča, prosim.', en: 'Two croissants, please.', tag: 'off', react: think('The rogljiči look great, but you came for a burek.') },
          { sl: 'Lahko noč!', en: 'Good night!', tag: 'off', react: pardon('gregor'), note: '“Lahko noč” is for bedtime.' },
        ],
      },
      {
        id: 'g-order-done',
        lines: [L('gregor', 'Izvolite. Še kaj?', 'Here you go. Anything else?', 'happy')],
        prompt: 'Say that’s all',
        options: [
          { sl: 'To je vse, hvala.', en: "That's all, thanks.", tag: 'correct', done: ['naroci'], next: 'g-pay' },
          { sl: 'Eno kavo, prosim.', en: 'One coffee, please.', tag: 'off', react: think('You already have a coffee, and only 5 € to spend.') },
          { sl: 'Dobro jutro!', en: 'Good morning!', tag: 'off', react: pardon('gregor'), note: 'You’ve already said hello.' },
        ],
      },
      // ── Gregor: paying and goodbye ──
      {
        id: 'g-pay',
        lines: [],
        prompt: 'Ask how much it is',
        options: [
          { sl: 'Koliko stane?', en: 'How much is it?', tag: 'correct', next: 'g-price' },
          { sl: 'Lahko plačam s kartico?', en: 'Can I pay by card?', tag: 'acceptable', next: 'g-card', note: 'Good question! You still need the price, though.' },
          { sl: 'Kje je postaja?', en: 'Where is the stop?', tag: 'off', react: pardon('gregor'), note: 'That asks for the bus stop.' },
        ],
      },
      {
        id: 'g-card',
        lines: [L('gregor', 'Ja, seveda.', 'Yes, of course.', 'happy'), L('gregor', 'Stane pet evrov.', 'It costs five euros.', 'neutral')],
        prompt: 'Hand over the money',
        options: [
          { sl: 'Izvolite.', en: 'Here you go.', tag: 'correct', done: ['placaj'], next: 'g-bye' },
          { sl: 'Ne razumem.', en: "I don't understand.", tag: 'acceptable', next: 'g-price-slow', note: 'Totally fine to say! Gregor says it again, slowly.' },
          { sl: 'Dober tek!', en: 'Enjoy your meal!', tag: 'off', react: pardon('gregor') },
        ],
      },
      {
        id: 'g-price',
        lines: [L('gregor', 'Stane pet evrov.', 'It costs five euros.', 'neutral')],
        prompt: 'Hand over the money',
        options: [
          { sl: 'Izvolite.', en: 'Here you go.', tag: 'correct', done: ['placaj'], next: 'g-bye' },
          { sl: 'Ne razumem.', en: "I don't understand.", tag: 'acceptable', next: 'g-price-slow', note: 'Totally fine to say! Gregor says it again, slowly.' },
          { sl: 'Dober tek!', en: 'Enjoy your meal!', tag: 'off', react: pardon('gregor') },
        ],
      },
      {
        id: 'g-price-slow',
        lines: [L('gregor', 'Pet evrov.', 'Five euros.', 'talking')],
        prompt: 'Hand over the money',
        options: [
          { sl: 'Izvolite.', en: 'Here you go.', tag: 'correct', done: ['placaj'], next: 'g-bye' },
          { sl: 'Dva evra.', en: 'Two euros.', tag: 'off', react: think('Pet is five, not two. You have exactly 5 €.') },
          { sl: 'Lahko noč!', en: 'Good night!', tag: 'off', react: pardon('gregor') },
        ],
      },
      {
        id: 'g-bye',
        lines: [L('gregor', 'Izvolite. Dober tek!', 'Here you go. Enjoy your meal!', 'happy')],
        prompt: 'Thank him and say goodbye',
        options: [
          { sl: 'Hvala, nasvidenje!', en: 'Thank you, goodbye!', tag: 'correct' },
          { sl: 'Adijo!', en: 'Bye!', tag: 'acceptable', note: '“Adijo” is casual. “Nasvidenje” is the polite goodbye in a shop.' },
          { sl: 'Dobro jutro!', en: 'Good morning!', tag: 'off', react: pardon('gregor'), note: 'That’s a hello, not a goodbye.' },
        ],
      },
      // ── Babica Marta in the queue (bonus) ──
      {
        id: 'm-hello',
        lines: [L('marta', 'Dober dan! Kako ste?', 'Good day! How are you?', 'happy')],
        prompt: 'Answer, and ask her back (politely)',
        options: [
          { sl: 'Dobro, hvala. In vi?', en: 'Good, thanks. And you?', tag: 'correct', done: ['marta'], next: 'm-tip' },
          { sl: 'Dobro, hvala. In ti?', en: 'Good, thanks. And you?', tag: 'acceptable', done: ['marta'], next: 'm-tip', note: 'Marta is older and you’ve only just met: use vi. “In vi?” is the polite one.' },
          { sl: 'Eno kavo, prosim.', en: 'One coffee, please.', tag: 'off', react: pardon('marta'), note: 'Marta isn’t the one selling coffee!' },
        ],
      },
      {
        id: 'm-tip',
        lines: [L('marta', 'Dobro, hvala.', 'Good, thanks.', 'happy'), L('marta', 'Burek je dober!', 'The burek is good!', 'talking')],
      },
    ],
    learn: ['dober_dan', 'burek', 'kava', 'prosim', 'to_je_vse', 'koliko', 'stane', 'evro', 'pet', 'izvolite', 'hvala', 'nasvidenje', 'kako_ste'],
  }),
];

export const ADVENTURE_BY_ID: Record<string, Adventure> = Object.fromEntries(ADVENTURES.map((a) => [a.id, a]));

/** Every Slovenian line of a scene with its speaker (cast lines, learner replies incl. off ones), for audio and REVIEW.md. */
export function adventureLines(a: Adventure): { who: CastId | 'you' | 'narrator'; sl: string; en: string; tag?: ReplyTag }[] {
  const out: { who: CastId | 'you' | 'narrator'; sl: string; en: string; tag?: ReplyTag }[] = [];
  for (const n of a.nodes) {
    for (const l of n.lines) if (l.sl && l.who !== 'think') out.push({ who: l.who, sl: l.sl, en: l.en });
    for (const o of n.options ?? []) {
      out.push({ who: 'you', sl: o.sl, en: o.en, tag: o.tag });
      if (o.react?.sl && o.react.who !== 'think') out.push({ who: o.react.who, sl: o.react.sl, en: o.react.en });
    }
  }
  for (const h of a.hotspots) {
    if (h.line?.sl && h.line.who !== 'think') out.push({ who: h.line.who, sl: h.line.sl, en: h.line.en });
    if (h.idle?.sl && h.idle.who !== 'think') out.push({ who: h.idle.who, sl: h.idle.sl, en: h.idle.en });
    for (const it of h.items ?? []) out.push({ who: 'narrator', sl: it.sl, en: it.en });
  }
  return out;
}
