// The Collection Book (05 §5, §7; #25): a felt book of the family's Pebblings, a page each. Opened
// from the home; loaded on first open (its own chunk). Four chapters in number order, every
// Pebbling in a fixed place, so the pages simply fill: no totals, no "missing", nothing locked,
// nothing random. Met is `livesOnIsland` (the same residents the planner lets ask for help). A
// Pebbling not met yet is a quiet felt shape with ONE picture of what brings it, from its own
// arrival rule. A child who cannot read uses all of it: the number is the lit pebbles, a name and
// lines are heard on the listen button or by tapping the Pebbling on its page (content, so they
// play with "say what is tapped" off), one line per tap, a tap replacing the line before.

import type { GameData, IslandState, NarrationKey, ResidentDef } from '@number-island/shared';
import {
  BuildingArtView,
  type BuildingArtId,
  FerryView,
  IconButton,
  icons,
  Pebbling,
  fractionParts,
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
  homeOf,
  type TravelCue,
  travelCue,
} from './bookLayout';
import './book.css';

type Resident = GameData['residents'][number];

export interface CollectionBookProps {
  gameData: Pick<GameData, 'residents'>;
  island: Pick<IslandState, 'residents'>;
  onClose: () => void;
  /** Look check only: draw the not-yet-met cue as how it travels instead of what brings it. */
  cueVariant?: 'brings' | 'travels';
}

/** How a Pebbling's number is said and captioned: 7, ½, 3 o'clock, 25¢. */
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

/** Columns of a chapter's grid: three rows in landscape, five in portrait (the art stays large). */
/** The not-yet-met cue's box on a tile: as large as the tile allows (its picture ≥ 44 px drawn). */
const tileCue = 96;

export function bookColumns(count: number, portrait: boolean): number {
  if (portrait) return count > 12 ? 3 : 2;
  return Math.ceil(count / 3);
}

const buildingName = (id: string) => `game.building.${id}` as NarrationKey;

/** The one picture of what brings a Pebbling (or how it travels), in a box at least 44 px. */
function Cue({ cue, size }: { cue: ArrivalCue | TravelCue; size: number }) {
  const px = Math.max(44, Math.round(size));
  return (
    <span
      className="ni-book-art flex shrink-0 items-center justify-center"
      style={{ width: cue.kind === 'stone' ? px : Math.round(px * 1.4), height: px }}
      data-cue={cue.kind}
    >
      <CueArt cue={cue} px={px} />
    </span>
  );
}

function CueArt({ cue, px }: { cue: ArrivalCue | TravelCue; px: number }) {
  switch (cue.kind) {
    case 'building':
      return <BuildingArtView id={cue.building as BuildingArtId} stage={cue.stage} size={Math.round(px * 1.4)} />;
    case 'construction':
      return <BuildingArtView id={cue.building as BuildingArtId} stage="construction" size={Math.round(px * 1.4)} />;
    case 'stone':
      return (
        <span
          className="flex items-center justify-center rounded-full bg-sand font-display font-bold leading-none text-ink"
          style={{
            width: px,
            height: px,
            fontSize: Math.round(px * 0.45),
            outline: '3px dashed rgb(58 45 41 / 0.75)',
            outlineOffset: -3,
          }}
          data-stone-chip={cue.n}
        >
          {cue.n}
        </span>
      );
    case 'ferry':
      return <FerryView size={Math.round(px * 1.15)} />;
    case 'island':
      // The starter buddies live on the island itself: the little felt island.
      return (
        <span
          className="block overflow-hidden rounded-[16px]"
          style={{ width: Math.round(px * 1.4), height: px }}
        >
          <WelcomeIsland title="" className="block h-full w-full" />
        </span>
      );
  }
}

/** The felt shape of a Pebbling not met yet: its outline, no face, no pebbles, no name. */
function NotMetShape({ resident }: { resident: Resident }) {
  return (
    <span className="ni-book-shape flex h-full w-full items-center justify-center" aria-hidden="true">
      <Pebbling {...pebblingFromResident(resident)} size="100%" />
    </span>
  );
}

