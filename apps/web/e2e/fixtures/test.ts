import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import cards from './cards.json' with { type: 'json' };
import packs from './packs.json' with { type: 'json' };
import { mockCardArt } from './mock_card_art';
import { GUIDE_PDFS, mockGuide } from './mock_guide';
import { watchSpotlight } from './spotlight';

/** ArkhamDB endpoints the app reads, answered with the invented catalog. */
const catalogFixtures = new Map<string, unknown>([
  ['/api/public/packs/', packs],
  ['/api/public/cards/', cards],
]);

/**
 * Where ArkhamDB serves card pictures. The guard answers those the E2E games name, and each
 * campaign's key art from FFG, with our own mock artworks (`mock_card_art.ts`), so every run shows
 * the same art without the network; the rest it turns down, as when the player is offline, so
 * those card faces keep their pattern.
 */
const CARD_PICTURES = /^\/bundles\/cards\//;

/**
 * The option `playwright.config.ts` sets for the projects that photograph each test as it ends:
 * for the PR preview (`scripts/screencast/cli.ts` compares the picture with the base's) and, with
 * `GOLDENS=1`, against the test's committed golden in `e2e/__screenshots__/`.
 */
export interface PictureOptions {
  readonly endPicture: boolean;
}

/**
 * How many pixels of a picture may differ from its golden: antialiasing at edges varies by a few
 * pixels between runs on the same runner image (the preview's base comparison allows the same).
 */
const GOLDEN_NOISE = 20;

/**
 * The option a test sets (`test.use({ realPlaymats: true })`) to show the tables' own playmats.
 * Every other test lies on a flat colour of its table: the playmats are large detailed drawings
 * that fill most of each picture's bytes and differ by a few pixels from run to run, while one
 * picture per playmat is enough to cover them.
 */
export interface PlaymatOptions {
  readonly realPlaymats: boolean;
}

/**
 * The flat colour each playmat (by its file name, `src/styles/playmat*`) is replaced with:
 * its table's `--color-background` in `tokens.css`, the colour the playmat lies on.
 */
const FLAT_PLAYMATS: Readonly<Record<string, string>> = {
  playmat: '#0b1614',
  playmat_deep: '#04100f',
  playmat_stars: '#0a0820',
  playmat_rlyeh: '#031416',
  playmat_parchment: '#e8dcbf',
};

/** A built playmat's address: Vite adds a content hash to the file name. */
const PLAYMAT = /\/assets\/(playmat(?:_[a-z]+)?)-[\w-]+\.(?:svg|webp)$/;

/**
 * Names what a test's end picture is about, so the picture shows that and no more
 * (`pictureOf(page.getByRole('figure', { name: 'House' }))`): a golden of the whole screen is
 * rewritten by every change to anything on it, such as the investigator's card beside a map shot,
 * while a golden of its subject changes only with the subject (coding guidelines §3). A locator
 * that matches several elements pictures the box around all of them that is on the screen.
 */
export type PictureOf = (subject: Locator) => void;

/** The subject each test's page names with `pictureOf`, read as the test ends. */
const subjects = new WeakMap<Page, Locator>();

/**
 * `test` with a network guard: the ArkhamDB catalog (on any language host) is answered from the
 * invented fixtures in this folder, card pictures with mock artworks, and every other non-local request
 * is aborted and recorded, so a test fails instead of silently reaching the network (the tests themselves must not)
 * or real card data. Each page draws a fixed `Math.random` sequence, and in the picture projects
 * the test is photographed once it has settled (`endPicture`). On a PR, CI also photographs the
 * PR's new UI texts as they appear (`watchSpotlight`).
 */
export const test = base.extend<
  PictureOptions &
    PlaymatOptions & {
      externalRequests: string[];
      picture: void;
      playmats: void;
      pictureOf: PictureOf;
    }
