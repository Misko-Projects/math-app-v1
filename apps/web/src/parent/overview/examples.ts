// A misconception alert's example as a sentence a parent reads once (06 §3, 04 §7 "examples (item
// params plus response)"): the question, then what the child answered and the right answer, as in
// "Start on 5 and hop 3 more. Where do you land? Answered 7; the answer is 8."
//
// The question, in order:
//   (a) the prompt of the exact item, rebuilt from the attempt's template, seed and params, when
//       the template still exists and the rebuilt item has the params the attempt recorded;
//   (b) for the generators whose prompt only makes sense beside its picture ("How many are
//       there?"), a sentence from the params;
//   (c) otherwise "A question on this skill."
// Content can change after an attempt, so anything that does not hold falls back, and nothing
// here throws: raw params, JSON and ids never reach the page.

import type {
  GeneratedItem,
  ItemTemplate,
  ParamValues,
  ResponseValue,
  TemplateId,
} from '@number-island/shared';

export interface ExampleInput {
  templateId: TemplateId;
  seed: number;
  params: ParamValues;
  response: ResponseValue;
  /** Whether the answer was right: a process rule (03 §7.2) can flag how a right answer was made. */
  correct?: boolean;
}

/** Rebuilds the item an attempt was shown (the engine's `rebuildItem`, else `generateItemFromParams`). */
export type Rebuild = (
  template: ItemTemplate,
  params: Readonly<ParamValues>,
  seed: number,
) => GeneratedItem;

/** A sentence from the params and the template's format, or null to use the item's own prompt. */
type Sentence = (p: ParamValues, format: string) => string | null;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
/** A sentence's param written as formatNumber writes it (its sentence checks it is a number). */
const fmt = (v: unknown): string => formatNumber(v as number);

/**
 * Sentences for the generators whose prompts need their picture (the shipped rules' formats).
 * The comparisons name only the two-group `compare` format, with the `ask` the child had (more,
 * fewer or same); ordering, balance and the others use the rebuilt item's prompt.
 */
const PARAM_SENTENCES: Readonly<Record<string, Sentence>> = {
  'count.set': (p) => (num(p.n) === null ? null : `Counting ${fmt(p.n)} things.`),
  'compare.sets': (p, format) => {
    if (format !== 'compare' || num(p.a) === null || num(p.b) === null) return null;
    if (p.ask === 'same') return `Do the groups of ${fmt(p.a)} and ${fmt(p.b)} have the same?`;
    if (p.ask === 'fewer') return `Which group has fewer, ${fmt(p.a)} or ${fmt(p.b)}?`;
    return p.ask === undefined || p.ask === 'more'
      ? `Which group has more, ${fmt(p.a)} or ${fmt(p.b)}?`
      : null;
  },
  'compare.numbers': (p, format) => {
    if (format !== 'compare' || num(p.a) === null || num(p.b) === null) return null;
    if (p.ask === 'symbol') return `Which sign goes between ${fmt(p.a)} and ${fmt(p.b)}?`;
    if (p.ask === 'fewer') return `Which is less, ${fmt(p.a)} or ${fmt(p.b)}?`;
    return p.ask === undefined || p.ask === 'more'
      ? `Which is greater, ${fmt(p.a)} or ${fmt(p.b)}?`
      : null;
  },
  'pv.number': (p) => (num(p.n) === null ? null : `Showing the number ${fmt(p.n)}.`),
  'story.addsub': (p) =>
    num(p.a) === null || num(p.b) === null
      ? null
      : `A story problem with ${fmt(p.a)} and ${fmt(p.b)}.`,
  'story.twostep': (p) =>
    num(p.a) === null || num(p.b) === null || num(p.c) === null
      ? null
      : `A two-step story problem with ${fmt(p.a)}, ${fmt(p.b)} and ${fmt(p.c)}.`,
  'story.muldiv': (p) =>
    num(p.a) === null || num(p.b) === null
      ? null
      : `A story problem with ${fmt(p.a)} and ${fmt(p.b)}.`,
};

const FALLBACK_QUESTION = 'A question on this skill.';

/** Whether a sentence is fit for a parent: no template braces, no undefined, no JSON. */
function readable(text: string | null | undefined): text is string {
  if (!text) return false;
  const t = text.trim();
  return t.length > 0 && !/[{}[\]]|undefined|NaN|null/.test(t);
}

function sameParams(recorded: ParamValues, rebuilt: ParamValues): boolean {
  return Object.entries(recorded).every(([k, v]) => rebuilt[k] === v);
}

/**
 * A number as a parent reads it: a true minus sign (U+2212) and thousands commas from 1,000, as
 * the stretch rows draw them (#17 slices 7a, 7b): "−14", "9,999", "0.47".
 */
function formatNumber(n: number): string {
  const v = Number.isInteger(n) ? n : Math.round(n * 1000) / 1000;
  const abs = Math.abs(v);
  const digits =
    Number.isSafeInteger(abs) && abs >= 1000 ? abs.toLocaleString('en-US') : String(abs);
  return v < 0 ? `−${digits}` : digits;
}

