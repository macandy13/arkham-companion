import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SoakAssetDef } from '@arkham/carddata';
import { putAssetIntoPlay, type InvestigatorView } from '@arkham/engine';
import { usePlay } from '../screens/PlayContext';
import { CardPickDialog } from '../screens/CardPickDialog';
import { assetGroups } from './asset_groups';

/** A card of the list as it names it: a card above level 0 with its level, to tell copies apart. */
interface AssetPick {
  readonly code: SoakAssetDef['code'];
  readonly name: string;
}

/**
 * The list of the catalog's assets with health or sanity (`assets`) to put one into
 * `investigator`'s play area, in a dialog of its own (`CardPickDialog`): the allies first, then
 * the other assets (`assetGroups`), under a search box. A pick performs `PutAssetIntoPlay`, so
 * the ally's row shows what is left of its health and sanity (`AllyRows`) and the engine
 * defeats it by its wounds.
 */
export function PutAssetDialog({
  investigator,
  assets,
  onClose,
}: {
  investigator: InvestigatorView;
  assets: readonly SoakAssetDef[];
  onClose: () => void;
}) {
  const { actions } = usePlay();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const named = (card: SoakAssetDef): AssetPick => ({
    code: card.code,
    name: card.xp > 0 ? t('allies.level', { name: card.name, xp: card.xp }) : card.name,
  });
  return (
    <CardPickDialog
      name="put-asset"
      title={t('allies.addFor', { investigator: investigator.name })}
      groups={assetGroups(assets, search).map(({ group, cards }) => ({
        key: group,
        title: t(`allies.group.${group}`),
        cards: cards.map(named),
      }))}
      keyOf={(card) => card.code}
      search={{ label: t('allies.search'), text: search, onChange: setSearch }}
      empty={t('allies.none')}
      onPick={(card) => void actions.perform(putAssetIntoPlay(investigator.id, card.code))}
      onClose={onClose}
    />
  );
}
