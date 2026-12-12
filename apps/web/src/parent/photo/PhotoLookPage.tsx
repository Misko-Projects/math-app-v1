// "Make a look from a photo" (07 §4, 06 §3 "Character photo", #24), in the parent area. A parent
// chooses or takes a photo of a child; this device redraws it as a small JPEG (shrink.ts: no EXIF)
// and sends it once to the family's server, which asks the vision model for the Character Creator's
// choices only. The photo is held in memory: a preview from an object URL until it is sent, then
// gone. Nothing here writes it anywhere, and a failed request is never retried or queued.
//
// The result shows the child's look now beside the suggested one. "Send to <name>'s creator"
// writes `avatar.suggestion` `offered` (option ids only): the look waits for the child, syncs to
// every tablet, and opens in the child's own creator the next time they arrive on their island,
// where the child changes anything and taps Done. The parent can take a waiting look back, and
// send the last look again with no new photo.

import {
  type AvatarSuggestion,
  type ChildProfile,
  creatorStartFromSuggestion,
  type HealthResponse,
  latestSuggestion,
  lockedOptions,
  newId,
  waitingSuggestion,
} from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ChangeEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { ChildAvatar } from '@/app/picker/ChildAvatar';
import { useCollection, useSettings } from '@/data/hooks';
import { ChildHeader, useChildChoice } from '../childChoice';
import { Button, Notice } from '../kit';
import { useParentApi } from '../ParentContext';
import { aiHelpState, costLine, PHOTO_LIMIT, ProviderLine, usd } from '../settings/AiHelp';
import { lastLookLine, triesLine } from './model';
import { base64Of, shrinkToJpeg } from './shrink';

type Step =
  | { kind: 'pick' }
  | { kind: 'chosen'; photo: Blob; preview: string }
  | { kind: 'sending' }
  | { kind: 'result'; look: AvatarSuggestion; triesLeft: number }
  | { kind: 'no-look'; triesLeft: number }
  | { kind: 'no-tries' }
  | { kind: 'unreachable' }
  | { kind: 'not-a-photo' };

const linkClass =
  'inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4';

/** How long the page waits for a reply (the server's own deadline is 30 s). */
export const PHOTO_WAIT_MS = 40_000;

export function PhotoLookPage() {
  const choice = useChildChoice();
  const settings = useSettings();
  const api = useParentApi();
  const [health, setHealth] = useState<HealthResponse | null | 'unreachable'>(null);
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
  const { child, children } = choice;
  const state = aiHelpState(health, 'vision');
  const on = settings?.family['ai.avatarPhoto'] === true;
  return (
    <div className="flex flex-col gap-5 short:gap-3" data-testid="photo-look">
      <ChildHeader title="Make a look from a photo" legend="Whose look" choice={choice} />
      {children === undefined || settings === undefined || state.kind === 'checking' ? (
        <p className="text-lg" role="status">
          Loading…
        </p>
      ) : child === null ? (
        <p className="text-lg">Add a child first, in Family and this device.</p>
      ) : on && state.kind === 'ready' ? (
        <PhotoFlow
          key={child.id}
          child={child}
          index={Math.max(0, children.indexOf(child))}
          model={state.model}
          monthlyUsd={state.monthlyUsd}
        />
      ) : (
        // No new photo can be sent now, but a look already waiting can still be taken back: that
        // is a write on this device, with no request.
        <>
          {!on ? (
            <Notice>
              Making a look from a photo is turned off. You can turn it on in{' '}
              <Link to="/parent/settings" className="font-bold underline">
                Settings, AI help
              </Link>
              .
            </Notice>
          ) : state.kind === 'unreachable' ? (
            <Notice tone="error">
              Couldn’t reach your Number Island server. Check the connection and try again.
            </Notice>
          ) : state.kind === 'no-key' ? (
            <Notice>
              Making a look from a photo needs an AI key from Anthropic on your Number Island
              server, and the server has none. You can make {child.name}’s look by hand in the
              character creator.
            </Notice>
          ) : state.kind === 'spent' ? (
            <Notice>
              This month’s AI budget of {usd(state.monthlyUsd)} is used up. You can make a look from
              a photo again on the first day of next month.
            </Notice>
          ) : null}
          <LastLook
            key={child.id}
            child={child}
            index={Math.max(0, children.indexOf(child))}
            canSend={false}
          />
        </>
      )}
      <p>
        <Link to="/parent/settings" className={linkClass}>
          Back to Settings
        </Link>
      </p>
    </div>
  );
}

