// The Overview's weekly summary card (07 §5): last week's summary made by Number Island, or AI's
// wording of it when the parent turned that on and a reply passed the server's checks. The card
// always says which one the parent is reading, and the plain version is one tap away.

import { Panel } from '@number-island/ui';
import { type ReactNode, useState } from 'react';
import type { SummaryText } from './template';
import type { AiSummaryState } from './useWeeklySummary';
import { addDays } from './week';

export const SUMMARY_TITLE = 'Last week, in short';

function longDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** "Monday, December 1 to Sunday, December 7." */
export function weekRange(weekStart: string): string {
  return `${longDate(weekStart)} to ${longDate(addDays(weekStart, 6))}.`;
}

export function firstWeekText(name: string): string {
  return `The first weekly summary comes after ${name}’s first full week of play, on the Monday after it.`;
}

export const AI_SOURCE = 'Written by AI from last week’s numbers. Nothing personal was sent.';
export const TEMPLATE_SOURCE = 'Made by Number Island from last week’s play.';
/** The source line for a week with no play: there was no play to make it from. */
export const NO_PLAY_SOURCE = 'Made by Number Island. There was no play last week.';
export const ASKING = 'Asking AI for a friendlier wording of this summary…';

function Lines({ title, lines }: { title: string; lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      <ul className="ml-6 flex list-disc flex-col gap-1">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function Summary({ text }: { text: SummaryText }) {
  return (
    <>
      <p className="font-display text-xl font-extrabold">{text.headline}</p>
      {text.highlights.length > 0 ? (
        <ul className="ml-6 flex list-disc flex-col gap-1">
          {text.highlights.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : null}
      <Lines title="Things to watch for" lines={text.watchFor} />
      <Lines title="Try at home" lines={text.tryAtHome} />
    </>
  );
}

export function WeeklySummary({
  name,
  weekStart,
  firstWeek,
  template,
  ai,
  thisWeek,
  played = true,
}: {
  name: string;
  weekStart: string;
  /** No full week of play yet: nothing to summarise. */
  firstWeek: boolean;
  /** Last week's template (always there once a full week has passed). */
  template: SummaryText | null;
  ai: AiSummaryState;
  /** This week so far, from the template only; null when there is no play this week. */
  thisWeek: SummaryText | null;
  /** Whether last week had any play (its template then has nothing it was made from). */
  played?: boolean;
}): ReactNode {
  const [plain, setPlain] = useState(false);
  const showAi = ai.kind === 'ai' && !plain;
  return (
    <Panel as="section" title={SUMMARY_TITLE} className="ni-parent-panel">
      <div className="flex flex-col gap-3 text-lg short:gap-2" data-testid="weekly-summary">
        {firstWeek || !template ? (
          <p>{firstWeekText(name)}</p>
        ) : (
          <>
            <p className="text-base text-ink-soft">{weekRange(weekStart)}</p>
            <div
              className="flex flex-col gap-3 short:gap-2"
              data-source={showAi ? 'ai' : 'template'}
              data-testid="weekly-summary-text"
            >
              <Summary text={showAi && ai.kind === 'ai' ? ai.summary : template} />
            </div>
            <p
              className="text-base text-ink-soft"
              role={ai.kind === 'asking' ? 'status' : undefined}
            >
              {showAi
                ? AI_SOURCE
                : ai.kind === 'asking'
                  ? ASKING
                  : played
                    ? TEMPLATE_SOURCE
                    : NO_PLAY_SOURCE}
            </p>
            {ai.kind === 'ai' ? (
              <button
                type="button"
                className="inline-flex min-h-11 items-center self-start text-base font-bold underline decoration-2 underline-offset-4"
                onClick={() => setPlain(!plain)}
              >
                {plain
                  ? 'Show the version written by AI'
                  : 'Show the version made by Number Island'}
              </button>
            ) : null}
          </>
        )}
        {thisWeek ? (
          <details className="group" open={firstWeek}>
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
              <span
                aria-hidden="true"
                className="inline-block text-xl leading-none transition-transform group-open:rotate-90"
              >
                ›
              </span>
              This week so far
            </summary>
            <div className="flex flex-col gap-3 pt-1 short:gap-2">
              <Summary text={thisWeek} />
            </div>
          </details>
        ) : null}
      </div>
    </Panel>
  );
}
