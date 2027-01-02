import { CARD_LANGUAGES, type CardLanguage } from '@arkham/carddata';
import { DEFAULT_RELIANCE, RELIANCES, type Reliance } from '@arkham/engine';

/** UI languages that have translation strings (`i18n/index.ts`). */
export const UI_LANGUAGES = ['en', 'de'] as const;
type UiLanguage = (typeof UI_LANGUAGES)[number];

/**
 * The table the app lies on (MD.7, product.md "Design language"): a playmat with its own table
 * colours. `deep` is the drowned deep the app opens on, tentacles coiling out of the dark water,
 * `nightAndBrass` the sea-green table with brass, `stars` a dark star chart with a nebula, `rlyeh` a
 * drowned city, `parchment` the one light table, for a bright room. Paper, cards and the game's
 * colours stay the same on every table.
 */
export const TABLE_SKINS = ['deep', 'nightAndBrass', 'stars', 'rlyeh', 'parchment'] as const;
export type TableSkin = (typeof TABLE_SKINS)[number];

/** Whether `skin` is a light table, which the stylesheets' light colours (`data-theme`) go with. */
export function isLightSkin(skin: TableSkin): boolean {
  return skin === 'parchment';
}

/**
 * How the game's tokens look (MD.8, `GameToken`): `enamel` dark enamel in a thin bronze
 * rim, the default, which a device that saved the former resin domes falls back to; `cardboard`
 * the box's matte die-cut tokens, its resources hexagons.
 */
export const TOKEN_SETS = ['enamel', 'cardboard'] as const;
export type TokenSet = (typeof TOKEN_SETS)[number];

/**
 * How card faces look (product.md, "Card themes"): `exact` draws the printed card's frame
 * ourselves and cuts the card's ArkhamDB picture out into its art area (`cardArt.ts`), `pictures`
 * shows the whole scanned card. Without a picture both show our frame with a pattern for the art.
 * `nightAndBrass` draws the same frames as `exact` in other colours (`tokens.css`): sea-green card
 * stock, brass ornament, bone text. `eldritch` draws them cut from the void, its scrolls
 * turned into tentacles with a glowing outline (`OrnamentLine`).
 */
export const CARD_THEMES = ['exact', 'nightAndBrass', 'eldritch', 'pictures'] as const;
type CardTheme = (typeof CARD_THEMES)[number];

/**
 * What an enemy's token on the map shows: the figure from its card's picture (`art`, the initial
 * while the picture loads or when it fails) or always its `initials`, plainer and quicker to tell
 * apart at a glance.
 */
export const ENEMY_TOKEN_FACES = ['art', 'initials'] as const;
type EnemyTokenFace = (typeof ENEMY_TOKEN_FACES)[number];

/**
 * Who draws the chaos tokens in a skill test: the app (`app`, its "Draw a token" button) or the
 * players from their own bag (`table`), who then answer pass or fail themselves. Many groups
 * enjoy the physical draw, so they can hide the app's.
 */
export const CHAOS_DRAWS = ['app', 'table'] as const;
type ChaosDraw = (typeof CHAOS_DRAWS)[number];

/**
 * What the screen does while nobody touches the app: `stayOn` keeps it from dimming and locking
 * on the game board and a campaign (`useKeepScreenOn`), since the players handle their cards for
 * minutes between taps; `deviceTimeout` leaves it to the device's own setting, to save battery.
 */
export const SCREEN_MODES = ['stayOn', 'deviceTimeout'] as const;
type ScreenMode = (typeof SCREEN_MODES)[number];

/**
 * Whether the step's pages close by themselves when they only tell what the game did (MO.6,
 * `StepPages`): `never` waits for Done, `after10` and `after30` close after that many seconds.
 * Pages with jobs at the table or cards drawn always wait, as they ask the players to act.
 */
export const PAGE_CLOSINGS = ['never', 'after10', 'after30'] as const;
export type PageClosing = (typeof PAGE_CLOSINGS)[number];

/**
 * Whether the small pages of the play screen (a pawn's move, a refusal, what the game did) block
 * the board like every other page, or leave it free to play on beside them (MO.8): the players
 * pick it from a box at the foot of those pages as well as in Settings.
 */