function PhotoFlow({
  child,
  index,
  model,
  monthlyUsd,
}: {
  child: ChildProfile;
  index: number;
  model: string | null;
  monthlyUsd: number | null;
}) {
  const { store, content } = useAppServices();
  const api = useParentApi();
  const collection = useCollection();
  const [step, setStep] = useState<Step>({ kind: 'pick' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const takeId = useId();
  const chooseId = useId();
  const sending = useRef<AbortController | null>(null);
  const name = child.name;

  // The preview's object URL lives only while it is shown; leaving the page cancels a request.
  const preview = step.kind === 'chosen' ? step.preview : null;
  // Every URL made here, until it is revoked: one made just before the page goes away (its step
  // never shown) would otherwise live until the tab closes.
  const made = useRef(new Set<string>());
  useEffect(
    () => () => {
      if (!preview) return;
      URL.revokeObjectURL(preview);
      made.current.delete(preview);
    },
    [preview],
  );
  // Gone (another child, another page): a photo still being redrawn is dropped, never previewed.
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    const urls = made.current;
    return () => {
      gone.current = true;
      sending.current?.abort();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  const locked = useMemo(
    () => lockedOptions(content.store.gameData.outfits, collection?.outfitsUnlocked ?? []),
    [content, collection],
  );
  const lookOf = (s: AvatarSuggestion) => creatorStartFromSuggestion(child.avatar, s, locked);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // The input forgets the file at once: the page holds only the redrawn photo.
    e.target.value = '';
    if (!file) return;
    try {
      const photo = await shrinkToJpeg(file);
      if (gone.current) return;
      const url = URL.createObjectURL(photo);
      made.current.add(url);
      setStep({ kind: 'chosen', photo, preview: url });
    } catch (err) {
      recordDiagnostic('photo.decode', err);
      setStep({ kind: 'not-a-photo' });
    }
  };

  const send = async () => {
    // One request per photo: a second tap while the photo is being read sends nothing.
    if (step.kind !== 'chosen' || sending.current) return;
    const ctl = new AbortController();
    sending.current = ctl;
    setStep({ kind: 'sending' });
    let data: string;
    try {
      data = await base64Of(step.photo);
    } catch (err) {
      sending.current = null;
      recordDiagnostic('photo.read', err);
      setStep({ kind: 'not-a-photo' });
      return;
    }
    if (ctl.signal.aborted) return;
    // A reply that never comes: the server gives up after 30 s, so past PHOTO_WAIT_MS the request
    // is dropped and the parent reads the same words as for a lost connection.
    let late = false;
    const wait = setTimeout(() => {
      late = true;
      ctl.abort();
    }, PHOTO_WAIT_MS);
    try {
      const res = await api.avatarFromPhoto(
        { photo: { mediaType: 'image/jpeg', data } },
        ctl.signal,
      );
      if (ctl.signal.aborted) {
        if (late) setStep({ kind: 'unreachable' });
        return;
      }
      if (res.refused === 'tries') setStep({ kind: 'no-tries' });
      else if (res.suggestion)
        setStep({ kind: 'result', look: res.suggestion, triesLeft: res.triesLeft });
      else setStep({ kind: 'no-look', triesLeft: res.triesLeft });
    } catch (err) {
      if (ctl.signal.aborted && !late) return;
      recordDiagnostic('photo.send', err);
      setStep({ kind: 'unreachable' });
    } finally {
      clearTimeout(wait);
      sending.current = null;
    }
  };

  const offer = async (look: AvatarSuggestion) => {
    setBusy(true);
    setError(null);
    try {
      await store.append(
        'avatar.suggestion',
        { suggestionId: newId(), action: 'offered', look },
        { childId: child.id },
      );
      setStep({ kind: 'pick' });
    } catch (err) {
      recordDiagnostic('photo.offer', err);
      setError('That didn’t save on this device. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const pickers = (label: string) => (
    <div className="flex flex-wrap gap-3">
      <label
        htmlFor={takeId}
        className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-sea-deep px-6 font-display text-lg font-bold text-cloud shadow-ledge focus-within:outline-4 focus-within:outline-offset-4 focus-within:outline-ink"
      >
        Take a photo
        <input
          id={takeId}
          type="file"
          accept="image/*"
          capture="user"
          className="sr-only"
          onChange={pick}
        />
      </label>
      <label
        htmlFor={chooseId}
        className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-paper px-6 font-display text-lg font-bold text-ink shadow-ledge ring-2 ring-sand-deep focus-within:outline-4 focus-within:outline-offset-4 focus-within:outline-ink"
      >
        {label}
        <input id={chooseId} type="file" accept="image/*" className="sr-only" onChange={pick} />
      </label>
    </div>
  );

  const note = (
    <Panel as="section" title="Before you choose a photo" className="ni-parent-panel">
      <div className="flex flex-col gap-3 text-base" data-testid="photo-privacy">
        <p>
          Choose a photo of {name}’s face, with no one else in it. This device makes it smaller and
          removes where and when it was taken. It is sent once to be looked at, and only choices
          from the character creator come back: skin colour, hair, eye colour, eyebrows, glasses and
          freckles.
        </p>
        <p>
          The photo is not kept on this device or on your Number Island server, and no picture of{' '}
          {name} is made. The suggested look is kept with your family’s data like any other look,
          also after you take it back.
        </p>
        <ProviderLine model={model} />
        <p>
          {PHOTO_LIMIT}
          {monthlyUsd !== null ? ` ${costLine(monthlyUsd, 'photo')}` : ''}
        </p>
      </div>
    </Panel>
  );

  const action = (() => {
    switch (step.kind) {
      case 'pick':
        return pickers('Choose a photo');
      case 'chosen':
        return (
          <div className="flex flex-col gap-3">
            <img
              src={step.preview}
              alt={`${name}, as you chose to send`}
              className="size-40 rounded-2xl object-cover ring-2 ring-sand-deep"
            />
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => void send()}>Send this photo</Button>
              <Button variant="secondary" onClick={() => setStep({ kind: 'pick' })}>
                Choose another
              </Button>
            </div>
          </div>
        );
      case 'sending':
        return (
          <p className="text-lg" role="status">
            Looking at the photo… This can take up to 30 seconds.
          </p>
        );
      case 'result':
        return (
          <div className="flex flex-col gap-4" data-testid="photo-result">
            <Compare child={child} index={index} now={child.avatar} next={lookOf(step.look)} />
            <p className="text-base">
              {name} chooses. When you send it, the new look waits in {name}’s character creator,
              and {name} can change anything before tapping Done.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button disabled={busy} onClick={() => void offer(step.look)}>
                Send to {name}’s creator
              </Button>
              <Button variant="secondary" onClick={() => setStep({ kind: 'pick' })}>
                Try another photo
              </Button>
            </div>
            <p className="text-base text-ink-soft">{triesLine(step.triesLeft)}</p>
          </div>
        );
      case 'no-look':
        return (
          <div className="flex flex-col gap-3">
            <Notice>
              We couldn’t make a look from this photo. Try a photo with just {name}’s face, in good
              light, or make the look by hand in {name}’s character creator.
            </Notice>
            <p className="text-base">{triesLine(step.triesLeft)}</p>
            {step.triesLeft > 0 ? pickers('Choose another photo') : null}
          </div>
        );
      case 'no-tries':
        return (
          <Notice>
            You’ve tried 3 photos today. You can try again tomorrow, or make the look by hand in{' '}
            {name}’s character creator.
          </Notice>
        );
      case 'unreachable':
        return (
          <div className="flex flex-col gap-3">
            <Notice tone="error">
              Couldn’t reach your Number Island server. Check the connection and try again. The
              photo was not kept.
            </Notice>
            {pickers('Choose a photo')}
          </div>
        );
      case 'not-a-photo':
        return (
          <div className="flex flex-col gap-3">
            <Notice tone="error">That file isn’t a photo this device can open.</Notice>
            {pickers('Choose a photo')}
          </div>
        );
    }
  })();

  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      {note}
      <div className="flex flex-col gap-5">
        <Panel as="section" title={`A look for ${name}`} className="ni-parent-panel">
          {action}
          {error ? <Notice tone="error">{error}</Notice> : null}
        </Panel>
        {step.kind !== 'result' ? <LastLook child={child} index={index} canSend /> : null}
      </div>
    </div>
  );
}

/**
 * The last look sent to this child and what became of it. Taking a waiting look back is a write
 * on this device, so it is offered whenever the page shows a child, even with the feature off,
 * no key, the budget spent or no connection; sending a look again only while photos can be sent.
 */
function LastLook({
  child,
  index,
  canSend,
}: {
  child: ChildProfile;
  index: number;
  canSend: boolean;
}) {
  const { store, content } = useAppServices();
  const navigate = useNavigate();
  const collection = useCollection();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = child.name;
  const events = useLiveQuery(() => store.eventsOfType(['avatar.suggestion']), [store]);
  // A look offered more than 14 days ago no longer opens for the child (waitingSuggestion), so the
  // parent reads that it waited too long rather than that it is waiting.
  const last = useMemo(() => {
    const record = events ? latestSuggestion(events, child.id) : undefined;
    if (!record || !events) return record;
    const tooOld =
      record.state === 'waiting' && waitingSuggestion(events, child.id, store.now()) === null;
    return { ...record, state: tooOld ? ('too-old' as const) : record.state };
  }, [events, child.id, store]);
  const locked = useMemo(
    () => lockedOptions(content.store.gameData.outfits, collection?.outfitsUnlocked ?? []),
    [content, collection],
  );
  if (!last) return null;

  const write = async (
    payload:
      | { action: 'offered'; look: AvatarSuggestion }
      | { action: 'withdrawn'; suggestionId: string },
  ) => {
    setBusy(true);
    setError(null);
    try {
      await store.append(
        'avatar.suggestion',
        payload.action === 'offered'
          ? { suggestionId: newId(), action: 'offered', look: payload.look }
          : { suggestionId: payload.suggestionId, action: 'withdrawn' },
        { childId: child.id },
      );
    } catch (err) {
      recordDiagnostic('photo.offer', err);
      setError('That didn’t save on this device. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel as="section" title="The last look you sent" className="ni-parent-panel">
      <div className="flex flex-col gap-3" data-testid="photo-last">
        <Compare
          child={child}
          index={index}
          now={child.avatar}
          next={creatorStartFromSuggestion(child.avatar, last.look, locked)}
        />
        <p className="text-base">{lastLookLine(last.state, name)}</p>
        <div className="flex flex-wrap gap-3">
          {last.state === 'waiting' ? (
            <>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void write({ action: 'withdrawn', suggestionId: last.suggestionId })}
              >
                Take it back
              </Button>
              <Button variant="secondary" onClick={() => void navigate('/')}>
                Go to the children’s screen
              </Button>
            </>
          ) : last.state === 'used' || !canSend ? null : (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void write({ action: 'offered', look: last.look })}
            >
              Send it again
            </Button>
          )}
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
      </div>
    </Panel>
  );
}

/** The child's look now beside the suggested one, as large as the panel allows. */
function Compare({
  child,
  index,
  now,
  next,
}: {
  child: ChildProfile;
  index: number;
  now: ChildProfile['avatar'];
  next: ChildProfile['avatar'];
}) {
  return (
    <div className="flex flex-wrap items-end justify-center gap-6">
      {(
        [
          ['Now', now],
          ['From the photo', next],
        ] as const
      ).map(([label, look]) => (
        <figure key={label} className="flex flex-col items-center gap-2">
          <ChildAvatar
            name={child.name}
            avatar={look}
            index={index}
            size={144}
            className="size-36 flex-none"
            letter={false}
          />
          <figcaption className="font-display text-lg font-bold">{label}</figcaption>
        </figure>
      ))}
    </div>
  );
}
