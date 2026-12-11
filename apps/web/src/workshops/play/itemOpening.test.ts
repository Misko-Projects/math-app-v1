import { describe, expect, it } from 'vitest';
import { opensAtOnce } from './itemOpening';

describe('opensAtOnce (#34)', () => {
  it('without text mode (K) the widget waits for the prompt, as before', () => {
    expect(opensAtOnce({ textLabels: false, scaffolded: false })).toBe(false);
    expect(opensAtOnce({ textLabels: false, scaffolded: true })).toBe(false);
  });
  it('a reader may start at once', () => {
    expect(opensAtOnce({ textLabels: true, scaffolded: false })).toBe(true);
  });
  it('a scaffolded lesson item plays its opening hint first, reader or not', () => {
    expect(opensAtOnce({ textLabels: true, scaffolded: true })).toBe(false);
  });
});
