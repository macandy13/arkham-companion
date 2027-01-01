import type { ChaosToken } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import './chaos_tokens.css';

/**
 * A chaos token as it lies on the table (MD.8c), in the player's token set (`TokenSet`): the
 * cardboard set's black disc with an ivory rim, or the enamel set's dark disc in a colour per
 * symbol, black for the numbers. A number token writes its number, a symbol token draws the game's
 * symbol, its name kept for screen readers only (`chaos_tokens.css`). The faces are our own:
 * the cardboard drawn by `design/design_language/tokens/gen_chaos_files.py` in the project library,
 * the enamel rendered by `design/atmospheric_looks/render/tk_set.py`. Used
 * wherever a chaos token shows: the skill test's drawn tokens, the chaos bag and the campaign log.
 * The stylesheet where it is used sets its size (`--chaos-token-size`). `named={false}` draws the
 * face alone, as decoration inside a control whose own name says what it is (the header's chaos
 * bag): a name inside would count as visible text that the control's name lacks.
 */
export function ChaosTokenFace({ token, named = true }: { token: ChaosToken; named?: boolean }) {
  const { t } = useTranslation();
  return <span data-chaos-face={token}>{named && t(`chaosToken.${token}`)}</span>;
}
