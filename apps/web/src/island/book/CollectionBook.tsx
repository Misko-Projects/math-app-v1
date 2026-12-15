// The Collection Book (05 §5, §7; #25): a felt book of the family's Pebblings, a page each. Opened
// from the home; loaded on first open (its own chunk). Four chapters in number order, every
// Pebbling in a fixed place, so the pages simply fill: no totals, no "missing", nothing locked,
// nothing random. Met is `livesOnIsland` (the same residents the planner lets ask for help). A
// Pebbling not met yet is a quiet felt shape with ONE picture of what brings it, from its own
// arrival rule. A child who cannot read uses all of it: the number is the lit pebbles, a name and
// lines are heard on the listen button or by tapping the Pebbling on its page (content, so they
// play with "say what is tapped" off), one line per tap, a tap replacing the line before.
//
// Every drawing is cropped to its ink and fitted to its box (`InkFit`): on a tile the box is the
// tile's inner stitched line less 4 px, above the name; in a page's patch, the patch less 12 px.

import type { GameData, IslandState, NarrationKey, ResidentDef } from '@number-island/shared';
import {
  type BuildingArtId,
  BuildingArtView,
  FerryView,
  fractionParts,
  IconButton,
  icons,
  Pebbling,
  pebblingFromResident,
  useNarrationText,
  useSpeech,
  useUiPreferences,
  WelcomeIsland,
} from '@number-island/ui';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { livesOnIsland } from '../met';
import {
  type ArrivalCue,
  arrivalCue,
  BOOK_LINES,
  bookOrder,
  CHAPTERS,
  type ChapterId,
  chapterOf,
  chapterResidents,
  cueKey,
  homeOf,
} from './bookLayout';
import { InkFit } from './InkFit';
import './book.css';

type Resident = GameData['residents'][number];

export interface CollectionBookProps {
  gameData: Pick<GameData, 'residents'>;
  island: Pick<IslandState, 'residents'>;
  onClose: () => void;
}

/** How a Pebbling's number is said and captioned: 7, 1/2, 3:00, 25¢. */
export function numberLabel(r: Pick<ResidentDef, 'number' | 'family'>): string {
  if (r.family === 'fraction') {
    const { parts, filled } = fractionParts(r.number ?? 0);
    return `${filled}/${parts}`;
  }
  if (r.family === 'clock') return `${r.number}:00`;
  if (r.family === 'coin') return `${r.number}¢`;
  return String(r.number);
}

const CHAPTER_LABEL: Record<ChapterId, NarrationKey> = {
  small: 'ui.book.chapter.small',
  teens: 'ui.book.chapter.teens',
  tens: 'ui.book.chapter.tens',
  special: 'ui.book.chapter.special',
};

/** Each tab's picture: a Pebbling of that chapter's kind (art only, nobody named). */
const CHAPTER_ART: Record<ChapterId, Parameters<typeof Pebbling>[0]> = {
  small: { species: 'crab', palette: 'coral', number: 3 },
  teens: { species: 'puffin', palette: 'sun', number: 13, family: 'tens' },
  tens: { species: 'turtle', palette: 'leaf', number: 30, family: 'tens' },
  special: { species: 'clockfish', palette: 'sea', number: 3, family: 'clock' },
};

function useWindowSize() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

/** Columns of a chapter's grid: three rows in landscape, up to five in portrait. */
export function bookColumns(count: number, portrait: boolean): number {
  if (portrait) return count > 12 ? 3 : 2;
  return Math.ceil(count / 3);
}

const buildingName = (id: string) => `game.building.${id}` as NarrationKey;

/** A not-yet-met Pebbling's cue in words, for a screen reader (never its name). */
export function cueText(text: ReturnType<typeof useNarrationText>, cue: ArrivalCue): string {
  switch (cue.kind) {
    case 'building':
      return cue.stage > 1
        ? text('ui.book.cue.level', {
            building: text(buildingName(cue.building)),
            n: String(cue.stage),
          })
        : text('ui.book.cue.building', { building: text(buildingName(cue.building)) });
    case 'stone':
      return text('ui.book.cue.stone', { n: String(cue.n) });
    case 'ferry':
      return text('ui.book.cue.ferry');
    default:
      return text('ui.book.not-met');
  }
}

