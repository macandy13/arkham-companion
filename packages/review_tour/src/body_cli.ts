/**
 * Puts the review tour's Markdown section (`cli.ts --markdown`) into a PR description and prints
 * the new description, for `review-tour.yml` to send back. Without a section file (the description
 * has no tour block) the section is removed. A description that would grow past GitHub's limit gets
 * a note saying what to shorten (`spliceTour`).
 *
 *   node body_cli.ts <body.md> <section.md>
 */
import { existsSync, readFileSync } from 'node:fs';
import { spliceTour, TOO_LONG } from './markdown.ts';

const [bodyPath, sectionPath] = process.argv.slice(2);
if (!bodyPath || !sectionPath) {
  console.error('usage: body_cli.ts <body.md> <section.md>');
  process.exit(1);
}
const section = existsSync(sectionPath) ? readFileSync(sectionPath, 'utf8') : '';
process.stdout.write(spliceTour(readFileSync(bodyPath, 'utf8'), section, TOO_LONG));