/** The SVG filter that turns a Pebbling into its quiet felt shape (defined once per book). */
function ShapeFilter() {
  return (
    <svg width={0} height={0} className="absolute" aria-hidden="true" focusable="false">
      <filter id="ni-book-shape" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius={4} result="edge" />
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

function Tile({
  resident,
  met,
  cue,
  onOpen,

}: {
  resident: Resident;
  met: boolean;
  cue: ArrivalCue | TravelCue;
  onOpen: () => void;

}) {
  const text = useNarrationText();
  const label = met
    ? text('ui.book.met', { name: resident.name, n: numberLabel(resident) })
    : text('ui.book.not-met');
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      data-testid="book-tile"
      data-resident={resident.id}
      data-met={String(met)}
      className="ni-book-tile relative flex min-h-0 min-w-0 flex-col items-center justify-end gap-1 overflow-hidden rounded-[20px] bg-paper p-2 shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95"
    >
      <span className="pointer-events-none absolute inset-[6px] rounded-[15px] border-2 border-dashed border-sand-deep/70" />
      {met ? (
        <>
          <span className="ni-book-art flex min-h-0 w-full flex-1 items-center justify-center">
            <Pebbling {...pebblingFromResident(resident)} size="100%" />
          </span>
          <span className="relative max-w-full truncate font-body text-[1.05rem] font-bold leading-tight text-ink">
            {resident.name}
          </span>
        </>
      ) : (
        // The quiet shape, and beside it the one picture of what brings it.
        <span className="relative block min-h-0 w-full flex-1">
          <span className="ni-book-art absolute inset-y-1 left-1 right-[38%] flex items-center justify-center">
            <NotMetShape resident={resident} />
          </span>
          <span className="ni-book-cue absolute right-0 bottom-0 flex items-end">
            <Cue cue={cue} size={tileCue} />
          </span>
        </span>
      )}
    </button>
  );
}

/** A Pebbling's page: portrait, number, home, favourite math, and its voice on a tap. */
function Page({
  resident,
  met,
  cue,
  onBack,
  onStep,
}: {
  resident: Resident;
  met: boolean;
  cue: ArrivalCue | TravelCue;
  onBack: () => void;
  onStep: (d: -1 | 1) => void;
}) {
  const text = useNarrationText();
  const { audio } = useSpeech();
  const { textLabels } = useUiPreferences();
  // Which line the next tap plays: the name with hello first, then likes, dislikes, home.
  const turn = useRef(0);
  useEffect(() => {
    turn.current = 0;
    return () => audio?.stop();
  }, [resident.id, audio]);
  const listen = useCallback(() => {
    if (!audio) return;
    const i = turn.current % BOOK_LINES.length;
    turn.current += 1;
    const line = `res.${resident.id}.${BOOK_LINES[i]}`;
    audio.stop();
    void (i === 0 && turn.current === 1
      ? audio.sayPhrases([{ id: `res.${resident.id}` }, { id: line }])
      : audio.say(line as NarrationKey)
    ).catch(() => {});
  }, [audio, resident.id]);

  const home = homeOf(resident);
  const favourites = resident.affinity.slice(0, 2);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-testid="book-page" data-resident={resident.id} data-met={String(met)}>
      <div className="flex shrink-0 items-start justify-between gap-3">
        <IconButton label="ui.btn.close" icon={<icons.BackIcon />} tone="cloud" onPress={onBack} data={{ 'data-testid': 'book-page-back' }} />
        <div className="flex gap-3">
          <IconButton label="ui.book.prev" icon={<span className="flex -scale-x-100"><icons.ArrowIcon /></span>} tone="wood" onPress={() => onStep(-1)} data={{ 'data-testid': 'book-prev' }} />
          <IconButton label="ui.book.next" icon={<icons.ArrowIcon />} tone="wood" onPress={() => onStep(1)} data={{ 'data-testid': 'book-next' }} />
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 gap-4 rounded-[28px] bg-paper p-4 shadow-soft ring-4 ring-sand-deep portrait:flex-col">
        <span className="pointer-events-none absolute inset-[8px] rounded-[22px] border-2 border-dashed border-sand-deep/70" />
        {met ? (
          <>
            <div className="relative flex min-h-0 min-w-0 flex-[1.2] flex-col items-center justify-center gap-2">
              <button
                type="button"
                onClick={listen}
                aria-label={text('ui.book.listen', { name: resident.name })}
                data-testid="book-portrait"
                className="ni-book-art flex min-h-0 w-full flex-1 items-center justify-center rounded-[20px] focus-visible:outline-4 focus-visible:outline-ink"
              >
                <Pebbling {...pebblingFromResident(resident)} size="100%" pose="wave" />
              </button>
              <div className="flex shrink-0 items-center gap-3">
                <IconButton label="ui.book.listen" labelVars={{ name: resident.name }} icon={<icons.SpeakerIcon tone="navy" />} tone="wood" speak="never" onPress={listen} data={{ 'data-testid': 'book-listen' }} />
                <span className="font-display text-[2rem] font-bold leading-none text-ink">{resident.name}</span>
                <span className="rounded-full bg-sand px-3 py-1 font-display text-[1.75rem] font-bold leading-none text-ink" data-testid="book-number">
                  {numberLabel(resident)}
                </span>
              </div>
            </div>
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col justify-center gap-3">
              <Patch caption={textLabels ? text(home.kind === 'building' ? buildingName(home.building) : home.kind === 'ferry' ? 'ui.book.home.ferry' : 'ui.book.home.island') : null} testid="book-home">
                <span className="flex h-[min(150px,22vh)] items-end justify-center">
                  <Cue cue={home} size={150} />
                </span>
              </Patch>
              <Patch caption={textLabels ? favourites.map((w) => text(buildingName(w))).join(' · ') : null} testid="book-favourite">
                <span className="flex h-[min(130px,20vh)] items-end justify-center gap-4">
                  {favourites.map((w) => (
                    <span key={w} className="ni-book-art flex h-full w-[124px] items-end justify-center">
                      <BuildingArtView id={w as BuildingArtId} stage={3} size={124} />
                    </span>
                  ))}
                </span>
              </Patch>
            </div>
          </>
        ) : (
          <div className="relative flex min-h-0 flex-1 items-center justify-center gap-8 portrait:flex-col">
            <span className="ni-book-art flex h-full max-h-[340px] min-h-0 w-[46%] items-center justify-center portrait:w-full">
              <NotMetShape resident={resident} />
            </span>
            <span className="flex items-center justify-center" data-testid="book-cue" data-cue={cue.kind}>
              <Cue cue={cue} size={230} />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function Patch({ caption, testid, children }: { caption: string | null; testid: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-[22px] bg-cloud/80 p-3 ring-2 ring-sand-deep/60" data-testid={testid}>
      {children}
      {caption ? <span className="font-body text-[1.1rem] font-bold text-ink">{caption}</span> : null}
    </div>
  );
}

export default function CollectionBook({ gameData, island, onClose, cueVariant = 'brings' }: CollectionBookProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const text = useNarrationText();
  const { textLabels } = useUiPreferences();
  const { w, h } = useWindowSize();
  const portrait = h > w;
  const [chapter, setChapter] = useState<ChapterId>('small');
  const [page, setPage] = useState<string | null>(null);
  const order = useMemo(() => bookOrder(gameData.residents), [gameData.residents]);
  const met = useCallback((r: Resident) => livesOnIsland(r, island), [island]);
  const cueOf = useCallback((r: Resident) => (cueVariant === 'travels' ? travelCue(r) : arrivalCue(r)), [cueVariant]);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const shown = page ? order.find((r) => r.id === page) : undefined;
  const tiles = chapterResidents(gameData.residents, chapter);
  const cols = bookColumns(tiles.length, portrait);
  const rows = Math.ceil(tiles.length / cols);
  const back = () => {
    if (!page) return onClose();
    const was = page;
    setPage(null);
    requestAnimationFrame(() =>
      ref.current?.querySelector<HTMLElement>(`[data-testid="book-tile"][data-resident="${was}"]`)?.focus(),
    );
  };
  const step = (d: -1 | 1) => {
    if (!shown) return;
    const i = order.indexOf(shown);
    const next = order[(i + d + order.length) % order.length];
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
        <Page resident={shown} met={met(shown)} cue={cueOf(shown)} onBack={back} onStep={step} />
      ) : (
        <>
          <div className="flex shrink-0 items-start gap-3">
            <IconButton label="ui.btn.close" icon={<icons.BackIcon />} tone="cloud" onPress={onClose} data={{ 'data-testid': 'book-close' }} />
            <div className="flex min-w-0 flex-1 justify-center gap-3" role="tablist" aria-label={text('ui.book.open')}>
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
                    <Pebbling {...CHAPTER_ART[c]} size="100%" />
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div
            className="grid min-h-0 flex-1 gap-3"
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
              <Tile key={r.id} resident={r} met={met(r)} cue={cueOf(r)} onOpen={() => setPage(r.id)} />
            ))}
          </div>
        </>
      )}
    </dialog>
  );
}
