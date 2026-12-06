import { env } from 'cloudflare:workers';
import {
  type AiFeedbackRequest,
  type AiFeedbackResponse,
  defaultFamilySettings,
} from '@number-island/shared';
import { expect } from 'vitest';
import type { Env } from '../src/env';
import { app } from '../src/index';
import { api, ORIGIN, pairDevice, setupFamily, syncOk } from './helpers';

// Helpers for the AI tests. Tests never reach a provider: they use MockProvider, or a real
// provider class with a stub fetch that records what would have been sent.

export function feedbackRequest(overrides: Partial<AiFeedbackRequest> = {}): AiFeedbackRequest {
  return {
    ageBand: '5-6',
    grade: 'K',
    skill: { id: 'CPS.03', name: 'Partners of 10' },
    item: {
      format: 'tenframe-fill',
      tier: 'pictorial',
      promptText: '7 and how many make 10?',
      params: { a: 7 },
    },
    correctAnswer: '3',
    childResponse: '4',
    attemptNo: 1,
    matchedMisconceptions: ['MC.off-by-one-counting'],
    misconceptionLibrary: [{ id: 'MC.off-by-one-counting', description: 'counts one extra' }],
    recentPattern: { sameSkillWrongInRow: 1 },
    phraseBank: ['ph.look-at-the-empty-boxes', 'ph.lets-count-together'],
    ...overrides,
  };
}

/** Worker env with mock feedback (no key needed) unless overridden. */
export function aiEnv(overrides: Partial<Env> = {}): Env {
  return {
    ...(env as unknown as Env),
    AI_FEEDBACK_PROVIDER: 'mock',
    AI_FEEDBACK_MODEL: 'mock-1',
    AI_FEEDBACK_FALLBACK_MODEL: '',
    ...overrides,
  };
}

/** POST /api/ai/consent with a parent session cookie. */
export async function putConsent(
  cookie: string,
  consent: { feedback: boolean; parentSummary?: boolean; avatarPhoto?: boolean },
): Promise<Response> {
  return api('/api/ai/consent', {
    method: 'POST',
    cookie,
    body: { parentSummary: false, avatarPhoto: false, ...consent },
  });
}

/**
 * A family with a paired tablet whose synced family settings set the AI switches. The parent's
 * server-side consent follows the feedback switch unless `consent` says otherwise.
 */
export async function aiFamily(
  ai: { feedback: boolean; mode?: 'phrases' | 'text'; consent?: boolean } | null = {
    feedback: true,
  },
) {
  const family = await setupFamily();
  const device = await pairDevice(family.cookie);
  if (ai !== null && (ai.consent ?? ai.feedback)) {
    expect((await putConsent(family.cookie, { feedback: true })).status).toBe(200);
  }
  if (ai !== null) {
    const value = {
      ...defaultFamilySettings('UTC'),
      'ai.feedback': ai.feedback,
      'ai.feedbackMode': ai.mode ?? 'text',
    };
    await syncOk(device.deviceToken, {
      settings: [{ key: 'family', value, updatedAt: Date.now() }],
    });
  }
  return {
    familyId: family.familyId,
    deviceId: device.deviceId,
    token: device.deviceToken,
    cookie: family.cookie,
  };
}

/** POST /api/ai/feedback through the app with an env override. */
export async function postFeedback(
  token: string,
  body: unknown,
  workerEnv: Env = aiEnv(),
): Promise<Response> {
  return app.request(
    `${ORIGIN}/api/ai/feedback`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    },
    workerEnv,
  );
}

export async function feedbackOf(res: Response): Promise<AiFeedbackResponse['feedback']> {
  expect(res.status).toBe(200);
  return ((await res.json()) as AiFeedbackResponse).feedback;
}

/** A recorded HTTP request to a provider. */
export interface Sent {
  url: string;
  headers: Headers;
  body: string;
}

/**
 * A fetch that records requests and answers each with the next queued response. `next` returns
 * a Response, or throws to simulate a network failure.
 */
export function stubFetch(next: (sent: Sent, index: number) => Response | Promise<Response>) {
  const sent: Sent[] = [];
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const record: Sent = {
      url: request.url,
      headers: request.headers,
      body: init?.body ? String(init.body) : '',
    };
    sent.push(record);
    return next(record, sent.length - 1);
  }) as typeof globalThis.fetch;
  return { fetch, sent };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** An OpenAI Responses API reply carrying `text` as its output. */
export function openAiReply(
  text: string,
  extra: { status?: string; refusal?: boolean; model?: string } = {},
) {
  return {
    id: 'resp_test',
    object: 'response',
    created_at: 1,
    status: extra.status ?? 'completed',
    model: extra.model ?? 'gpt-6.2-sol',
    output: [
      {
        type: 'message',
        id: 'msg_test',
        role: 'assistant',
        status: 'completed',
        content: extra.refusal
          ? [{ type: 'refusal', refusal: 'I cannot help with that.' }]
          : [{ type: 'output_text', text, annotations: [] }],
      },
    ],
    usage: {
      input_tokens: 1000,
      input_tokens_details: { cached_tokens: 400 },
      output_tokens: 200,
      output_tokens_details: { reasoning_tokens: 100 },
      total_tokens: 1200,
    },
  };
}

/** A Claude Messages API reply. */
export function anthropicReply(text: string, stopReason = 'end_turn') {
  return {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    content: stopReason === 'refusal' ? [] : [{ type: 'text', text }],
    stop_reason: stopReason,
    stop_details: stopReason === 'refusal' ? { type: 'refusal', category: null } : null,
    usage: {
      input_tokens: 500,
      output_tokens: 100,
      cache_read_input_tokens: 1000,
      cache_creation_input_tokens: 0,
    },
  };
}

export function openAiError(status: number, code: string | null, message = 'provider says no') {
  return jsonResponse(
    { error: { message, type: 'invalid_request_error', code, param: null } },
    status,
  );
}

export const VALID_TEXT_REPLY = {
  mode: 'text',
  phrases: [],
  text: 'Look at the empty boxes. How many are still empty?',
  likelyMisconception: 'MC.off-by-one-counting',
  confidence: 0.8,
  revealsAnswer: false,
};
