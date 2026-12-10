// The AI log (07 §7, §8.4): every line the helper showed to a child on this tablet, newest first,
// so a parent can read exactly what it said. The lines live in this tablet's local `aiLog`, kept
// 90 days (`pruneAiLog`) and never synced; the page says so. Reached from Settings, "AI help".
//
// Rows of a deleted child are not shown (and the store refuses new ones). Rows written before the
// helper's guess was recorded have no guess, and read the same otherwise.

import { AI_HELPER_NAME, type ChildId } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import type { AiLogRow } from '@/data/db';
import { useSettings } from '@/data/hooks';
import { ChildHeader, useChildChoice } from '../childChoice';
import { skillName } from '../curriculumNames';
import { whenSeen } from '../overview/model';

const NAME = AI_HELPER_NAME;

/** One child's lines, newest first. */
export function childLines(rows: readonly AiLogRow[], childId: ChildId): AiLogRow[] {
  return rows
    .filter((r) => r.childId?.toLowerCase() === childId.toLowerCase())
    .sort((a, b) => b.ts - a.ts);
}

function clock(ts: number, timezone: string): string {
  try {
    return new Date(ts).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: timezone,
    });
  } catch {
    return new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function AiLogPage() {
  const { store, content } = useAppServices();
  const choice = useChildChoice();
  const settings = useSettings();
  const rows = useLiveQuery(() => store.aiLog(), [store]);
  const { child } = choice;
  const names = new Map(content.misconceptions.map((m) => [m.id, m.name]));
  const timezone = settings?.family.timezone ?? 'UTC';
  const now = Date.now();
  const lines = child && rows ? childLines(rows, child.id) : undefined;
  return (
    <div className="flex flex-col gap-5 short:gap-3" data-testid="ai-log">
      <ChildHeader title={`What ${NAME} said`} legend="Whose lines" choice={choice} />
      <p className="-mt-2 text-base text-ink-soft">
        Every hint {NAME} showed on this tablet, newest first. Kept for 90 days, on this tablet
        only: each tablet keeps its own.
      </p>
      <Panel
        as="section"
        title={child ? child.name : 'No children yet'}
        className="ni-parent-panel"
      >
        {lines === undefined ? (
          <p className="text-lg" role="status">
            Loading…
          </p>
        ) : lines.length === 0 ? (
          <p className="text-lg">
            {NAME} has not said anything to {child?.name ?? 'anyone'} yet.
          </p>
        ) : (
          <ol className="flex flex-col gap-4">
            {lines.map((r) => {
              const guess = r.misconceptionId ? names.get(r.misconceptionId) : undefined;
              return (
                <li
                  key={r.id}
                  className="flex flex-col gap-1 border-t-2 border-sand-deep/50 pt-3 first:border-t-0 first:pt-0"
                >
                  <p className="text-base text-ink-soft">
                    {capital(whenSeen(r.ts, now, timezone))}, {clock(r.ts, timezone)}
                    {r.skillId ? ` · ${skillName(content.store.graph, r.skillId)}` : ''}
                  </p>
                  <p className="text-lg">“{r.text}”</p>
                  {guess ? (
                    <p className="text-base">
                      {NAME} thought: {guess}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </Panel>
      <p>
        <Link
          to="/parent/settings"
          className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4"
        >
          Back to Settings
        </Link>
      </p>
    </div>
  );
}
