import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = join(import.meta.dirname, '..');
const read = (pattern: string) =>
  globSync(pattern, { cwd: source }).map((file) => readFileSync(join(source, file), 'utf8'));

describe('style tokens', () => {
  // A browser drops a declaration with an undefined variable without a word, so a token removed
  // while a style still uses it only shows as a wrong colour or size on one screen.
  it('defines every variable a stylesheet uses, in a stylesheet or on an element', () => {
    const styles = read('**/*.css').join('\n');
    const components = read('**/*.{ts,tsx}').join('\n');
    const defined = new Set([
      ...[...styles.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name),
      ...[...components.matchAll(/['"`](--[\w-]+)['"`]/g)].map(([, name]) => name),
    ]);
    // A `var()` with a fallback copes without its variable.
    const used = [...styles.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map(([, name]) => name);

    expect([...new Set(used)].filter((name) => !defined.has(name))).toEqual([]);
  });
});
