import type { MisconceptionId, StrandId } from '@number-island/shared';

// Words of the weekly summary that content does not hold: one idea to try at home for each strand,
// and the few misconception names that do not read as "{Name} sometimes …".
//
// Every idea uses household things only: nothing to buy, no screens, nothing hot or sharp. Each is
// one sentence a busy parent can do at dinner or in the car.

export const STRAND_IDEAS: Readonly<Partial<Record<StrandId, string>>> = {
  CNT: 'In the car, count out loud together from a number your child picks, and pause so they say what comes next.',
  SUB: 'At dinner, hold up a few fingers for a moment and ask how many there were without counting one by one.',
  CMP: 'At dinner, make two small piles of peas or pasta and ask which has more, and how they can tell.',
  CPS: 'In the car, say a number up to 10 and ask how many more it needs to make 10.',
  ADD: 'At dinner, make up a quick story: 3 forks and 2 spoons on the table, how many in all?',
  PV: 'In the car, read a number on a sign together and ask how many tens and how many ones it has.',
  MDA: 'In the car, add two numbers from signs you pass, then check by counting up in tens.',
  MUL: 'At dinner, lay out spoons in rows of 3 and ask how many there are in 4 rows.',
  FRA: 'At dinner, fold a paper napkin into halves and then fourths, and ask which pieces are bigger.',
  DEC: 'At dinner, read a price from a receipt together and say the dollars and the cents.',
  GEO: 'At dinner, find a plate, a napkin and a box, and talk about the shapes of their sides and faces.',
  MEA: 'At dinner, measure the table with spoons laid end to end with no gaps, and count them.',
  TIM: 'Before dinner, look at a clock with hands together and ask what time it will be in half an hour.',
  MON: 'At dinner, put a few coins on the table and ask how much they make together.',
  DAT: 'In the car, count the red cars and the white cars you pass, and ask which there were more of, and how many more.',
  ALG: 'At dinner, set out a pattern of fork, spoon, spoon, fork, spoon, spoon and ask what comes next.',
  PUZ: 'In the car, think of a number and give two clues so your child can guess it.',
};

/**
 * Names that do not follow "{Name} sometimes …" as they are: a different wording for the line.
 * A test walks all of content's misconceptions through the frame.
 */
export const WATCH_WORDING: Readonly<Partial<Record<MisconceptionId, string>>> = {
  'MC.start-unknown-reversed':
    'does the operation in a story when the start is unknown, instead of undoing it',
  'MC.round-down-always': 'rounds down when the number should round up (47 to 40)',
  'MC.multiply-instead-of-divide':
    'multiplies the two numbers shown where the sentence or story divides or a factor is missing',
};
