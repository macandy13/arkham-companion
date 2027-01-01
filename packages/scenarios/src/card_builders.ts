import {
  cardCode,
  cardImagePath,
  fixed,
  perInvestigator,
  trait,
  withAdvance,
  type Ability,
  type AbilityCondition,
  type ActAdvanceRule,
  type OnAdvance,
  type AttackDiscard,
  type CardAction,
  type CardFilter,
  type TokenRule,
  type VengeanceInDisplayWhile,
  type CardCode,
  type Modifier,
  type GroupClueCost,
  type CardRestriction,
  type CardStats,
  type EncounterSetCode,
  type Keyword,
  type KeywordGrant,
  type CopyLimit,
  type DecisionId,
  type LocationSymbol,
  type ScaledValue,
  type SkillName,
  type Trait,
  type RevelationDoom,
  type RevelationTest,
  type RevelationWounds,
  type UsualPlaces,
} from '@arkham/engine';

/**
 * Builders for hand-entered scenario card data: each takes the printed
 * values of one card type, so a scenario's card list reads like the cards
 * and only names what is printed on them. Shared by every hand-entered
 * scenario through `setBuilders`, so the shape of `CardStats` they produce stays the same.
 */

/** Printed values of an agenda: its stage and doom threshold. */
export interface AgendaOptions {
  code: string;
  name: string;
  set: EncounterSetCode;
  /** The file type of its pictures on ArkhamDB; PNG by default. */
  pictures?: PictureFormat;
  stage: number;
  /**
   * Its doom threshold, a number or a scaled value ("6, +1 [per_investigator]", The Doom of
   * Eztli); a special agenda that is also the act (Brethren of Ash) prints none.
   */
  doom?: number | ScaledValue;
  /** Its reverse side (`whenAdvanced`). */
  abilities?: readonly Ability[];
  /** Its action abilities, such as `resignAction()`. */
  actions?: readonly CardAction[];
  /** Its constant modifiers while it is the current agenda ("Each enemy gets +1 fight"). */
  modifiers?: readonly Modifier[];
  /** Its constant "cannot" abilities while it is the current agenda. */
  restrictions?: readonly CardRestriction[];
  /** What it leaves in play or hands on as it advances (`OnAdvance`). */
  onAdvance?: OnAdvance;
  /** The vengeance points it gains in the victory display (Shattered Aeons), as on an act. */
  vengeance?: number;
  /**
   * The card its reverse side is printed as, where that is a card of its own (an enemy, a location,
   * a Bystander; `CardStats.reverseCard`): its back picture is that card's.
   */
  reverseCard?: string;
}

/** Card stats for a hand-entered agenda of `set`, with both printed sides. */
function agenda({
  code,
  name,
  set,
  stage,
  doom,
  abilities,
  actions,
  modifiers,
  restrictions,
  pictures,
  onAdvance,
  vengeance,
  reverseCard,
}: AgendaOptions): CardStats {
  return {
    ...singleCard(code, name, set, pictures),
    ...reverseSideOf(reverseCard, pictures),
    typeCode: 'agenda',
    stage: { number: stage },
    ...(doom === undefined ? {} : { doom: typeof doom === 'number' ? fixed(doom) : doom }),
    ...(abilities ? { abilities } : {}),
    ...(actions ? { actions } : {}),
    ...(modifiers ? { modifiers } : {}),
    ...(restrictions ? { restrictions } : {}),
    ...(onAdvance ? { onAdvance } : {}),
    ...(vengeance === undefined ? {} : { vengeance }),
  };
}

/**
 * An act's clue threshold, spent as a group: per investigator as most acts print it, or a fixed
 * number for one printed without the per-investigator icon.
 */
type ClueThreshold =
  | { cluesPerInvestigator?: number; clues?: never }
  | {
      cluesPerInvestigator?: never;
      /** "2" without the per-investigator icon (Finding a Way Inside): the same for any team. */
      clues: number;
    };

/**
 * Printed values of an act: its clue threshold (`ClueThreshold`), or the objective that replaces
 * it (`advance`); `withAdvance` adds what does it.
 */
