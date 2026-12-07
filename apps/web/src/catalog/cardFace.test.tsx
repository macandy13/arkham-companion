// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LANDSCAPE_SCAN, PORTRAIT_SCAN } from './cardArt';
import { ArtWindow, ScanImage, skyStars } from './cardFace';
import type { CardPicture } from './cardImages';

/** The (x, y) points of a path of `M`, `L` and `Z` commands, as `starPath` draws a star. */
function points(d: string): { x: number; y: number }[] {
  const numbers = d.replace(/[MLZ]/g, ' ').trim().split(/\s+/).map(Number);
  return Array.from({ length: numbers.length / 2 }, (_, index) => ({
    x: numbers[2 * index] ?? NaN,
    y: numbers[2 * index + 1] ?? NaN,
  }));
}

describe('skyStars', () => {
  it('draws one star per count', () => {
    expect(skyStars(PORTRAIT_SCAN, 5).match(/M/g)).toHaveLength(5);
  });

  it.each([
    { card: 'portrait', scan: PORTRAIT_SCAN },
    { card: 'landscape', scan: LANDSCAPE_SCAN },
  ])('scatters the stars over every quarter of a $card card, all on the card', ({ scan }) => {
    const stars = points(skyStars(scan));
    const pad = 3;
    const quarters = new Set(
      stars.map(
        ({ x, y }) =>
          `${x < scan.width / 2 ? 'left' : 'right'} ${y < scan.height / 2 ? 'top' : 'bottom'}`,
      ),
    );

    expect(quarters).toEqual(new Set(['left top', 'right top', 'left bottom', 'right bottom']));
    for (const { x, y } of stars) {
      expect(x).toBeGreaterThan(-pad);
      expect(x).toBeLessThan(scan.width + pad);
      expect(y).toBeGreaterThan(-pad);
      expect(y).toBeLessThan(scan.height + pad);
    }
  });
});

/** A picture that has loaded, at an address the tests can find the `image` by. */
const loaded_picture: CardPicture = {
  url: 'https://pictures.test/study.png',
  shown: true,
  onLoad: () => {},
  onError: () => {},
};

describe('ScanImage', () => {
  afterEach(cleanup);

  it.each([
    { card: 'portrait', scan: PORTRAIT_SCAN, width: '300', height: '419' },
    { card: 'landscape', scan: LANDSCAPE_SCAN, width: '419', height: '300' },
  ])('stretches a $card scan to $width × $height scan units', ({ scan, width, height }) => {
    const { container } = render(
      <svg>
        <ScanImage picture={loaded_picture} scan={scan} />
      </svg>,
    );

    const image = container.querySelector('image');
    expect(image?.getAttribute('href')).toBe('https://pictures.test/study.png');
    expect(image?.getAttribute('width')).toBe(width);
    expect(image?.getAttribute('height')).toBe(height);
    expect(image?.getAttribute('preserveAspectRatio')).toBe('none');
  });

  it('clips the scan to the clip path it is given', () => {
    const { container } = render(
      <svg>
        <ScanImage picture={loaded_picture} clipPath="url(#card_outline)" />
      </svg>,
    );

    expect(container.querySelector('image')?.getAttribute('clip-path')).toBe('url(#card_outline)');
  });
});

describe('ArtWindow', () => {
  afterEach(cleanup);

  it('shows the art area of the scan in the box, filling it', () => {
    const art_area = { x: 0, y: 0.5, width: 1, height: 0.25 };
    const { container } = render(
      <svg>
        <ArtWindow
          picture={loaded_picture}
          area={art_area}
          box={{ x: 10, y: 20, width: 150, height: 60 }}
        />
      </svg>,
    );

    const artWindow = container.querySelector('svg svg');
    expect(artWindow?.getAttribute('x')).toBe('10');
    expect(artWindow?.getAttribute('y')).toBe('20');
    expect(artWindow?.getAttribute('width')).toBe('150');
    expect(artWindow?.getAttribute('height')).toBe('60');
    expect(artWindow?.getAttribute('viewBox')).toBe('0 210 300 105');
    expect(artWindow?.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice');
    expect(artWindow?.querySelector('image')?.getAttribute('width')).toBe('300');
  });
});
