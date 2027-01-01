import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type BoardView,
  dealDamageTo,
  defeatEnemy,
  disengageEnemy,
  type EnemyAction,
  evadeEnemy,
  type MapEnemyView,
  swapPlaces,
} from '@arkham/engine';
import { ActionButton, ActionGroup, CardActions, cardActionsOn } from '../screens/ActionRow';
import { SplitAction } from '../screens/SplitAction';
import { CardAdjustments } from '../screens/CardAdjustments';
import { AttachedCards } from '../screens/AttachedCards';
import { CardReminders } from '../screens/CardReminders';
import { DetailsDialog, useDecisionHost } from '../screens/DetailsDialog';
import { useBackCloses } from '../screens/useBackCloses';
import { EnemyBubble } from './EnemyBubble';
import { EnemyCard } from './EnemyCard';
import { PointsLeft } from '../investigators/PointsLeft';
import { healthLeft } from './enemyHealth';
import './enemies.css';
import { type How } from '../state/gameActions';
import { usePlay } from '../screens/PlayContext';
import { CardStats } from '../screens/CardStats';

/**
 * One enemy in full, opened by a tap on its card or its map token, on the card shell
 * (`DetailsDialog`): the enemy drawn as its card beside the page (`EnemyCard`, from
 * `BoardView.enemyStats`, with the tokens on it; a double tap opens their bubble, `EnemyBubble`, as on
 * its map token), whom it is engaged with in the kicker, its fight, health left of its
 * health for the player count and evade on the page, the cards attached to it with Discard and
 * Attach a card (`AttachedCards`), and under them one row of what the players
 * can do to it. On an investigator's turn, in one Actions group, the basic actions the rules
 * allow them against it (`BoardView.enemyActions`): fight, evade and engage as actions, which
 * count off what they cost (`BoardView.actionCost`), then fight and evade without an action, as some cards allow; at any time, in a
 * the Adjust group every card's details share (`CardAdjustments`, MU.8), what card effects do to
 * an enemy first, the everyday ones ahead: deal 1 damage, disengage it, defeat it; then evade or
 * engage it for each investigator `BoardView.enemyCardEffects` names and swap places with it (one
 * pill whose menu names each investigator elsewhere, Ethereal Slip), which on a phone wait behind
 * ⋮ More with the shared pills (MI.10); then the shared pills: Move to… (the discard
 * pile, the encounter deck, aside, the victory display, out of the game or beneath the act or
 * agenda, Smoke and Mirrors' interrogated suspects), turn it over or swap it, Remind (MH.4c, its
 * page lists them, `CardReminders`) and exhaust or ready it.
 * Each button shows a short word and is named in full ("Fight · 1 action"). Fight, evade and
 * engage keep it open and show the decisions they raise in place of its page
 * (`useDecisionHost`: the test's result, an attack of opportunity), with the enemy still beside
 * it, then its page again for the fight that often follows; damage keeps it open for the next
 * point. It reads the enemy fresh from the board. Escape and its × close it; nothing is tapped
 * while a step is queued (`usePlay().busy`). On a phone it is the shell's sheet and the back gesture
 * closes it too (`useBackCloses`).
 */
