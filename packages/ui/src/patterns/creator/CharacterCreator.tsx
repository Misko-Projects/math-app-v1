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
  resolveAvatar,
  sameLook,
} from '@number-island/shared';
import {
  type KeyboardEvent,
  memo,
  type ReactNode,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DollArt } from '../../art/avatar/AvatarDoll';
import { PuffDef } from '../../art/avatar/kit';
import { CLOTH, HAIR, SKIN } from '../../art/avatar/palette';
import { Pebbling } from '../../art/characters/Pebbling';
import type { PebblingSpec } from '../../art/characters/pebbling';
import { useNarrationText, useSpeech, useUiPreferences } from '../../preferences/UiProvider';
import { BigButton } from '../../primitives/BigButton';
import { IconButton } from '../../primitives/IconButton';
import { CheckIcon, StarIcon } from '../../primitives/icons';
import { HomeButton, ReplayButton } from '../../primitives/presets';
import grainUrl from '../../tokens/felt-grain.webp';
import { pictureUrl, prewarm } from './cropImage';
import { type PictureKind, pictureOf, tileLook } from './crops';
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
  /**
   * Done (after the doll's cheer): the look to save; the caller saves only a changed look. A
   * promise of `false` means the save failed: the creator stays open on the same look, so the
   * child's work is kept and Done can be pressed again.
   */
  onDone: (look: AvatarSpec) => unknown;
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
/** How long the doll's cheer plays before Done hands the look over. */
const CHEER_MS = 1200;
type Anim = 'wave' | 'think' | 'cheer' | null;

