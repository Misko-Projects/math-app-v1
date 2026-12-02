import {
  AVATAR_OPTIONS,
  type AvatarOptionField,
  type AvatarSpec,
  CREATOR_NONE_FIELDS,
  CREATOR_TABS,
  type CreatorPage,
  type CreatorSection,
  type CreatorTab,
  describeLook,
  HAIR_COLORS,
  hiddenPieces,
  type NarrationKey,
  randomLook,
  sameLook,
} from '@number-island/shared';
import {
  type KeyboardEvent,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DollArt } from '../../art/avatar/AvatarDoll';
import { PuffDef } from '../../art/avatar/kit';
import { HAIR } from '../../art/avatar/palette';
import { Pebbling } from '../../art/characters/Pebbling';
import type { PebblingSpec } from '../../art/characters/pebbling';
import { resolveAvatar } from '@number-island/shared';
import grainUrl from '../../tokens/felt-grain.webp';
import { useNarrationText, useSpeech } from '../../preferences/UiProvider';
import { BigButton } from '../../primitives/BigButton';
import { IconButton } from '../../primitives/IconButton';
import { CheckIcon } from '../../primitives/icons';
import { HomeButton } from '../../primitives/presets';
import { cropImage, prewarm } from './cropImage';
import { type Crop, cropOf, tileLook } from './crops';
import { DiceIcon, UndoIcon } from './icons';
import '../../widgets/kit/kit.css';
import './creator.css';

/** What earns a locked option: a picture the child knows from the island, and a short kind line. */
export interface EarnInfo {
  readonly picture: ReactNode;
  readonly line: NarrationKey;
  readonly vars?: Record<string, string | number>;
}

/** A starter Pebbling the child may take as their buddy (from GameData.residents). */
export interface BuddyChoice {
  readonly id: string;
  readonly pebbling: PebblingSpec;
  /** The resident's name clip (`res.<id>`). */
  readonly nameLine: NarrationKey;
}

export interface CharacterCreatorProps {
  /** The look the visit starts from (the stored one, or a photo suggestion laid over it). */
  initial: AvatarSpec;
  /** Option ids not yet unlocked for the family. */
  locked: ReadonlySet<string>;
  /** What earns each locked option. */
  earn: Readonly<Record<string, EarnInfo>>;
  buddies: readonly BuddyChoice[];
  /** Done: the look to save (the caller saves only when it differs from the stored one). */
  onDone: (look: AvatarSpec) => void;
  /** Home: leave with nothing changed. Absent on the first visit. */
  onHome?: () => void;
  /** Behind the screen (the island scene). */
  backdrop?: ReactNode;
  /** Docs and tests: the tab and page to open on. */
  start?: { tab?: CreatorTab['id']; page?: string };
  /** Seeded dice for stories and tests. */
  random?: () => number;
}

/** Narration key of an option's spoken name. The three clothes colours share the cloth list. */
export function optionKey(section: CreatorSection, id: string | null): NarrationKey {
  if (id === null) return `ui.avatar.none.${section}`;
  if (section === 'topColor' || section === 'bottomColor' || section === 'shoesColor') {
    return `ui.avatar.cloth.${id}`;
  }
  return `ui.avatar.${section}.${id}`;
}

const MARKS = ['freckles', 'beautyMark'] as const;

/**
 * The Character Creator (05 §9, 06 §2; issue #19): a dressing-up box for a child who cannot read
 * yet. Seven picture tabs, tiles that show each option on the child's own doll, a live doll with
 * its buddy, a dice and undo, one big Done. Every tab and tile says its name when touched.
 * Plain CSS classes (creator.css), not Tailwind: the app's Tailwind does not scan this package.
 */
