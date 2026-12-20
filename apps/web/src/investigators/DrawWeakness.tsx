import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WeaknessDef } from '@arkham/carddata';
import { drawWeakness, type InvestigatorView } from '@arkham/engine';
import { weaknessGroups } from './weakness_groups';
import { usePlay } from '../screens/PlayContext';
import { ActionButton } from '../screens/ActionRow';
import { CardPickDialog, CardPickList, type CardPickListProps } from '../screens/CardPickDialog';

/**
 * "Draw a weakness", an action-row pill under an investigator's whole card: the players drew a weakness enemy or
 * treachery from their deck (Mob Enforcer, Haunted), so the app puts it into play (a performed
 * `DrawWeakness`) and it resolves like an encounter card. The button asks to pick it (`onOpen`):
 * the whole card's dialog turns its page to the weaknesses (`WeaknessPicks`), the phone's expanded
 * bar opens `DrawWeaknessDialog`. Nothing until the catalog has weaknesses.
 */
export function DrawWeakness({
  weaknesses,
  onOpen,
}: {
  weaknesses: readonly WeaknessDef[] | undefined;
  onOpen: () => void;
}) {
  const { busy } = usePlay();
  const { t } = useTranslation();
  if (weaknesses === undefined || weaknesses.length === 0) return null;
  return (
    <ActionButton
      icon="weakness"
      caption={t('weakness.drawCaption')}
      name={t('weakness.draw')}
      disabled={busy}
      onClick={onOpen}
    />
  );
}

/**
 * The weaknesses to pick from, as a page of the whole card's dialog (MI.6b): the list of
 * `useWeaknessPicks`. A pick draws the weakness, then `onDrawn` closes the card, as the game goes
 * on with it.
 */
export function WeaknessPicks({
  investigator,
  weaknesses,
  onDrawn,
}: {
  investigator: InvestigatorView;
  weaknesses: readonly WeaknessDef[];
  onDrawn: () => void;
}) {
  const picks = useWeaknessPicks(investigator, weaknesses, onDrawn);
  return <CardPickList {...picks} />;
}

/**
 * The weaknesses to pick from in a dialog of their own, where no dialog stands under it: the
 * phone's expanded investigator bar, which shows the whole card in place.
 */
export function DrawWeaknessDialog({
  investigator,
  weaknesses,
  onClose,
}: {
  investigator: InvestigatorView;
  weaknesses: readonly WeaknessDef[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const picks = useWeaknessPicks(investigator, weaknesses);
  return (
    <CardPickDialog
      name="draw-weakness"
      title={t('weakness.drawFor', { investigator: investigator.name })}
      {...picks}
      onClose={onClose}
    />
  );
}

/**
 * The pick list of the weaknesses, grouped (`weaknessGroups`: the investigator's own first, then
 * the basic ones, then other investigators') under a search box that narrows them by name; a pick
 * draws the weakness for the investigator, then calls `onDrawn` (a `CardPickDialog` closes itself).
 */
function useWeaknessPicks(
  investigator: InvestigatorView,
  weaknesses: readonly WeaknessDef[],
  onDrawn?: () => void,
): CardPickListProps<WeaknessDef> {
  const { actions } = usePlay();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  return {
    groups: weaknessGroups(weaknesses, investigator.code, search).map(({ group, cards }) => ({
      key: group,
      title: t(`weakness.group.${group}`),
      cards,
    })),
    keyOf: (card) => card.code,
    search: { label: t('weakness.search'), text: search, onChange: setSearch },
    empty: t('weakness.none'),
    onPick: (card) => {
      onDrawn?.();
      void actions.perform(drawWeakness(investigator.id, card.code));
    },
  };
}