export type ActOptions = ActPrintedValues &
  (
    | (ClueThreshold & {
        /**
         * The location whose investigators alone may spend the clues ("Only investigators in the
         * Guest Hall may spend the requisite number of clues, as a group", Mysterious Gateway);
         * every card a location is printed as, when the game may hold either (Templo Mayor).
         */
        spentAt?: CardCode | readonly CardCode[];
        /**
         * "When the investigators have collected the requisite number of clues, they must
         * immediately spend them and advance" (In the Clutches of Chaos's acts 1).
         */
        atOnce?: true;
        /**
         * What else the objective asks of the table before the clues may be spent ("There must be
         * no clues remaining on the Black Cave in order to advance this act", The Cave of Darkness).
         */
        onlyIf?: AbilityCondition;
        advance?: never;
      })
    | {
        cluesPerInvestigator?: never;
        clues?: never;
        spentAt?: never;
        atOnce?: never;
        onlyIf?: never;
        /** An objective that advances it instead of a clue threshold (The Barrier, Disrupting the Ritual). */
        advance: Exclude<ActAdvanceRule, { kind: 'spendClues' }>;
      }
  );

/** What every act prints, whichever way it advances (`ActOptions`). */
interface ActPrintedValues {
  code: string;
  name: string;
  set: EncounterSetCode;
  /** The file type of its pictures on ArkhamDB; PNG by default. */
  pictures?: PictureFormat;
  stage: number;
  /** Its reverse side (`whenAdvanced`) and its other objectives. */
  abilities?: readonly Ability[];
  /** Its action abilities, such as Uncovering the Conspiracy's draw from the Cultist deck. */
  actions?: readonly CardAction[];
  /**
   * The vengeance points it gains in the victory display ("place this act in the victory display.
   * It gains Vengeance 1", The Doom of Eztli's act 1). Vengeance only counts there, so the act can
   * carry it all along.
   */
  vengeance?: number;
  /**
   * The card its reverse side is printed as, where that is a card of its own (an enemy, a location,
   * a Bystander; `CardStats.reverseCard`): its back picture is that card's.
   */
  reverseCard?: string;
}

/** Card stats for a hand-entered act of `set`, with both printed sides. */
function act({
  code,
  name,
  set,
  stage,
  cluesPerInvestigator,
  clues,
  spentAt,
  atOnce,
  onlyIf,
  advance,
  abilities,
  actions,
  pictures,
  vengeance,
  reverseCard,
}: ActOptions): CardStats {
  const threshold =
    clues === undefined
      ? cluesPerInvestigator === undefined
        ? undefined
        : perInvestigator(cluesPerInvestigator)
      : fixed(clues);
  const rule: ActAdvanceRule | undefined =
    advance ??
    (threshold === undefined
      ? undefined
      : {
          kind: 'spendClues',
          clues: threshold,
          ...(spentAt === undefined ? {} : { location: spentAt }),
          ...(atOnce && { atOnce }),
          ...(onlyIf && { onlyIf }),
        });
  return withAdvance({
    ...singleCard(code, name, set, pictures),
    ...reverseSideOf(reverseCard, pictures),
    typeCode: 'act',
    stage: { number: stage },
    ...(abilities ? { abilities } : {}),
    ...(actions ? { actions } : {}),
    ...(rule ? { advance: rule } : {}),
    ...(vengeance === undefined ? {} : { vengeance }),
  });
}

/**
 * The reverse side of an agenda or act printed as the card `code` of its own: that card, and its
 * picture as the back's in place of `<code>b`, which ArkhamDB doesn't have for such a card.
 */
function reverseSideOf(
  code: string | undefined,
  pictures: PictureFormat = 'png',
): Pick<CardStats, 'reverseCard' | 'backImageSrc'> {
  if (code === undefined) return {};
  return {
    reverseCard: cardCode(code),
    backImageSrc: cardImagePath(`/bundles/cards/${code}.${pictures}`),
  };
}

