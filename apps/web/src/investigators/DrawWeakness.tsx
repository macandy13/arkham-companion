import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WeaknessDef } from '@arkham/carddata';
import { drawWeakness, type InvestigatorView } from '@arkham/engine';
import { weaknessGroups } from './weakness_groups';
import { usePlay } from '../screens/PlayContext';
import { CardPickDialog } from '../screens/CardPickDialog';

/**
 * "Draw a weakness" on an investigator's whole card: the players drew a weakness enemy or
 * treachery from their deck (Mob Enforcer, Haunted), so the app puts it into play
 * (a performed `DrawWeakness`) and it resolves like an encounter card. The button opens a dialog
 * to pick it from the catalog's `weaknesses` (`DrawWeaknessDialog`). Nothing until the catalog has
 * them.
 */
export function DrawWeakness({
  investigator,
  weaknesses,
}: {
  investigator: InvestigatorView;
  weaknesses: readonly WeaknessDef[] | undefined;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  if (weaknesses === undefined || weaknesses.length === 0) return null;
  return (
    <>
      <button type="button" disabled={busy} onClick={() => setPicking(true)}>
        {t('weakness.draw')}
      </button>
      {picking && (
        <DrawWeaknessDialog
          investigator={investigator}
          weaknesses={weaknesses}
          onDraw={(card) => void actions.perform(drawWeakness(investigator.id, card.code))}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}

/**
 * The weaknesses to pick from, grouped (`weaknessGroups`: the investigator's own first, then the
 * basic ones, then other investigators') under a search box that narrows them by name.
 */
function DrawWeaknessDialog({
  investigator,
  weaknesses,
  onDraw,
  onClose,
}: {
  investigator: InvestigatorView;
  weaknesses: readonly WeaknessDef[];
  onDraw: (card: WeaknessDef) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  return (
    <CardPickDialog
      name="draw-weakness"
      title={t('weakness.drawFor', { investigator: investigator.name })}
      groups={weaknessGroups(weaknesses, investigator.code, search).map(({ group, cards }) => ({
        key: group,
        title: t(`weakness.group.${group}`),
        cards,
      }))}
      keyOf={(card) => card.code}
      search={{ label: t('weakness.search'), text: search, onChange: setSearch }}
      empty={t('weakness.none')}
      onPick={onDraw}
      onClose={onClose}
    />
  );
}