/**
 * The Character Creator (05 §9, 06 §2; issue #19): a dressing-up box for a child who cannot read
 * yet. Seven picture tabs, tiles that each show only the piece they change (on the child's own
 * skin and head), a live doll with its buddy on a felt rug, a dice, undo and one big Done. Every
 * tab, tile and button says its name when touched. A tap changes the doll at once; the tiles that
 * must be drawn again follow (a deferred render), so a tap never waits for them.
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
  const { reducedMotion } = useUiPreferences();
  const [history, setHistory] = useState<readonly AvatarSpec[]>([initial]);
  const look = history[history.length - 1] as AvatarSpec;
  // The tiles follow the doll: a tap commits the doll first, the tiles catch up.
  const tileLookNow = useDeferredValue(look);
  const [tabId, setTabId] = useState<CreatorTab['id']>(start?.tab ?? 'hair');
  const tab = CREATOR_TABS.find((t) => t.id === tabId) as CreatorTab;
  const [pages, setPages] = useState<Record<string, string>>(
    start?.tab && start.page ? { [start.tab]: start.page } : {},
  );
  const page = tab.pages.find((p) => p.id === pages[tab.id]) ?? (tab.pages[0] as CreatorPage);
  const [wiggle, setWiggle] = useState<string | null>(null);
  const [anim, setAnim] = useState<Anim>(reducedMotion ? null : 'wave');
  // Done plays the cheer, then hands the look over; meanwhile nothing else can leave or change it.
  const [finishing, setFinishing] = useState(false);
  const cheerTimer = useRef<number | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (cheerTimer.current !== null) window.clearTimeout(cheerTimer.current);
    };
  }, []);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ids = { grain: `cg${uid}`, puff: `cp${uid}` };

  // The invitation is spoken as the screen opens (06 §5: no required reading).
  useEffect(() => say('ui.avatar.invite'), [say]);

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

  // While the child looks, draw the other pages' tiles ahead, so a tab opens at once.
  useEffect(() => prewarm(tileJobs(tileLookNow)), [tileLookNow]);

  const pick = (section: CreatorSection, id: string | null) => {
    if (id !== null && locked.has(id)) {
      const info = earn[id];
      if (info) say(info.line, info.vars);
      setWiggle(id);
      return;
    }
    say(optionKey(section, id));
    change({ ...look, [section]: id } as AvatarSpec);
  };

  const toggleMark = (mark: (typeof MARKS)[number]) => {
    say(`ui.avatar.mark.${mark}`);
    change({ ...look, [mark]: !look[mark] });
  };

  const roll = () => {
    change(randomLook(look, random, locked));
    if (!reducedMotion) setAnim('think');
  };
  const undo = () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
  const done = () => {
    if (finishing) return;
    setFinishing(true);
    say('ui.avatar.cheer');
    setAnim(reducedMotion ? null : 'cheer');
    cheerTimer.current = window.setTimeout(
      () => {
        cheerTimer.current = null;
        void Promise.resolve(onDone(look)).then((saved) => {
          if (saved === false && mounted.current) {
            setFinishing(false);
            setAnim(null);
          }
        });
      },
      reducedMotion ? 150 : CHEER_MS,
    );
  };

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

  const buddy = buddies.find((b) => b.id === look.buddy) ?? buddies[0];

  return (
    <div className="ni-creator" data-testid="creator">
      {backdrop}
      <div className="ni-creator__veil" />
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
        style={{ position: 'absolute' }}
      >
        <defs>
          <pattern id={ids.grain} width={120} height={120} patternUnits="userSpaceOnUse">
            <image href={grainUrl} width={120} height={120} />
          </pattern>
          <PuffDef id={ids.puff} />
        </defs>
      </svg>
      <main className="ni-creator__main">
        <header className="ni-creator__top">
          <div className="ni-creator__side">
            {onHome ? <HomeButton onPress={onHome} disabled={finishing} /> : null}
          </div>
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
                  <TabPicture tab={t.id} look={tileLookNow} buddy={buddy} />
                </button>
              );
            })}
          </div>
          <div className="ni-creator__done">
            <BigButton
              label="ui.avatar.done"
              icon={<CheckIcon tone="light" />}
              tone="leaf"
              onPress={done}
              showLabel
            />
          </div>
        </header>
        <section className="ni-creator__stage">
          <div
            className="ni-creator__doll"
            role="img"
            aria-label={describeLook(look)}
            data-testid="creator-doll"
            data-look={JSON.stringify(look)}
            data-anim={anim ?? undefined}
            onAnimationEnd={(e) => {
              if (anim !== 'cheer' && e.animationName.startsWith('ni-creator-arm')) setAnim(null);
            }}
          >
            <span className="ni-creator__rug" aria-hidden="true" />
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
              <HiddenNote look={look} label={text('ui.avatar.hidden.bow')} />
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
            <ReplayButton onPress={() => say('ui.avatar.invite')} />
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
                    <PagePicture page={p.id} look={tileLookNow} />
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="ni-creator__board">
            {page.sections.map((section) =>
              section === 'marks' ? (
                // biome-ignore lint/a11y/useSemanticElements: a group of on/off tiles laid out by the board grid; a fieldset brings its own box model
                <div
                  key="marks"
                  role="group"
                  aria-label={text('ui.avatar.section.marks')}
                  className="ni-creator__group"
                  data-section="marks"
                >
                  <div className="ni-creator__grid">
                    <GroupHead section="marks" look={tileLookNow} />
                    {MARKS.map((m) => (
                      // biome-ignore lint/a11y/useSemanticElements: a felt picture tile (kit .ni-pick) that toggles; an input cannot carry the picture and the felt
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
                        <Picture
                          look={{
                            ...tileLookNow,
                            freckles: m === 'freckles',
                            beautyMark: m === 'beautyMark',
                          }}
                          kind="marks"
                        />
                      </button>
                    ))}
                  </div>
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
                  current={look[section] as string | null}
                  look={tileLookNow}
                  locked={locked}
                  earn={earn}
                  wiggle={wiggle}
                  onPick={pick}
                  onWiggleEnd={() => setWiggle(null)}
                />
              ),
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

/** Every option tile of every page for this look (what `prewarm` draws ahead). */
function tileJobs(look: AvatarSpec): (readonly [AvatarSpec, PictureKind])[] {
  const jobs: (readonly [AvatarSpec, PictureKind])[] = [];
  for (const t of CREATOR_TABS) {
    for (const p of t.pages) {
      for (const section of p.sections) {
        if (section === 'marks' || section === 'buddy') continue;
        for (const id of optionsOf(section)) {
          jobs.push([tileLook(look, section, id), pictureOf(section, id)]);
        }
      }
    }
  }
  return jobs;
}

function optionsOf(section: AvatarOptionField): (string | null)[] {
  return [
    ...(CREATOR_NONE_FIELDS.has(section) ? [null] : []),
    ...AVATAR_OPTIONS[section].map((o) => o.id),
  ];
}