/** Printed values of a location whose clues scale per investigator. */
export interface LocationOptions {
  code: string;
  name: string;
  /** The name its unrevealed side prints, where that differs from `name` ("Hole in the Wall"). */
  unrevealedName?: string;
  set: EncounterSetCode;
  /** The file type of its pictures on ArkhamDB; PNG by default. */
  pictures?: PictureFormat;
  /**
   * A location with no unrevealed side of its own (The Forgotten Age's exploration deck): it has
   * only its front picture and is put into play revealed.
   */
  singleSided?: true;
  shroud: number;
  cluesPerInvestigator: number;
  /** The skill it is investigated with instead of intellect (the Arkham Woods' Old House). */
  investigatedWith?: SkillName;
  /** Printed traits such as Arkham or Central; none by default. */
  traits?: readonly string[];
  victory?: number;
  /** Its vengeance points (The Forgotten Age), counted for Yig's Fury in the victory display. */
  vengeance?: number;
  /** When it counts as in the victory display for vengeance (Underground Ruins, Hall of Heresy). */
  vengeanceInDisplayWhile?: VengeanceInDisplayWhile;
  /** Its explorer moves to it only once its own ability says so (Snake Pit, `finishExploration`). */
  explorerMovesLater?: true;
  abilities?: Ability[];
  /** Its action abilities, such as `resignAction()`. */
  actions?: readonly CardAction[];
  /** The connection symbol in its upper left corner; left out where nobody has entered it yet. */
  symbol?: LocationSymbol;
  /** The symbol its unrevealed side prints, where that differs from `symbol`. */
  unrevealedSymbol?: LocationSymbol;
  /** The connection symbols at the foot of its revealed side, read from the card's picture. */
  connectsTo?: readonly LocationSymbol[];
  /** The connection symbols its unrevealed side prints, where they differ from `connectsTo`. */
  unrevealedConnectsTo?: readonly LocationSymbol[];
  /** Its "cannot" abilities (the Parlor's barrier on its unrevealed side). */
  restrictions?: readonly CardRestriction[];
  /** Its constant modifiers once revealed (Waterfront District's additional action to investigate it). */
  modifiers?: readonly Modifier[];
  /** The clues the investigators spend as a group to enter it while unrevealed (Underground Cistern). */
  enterCost?: GroupClueCost;
  costWhileHere?: CardStats['costWhileHere'];
  findsTwoWhile?: CardStats['findsTwoWhile'];
  /** The enemies that spawn here instead of at their normal location (Your House, the Ghoul Priest). */
  spawnsHere?: CardFilter;
  /** How tests here change their chaos tokens (Lakeside's additional token, `CardStats.tokenRule`). */
  tokenRule?: TokenRule;
  /** The test to move out of it, whose fail cancels the move (Arkham Woods, Twisting Paths). */
  leaveTest?: CardStats['leaveTest'];
}

/** Card stats for a hand-entered location of `set`, with both printed sides. */
function location({
  code,
  name,
  unrevealedName,
  set,
  shroud,
  cluesPerInvestigator,
  investigatedWith,
  traits = [],
  victory,
  vengeance,
  vengeanceInDisplayWhile,
  explorerMovesLater,
  abilities,
  actions,
  symbol,
  unrevealedSymbol,
  connectsTo,
  unrevealedConnectsTo,
  restrictions,
  modifiers,
  enterCost,
  costWhileHere,
  findsTwoWhile,
  spawnsHere,
  tokenRule,
  leaveTest,
  pictures,
  singleSided,
}: LocationOptions): CardStats {
  return {
    ...singleCard(code, name, set, pictures, singleSided ? 'front' : 'both'),
    ...(unrevealedName === undefined ? {} : { unrevealedName }),
    typeCode: 'location',
    traits: traitsOf(traits),
    shroud,
    clues: perInvestigator(cluesPerInvestigator),
    ...(investigatedWith === undefined ? {} : { investigatedWith }),
    ...(victory === undefined ? {} : { victory }),
    ...(vengeance === undefined ? {} : { vengeance }),
    ...(vengeanceInDisplayWhile === undefined ? {} : { vengeanceInDisplayWhile }),
    ...(explorerMovesLater === undefined ? {} : { explorerMovesLater }),
    ...(singleSided === undefined ? {} : { singleSided }),
    ...(abilities === undefined ? {} : { abilities }),
    ...(actions === undefined ? {} : { actions }),
    ...(symbol === undefined ? {} : { symbol }),
    ...(unrevealedSymbol === undefined ? {} : { unrevealedSymbol }),
    ...(connectsTo === undefined ? {} : { connectsTo }),
    ...(unrevealedConnectsTo === undefined ? {} : { unrevealedConnectsTo }),
    ...(restrictions === undefined ? {} : { restrictions }),
    ...(modifiers === undefined ? {} : { modifiers }),
    ...(enterCost === undefined ? {} : { enterCost }),
    ...(costWhileHere === undefined ? {} : { costWhileHere }),
    ...(findsTwoWhile === undefined ? {} : { findsTwoWhile }),
    ...(spawnsHere === undefined ? {} : { spawnsHere }),
    ...(tokenRule === undefined ? {} : { tokenRule }),
    ...(leaveTest === undefined ? {} : { leaveTest }),
  };
}

