import { describe, expect, it } from 'vitest';
import { escapeHtml } from './highlight.ts';

describe('escapeHtml', () => {
  it('escapes markup and double quotes', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});
