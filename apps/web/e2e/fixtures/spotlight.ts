import type { Frame, Keyboard, Mouse, Page, TestInfo } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  SpotlightProject,
  SpotlightRecord,
  SpotlightReplay,
  SpotlightText,
} from '../../scripts/spotlight/spotlight.ts';

/**
 * The attribute the page puts on each element that shows a new text, valued with the number of
 * the picture that outlines it, so a picture outlines only what appeared since the last one.
 */
const MARK = 'data-spotlight';

/** A test's step boundary: called before each action the test takes on the page, and once as it ends. */
type ActionHook = (action: number | 'end') => Promise<void>;

/** The hook of the page each frame, mouse and keyboard belongs to; absent outside a spotlight run. */
const hooks = new WeakMap<object, () => Promise<void>>();

/**
 * Spotlight pictures: a picture of the PR's changed UI at the moment a test reaches it, taken
 * just before the test's next action, so the same test on the base branch can be photographed at
 * the same step for "before" (`docs/automation.md`, "Spotlight pictures"). Off unless
 * `SPOTLIGHT_DIR` names where to write; then, with `SPOTLIGHT_TEXTS` (`scripts/spotlight/cli.ts
 * texts`), each new or reworded text a test shows is outlined and photographed, and with
 * `SPOTLIGHT_REPLAY` (`… pick`) the listed tests are photographed at the listed steps. Each
 * picture is a PNG with a `SpotlightRecord` next to it. Returns what the fixture calls once the
 * test is done.
 */
export async function watchSpotlight(page: Page, testInfo: TestInfo): Promise<() => Promise<void>> {
  const dir = process.env.SPOTLIGHT_DIR;
  const project = testInfo.project.name;
  if (!dir || !isSpotlightProject(project)) return async () => {};
  const test = testTitle(testInfo);
  const texts = await readJson<SpotlightText[]>(process.env.SPOTLIGHT_TEXTS);
  const replay = (await readJson<SpotlightReplay[]>(process.env.SPOTLIGHT_REPLAY)).filter(
    (step) => step.test === test && step.project === project,
  );
  if (texts.length === 0 && replay.length === 0) return async () => {};
  await mkdir(dir, { recursive: true });
  const slug = `${testInfo.project.name}-${testInfo.testId}-${testInfo.retry}`;
  const take = async (action: number | 'end', found: readonly number[], shot?: number) => {
    const picture = `${slug}-${action}.png`;
    try {
      await page.screenshot({
        path: join(dir, picture),
        animations: 'disabled',
        ...(shot !== undefined && {
          style: `[${MARK}="${shot}"] { outline: 3px solid #e0249a !important; outline-offset: 2px; }`,
        }),
      });
      const record: SpotlightRecord = {
        test,
        project,
        action,
        texts: found.flatMap((index) => texts[index]?.text ?? []),
        picture,
      };
      await writeFile(join(dir, `${slug}-${action}.json`), JSON.stringify(record));
    } catch (error) {
      // A page that closed or navigated away fails nothing: the picture is only a review aid.
      console.warn(`spotlight picture at step ${action} of ${test} not taken:`, error);
    }
  };
  const atAction: ActionHook = async (action) => {
    if (replay.some((step) => step.action === action)) await take(action, []);
    if (texts.length === 0) return;
    const found = await page
      .evaluate(() => (window as SpotlightWindow).__spotlightTake?.())
      .catch((error: unknown) => {
        console.warn(`spotlight texts at step ${action} of ${test} not read:`, error);
        return undefined;
      });
    if (found && found.indexes.length > 0) await take(action, found.indexes, found.shot);
  };
  let action = 0;
  hooks.set(page, () => atAction(++action));
  patchActions(page);
  if (texts.length > 0)
    await page.addInitScript(watchTexts, {
      patterns: texts.map((text) => text.pattern),
      mark: MARK,
    });
  return async () => {
    hooks.delete(page);
    if (!page.isClosed()) await atAction('end');
  };
}

function isSpotlightProject(name: string): name is SpotlightProject {
  return name === 'spotlight' || name === 'spotlight-phone';
}