/** Printed values of an enemy; `quantity` defaults to 1. */
export interface EnemyOptions {
  code: string;
  name: string;
  set: EncounterSetCode;
  /** The file type of its pictures on ArkhamDB; PNG by default. */
  pictures?: PictureFormat;
  traits: readonly string[];
  /** Absent for an enemy that prints none, immune to investigator actions (Azathoth). */
  fight?: number;
  /** Absent for an enemy that prints none, immune to investigator actions (Azathoth). */
  evade?: number;
  /** Absent for an enemy that prints none and "cannot be defeated" (The Winged Serpent). */
  health?: ScaledValue;
  damage: number;
  horror: number;
  victory?: number;
  /** Its vengeance points (The Forgotten Age), counted for Yig's Fury in the victory display. */
  vengeance?: number;
  /** A unique enemy (✷), such as the cultists of The Midnight Masks. */
  unique?: true;
  quantity?: number;
  keywords?: readonly Keyword[];
  /** Its forced abilities ("Wolf-Man" Drew's heal). */
  abilities?: readonly Ability[];
  /** Its action abilities, such as a Parley. */
  actions?: readonly CardAction[];
  /** Its "cannot" abilities (The Masked Hunter: who is engaged with it can't discover or spend clues). */
  restrictions?: readonly CardRestriction[];
  /** Its constant modifiers (Whippoorwill's -1 to each skill of each investigator at its location). */
  modifiers?: readonly Modifier[];
  /** The keywords it gives other cards or takes from them (Yig's alert and retaliate for the other Serpents at its location). */
  keywordGrants?: readonly KeywordGrant[];
  /** How tests against it change their chaos tokens (Hunting Nightgaunt's doubled negative modifiers, `CardStats.tokenRule`). */
  tokenRule?: TokenRule;
  /** What its attack makes you discard at random, and its bonus if you cannot (Yithian Observer). */
  attackDiscard?: AttackDiscard;
  /** "Can retaliate while exhausted" (Harbinger of Valusia, `CardStats.retaliatesWhileExhausted`). */
  retaliatesWhileExhausted?: true;
  /** "Treat Lodge Enforcer's location as if its printed text box were blank (except for Traits)" (`CardStats.blanksLocation`). */
  blanksLocation?: CardStats['blanksLocation'];
}

/** Card stats for a hand-entered enemy, with its front picture (its back is the encounter back). */
function enemy({
  code,
  set,
  traits,
  quantity = 1,
  victory,
  abilities,
  actions,
  pictures,
  ...stats
}: EnemyOptions): CardStats {
  return {
    ...stats,
    code: cardCode(code),
    typeCode: 'enemy',
    ...picturesOf(code, 'front', pictures),
    traits: traitsOf(traits),
    encounterCode: set,
    quantity,
    ...(victory === undefined ? {} : { victory }),
    ...(abilities ? { abilities } : {}),
    ...(actions ? { actions } : {}),
  };
}

