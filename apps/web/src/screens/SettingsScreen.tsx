import { CARD_LANGUAGES } from '@arkham/carddata';
import type { PackDef } from '@arkham/carddata';
import { RELIANCES } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { sortedPacks } from '../picker/pickerLogic';
import { collectionCampaigns } from '../scenarios/scenarioCatalog';
import {
  CARD_THEMES,
  CHAOS_DRAWS,
  ENEMY_TOKEN_FACES,
  INVESTIGATOR_PLACES,
  CHANGES_SHOWN,
  PAGE_CLOSINGS,
  SMALL_PAGES,
  SCREEN_MODES,
  STORY_TEXTS,
  TABLE_SKINS,
  TOKEN_SETS,
  UI_LANGUAGES,
  type Settings,
} from '../settings/settings';
import { useSettings } from '../settings/useSettings';
import { GAME_TOKEN_KINDS, GameToken } from '../tokens/GameToken';
import { useAppBar, useReturnHere } from './AppBar';
import './settings.css';

interface SettingsScreenProps {
  /** Packs of the card catalog, to name the owned ones; empty until the catalog is loaded. */
  readonly packs?: readonly PackDef[];
}

/**
 * Route `/settings` (MD.3c), written like a form of the campaign guide: one row per subject, its
 * label in a column of spaced capitals and its fields as written lines. The collection is one line
 * that opens its own page (`CollectionScreen`); the table is picked by its playmat, the token set
 * by a row of its tokens, who draws the chaos tokens is a segmented choice, and what the app tells
 * the players (`Settings.reliance`, the level new games start with) is a ruled list, with how a
 * step that only changed things is told (`Settings.changesShown`: pinned notes or its page) and
 * whether the pages telling what the game did close by themselves (`Settings.pagesClose`) as
 * segmented choices under it, and whether the small pages keep the board free
 * (`Settings.smallPages`) as another; whether the screen stays on while nobody touches it is another segmented choice, and where the investigators stand on the play screen (`Settings.investigatorPlace`) one more. Every change is saved at once (`useSettings`).
 */
