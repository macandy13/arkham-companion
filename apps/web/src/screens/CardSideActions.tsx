import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { swapFor, turnOver, type BoardView, type CardFaceView } from '@arkham/engine';
import { ActionButton } from './ActionRow';
import { usePlay } from './PlayContext';
import { SplitAction, type ActionWay } from './SplitAction';

/**
 * The Turn over and Swap pills of a card's Adjust group (MH.5), the same on every card: Turn over
 * where the card has a back of its own (`CardFaceView.turnsOver`), and Swap where versions of it wait set aside (`BoardView.versionsOf`), a
 * tap swapping the only one, a menu naming each of several by what sets it apart. A swap leaves the
 * location's tokens behind, as the rules have it; a menu line beside each moves them to the version
 * instead, as The Circle Undone's Spectral locations say. Both are card
 * effects the players carry out; Undo takes one back. `onDone` runs as one is picked, for a view
 * that closes then, since the card it shows may be another card afterwards.
 */
export function CardSideActions({
  board,
  card,
  onDone,
}: {
  board: BoardView;
  card: CardFaceView;
  onDone?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const versions = board.versionsOf(card.id);
  const ways = versions.flatMap((version, index) =>
    TOKEN_CHOICES.map((tokens): ActionWay => ({
      key: `${version.id}:${tokens}`,
      name: t(`cardSides.swapFor.${tokens}`, {
        version: versionName(t, card, version, versions.length > 1 ? index + 1 : undefined),
      }),
      onPick: () => {
        onDone?.();
        void actions.perform(swapFor(card.id, version.id, tokens));
      },
    })),
  );
  const [first, ...rest] = ways;
  return (
    <>
      {card.turnsOver && (
        <ActionButton
          icon="turnOver"
          caption={t('cardSides.turnOverCaption')}
          name={t('cardSides.turnOver', { card: card.name })}
          disabled={busy}
          onClick={() => {
            onDone?.();
            void actions.perform(turnOver(card.id));
          }}
        />
      )}
      {ways.length > 0 && (
        <SplitAction
          icon="swapVersion"
          caption={t('cardSides.swapCaption')}
          waysName={t('cardSides.swapWays', { card: card.name })}
          {...(versions.length === 1 && first ? { primary: first } : {})}
          ways={versions.length === 1 ? rest : ways}
          disabled={busy}
        />
      )}
    </>
  );
}

/** A swap's ways for the tokens (`SwapCard.tokens`), the rules' default first. */
const TOKEN_CHOICES = ['leave', 'move'] as const;

/**
 * How the Swap menu tells `version` apart from the card it replaces, which shares its name: the
 * traits only the version has (the Spectral Balcony), else its `place` among several versions, else
 * its name alone.
 */
function versionName(
  t: TFunction,
  card: CardFaceView,
  version: CardFaceView,
  place: number | undefined,
): string {
  const own = version.traits.filter((trait) => !card.traits.includes(trait));
  if (own.length > 0)
    return t('cardSides.versionWithTraits', { name: version.name, traits: own.join(', ') });
  if (place !== undefined) return t('cardSides.versionNumbered', { name: version.name, place });
  return version.name;
}