/** Identity of a treachery and its number of copies. */
export interface TreacheryOptions {
  code: string;
  name: string;
  set: EncounterSetCode;
  /** The file type of its pictures on ArkhamDB; PNG by default. */
  pictures?: PictureFormat;
  traits: readonly string[];
  quantity: number;
  /** Its vengeance points (Ancestral Fear), counted once it is in the victory display. */
  vengeance?: number;
  /**
   * Its Victory X, as on Night Beyond Void (Victory 0): drawn, it goes to the victory display once
   * its revelation is done (`goesToVictoryDisplay`).
   */
  victory?: number;
  /** Keywords such as peril (Hunting Shadow). */
  keywords?: readonly Keyword[];
  /** Its revelation and forced abilities (Frozen in Fear's end-of-turn test). */
  abilities?: readonly Ability[];
  /** "Limit 1 per location / investigator" (Obscuring Fog, attached to the drawer's location). */
  limit?: CopyLimit;
  /** Set for a weakness of the set (Poisoned, `CardStats.weakness`): when discarded, it leaves the game instead of going to the encounter discard. */
  weakness?: true;
  /** Its constant abilities (Obscuring Fog's +2 shroud on its location, Frozen in Fear's action cost). */
  modifiers?: readonly Modifier[];
  /** Its action abilities, offered while it is in a threat area (Dreams of R'lyeh). */
  actions?: readonly CardAction[];
  /** Its "cannot" abilities (Locked Door: its location cannot be investigated). */
  restrictions?: readonly CardRestriction[];
  /** Keywords it gives other cards (Mask of Umôrdhoth: its enemy gains aloof or retaliate). */
  keywordGrants?: readonly KeywordGrant[];
  /** "Treat the attached location as if its printed text box were blank (except for Traits)" (Primordial Gateway, `CardStats.blanksLocation`). */
  blanksLocation?: CardStats['blanksLocation'];
  /** Its forced abilities on tokens that would be placed (Psychopomp's Song, `CardStats.tokenReplacements`). */
  tokenReplacements?: CardStats['tokenReplacements'];
  /** "Treat all damage as direct damage and all horror as direct horror" (Light of Aforgomon, `CardStats.makesWoundsDirect`). */
  makesWoundsDirect?: true;
  /** "If there are no clues on attached location: Discard [it]" (Nobody's Home, `CardStats.discardedIf`). */
  discardedIf?: CardStats['discardedIf'];
  /** "As an additional cost to move into or out of attached location, test …" (Arcane Barrier, `CardStats.moveCostTest`). */
  moveCostTest?: CardStats['moveCostTest'];
  /**
   * Set for a treachery whose text the game doesn't run yet (`CardStats.byHand`): drawn, it waits
   * for the players to do it by hand. Dropped once its abilities are written.
   */
  byHand?: true;
  /**
   * With `byHand`: where its text puts it (`CardStats.usualPlaces`), each place read from the
   * printed text and held to ArkhamDB's (`arkhamdb_check.test.ts`).
   */
  usualPlaces?: UsualPlaces;
  /**
   * With `byHand`: the skill tests its revelation asks for (`CardStats.revelationTests`), read
   * from the printed text and held to ArkhamDB's (`arkhamdb_check.test.ts`); empty when it tests
   * nothing.
   */
  revelationTests?: readonly RevelationTest[];
  /**
   * With `byHand`: the damage and horror its revelation deals (`CardStats.revelationWounds`), read
   * from the printed text and held to ArkhamDB's; empty when it deals none.
   */
  revelationWounds?: readonly RevelationWounds[];
  /**
   * With `byHand`: the doom its revelation places on the agenda or the drawer's location
   * (`CardStats.revelationDoom`), read from the printed text and held to ArkhamDB's; empty when none.
   */
  revelationDoom?: readonly RevelationDoom[];
}

/** Card stats for a hand-entered treachery, with its front picture. */
function treachery({
  code,
  name,
  set,
  traits,
  quantity,
  vengeance,
  victory,
  keywords,
  abilities,
  limit,
  weakness,
  modifiers,
  actions,
  restrictions,
  keywordGrants,
  blanksLocation,
  tokenReplacements,
  makesWoundsDirect,
  discardedIf,
  moveCostTest,
  byHand,
  usualPlaces,
  revelationTests,
  revelationWounds,
  revelationDoom,
  pictures,
}: TreacheryOptions): CardStats {
  return {
    code: cardCode(code),
    name,
    typeCode: 'treachery',
    ...picturesOf(code, 'front', pictures),
    traits: traitsOf(traits),
    encounterCode: set,
    quantity,
    ...(vengeance === undefined ? {} : { vengeance }),
    ...(victory === undefined ? {} : { victory }),
    ...(keywords ? { keywords } : {}),
    ...(abilities ? { abilities } : {}),
    ...(limit ? { limit } : {}),
    ...(weakness ? { weakness } : {}),
    ...(modifiers ? { modifiers } : {}),
    ...(actions ? { actions } : {}),
    ...(restrictions ? { restrictions } : {}),
    ...(keywordGrants ? { keywordGrants } : {}),
    ...(blanksLocation ? { blanksLocation } : {}),
    ...(tokenReplacements ? { tokenReplacements } : {}),
    ...(makesWoundsDirect ? { makesWoundsDirect } : {}),
    ...(discardedIf ? { discardedIf } : {}),
    ...(moveCostTest ? { moveCostTest } : {}),
    ...(byHand ? { byHand } : {}),
    ...(usualPlaces ? { usualPlaces } : {}),
    ...(revelationTests ? { revelationTests } : {}),
    ...(revelationWounds ? { revelationWounds } : {}),
    ...(revelationDoom ? { revelationDoom } : {}),
  };
}

/** The printed values of a Return to scenario card, whose rules for the scenario's duration the game runs. */
export interface ScenarioCardOptions {
  code: string;
  name: string;
  set: EncounterSetCode;
  /** The file type of its pictures on ArkhamDB; PNG by default. */
  pictures?: PictureFormat;
  /**
   * The rules it adds "for the duration of this scenario" (Return to The Untamed Wilds' forced
   * shuffle after a successful exploration), which fire while the setup keeps it next to the
   * agenda deck. The card asks to be attached to the scenario reference card as a reminder; the
   * board has no place on the reference card, so the agenda deck stands in for it.
   */
  abilities: readonly Ability[];
}

