/**
 * Plain-text description of an exercise for a bug / "fix my Slovenian" report: what was asked, what the app
 * accepts, and what the learner answered. Pure, so it can be tested.
 */
import type { Exercise } from './types';

type Answer = { kind: 'option'; id: string } | { kind: 'tiles'; words: string[] } | { kind: 'text'; value: string } | { kind: 'spoken'; alts: string[] };

export function describeExercise(ex: Exercise, answer: Answer | null, correct: string | undefined, lessonId: string | null): string {
  const lines: string[] = [`Lesson: ${lessonId ?? 'practice'} · ${ex.kind}${'title' in ex ? ` ("${ex.title}")` : ''}`];
  const optionLabel = (id: string) => ('options' in ex ? ex.options.find((o) => o.id === id)?.label : undefined) ?? id;
  switch (ex.kind) {
    case 'choice':
    case 'dialogue':
      lines.push(`Prompt: ${ex.prompt}`, `Options: ${ex.options.map((o) => o.label).join(' | ')}`);
      break;
    case 'listen':
      lines.push(`Audio: ${ex.speak}`, `Options: ${ex.options.map((o) => o.label).join(' | ')}`);
      break;
    case 'gap':
    case 'gap2':
      lines.push(`Sentence: ${ex.parts.join(' ___ ')}`, `Options: ${ex.options.map((o) => o.label).join(' | ')}`);
      break;
    case 'tiles':
    case 'type':
      lines.push(`Prompt (${ex.promptLang === 'sl' ? 'Slovenian' : 'English'}): ${ex.audioOnly ? `(audio) ${ex.speak ?? ex.prompt}` : ex.prompt}`, `Accepted: ${ex.accepted.join(' | ')}`);
      break;
    case 'judge':
      lines.push(`Shown: ${ex.sl} = "${ex.claim}"?${ex.audioOnly ? ' (audio)' : ''}`, `Real meaning: ${ex.meaning ?? ''}`);
      break;
    case 'spell':
      lines.push(`Spell: ${ex.accepted[0]} (${ex.prompt})${ex.audioOnly ? ' (audio)' : ''}`, `Letters: ${ex.letters.map((l) => l.text).join(' ')}`);
      break;
    case 'number':
      lines.push(`Number: ${ex.display} (${ex.en})`, `Accepted: ${ex.accepted.join(' | ')}`);
      break;
    case 'speak':
      lines.push(`Say: ${ex.text} (${ex.en})`, `Accepted: ${ex.accepted.join(' | ')}`);
      break;
    case 'match':
    case 'matchAudio':
      lines.push(`Pairs: ${ex.pairs.map((p) => `${p.sl} = ${p.en}`).join(' | ')}`);
      break;
    default:
      break;
  }
  if (correct) lines.push(`App's answer: ${correct}`);
  if (answer) {
    const mine = answer.kind === 'option' ? optionLabel(answer.id) : answer.kind === 'tiles' ? answer.words.join(' ') : answer.kind === 'text' ? answer.value : answer.alts[0] ?? '';
    lines.push(`My answer: ${mine}`);
  }
  return lines.join('\n');
}