export function SettingsScreen({ packs = [] }: SettingsScreenProps) {
  const { t, i18n } = useTranslation();
  const here = useReturnHere();
  const [settings, update] = useSettings();
  useAppBar({
    title: t('settings.title'),
    subtitle: t('appBar.settings'),
    up: '/',
    heading: true,
    returns: true,
  });
  const owned = sortedPacks(packs).filter((pack) => settings.ownedPacks.includes(pack.code));
  const ownedCampaigns = collectionCampaigns.filter((campaign) =>
    campaign.packCodes.some((code) => settings.ownedPacks.includes(code)),
  );

  return (
    <form id="settings">
      <section aria-labelledby="settings-collection">
        <h2 id="settings-collection">{t('settings.collection')}</h2>
        <Link to="/settings/collection" state={here}>
          <span>
            {owned.length > 0
              ? owned.map((pack) => pack.name).join(', ')
              : t('settings.nothingOwned')}
          </span>
          <span>
            {t('settings.campaignsOwned', {
              count: collectionCampaigns.length,
              owned: ownedCampaigns.length,
            })}
          </span>
        </Link>
        <p>{t('settings.collectionNote')}</p>
      </section>
      <section aria-labelledby="settings-languages">
        <h2 id="settings-languages">{t('settings.languagesTitle')}</h2>
        <label>
          {t('settings.cardLanguage')}
          <select
            value={settings.cardLanguage}
            onChange={(e) => update({ cardLanguage: e.target.value as Settings['cardLanguage'] })}
          >
            {CARD_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {t(`settings.languages.${code}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('settings.uiLanguage')}
          <select
            value={settings.uiLanguage ?? i18n.resolvedLanguage}
            onChange={(e) => update({ uiLanguage: e.target.value as Settings['uiLanguage'] })}
          >
            {UI_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {t(`settings.languages.${code}`)}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section aria-labelledby="settings-table">
        <h2 id="settings-table">{t('settings.table')}</h2>
        <fieldset aria-label={t('settings.tableSkin')} data-picks>
          {TABLE_SKINS.map((tableSkin) => (
            <label key={tableSkin} data-skin={tableSkin}>
              <input
                type="radio"
                name="tableSkin"
                checked={settings.tableSkin === tableSkin}
                onChange={() => update({ tableSkin })}
              />
              {t(`settings.tableSkins.${tableSkin}`)}
            </label>
          ))}
        </fieldset>
      </section>
      <section aria-labelledby="settings-tokens">
        <h2 id="settings-tokens">{t('settings.tokens')}</h2>
        <fieldset aria-label={t('settings.tokenSet')} data-picks>
          {TOKEN_SETS.map((tokenSet) => (
            <label key={tokenSet} data-token-set={tokenSet}>
              <input
                type="radio"
                name="tokenSet"
                checked={settings.tokenSet === tokenSet}
                onChange={() => update({ tokenSet })}
              />
              <span>
                {GAME_TOKEN_KINDS.map((kind) => (
                  <GameToken key={kind} kind={kind} />
                ))}
              </span>
              {t(`settings.tokenSets.${tokenSet}`)}
            </label>
          ))}
        </fieldset>
      </section>
      <section aria-labelledby="settings-chaos-bag">
        <h2 id="settings-chaos-bag">{t('settings.chaosBag')}</h2>
        <fieldset aria-label={t('settings.chaosDraw')} data-segmented>
          {CHAOS_DRAWS.map((chaosDraw) => (
            <label key={chaosDraw}>
              <input
                type="radio"
                name="chaosDraw"
                checked={settings.chaosDraw === chaosDraw}
                onChange={() => update({ chaosDraw })}
              />
              {t(`settings.chaosDraws.${chaosDraw}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.chaosDrawNote')}</p>
      </section>
      <section aria-labelledby="settings-story">
        <h2 id="settings-story">{t('settings.story')}</h2>
        <fieldset aria-label={t('settings.storyText')} data-segmented>
          {STORY_TEXTS.map((storyText) => (
            <label key={storyText}>
              <input
                type="radio"
                name="storyText"
                checked={settings.storyText === storyText}
                onChange={() => update({ storyText })}
              />
              {t(`settings.storyTexts.${storyText}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.storyTextNote')}</p>
      </section>
      <section aria-labelledby="settings-reliance">
        <h2 id="settings-reliance">{t('settings.reliance')}</h2>
        <fieldset aria-label={t('reliance.title')} data-ruled>
          {RELIANCES.map((reliance) => (
            <label key={reliance}>
              <input
                type="radio"
                name="reliance"
                checked={settings.reliance === reliance}
                onChange={() => update({ reliance })}
              />
              {t(`reliance.levels.${reliance}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.relianceNote')}</p>
        <fieldset aria-label={t('settings.changesShown')} data-segmented>
          {CHANGES_SHOWN.map((changesShown) => (
            <label key={changesShown}>
              <input
                type="radio"
                name="changesShown"
                checked={settings.changesShown === changesShown}
                onChange={() => update({ changesShown })}
              />
              {t(`settings.changesShownModes.${changesShown}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.changesShownNote')}</p>
        <fieldset aria-label={t('settings.pagesClose')} data-segmented>
          {PAGE_CLOSINGS.map((pagesClose) => (
            <label key={pagesClose}>
              <input
                type="radio"
                name="pagesClose"
                checked={settings.pagesClose === pagesClose}
                onChange={() => update({ pagesClose })}
              />
              {t(`settings.pageClosings.${pagesClose}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.pagesCloseNote')}</p>
        <fieldset aria-label={t('settings.smallPages')} data-segmented>
          {SMALL_PAGES.map((smallPages) => (
            <label key={smallPages}>
              <input
                type="radio"
                name="smallPages"
                checked={settings.smallPages === smallPages}
                onChange={() => update({ smallPages })}
              />
              {t(`settings.smallPagesModes.${smallPages}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.smallPagesNote')}</p>
      </section>
      <section aria-labelledby="settings-cards">
        <h2 id="settings-cards">{t('settings.cards')}</h2>
        <label>
          {t('settings.cardTheme')}
          <select
            value={settings.cardTheme}
            onChange={(e) => update({ cardTheme: e.target.value as Settings['cardTheme'] })}
          >
            {CARD_THEMES.map((theme) => (
              <option key={theme} value={theme}>
                {t(`settings.cardThemes.${theme}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('settings.enemyTokens')}
          <select
            value={settings.enemyTokens}
            onChange={(e) => update({ enemyTokens: e.target.value as Settings['enemyTokens'] })}
          >
            {ENEMY_TOKEN_FACES.map((face) => (
              <option key={face} value={face}>
                {t(`settings.enemyTokenFaces.${face}`)}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section aria-labelledby="settings-screen">
        <h2 id="settings-screen">{t('settings.screen')}</h2>
        <fieldset aria-label={t('settings.screenIdle')} data-segmented>
          {SCREEN_MODES.map((mode) => (
            <label key={mode}>
              <input
                type="radio"
                name="screen"
                checked={settings.screen === mode}
                onChange={() => update({ screen: mode })}
              />
              {t(`settings.screenModes.${mode}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.screenNote')}</p>
        <fieldset aria-label={t('settings.investigatorPlace')} data-segmented>
          {INVESTIGATOR_PLACES.map((investigatorPlace) => (
            <label key={investigatorPlace}>
              <input
                type="radio"
                name="investigatorPlace"
                checked={settings.investigatorPlace === investigatorPlace}
                onChange={() => update({ investigatorPlace })}
              />
              {t(`settings.investigatorPlaces.${investigatorPlace}`)}
            </label>
          ))}
        </fieldset>
        <p>{t('settings.investigatorPlaceNote')}</p>
      </section>
    </form>
  );
}
