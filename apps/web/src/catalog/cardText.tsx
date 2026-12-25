import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { SideText } from '@arkham/carddata';
import './card_text.css';

/** The symbols card text names in brackets (`[combat]`) that the cards draw as icons. */
const SYMBOLS = [
  'willpower',
  'intellect',
  'combat',
  'agility',
  'wild',
  'per_investigator',
  'action',
  'free',
  'reaction',
  'elder_sign',
  'skull',
  'auto_fail',
  'bless',
  'curse',
] as const;

/**
 * Symbols ArkhamDB names differently from the game's own symbol files: `[fast]` marks a free
 * triggered ability, which the cards print as the free-ability symbol.
 */
const ALIASES: Readonly<Record<string, CardSymbol>> = { fast: 'free' };

/** A symbol card text can name that the cards draw as an icon. */
type CardSymbol = (typeof SYMBOLS)[number];

function symbolOf(name: string): CardSymbol | undefined {
  const alias = Object.hasOwn(ALIASES, name) ? ALIASES[name] : undefined;
  return alias ?? SYMBOLS.find((symbol) => symbol === name);
}

/** The parts of ArkhamDB markup, kept by a split: traits, symbols, bold or italic runs, other tags. */
const MARKUP = /(\[\[[^\]]+\]\]|\[[a-z_]+\]|<b>.*?<\/b>|<i>.*?<\/i>|<\/?[a-z]+>)/;

/**
 * Card text in ArkhamDB markup as running text: the traits it names in double brackets
 * (`[[Ghoul]]`) and the runs it sets bold or italic (`<b>Forced</b>`) emphasised, as the printed
 * cards set them in bold italics, and the symbols it names in brackets drawn as icons
 * (`data-symbol`), each named for assistive technology; brackets it has no icon for stay as text,
 * and other tags (`<u>`, a stray `</i>`) are dropped as parts of their own. Every part ends up as
 * a React text node or element, never as HTML, so a tag left over in the text is shown, not run.
 */
export function cardText(text: string): ReactNode[] {
  const parts = text.split(MARKUP);
  return parts.map((part, index) => {
    const trait = /^\[\[([^\]]+)\]\]$/.exec(part)?.[1];
    if (trait !== undefined) return <em key={index}>{trait}</em>;
    // A bold or italic run may name traits and symbols of its own.
    const run = /^<([bi])>(.*)<\/\1>$/.exec(part)?.[2];
    if (run !== undefined) return <em key={index}>{cardText(run)}</em>;
    const symbol = symbolOf(/^\[([a-z_]+)\]$/.exec(part)?.[1] ?? '');
    if (symbol) return <SymbolIcon key={index} symbol={symbol} />;
    return /^<\/?[a-z]+>$/.test(part) ? null : part;
  });
}

/**
 * Card text in ArkhamDB markup as plain words, for a name read out or a log line: split into its
 * parts as `cardText` reads them, the traits without their double brackets, the bold and italic
 * runs as their words, other tags dropped; a symbol stays named in its brackets. Angle brackets
 * left in the words (tags nested into each other, `<<b>i>`) go too, so no tag is left over,
 * though the words only ever reach the page as text.
 */
export function plainCardText(text: string): string {
  return text
    .split(MARKUP)
    .map((part) => {
      const trait = /^\[\[([^\]]+)\]\]$/.exec(part)?.[1];
      if (trait !== undefined) return trait;
      const run = /^<([bi])>(.*)<\/\1>$/.exec(part)?.[2];
      if (run !== undefined) return plainCardText(run);
      return /^<\/?[a-z]+>$/.test(part) ? '' : part.replaceAll('<', '').replaceAll('>', '');
    })
    .join('');
}

/**
 * Card text of several lines (ArkhamDB puts each ability on its own) as one paragraph each, in
 * the markup `cardText` reads.
 */
export function cardParagraphs(text: string): ReactNode[] {
  return printedLines(text).map((line, index) => <p key={index}>{cardText(line)}</p>);
}

/**
 * What one side of a card prints in its text box (`sideTextOf`): its game text as paragraphs
 * (`cardParagraphs`) and its flavour text as a quote of its own, as the investigator card sets
 * it, so each surface sets it in italics. The flavour comes last, as a location or treachery
 * prints it under its abilities; an agenda or act prints its story above them (`flavorFirst`).
 */
export function printedText(
  { text, flavor }: SideText,
  { flavorFirst = false }: { flavorFirst?: boolean } = {},
): ReactNode {
  const game = text && cardParagraphs(text);
  const story = flavor && <blockquote>{cardParagraphs(flavor)}</blockquote>;
  return flavorFirst ? (
    <>
      {story}
      {game}
    </>
  ) : (
    <>
      {game}
      {story}
    </>
  );
}

/** How many characters one side of a card prints, to set a long text smaller (`SideText`). */
export function printedLength({ text, flavor }: SideText): number {
  return (text?.length ?? 0) + (flavor?.length ?? 0);
}

/**
 * Card text of several lines as one line span each (`data-part="line"`), for a place that holds
 * no paragraphs, such as a label: the text of a by-hand card's job row (`ByHandPage`).
 */
export function cardLines(text: string): ReactNode[] {
  return printedLines(text).map((line, index) => (
    // A space between the lines, so a label's name doesn't run them together.
    <Fragment key={index}>
      {index > 0 && ' '}
      <span data-part="line">{cardText(line)}</span>
    </Fragment>
  ));
}

/** The lines of a card's text that print something. */
function printedLines(text: string): string[] {
  return text.split('\n').filter((line) => line.trim() !== '');
}

/** A game symbol in running text, named by its skill. */
function SymbolIcon({ symbol }: { symbol: CardSymbol }) {
  const { t } = useTranslation();
  return <span role="img" aria-label={t(`symbol.${symbol}`)} data-symbol={symbol} />;
}
