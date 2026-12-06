// The parent area's sections (06 §3). Its navigation (`ParentLayout`) and its routes (`router.tsx`)
// both read this one list, so adding a section is one line here, naming a page that
// `@/parent/area` exports. Only pages that exist are listed: no placeholders, no dead links.

import type * as ParentArea from '@/parent/area';

export interface ParentSection {
  /** Below `/parent`; '' is the area's own address. */
  path: string;
  label: string;
  page: keyof typeof ParentArea;
  /** Other parent pages reached from this section, which show it as the current one. */
  also?: readonly string[];
  /** The section has addresses below its own (`skills/<strand>/<skill>`). */
  deep?: boolean;
}

export const PARENT_SECTIONS: readonly ParentSection[] = [
  { path: '', label: 'Overview', page: 'ParentOverview' },
  { path: 'skills', label: 'Skills', page: 'ParentSkills', deep: true },
  { path: 'settings', label: 'Settings', page: 'ParentSettings' },
  { path: 'gifts', label: 'Gifts', page: 'ParentGifts' },
  {
    path: 'family',
    label: 'Family and this device',
    page: 'ParentHome',
    also: ['devices', 'diagnostics'],
  },
];
