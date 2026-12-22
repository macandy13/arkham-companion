import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { arkhamDbHost, CARD_LANGUAGES, isCardLanguage, type CardLanguage } from './languages';
import { normalisePack } from './schema';

/**
 * The packs `pnpm carddata:fetch` loads without arguments: the Chapter One core set first,
 * since Night of the Zealot is the first campaign, with its Return to box, then the Chapter Two
 * core set and Children of Blood, then The Circle Undone and The Forgotten Age. CI's Carddata check
 * fetches these, so every pack `arkhamdb_check.test.ts` compares a scenario with must be listed.
 */
export const DEFAULT_PACKS = ['core', 'rtnotz', 'core_2026', 'cob', 'tcu', 'tfa'];

export function packUrl(lang: CardLanguage, pack: string): string {
  return `${arkhamDbHost(lang)}/api/public/cards/${pack}.json?encounter=1`;
}

export const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '.cache');

export async function fetchPack(
  lang: CardLanguage,
  pack: string,
  outDir = CACHE_DIR,
): Promise<string> {
  const res = await fetch(packUrl(lang, pack));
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