export function EnemyDetails({
  board,
  enemy,
  onClose,
}: {
  board: BoardView;
  enemy: MapEnemyView;
  onClose: () => void;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const close = useBackCloses(onClose);
  const hosted = useDecisionHost();
  const [bubble, setBubble] = useState<Element>();
  const step = (play: () => Promise<void>, then: 'close' | 'stay' | 'host') => () => {
    if (then === 'close') close();
    if (then === 'host') hosted.host();
    void play();
  };
  const allowed = board.turn === undefined ? [] : board.enemyActions(board.turn, enemy.id);
  const tests = allowed.filter((action) => action !== 'engage');
  const offered = cardActionsOn(board, enemy.id);
  const costOf = (action: EnemyAction, cost?: { free: true }) =>
    board.turn === undefined ? (cost?.free ? 0 : 1) : board.actionCost(board.turn, action, cost);

  const engaged =
    enemy.engagedWith === undefined ? undefined : board.investigator(enemy.engagedWith);
  const stats = board.enemyStats(enemy.id);
  const left = healthLeft(enemy);
  const effects = board.enemyCardEffects(enemy.id);
  const testers = board.investigatorsInPlay;
  const tested = (['fight', 'evade'] as const).filter(
    (kind) => allowed.includes(kind) || testers.length > 0,
  );
  const testAs = (kind: 'fight' | 'evade', how?: How) =>
    kind === 'fight' ? actions.fight(enemy.id, how) : actions.evade(enemy.id, how);

  return (
    <DetailsDialog
      board={board}
      hosted={hosted}
      name="enemy"
      card={board.cardFace(enemy.id)}
      drawn={
        <>
          <EnemyCard enemy={enemy} stats={stats} onDoubleTap={busy ? undefined : setBubble} />
          {bubble && (
            <EnemyBubble
              enemy={enemy}
              code={board.cardFace(enemy.id).code}
              tokens={board.tokensOn(enemy.id)}
              anchor={bubble}
              onClose={() => setBubble(undefined)}
            />
          )}
        </>
      }
      {...(engaged
        ? { actor: engaged, kicker: t('enemy.engagedWith', { name: engaged.name }) }
        : {})}
      title={enemy.name}
      onClose={close}
    >
      <CardStats
        stats={[
          { symbol: 'fight', label: t('enemy.fight'), value: stats.fight },
          {
            symbol: 'health',
            label: t('enemy.health'),
            value:
              left === undefined || enemy.health === undefined ? (
                '–'
              ) : (
                <span role="img" aria-label={t('enemy.healthLeft', { left, max: enemy.health })}>
                  <PointsLeft kind="health" left={left} max={enemy.health} />
                </span>
              ),
          },
          { symbol: 'evade', label: t('enemy.evade'), value: stats.evade },
        ]}
      />
      <AttachedCards board={board} host={enemy.id} />
      <CardReminders board={board} cardId={enemy.id} />
      <footer>
        {(tested.length > 0 || allowed.includes('engage')) && (
          <ActionGroup title={t('enemy.actions')}>
            {tested.map((kind) => (
              <SplitAction
                key={kind}
                icon={kind}
                caption={t(`enemy.caption.${kind}`)}
                waysName={t(`ways.${kind}`)}
                {...(allowed.includes(kind)
                  ? {
                      primary: {
                        key: 'action',
                        actions: costOf(kind),
                        name: t(`enemy.${kind}Action`, { count: costOf(kind) }),
                        onPick: step(() => testAs(kind), 'host'),
                      },
                    }
                  : {})}
                ways={[
                  ...(tests.includes(kind)
                    ? [
                        {
                          key: 'free',
                          actions: costOf(kind, { free: true }),
                          name: t(`enemy.${kind}Free`, { count: costOf(kind, { free: true }) }),
                          onPick: step(() => testAs(kind, 'free'), 'host'),
                        },
                      ]
                    : []),
                  ...testers.map(({ id, name }) => ({
                    key: id,
                    name: t('byCard.testBy', { test: t(`byCard.${kind}`), name }),
                    onPick: step(() => testAs(kind, { byCard: id }), 'host'),
                  })),
                ]}
                disabled={busy}
              />
            ))}
            {allowed.includes('engage') && (
              <ActionButton
                icon="engage"
                actions={costOf('engage')}
                caption={t('enemy.caption.engage')}
                name={t('enemy.engageAction', { count: costOf('engage') })}
                disabled={busy}
                onClick={step(() => actions.engage(enemy.id), 'host')}
              />
            )}
          </ActionGroup>
        )}
        {offered.length > 0 && <CardActions board={board} offered={offered} onUse={close} />}
        <ActionGroup title={t('cardActions.adjust')}>
          <CardAdjustments
            board={board}
            card={board.cardFace(enemy.id)}
            onDone={close}
            rare={
              <>
                {effects.evade.map((investigator) => (
                  <ActionButton
                    key={investigator}
                    icon="evaded"
                    caption={t('enemy.caption.evaded')}
                    name={t('enemy.evadedBy', { name: board.investigator(investigator).name })}
                    disabled={busy}
                    onClick={step(
                      () => actions.perform(evadeEnemy(enemy.id, investigator)),
                      'close',
                    )}
                  />
                ))}
                <SplitAction
                  icon="swap"
                  caption={t('enemy.caption.swap')}
                  waysName={t('ways.swap')}
                  ways={effects.swap.map((investigator) => ({
                    key: investigator,
                    name: t('enemy.swapWith', { name: board.investigator(investigator).name }),
                    onPick: step(
                      () => actions.perform(swapPlaces(investigator, enemy.id)),
                      'close',
                    ),
                  }))}
                  disabled={busy}
                />
                {effects.engage.map((investigator) => (
                  <ActionButton
                    key={investigator}
                    icon="engage"
                    caption={t('enemy.caption.engage')}
                    name={t('enemy.engages', { name: board.investigator(investigator).name })}
                    disabled={busy}
                    onClick={step(() => actions.engage(enemy.id, { byCard: investigator }), 'stay')}
                  />
                ))}
              </>
            }
          >
            <ActionButton
              icon="damage"
              caption={t('enemy.caption.damage')}
              name={t('enemy.damage')}
              disabled={busy}
              onClick={step(() => actions.perform(dealDamageTo(enemy.id, 1)), 'stay')}
            />
            {enemy.engagedWith !== undefined && (
              <ActionButton
                icon="disengage"
                caption={t('enemy.caption.disengage')}
                name={t('enemy.disengage')}
                disabled={busy}
                onClick={step(() => actions.perform(disengageEnemy(enemy.id)), 'close')}
              />
            )}
            <ActionButton
              icon="defeat"
              caption={t('enemy.caption.defeat')}
              name={t('enemy.defeat')}
              disabled={busy}
              onClick={step(() => actions.perform(defeatEnemy(enemy.id)), 'close')}
            />
          </CardAdjustments>
        </ActionGroup>
      </footer>
    </DetailsDialog>
  );
}