export const SMALL_PAGES = ['blockBoard', 'leaveBoardFree'] as const;
type SmallPages = (typeof SMALL_PAGES)[number];

/**
 * How the play screen tells a step that only changed things (MT.1, `StepPages`' `pinned`): as
 * notes pinned where each change happened, which close by themselves (`pinned`), or on the step's
 * page, which waits for Done (`page`).
 */
export const CHANGES_SHOWN = ['pinned', 'page'] as const;
type ChangesShown = (typeof CHANGES_SHOWN)[number];

/**
 * How the app gives the story passages of the campaign guide (milestone MN): it names the part to
 * read aloud from the players' own guide (`name`), or shows the passage itself (`guide`), cut out
 * of FFG's guide PDF, which it downloads to the device the first time (`StoryPassage`). Off by
 * default, since the download is large.
 */
export const STORY_TEXTS = ['name', 'guide'] as const;
type StoryText = (typeof STORY_TEXTS)[number];

/**
 * Where the investigators and the turn dock stand on a tablet or computer held sideways
 * (`controlsPlace`): `fit` lets the app pick the place that costs the map least, `foot` keeps them
 * along the bottom of the table, `side` in a column on its right. Players pick one to keep the
 * panel where their eyes expect it, whatever the map's shape. An upright screen and a low one keep
 * their own place, as the other wouldn't fit.
 */
export const INVESTIGATOR_PLACES = ['fit', 'foot', 'side'] as const;
export type InvestigatorPlace = (typeof INVESTIGATOR_PLACES)[number];

/** The seconds a page closing by itself waits, none for one that waits for Done. */
export function closingSeconds(closing: PageClosing): number | undefined {
  return { never: undefined, after10: 10, after30: 30 }[closing];
}

/** What the card theme replaced: the old "Card pictures" setting, read once into the new one. */
const CARD_LOOK_THEMES: Readonly<Record<string, CardTheme>> = {
  frames: 'exact',
  faces: 'pictures',
};

/** Per-device preferences; they live in localStorage, not with the games (architecture "Persistence"). */
export interface Settings {
  /** Pack codes the player owns; drives the picker's "my collection" filter. */
  readonly ownedPacks: readonly string[];
  readonly cardLanguage: CardLanguage;
  /** Unset means "follow the browser language" until the player picks one. */
  readonly uiLanguage?: UiLanguage;
  readonly tableSkin: TableSkin;
  readonly tokenSet: TokenSet;
  readonly cardTheme: CardTheme;
  readonly enemyTokens: EnemyTokenFace;
  readonly chaosDraw: ChaosDraw;
  /**
   * How much the group relies on the helpers ("What the app tells you", MD.3g): the level a new
   * game or campaign starts with (`ScenarioStart.reliance`). A preference of the group, not part
   * of setting up a scenario; each game keeps its own level, which its game log changes.
   */
  readonly reliance: Reliance;
  readonly screen: ScreenMode;
  readonly pagesClose: PageClosing;
  readonly smallPages: SmallPages;
  readonly changesShown: ChangesShown;
  readonly storyText: StoryText;
  readonly investigatorPlace: InvestigatorPlace;
}

/** Defaults for a fresh device; a dark table because the app is used at a dim one. */
export const DEFAULT_SETTINGS: Settings = {
  ownedPacks: [],
  cardLanguage: 'en',
  tableSkin: 'deep',
  tokenSet: 'enamel',
  cardTheme: 'exact',
  enemyTokens: 'art',
  chaosDraw: 'app',
  reliance: DEFAULT_RELIANCE,
  screen: 'stayOn',
  pagesClose: 'never',
  smallPages: 'blockBoard',
  changesShown: 'pinned',
  storyText: 'name',
  investigatorPlace: 'fit',
};

/**
 * Where the settings live in localStorage; exported so the end-to-end tests can store a
 * collection before the page loads (`e2e/fixtures/settings.ts`).
 */
export const SETTINGS_STORAGE_KEY = 'arkham-companion.settings';

/** Saved beside the settings by every version that knows the `deep` table (`isFormerDefaultSkin`). */
const DEEP_TABLE_MARK = 'deepTable';