/** The one picture of a cue (what brings a Pebbling, or where it lives), fitted to its box. */
function CueArt({ cue }: { cue: ArrivalCue }) {
  switch (cue.kind) {
    case 'building':
      return (
        <InkFit className="h-full w-full" fitKey={`${cue.building}-${cue.stage}`}>
          <BuildingArtView id={cue.building as BuildingArtId} stage={cue.stage} />
        </InkFit>
      );
    case 'stone':
      return (
        <span
          className="flex aspect-square h-full max-w-full items-center justify-center rounded-full bg-sand font-display font-bold leading-none text-ink"
          style={{
            fontSize: '1.75rem',
            outline: '3px dashed var(--color-sand-deep)',
            outlineOffset: -3,
          }}
          data-stone-chip={cue.n}
        >
          {cue.n}
        </span>
      );
    case 'ferry':
      return (
        <InkFit className="h-full w-full" fitKey="ferry">
          <FerryView />
        </InkFit>
      );
    case 'island':
      // The starter buddies live on the island itself: the little felt island.
      return (
        <span className="block h-full w-full overflow-hidden rounded-[16px]" data-clip="">
          <WelcomeIsland title="" className="block h-full w-full" />
        </span>
      );
  }
}

/** The felt shape of a Pebbling not met yet: its outline, no face, no pebbles, no name. */
function NotMetShape({ resident }: { resident: Resident }) {
  return (
    <InkFit className="ni-book-shape h-full w-full" fitKey={resident.id}>
      <Pebbling {...pebblingFromResident(resident)} />
    </InkFit>
  );
}

/** The SVG filter that turns a Pebbling into its quiet felt shape (defined once per book). */
function ShapeFilter() {
  return (
    <svg width={0} height={0} className="absolute" aria-hidden="true" focusable="false">
      <filter id="ni-book-shape" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius={3} result="edge" />
        <feFlood floodColor="#bfa27a" />
        <feComposite in2="edge" operator="in" result="ring" />
        <feMorphology in="SourceAlpha" operator="erode" radius={1} result="body" />
        <feFlood floodColor="#e9ddc4" />
        <feComposite in2="body" operator="in" result="fill" />
        <feMerge>
          <feMergeNode in="ring" />
          <feMergeNode in="fill" />
        </feMerge>
      </filter>
    </svg>
  );
}

/** The dashed stitch inside a felt card, `inset` px in from its edge (2 px wide). */
function Stitch({ inset, radius }: { inset: number; radius: number }) {
  return (
    <span
      className="pointer-events-none absolute border-2 border-dashed border-sand-deep/70"
      style={{ inset, borderRadius: radius }}
      data-stitch=""
    />
  );
}

/**
 * Tile geometry (px from the tile's edge): the stitch's inner line is at STITCH + 2; drawings keep
 * 4 px clear of it; the name sits on the stitch's foot.
 */
export const TILE = { stitch: 6, clear: 4, caption: 24 } as const;
const TILE_IN = TILE.stitch + 2 + TILE.clear;

function Tile({ resident, met, onOpen }: { resident: Resident; met: boolean; onOpen: () => void }) {
  const text = useNarrationText();
  const label = met
    ? text('ui.book.met', { name: resident.name, n: numberLabel(resident) })
    : cueText(text, arrivalCue(resident));
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      data-testid="book-tile"
      data-resident={resident.id}
      data-met={String(met)}
      className="ni-book-tile relative min-h-0 min-w-0 overflow-hidden rounded-[20px] bg-paper shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95"
    >
      <Stitch inset={TILE.stitch} radius={15} />
      {met ? (
        <>
          <span
            className="absolute"
            style={{ inset: `${TILE_IN}px ${TILE_IN}px ${TILE_IN + TILE.caption}px` }}
            data-tile-art=""
          >
            <InkFit className="h-full w-full" fitKey={resident.id}>
              <Pebbling {...pebblingFromResident(resident)} />
            </InkFit>
          </span>
          <span
            className="absolute inset-x-0 truncate px-3 text-center font-body text-[1.05rem] font-bold leading-[24px] text-ink"
            style={{ bottom: TILE.stitch + 3, height: TILE.caption }}
            data-tile-caption=""
          >
            {resident.name}
          </span>
        </>
      ) : (
        <>
          {/* The quiet shape (its felt edge needs 3 px more), and the one picture of what brings it. */}
          <span
            className="absolute"
            style={{ top: TILE_IN + 3, left: TILE_IN + 3, right: TILE_IN + 3, height: '34%' }}
            data-tile-art=""
          >
            <NotMetShape resident={resident} />
          </span>
          <span
            className="absolute flex items-end justify-center"
            style={{ left: TILE_IN, right: TILE_IN, bottom: TILE_IN, height: '58%' }}
            data-tile-cue=""
            data-cue={cueKey(arrivalCue(resident))}
          >
            <CueArt cue={arrivalCue(resident)} />
          </span>
        </>
      )}
    </button>
  );
}

