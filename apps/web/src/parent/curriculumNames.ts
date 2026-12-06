// Readable names for the parent area (06 §3): one place, shared by the Overview and the skill map.
// Skill names are the curriculum's own (`Skill.name` in content). Content has no strand titles as
// data, so the strands' titles are written here, from the curriculum's headings (03 §3.3–§3.18),
// in plainer words where the heading is a technical term.

import type { SkillGraph, SkillId, StrandId } from '@number-island/shared';

export const STRAND_TITLES: Readonly<Record<StrandId, string>> = {
  CNT: 'Counting',
  SUB: 'Seeing small amounts at a glance',
  CMP: 'Comparing, ordering and the number line',
  CPS: 'Putting numbers together and taking them apart',
  ADD: 'Addition and subtraction within 20',
  PV: 'Place value',
  MDA: 'Adding and subtracting bigger numbers',
  MUL: 'Multiplying and dividing',
  FRA: 'Fractions',
  DEC: 'Decimals',
  GEO: 'Shapes',
  MEA: 'Measurement',
  TIM: 'Time',
  MON: 'Money',
  DAT: 'Data',
  ALG: 'Patterns, equality and early algebra',
  PUZ: 'Puzzles',
  // Reserved strands: no v1 skills, named so a later curriculum never shows an id.
  DIV: 'Dividing',
  FAC: 'Factors',
  CRD: 'Coordinates',
  NSY: 'Number systems',
  RAT: 'Ratios',
  EXP: 'Expressions',
  FUN: 'Functions',
  STA: 'Statistics',
  PRB: 'Probability',
  HSN: 'Number and quantity',
  HSA: 'Algebra',
  HSF: 'Functions',
  HSG: 'Geometry',
  HSS: 'Statistics and probability',
};

/** The skill's curriculum name; a skill no longer in the graph reads as "a skill". */
export function skillName(graph: Pick<SkillGraph, 'skills'>, id: SkillId): string {
  return graph.skills[id]?.name ?? 'a skill';
}

export function strandTitle(strand: StrandId): string {
  return STRAND_TITLES[strand] ?? 'Other';
}
