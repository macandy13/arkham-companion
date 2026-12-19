// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Spinner } from './AppMark';

const ticks = (container: HTMLElement, state: 'lit' | 'next') =>
  [...container.querySelectorAll('line')].flatMap((line, i) =>
    line.hasAttribute(`data-${state}`) ? [i] : [],
  );

describe('Spinner', () => {
  afterEach(cleanup);

  it('lights a third of the ring', () => {
    const { container } = render(<Spinner />);

    expect(ticks(container, 'lit')).toHaveLength(12);
  });
});
