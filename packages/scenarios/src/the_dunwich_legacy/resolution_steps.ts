import { record, type ResolutionStep } from '@arkham/engine';
import { DUNWICH_STORY } from './story';

/**
 * Yog-Sothoth breaks through (Where Doom Awaits' R2, Lost in Time and Space's R4): it "tore apart
 * the barriers between worlds, and became one with all reality", each surviving investigator is
 * driven insane and the investigators lose the campaign.
 */
export const yogSothothBreaksThrough: readonly ResolutionStep[] = [
  record(DUNWICH_STORY.yogSothothBecameOneWithAllReality),
  { kind: 'markInsane', to: 'each' },
  { kind: 'endCampaign', result: 'lost' },
];