>({
  pictureOf: [
    async ({ page }, use) => {
      await use((subject) => subjects.set(page, subject));
    },
    { scope: 'test' },
  ],
  endPicture: [false, { option: true }],
  realPlaymats: [false, { option: true }],
  playmats: [
    async ({ context, realPlaymats }, use) => {
      if (!realPlaymats)
        await context.route(PLAYMAT, (route) => {
          const file = PLAYMAT.exec(new URL(route.request().url()).pathname)?.[1] ?? 'playmat';
          const colour = FLAT_PLAYMATS[file] ?? FLAT_PLAYMATS.playmat;
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16'><rect width='16' height='16' fill='${colour}'/></svg>`,
          });
        });
      await use();
    },
    { auto: true },
  ],
  // Instead of Playwright's `screenshot: 'on'`, which photographs a screen that may still be
  // loading or moving, so the same code would give different pictures from run to run.
  picture: [
    async ({ page, endPicture }, use, testInfo) => {
      // The app draws a skill test's token and seeds a new game with Math.random; a fixed
      // sequence gives the same draw, and so the same picture or recording, on every run.
      // `waitUntilSettled` counts the resources the page fetched, past the default 250.
      await page.addInitScript(() => {
        performance.setResourceTimingBufferSize(100_000);
        let state = 1;
        Math.random = () => {
          state = (state * 16807) % 2147483647;
          return (state - 1) / 2147483646;
        };
      });
      const spotlightTaken = await watchSpotlight(page, testInfo);
      await use();
      await spotlightTaken();
      if (!endPicture || testInfo.status !== 'passed') return;
      await waitUntilSettled(page);
      const path = testInfo.outputPath('end.png');
      const subject = subjects.get(page);
      const clip = subject && (await screenBox(page, subject));
      await page.screenshot({ path, animations: 'disabled', ...(clip && { clip }) });
      await testInfo.attach('screenshot', { path, contentType: 'image/png' });
      // The settled picture itself, not `toHaveScreenshot`, which would photograph the screen
      // twice more to see it stand still. Off by default because goldens are made on CI's runner
      // image (update-screenshots.yml): another machine renders text a few pixels differently.
      if (process.env.GOLDENS === '1')
        expect(await readFile(path)).toMatchSnapshot('end.png', { maxDiffPixels: GOLDEN_NOISE });
    },
    { auto: true },
  ],
  externalRequests: [
    async ({ context, baseURL }, use) => {
      const localOrigin = new URL(baseURL ?? 'http://localhost').origin;
      const unexpected: string[] = [];
      // On the context rather than the page, so it covers every page a test opens.
      await context.route(
        (url) => url.origin !== localOrigin && url.protocol.startsWith('http'),
        (route) => {
          const url = new URL(route.request().url());
          if (catalogFixtures.has(url.pathname)) {
            return route.fulfill({
              json: catalogFixtures.get(url.pathname),
              headers: { 'Access-Control-Allow-Origin': '*' },
            });
          }
          if (GUIDE_PDFS.includes(url.href)) {
            return route.fulfill({
              body: mockGuide(url.href),
              contentType: 'application/pdf',
              headers: { 'Access-Control-Allow-Origin': '*' },
            });
          }
          const art = mockCardArt(CARD_PICTURES.test(url.pathname) ? url.pathname : url.href);
          if (art) return route.fulfill({ path: art, contentType: 'image/svg+xml' });
          if (!CARD_PICTURES.test(url.pathname)) unexpected.push(url.href);
          return route.abort();
        },
      );
      await use(unexpected);
      expect(unexpected, 'unexpected external requests').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Why a shot is photographed on the tablet only (`test.skip(isMobile, SAME_ON_A_PHONE)`): its
 * subject uses no phone layout of its own, so the phone picture would show the same components
 * at a smaller size, and the phone run cost E2E time without catching anything the tablet
 * picture misses. Card dialogs share the phone's bottom sheet, which a few shots still picture. The skip
 * also leaves these specs out of the PR preview's phone spotlight, which then shows the tablet.
 */
export const SAME_ON_A_PHONE = 'Shows no phone layout of its own; the tablet picture covers it.';

/** A box on the screen, in CSS pixels, as `page.screenshot`'s `clip` takes it. */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The box around every element `subject` matches, cut to the viewport, since an element scrolled
 * partly out of view (a phone's header row) is pictured as the player sees it. Throws when
 * none of them is on the screen, so the test fails on its missing subject instead of a blank.
 */
async function screenBox(page: Page, subject: Locator): Promise<Box> {
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const boxes = (await Promise.all((await subject.all()).map((element) => shownBox(page, element))))
    .flatMap((box) => (box ? [box] : []))
    .map(({ x, y, width, height }) => ({
      left: Math.max(0, x),
      top: Math.max(0, y),
      right: Math.min(viewport.width, x + width),
      bottom: Math.min(viewport.height, y + height),
    }))
    .filter(({ left, top, right, bottom }) => right > left && bottom > top);
  if (boxes.length === 0) throw new Error(`The picture's subject is not on the screen: ${subject}`);
  const left = Math.floor(Math.min(...boxes.map((box) => box.left)));
  const top = Math.floor(Math.min(...boxes.map((box) => box.top)));
  const right = Math.ceil(Math.max(...boxes.map((box) => box.right)));
  const bottom = Math.ceil(Math.max(...boxes.map((box) => box.bottom)));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Where a subject's picture is taken. The map's region reaches up behind the header, which would
 * put the header into every picture of the map, so the map's starts under the status row.
 */
async function shownBox(page: Page, element: Locator): Promise<Box | null> {
  const box = await element.boundingBox();
  const status = page.locator('#board:not([data-view]) > #status');
  if (!box || (await element.getAttribute('id')) !== 'map' || !(await status.isVisible()))
    return box;
  const header = await status.boundingBox();
  const top = header ? header.y + header.height : box.y;
  return { ...box, y: top, height: box.y + box.height - top };
}

/**
 * ArkhamDB's card list, for a test that holds or turns down its answer to show the card data on
 * its way or not loaded; a route the test adds wins over the guard's.
 */
export const isCardList = (url: URL) => url.pathname === '/api/public/cards/';

/**
 * Waits until the page has fetched and decoded what it shows (card pictures, the fonts its text
 * uses), stopped changing and stopped scrolling. A click scrolls its target into view, and text that changes font afterwards
 * moves the page under it, so the preview's pictures (scripts/screencast/cli.ts) would differ
 * from run to run; going offline before the pictures arrive leaves them out. Not
 * `waitForLoadState('networkidle')`: it fires once per document, and the app changes screens
 * without loading a new one.
 */
export async function waitUntilSettled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const fetched = () => performance.getEntriesByType('resource').length;
    for (let before = -1; before !== fetched();) {
      before = fetched();
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
    // Card art is an SVG <image>, which `document.images` leaves out and which can paint a frame
    // after it loads; on a busy runner a tile was photographed without it. Decoding the same
    // address puts it in the image cache, and two frames let the SVG paint it.
    await Promise.all(
      [...document.querySelectorAll('image')].map((image) => {
        const picture = new Image();
        picture.src = new URL(image.href.baseVal, document.baseURI).href;
        return picture.decode().catch(() => undefined);
      }),
    );
    // A face shows its art only once a probe of the loaded picture reports its shape, a state
    // change that can come well after the load on a busy runner; so the page must also have
    // stopped changing for a moment (at most a few seconds, as a failed picture never shows).
    await new Promise<void>((resolve) => {
      let quiet: ReturnType<typeof setTimeout> | undefined;
      const done = () => {
        observer.disconnect();
        clearTimeout(quiet);
        clearTimeout(limit);
        resolve();
      };
      const observer = new MutationObserver(() => {
        clearTimeout(quiet);
        quiet = setTimeout(done, 300);
      });
      observer.observe(document.body, { subtree: true, childList: true, attributes: true });
      quiet = setTimeout(done, 300);
      const limit = setTimeout(done, 5000);
    });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await document.fonts.ready;
    // A screen that scrolls an element into view after a layout change can still be on its way.
    const scrolled = () =>
      [document.scrollingElement, ...document.querySelectorAll('*')]
        .map((element) => (element ? `${element.scrollTop},${element.scrollLeft}` : ''))
        .join(';');
    for (let before = ''; before !== scrolled();) {
      before = scrolled();
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  });
}
