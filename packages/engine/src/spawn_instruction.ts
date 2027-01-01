import { stripTrailingDot } from '@arkham/util';
import type { EachInPlayRef, PickMeasure, RelativeCard } from './abilities/types';
import { trait } from './cards';
import type { TokenKind } from './state';

/**
 * Where an enemy's spawn instruction lets it spawn (Rules Reference, "Spawn"), read from the text
 * once when the card data loads (`cardDbFrom`): one alternative after the other, "Your House.
 * Otherwise, Rivertown." trying Rivertown only when Your House gives no location (`spawnPlan`).
 */
export type SpawnInstruction = readonly SpawnAlternative[];

/**
 * One alternative of a spawn instruction: "Engaged with prey", or the locations in play a
 * `Selector` picks among ("Any [[Arkham]] location", "Nearest empty location", a location's
 * name). The investigator who drew the enemy is "you", the one distances count from.
 */
export type SpawnAlternative =
  | { kind: 'engagedWithPrey' }
  | { kind: 'location'; select: SpawnSelector }
  /**
   * "If Yig is in play, spawn Pit Warden at Yig's location": the location of the enemy `name`
   * names while it is in play (at a location or engaged), otherwise nothing, so the next
   * alternative gets its turn.
   */
  | { kind: 'locationOfEnemy'; name: string }
  /**
   * "Place Pit Warden in the pursuit area" (The Depths of Yoth): out of play instead of spawning,
   * so it neither engages nor counts as spawned.
   */
  | { kind: 'pursuit' }
  /**
   * "Put a random set-aside location into play and spawn Eater of the Depths there": a location not
   * in play yet, picked by the game; without a set-aside one, no legal location.
   */
  | { kind: 'randomSetAsideLocation' }
  /**
   * "If there are no such locations in play, Temporal Devourer gains surge": without a location
   * the enemy is discarded all the same, and its drawer draws again.
   */
  | { kind: 'surge' };

/** A `Selector` among the locations in play. */
type SpawnSelector = Extract<RelativeCard, { ref: 'pick' }> & { among: EachInPlayRef };

/**
 * `detail`, the text after "Spawn –", as a `SpawnInstruction`:
 *
 * - "Engaged with prey".
 * - "Any empty location": no investigators and no enemies there; "Any location (empty, if able)"
 *   tries the empty ones first, then any.
 * - "Any empty location ([[Trait]], if able)": the empty ones with the trait first, then any empty.
 * - "Nearest / Farthest [empty] location", "Location nearest to / farthest from you".
 * - "Farthest [[Trait]] or [[Trait]] location" (or nearest): among the locations with any of them.
 * - "A. If there are no such locations in play, Temporal Devourer gains surge": A, otherwise surge.
 * - "Any [[Trait]] location", "Any empty [[Trait]] location", "Location with the most clues", "Any location connected to yours".
 * - "Nearest / Farthest location with at least 1 clue" (or more, or other tokens).
 * - "Location with the most [[Trait]] enemies": every location while none of them is in play.
 * - "A or B (whichever is nearest to you)".
 * - "Most breaches" / "Fewest breaches" (and clues or doom): the locations holding the most or the
 *   fewest of those tokens, none counting as fewest.
 * - "A (or B if there are no locations in play with breaches on them)": A among the locations
 *   holding at least one of those tokens, otherwise B (Lodge Enforcer).
 * - "If Yig is in play, spawn Pit Warden at Yig's location": that enemy's location.
 * - "Place Pit Warden in the pursuit area": into The Depths of Yoth's pursuit area.
 * - "Put a random set-aside location into play and spawn Eater of the Depths there".
 * - "Rearmost location": the one farthest left in its map's layout (Horror in High Gear's road
 *   runs from the rear on the left to the front on the right).
 * - Anything else names a location ("Cellar"); `spawnPlan` lets the players choose when no location
 *   in the game has that name, as the text is then no instruction the engine can read.
 */
export function parseSpawn(detail: string): SpawnInstruction {
  return detail.split(OTHERWISE).flatMap((alternative) => parseAlternative(alternative.trim()));
}

