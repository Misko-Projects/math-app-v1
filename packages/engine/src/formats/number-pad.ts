// 03 §5.5 number-pad. One blank answers with `number`; several blanks answer with `numbers` in
// blank (reading) order.

import { type AnswerSpec, numberPadConfigSchema, type WidgetConfigOf } from '@number-island/shared';
import {
  argNumber,
  argNumbers,
  argString,
  digitCount,
  type FormatModel,
  type FormatState,
  UnsupportedOpError,
} from './types';

type Config = WidgetConfigOf<'number-pad'>;

export interface NumberPadState extends FormatState<'number-pad'> {
  entries: (number | null)[];
  highlighted: string | null;
  stimulusShown: boolean;
}

const configSchema = numberPadConfigSchema.superRefine((c, ctx) => {
  if (c.blanks.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['blanks'],
      message: 'number-pad needs at least one blank',
    });
  }
  const ids = c.blanks.map((b) => b.id);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({ code: 'custom', path: ['blanks'], message: 'blank ids must be distinct' });
  }
  // A stacked fraction's blank top or bottom is the box `frac-<token index>-a` / `-b` (FRA.05).
  const exprBlanks = (c.expression?.tokens ?? []).flatMap((t, i) =>
    t.t === 'blank' || t.t === 'digits'
      ? [t.id]
      : t.t === 'frac'
        ? [...(t.a === 'blank' ? [`frac-${i}-a`] : []), ...(t.b === 'blank' ? [`frac-${i}-b`] : [])]
        : [],
  );
  // A number with a boxed digit (PUZ.10): digits 0–9, exactly one boxed, its first digit never
  // a shown 0, and its box a one-digit blank.
  for (const [i, t] of (c.expression?.tokens ?? []).entries()) {
    if (t.t !== 'digits') continue;
    const boxes = t.d.filter((x) => x === 'blank').length;
    const ok =
      t.d.length >= 2 &&
      boxes === 1 &&
      t.d.every((x) => x === 'blank' || (Number.isInteger(x) && x >= 0 && x <= 9)) &&
      t.d[0] !== 0 &&
      c.blanks.find((b) => b.id === t.id)?.maxDigits === 1;
    if (!ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['expression', 'tokens', i],
        message: 'a boxed-digit number has digits 0–9, one box of one digit, and no leading 0',
      });
    }
  }
  // A box in a stacked fraction of an expression picture is one of the blanks (FRA.05.t4).
  if (c.stimulus.kind === 'expression') {
    const missing = c.stimulus.expr.tokens.flatMap((t, i) =>
      t.t !== 'frac'
        ? []
        : [
            ...(t.a === 'blank' ? [`frac-${i}-a`] : []),
            ...(t.b === 'blank' ? [`frac-${i}-b`] : []),
          ].filter((id) => !ids.includes(id)),
    );
    if (missing.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['stimulus'],
        message: `a box in a stacked fraction is a blank: ${missing.join(', ')}`,
      });
    }
  }
  // A sentence with a letter for the unknown (ALG.08, #17 slice 6f) holds no box: its one answer
  // box stands under it.
  const letterOnly =
    exprBlanks.length === 0 &&
    ids.length === 1 &&
    (c.expression?.tokens ?? []).some((t) => t.t === 'var');
  if (c.expression && !letterOnly && exprBlanks.join('|') !== ids.join('|')) {
    ctx.addIssue({
      code: 'custom',
      path: ['expression'],
      message: 'expression blanks must match the blanks list, in reading order',
    });
  }
});

export const numberPad: FormatModel<'number-pad', NumberPadState> = {
  format: 'number-pad',
  configSchema,
  features: {
    'answer.digits': { weight: 0.3, doc: 'digits of the answer − 1' },
    blanks: { weight: 0.3, doc: 'blank count − 1' },
  },
  featureValues(c: Config, answer: AnswerSpec) {
    const values =
      answer.kind === 'number' ? [answer.value] : answer.kind === 'numbers' ? answer.values : [0];
    return {
      'answer.digits': Math.max(0, Math.max(...values.map(digitCount)) - 1),
      blanks: Math.max(0, c.blanks.length - 1),
    };
  },
  initialState: (config) => ({
    config,
    entries: config.blanks.map(() => null),
    highlighted: null,
    stimulusShown: false,
  }),
  apply(s, a) {
    switch (a.op) {
      case 'type': {
        const blank = argString(a, 'blank') ?? s.config.blanks[0]?.id;
        const i = s.config.blanks.findIndex((b) => b.id === blank);
        const v = argNumber(a, 'value');
        if (i < 0 || v === undefined) return s;
        const entries = [...s.entries];
        entries[i] = v;
        return { ...s, entries };
      }
      case 'highlight':
        return { ...s, highlighted: argString(a, 'token') ?? null };
      case 'show-stimulus':
        return { ...s, stimulusShown: true };
      case 'answer': {
        const values = argNumbers(a, 'values');
        const v = argNumber(a, 'value');
        if (values) return { ...s, entries: s.config.blanks.map((_, i) => values[i] ?? null) };
        if (v !== undefined)
          return { ...s, entries: s.config.blanks.map((_, i) => (i === 0 ? v : null)) };
        return s;
      }
      default:
        throw new UnsupportedOpError('number-pad', a.op);
    }
  },
  toResponse(s) {
    if (s.entries.some((e) => e === null)) return null;
    const values = s.entries as number[];
    return values.length === 1
      ? { kind: 'number', value: values[0] as number }
      : { kind: 'numbers', values };
  },
};
