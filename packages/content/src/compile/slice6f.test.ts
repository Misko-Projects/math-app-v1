import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { readContentFiles } from '../fs';

// #17 slice 6f review R1: wording the generators cannot check.
const files = readContentFiles();
const yaml = (name: string) => parse(files[name] as string) as Record<string, unknown>;

describe('slice 6f content (review R1)', () => {
  it('every area story in words says the shape is rectangular', () => {
    const common = yaml('narration/common.yaml') as Record<string, { text: string }>;
    const mul = yaml('narration/MUL.yaml') as Record<string, { text: string }>;
    for (const line of [
      common['p.story.area.ft.has'],
      common['p.story.area.m.has'],
      mul['tp.MUL.23.t1.prompt'],
    ]) {
      expect(line?.text).toMatch(/\brectangular\b/);
    }
  });

  it('MDA.20.t1 names the equal-groups bar, not every bar, as equal parts', () => {
    const templates = yaml('templates/MDA.yaml').templates as {
      id: string;
      narration: { hints: string[] };
    }[];
    const t1 = templates.find((t) => t.id === 'MDA.20.t1');
    expect(t1?.narration.hints).not.toContain('h.story.bar-equal');
    expect(t1?.narration.hints).toContain('h.story.bar-groups');
  });
});
