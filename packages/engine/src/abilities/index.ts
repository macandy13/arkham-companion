// The engine's modules import abilities from here; the package index picks what scenarios see.
export * from './types';
export * from './windows';
export type { OpenedWindow } from './window_listeners';
export { passMarginMatters } from './test_windows';
export * from './resolve';
// Only what modules outside abilities/ import from here; the rest of conditions and references
// serves resolve, and a few helpers are imported from their file directly.
export { conditionHolds, countOnTable } from './conditions';
export { missingCopies } from './references';
export * from './objectives';
export * from './dsl';
export * from './trigger_summary';
