import { parentSummaryRequestSchema } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { SMOKE_NOW, summarySmokeFixtures } from '../scripts/ai-smoke-summary-fixtures';
import { MockProvider } from '../src/ai/mock';
import { buildSummaryInput } from '../src/ai/summary/input';
import { SUMMARY_MAX_TOKENS, SUMMARY_SYSTEM_PROMPT } from '../src/ai/summary/prompt';
import { summaryOutputSchema, validateSummary } from '../src/ai/summary/validate';

// `pnpm ai:smoke`'s weekly summary fixtures are requests a tablet could send and the server
// accepts, so the live run measures the model, not a refused fixture. No provider is called here.

describe('the summary smoke fixtures', () => {
  const fixtures = summarySmokeFixtures();
  const personal = { ids: new Set<string>(), words: new Set<string>(), numbers: new Set<string>() };

  it('are ten varied, valid requests the server builds an input for', async () => {
    expect(fixtures).toHaveLength(10);
    expect(new Set(fixtures.map((f) => f.grade))).toEqual(new Set(['K', '1', '2']));
    expect(fixtures.some((f) => f.misconceptions.length === 0)).toBe(true);
    expect(fixtures.some((f) => f.skillsMastered.length + f.skillsInProgress.length === 1)).toBe(
      true,
    );
    const mock = new MockProvider();
    for (const request of fixtures) {
      expect(parentSummaryRequestSchema.safeParse(request).success).toBe(true);
      const built = buildSummaryInput(request, SMOKE_NOW);
      expect(built.ok, JSON.stringify(request)).toBe(true);
      if (!built.ok) continue;
      // The mock's reply, which passes every check, passes for each fixture's input too.
      const { value } = await mock.generateJson({
        system: SUMMARY_SYSTEM_PROMPT,
        input: built.value,
        schema: summaryOutputSchema,
        schemaName: 'parent_summary',
        maxTokens: SUMMARY_MAX_TOKENS,
      });
      expect(validateSummary(value, built.value, personal)).toMatchObject({ ok: true });
    }
  });
});
