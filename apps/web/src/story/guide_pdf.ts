import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { GuidePageText } from './guide_passage';

/** The guides opened on this device so far, by address, so each is fetched and parsed once. */
const guides = new Map<string, Promise<PDFDocumentProxy>>();

/**
 * Fetches the guide at `url` from FFG's server and opens it with pdf.js. pdf.js is loaded only
 * here, the first time a passage is shown, so the app's start stays small; its legacy build runs
 * on the older tablets the app is played on. The service worker keeps the fetched guide
 * (`guideCaching`), so it opens offline from then on. Fonts stay unloaded: only their names are
 * read (`fontExtraProperties`), to tell story text from headings.
 */
async function openGuide(url: string): Promise<PDFDocumentProxy> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(
      new URL('pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url),
      { type: 'module' },
    );
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The campaign guide ${url} answered ${response.status}.`);
  const data = new Uint8Array(await response.arrayBuffer());
  return pdfjs.getDocument({
    data,
    disableFontFace: true,
    fontExtraProperties: true,
  }).promise;
}

/** The guide at `url`, opened once; a failed attempt is forgotten so the next one tries again. */
function guideAt(url: string): Promise<PDFDocumentProxy> {
  const known = guides.get(url);
  if (known) return known;
  const opening = openGuide(url);
  guides.set(url, opening);
  opening.catch(() => guides.delete(url));
  return opening;
}

/** The text of page `page` of `guide` as `cutPassage` reads it. */
async function pageText(guide: PDFDocumentProxy, page: number): Promise<GuidePageText> {
  const proxy = await guide.getPage(page);
  const content = await proxy.getTextContent();
  // The fonts' names are only known once the page's drawing instructions have been read.
  await proxy.getOperatorList();
  const fontName = (id: string): string => {
    const font: unknown = proxy.commonObjs.has(id) ? proxy.commonObjs.get(id) : undefined;
    return typeof font === 'object' &&
      font !== null &&
      'name' in font &&
      typeof font.name === 'string'
      ? font.name
      : '';
  };
  return {
    page,
    width: proxy.view[2] ?? 0,
    items: content.items.flatMap((item) =>
      'str' in item
        ? [
            {
              text: item.str,
              x: item.transform[4] ?? 0,
              y: item.transform[5] ?? 0,
              width: item.width,
              size: item.transform[3] ?? 0,
              font: fontName(item.fontName),
            },
          ]
        : [],
    ),
  };
}

/**
 * The text of page `page` of the guide at `url` and of the page after it, where a passage may run
 * on; only `page` when it is the guide's last.
 */
export async function loadGuidePages(url: string, page: number): Promise<GuidePageText[]> {
  const guide = await guideAt(url);
  const pages = page < guide.numPages ? [page, page + 1] : [page];
  return Promise.all(pages.map((each) => pageText(guide, each)));
}
