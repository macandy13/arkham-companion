import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { arkhamDbHost, CARD_LANGUAGES, isCardLanguage, type CardLanguage } from './languages';
import { normalisePack } from './schema';

/**
 * The packs `pnpm carddata:fetch` loads without arguments: the Chapter One core set first,
 * since Night of the Zealot is the first campaign, with its Return to box, then the Chapter Two
 * core set and Children of Blood, then The Circle Undone and The Forgotten Age with its Return to box, then The Dunwich Legacy, The Innsmouth Conspiracy and The Path to Carcosa. CI's Carddata check
 * fetches these, so every pack `arkhamdb_check.test.ts` compares a scenario with must be listed.
 */
export const DEFAULT_PACKS = [
  'core',
  'rtnotz',
  'core_2026',
  'cob',
  'tcu',
  'tsn',
  'wos',
  'fgg',
  'uad',
  'icc',
  'bbt',
  'tfa',
  'tof',
  'tbb',
  'hote',
  'tcoa',
  'tdoy',
  'sha',
  'rttfa',
  'rttcu',
  'dwl',
  'tmm',
  'tece',
  'bota',
  'uau',
  'wda',
  'litas',
  'rtdwl',
  'tic',
  'itd',
  'def',
  'hhg',
  'lif',
  'lod',
  'itm',
  'ptc',
];

/** The ArkhamDB address of one pack's cards, encounter cards included, in `lang`. */
export function packUrl(lang: CardLanguage, pack: string): string {
  return `${arkhamDbHost(lang)}/api/public/cards/${pack}.json?encounter=1`;
}

export const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '.cache');

/** How `fetchWithRetry` reaches the network and waits; tests pass their own. */
interface RetryOptions {
  readonly fetchImpl?: (url: string) => Promise<Response>;
  readonly sleep?: (ms: number) => Promise<void>;
  /** Waits before the second, third, … attempt; one more attempt than there are waits. */
  readonly delaysMs?: readonly number[];
}

/**
 * The waits between attempts. The German host (`de.arkhamdb.com`) now and then doesn't answer
 * GitHub's runners for a minute or so (connect timeouts in the Carddata check and Deploy), so the
 * waits add up to about a minute before a fetch gives up.
 */
const RETRY_DELAYS_MS = [5_000, 15_000, 40_000];

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Fetches `url`, trying again after a network error, a 5xx or a 429, so one dropped connection
 * to ArkhamDB doesn't fail a whole `pnpm carddata:fetch`. Any other HTTP error fails at once.
 */
export async function fetchWithRetry(url: string, options: RetryOptions = {}): Promise<Response> {
  const {
    fetchImpl = (u: string) => fetch(u),
    sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
    delaysMs = RETRY_DELAYS_MS,
  } = options;
  for (let attempt = 0; ; attempt++) {
    const isLast = attempt >= delaysMs.length;
    try {
      const res = await fetchImpl(url);
      if (res.ok || isLast || !isRetryableStatus(res.status)) return res;
      console.warn(`${url} -> HTTP ${res.status}, trying again`);
    } catch (e) {
      if (isLast) throw e;
      console.warn(`${url} failed, trying again:`, e);
    }
    await sleep(delaysMs[attempt] ?? 0);
  }
}

export async function fetchPack(
  lang: CardLanguage,
  pack: string,
  outDir = CACHE_DIR,
): Promise<string> {
  const res = await fetchWithRetry(packUrl(lang, pack));
  if (!res.ok) throw new Error(`${packUrl(lang, pack)} -> HTTP ${res.status}`);
  const cards = normalisePack(await res.json());
  const file = join(outDir, lang, `${pack}.json`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(cards, null, 2) + '\n');
  return file;
}

/** Usage: pnpm carddata:fetch [--lang en,de] [pack ...] */
async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    options: { lang: { type: 'string', default: 'en' } },
    allowPositionals: true,
  });
  const langs = values.lang.split(',').map((l) => {
    if (!isCardLanguage(l))
      throw new Error(`Unsupported language: ${l} (one of ${CARD_LANGUAGES.join(', ')})`);
    return l;
  });
  for (const lang of langs) {
    for (const pack of positionals.length ? positionals : DEFAULT_PACKS) {
      console.log(`wrote ${await fetchPack(lang, pack)}`);
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
