// Settings, "AI help" (07 §2, §4, §5, §7, §8.6): the helper's hints for the children, the weekly
// summary for the parent and making a look from a photo (#24), each off by default. Turning one on posts the parent's consent for that
// feature to the server (only a parent session can; the server merges it, so the other feature's
// consent stays as it was) and then writes the synced family switch (`ai.feedback`,
// `ai.parentSummary`); turning it off writes the switch first (every tablet stops after a sync)
// and then withdraws the consent (the server stops at once). Each part says what is sent, to which
// provider and model, what it costs at most each month, and what the provider does with it,
// exactly as docs/PRIVACY.md says. With no key on the server, or the month's budget used up, a
// switch is not offered as if it worked.
//
// Every sentence that names the helper takes its name from `AI_HELPER_NAME`.

import {
  AI_HELPER_NAME,
  type FamilySettings,
  type HealthResponse,
  waitingSuggestion,
} from '@number-island/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { useProfiles } from '@/data/hooks';
import { useParentApi } from '../ParentContext';
import { clearSaved } from '../summary/useWeeklySummary';
import { saveFamilySetting } from './model';

const NAME = AI_HELPER_NAME;

/** Who runs a model, from its id; null for one we do not know. */
export function providerOf(model: string): 'OpenAI' | 'Anthropic' | 'test' | null {
  if (/^gpt-/.test(model)) return 'OpenAI';
  if (/^claude-/.test(model)) return 'Anthropic';
  if (/^mock-/.test(model)) return 'test';
  return null;
}

/** What the provider does with the data: the words of docs/PRIVACY.md and 07 §7, no stronger. */
const PROVIDER_TERMS: Record<'OpenAI' | 'Anthropic', string> = {
  OpenAI:
    'OpenAI says this data is not used for training unless you opt in, and abuse monitoring logs are kept for up to 30 days, or longer when the law requires it.',
  Anthropic:
    'Anthropic says this data is not used for training by default and is deleted within 30 days, unless it must be kept longer to enforce its usage policy or by law.',
};

/** What the hints are, for the switch's hint (Settings) and the wizard's row. */
export const HINTS_ARE = `When your child gets an answer wrong, ${NAME}, a computer helper, can add a short hint after the usual one. ${NAME} never gives the answer and never decides what is right.`;

/** What is sent for a hint: the words of docs/PRIVACY.md. */
export const WHAT_IS_SENT =
  'What is sent: your child’s age range and grade, the question, the right answer and your child’s answer. Nothing personal: no name, no birthday, nothing your child could type.';

export function usd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

/** The month's cap, for the whole family (every AI feature shares it). */
export function costLine(
  monthlyUsd: number,
  feature: 'feedback' | 'summary' | 'photo' = 'feedback',
): string {
  if (feature === 'feedback')
    return `It costs at most ${usd(monthlyUsd)} a month for your whole family. After that, the hints stop until the next month.`;
  if (feature === 'summary')
    return `All AI together costs at most ${usd(monthlyUsd)} a month for your whole family. After that, the summary made by Number Island shows until the next month.`;
  // One photo: the #24 smoke run measured $0.0082 on claude-opus-5-5, rounded up to a whole cent.
  return `One photo costs about 1 cent. All AI together costs at most ${usd(monthlyUsd)} a month for your whole family. After that, making a look from a photo stops until the next month.`;
}

/** Making a look from a photo (07 §4, #24): the switch's label, hint and what is sent. */
export const PHOTO_LABEL = 'Make a look from a photo';
export const PHOTO_IS =
  'A photo of your child suggests a look in their character creator. Your child changes anything and taps Done. No picture of your child is made.';
export const PHOTO_SENT =
  'What is sent: one photo, made smaller, with where and when it was taken removed. Only the creator’s choices come back: skin colour, hair, eye colour, eyebrows, glasses and freckles. The photo is not kept on this device or on your Number Island server. The suggested look is kept with your family’s data like any other look.';
/** The photo's own limit, under the family's monthly cap. */
export const PHOTO_LIMIT = 'At most 3 photos a day.';