/**
 * A Return to scenario card (`typeCode` 'scenario'): its setup exceptions on the front are the
 * scenario's setup steps, its rules on the back are `abilities`.
 */
export function scenarioCard({
  code,
  name,
  set,
  pictures,
  abilities,
}: ScenarioCardOptions): CardStats {
  return { ...singleCard(code, name, set, pictures), typeCode: 'scenario', abilities };
}

/**
 * A single-copy, trait-less card of a scenario's own encounter set, with both printed sides
 * unless it has only its `front`.
 */
function singleCard(
  code: string,
  name: string,
  set: EncounterSetCode,
  pictures?: PictureFormat,
  sides: 'front' | 'both' = 'both',
): Omit<CardStats, 'typeCode'> {
  return {
    code: cardCode(code),
    name,
    traits: [],
    encounterCode: set,
    quantity: 1,
    ...picturesOf(code, sides, pictures),
  };
}

/**
 * The file type of a pack's pictures on ArkhamDB: the Core Set's are PNGs, the Core Set (2026)'s
 * JPEGs; any other file name answers with an error page.
 */
export type PictureFormat = 'png' | 'jpg';

/**
 * Where the pictures of card `code` are on ArkhamDB: its front, and its back when the card has
 * `both` printed sides of its own (agendas, acts, locations; an encounter card's back is the
 * shared encounter back). The app loads them on the player's device; they are never bundled.
 */
export function picturesOf(
  code: string,
  sides: 'front' | 'both',
  format: PictureFormat = 'png',
): Pick<CardStats, 'imageSrc' | 'backImageSrc'> {
  return {
    imageSrc: cardImagePath(`/bundles/cards/${code}.${format}`),
    ...(sides === 'both'
      ? { backImageSrc: cardImagePath(`/bundles/cards/${code}b.${format}`) }
      : {}),
  };
}

function traitsOf(names: readonly string[]): Trait[] {
  return names.map(trait);
}

/** The `prey` keyword with its printed instruction. */
export function prey(detail: string): Keyword {
  return { name: 'prey', detail };
}

/** The `spawn` keyword with the location it names. */
export function spawn(detail: string): Keyword {
  return { name: 'spawn', detail };
}

/** `T` with its encounter set and picture format optional, case by case for a union. */
type WithSetDefaults<T> = T extends { set: EncounterSetCode }
  ? Omit<T, 'set' | 'pictures'> & { set?: EncounterSetCode; pictures?: PictureFormat }
  : never;

/**
 * The card builders for a scenario's own encounter `set`, whose pictures ArkhamDB has as
 * `pictures` (PNG when not given): each card takes the set and picture format unless it names others, so a card list
 * gives only what is printed on its cards (a card of a shared set names that `set`).
 */
export function setBuilders(set: EncounterSetCode, pictures?: PictureFormat) {
  const defaults = pictures === undefined ? { set } : { set, pictures };
  return {
    agenda: (options: WithSetDefaults<AgendaOptions>) => agenda({ ...defaults, ...options }),
    act: (options: WithSetDefaults<ActOptions>) => act({ ...defaults, ...options }),
    location: (options: WithSetDefaults<LocationOptions>) => location({ ...defaults, ...options }),
    enemy: (options: WithSetDefaults<EnemyOptions>) => enemy({ ...defaults, ...options }),
    treachery: (options: WithSetDefaults<TreacheryOptions>) =>
      treachery({ ...defaults, ...options }),
  };
}

/**
 * The translation key under which a scenario decision's texts live: `scenario.<decision id>`, so
 * a decision named `queenOfAsh.ashenRebirth` keeps its prompt and options under
 * `scenario.queenOfAsh.ashenRebirth.*` without spelling the name twice.
 */
export function decisionTextKey(id: DecisionId): string {
  return `scenario.${id}`;
}

/**
 * One code per printed copy of each card of `set` among `cards`, for a setup step that takes
 * every copy of a set by code ("set the Flying Terrors encounter set aside").
 */
export function copiesInSet(cards: readonly CardStats[], set: EncounterSetCode): CardCode[] {
  return cards
    .filter((card) => card.encounterCode === set)
    .flatMap((card) => Array<CardCode>(card.quantity ?? 1).fill(card.code));
}
