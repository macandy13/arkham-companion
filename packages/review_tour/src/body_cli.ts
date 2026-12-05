/**
 * Puts the review tour's Markdown section (`cli.ts --markdown`) into a PR description and prints
 * the new description, for `review-tour.yml` to send back. Without a section file (the description
 * has no tour block) the section is removed. A description that would grow past GitHub's limit gets
 * only a link to the review page (`spliceTour`).
 *
 *   node body_cli.ts <body.md> <section.md> <page url>
 */
import { existsSync, readFileSync } from 'node:fs';
import { shortMarkdown, spliceTour } from './markdown.ts';

const [bodyPath, sectionPath, page] = process.argv.slice(2);
if (!bodyPath || !sectionPath || !page) {
  console.error('usage: body_cli.ts <body.md> <section.md> <page url>');
  process.exit(1);
}
const section = existsSync(sectionPath) ? readFileSync(sectionPath, 'utf8') : '';
process.stdout.write(spliceTour(readFileSync(bodyPath, 'utf8'), section, shortMarkdown(page)));
