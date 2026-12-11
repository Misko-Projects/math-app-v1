// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createAnswerTime } from './answerTime';

describe('the answering time of a try', () => {
  it('keeps the time spent before a hint the child asked for, and leaves the hint out', () => {
    let now = 1000;
    const time = createAnswerTime(() => now);
    time.start();
    now += 30_000;
    time.pause();
    // The hint plays for eight seconds.
    now += 8_000;
    expect(time.elapsed()).toBe(30_000);
    time.resume();
    now += 2_000;
    expect(time.elapsed()).toBe(32_000);
  });

  it('starts from zero for the next try', () => {
    let now = 0;
    const time = createAnswerTime(() => now);
    time.start();
    now += 5_000;
    time.pause();
    time.start();
    now += 700;
    expect(time.elapsed()).toBe(700);
  });

  it('resuming a running try changes nothing', () => {
    let now = 0;
    const time = createAnswerTime(() => now);
    time.start();
    now += 1_000;
    time.resume();
    now += 1_000;
    expect(time.elapsed()).toBe(2_000);
  });
});

describe('answer time in text mode: armed, then from the first input or the end of the line (#34)', () => {
  it('counts nothing while armed', () => {
    let now = 0;
    const time = createAnswerTime(() => now);
    time.arm('start');
    now += 4_000;
    expect(time.elapsed()).toBe(0);
  });

  it('a child who starts before the prompt ends is timed from their first input', () => {
    let now = 0;
    const time = createAnswerTime(() => now);
    time.arm('start');
    now += 1_500; // reading
    time.go(); // first tap on the widget
    now += 3_000;
    time.go(); // the prompt ends later: changes nothing
    now += 2_000;
    expect(time.elapsed()).toBe(5_000);
  });

  it('a child who waits for the prompt is timed from its end', () => {
    let now = 0;
    const time = createAnswerTime(() => now);
    time.arm('start');
    now += 4_500;
    time.go(); // the prompt ends
    now += 6_000;
    expect(time.elapsed()).toBe(6_000);
  });

  it('arming a new try starts from zero; arming a resume keeps the try so far', () => {
    let now = 0;
    const time = createAnswerTime(() => now);
    time.start();
    now += 3_000;
    time.arm('resume'); // a hint the child asked for: its line plays while the widget is open
    now += 5_000;
    time.go();
    now += 1_000;
    expect(time.elapsed()).toBe(4_000);
    time.arm('start');
    now += 2_000;
    time.go();
    now += 500;
    expect(time.elapsed()).toBe(500);
  });

  it('a submit (pause) disarms: a line that ends afterwards does not start the clock', () => {
    let now = 0;
    const time = createAnswerTime(() => now);
    time.arm('start');
    now += 1_000;
    time.go();
    now += 1_000;
    time.pause();
    time.go();
    now += 9_000;
    expect(time.elapsed()).toBe(1_000);
  });
});