/** The tokens a spawn instruction counts, by the word it prints. */
const TOKENS_BY_WORD: Readonly<Record<string, TokenKind | undefined>> = {
  clue: 'clue',
  clues: 'clue',
  doom: 'doom',
  breaches: 'breach',
};
const MOST_OR_FEWEST = /^(most|fewest) (\w+)$/;

const OTHERWISE = /\.\s*otherwise,\s*/i;
const WHICHEVER_NEAREST = ' (whichever is nearest to you)';
const NEAREST = { measure: { kind: 'distance' }, extreme: 'fewest' } as const;
const FARTHEST = { measure: { kind: 'distance' }, extreme: 'most' } as const;
const MOST_CLUES = { measure: { kind: 'tokens', token: 'clue' }, extreme: 'most' } as const;
/** The leftmost column of the map's layout, where Horror in High Gear's road begins. */
const REARMOST = { measure: { kind: 'column' }, extreme: 'fewest' } as const;

/** The selectors behind the location instructions that name no location. */
const FILTERS: Readonly<Record<string, readonly SpawnAlternative[] | undefined>> = {
  'engaged with prey': [{ kind: 'engagedWithPrey' }],
  'any empty location': [locations({ empty: true })],
  'any location (empty, if able)': [locations({ empty: true }), locations({})],
  'nearest location': [locations({}, NEAREST)],
  'farthest location': [locations({}, FARTHEST)],
  'nearest empty location': [locations({ empty: true }, NEAREST)],
  'farthest empty location': [locations({ empty: true }, FARTHEST)],
  'location nearest to you': [locations({}, NEAREST)],
  'location farthest from you': [locations({}, FARTHEST)],
  'location with the most clues': [locations({}, MOST_CLUES)],
  'rearmost location': [locations({}, REARMOST)],
  'any location connected to yours': [locations({ connectedTo: { ref: 'windowLocation' } })],
};

const AT_ENEMYS_LOCATION = /^if (.+) is in play, spawn .+ at (.+)'s location$/i;
const ELSE_SURGE = /\.\s*if there are no such locations in play, .+ gains surge$/i;
/**
 * "Farthest [[Shattered]] or [[Extradimensional]] location": the extreme and its traits. The
 * brackets, which text fetched from ArkhamDB has lost, tell a trait from a location's name.
 */
const EXTREME_OF_TRAITS = /^(nearest|farthest) \[\[(.+)\]\] location$/i;
/** "Any empty location ([[Ancient]], if able)", with or without the trait's brackets. */
const EMPTY_PREFERRING_TRAIT = /^any empty location \((?:\[\[)?([^\][(),]+)(?:\]\])?, if able\)$/i;
const EXTREME_HOLDING = /^(nearest|farthest) location with at least (\d+) (\w+)$/;
const MOST_ENEMIES = /^location with the most (?:\[\[)?([^\][]+)(?:\]\])? enemies$/i;
const INTO_PURSUIT = /^place .+ in the pursuit area$/i;
const AT_RANDOM_SET_ASIDE = /^put a random set-aside location into play and spawn .+ there$/i;

