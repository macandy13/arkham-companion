/**
 * Command-line steps of the spotlight pictures (`spotlight.ts`), run by the PR preview workflow
 * from `apps/web`:
 *
 *   node scripts/spotlight/cli.ts texts <base> <head>     the PR's new UI texts, as JSON
 *   node scripts/spotlight/cli.ts pick <dir>              writes <dir>/picks.json
 *   node scripts/spotlight/cli.ts replay <dir>            writes <dir>/replay.json, the steps to
 *                                                         photograph on the base; prints a --grep
 *                                                         pattern for their tests
 *   node scripts/spotlight/cli.ts behaviours <dir> <base-dir>
 *                                                         the behaviours with their pictures, as JSON
 *
 * <dir> holds the pictures and records of the PR's run of every test on the tablet and the phone,
 * <base-dir> those of the base branch's replay.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
// The file itself, not `@arkham/util` (see spotlight.ts).
import { escapeRegExp } from '../../../../packages/util/src/string.ts';
import {
  behaviours,
  newUiTexts,
  phoneMatch,
  pickBehaviours,
  type SpotlightRecord,
  type SpotlightReplay,
} from './spotlight.ts';

const [command, ...args] = process.argv.slice(2);

function records(dir: string): SpotlightRecord[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json') && !['picks.json', 'replay.json'].includes(file))
    .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as SpotlightRecord);
}

const picks = (dir: string) =>
  JSON.parse(readFileSync(join(dir, 'picks.json'), 'utf8')) as SpotlightRecord[];

function texts(base: string, head: string): unknown {
  const git = (...gitArgs: string[]) => execFileSync('git', gitArgs, { encoding: 'utf8' });
  const diff = git('diff', '--no-renames', base, head, '--', 'src/i18n/en/');
  const before = git('ls-tree', '--name-only', base, 'src/i18n/en/')
    .split('\n')
    .filter((path) => path.endsWith('.ts'))
    .map((path) => git('show', `${base}:./${path}`))
    .join('\n');
  return newUiTexts(diff, before);
}

function pick(dir: string): void {
  writeFileSync(join(dir, 'picks.json'), JSON.stringify(pickBehaviours(records(dir)), null, 2));
}

function replay(dir: string): string {
  const all = records(dir);
  const steps: SpotlightReplay[] = picks(dir).flatMap((record) => {
    const phone = phoneMatch(record, all);
    return [record, ...(phone ? [phone] : [])].map(({ test, project, action }) => ({
      test,
      project,
      action,
    }));
  });
  writeFileSync(join(dir, 'replay.json'), JSON.stringify(steps, null, 2));
  // The test's own title: Playwright joins the parts of the whole title with spaces, not ` › `.
  const titles = [...new Set(steps.map((step) => step.test.split(' › ').at(-1) ?? ''))];
  return titles.map((title) => escapeRegExp(title)).join('|');
}

switch (command) {
  case 'texts':
    console.log(JSON.stringify(texts(args[0] ?? 'HEAD^1', args[1] ?? 'HEAD'), null, 2));
    break;
  case 'pick':
    pick(args[0] ?? '.');
    break;
  case 'replay':
    console.log(replay(args[0] ?? '.'));
    break;
  case 'behaviours': {
    const [dir = '.', baseDir = '.'] = args;
    console.log(JSON.stringify(behaviours(picks(dir), records(dir), records(baseDir)), null, 2));
    break;
  }
  default:
    console.error('usage: cli.ts texts|pick|replay|behaviours …');
    process.exit(1);
}
