import { keyWord } from '../tokens/keyName';
import type { TFunction } from 'i18next';
import { assertNever, sum, unique } from '@arkham/util';
import {
  isKeyColour,
  resolveAmount,
  scenario,
  type CardCode,
  type CampaignLog,
  type SetupStep,
  type StoryCondition,
  type StoryRead,
} from '@arkham/engine';
import { scenarioCardName } from '../scenarios/scenarioCatalog';
import { flagNoteKey } from './CampaignSheets';

/** A story read of the next scenario's setup in the players' words, for the setup preview. */
export interface StoryReadLine {
  /** What the log says, such as "The Ghoul Priest is still out there." */
  readonly entry: string;
  /** What the setup does for it, such as "The Ghoul Priest is shuffled into the encounter deck". */
  readonly effects: readonly string[];
}

/**
 * The lines of the setup preview's "From the campaign log" (MC1.6d2): each read of `reads` that
 * changes the setup in a way the players see, with the log's words for its entry and the setup's
 * words for its steps. A read that takes no step, or only steps the players need no word on
 * (the map, the encounter deck), is left out, as is a flag side the log page shows no note for.
 * `storyKey` is the campaign's `CampaignEntry.storyKey`.
 */
export function storyReadLines(
  t: TFunction,
  exists: (key: string) => boolean,
  storyKey: string,
  log: CampaignLog,
  reads: readonly StoryRead[],
): StoryReadLine[] {
  return reads.flatMap((read) => {
    const effects = read.steps.flatMap((step) => stepWords(t, log, step));
    const entry = entryWords(t, exists, storyKey, read.condition, read.holds);
    return effects.length > 0 && entry !== undefined ? [{ entry, effects }] : [];
  });
}

function entryWords(
  t: TFunction,
  exists: (key: string) => boolean,
  storyKey: string,
  condition: StoryCondition,
  holds: boolean,
): string | undefined {
  switch (condition.kind) {
    case 'flag': {
      const key = flagNoteKey(storyKey, condition.key, holds === condition.value);
      return exists(key) ? t(key) : undefined;
    }
    case 'atLeastNames':
      return t(`nextScenario.atLeastNames.${holds ? 'yes' : 'no'}`, {
        count: condition.count,
        heading: t(`${storyKey}.${condition.key}`),
      });
    case 'atLeastCount':
      return t(`nextScenario.atLeastCount.${holds ? 'yes' : 'no'}`, {
        count: condition.count,
        heading: t(`${storyKey}.${condition.key}`),
      });
    case 'listsName':
      return t(`nextScenario.listsName.${holds ? 'yes' : 'no'}`, {
        name: condition.name,
        heading: t(`${storyKey}.${condition.key}`),
      });
    default:
      return assertNever(condition);
  }
}

/** A setup step in the players' words, or none for steps they need no word on. */
function stepWords(t: TFunction, log: CampaignLog, step: SetupStep): string[] {
  switch (step.kind) {
    case 'moveInvestigators':
      // A map cell holds a location drawn at random, which the preview can't name yet.
      return typeof step.to === 'string'
        ? [t('nextScenario.steps.start', { location: scenarioCardName(step.to) })]
        : [];
    case 'shuffleIntoEncounterDeck':
      return [
        t('nextScenario.steps.shuffleIn', {
          cards: cardNames(step.codes),
          count: step.codes.length,
        }),
      ];
    case 'setAside':
      return [
        t(step.inPursuit ? 'nextScenario.steps.inPursuit' : 'nextScenario.steps.setAside', {
          cards: cardNames(step.codes),
          count: step.codes.length,
        }),
      ];
    case 'removeFromGame':
      return [
        t('nextScenario.steps.removedFromGame', {
          cards: cardNames(step.codes),
          count: step.codes.length,
        }),
      ];
    case 'victoryDisplay': {
      const codes = scenario.victoryDisplayCodes(step, log.story, scenarioCardName);
      if (codes.length === 0) return [];
      return [
        t('nextScenario.steps.victoryDisplay', { cards: cardNames(codes), count: codes.length }),
      ];
    }
    case 'placeTokens':
      return [
        t(`nextScenario.steps.tokens.${step.token}`, {
          count: resolveAmount(
            scenario.tokensPlaced(step.amount, log.story),
            log.investigators.length,
          ),
          card: scenarioCardName(step.target),
        }),
      ];
    case 'flood':
      return [
        t(`nextScenario.steps.flooded_${step.level}`, {
          cards: cardNames(step.codes),
          count: step.codes.length,
        }),
      ];
    case 'placeBarriers':
      return [
        t('nextScenario.steps.barriers', {
          count: sum(step.barriers.map(({ count }) => count)),
        }),
      ];
    case 'spawn':
      // As for `moveInvestigators`: a map cell's location is drawn at random, so it goes unnamed.
      return typeof step.at === 'string'
        ? [
            t('nextScenario.steps.spawn', {
              card: scenarioCardName(step.code),
              location: scenarioCardName(step.at),
            }),
          ]
        : [];
    case 'removeChaosTokens':
      return [
        t('nextScenario.steps.chaosTokensRemoved', {
          tokens: step.tokens.map((token) => t(`chaosToken.${token}`)).join(', '),
        }),
      ];
    case 'addChaosTokens':
      return [
        t('nextScenario.steps.chaosTokens', {
          tokens: scenario
            .chaosTokensAdded(step, log.difficulty)
            .map((token) => t(`chaosToken.${token}`))
            .join(', '),
        }),
      ];
    case 'investigatorsStartWith':
      return [
        t('nextScenario.steps.startClues', {
          count: resolveAmount(step.clues, log.investigators.length),
        }),
      ];
    case 'spawnAtRandom': {
      const named = step.at.filter((at): at is CardCode => typeof at === 'string');
      // A map cell's location is drawn at random, as for `spawn`: naming only the other places
      // would tell the players the wrong ones.
      if (named.length < step.at.length) return [];
      return [
        t('nextScenario.steps.spawnAtRandom', {
          count: resolveAmount(step.count, log.investigators.length),
          cards: cardNames(unique(step.codes)),
          locations: cardNames(named),
        }),
      ];
    }
    case 'setAsideKeys': {
      const keys = step.keys.map((key) => keyWord(key, t)).join(', ');
      if (step.faceDown) return [t('nextScenario.steps.keysSetAsideFaceDown', { keys })];
      if (step.takenByChoice)
        return [t('nextScenario.steps.keysTakenByChoice', { keys, count: step.keys.length })];
      return step.keys.every(isKeyColour)
        ? [t('nextScenario.steps.colouredKeysSetAside', { keys })]
        : [t('nextScenario.steps.keysSetAside', { keys })];
    }
    case 'byHand':
      return [t(step.textKey)];
    // Nested branches have reads of their own; the rest build the table the players set up
    // the same in every campaign, so the preview needs no word on them.
    case 'when':
    case 'choose':
    case 'oneAtRandom':
    case 'addMap':
    case 'buildEncounterDeck':
    case 'scenarioDeck':
    case 'shuffle':
    case 'replaceDeckCard':
    case 'dealBeneath':
    case 'dealInFront':
    case 'nextToDeck':
    case 'attach':
    case 'record':
    case 'startCounter':
      return [];
    default:
      return assertNever(step);
  }
}

function cardNames(codes: readonly CardCode[]): string {
  return codes.map(scenarioCardName).join(', ');
}
