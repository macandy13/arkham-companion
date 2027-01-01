import { weaknessTraits, type PlayerCardCommand } from '@arkham/engine';
import { assertNever, romanNumeral } from '@arkham/util';
import type { TFunction } from 'i18next';
import { cardTypeList } from '../catalog/card_type_list';
import type { TableTask } from '../screens/TaskRows';

/** How the app words a command it left to the players (`PlayerCardCommand`). */
interface PlayerCardTexts {
  /** What the job is about, for its icon on the "At the table" page. */
  readonly kind: TableTask['kind'];
  /** What to do, told to the investigator: "Choose and discard 1 asset you control". */
  readonly job: string;
  /** What `investigator` does, for the game log: "Roland Banks discards an asset". */
  readonly line: string;
}

/**
 * The job on the "At the table" page (`TableTaskGroups`) and the game log line of `command`, which
 * `investigator` (their shown name) carries out with their own cards. One place for both, so a new
 * command gets them together.
 */
export function playerCardTexts(
  t: TFunction,
  investigator: string,
  command: PlayerCardCommand,
): PlayerCardTexts {
  switch (command.type) {
    case 'DrawCards':
      return {
        kind: 'draw',
        job: t('skipped.deferred.draw', { count: command.amount }),
        line: t('log.playerCards.draw', { investigator, count: command.amount }),
      };
    case 'DiscardFromHand': {
      const key = command.atRandom ? 'discardAtRandom' : 'discard';
      return {
        kind: 'discard',
        job: t(`skipped.deferred.${key}`, { count: command.amount }),
        line: t(`log.playerCards.${key}`, { investigator, count: command.amount }),
      };
    }
    case 'DiscardHandDownTo':
      return command.keep === 'testedSkillValue'
        ? {
            kind: 'discard',
            job: t('skipped.deferred.discardHandDownToSkillValue'),
            line: t('log.playerCards.discardHandDownToSkillValue', { investigator }),
          }
        : {
            kind: 'discard',
            job: t('skipped.deferred.discardHandDownTo', { count: command.keep }),
            line: t('log.playerCards.discardHandDownTo', { investigator, count: command.keep }),
          };
    case 'DiscardHandWorth':
      return {
        kind: 'discard',
        job: t(`skipped.deferred.discardHandWorth.${command.of}`, { total: command.atLeast }),
        line: t(`log.playerCards.discardHandWorth.${command.of}`, {
          investigator,
          total: command.atLeast,
        }),
      };
    case 'DiscardEachCardOfType': {
      const cards = cardTypeList(t, command.types);
      return {
        kind: 'discard',
        job: t('skipped.deferred.discardEachOfType', { cards }),
        line: t('log.playerCards.discardEachOfType', { investigator, cards }),
      };
    }
    case 'DiscardEachNonWeakness':
      return {
        kind: 'discard',
        job: t('skipped.deferred.discardEachNonWeakness'),
        line: t('log.playerCards.discardEachNonWeakness', { investigator }),
      };
    case 'DiscardAndRedraw':
      return {
        kind: 'draw',
        job: t('skipped.deferred.discardAndRedraw', { count: command.extra }),
        line: t('log.playerCards.discardAndRedraw', { investigator, count: command.extra }),
      };
    case 'DrawHandUpTo':
      return {
        kind: 'draw',
        job: t('skipped.deferred.drawHandUpTo', { count: command.cards }),
        line: t('log.playerCards.drawHandUpTo', { investigator, count: command.cards }),
      };
    case 'DiscardFromDeck': {
      const key = command.removedFromGame === true ? 'removeFromDeck' : 'discardFromDeck';
      return {
        kind: 'discard',
        job: t(`skipped.deferred.${key}`, { count: command.amount }),
        line: t(`log.playerCards.${key}`, { investigator, count: command.amount }),
      };
    }
    case 'DigForWeakness':
      return {
        kind: 'search',
        job: t('skipped.deferred.digForWeakness'),
        line: t('log.playerCards.digForWeakness', { investigator }),
      };
    case 'ShuffleWeaknessIntoDeck':
      return {
        kind: 'search',
        job: t('skipped.deferred.shuffleWeakness'),
        line: t('log.playerCards.shuffleWeakness', { investigator }),
      };
    case 'DiscardAsset':
      return {
        kind: 'asset',
        job: t('skipped.deferred.discardAsset'),
        line: t('log.playerCards.discardAsset', { investigator }),
      };
    case 'ShuffleAssetIntoDeck':
      return command.damagedNow === true
        ? {
            kind: 'asset',
            job: t('skipped.deferred.shuffleDamagedAssets'),
            line: t('log.playerCards.shuffleDamagedAssets', { investigator }),
          }
        : {
            kind: 'asset',
            job: t(
              command.movingTokens === true
                ? 'skipped.deferred.shuffleAssetMovingTokens'
                : 'skipped.deferred.shuffleAsset',
            ),
            line: t('log.playerCards.shuffleAsset', { investigator }),
          };
    case 'HealAsset':
      return {
        kind: 'asset',
        job: t(HEAL_ASSET_KEYS[command.stat], { amount: command.amount, trait: command.trait }),
        line: t('log.playerCards.healAsset', { investigator }),
      };
    case 'DamageAsset':
      return {
        kind: 'asset',
        job: t(DAMAGE_ASSET_KEYS[command.each === true ? 'each' : 'one'][command.stat], {
          amount: command.amount,
          trait: command.trait,
        }),
        line: t('log.playerCards.damageAsset', { investigator }),
      };
    case 'ReadCodexEntry':
      return {
        kind: 'codex',
        job: t('skipped.deferred.codex', { entry: command.entry }),
        line: t('log.playerCards.codex', { investigator, entry: command.entry }),
      };
    case 'ReadFlashback': {
      const flashback = romanNumeral(command.flashback);
      return {
        kind: 'codex',
        job: t('skipped.deferred.flashback', { flashback }),
        line: t('log.playerCards.flashback', { investigator, flashback }),
      };
    }
    case 'TakeRandomBasicWeakness': {
      const key = command.into === 'deck' ? 'randomWeaknessIntoDeck' : 'randomWeakness';
      const trait = weaknessTraits(command).join(t('skipped.deferred.or'));
      return {
        kind: 'search',
        job: t(`skipped.deferred.${key}`, { trait }),
        line: t(`log.playerCards.${key}`, { investigator, trait }),
      };
    }
    case 'SearchDeck':
      return {
        kind: 'search',
        job: t(
          command.play === true
            ? 'skipped.deferred.searchAndPlay'
            : command.top === undefined
              ? 'skipped.deferred.search'
              : command.upToAssets === undefined
                ? 'skipped.deferred.searchTop'
                : 'skipped.deferred.searchTopForAssets',
          {
            traits: command.traits.join(t('skipped.deferred.or')),
            top: command.top,
            upTo: command.upToAssets,
          },
        ),
        line: t('log.playerCards.search', { investigator }),
      };
    case 'PlayCard':
      return {
        kind: 'play',
        job: t('skipped.deferred.play'),
        line: t('log.playerCards.play', { investigator }),
      };
    default:
      return assertNever(command);
  }
}

/** The job of a `HealAsset`, by what it heals. */
const HEAL_ASSET_KEYS = {
  damage: 'skipped.deferred.healAssetDamage',
  horror: 'skipped.deferred.healAssetHorror',
} as const;

/**
 * The job of a `DamageAsset`, by whether it hits each matching asset or one the investigator
 * picks, and by what it deals.
 */
const DAMAGE_ASSET_KEYS = {
  one: {
    damage: 'skipped.deferred.damageAssetDamage',
    horror: 'skipped.deferred.damageAssetHorror',
  },
  each: {
    damage: 'skipped.deferred.damageEachAssetDamage',
    horror: 'skipped.deferred.damageEachAssetHorror',
  },
} as const;
