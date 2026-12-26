import { toCardCode, type CardCode, type InvestigatorDef } from '@arkham/carddata';
import type { InvestigatorCard } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { InvestigatorArt } from '../investigators/InvestigatorArt';
import '../investigators/investigators.css';
import { newGameFacts, setupQuestions } from './setupQuestions';
import { chosenCampaign, chosenScenario, setupAskedFor, type WizardChoices } from './wizardState';

interface SummaryStepProps {
  readonly choices: WizardChoices;
  /** The chosen investigator cards in seat order. */
  readonly investigators: readonly InvestigatorCard[];
  /**
   * In a campaign whose first scenario is played by stand-ins: all of them (`standInCatalog`) and
   * the one each seat plays, in seat order (`standInsFor`).
   */
  readonly standIns?: {
    readonly all: readonly InvestigatorDef[];
    readonly picked: readonly InvestigatorCard[];
  };
  /** The stand-ins picked for the seats, in seat order. */
  readonly onStandInsChange?: (picked: CardCode[]) => void;
}

/**
 * Last wizard step: what will be started, so the players can check it before confirming, with the
 * answer to each setup question (`setupQuestions`). Each
 * investigator shows as a round portrait like home's covers (`TeamPortraits`), their initial until
 * the picture loads and for good when it fails, beside their name, health and sanity. When the
 * campaign's first scenario is played by stand-ins, each team member picks the one they play there
 * (a segmented row each); picking one another seat has swaps the two.
 */
export function SummaryStep({
  choices,
  investigators,
  standIns,
  onStandInsChange,
}: SummaryStepProps) {
  const { t } = useTranslation();
  const scenario = chosenScenario(choices);
  const target = chosenCampaign(choices) ?? scenario;
  const asked = setupAskedFor(choices);

  return (
    <dl aria-label={t('wizard.steps.summary')}>
      <dt>{t(choices.mode === 'campaign' ? 'wizard.campaign' : 'wizard.scenario')}</dt>
      <dd>{target && t(target.nameKey)}</dd>
      <dt>{t('wizard.difficulty')}</dt>
      <dd>{t(`wizard.difficulties.${choices.difficulty}`)}</dd>
      {asked &&
        setupQuestions(
          asked.definition.setup,
          newGameFacts(asked.definition, choices.difficulty, choices.seats.length),
          choices.setupChoices,
        ).map(({ question, answer }) => [
          <dt key={`${question.key}:question`}>{t(question.key)}</dt>,
          <dd key={`${question.key}:answer`}>{t(answer)}</dd>,
        ])}
      <dt>{t('investigators.title')}</dt>
      <dd>
        <ol>
          {investigators.map((investigator) => (
            <li key={investigator.code}>
              <span data-initial={investigator.name.slice(0, 1)}>
                <InvestigatorArt image={investigator.imageSrc} />
              </span>
              {t('wizard.investigatorLine', {
                name: investigator.name,
                health: investigator.health,
                sanity: investigator.sanity,
              })}
            </li>
          ))}
        </ol>
      </dd>
      {standIns && (
        <>
          <dt>{t('wizard.standIns', { scenario: scenario && t(scenario.nameKey) })}</dt>
          <dd>
            {investigators.map((member, seat) => (
              <fieldset key={member.code} data-segmented>
                <legend>{member.name}</legend>
                {standIns.all.map((standIn) => (
                  <label key={standIn.code}>
                    <input
                      type="radio"
                      name={`stand-in-${seat}`}
                      checked={standIns.picked[seat]?.code === standIn.code}
                      onChange={() =>
                        onStandInsChange?.(swapped(standIns.picked, seat, standIn.code))
                      }
                    />
                    {standIn.name}
                  </label>
                ))}
              </fieldset>
            ))}
          </dd>
        </>
      )}
    </dl>
  );
}

/** `picked` with `code` at `seat`; the seat that had it, if any, takes `seat`'s old one. */
function swapped(picked: readonly InvestigatorCard[], seat: number, code: CardCode): CardCode[] {
  const codes = picked.map((card) => toCardCode(card.code));
  const other = codes.indexOf(code);
  const previous = codes[seat];
  if (other >= 0 && previous !== undefined) codes[other] = previous;
  codes[seat] = code;
  return codes;
}
