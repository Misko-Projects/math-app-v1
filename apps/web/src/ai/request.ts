// The body of `POST /api/ai/feedback` (07 §2), built from content and the attempt only: the age
// band (never a birth year), the grade, the skill, the item's format, tier, prompt text and
// params, the right answer, the child's answer when it is a number or a choice, the matched
// misconceptions with their library entries, and the phrase ids that fit the item. No name and
// no id of a child, a device or the family; nothing a child typed (children never type, 07 §8.1).
// `request.test.ts` asserts the body field by field.

import type {
  AiFeedbackRequest,
  AnswerSpec,
  ChildContext,
  MisconceptionSpec,
  ResponseValue,
  SkillGraph,
  WidgetConfig,
} from '@number-island/shared';
import type { AiAsk } from '@/runner/TaskRunner';
import { phraseIdsFor } from './phraseBank';
import { shownScale } from './scale';

export interface AiRequestContent {
  graph: Pick<SkillGraph, 'skills'>;
  misconceptions: readonly Pick<MisconceptionSpec, 'id' | 'name' | 'skills'>[];
  /** Every narration key shipped (the phrase ids are taken from it). */
  narrationKeys: Iterable<string>;
}

/**
 * How a pair of numbers is written for the item's widget: a time ("7:30"), a fraction ("1/2") or
 * dollars and cents ("$1.25"), the forms the server's answer-leak guard reads as spoken times,
 * fraction words and money (apps/api/src/ai/feedback/numbers.ts). Null: a plain list.
 */
export function pairForm(widget: WidgetConfig | undefined): 'time' | 'fraction' | 'money' | null {
  if (!widget) return null;
  if (widget.format === 'clock-read' && widget.input === 'digital-pad') return 'time';
  if (widget.format === 'fraction-pick' && widget.mode === 'name') return 'fraction';
  if (widget.format === 'fraction-line' && widget.mode === 'read') return 'fraction';
  if (widget.format === 'coin-count' && widget.answerUnit === 'dollars-cents') return 'money';
  return null;
}

function writePair(form: NonNullable<ReturnType<typeof pairForm>>, a: number, b: number): string {
  const two = String(b).padStart(2, '0');
  if (form === 'time') return `${a}:${two}`;
  if (form === 'money') return `$${a}.${two}`;
  return `${a}/${b}`;
}

/**
 * An answer or a response as the server reads it: a number, numbers, a choice id; else null. A
 * pair of numbers on a clock, fraction or money item is written as such (`pairForm`). A number is
 * written as the child saw and typed it (`shownScale`): the hundredths line sends "0.47", never
 * its stored 47, so the answer-leak guard looks for the decimal a helper line could give away.
 */
export function answerText(v: AnswerSpec | ResponseValue, widget?: WidgetConfig): string | null {
  switch (v.kind) {
    case 'number':
    case 'placement': {
      if (!Number.isFinite(v.value)) return null;
      const scale = shownScale(widget);
      return String(scale === 1 ? v.value : Number((v.value / scale).toFixed(2)));
    }
    case 'numbers': {
      if (v.values.length === 0 || !v.values.every(Number.isFinite)) return null;
      const form = pairForm(widget);
      const [a, b] = v.values;
      if (form && v.values.length === 2 && a !== undefined && b !== undefined) {
        return writePair(form, a, b);
      }
      return v.values.join(', ');
    }
    case 'choice':
      return v.id;
    default:
      return null;
  }
}

/** The 07 §2 request for one wrong attempt, or null when it cannot be sent (no answer text). */
export function buildAiRequest(
  child: Pick<ChildContext, 'ageBand' | 'grade'>,
  ask: AiAsk,
  content: AiRequestContent,
  round: { paced: boolean } = { paced: false },
): AiFeedbackRequest | null {
  const { item } = ask;
  const correctAnswer = answerText(item.answer, item.widget);
  const childResponse = answerText(ask.response, item.widget);
  if (correctAnswer === null || childResponse === null) return null;
  const skill = content.graph.skills[item.skillId];
  if (!skill) return null;
  const library = content.misconceptions
    .filter((m) => m.skills.includes(item.skillId) || ask.misconceptionIds.includes(m.id))
    .slice(0, 32)
    .map((m) => ({ id: m.id, description: m.name }));
  return {
    ageBand: child.ageBand,
    grade: child.grade,
    skill: { id: item.skillId, name: skill.name },
    item: {
      format: item.format,
      tier: item.tier,
      promptText: item.prompt.text,
      params: { ...item.params },
    },
    correctAnswer,
    childResponse,
    attemptNo: ask.attemptNo,
    matchedMisconceptions: ask.misconceptionIds.slice(0, 16),
    misconceptionLibrary: library,
    recentPattern: { sameSkillWrongInRow: ask.sameSkillWrongInRow },
    phraseBank: phraseIdsFor(item.skillId, item.format, content.narrationKeys, round),
  };
}
