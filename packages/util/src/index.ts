/**
 * Generic string, array, object and date helpers shared by all packages. Nothing in
 * here knows about the game: a helper that needs a card, an investigator or any
 * other domain type belongs next to that entity instead.
 */
export * from './array';
export * from './assert';
export * from './date';
export * from './number';
export * from './object';
export * from './string';
