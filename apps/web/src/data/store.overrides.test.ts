// Two parents mark the same skill on two devices (06 §3, #23): after sync both devices hold the
// same learner projection whatever order the two `skill.override` events arrived in. The store
// applies an event that sorts before its row's last one by refolding the row (`reconcile`).

import type { AnyEventEnvelope, ChildId } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { CHILD_K, testEnv } from './store.test-support';

const CHILD = CHILD_K as ChildId;

describe('skill.override from two devices', () => {
  it('folds to the same projection in both arrival orders', async () => {
    const env = testEnv();
    const writer = await env.open('writer');
    const other = await writer.append(
      'skill.override',
      { skillId: 'CNT.02', to: 'mastered' },
      { childId: CHILD },
    );
    env.clock.advance(60_000);
    const marked = await writer.append(
      'skill.override',
      { skillId: 'CNT.01', to: 'mastered' },
      { childId: CHILD },
    );
    env.clock.advance(60_000);
    const reset = await writer.append(
      'skill.override',
      { skillId: 'CNT.01', to: 'reset' },
      { childId: CHILD },
    );
    const all: AnyEventEnvelope[] = [other, marked, reset];

    const tabletA = await env.open('a');
    for (const e of all) await tabletA.ingest([e], { source: 'server' });
    const tabletB = await env.open('b');
    for (const e of [...all].reverse()) await tabletB.ingest([e], { source: 'server' });

    const a = await tabletA.skillStates(CHILD);
    const b = await tabletB.skillStates(CHILD);
    expect(a?.skills['CNT.01']?.override).toBe('reset');
    expect(a?.skills['CNT.02']?.override).toBe('mastered');
    expect(b).toEqual(a);
    // And equal to the writer's own projection, built in order as it wrote.
    expect(await writer.skillStates(CHILD)).toEqual(a);
  });
});
