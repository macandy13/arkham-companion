import type { PackDef } from '@arkham/carddata';
import { useTranslation } from 'react-i18next';
import { sortedPacks } from '../picker/pickerLogic';
import { collectionCampaigns } from '../scenarios/scenarioCatalog';
import { useSettings } from '../settings/useSettings';
import { useAppBar } from './AppBar';
import { TickRows } from './ChoiceRows';
import './settings.css';

/**
 * Route `/settings/collection` (MD.3c): the boxes on the players' shelf, ticked per campaign the
 * app plays, saved on every change. New games offer only what is owned. Settings shows the
 * collection as one line that opens this page.
 */
export function CollectionScreen({
  packs = [],
}: {
  /** Packs of the card catalog; empty until it is loaded. Only the campaigns' own are listed. */
  readonly packs?: readonly PackDef[];
}) {
  const { t } = useTranslation();
  const [settings, update] = useSettings();
  useAppBar({
    title: t('settings.collection'),
    subtitle: t('settings.title'),
    up: '/settings',
    returns: true,
  });

  function togglePack(code: string, owned: boolean) {
    const others = settings.ownedPacks.filter((c) => c !== code);
    update({ ownedPacks: owned ? [...others, code] : others });
  }

  return (
    <>
      <h1>{t('settings.collectionTitle')}</h1>
      {packs.length === 0 ? (
        <p>{t('settings.noPacks')}</p>
      ) : (
        <form id="collection">
          {collectionCampaigns.map((campaign) => (
            <TickRows
              key={campaign.id}
              legend={t(campaign.nameKey)}
              rows={sortedPacks(packs)
                .filter((pack) => campaign.packCodes.includes(pack.code))
                .map((pack) => ({ key: pack.code, label: pack.name }))}
              picked={new Set(settings.ownedPacks)}
              onToggle={togglePack}
            />
          ))}
        </form>
      )}
      <p>{t('settings.collectionNote')}</p>
    </>
  );
}
