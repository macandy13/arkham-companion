import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type {
  CardValue,
  HostChange,
  HostRestriction,
  LocationAction,
  TestedAction,
  TriggerResult,
  TriggerSummary,
  TriggerWhen,
} from '@arkham/engine';
import '../catalog/card_text.css';
import { signed } from '../tokens/tokenValue';

/**
 * The symbol each changed value shows on a chip (`data-symbol`): the shroud's own glyph, and the
 * skill an enemy's fight or evade is tested against, the health heart, an attack's damage and
 * horror, and the doom of an agenda's threshold.
 */
const VALUE_SYMBOL = {
  shroud: 'shroud',
  fight: 'combat',
  evade: 'agility',
  health: 'heart',
  damage: 'damage',
  horror: 'horror',
  doomThreshold: 'doom',
} as const satisfies Record<CardValue, string>;

/** The symbol of each action aimed at a location that a card can make cost more. */
const ACTION_SYMBOL = {
  enter: 'enter',
  leave: 'leave',
  investigate: 'intellect',
} as const satisfies Record<LocationAction, string>;

/** The symbol each "cannot" crosses out on its chip. */
const CANNOT_SYMBOL = {
  moveInto: 'enter',
  leave: 'move',
  investigate: 'intellect',
  discoverClues: 'clue',
  placeClues: 'clue',
  // Crossed-out move: no exploration icon exists yet, and exploring is how the jungle is crossed.
  explore: 'move',
  enemiesMoveInto: 'enemy',
  enemiesSpawn: 'enemy',
  // Crossed-out enemy, as for enemies kept out: no engagement icon exists yet.
  engaged: 'enemy',
  attack: 'combat',
  beAttacked: 'combat',
  ready: 'ready',
  placeDoom: 'doom',
  damaged: 'damage',
  dealtDamage: 'damage',
  move: 'move',
  attackOfOpportunity: 'combat',
  beEvaded: 'agility',
  // Crossed-out damage: more than 1 of it is what an attack can't deal.
  moreThan1DamagePerAttack: 'damage',
} as const satisfies Record<HostRestriction['cannot'], string>;

/**
 * What an attached card changes on its host (`CardFaceView.hostChanges`), one chip each in a
 * language-free icon set: the value's symbol and the signed change (shroud +2), or the actions'
 * symbols, the action symbol and the extra actions (investigate, action +1), or what it forbids
 * as that symbol crossed out (can't be investigated), or a triggered ability (`TriggerChip`).
 * Each chip is one
 * picture named in words for screen readers, so its glyphs stay out of the reading.
 */
export function HostChanges({ changes }: { changes: readonly HostChange[] | undefined }) {
  const { t, i18n } = useTranslation();
  if (!changes) return null;
  return (
    <span data-part="chips">
      {changes.map((change, index) => {
        switch (change.kind) {
          case 'value':
            return (
              <span
                key={`value-${change.value}`}
                role="img"
                aria-label={t('attached.changes.value', {
                  value: t(`attached.changes.values.${change.value}`),
                  by: signed(change.by),
                })}
              >
                <span data-symbol={VALUE_SYMBOL[change.value]} />
                {signed(change.by)}
              </span>
            );
          case 'actionCost':
            return (
              <span
                key={`cost-${change.actions.join('-')}`}
                role="img"
                aria-label={t('attached.changes.actionCost', {
                  actions: listOf(
                    i18n.language,
                    'conjunction',
                    change.actions.map((action) => t(`attached.changes.actions.${action}`)),
                  ),
                  count: change.by,
                })}
              >
                {change.actions.map((action) => (
                  <span key={action} data-symbol={ACTION_SYMBOL[action]} />
                ))}
                <span data-symbol="action" />
                {signed(change.by)}
              </span>
            );
          case 'cannot':
            return (
              <span
                key={`cannot-${change.cannot}`}
                role="img"
                data-cannot
                aria-label={
                  change.cannot === 'enemiesMoveInto' && change.exceptTraits
                    ? t('attached.changes.cannot.enemiesMoveIntoExcept', {
                        traits: listOf(i18n.language, 'disjunction', change.exceptTraits),
                      })
                    : t(`attached.changes.cannot.${change.cannot}`)
                }
              >
                <span data-symbol={CANNOT_SYMBOL[change.cannot]} />
              </span>
            );
          case 'trigger':
            return <TriggerChip key={`trigger-${index}`} trigger={change} />;
        }
      })}
    </span>
  );
}

