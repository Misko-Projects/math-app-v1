import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HEADER, linkSecrets, parseEnv, secretsPath } from './secrets-link.mjs';

function scratch(): string {
  return mkdtempSync(join(tmpdir(), 'ni-secrets-'));
}

describe('secrets:link', () => {
  it('does not fail and writes nothing when the secrets file is missing', () => {
    const dir = scratch();
    const target = join(dir, '.dev.vars');
    const logs: string[] = [];
    const result = linkSecrets({
      env: { MATH_APP_SECRETS: join(dir, 'nope.env') },
      target,
      log: (m) => logs.push(m),
    });
    expect(result.status).toBe('missing');
    expect(() => statSync(target)).toThrow();
    expect(logs.join('\n')).toContain('skipping');
  });

  it('writes only Worker keys, mode 600, and never logs values', () => {
    const dir = scratch();
    const source = join(dir, 'secrets.env');
    writeFileSync(
      source,
      [
        '# comment',
        'export OPENAI_API_KEY="fake-openai-value #not-a-comment"',
        "ANTHROPIC_API_KEY='fake-anthropic-value'",
        'GEMINI_API_KEY=gm-secret',
        'UNRELATED=1',
      ].join('\n'),
    );
    const target = join(dir, '.dev.vars');
    const logs: string[] = [];
    const result = linkSecrets({
      env: { MATH_APP_SECRETS: source },
      target,
      log: (m) => logs.push(m),
    });
    expect(result.status).toBe('written');
    expect(result.keys).toEqual(['OPENAI_API_KEY', 'ANTHROPIC_API_KEY']);
    const written = readFileSync(target, 'utf8');
    expect(written).toContain('OPENAI_API_KEY="fake-openai-value #not-a-comment"');
    expect(written).toContain('ANTHROPIC_API_KEY="fake-anthropic-value"');
    expect(written).not.toContain('GEMINI');
    expect(written).not.toContain('UNRELATED');
    expect(statSync(target).mode & 0o777).toBe(0o600);
    const allLogs = logs.join('\n');
    expect(allLogs).not.toContain('fake-openai-value');
    expect(allLogs).not.toContain('fake-anthropic-value');
  });

  describe('with nothing to link, a .dev.vars an earlier run wrote', () => {
    function earlierRun(dir: string): string {
      const source = join(dir, 'secrets.env');
      writeFileSync(source, 'OPENAI_API_KEY=fake-value-one\n');
      const target = join(dir, '.dev.vars');
      expect(linkSecrets({ env: { MATH_APP_SECRETS: source }, target, log: () => {} }).status).toBe(
        'written',
      );
      return target;
    }

    it('is removed when the secrets file is deleted, and the log says so without values', () => {
      const dir = scratch();
      const target = earlierRun(dir);
      rmSync(join(dir, 'secrets.env'));
      const logs: string[] = [];
      const result = linkSecrets({
        env: { MATH_APP_SECRETS: join(dir, 'secrets.env') },
        target,
        log: (m) => logs.push(m),
      });
      expect(result).toMatchObject({ status: 'missing', devVars: 'removed' });
      expect(existsSync(target)).toBe(false);
      expect(logs.join('\n')).toContain(`removed ${target}`);
      expect(logs.join('\n')).not.toContain('fake-value');
    });

    it('is removed when the secrets file no longer sets a Worker key', () => {
      const dir = scratch();
      const target = earlierRun(dir);
      writeFileSync(join(dir, 'secrets.env'), 'GEMINI_API_KEY=fake-value-two\n');
      const result = linkSecrets({
        env: { MATH_APP_SECRETS: join(dir, 'secrets.env') },
        target,
        log: () => {},
      });
      expect(result).toMatchObject({ status: 'empty', devVars: 'removed' });
      expect(existsSync(target)).toBe(false);
    });

    it('is ours by its first line, even when someone edited the lines below it', () => {
      const dir = scratch();
      const target = earlierRun(dir);
      writeFileSync(target, `${HEADER}\nOPENAI_API_KEY="fake-value-edited"\nEXTRA=1\n`);
      rmSync(join(dir, 'secrets.env'));
      const result = linkSecrets({
        env: { MATH_APP_SECRETS: join(dir, 'secrets.env') },
        target,
        log: () => {},
      });
      expect(result.devVars).toBe('removed');
      expect(existsSync(target)).toBe(false);
    });
  });

  it.each([
    ['no secrets file', null],
    ['a secrets file with no Worker keys', 'UNRELATED=1\n'],
  ])('with %s, leaves a hand-written .dev.vars alone and says so', (_, secrets) => {
    const dir = scratch();
    const source = join(dir, 'secrets.env');
    if (secrets !== null) writeFileSync(source, secrets);
    const target = join(dir, '.dev.vars');
    const handMade = '# my own vars\nOPENAI_API_KEY="fake-value-hand"\n';
    writeFileSync(target, handMade);
    const logs: string[] = [];
    const result = linkSecrets({
      env: { MATH_APP_SECRETS: source },
      target,
      log: (m) => logs.push(m),
    });
    expect(result.devVars).toBe('kept');
    expect(readFileSync(target, 'utf8')).toBe(handMade);
    expect(logs.join('\n')).toContain(`left ${target} alone`);
    expect(logs.join('\n')).not.toContain('fake-value');
  });

  it('writes the header that marks the file as its own on the first line', () => {
    const dir = scratch();
    const source = join(dir, 'secrets.env');
    writeFileSync(source, 'ANTHROPIC_API_KEY=fake-value-three\n');
    const target = join(dir, '.dev.vars');
    linkSecrets({ env: { MATH_APP_SECRETS: source }, target, log: () => {} });
    expect(readFileSync(target, 'utf8').split('\n')[0]).toBe(HEADER);
  });

  it('honours MATH_APP_SECRETS and defaults to ~/.config/math-app-v1/secrets.env', () => {
    expect(secretsPath({ MATH_APP_SECRETS: '/x/y.env' })).toBe('/x/y.env');
    expect(secretsPath({})).toMatch(/\.config\/math-app-v1\/secrets\.env$/);
  });

  it('parses dotenv lines', () => {
    const env = parseEnv('A=1\n# c\nexport B = two # trailing\nC="q # kept"\nbad line\n');
    expect(Object.fromEntries(env)).toEqual({ A: '1', B: 'two', C: 'q # kept' });
  });

  it('ends a quoted value at its closing quote, ignoring a trailing comment', () => {
    const env = parseEnv(
      [
        'OPENAI_API_KEY="fake-openai-other" # personal key',
        "ANTHROPIC_API_KEY='fake-anthropic-value' #note",
        'BROKEN="unterminated',
      ].join('\n'),
    );
    expect(Object.fromEntries(env)).toEqual({
      OPENAI_API_KEY: 'fake-openai-other',
      ANTHROPIC_API_KEY: 'fake-anthropic-value',
    });
  });
});