function listNumbers(values: readonly number[]): string {
  const parts = values.map(formatNumber);
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** A choice's own label, when the widget gives the option one. */
function choiceLabel(item: GeneratedItem | null, params: ParamValues, id: string): string | null {
  if (id === 'same') return 'that they are the same';
  if ((id === 'left' || id === 'right') && num(params.a) !== null && num(params.b) !== null) {
    return formatNumber((id === 'left' ? params.a : params.b) as number);
  }
  if (!item) return null;
  // The options of a choice widget carry `{ id, label }` (or a value); find the chosen one.
  const seen = new Set<unknown>();
  const visit = (node: unknown): string | null => {
    if (node === null || typeof node !== 'object' || seen.has(node)) return null;
    seen.add(node);
    const o = node as Record<string, unknown>;
    if (o.id === id) {
      for (const key of ['label', 'text', 'value']) {
        const v = o[key];
        if (typeof v === 'string' && readable(v)) return v;
        if (typeof v === 'number') return formatNumber(v);
      }
    }
    for (const v of Object.values(o)) {
      const found = visit(v);
      if (found) return found;
    }
    return null;
  };
  return visit(item.widget);
}

function answeredText(
  response: ResponseValue,
  item: GeneratedItem | null,
  params: ParamValues,
): string {
  const scale = shownScale(item);
  switch (response.kind) {
    case 'number':
      return `Answered ${formatNumber(response.value / scale)}`;
    case 'numbers':
      return response.values.length > 0
        ? `Answered ${listNumbers(response.values)}`
        : 'Gave a different answer';
    case 'placement':
      return `Put the dot at ${formatNumber(response.value / scale)}`;
    case 'choice': {
      const label = choiceLabel(item, params, response.id);
      return label ? `Chose ${label}` : 'Chose a different answer';
    }
    case 'state': {
      const v = num(response.value.value);
      return v === null ? 'Gave a different answer' : `Answered ${formatNumber(v)}`;
    }
    case 'skip':
      return 'Said this was not learned yet';
    default:
      return 'Gave a different answer';
  }
}

/**
 * What a stored number is divided by to read as the child saw it. A hundredths line
 * (`valueScale: 100`, DEC.03.t1) and the decimal mat (`wholeIs: 'flat'`, DEC.01.t1 and DEC.02.t1)
 * store hundredths: 47 is 0.47. Everything else is 1, including the grid count (DEC.02.t2).
 */
function shownScale(item: GeneratedItem | null): number {
  const w = item?.widget;
  if (w?.format === 'number-line-place') return w.valueScale;
  if (w?.format === 'base-ten-build' && w.wholeIs === 'flat') return 100;
  return 1;
}

function rightAnswer(item: GeneratedItem | null): number | null {
  const a = item?.answer;
  if (!a) return null;
  // A number-line item takes its answer as a position on the line, and a manipulative's target
  // may carry the number it makes (`target.value`); both read as a number.
  if (a.kind === 'number' || a.kind === 'placement') return num(a.value);
  if (a.kind === 'state') return num(a.target.value);
  return null;
}

/** The example as one sentence. Never throws; never shows params, JSON or ids. */
export function exampleText(
  ex: ExampleInput,
  templates: Readonly<Record<string, ItemTemplate>>,
  rebuild: Rebuild | null,
): string {
  const template = templates[ex.templateId] ?? null;
  let item: GeneratedItem | null = null;
  if (template && rebuild) {
    try {
      const built = rebuild(template, ex.params, ex.seed);
      item = sameParams(ex.params, built.params) ? built : null;
    } catch {
      item = null;
    }
  }
  // A wrong answer equal to the rebuilt item's right answer means it is not the item answered.
  // (A right answer flagged by a process rule, `correct`, is expected to equal it.)
  const right = rightAnswer(item);
  const given =
    ex.response.kind === 'number' || ex.response.kind === 'placement' ? ex.response.value : null;
  if (item && ex.correct !== true && right !== null && given === right) {
    item = null;
  }

  let question: string | null = null;
  const sentence = template ? PARAM_SENTENCES[template.generator] : undefined;
  if (sentence && template) {
    try {
      question = sentence(ex.params, template.format);
    } catch {
      question = null;
    }
  }
  // The prompt's negatives get the true minus sign too ("Put −4 on the path", CMP.14).
  if (!readable(question) && item && readable(item.prompt.text))
    question = item.prompt.text.replace(/(^|[^\w])-(?=\d)/g, '$1−');
  if (!readable(question)) question = FALLBACK_QUESTION;
  question = question.trim();
  if (!/[.?!]$/.test(question)) question = `${question}.`;

  let answered = 'Gave a different answer';
  try {
    answered = answeredText(ex.response, item, ex.params);
  } catch {
    // keep the plain fallback
  }
  if (ex.correct === true) return `${question} ${answered}, which is right.`;
  const r = rightAnswer(item);
  return r === null
    ? `${question} ${answered}.`
    : `${question} ${answered}; the answer is ${formatNumber(r / shownScale(item))}.`;
}