export function CharacterCreator({
  initial,
  locked,
  earn,
  buddies,
  onDone,
  onHome,
  backdrop,
  start,
  random = Math.random,
}: CharacterCreatorProps) {
  const { say } = useSpeech();
  const text = useNarrationText();
  const [history, setHistory] = useState<readonly AvatarSpec[]>([initial]);
  const look = history[history.length - 1] as AvatarSpec;
  const [tabId, setTabId] = useState<CreatorTab['id']>(start?.tab ?? 'hair');
  const tab = CREATOR_TABS.find((t) => t.id === tabId) as CreatorTab;
  const [pages, setPages] = useState<Record<string, string>>(
    start?.tab && start.page ? { [start.tab]: start.page } : {},
  );
  const page = tab.pages.find((p) => p.id === pages[tab.id]) ?? (tab.pages[0] as CreatorPage);
  const [wiggle, setWiggle] = useState<string | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ids = { grain: `cg${uid}`, puff: `cp${uid}` };

  const change = useCallback((next: AvatarSpec) => {
    setHistory((h) => (sameLook(h[h.length - 1] as AvatarSpec, next) ? h : [...h, next]));
  }, []);

  // A piece the child chose but cannot see is told once, when it happens (not on every visit).
  const hidden = hiddenPieces(look);
  const hadHidden = useRef(hidden.length > 0);
  useEffect(() => {
    const now = hidden.length > 0;
    if (now && !hadHidden.current) say('ui.avatar.hidden.bow');
    hadHidden.current = now;
  }, [hidden.length, say]);

  const pick = (section: CreatorSection, id: string | null) => {
    if (id !== null && locked.has(id)) {
      const info = earn[id];
      if (info) say(info.line, info.vars);
      setWiggle(id);
      return;
    }
    say(optionKey(section, id));
    if (section === 'buddy') change({ ...look, buddy: id as AvatarSpec['buddy'] });
    else change({ ...look, [section]: id } as AvatarSpec);
  };

  const toggleMark = (mark: (typeof MARKS)[number]) => {
    say(`ui.avatar.mark.${mark}`);
    change({ ...look, [mark]: !look[mark] });
  };

  const roll = () => change(randomLook(look, random, locked));
  const undo = () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));

  const selectTab = (id: CreatorTab['id']) => {
    setTabId(id);
    say(`ui.avatar.tab.${id}`);
  };
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = CREATOR_TABS.findIndex((t) => t.id === tabId);
    const n = CREATOR_TABS.length;
    const to =
      e.key === 'ArrowRight'
        ? (i + 1) % n
        : e.key === 'ArrowLeft'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : -1;
    if (to < 0) return;
    e.preventDefault();
    const next = CREATOR_TABS[to] as CreatorTab;
    selectTab(next.id);
    document.getElementById(`${uid}-tab-${next.id}`)?.focus();
  };

  // While the child looks, draw the other pages' tiles ahead, so a tab opens at once.
  useEffect(() => prewarm(tileJobs(look)), [look]);

  const buddy = buddies.find((b) => b.id === look.buddy) ?? buddies[0];
  const description = describeLook(look);

  return (
    <div className="ni-creator" data-testid="creator">
      {backdrop}
      <div className="ni-creator__veil" />
      <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
        <defs>
          <pattern id={ids.grain} width={120} height={120} patternUnits="userSpaceOnUse">
            <image href={grainUrl} width={120} height={120} />
          </pattern>
          <PuffDef id={ids.puff} />
        </defs>
      </svg>
      <main className="ni-creator__main">
        <header className="ni-creator__top">
          <div className="ni-creator__side">{onHome ? <HomeButton onPress={onHome} /> : null}</div>
          <div
            role="tablist"
            aria-label={text('ui.avatar.tabs')}
            className="ni-creator__tabs"
            onKeyDown={onTabKey}
          >
            {CREATOR_TABS.map((t) => {
              const on = t.id === tabId;
              return (
                <button
                  key={t.id}
                  id={`${uid}-tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`${uid}-panel`}
                  aria-label={text(`ui.avatar.tab.${t.id}`)}
                  tabIndex={on ? 0 : -1}
                  data-tab={t.id}
                  data-selected={on}
                  className="ni-pick ni-creator__tab"
                  onClick={() => selectTab(t.id)}
                >
                  <TabPicture tab={t.id} look={look} buddy={buddy} ids={ids} />
                </button>
              );
            })}
          </div>
          <div className="ni-creator__done">
            <BigButton
              label="ui.avatar.done"
              icon={<CheckIcon tone="light" />}
              tone="leaf"
              onPress={() => onDone(look)}
              showLabel
            />
          </div>
        </header>
        <section className="ni-creator__stage">
          <div className="ni-creator__doll" role="img" aria-label={description} data-testid="creator-doll">
            <svg viewBox="-4 -26 208 280" className="ni-creator__doll-art" aria-hidden="true">
              <DollArt
                look={resolveAvatar(look)}
                tier="lg"
                motion
                grain={ids.grain}
                puff={ids.puff}
              />
            </svg>
            {buddy ? (
              <span className="ni-creator__buddy" data-testid="creator-buddy" data-buddy={buddy.id}>
                <Pebbling {...buddy.pebbling} size={92} />
              </span>
            ) : null}
            {hidden.length > 0 ? (
              <HiddenBubble look={look} ids={ids} label={text('ui.avatar.hidden.bow')} />
            ) : null}
          </div>
          <div className="ni-creator__tools">
            <IconButton
              label="ui.avatar.random"
              icon={<DiceIcon />}
              onPress={roll}
              data={{ 'data-testid': 'creator-dice' }}
            />
            <IconButton
              label="ui.avatar.undo"
              icon={<UndoIcon />}
              disabled={history.length < 2}
              onPress={undo}
              data={{ 'data-testid': 'creator-undo' }}
            />
          </div>
        </section>
        <section
          id={`${uid}-panel`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${tab.id}`}
          className="ni-creator__panel"
          data-page={page.id}
        >
          {tab.pages.length > 1 ? (
            <div className="ni-creator__chips">
              {tab.pages.map((p) => {
                const on = p.id === page.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    aria-label={text(`ui.avatar.page.${p.id}`)}
                    data-page-chip={p.id}
                    data-selected={on}
                    className="ni-pick ni-creator__chip"
                    onClick={() => {
                      setPages((s) => ({ ...s, [tab.id]: p.id }));
                      say(`ui.avatar.page.${p.id}`);
                    }}
                  >
                    <PagePicture page={p.id} look={look} ids={ids} />
                  </button>
                );
              })}
            </div>
          ) : null}
          {page.sections.map((section) =>
            section === 'marks' ? (
              <div
                key="marks"
                role="group"
                aria-label={text('ui.avatar.section.marks')}
                className="ni-creator__grid"
              >
                {MARKS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="checkbox"
                    aria-checked={look[m]}
                    aria-label={text(`ui.avatar.mark.${m}`)}
                    data-selected={look[m]}
                    data-option={m}
                    className="ni-pick ni-creator__tile"
                    onClick={() => toggleMark(m)}
                  >
                    <DollCrop look={{ ...look, [m]: true }} crop="eyes" ids={ids} />
                  </button>
                ))}
              </div>
            ) : section === 'buddy' ? (
              <BuddyRow
                key="buddy"
                buddies={buddies}
                chosen={look.buddy}
                label={text('ui.avatar.section.buddy')}
                onPick={(id, line) => {
                  say(line);
                  change({ ...look, buddy: id as AvatarSpec['buddy'] });
                }}
              />
            ) : (
              <OptionGroup
                key={section}
                section={section}
                look={look}
                locked={locked}
                earn={earn}
                hidden={hidden}
                wiggle={wiggle}
                ids={ids}
                onPick={pick}
                onWiggleEnd={() => setWiggle(null)}
              />
            ),
          )}
        </section>
      </main>
    </div>
  );
}

