import { CAMPAIGNS, type GuidePassage } from '@arkham/scenarios';

/**
 * A stand-in for the official campaign guides in the E2E runs: the guide PDFs the app fetches
 * from FFG's server (`PlayableCampaign.guide`) are answered with a PDF written here, in the
 * guides' layout and with their headings where the app looks for them, but with invented story
 * text ("An invented story for Resolution 2."), so no FFG text is in the repository and no run
 * reaches FFG.
 */
export const GUIDE_PDFS: readonly string[] = CAMPAIGNS.flatMap(({ guide }) =>
  guide ? [guide.pdf] : [],
);

/** The story line the mock guide prints under `heading`, for a test to look for. */
export function inventedStory(heading: string): string {
  return `An invented story for ${heading}.`;
}

/**
 * The text a PDF page draws for `passages`, stacked down its left column as a guide sets them:
 * the bold heading, a line of italic story text, a word stressed upright, and an upright step.
 * The fonts are PDF's standard fonts, which every reader knows: Times-Bold, -Italic and -Roman.
 */
function pageContent(passages: readonly GuidePassage[]): string {
  return passages
    .flatMap(({ heading }, index) => {
      const y = 700 - index * 80;
      return [
        ['F2', 70, y, `${heading}:`],
        ['F1', 70, y - 15, inventedStory(heading)],
        ['F1', 70, y - 26, 'The jungle was'],
        ['F3', 135, y - 26, 'watching'],
        ['F1', 167, y - 26, '.'],
        ['F3', 83, y - 41, 'Record it in your Campaign Log.'],
      ] as const;
    })
    .map(([font, x, y, text]) => `BT /${font} 9 Tf ${x} ${y} Td (${text}) Tj ET`)
    .join('\n');
}

/** A PDF of `pageCount` letter pages, each drawing the text `contentOf` gives for its number. */
function pdf(pageCount: number, contentOf: (page: number) => string): string {
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>',
  ];
  const resources = '<< /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >>';
  const pages = Array.from({ length: pageCount }, (_, index) => {
    const content = contentOf(index + 1);
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources ${resources} /Contents ${objects.length} 0 R >>`,
    );
    return objects.length;
  });
  objects[1] = `<< /Type /Pages /Kids [${pages.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`;
  let out = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = out.length;
    out += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

/** The mock of the guide at `address`, with every passage, intro and interlude section the app places in it. */
export function mockGuide(address: string): string {
  const guide = CAMPAIGNS.find((campaign) => campaign.guide?.pdf === address)?.guide;
  const passages = Object.values(guide?.scenarios ?? {}).flatMap((scenario) => [
    ...Object.values(scenario?.resolutions ?? {}),
    ...(scenario?.noResolution && 'page' in scenario.noResolution ? [scenario.noResolution] : []),
    ...(scenario?.intro ?? []),
  ]);
  const sections = Object.values(guide?.interludes ?? {}).flatMap((each) => each ?? []);
  const unique = [
    ...new Map(
      [...passages, ...sections].map(({ page, heading }) => [
        `${page}/${heading}`,
        { page, heading },
      ]),
    ).values(),
  ];
  const pageCount = Math.max(1, ...unique.map(({ page }) => page + 1));
  return pdf(pageCount, (page) => pageContent(unique.filter((each) => each.page === page)));
}