function parseAlternative(text: string): readonly SpawnAlternative[] {
  const plain = stripTrailingDot(text);
  const lower = plain.toLowerCase().replace(/^the /, '');
  const filtered = FILTERS[lower];
  if (filtered !== undefined) return filtered;
  const elseSurge = ELSE_SURGE.exec(plain);
  if (elseSurge) return [...parseAlternative(plain.slice(0, elseSurge.index)), { kind: 'surge' }];
  const preferred = EMPTY_PREFERRING_TRAIT.exec(plain);
  if (preferred)
    return [locations({ empty: true, trait: trait(preferred[1]!) }), locations({ empty: true })];
  const extreme = EXTREME_OF_TRAITS.exec(plain);
  if (extreme)
    return [
      locations(
        { trait: extreme[2]!.split(']] or [[').map((each) => trait(each)) },
        extreme[1]!.toLowerCase() === 'nearest' ? NEAREST : FARTHEST,
      ),
    ];
  const holding = EXTREME_HOLDING.exec(lower);
  const token = holding && TOKENS_BY_WORD[holding[3]!];
  if (holding && token)
    return [
      locations(
        { holding: { token, min: Number(holding[2]) } },
        holding[1] === 'nearest' ? NEAREST : FARTHEST,
      ),
    ];
  const mostEnemies = MOST_ENEMIES.exec(plain);
  if (mostEnemies)
    return [
      locations(
        {},
        {
          measure: { kind: 'enemies', of: { trait: trait(mostEnemies[1]!) } },
          extreme: 'most',
        },
      ),
    ];
  const atEnemy = AT_ENEMYS_LOCATION.exec(plain);
  if (atEnemy && atEnemy[1] === atEnemy[2]) return [{ kind: 'locationOfEnemy', name: atEnemy[1]! }];
  if (INTO_PURSUIT.test(plain)) return [{ kind: 'pursuit' }];
  if (AT_RANDOM_SET_ASIDE.test(plain)) return [{ kind: 'randomSetAsideLocation' }];
  const unlessNoneHold = splitUnlessNoneHold(plain);
  const held = unlessNoneHold && TOKENS_BY_WORD[unlessNoneHold.tokens.toLowerCase()];
  if (unlessNoneHold && held)
    return [
      ...parseAlternative(unlessNoneHold.first).map((alternative) =>
        holdingSome(alternative, held),
      ),
      ...parseAlternative(unlessNoneHold.otherwise),
    ];
  const mostOrFewest = MOST_OR_FEWEST.exec(lower);
  const counted = mostOrFewest && TOKENS_BY_WORD[mostOrFewest[2]!];
  if (mostOrFewest && counted)
    return [
      locations(
        {},
        {
          measure: { kind: 'tokens', token: counted },
          extreme: mostOrFewest[1] === 'most' ? 'most' : 'fewest',
        },
      ),
    ];
  if (lower.endsWith(WHICHEVER_NEAREST)) {
    const names = plain.slice(0, -WHICHEVER_NEAREST.length).split(' or ');
    return [locations({ name: names }, NEAREST)];
  }
  const anyOf = lower.startsWith('any ') ? plain.slice('any '.length) : '';
  const empty = anyOf.toLowerCase().startsWith('empty ');
  const traitName = empty ? anyOf.slice('empty '.length) : anyOf;
  if (traitName.length > ' location'.length && lower.endsWith(' location'))
    return [
      locations({
        trait: trait(traitName.slice(0, -' location'.length)),
        ...(empty ? { empty } : {}),
      }),
    ];
  return [locations({ name: plain })];
}

const UNLESS_OPENS = ' (or ';
const UNLESS_NONE_IN_PLAY = ' if there are no locations in play with ';
const UNLESS_CLOSES = ' on them)';

/**
 * "A (or B if there are no locations in play with breaches on them)" split into A, B and the
 * tokens it names; undefined for any other text. Plain string searches, not a regular
 * expression, so a long card text can't make the match backtrack.
 */
function splitUnlessNoneHold(
  text: string,
): { first: string; otherwise: string; tokens: string } | undefined {
  const opens = text.indexOf(UNLESS_OPENS);
  if (opens < 0 || !text.endsWith(UNLESS_CLOSES)) return undefined;
  const inside = text.slice(opens + UNLESS_OPENS.length, -UNLESS_CLOSES.length);
  const condition = inside.lastIndexOf(UNLESS_NONE_IN_PLAY);
  if (condition < 0) return undefined;
  return {
    first: text.slice(0, opens),
    otherwise: inside.slice(0, condition),
    tokens: inside.slice(condition + UNLESS_NONE_IN_PLAY.length),
  };
}

/** `alternative` only among the locations holding at least one `token`. */
function holdingSome(alternative: SpawnAlternative, token: TokenKind): SpawnAlternative {
  if (alternative.kind !== 'location') return alternative;
  const { select } = alternative;
  return {
    ...alternative,
    select: { ...select, among: { ...select.among, holding: { token, min: 1 } } },
  };
}

/** The locations in play `filter` matches, with `best` only those that measure the most or fewest. */
function locations(
  filter: Omit<EachInPlayRef, 'ref' | 'typeCode'>,
  best?: { measure: PickMeasure; extreme: 'most' | 'fewest' },
): SpawnAlternative {
  return {
    kind: 'location',
    select: {
      ref: 'pick',
      among: { ref: 'eachInPlay', typeCode: 'location', ...filter },
      ...(best === undefined ? {} : { best }),
      chooser: 'you',
    },
  };
}
