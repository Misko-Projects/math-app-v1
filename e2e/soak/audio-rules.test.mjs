// node --test e2e/soak/audio-rules.test.mjs (pnpm soak:test): the report's audio rules on fixtures.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { during, endOf, groupEffects, groupLines, overlaps, played } from './audio-rules.mjs';

const clip = (t, dur, stopAt = null) => ({ t, dur, end: null, stopAt });

test('a clip cancelled before it started is no line and no overlap', () => {
  // A two-clip line (100 ms, 1100 ms) cut at 450 ms; a replacement plays 490–1900 ms.
  const clips = [clip(100, 1000, 450), clip(1100, 800, 450), clip(490, 1410)];
  const lines = groupLines(clips);
  assert.equal(lines.length, 2);
  assert.equal(lines.filter((l) => l.cut).length, 1);
  assert.equal(overlaps(lines).length, 0);
  for (const l of lines) assert.ok(l.actualEnd - l.t > 0);
});

test('two lines playing at once are two lines and one overlap', () => {
  const lines = groupLines(played([clip(0, 2000), clip(500, 1000)]));
  assert.equal(lines.length, 2);
  assert.equal(overlaps(lines).length, 1);
});

test('a line under a long earlier line is an overlap even with a short line between', () => {
  const lines = groupLines(played([clip(0, 5000), clip(1000, 200), clip(2000, 500)]));
  assert.equal(overlaps(lines).length, 2);
});

test('back-to-back clips are one line', () => {
  const lines = groupLines(played([clip(0, 500), clip(510, 500), clip(1005, 300)]));
  assert.equal(lines.length, 1);
});

test('three sources 75 ms apart are one effect, counted once over a number', () => {
  const chime = [clip(0, 400), clip(75, 400), clip(150, 400)];
  const effects = groupEffects(played(chime));
  assert.equal(effects.length, 1);
  const number = clip(200, 200);
  assert.equal(effects.filter((e) => during(e, number.t, endOf(number))).length, 1);
});

test('an effect that ended before the number started is not over it', () => {
  const effects = groupEffects(played([clip(0, 150)]));
  assert.equal(effects.filter((e) => during(e, 200, 400)).length, 0);
});

test('a number clip that never played has no interval to be under', () => {
  assert.equal(played([clip(1000, 400, 900)]).length, 0);
});

test('a sound with no known stop or end (still sounding at the drain) did play', () => {
  const speech = { t: 500, dur: null, end: null, stopAt: null };
  assert.equal(played([speech]).length, 1);
});

test('a cancelled line keeps its full plan: cut, and a replacement is its own line', () => {
  // Clips at 100–1100 (fades out to 1080) and 1100–1900 (never starts), stopped at 1040.
  const cancelled = [clip(100, 1000, 1080), clip(1100, 800, 1040)];
  const alone = groupLines(cancelled);
  assert.equal(alone.length, 1);
  assert.equal(alone[0].cut, true);
  assert.equal(alone[0].plannedEnd, 1900);
  const withNext = groupLines([...cancelled, clip(1120, 500)]);
  assert.equal(withNext.length, 2);
  assert.equal(withNext.filter((l) => l.cut).length, 1);
  assert.equal(overlaps(withNext).length, 0);
});

test('sources of one playback instance are one effect, however far apart', () => {
  // A knock: two taps 150 ms apart under one effect gain; a number from 0 to 400 ms.
  const knock = [
    { ...clip(0, null, 154), group: 7 },
    { ...clip(150, null, 334), group: 7 },
  ];
  const effects = groupEffects(played(knock));
  assert.equal(effects.length, 1);
  assert.equal(effects.filter((e) => during(e, 0, 400)).length, 1);
  // Two instances close together stay two effects.
  const two = [
    { ...clip(0, 100), group: 1 },
    { ...clip(50, 100), group: 2 },
  ];
  assert.equal(groupEffects(two).length, 2);
});