/** How a spotlight record and a replay step name a test: its spec file and titles. */
function testTitle(testInfo: TestInfo): string {
  const [file, ...titles] = testInfo.titlePath;
  return [file?.split('/').at(-1), ...titles].join(' › ');
}

async function readJson<T>(path: string | undefined): Promise<T | []> {
  return path ? (JSON.parse(await readFile(path, 'utf8')) as T) : [];
}

/**
 * The methods a test acts on the page with. Locators and the page's own shortcuts all end in a
 * frame's method, so wrapping the frame's, the mouse's and the keyboard's counts each action once.
 */
const FRAME_ACTIONS = [
  'check',
  'click',
  'dblclick',
  'dragAndDrop',
  'fill',
  'goto',
  'hover',
  'press',
  'selectOption',
  'setChecked',
  'setInputFiles',
  'tap',
  'type',
  'uncheck',
] as const;
const MOUSE_ACTIONS = ['click', 'dblclick', 'down', 'move', 'up', 'wheel'] as const;
const KEYBOARD_ACTIONS = ['down', 'insertText', 'press', 'type', 'up'] as const;

/**
 * Runs the page's hook before each action. Playwright has no public hook between a test's
 * actions, so the methods are wrapped on their prototypes, once per worker; a page without a
 * hook (a run without spotlight) goes straight through.
 */
function patchActions(page: Page): void {
  hooks.set(page.mouse, hooks.get(page) ?? (async () => {}));
  hooks.set(page.keyboard, hooks.get(page) ?? (async () => {}));
  wrap(Object.getPrototypeOf(page.mainFrame()) as Frame, FRAME_ACTIONS, (frame: Frame) =>
    frame.page(),
  );
  wrap(Object.getPrototypeOf(page.mouse) as Mouse, MOUSE_ACTIONS, (mouse: Mouse) => mouse);
  wrap(
    Object.getPrototypeOf(page.keyboard) as Keyboard,
    KEYBOARD_ACTIONS,
    (keys: Keyboard) => keys,
  );
}

const WRAPPED = Symbol('spotlight');

function wrap<T extends object>(
  prototype: T,
  methods: readonly string[],
  owner: (self: T) => object,
): void {
  const target = prototype as T & Record<string | symbol, unknown>;
  if (target[WRAPPED]) return;
  target[WRAPPED] = true;
  for (const method of methods) {
    const original = target[method];
    if (typeof original !== 'function') continue;
    target[method] = async function (this: T, ...args: unknown[]) {
      await hooks.get(owner(this))?.();
      return (original as (...args: unknown[]) => unknown).apply(this, args);
    };
  }
}

/** What the page's watcher offers the fixture (`watchTexts`). */
interface SpotlightWindow extends Window {
  __spotlightTake?: () => { shot: number; indexes: number[] };
}

/**
 * Runs in the page: after each change, marks visible elements whose own text, label, title or
 * placeholder matches a text not seen yet; the fixture collects them before the next action.
 */
function watchTexts({ patterns, mark }: { patterns: string[]; mark: string }): void {
  const expressions = patterns.map((pattern) => new RegExp(pattern));
  const seen = new Set<number>();
  let found: number[] = [];
  let shot = 0;
  const labels = (element: Element) => [
    ...['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
    [...element.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    )
      ? (element.textContent ?? '')
      : '',
  ];
  const look = () => {
    if (seen.size === expressions.length) return;
    for (const element of document.body.querySelectorAll('*')) {
      const shown = labels(element).map((label) => label.replace(/\s+/g, ' ').trim());
      expressions.forEach((expression, index) => {
        if (seen.has(index) || !shown.some((label) => label && expression.test(label))) return;
        if (!element.checkVisibility() || element.getBoundingClientRect().width === 0) return;
        seen.add(index);
        found.push(index);
        element.setAttribute(mark, String(shot));
      });
    }
  };
  (window as SpotlightWindow).__spotlightTake = () => {
    look();
    const taken = { shot, indexes: found };
    if (found.length > 0) [found, shot] = [[], shot + 1];
    return taken;
  };
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      look();
    });
  };
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(schedule).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-label', 'title', 'placeholder', 'hidden', 'open', 'class'],
    });
    schedule();
  });
}