/** A piece of the child's doll as a cached picture (a tile, a tab, a chip). */
const Picture = memo(function Picture({ look, kind }: { look: AvatarSpec; kind: PictureKind }) {
  return (
    <img
      src={pictureUrl(look, kind)}
      alt=""
      draggable={false}
      className="ni-creator__pic"
      data-picture={kind}
    />
  );
});

function OptionGroup({
  section,
  current,
  look,
  locked,
  earn,
  wiggle,
  onPick,
  onWiggleEnd,
}: {
  section: AvatarOptionField;
  /** The chosen option now (the tiles' look may still be catching up). */
  current: string | null;
  look: AvatarSpec;
  locked: ReadonlySet<string>;
  earn: Readonly<Record<string, EarnInfo>>;
  wiggle: string | null;
  onPick: (section: CreatorSection, id: string | null) => void;
  onWiggleEnd: () => void;
}) {
  const text = useNarrationText();
  const options = optionsOf(section);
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
    e.currentTarget.querySelector<HTMLElement>(`[data-option="${next ?? 'none'}"]`)?.focus();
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
        <div key={row[0] ?? 'none'} className="ni-creator__grid">
          {r === 0 ? <GroupHead section={section} look={look} /> : null}
          {row.map((id) => {
            const on = id === current;
            const shut = id !== null && locked.has(id);
            const info = id !== null ? earn[id] : undefined;
            const name = text(optionKey(section, id));
            return (
              // biome-ignore lint/a11y/useSemanticElements: a felt picture tile (kit .ni-pick) in a radiogroup with roving focus; an input cannot carry the picture and the felt
              <button
                key={id ?? 'none'}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={shut || undefined}
                aria-label={shut && info ? `${name}. ${text(info.line, info.vars)}` : name}
                tabIndex={on || (!options.includes(current) && id === options[0]) ? 0 : -1}
                data-option={id ?? 'none'}
                data-selected={on}
                data-locked={shut || undefined}
                data-wiggle={wiggle === id || undefined}
                className="ni-pick ni-creator__tile"
                onClick={() => onPick(section, id)}
                onAnimationEnd={wiggle === id ? onWiggleEnd : undefined}
              >
                <span className="ni-creator__tile-pic">
                  <Picture look={tileLook(look, section, id)} kind={pictureOf(section, id)} />
                </span>
                {shut && info ? <span className="ni-creator__earn">{info.picture}</span> : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** A group's picture header (a felt tag, not a button): what the group changes. */
function GroupHead({ section, look }: { section: CreatorSection; look: AvatarSpec }) {
  let pic: ReactNode;
  if (
    section === 'hairColor' ||
    section === 'eyeColor' ||
    section === 'topColor' ||
    section === 'bottomColor' ||
    section === 'shoesColor'
  ) {
    pic = <ColourDots />;
  } else if (section === 'skinTone') {
    pic = <SkinSwatches tone={look.skinTone} />;
  } else {
    const kind: PictureKind =
      section === 'hairStyle'
        ? 'hairOnly'
        : section === 'faceShape'
          ? 'faceBare'
          : section === 'eyeShape'
            ? 'eyeOne'
            : section === 'eyebrows'
              ? 'eyes'
              : section === 'glasses'
                ? 'glasses'
                : section === 'hat'
                  ? 'hat'
                  : section === 'accessory'
                    ? 'bow'
                    : section === 'marks'
                      ? 'marks'
                      : section === 'top'
                        ? 'top'
                        : section === 'bottom'
                          ? 'bottom'
                          : 'shoes';
    const shown: AvatarSpec = {
      ...look,
      glasses: look.glasses ?? 'round',
      hat: look.hat ?? 'cap',
      accessory: section === 'accessory' ? 'bow' : look.accessory,
      freckles: section === 'marks' ? true : look.freckles,
    };
    pic = <Picture look={section === 'accessory' ? { ...shown, hat: null } : shown} kind={kind} />;
  }
  return (
    <span className="ni-creator__head" aria-hidden="true" data-group-head={section}>
      {pic}
    </span>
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
  const known = buddies.some((b) => b.id === chosen);
  // Arrow keys move the choice along the row (a radio group's keyboard), wrapping at the ends.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0 || buddies.length === 0) return;
    e.preventDefault();
    const i = Math.max(
      0,
      buddies.findIndex((b) => b.id === chosen),
    );
    const next = buddies[(i + step + buddies.length) % buddies.length] as BuddyChoice;
    onPick(next.id, next.nameLine);
    e.currentTarget.querySelector<HTMLElement>(`[data-option="${next.id}"]`)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="ni-creator__buddies"
      data-section="buddy"
      onKeyDown={onKey}
    >
      {buddies.map((b, i) => {
        const on = b.id === chosen;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a felt picture tile (kit .ni-pick) in a radiogroup with roving focus; an input cannot carry the picture and the felt
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={text(b.nameLine)}
            tabIndex={on || (!known && i === 0) ? 0 : -1}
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

/** A tab's picture: only its subject, large; no two tabs share a silhouette (look check 2). */
function TabPicture({
  tab,
  look,
  buddy,
}: {
  tab: CreatorTab['id'];
  look: AvatarSpec;
  buddy: BuddyChoice | undefined;
}) {
  switch (tab) {
    case 'me':
      return <SkinSwatches tone={look.skinTone} />;
    case 'hair':
      return <Picture look={look} kind="hairOnly" />;
    case 'eyes':
      return <Picture look={look} kind="eyeOne" />;
    case 'extras':
      return <Picture look={{ ...look, glasses: look.glasses ?? 'round' }} kind="glasses" />;
    case 'clothes':
      return <Picture look={look} kind="top" />;
    case 'hats':
      return <Picture look={{ ...look, hat: look.hat ?? 'cap' }} kind="hat" />;
    case 'buddy':
      return buddy ? <Pebbling {...buddy.pebbling} size={64} /> : null;
  }
}

/** A page chip's picture: the piece alone, or a felt skein of the hair colour. */
function PagePicture({ page, look }: { page: string; look: AvatarSpec }) {
  if (page === 'hairColor') {
    const c = HAIR[look.hairColor] ?? HAIR.brown;
    return (
      <svg viewBox="0 0 48 48" className="ni-creator__pic" aria-hidden="true" focusable="false">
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
  const kind: PictureKind =
    page === 'top' ? 'top' : page === 'bottom' ? 'bottom' : page === 'shoes' ? 'shoes' : 'hairOnly';
  return <Picture look={look} kind={kind} />;
}

/** Three felt skin swatches, the child's own in the middle (the Me tab and the skin group). */
function SkinSwatches({ tone }: { tone: string }) {
  const n = Number(tone.slice(1)) || 6;
  const near = (d: number) => `s${String(Math.min(12, Math.max(1, n + d))).padStart(2, '0')}`;
  const swatch = (t: string) => SKIN[t]?.fill ?? '#c98d63';
  return (
    <svg viewBox="0 0 48 48" className="ni-creator__pic" aria-hidden="true" focusable="false">
      <circle cx="13" cy="30" r="9" fill={swatch(near(n > 9 ? -6 : 3))} />
      <circle cx="35" cy="30" r="9" fill={swatch(near(n > 9 ? -3 : 6))} />
      <circle cx="24" cy="20" r="12" fill={swatch(tone)} />
    </svg>
  );
}

/** "Learn N things": a felt star with the count as a plain numeral (a locked item's earn picture). */
export function EarnStars({ count }: { count: number }) {
  return (
    <span className="ni-creator__stars">
      <StarIcon />
      <span>{count}</span>
    </span>
  );
}

/** Three felt dots: "colours" (the colour groups' header). */
function ColourDots() {
  return (
    <svg viewBox="0 0 48 48" className="ni-creator__pic" aria-hidden="true" focusable="false">
      <circle cx="16" cy="18" r="9" fill={CLOTH.coral} />
      <circle cx="32" cy="18" r="9" fill={CLOTH.sea} />
      <circle cx="24" cy="32" r="9" fill={CLOTH.sunshine} />
    </svg>
  );
}

/** "Your bow is under your hat": the bow alone, an arrow down, the head with the hat. */
function HiddenNote({ look, label }: { look: AvatarSpec; label: string }) {
  const bow = useMemo(() => ({ ...look, hat: null }), [look]);
  return (
    <div className="ni-creator__bubble" role="note" aria-label={label} data-testid="creator-hidden">
      <span className="ni-creator__bubble-pic">
        <Picture look={bow} kind="bow" />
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
        <Picture look={look} kind="hat" />
      </span>
    </div>
  );
}
