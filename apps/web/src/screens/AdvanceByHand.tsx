import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdvanceTarget, BoardView, CardName, DeckNumber, StageDeck } from '@arkham/engine';
import { advanceByHand, resetDeck } from '@arkham/engine';
import { assertNever } from '@arkham/util';
import type { PlayerEffect } from '../state/gameActions';
import { ActionGroup } from './ActionRow';
import { ConfirmDialog } from './ConfirmDialog';
import { usePlay } from './PlayContext';
import { SplitAction, type ActionWay } from './SplitAction';

/** What the players chose to do to the deck, waiting for their confirmation. */
type Pending =
  | { readonly kind: 'next' }
  | { readonly kind: 'to'; readonly target: AdvanceTarget }
  | { readonly kind: 'reset'; readonly target: AdvanceTarget };

/**
 * The Advance pill of the agenda's or act's Adjust group (MH.6b), for what a card or an objective
 * the app leaves to the players says: a tap advances the current card to the next one, and its
 * menu advances it to another card (`BoardView.advanceTargets`: later in the deck, or set aside)
 * or resets the deck to an earlier card (`resetTargets`, `ResetDeck`). Each asks for a
 * confirmation first, since one tap changes which card the scenario is at. The state lives in the
 * header card rather than the pill, as the card's full view closes when one is picked and the
 * confirmation must outlive it: `group(onPick)` is the Adjust group, `dialog` the confirmation.
 * `current` is the deck's current card, with the `number` of a further deck (Black Stars Rise's
 * second agenda deck), which every command it sends names.
 */
export function useAdvanceByHand(
  board: BoardView,
  deck: StageDeck,
  current: { readonly name: CardName; readonly number?: DeckNumber | undefined },
): { group: (onPick?: () => void) => ReactNode; dialog: ReactNode } {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const [pending, setPending] = useState<Pending | undefined>();
  const { number } = current;
  const ref = number === undefined ? { deck } : { deck, number };
  const targetName = (target: AdvanceTarget) =>
    target.stage === undefined
      ? target.name
      : t('advanceByHand.staged', {
          name: target.name,
          stage: `${target.stage.number}${target.stage.variant ?? 'a'}`,
        });

  const group = (onPick?: () => void) => {
    const way = (key: string, name: string, chosen: Pending): ActionWay => ({
      key,
      name,
      onPick: () => {
        onPick?.();
        setPending(chosen);
      },
    });
    const ways = [
      ...board.advanceTargets(deck, number).map((target) =>
        way(`to:${target.id}`, t('advanceByHand.to', { card: targetName(target) }), {
          kind: 'to',
          target,
        }),
      ),
      ...board
        .resetTargets(deck, number)
        .map((target) =>
          way(
            `reset:${target.id}`,
            t(`advanceByHand.reset.${deck}`, { card: targetName(target) }),
            { kind: 'reset', target },
          ),
        ),
    ];
    return (
      <ActionGroup title={t('cardActions.adjust')}>
        <SplitAction
          icon="advance"
          caption={t('advanceByHand.caption')}
          waysName={t('advanceByHand.ways', { card: current.name })}
          primary={way('next', t('advanceByHand.next', { card: current.name }), { kind: 'next' })}
          ways={ways}
          disabled={busy}
        />
      </ActionGroup>
    );
  };

  const effect = (chosen: Pending): PlayerEffect => {
    switch (chosen.kind) {
      case 'next':
        return advanceByHand(ref);
      case 'to':
        return advanceByHand(ref, chosen.target.id);
      case 'reset':
        return resetDeck(ref, chosen.target.id);
      default:
        return assertNever(chosen);
    }
  };
  const title = (chosen: Pending): string => {
    switch (chosen.kind) {
      case 'next':
        return t('advanceByHand.nextTitle', { card: current.name });
      case 'to':
        return t('advanceByHand.toTitle', {
          card: current.name,
          target: targetName(chosen.target),
        });
      case 'reset':
        return t(`advanceByHand.resetTitle.${deck}`, { target: targetName(chosen.target) });
      default:
        return assertNever(chosen);
    }
  };
  const dialog = pending && (
    <ConfirmDialog
      title={title(pending)}
      confirmLabel={t(
        pending.kind === 'reset' ? 'advanceByHand.resetConfirm' : 'advanceByHand.confirm',
      )}
      onConfirm={() => {
        setPending(undefined);
        void actions.perform(effect(pending));
      }}
      onCancel={() => setPending(undefined)}
    >
      <p>
        {t(pending.kind === 'reset' ? 'advanceByHand.resetText' : `advanceByHand.text.${deck}`)}
      </p>
    </ConfirmDialog>
  );
  return { group, dialog };
}