/** The skill glyph that stands for each tested action: investigate shows intellect. */
const TESTED_SYMBOL = {
  investigate: 'intellect',
  fight: 'combat',
  evade: 'agility',
} as const satisfies Record<TestedAction, string>;

/**
 * A triggered ability's chip: the forced exclamation mark or the reaction symbol, the glyphs of
 * when it fires (the tested action with a tick or a cross, the round's end, or entering), then
 * after an arrow those of what it does (discard, a token and its count). Read out in words. An
 * attached card's slip shows it among its chips, a location's tile as a pill (`LocationPills`).
 */
export function TriggerChip({ trigger }: { trigger: TriggerSummary }) {
  const { t, i18n } = useTranslation();
  const { when } = trigger;
  const whenKey = when.on === 'tested' ? `${when.action}_${when.outcome}` : when.on;
  const label = t('attached.changes.trigger', {
    type: t(`attached.changes.triggerType.${trigger.reaction ? 'reaction' : 'forced'}`),
    when: t(`attached.changes.when.${whenKey}`),
    then: listOf(
      i18n.language,
      'conjunction',
      trigger.then.map((result) => resultPhrase(t, result)),
    ),
  });
  return (
    <span role="img" data-trigger aria-label={label}>
      <span data-symbol={trigger.reaction ? 'reaction' : 'forced'} />
      {when.on === 'tested' ? (
        <>
          <span data-symbol={TESTED_SYMBOL[when.action]} />
          <span data-symbol={when.outcome === 'pass' ? 'success' : 'failure'} />
        </>
      ) : (
        <span data-symbol={WHEN_SYMBOL[when.on]} />
      )}
      <span data-part="then">
        {trigger.then.map((result, index) => (
          <ResultGlyphs key={index} result={result} />
        ))}
      </span>
    </span>
  );
}

/** The glyph of each moment a trigger fires that is no test. */
const WHEN_SYMBOL = {
  roundEnds: 'round_end',
  entered: 'enter',
} as const satisfies Record<Exclude<TriggerWhen['on'], 'tested'>, string>;

function ResultGlyphs({ result }: { result: TriggerResult }) {
  switch (result.kind) {
    case 'discardSelf':
      return <span data-symbol="discard" />;
    case 'wounds':
      return (
        <>
          {result.damage > 0 && (
            <>
              <span data-symbol="damage" />
              {result.damage}
            </>
          )}
          {result.horror > 0 && (
            <>
              <span data-symbol="horror" />
              {result.horror}
            </>
          )}
        </>
      );
    case 'tokensOnSelf':
      return (
        <>
          <span data-symbol={result.token} />
          {result.count}
        </>
      );
  }
}

function resultPhrase(t: TFunction, result: TriggerResult): string {
  switch (result.kind) {
    case 'discardSelf':
      return t('attached.changes.then.discardSelf');
    case 'wounds': {
      const amounts = [
        ...(result.damage > 0 ? [t('log.amount.damage', { count: result.damage })] : []),
        ...(result.horror > 0 ? [t('log.amount.horror', { count: result.horror })] : []),
      ];
      return t('attached.changes.then.wounds', { amount: amounts.join(', ') });
    }
    case 'tokensOnSelf':
      return t('attached.changes.then.tokensOnSelf', {
        amount: t(`log.amount.${result.token}`, { count: result.count }),
      });
  }
}

function listOf(language: string, type: Intl.ListFormatType, items: readonly string[]): string {
  return new Intl.ListFormat(language, { type }).format(items);
}
