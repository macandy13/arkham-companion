/**
 * Command-line steps of the spotlight pictures (`spotlight.ts`), run by the PR preview workflow
 * from `apps/web`:
 *
 *   node scripts/spotlight/cli.ts texts <base> <head>     the PR's new UI texts, as JSON
 *   node scripts/spotlight/cli.ts pick <dir>              writes <dir>/picks.json
 *   node scripts/spotlight/cli.ts replay <dir>            writes <dir>/replay.json, the steps to
 *                                                         photograph on the base; prints a --grep
 *                                                         pattern for their tests
 *   node scripts/spotlight/cli.ts publish <dir> <base-dir> <head-sha> <out-dir>
 *                                                         copies each behaviour's pictures to
 *                                                         <out-dir> with behaviours.json, which the
 *                                                         review page reads
 *
 * <dir> holds the pictures and records of the PR's run of every test on the tablet and the phone,
 * <base-dir> those of the base branch's replay.
 */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { PNG } from 'pngjs';
import { join } from 'node:path';
// The file itself, not `@arkham/util` (see spotlight.ts).
import { escapeRegExp } from '../../../../packages/util/src/string.ts';
import { goldenCaption, GROUP_LIMIT, groupChanges, outline, type Box } from './golden_groups.ts';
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
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json') && !['picks.json', 'replay.json'].includes(file))
    .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as SpotlightRecord);
}

/** None when the PR brought no new texts, so `pick` never ran. */
const picks = (dir: string): SpotlightRecord[] =>
  existsSync(join(dir, 'picks.json'))
    ? (JSON.parse(readFileSync(join(dir, 'picks.json'), 'utf8')) as SpotlightRecord[])
    : [];

const git = (...gitArgs: string[]) =>
  execFileSync('git', gitArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

function texts(base: string, head: string): unknown {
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

/** Where the goldens live below `apps/web`, one folder per Playwright project. */
const GOLDENS = 'e2e/__screenshots__';

/**
 * The changes the goldens show (`groupChanges`) that no new text marks: each group of rewritten
 * goldens once, pictured by its first golden on the desktop (a shot, else a flow's tablet
 * picture) and the phone, before from the base commit, after from the head's checkout. A group
 * with a golden of a test that showed new texts is left out, since its change is most likely that
 * behaviour, already pictured. `textTests` are those tests, as `SpotlightRecord.test` names them.
 */
function goldenChanges(base: string, out: string, textTests: ReadonlySet<string>) {
  const changed = git(
    'diff',
    '--no-renames',
    '--diff-filter=M',
    '--name-only',
    '-z',
    base,
    'HEAD',
    '--',
    GOLDENS,
  )
    .split('\0')
    .filter(Boolean);
  const show = (commit: string, path: string) =>
    execFileSync('git', ['show', `${commit}:${path}`], { maxBuffer: 64 * 1024 * 1024 });
  const read = (commit: string, path: string) => PNG.sync.read(show(commit, path));
  const desktop = changed.flatMap((path) => {
    const name = /\/(?:screenshot|flow-picture)\/(.+)$/.exec(path)?.[1];
    return name ? [{ name, path }] : [];
  });
  const groups = groupChanges(
    desktop.map(({ name, path }) => ({
      name,
      before: read(base, path),
      after: read('HEAD', path),
    })),
  );
  // The desktop golden's change is outlined like a spotlight picture's new texts; the phone lays
  // the screen out differently, so its golden stays as it is.
  const copy = (path: string | undefined, when: 'before' | 'after', box?: Box) => {
    if (path === undefined) return undefined;
    const file = `${when}-golden-${path.replace(/^.*__screenshots__\//, '').replace(/[^\w.-]+/g, '_')}`;
    const bytes = show(when === 'before' ? base : 'HEAD', path);
    if (!box) writeFileSync(join(out, file), bytes);
    else {
      const picture = PNG.sync.read(bytes);
      outline(picture, box);
      writeFileSync(join(out, file), PNG.sync.write(picture));
    }
    return file;
  };
  const marked = new Set([...textTests].map(testKey));
  const unmarked = groups.filter(({ names }) => !names.some((name) => marked.has(goldenKey(name))));
  return unmarked.slice(0, GROUP_LIMIT).map(({ names, box }) => {
    const name = names[0] ?? '';
    const tablet = desktop.find((golden) => golden.name === name)?.path;
    const phone = changed.find((path) => path.endsWith(`/screenshot-phone/${name}`));
    return {
      texts: [],
      test: goldenCaption(name),
      goldens: names.length,
      tablet: { before: copy(tablet, 'before', box), after: copy(tablet, 'after', box) },
      phone: { before: copy(phone, 'before'), after: copy(phone, 'after') },
    };
  });
}

/**
 * A golden's spec and test title with only letters and digits, as Playwright's file name keeps
 * them, so a golden and a spotlight record of the same test compare equal.
 */
function goldenKey(name: string): string {
  const parts = name.split('/');
  return `${parts.at(-2)}/${(parts.at(-1) ?? '').replace(/\.png$/, '')}`
    .replace(/[^\w/.]+/g, '')
    .toLowerCase();
}

function testKey(test: string): string {
  const [file, ...titles] = test.split(' › ');
  return `${file}/${titles.join(' ')}`.replace(/[^\w/.]+/g, '').toLowerCase();
}

/** The golden changes, or none when they can't be read, so the text behaviours still publish. */
function goldenChangesOrNone(base: string, out: string, textTests: ReadonlySet<string>) {
  try {
    return goldenChanges(base, out, textTests);
  } catch (error) {
    console.warn('The changed goldens are left out of the spotlight:', error);
    return [];
  }
}

/**
 * The pictures under `after-` and `before-` names, since the PR's run and the base's name the
 * same test and step alike, and `behaviours.json` with the head commit, so the review page shows
 * them only for the push they were taken of. Run from `apps/web` in the merge commit's checkout.
 */
function publish(dir: string, baseDir: string, head: string, out: string): void {
  mkdirSync(out, { recursive: true });
  const copy = (from: string, prefix: string) => (name: string | undefined) => {
    if (name === undefined) return undefined;
    copyFileSync(join(from, name), join(out, `${prefix}-${name}`));
    return `${prefix}-${name}`;
  };
  const [after, before] = [copy(dir, 'after'), copy(baseDir, 'before')];
  const textRecords = records(dir).filter((record) => record.texts.length > 0);
  const published = behaviours(picks(dir), records(dir), records(baseDir)).map((behaviour) => ({
    ...behaviour,
    tablet: { before: before(behaviour.tablet.before), after: after(behaviour.tablet.after) },
    phone: { before: before(behaviour.phone.before), after: after(behaviour.phone.after) },
  }));
  writeFileSync(
    join(out, 'behaviours.json'),
    JSON.stringify(
      {
        head,
        behaviours: [
          ...published,
          ...goldenChangesOrNone('HEAD^1', out, new Set(textRecords.map((record) => record.test))),
        ],
      },
      null,
      2,
    ),
  );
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
  case 'publish': {
    const [dir = '.', baseDir = '.', head = '', out = 'spotlight'] = args;
    publish(dir, baseDir, head, out);
    break;
  }
  default:
    console.error('usage: cli.ts texts|pick|replay|behaviours …');
    process.exit(1);
}
