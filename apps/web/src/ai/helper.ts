// The AI helper for one child's request (07 §2, §7): asks the island server for a line after a
// wrong answer and records a line the screen showed. The app loads this file (and the rest of
// `src/ai`) only while the family's `ai.feedback` is on.
//
// Silent on every failure (07 §2): offline, no device token, a slow, refused, failed or invalid
// reply, `{ feedback: null }`: the answer is null and the child sees and hears what they would
// with AI off. Nothing is retried or queued, and nothing about a request is logged.

import {
  type AiFeedbackLine,
  type AiFeedbackOutput,
  aiFeedbackResponseSchema,
  apiRoutes,
  type ChildContext,
  type EventId,
  type FamilySettings,
  type SkillId,
} from '@number-island/shared';
import type { DataStore } from '@/data/store';
import type { AiAsk, AiHelper, AiReply } from '@/runner/TaskRunner';
import { type AiRequestContent, buildAiRequest } from './request';

/** 07 §2: the helper's guess at the misconception is recorded only from this confidence. */
export const AI_DIAGNOSIS_MIN_CONFIDENCE = 0.7;

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface AiHelperDeps {
  store: Pick<DataStore, 'device' | 'append' | 'logAi' | 'eventsOfType'>;
  content: AiRequestContent;
  child: Pick<ChildContext, 'childId' | 'ageBand' | 'grade'>;
  mode: FamilySettings['ai.feedbackMode'];
  fetch?: FetchLike;
  online?: () => boolean;
}

/**
 * The longest text line the helper shows. The server takes up to 240 characters; past this one
 * the line, with the introduction before it, no longer fits the header at 960×600 without
 * making it taller (`helperSize`), so it is dropped like any other failure: silently.
 */
export const AI_TEXT_MAX_CHARS = 160;

/** The line to deliver, or null when the reply does not match the family's mode, is empty or is too long. */
export function replyLine(
  out: AiFeedbackOutput,
  mode: AiHelperDeps['mode'],
): AiFeedbackLine | null {
  if (out.mode !== mode) return null;
  if (out.mode === 'phrases') {
    return out.phrases.length > 0 ? { mode: 'phrases', parts: out.phrases } : null;
  }
  const text = out.text.trim();
  return text && text.length <= AI_TEXT_MAX_CHARS ? { mode: 'text', text } : null;
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function createAiHelper(deps: AiHelperDeps): AiHelper {
  const doFetch: FetchLike = deps.fetch ?? ((input, init) => fetch(input, init));
  const online = deps.online ?? (() => navigator.onLine !== false);
  // Whether this child has met the helper: any `ai.feedback.shown` of theirs (events sync, so a
  // second tablet does not introduce it again). Set once a line is shown here.
  let met: boolean | null = null;
  const hasMet = async (): Promise<boolean> => {
    met ??= (await deps.store.eventsOfType(['ai.feedback.shown'])).some(
      (e) => e.childId === deps.child.childId,
    );
    return met;
  };

  async function ask(a: AiAsk, signal: AbortSignal): Promise<AiReply | null> {
    try {
      if (!online()) return null;
      const body = buildAiRequest(deps.child, a, deps.content);
      if (!body) return null;
      const { deviceToken } = await deps.store.device();
      if (!deviceToken || signal.aborted) return null;
      const res = await doFetch(apiRoutes.aiFeedback.path, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          authorization: `Bearer ${deviceToken}`,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) return null;
      const parsed = aiFeedbackResponseSchema.safeParse(await res.json());
      if (!parsed.success || !parsed.data.feedback) return null;
      const out = parsed.data.feedback;
      const line = replyLine(out, deps.mode);
      if (!line) return null;
      const intro = !(await hasMet());
      if (signal.aborted) return null;
      return { line, misconceptionId: out.likelyMisconception, confidence: out.confidence, intro };
    } catch {
      return null;
    }
  }

  async function shown(s: {
    reply: AiReply;
    words: string;
    attemptEventId: EventId;
    skillId: SkillId;
  }): Promise<void> {
    met = true;
    const sure = s.reply.confidence >= AI_DIAGNOSIS_MIN_CONFIDENCE;
    const misconceptionId = sure ? s.reply.misconceptionId : null;
    await deps.store.append(
      'ai.feedback.shown',
      {
        attemptEventId: s.attemptEventId,
        mode: s.reply.line.mode,
        textHash: await sha256Hex(s.words),
        aiMisconceptionId: misconceptionId,
        confidence: s.reply.confidence,
      },
      { childId: deps.child.childId },
    );
    await deps.store.logAi({
      childId: deps.child.childId,
      skillId: s.skillId,
      text: s.words,
      misconceptionId,
    });
  }

  return { ask, shown };
}
