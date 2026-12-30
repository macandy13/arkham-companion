import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { appTexts as appDe } from './de/app';
import { brethrenOfAshTexts as brethrenOfAshDe } from './de/brethren_of_ash';
import { childrenOfBloodTexts as childrenOfBloodDe } from './de/children_of_blood';
import { nightOfTheZealotTexts as nightOfTheZealotDe } from './de/night_of_the_zealot';
import { theCircleUndoneTexts as theCircleUndoneDe } from './de/the_circle_undone';
import { theDunwichLegacyTexts as theDunwichLegacyDe } from './de/the_dunwich_legacy';
import { theForgottenAgeTexts as theForgottenAgeDe } from './de/the_forgotten_age';
import { theInnsmouthConspiracyTexts as theInnsmouthConspiracyDe } from './de/the_innsmouth_conspiracy';
import { appTexts as appEn } from './en/app';
import { brethrenOfAshTexts as brethrenOfAshEn } from './en/brethren_of_ash';
import { childrenOfBloodTexts as childrenOfBloodEn } from './en/children_of_blood';
import { interludeTestTexts } from './en/interlude_test';
import { nightOfTheZealotTexts as nightOfTheZealotEn } from './en/night_of_the_zealot';
import { theCircleUndoneTexts as theCircleUndoneEn } from './en/the_circle_undone';
import { theDunwichLegacyTexts as theDunwichLegacyEn } from './en/the_dunwich_legacy';
import { theForgottenAgeTexts as theForgottenAgeEn } from './en/the_forgotten_age';
import { theInnsmouthConspiracyTexts as theInnsmouthConspiracyEn } from './en/the_innsmouth_conspiracy';

/**
 * The sections a campaign's strings add to. Each campaign keeps its words in a file of its own per
 * language, so the app's file doesn't grow with every campaign; they meet in these sections.
 */
export const CAMPAIGN_SECTIONS = ['campaigns', 'scenarios', 'scenario', 'story'] as const;

/** A section a campaign's strings add to. */
type CampaignSection = (typeof CAMPAIGN_SECTIONS)[number];

/**
 * One campaign's strings in one language, e.g. `en/night_of_the_zealot.ts`. Its files end in
 * `satisfies CampaignTexts`, so a key outside the sections, which `translation` would drop, fails
 * typecheck.
 */
export type CampaignTexts = { readonly [S in CampaignSection]: object };

/** One language's strings: the app's own plus every campaign's, section by section. */
function translation<A extends object>(app: A, campaigns: readonly CampaignTexts[]) {
  // Nothing reads the strings' types (no typed `t` keys), so the joined sections stay plain objects.
  const sections = Object.fromEntries(
    CAMPAIGN_SECTIONS.map((section) => [
      section,
      Object.assign({}, ...campaigns.map((campaign) => campaign[section])) as object,
    ]),
  ) as Record<CampaignSection, object>;
  return { ...app, ...sections };
}

/**
 * Each language's campaign strings, in the order of the campaign catalog; an E2E build adds its
 * test campaign's (`interludeTestCampaign`).
 */
export const campaignTexts: Record<'en' | 'de', readonly CampaignTexts[]> = {
  en: [
    nightOfTheZealotEn,
    brethrenOfAshEn,
    childrenOfBloodEn,
    theDunwichLegacyEn,
    theCircleUndoneEn,
    theForgottenAgeEn,
    theInnsmouthConspiracyEn,
    ...(import.meta.env.MODE === 'e2e' ? [interludeTestTexts] : []),
  ],
  de: [
    nightOfTheZealotDe,
    brethrenOfAshDe,
    childrenOfBloodDe,
    theDunwichLegacyDe,
    theCircleUndoneDe,
    theForgottenAgeDe,
    theInnsmouthConspiracyDe,
  ],
};

/** UI strings (not card text) per language; `en` is the fallback. */
export const resources = {
  en: { translation: translation(appEn, campaignTexts.en) },
  de: { translation: translation(appDe, campaignTexts.de) },
};

/** Initialises the shared i18next instance; the language follows the browser, falling back to `en`. */
export async function initI18n(lng?: string): Promise<typeof i18next> {
  await i18next.use(initReactI18next).init({
    resources,
    lng: lng ?? (typeof navigator === 'undefined' ? 'en' : navigator.language.slice(0, 2)),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
  return i18next;
}

export { i18next };
