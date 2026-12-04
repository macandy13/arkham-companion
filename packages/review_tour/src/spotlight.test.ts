import { describe, expect, it } from 'vitest';
import { readSpotlight } from './spotlight.ts';

describe('readSpotlight', () => {
  const head = 'c0ffee1';

  it('reads each behaviour with its pictures beside the page, the tablet as desktop', () => {
    const file = {
      head,
      behaviours: [
        {
          texts: ['Advance to {{card}}'],
          test: 'play_act.spec.ts › advance the act',
          tablet: { before: 'before-act-6.png', after: 'after-act-6.png' },
          phone: { after: 'after-act-phone-8.png' },
        },
      ],
    };

    expect(readSpotlight(file, head)).toEqual([
      {
        texts: ['Advance to {{card}}'],
        test: 'play_act.spec.ts › advance the act',
        pictures: [
          {
            device: 'desktop',
            changed: true,
            before: 'spotlight/before-act-6.png',
            after: 'spotlight/after-act-6.png',
          },
          { device: 'phone', changed: true, after: 'spotlight/after-act-phone-8.png' },
        ],
      },
    ]);
  });

  it('leaves out a device without an after picture', () => {
    const file = {
      head,
      behaviours: [
        { texts: ['Reset'], test: 'act › reset', tablet: { after: 'a.png' }, phone: {} },
      ],
    };

    expect(readSpotlight(file, head)?.[0]?.pictures.map((picture) => picture.device)).toEqual([
      'desktop',
    ]);
  });

  it('is undefined for the pictures of another push', () => {
    expect(readSpotlight({ head: 'older12', behaviours: [] }, head)).toBeUndefined();
  });

  it.each([
    ['a picture outside the folder', { after: '../index.html' }],
    ['a picture that is no PNG', { after: 'page.html' }],
  ])('refuses %s', (_case, tablet) => {
    const file = { head, behaviours: [{ texts: ['Reset'], test: 'act › reset', tablet }] };

    expect(() => readSpotlight(file, head)).toThrow('behaviours[0].tablet.after');
  });

  it('reads a change only the goldens show, with how many show it', () => {
    const file = {
      head,
      behaviours: [
        {
          texts: [],
          test: 'map.spec.ts › the map',
          goldens: 14,
          tablet: { before: 'b.png', after: 'a.png' },
        },
      ],
    };

    expect(readSpotlight(file, head)?.[0]).toMatchObject({ texts: [], goldens: 14 });
  });
});
