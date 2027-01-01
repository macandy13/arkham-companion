// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChangedNumber } from './ChangedNumber';

afterEach(cleanup);

describe('ChangedNumber', () => {
  it('writes a printed 3 that nothing changes as the number alone', () => {
    const { container } = render(<ChangedNumber printed={3} value={3} helps={false} />);

    expect(container.innerHTML).toBe('<data value="3">3</data>');
  });

  it.each([
    { change: 'a skill raised from 3 to 4', printed: 3, value: 4, helps: true, colour: 'helps' },
    { change: 'a shroud raised from 1 to 3', printed: 1, value: 3, helps: false, colour: 'hurts' },
  ])(
    'strikes the printed number of $change, unread, and marks that it $colour',
    ({ printed, value, helps, colour }) => {
      const { container } = render(<ChangedNumber printed={printed} value={value} helps={helps} />);

      const struck = container.querySelector('s');
      expect(struck?.textContent).toBe(String(printed));
      expect(struck?.getAttribute('aria-hidden')).toBe('true');
      const now = container.querySelector('data');
      expect(now?.textContent).toBe(String(value));
      expect(now?.dataset.change).toBe(colour);
    },
  );
});