type State =
  | { kind: 'checking' }
  | { kind: 'unreachable' }
  | { kind: 'no-key' }
  | { kind: 'spent'; monthlyUsd: number }
  | { kind: 'ready'; model: string | null; monthlyUsd: number | null };

export function aiHelpState(
  health: HealthResponse | null | 'unreachable',
  feature: 'feedback' | 'summary' | 'vision' = 'feedback',
): State {
  if (health === null) return { kind: 'checking' };
  if (health === 'unreachable') return { kind: 'unreachable' };
  if (!health.ai[feature]) return { kind: 'no-key' };
  if (health.aiBudget && !health.aiBudget.left)
    return { kind: 'spent', monthlyUsd: health.aiBudget.monthlyUsd };
  return {
    kind: 'ready',
    model: health.aiModels?.[feature] ?? null,
    monthlyUsd: health.aiBudget?.monthlyUsd ?? null,
  };
}

/** What the weekly summary with AI is, for the switch's hint (Settings) and the wizard's row. */
export const SUMMARY_IS =
  'Once a week, when you open the Overview, AI rewrites last week’s summary in friendlier words. Without it you still get the same summary, made by Number Island.';

/** What is sent for the summary: the words of docs/PRIVACY.md. */
export const SUMMARY_SENT =
  'What is sent: your child’s age range and grade, and last week’s numbers: the skills learned, practised and coming next, the kinds of mistakes the game noticed and how often, minutes played and how first tries went. Nothing personal: no name, no birthday.';

/** The summary's own limit, under the family's monthly cap. */
export const SUMMARY_LIMIT = 'At most one request a week for each child.';

