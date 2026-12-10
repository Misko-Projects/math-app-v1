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
} from '@number-island/shared';
import type { AiAsk } from '@/runner/TaskRunner';
import { phraseIdsFor } from './phraseBank';

export interface AiRequestContent {
  graph: Pick<SkillGraph, 'skills'>;
  misconceptions: readonly Pick<MisconceptionSpec, 'id' | 'name' | 'skills'>[];
  /** Every narration key shipped (the phrase ids are taken from it). */
  narrationKeys: Iterable<string>;
}

/** An answer or a response as the server reads it: a number, numbers, a choice id; else null. */
export function answerText(v: AnswerSpec | ResponseValue): string | null {
  switch (v.kind) {
    case 'number':
    case 'placement':
      return Number.isFinite(v.value) ? String(v.value) : null;
    case 'numbers':
      return v.values.length > 0 && v.values.every(Number.isFinite) ? v.values.join(', ') : null;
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
  const correctAnswer = answerText(item.answer);
  const childResponse = answerText(ask.response);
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