function oneOf<T extends string>(options: readonly T[], value: unknown): T | undefined {
  return options.find((option) => option === value);
}

/**
 * Whether the saved table skin is the night and brass table from before `deep` became the default.
 * Every save wrote the whole settings, so a device that never picked a table has it saved as well;
 * it opens on the new default once, and a night and brass table picked since carries
 * `DEEP_TABLE_MARK` and stays.
 */
function isFormerDefaultSkin(raw: Record<string, unknown>): boolean {
  return raw.tableSkin === 'nightAndBrass' && raw[DEEP_TABLE_MARK] !== true;
}

function parseSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null) return DEFAULT_SETTINGS;
  const raw = value as Record<string, unknown>;
  const uiLanguage = oneOf(UI_LANGUAGES, raw.uiLanguage);
  return {
    ownedPacks:
      Array.isArray(raw.ownedPacks) && raw.ownedPacks.every((code) => typeof code === 'string')
        ? raw.ownedPacks
        : DEFAULT_SETTINGS.ownedPacks,
    cardLanguage: oneOf(CARD_LANGUAGES, raw.cardLanguage) ?? DEFAULT_SETTINGS.cardLanguage,
    ...(uiLanguage && { uiLanguage }),
    // The light table used to be its own setting, by night or by day, saved beside a skin; it
    // goes on the next save, which no longer writes it.
    tableSkin:
      (raw.theme === 'light' ? 'parchment' : undefined) ??
      (isFormerDefaultSkin(raw) ? undefined : oneOf(TABLE_SKINS, raw.tableSkin)) ??
      DEFAULT_SETTINGS.tableSkin,
    tokenSet: oneOf(TOKEN_SETS, raw.tokenSet) ?? DEFAULT_SETTINGS.tokenSet,
    cardTheme:
      oneOf(CARD_THEMES, raw.cardTheme) ??
      (typeof raw.cardLook === 'string' ? CARD_LOOK_THEMES[raw.cardLook] : undefined) ??
      DEFAULT_SETTINGS.cardTheme,
    enemyTokens: oneOf(ENEMY_TOKEN_FACES, raw.enemyTokens) ?? DEFAULT_SETTINGS.enemyTokens,
    chaosDraw: oneOf(CHAOS_DRAWS, raw.chaosDraw) ?? DEFAULT_SETTINGS.chaosDraw,
    reliance: oneOf(RELIANCES, raw.reliance) ?? DEFAULT_SETTINGS.reliance,
    screen: oneOf(SCREEN_MODES, raw.screen) ?? DEFAULT_SETTINGS.screen,
    pagesClose: oneOf(PAGE_CLOSINGS, raw.pagesClose) ?? DEFAULT_SETTINGS.pagesClose,
    smallPages: oneOf(SMALL_PAGES, raw.smallPages) ?? DEFAULT_SETTINGS.smallPages,
    changesShown: oneOf(CHANGES_SHOWN, raw.changesShown) ?? DEFAULT_SETTINGS.changesShown,
    storyText: oneOf(STORY_TEXTS, raw.storyText) ?? DEFAULT_SETTINGS.storyText,
    investigatorPlace:
      oneOf(INVESTIGATOR_PLACES, raw.investigatorPlace) ?? DEFAULT_SETTINGS.investigatorPlace,
  };
}

/**
 * Reads the settings, field by field falling back to defaults. Storage can be missing or
 * throw (private mode, blocked cookies) and hold corrupt data after manual edits or old
 * versions, none of which may stop the app from starting.
 */
export function loadSettings(): Settings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    return stored === null ? DEFAULT_SETTINGS : parseSettings(JSON.parse(stored));
  } catch (error) {
    console.warn('Could not load settings; using the defaults.', error);
    return DEFAULT_SETTINGS;
  }
}

/** Persists the settings; failures are logged but not thrown because losing a preference beats crashing. */
export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...settings, [DEEP_TABLE_MARK]: true }),
    );
  } catch (error) {
    // Quota exceeded or storage unavailable: the in-memory settings still apply this session.
    console.warn('Could not save settings; they apply for this session only.', error);
  }
}