export function AiHelpGroup({
  value,
  save,
  Switch,
}: {
  value: FamilySettings;
  /** The page's saver: "Saved: …", or what failed, in its status line. */
  save: (what: string, write: () => Promise<void>) => void;
  Switch: (props: {
    label: string;
    hint?: string;
    on: boolean;
    disabled?: boolean;
    onChange: (on: boolean) => void;
  }) => ReactNode;
}) {
  const api = useParentApi();
  const { store, sync } = useAppServices();
  const [health, setHealth] = useState<HealthResponse | null | 'unreachable'>(null);
  const [busy, setBusy] = useState(false);
  const { aiConsent } = api;
  const modeId = useId();

  useEffect(() => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000);
    api.health(ctl.signal).then(
      (h) => setHealth(h),
      () => setHealth('unreachable'),
    );
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [api]);

  const state = aiHelpState(health);
  const on = value['ai.feedback'];

  const turn = (next: boolean) => {
    setBusy(true);
    save(`hints from ${NAME}`, async () => {
      try {
        if (next) {
          // Consent first: a switch that is on must work. Only this feature's consent: the server
          // keeps the others as they are.
          await aiConsent({ feedback: true });
          await saveFamilySetting(store, { 'ai.feedback': true });
          // The server needs the family switch too: send it now, not at the next sync.
          void sync.syncNow('manual');
        } else {
          // Off at once here (and on the other tablets after a sync); the server needs both the
          // switch and the consent, so it is off even if withdrawing the consent fails now.
          await saveFamilySetting(store, { 'ai.feedback': false });
          void sync.syncNow('manual');
          await aiConsent({ feedback: false }).catch((e: unknown) =>
            recordDiagnostic('settings.ai', e),
          );
        }
      } finally {
        setBusy(false);
      }
    });
  };

  const summaryState = aiHelpState(health, 'summary');
  const summaryOn = value['ai.parentSummary'];
  const turnSummary = (next: boolean) => {
    setBusy(true);
    save('the weekly summary with AI', async () => {
      try {
        if (next) {
          await aiConsent({ parentSummary: true });
          await saveFamilySetting(store, { 'ai.parentSummary': true });
          void sync.syncNow('manual');
        } else {
          await saveFamilySetting(store, { 'ai.parentSummary': false });
          void sync.syncNow('manual');
          // What this tablet kept from AI goes too; the Overview shows the template at once.
          clearSaved();
          await aiConsent({ parentSummary: false }).catch((e: unknown) =>
            recordDiagnostic('settings.ai', e),
          );
        }
      } finally {
        setBusy(false);
      }
    });
  };
  const summaryOff = summaryOn ? (
    <Switch label={SUMMARY_LABEL} on disabled={busy} onChange={() => turnSummary(false)} />
  ) : null;

  const photoState = aiHelpState(health, 'vision');
  const photoOn = value['ai.avatarPhoto'];
  const turnPhoto = (next: boolean) => {
    setBusy(true);
    save('making a look from a photo', async () => {
      try {
        if (next) {
          await aiConsent({ avatarPhoto: true });
          await saveFamilySetting(store, { 'ai.avatarPhoto': true });
          void sync.syncNow('manual');
        } else {
          await saveFamilySetting(store, { 'ai.avatarPhoto': false });
          void sync.syncNow('manual');
          await aiConsent({ avatarPhoto: false }).catch((e: unknown) =>
            recordDiagnostic('settings.ai', e),
          );
        }
      } finally {
        setBusy(false);
      }
    });
  };
  const photoOff = photoOn ? (
    <Switch label={PHOTO_LABEL} on disabled={busy} onChange={() => turnPhoto(false)} />
  ) : null;
  // A look sent to a child that still waits can be taken back from the photo page, whatever the
  // switch, the key, the budget or the connection: so the way there stays while one waits.
  const lookWaits = useLookWaiting();
  const takeBack = lookWaits ? <PhotoLinks label="Take back a look you sent" /> : null;

  const setMode = (mode: FamilySettings['ai.feedbackMode']) =>
    save(`how ${NAME} talks`, async () => {
      await saveFamilySetting(store, { 'ai.feedbackMode': mode });
      // The server answers in the family's mode: send it now, not at the next sync.
      void sync.syncNow('manual');
    });

  const offSwitch = on ? (
    <Switch label={`Hints from ${NAME}`} on disabled={busy} onChange={() => turn(false)} />
  ) : null;

  return (
    <div className="flex flex-col gap-4" data-testid="ai-help">
      {state.kind === 'checking' ? (
        <p className="text-lg" role="status">
          Checking your Number Island server…
        </p>
      ) : state.kind === 'unreachable' ? (
        <>
          <p className="text-lg">
            Couldn’t reach your Number Island server, so the hints can’t be turned on now. Try again
            later.
          </p>
          {offSwitch}
        </>
      ) : state.kind === 'no-key' ? (
        <>
          <p className="text-lg">
            Hints from {NAME} need an AI key on your Number Island server, and the server has none.
            Everything else works without it.
          </p>
          {offSwitch}
        </>
      ) : state.kind === 'spent' ? (
        <>
          <p className="text-lg">
            This month’s AI budget of {usd(state.monthlyUsd)} is used up. {NAME} is quiet until the
            first day of next month.
          </p>
          {offSwitch}
        </>
      ) : (
        <>
          <Switch
            label={`Hints from ${NAME}`}
            hint={HINTS_ARE}
            on={on}
            disabled={busy}
            onChange={turn}
          />
          <p className="text-base">{WHAT_IS_SENT}</p>
          <ProviderLine model={state.model} />
          {state.monthlyUsd !== null ? (
            <p className="text-base">{costLine(state.monthlyUsd)}</p>
          ) : null}
          {on ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="font-bold">How {NAME} talks</legend>
              {(
                [
                  ['phrases', `Ready-made phrases in ${NAME}’s own voice (recommended)`],
                  ['text', 'Its own short sentences, read by this tablet’s voice'],
                ] as const
              ).map(([mode, label]) => (
                <label key={mode} className="flex min-h-11 items-center gap-3 text-lg">
                  <input
                    type="radio"
                    name={modeId}
                    className="size-6 accent-sea-deep"
                    checked={value['ai.feedbackMode'] === mode}
                    onChange={() => setMode(mode)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          ) : null}
        </>
      )}
      <p className="text-base">
        <Link
          to="/parent/settings/ai-log"
          className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4"
        >
          See what {NAME} said
        </Link>
      </p>
      <div
        className="flex flex-col gap-4 border-t-2 border-sand-deep pt-4"
        data-testid="ai-summary"
      >
        {summaryState.kind === 'checking' ? null : summaryState.kind === 'unreachable' ? (
          <>
            <p className="text-lg">
              Couldn’t reach your Number Island server, so the weekly summary with AI can’t be
              turned on now. The summary made by Number Island still shows on the Overview.
            </p>
            {summaryOff}
          </>
        ) : summaryState.kind === 'no-key' ? (
          <>
            <p className="text-lg">
              The weekly summary with AI needs an AI key on your Number Island server, and the
              server has none. The summary made by Number Island still shows on the Overview.
            </p>
            {summaryOff}
          </>
        ) : summaryState.kind === 'spent' ? (
          <>
            <p className="text-lg">
              This month’s AI budget of {usd(summaryState.monthlyUsd)} is used up. The Overview
              shows the summary made by Number Island until the first day of next month.
            </p>
            {summaryOff}
          </>
        ) : (
          <>
            <Switch
              label={SUMMARY_LABEL}
              hint={SUMMARY_IS}
              on={summaryOn}
              disabled={busy}
              onChange={turnSummary}
            />
            <p className="text-base">{SUMMARY_SENT}</p>
            <ProviderLine model={summaryState.model} />
            <p className="text-base">
              {SUMMARY_LIMIT}
              {summaryState.monthlyUsd !== null
                ? ` ${costLine(summaryState.monthlyUsd, 'summary')}`
                : ''}
            </p>
          </>
        )}
      </div>
      <div className="flex flex-col gap-4 border-t-2 border-sand-deep pt-4" data-testid="ai-photo">
        {photoState.kind === 'checking' ? null : photoState.kind === 'unreachable' ? (
          <>
            <p className="text-lg">
              Couldn’t reach your Number Island server, so making a look from a photo can’t be
              turned on now. The character creator works as always.
            </p>
            {photoOff}
            {takeBack}
          </>
        ) : photoState.kind === 'no-key' ? (
          <>
            <p className="text-lg">
              Making a look from a photo needs an AI key from Anthropic on your Number Island
              server, and the server has none. The character creator works as always.
            </p>
            {photoOff}
            {takeBack}
          </>
        ) : photoState.kind === 'spent' ? (
          <>
            <p className="text-lg">
              This month’s AI budget of {usd(photoState.monthlyUsd)} is used up. You can make a look
              from a photo again on the first day of next month.
            </p>
            {photoOff}
            {takeBack}
          </>
        ) : (
          <>
            <Switch
              label={PHOTO_LABEL}
              hint={PHOTO_IS}
              on={photoOn}
              disabled={busy}
              onChange={turnPhoto}
            />
            <p className="text-base">{PHOTO_SENT}</p>
            <ProviderLine model={photoState.model} />
            <p className="text-base">
              {PHOTO_LIMIT}
              {photoState.monthlyUsd !== null ? ` ${costLine(photoState.monthlyUsd, 'photo')}` : ''}
            </p>
            {photoOn ? <PhotoLinks label="Make a look from a photo" /> : takeBack}
          </>
        )}
      </div>
    </div>
  );
}

export const SUMMARY_LABEL = 'Weekly summary with AI';

/** The way in: the photo page, which chooses the child. */
function PhotoLinks({ label }: { label: string }) {
  return (
    <p className="text-base">
      <Link
        to="/parent/photo-look"
        className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4"
      >
        {label}
      </Link>
    </p>
  );
}

/** True while a look from a photo waits for any child of this family (#24). */
function useLookWaiting(): boolean {
  const { store } = useAppServices();
  const profiles = useProfiles();
  const events = useLiveQuery(() => store.eventsOfType(['avatar.suggestion']), [store]);
  if (!events || !profiles) return false;
  const now = store.now();
  return profiles.some((p) => waitingSuggestion(events, p.id, now) !== null);
}

/** Which provider and model the hints go to, and what it does with them; nothing for no model. */
export function ProviderLine({ model }: { model: string | null }) {
  const provider = model ? providerOf(model) : null;
  if (!model || !provider) return null;
  if (provider === 'test')
    return (
      <span className="block text-base">
        This server uses a test stand in ({model}): nothing is sent to an AI company.
      </span>
    );
  return (
    <span className="block text-base">
      It goes to {provider}, model {model}. {PROVIDER_TERMS[provider]}
    </span>
  );
}
