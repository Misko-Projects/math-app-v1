// The weekly summary card: the template always, the AI version only when it came, with its source
// said, a way back to the template, and nothing to summarise before the first full week.

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SummaryText } from './template';
import {
  AI_SOURCE,
  ASKING,
  firstWeekText,
  SUMMARY_TITLE,
  NO_PLAY_SOURCE,
  TEMPLATE_SOURCE,
  WeeklySummary,
  weekRange,
} from './WeeklySummary';

afterEach(cleanup);

const TEMPLATE: SummaryText = {
  headline: 'Ada played maths on 3 days last week, 42 minutes in all.',
  highlights: ['Learned: Add within 10.'],
  watchFor: [
    'Ada sometimes counts the starting number when counting on. Seen in 3 of the latest tries up to the end of last week.',
  ],
  tryAtHome: ['Count spoons.', 'Count steps.'],
};
const AI = {
  headline: 'A steady week of maths for Ada.',
  highlights: ['One.', 'Two.', 'Three.'] as [string, string, string],
  watchFor: [],
  tryAtHome: ['Pour water.', 'Sort socks.'] as [string, string],
};

function card(over: Partial<Parameters<typeof WeeklySummary>[0]> = {}) {
  render(
    <WeeklySummary
      name="Ada"
      weekStart="2026-11-02"
      firstWeek={false}
      template={TEMPLATE}
      ai={{ kind: 'off' }}
      thisWeek={null}
      {...over}
    />,
  );
  return screen.getByTestId('weekly-summary');
}

describe('<WeeklySummary>', () => {
  it('AI off: the template, the week and where it came from; no switch to an AI version', () => {
    const c = card();
    expect(screen.getByRole('heading', { name: SUMMARY_TITLE })).toBeTruthy();
    expect(within(c).getByText(weekRange('2026-11-02'))).toBeTruthy();
    expect(screen.getByTestId('weekly-summary-text').dataset.source).toBe('template');
    expect(within(c).getByText(TEMPLATE.headline)).toBeTruthy();
    expect(within(c).getByRole('heading', { name: 'Things to watch for' })).toBeTruthy();
    expect(within(c).getByText(TEMPLATE_SOURCE)).toBeTruthy();
    expect(within(c).queryByRole('button')).toBeNull();
    expect(c.textContent).not.toMatch(/AI/);
  });

  it('a week without play: its own source line, not "from last week’s play"', () => {
    const c = card({ played: false });
    expect(within(c).getByText(NO_PLAY_SOURCE)).toBeTruthy();
    expect(within(c).queryByText(TEMPLATE_SOURCE)).toBeNull();
  });

  it('asking: the template stays, with a status line', () => {
    const c = card({ ai: { kind: 'asking' } });
    expect(screen.getByTestId('weekly-summary-text').dataset.source).toBe('template');
    expect(within(c).getByRole('status').textContent).toBe(ASKING);
  });

  it('no AI version (refused, failed, offline): the template, said as such', () => {
    const c = card({ ai: { kind: 'none' } });
    expect(screen.getByTestId('weekly-summary-text').dataset.source).toBe('template');
    expect(within(c).getByText(TEMPLATE_SOURCE)).toBeTruthy();
    expect(within(c).queryByRole('status')).toBeNull();
  });

  it('the AI version says it was written by AI, and the parent can switch back and forth', () => {
    const c = card({ ai: { kind: 'ai', summary: AI } });
    const text = screen.getByTestId('weekly-summary-text');
    expect(text.dataset.source).toBe('ai');
    expect(within(c).getByText(AI.headline)).toBeTruthy();
    expect(within(c).getByText(AI_SOURCE)).toBeTruthy();
    expect(within(c).queryByRole('heading', { name: 'Things to watch for' })).toBeNull();
    fireEvent.click(
      within(c).getByRole('button', { name: 'Show the version made by Number Island' }),
    );
    expect(text.dataset.source).toBe('template');
    expect(within(c).getByText(TEMPLATE.headline)).toBeTruthy();
    expect(within(c).getByText(TEMPLATE_SOURCE)).toBeTruthy();
    fireEvent.click(within(c).getByRole('button', { name: 'Show the version written by AI' }));
    expect(text.dataset.source).toBe('ai');
  });

  it('before the first full week: says when the first summary comes; this week so far is open', () => {
    const thisWeek: SummaryText = { ...TEMPLATE, headline: 'So far this week: 10 minutes.' };
    const c = card({ firstWeek: true, template: null, thisWeek });
    expect(within(c).getByText(firstWeekText('Ada'))).toBeTruthy();
    expect(screen.queryByTestId('weekly-summary-text')).toBeNull();
    const details = c.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(true);
    expect(within(details).getByText('This week so far')).toBeTruthy();
    expect(within(details).getByText(thisWeek.headline)).toBeTruthy();
  });

  it('this week so far is folded away once there is a last week to show', () => {
    const c = card({ thisWeek: { ...TEMPLATE, headline: 'So far this week: 10 minutes.' } });
    expect((c.querySelector('details') as HTMLDetailsElement).open).toBe(false);
  });

  it('the parent words have no dash characters', () => {
    for (const t of [
      AI_SOURCE,
      TEMPLATE_SOURCE,
      ASKING,
      firstWeekText('Ada'),
      weekRange('2026-11-02'),
    ]) {
      expect(t).not.toMatch(/[‐-―-]/);
    }
  });
});
