import {
  afterSuccessfulExploration,
  atEndOfPhase,
  cardCode,
  cardDbWith,
  decisionId,
  discardFromHand,
  encounterSetCode,
  explorationDeck,
  fixed,
  move,
  not,
  placeDoomOnSelf,
  scenarioDeck,
  self,
  shuffleEncounterTopInto,
  takeDamageAndHorror,
  tokensOn,
  whenRevealed,
  youMustEither,
  type CardCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import {
  SHATTERED_LOCATIONS,
  searchForTheBrotherhood,
  shatteredAeonsCards,
} from '../shattered_aeons/cards';

/** ArkhamDB encounter set code of Return to Shattered Aeons' own set. */
export const RETURN_TO_SHATTERED_AEONS_SET = encounterSetCode('return_to_shattered_aeons');

/** ArkhamDB card codes of Return to Shattered Aeons' own cards. */
export const RETURN_TO_SHATTERED_AEONS_CODES = {
  scenarioCard: cardCode('53061'),
  greatHallOfCeleano: cardCode('53062'),
  buenosAires: cardCode('53063'),
  ultimaThule: cardCode('53064'),
  unknowablePast: cardCode('53065'),
} as const;

const codes = RETURN_TO_SHATTERED_AEONS_CODES;
const build = setBuilders(RETURN_TO_SHATTERED_AEONS_SET);

/** Ids of the choices Unknowable Past asks its drawer. */
export const UNKNOWABLE_PAST_DECISIONS = {
  either: decisionId('returnToShatteredAeons.unknowablePast'),
  symbols: decisionId('returnToShatteredAeons.unknowablePastSymbols'),
} as const;

const eitherKey = 'scenario.returnToShatteredAeons.unknowablePast';
const symbolsKey = 'scenario.returnToShatteredAeons.unknowablePastSymbols';

/**
 * Unknowable Past's "Reveal 4 chaos tokens. For each [skull], [cultist], [tablet], [elder_thing], or
 * [auto_fail] symbol revealed, take 1 damage and 1 horror." The tokens come out of the players' own
 * bag or the app's, as for Stone Altar, so the app asks how many of them were such symbols and deals
 * the damage and horror at once.
 */
const revealFourTokens = youMustEither(UNKNOWABLE_PAST_DECISIONS.symbols, `${symbolsKey}.prompt`, [
  { id: 'none', label: `${symbolsKey}.none`, effects: [] },
  ...([1, 2, 3, 4] as const).map((symbols) => ({
    id: `symbols${symbols}`,
    label: `${symbolsKey}.symbols${symbols}`,
    effects: [takeDamageAndHorror({ damage: symbols, horror: symbols })],
  })),
]);

/** Shattered Aeons' six [[Shattered]] locations and the set's two new ones, all set aside. */
export const RETURN_TO_SHATTERED_LOCATIONS: readonly CardCode[] = [
  ...SHATTERED_LOCATIONS,
  codes.buenosAires,
  codes.ultimaThule,
];

/** A new single-sided [[Shattered]] location, connected like Shattered Aeons' own. */
function shattered(options: {
  code: CardCode;
  name: string;
  shroud: number;
  clues: number;
  rules?: Pick<CardStats, 'abilities' | 'modifiers'>;
}): CardStats {
  return {
    ...build.location({
      code: options.code,
      name: options.name,
      singleSided: true,
      traits: ['Shattered'],
      shroud: options.shroud,
      cluesPerInvestigator: 0,
      symbol: 'double_slash',
      connectsTo: ['star'],
    }),
    ...options.rules,
    clues: fixed(options.clues),
  };
}

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures: Great Hall of Celeano connects like the other [[Otherworld]] locations (comma to
 * the Nexus' diamond), Buenos Aires and Ultima Thule like the other [[Shattered]] ones (double
 * slash to A Pocket in Time's star). The scenario card asks to be attached to the scenario
 * reference card as a reminder; the setup keeps it next to the agenda deck instead, as the board
 * has no place on the reference card, for its rule "Forced - After a successful exploration ends:
 * Shuffle the top card of the encounter deck into the exploration deck." Rules are printed values,
 * keywords, Buenos Aires' -2 shroud for each doom on it and its doom at the end of each mythos
 * phase. By hand, from the cards' details: Great Hall of Celeano's look at a deck's top card,
 * Ultima Thule's sealing of the elder sign token on itself (the engine seals tokens on
 * investigators only, #2435) and Unknowable Past's revelation.
 */
const returnToShatteredAeonsOwnCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to Shattered Aeons',
    set: RETURN_TO_SHATTERED_AEONS_SET,
    abilities: [afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))],
  }),
  {
    ...build.location({
      code: codes.greatHallOfCeleano,
      name: 'Great Hall of Celeano',
      singleSided: true,
      traits: ['Otherworld'],
      shroud: 3,
      cluesPerInvestigator: 0,
      symbol: 'comma',
      connectsTo: ['diamond'],
    }),
    clues: fixed(3),
  },
  shattered({
    code: codes.buenosAires,
    name: 'Buenos Aires',
    shroud: 5,
    clues: 3,
    rules: {
      abilities: [atEndOfPhase('mythos', placeDoomOnSelf(1))],
      modifiers: [{ value: 'shroud', of: 'self', by: { per: tokensOn(self(), 'doom'), by: -2 } }],
    },
  }),
  shattered({ code: codes.ultimaThule, name: 'Ultima Thule', shroud: 4, clues: 2 }),
  build.treachery({
    code: codes.unknowablePast,
    name: 'Unknowable Past',
    traits: ['Hex'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(UNKNOWABLE_PAST_DECISIONS.either, `${eitherKey}.prompt`, [
          { id: 'reveal', label: `${eitherKey}.reveal`, effects: [revealFourTokens] },
          {
            id: 'discard',
            label: `${eitherKey}.discard`,
            when: not({ kind: 'drawnFrom', deck: explorationDeck }),
            effects: [discardFromHand(1), move(self(), scenarioDeck(explorationDeck), 'shuffled')],
          },
        ]),
      ),
    ],
  }),
];

/** The set's own cards, for the ArkhamDB check. */
export { returnToShatteredAeonsOwnCardDefs as returnToShatteredAeonsCardDefs };

/**
 * Card data for Return to Shattered Aeons: Shattered Aeons' cards, the shared Return to sets, the
 * set's own cards and act 2 shuffling all eight Shattered locations into the exploration deck.
 * Put it in the `EngineContext` to play it.
 */
export const returnToShatteredAeonsCards: CardDb = cardDbWith(shatteredAeonsCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToShatteredAeonsOwnCardDefs,
  searchForTheBrotherhood(RETURN_TO_SHATTERED_LOCATIONS),
]);
