import { describe, expect, it } from 'vitest';
import { guideCaching, guideReaderCaching } from './guideCaching';

describe('guideCaching', () => {
  const pattern = guideCaching.urlPattern;
  if (!(pattern instanceof RegExp)) throw new Error('the guide rule matches by RegExp');

  it.each([
    [
      'a campaign guide',
      'https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/ahc73_campaign_guide_v2-compressed.pdf',
      true,
    ],
    [
      'a campaign key art picture',
      'https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/image-converter/2026/09/FFG_AHC60_Hero-Slider.webp',
      false,
    ],
    [
      'a PDF elsewhere',
      'https://example.org/production-fantasyflightgames/uploads/guide.pdf',
      false,
    ],
  ])('caches %s: %s → %s', (_, url, cached) => {
    expect(pattern.test(url)).toBe(cached);
  });
});

describe('guideReaderCaching', () => {
  const pattern = guideReaderCaching.urlPattern;
  if (!(pattern instanceof RegExp)) throw new Error('the guide reader rule matches by RegExp');

  it.each([
    ['the pdf.js script', 'https://example.org/arkham/assets/pdf-Dtn7RWci.js', true],
    ['its worker', 'https://example.org/arkham/assets/pdf.worker-C_yvTxeI.js', true],
    ['the app', 'https://example.org/arkham/assets/index-Ab12Cd34.js', false],
  ])('caches %s: %s → %s', (_, url, cached) => {
    expect(pattern.test(url)).toBe(cached);
  });
});