/** A small stitched heart: "likes" (the favourite-math patch), drawn the same in both age modes. */
function HeartMark() {
  return (
    <svg viewBox="0 0 32 30" width={30} height={28} aria-hidden="true" data-heart="">
      <path
        d="M16 27C8 21 3 16.5 3 10.5A6.5 6.5 0 0 1 16 7.5a6.5 6.5 0 0 1 13 3C29 16.5 24 21 16 27Z"
        fill="#d9715c"
        stroke="#8c3f30"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="M16 23C10.5 19 6.5 15.5 6.5 11A3.5 3.5 0 0 1 13 9.5"
        fill="none"
        stroke="#fffbf2"
        strokeWidth={1.4}
        strokeDasharray="2.4 2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A page's patch: its pictures fill it with 12 px clear of its border; a caption in grade 1+. */
function Patch({
  caption,
  testid,
  mark,
  children,
}: {
  caption: string | null;
  testid: string;
  mark: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col gap-1 rounded-[22px] bg-cloud/80 p-3 ring-2 ring-sand-deep/60"
      data-testid={testid}
      data-patch=""
    >
      <div className="relative flex min-h-0 flex-1 items-stretch gap-3" data-patch-art="">
        {mark}
        {children}
      </div>
      {caption ? (
        <span className="shrink-0 text-center font-body text-[1.1rem] font-bold leading-tight text-ink">
          {caption}
        </span>
      ) : null}
    </div>
  );
}

function Chevron({ back }: { back: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={40} height={40} aria-hidden="true">
      <path
        d={back ? 'M15 4 7 12l8 8' : 'M9 4l8 8-8 8'}
        fill="none"
        stroke="currentColor"
        strokeWidth={3.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Turning the book's pages: one felt pill with two chevrons, shaped unlike the round Back button.
 * At the first or last Pebbling the dead direction is plainly inactive (faded, disabled).
 */
function PagePill({
  onStep,
  first,
  last,
}: {
  onStep: (d: -1 | 1) => void;
  first: boolean;
  last: boolean;
}) {
  const text = useNarrationText();
  const { textLabels } = useUiPreferences();
  const half = (d: -1 | 1, off: boolean) => (
    <button
      type="button"
      disabled={off}
      onClick={() => onStep(d)}
      aria-label={text(d < 0 ? 'ui.book.prev' : 'ui.book.next')}
      data-testid={d < 0 ? 'book-prev' : 'book-next'}
      className="flex size-[var(--target-icon)] items-center justify-center text-cloud focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-ink enabled:active:brightness-95 disabled:opacity-30"
    >
      <Chevron back={d < 0} />
    </button>
  );
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className="relative flex items-center overflow-hidden rounded-full bg-wood shadow-soft ring-4 ring-wood-deep"
        data-testid="book-pager"
      >
        {half(-1, first)}
        <span className="h-[60%] w-0 border-l-2 border-dashed border-cloud/70" />
        {half(1, last)}
      </div>
      {textLabels ? (
        <span className="font-body text-[1rem] font-bold leading-tight text-ink">
          {text('ui.book.turn')}
        </span>
      ) : null}
    </div>
  );
}

/** A Pebbling's page: portrait, number, home, favourite math, and its voice on a tap. */
function Page({
  resident,
  met,
  onBack,
  onStep,
  first,
  last,
}: {
  resident: Resident;
  met: boolean;
  onBack: () => void;
  onStep: (d: -1 | 1) => void;
  first: boolean;
  last: boolean;
}) {
  const text = useNarrationText();
  const { audio } = useSpeech();
  const { textLabels } = useUiPreferences();
  // Which line the next tap plays: the name with hello first, then likes, dislikes, home.
  const turn = useRef(0);
  /** Counts taps: a line still to come (after the name) plays only if no tap came since. */
  const playing = useRef(0);
  /** Whether this page has spoken: leaving it stops only its own line, never anything else. */
  const spoke = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page starts at its hello line
  useEffect(() => {
    turn.current = 0;
    return () => {
      playing.current += 1;
      if (spoke.current) audio?.stop();
      spoke.current = false;
    };
  }, [resident.id, audio]);
  const listen = useCallback(() => {
    if (!audio) return;
    const i = turn.current % BOOK_LINES.length;
    const firstTap = turn.current === 0;
    turn.current += 1;
    const line = `res.${resident.id}.${BOOK_LINES[i]}` as NarrationKey;
    // One line at a time: a tap while one plays replaces it (and the line after a name with it).
    audio.stop();
    spoke.current = true;
    playing.current += 1;
    const tap = playing.current;
    const name = firstTap
      ? audio.say(`res.${resident.id}` as NarrationKey).catch(() => {})
      : Promise.resolve();
    void name.then(() => {
      if (playing.current === tap) void audio.say(line).catch(() => {});
    });
  }, [audio, resident.id]);

  const home = homeOf(resident);
  const favourites = resident.affinity.slice(0, 2);
  const lives =
    home.kind === 'building'
      ? text('ui.book.lives', { place: text(buildingName(home.building)) })
      : text(home.kind === 'ferry' ? 'ui.book.home.ferry' : 'ui.book.home.island');
  const [a, b] = favourites.map((w) => text(buildingName(w)));
  const likes = b
    ? text('ui.book.likes.two', { a: a ?? '', b })
    : text('ui.book.likes.one', { a: a ?? '' });
  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3"
      data-testid="book-page"
      data-resident={resident.id}
      data-met={String(met)}
    >
      <div className="flex shrink-0 items-start justify-between gap-3">
        <IconButton
          label="ui.btn.close"
          icon={<icons.BackIcon />}
          tone="cloud"
          speak="never"
          onPress={onBack}
          data={{ 'data-testid': 'book-page-back' }}
        />
        <PagePill onStep={onStep} first={first} last={last} />
      </div>
      <div className="relative flex min-h-0 flex-1 gap-4 rounded-[28px] bg-paper p-5 shadow-soft ring-4 ring-sand-deep portrait:flex-col">
        <Stitch inset={8} radius={22} />
        {met ? (
          <>
            <div className="relative flex min-h-0 min-w-0 flex-[1.2] flex-col items-center justify-center gap-2">
              <div
                className="flex min-h-0 w-full flex-1 items-center justify-center"
                data-testid="book-portrait"
              >
                <InkFit className="h-full w-full" fitKey={resident.id}>
                  <Pebbling {...pebblingFromResident(resident)} pose="wave" />
                </InkFit>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <IconButton
                  label="ui.book.listen"
                  labelVars={{ name: resident.name }}
                  icon={<icons.SpeakerIcon tone="navy" />}
                  tone="wood"
                  speak="never"
                  onPress={listen}
                  data={{ 'data-testid': 'book-listen' }}
                />
                <span className="font-display text-[2rem] font-bold leading-none text-ink">
                  {resident.name}
                </span>
                <span
                  className="rounded-full bg-sand px-3 py-1 font-display text-[1.75rem] font-bold leading-none text-ink"
                  data-testid="book-number"
                >
                  {numberLabel(resident)}
                </span>
              </div>
            </div>
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <Patch
                caption={textLabels ? lives : null}
                testid="book-home"
                mark={
                  // The Pebbling itself, small, at the door of its home.
                  <span className="flex w-[28%] shrink-0 items-end" data-patch-mark="home">
                    <InkFit className="h-[62%] w-full" fitKey={`${resident.id}-small`}>
                      <Pebbling {...pebblingFromResident(resident)} />
                    </InkFit>
                  </span>
                }
              >
                <span className="flex min-w-0 flex-1" data-patch-picture="">
                  <CueArt cue={home} />
                </span>
              </Patch>
              <Patch
                caption={textLabels ? likes : null}
                testid="book-favourite"
                mark={
                  <span className="flex shrink-0 items-start" data-patch-mark="heart">
                    <HeartMark />
                  </span>
                }
              >
                {favourites.map((w) => (
                  <span key={w} className="flex min-w-0 flex-1" data-patch-picture="">
                    <InkFit className="h-full w-full" fitKey={w}>
                      <BuildingArtView id={w as BuildingArtId} stage={3} />
                    </InkFit>
                  </span>
                ))}
              </Patch>
            </div>
          </>
        ) : (
          <div className="relative flex min-h-0 flex-1 items-center justify-center gap-8 portrait:flex-col">
            <span className="flex h-[70%] min-h-0 w-[44%] items-center justify-center portrait:h-[40%] portrait:w-[80%]">
              <NotMetShape resident={resident} />
            </span>
            <span
              className="flex h-[min(230px,40%)] w-[min(300px,40%)] items-center justify-center portrait:w-[60%]"
              data-testid="book-cue"
              data-cue={cueKey(arrivalCue(resident))}
              role="img"
              aria-label={cueText(text, arrivalCue(resident))}
            >
              <CueArt cue={arrivalCue(resident)} />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CollectionBook({ gameData, island, onClose }: CollectionBookProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const text = useNarrationText();
  const { w, h } = useWindowSize();
  const portrait = h > w;
  const { textLabels } = useUiPreferences();
  const [chapter, setChapter] = useState<ChapterId>('small');
  const [page, setPage] = useState<string | null>(null);
  const order = useMemo(() => bookOrder(gameData.residents), [gameData.residents]);
  const met = useCallback((r: Resident) => livesOnIsland(r, island), [island]);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const shown = page ? order.find((r) => r.id === page) : undefined;
  const at = shown ? order.indexOf(shown) : -1;
  const tiles = chapterResidents(gameData.residents, chapter);
  const cols = bookColumns(tiles.length, portrait);
  const rows = Math.ceil(tiles.length / cols);
  const back = () => {
    if (!page) return onClose();
    const was = page;
    setPage(null);
    requestAnimationFrame(() =>
      ref.current
        ?.querySelector<HTMLElement>(`[data-testid="book-tile"][data-resident="${was}"]`)
        ?.focus(),
    );
  };
  const step = (d: -1 | 1) => {
    const next = order[at + d];
    if (!next) return;
    setPage(next.id);
    setChapter(chapterOf(next));
  };

  return (
    <dialog
      ref={ref}
      className="ni-book fixed inset-0 m-0 flex h-dvh max-h-none w-screen max-w-none flex-col gap-3 overflow-hidden bg-sand p-[max(1rem,env(safe-area-inset-top))_max(1rem,env(safe-area-inset-right))_max(1rem,env(safe-area-inset-bottom))_max(1rem,env(safe-area-inset-left))] text-ink backdrop:bg-ink/40"
      aria-label={text('ui.book.open')}
      data-testid="collection-book"
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
    >
      <ShapeFilter />
      {shown ? (
        <Page
          resident={shown}
          met={met(shown)}
          onBack={back}
          onStep={step}
          first={at === 0}
          last={at === order.length - 1}
        />
      ) : (
        <>
          <div className="flex shrink-0 items-start gap-3">
            <IconButton
              label="ui.btn.close"
              icon={<icons.BackIcon />}
              tone="cloud"
              speak="never"
              onPress={onClose}
              data={{ 'data-testid': 'book-close' }}
            />
            <div
              className="flex min-w-0 flex-1 justify-center gap-3"
              role="tablist"
              aria-label={text('ui.book.open')}
            >
              {CHAPTERS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={c === chapter}
                  aria-label={text(CHAPTER_LABEL[c])}
                  onClick={() => setChapter(c)}
                  data-testid="book-tab"
                  data-chapter={c}
                  className="ni-book-tab flex min-h-[var(--target-icon)] min-w-[calc(var(--target-icon)*1.3)] flex-col items-center justify-center rounded-[20px] bg-paper px-2 py-1 shadow-soft ring-4 ring-sand-deep aria-selected:bg-cloud aria-selected:ring-leaf-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  <span className="pointer-events-none flex h-[calc(var(--target-icon)-16px)] w-[calc(var(--target-icon)*1.1)] items-center justify-center">
                    <InkFit className="h-full w-full" fitKey={c}>
                      <Pebbling {...CHAPTER_ART[c]} />
                    </InkFit>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div
            // 12 px clear of the tabs' rings and of "Go back"'s line (4 px more than the book's
            // gap). Not on a short screen with captions: there the Ten Turtle families' tiles
            // have no 4 px to give (bookFit's 85 % fill), and "Go back" keeps 8 px.
            className={`${textLabels && h < 700 ? '' : 'mt-1 '}grid min-h-0 flex-1 gap-3`}
            role="tabpanel"
            aria-label={text(CHAPTER_LABEL[chapter])}
            data-testid="book-chapter"
            data-chapter={chapter}
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            }}
          >
            {tiles.map((r) => (
              <Tile key={r.id} resident={r} met={met(r)} onOpen={() => setPage(r.id)} />
            ))}
          </div>
        </>
      )}
    </dialog>
  );
}