/** Every option tile of every page for this look (what `prewarm` draws ahead). */
function tileJobs(look: AvatarSpec): (readonly [AvatarSpec, Crop])[] {
  const jobs: (readonly [AvatarSpec, Crop])[] = [];
  for (const t of CREATOR_TABS) {
    for (const p of t.pages) {
      for (const section of p.sections) {
        if (section === 'marks' || section === 'buddy') continue;
        const ids: (string | null)[] = [
          ...(CREATOR_NONE_FIELDS.has(section) ? [null] : []),
          ...AVATAR_OPTIONS[section].map((o) => o.id),
        ];
        for (const id of ids) jobs.push([tileLook(look, section, id), cropOf(section, id)]);
      }
    }
  }
  return jobs;
}

interface Ids {
  grain: string;
  puff: string;
}

/** The doll in a square crop (a tile, a tab, a chip): a cached picture, no motion. */
const DollCrop = memo(function DollCrop({
  look,
  crop,
}: {
  look: AvatarSpec;
  crop: Crop;
  ids?: Ids;
}) {
  return (
    <img
      src={cropImage(look, crop)}
      alt=""
      draggable={false}
      className="ni-creator__crop"
      data-crop={crop}
    />
  );
});

function OptionGroup({
  section,
  look,
  locked,
  earn,
  hidden,
  wiggle,
  ids,
  onPick,
  onWiggleEnd,
}: {
  section: AvatarOptionField;
  look: AvatarSpec;
  locked: ReadonlySet<string>;
  earn: Readonly<Record<string, EarnInfo>>;
  hidden: readonly string[];
  wiggle: string | null;
  ids: Ids;
  onPick: (section: CreatorSection, id: string | null) => void;
  onWiggleEnd: () => void;
}) {
  const text = useNarrationText();
  const options: (string | null)[] = [
    ...(CREATOR_NONE_FIELDS.has(section) ? [null] : []),
    ...AVATAR_OPTIONS[section].map((o) => o.id),
  ];
  const current = look[section] as string | null;
  // Hair colours: the natural ones, then the fun ones on their own row.
  const rows: (string | null)[][] =
    section === 'hairColor'
      ? [
          HAIR_COLORS.filter((c) => c.group === 'natural').map((c) => c.id),
          HAIR_COLORS.filter((c) => c.group === 'fun').map((c) => c.id),
        ]
      : [options];
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const open = options.filter((id) => id === null || !locked.has(id));
    const i = Math.max(0, open.indexOf(current));
    const next = open[(i + step + open.length) % open.length] ?? null;
    onPick(section, next);
    const el = e.currentTarget.querySelector<HTMLElement>(`[data-option="${next ?? 'none'}"]`);
    el?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={text(`ui.avatar.section.${section}`)}
      className="ni-creator__group"
      data-section={section}
      onKeyDown={onKey}
    >
      {rows.map((row, r) => (
        <div key={r} className="ni-creator__grid">
          {row.map((id) => {
            const on = id === current;
            const shut = id !== null && locked.has(id);
            const info = id !== null ? earn[id] : undefined;
            const isHidden = id !== null && on && hidden.includes(id);
            const name = text(optionKey(section, id));
            return (
              <button
                key={id ?? 'none'}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={shut || undefined}
                aria-label={shut && info ? `${name}. ${text(info.line, info.vars)}` : name}
                tabIndex={on || (current === undefined && id === options[0]) ? 0 : -1}
                data-option={id ?? 'none'}
                data-selected={on}
                data-locked={shut || undefined}
                data-hidden={isHidden || undefined}
                data-wiggle={wiggle === id || undefined}
                className="ni-pick ni-creator__tile"
                onClick={() => onPick(section, id)}
                onAnimationEnd={wiggle === id ? onWiggleEnd : undefined}
              >
                <DollCrop look={tileLook(look, section, id)} crop={cropOf(section, id)} ids={ids} />
                {shut && info ? <span className="ni-creator__earn">{info.picture}</span> : null}
                {isHidden ? (
                  <span className="ni-creator__hidden-badge">
                    <DollCrop look={{ ...look, accessory: null }} crop="head" ids={ids} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function BuddyRow({
  buddies,
  chosen,
  label,
  onPick,
}: {
  buddies: readonly BuddyChoice[];
  chosen: string;
  label: string;
  onPick: (id: string, line: NarrationKey) => void;
}) {
  const text = useNarrationText();
  return (
    <div role="radiogroup" aria-label={label} className="ni-creator__buddies" data-section="buddy">
      {buddies.map((b) => {
        const on = b.id === chosen;
        return (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={text(b.nameLine)}
            tabIndex={on ? 0 : -1}
            data-option={b.id}
            data-selected={on}
            className="ni-pick ni-creator__buddy-tile"
            onClick={() => onPick(b.id, b.nameLine)}
          >
            <Pebbling {...b.pebbling} pose={on ? 'cheer' : 'idle'} size={112} />
            {typeof b.pebbling.number === 'number' ? (
              <span className="ni-creator__count" aria-hidden="true">
                {b.pebbling.number}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** A tab's picture, cut from the child's own doll (the buddy tab: their buddy). */
function TabPicture({
  tab,
  look,
  buddy,
  ids,
}: {
  tab: CreatorTab['id'];
  look: AvatarSpec;
  buddy: BuddyChoice | undefined;
  ids: Ids;
}) {
  switch (tab) {
    case 'me':
      // The face and skin with the hair cut close, so it is not the Hair tab's picture.
      return (
        <DollCrop
          look={{ ...look, hairStyle: 'buzz', hat: null, glasses: null, accessory: null }}
          crop="head"
          ids={ids}
        />
      );
    case 'hair':
      return <DollCrop look={{ ...look, hat: null }} crop="head" ids={ids} />;
    case 'eyes':
      return <DollCrop look={{ ...look, glasses: null }} crop="eyesClose" ids={ids} />;
    case 'extras':
      return <DollCrop look={{ ...look, glasses: look.glasses ?? 'round' }} crop="eyes" ids={ids} />;
    case 'clothes':
      return <DollCrop look={look} crop="torso" ids={ids} />;
    case 'hats':
      return <DollCrop look={{ ...look, hat: look.hat ?? 'cap' }} crop="head" ids={ids} />;
    case 'buddy':
      return buddy ? <Pebbling {...buddy.pebbling} size={64} /> : null;
  }
}

/** A page chip's picture: the piece on the child's doll, or a felt skein of the hair colour. */
function PagePicture({ page, look, ids }: { page: string; look: AvatarSpec; ids: Ids }) {
  if (page === 'hairColor') {
    const c = HAIR[look.hairColor] ?? HAIR.brown;
    return (
      <svg viewBox="0 0 48 48" className="ni-creator__crop" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r="17" fill={c} />
        <path
          d="M11 20c6-5 20-5 26 0M10 27c7-5 21-5 28 0M13 33c6-4 16-4 22 0"
          stroke="rgb(255 255 255 / 0.45)"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  const crop: Crop = page === 'top' ? 'torso' : page === 'bottom' ? 'legs' : page === 'shoes' ? 'feet' : 'head';
  return <DollCrop look={{ ...look, hat: null }} crop={crop} ids={ids} />;
}

/** "Your bow is under your hat": the head with the bow, an arrow, the head with the hat. */
function HiddenBubble({ look, ids, label }: { look: AvatarSpec; ids: Ids; label: string }) {
  const bow = useMemo(() => ({ ...look, hat: null }), [look]);
  return (
    <div className="ni-creator__bubble" role="note" aria-label={label} data-testid="creator-hidden">
      <span className="ni-creator__bubble-pic">
        <DollCrop look={bow} crop="head" ids={ids} />
      </span>
      <svg viewBox="0 0 24 24" className="ni-creator__bubble-arrow" aria-hidden="true">
        <path
          d="M12 3v17M5 13l7 7 7-7"
          stroke="var(--color-sea-dark)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="ni-creator__bubble-pic">
        <DollCrop look={look} crop="head" ids={ids} />
      </span>
    </div>
  );
}
