import type { KeyLike } from './key-map.js';

/** The id a `KeyMap` or `KeySet` compares a key by. */
export function idOf(key: KeyLike): string | number {
  return typeof key === 'string' || typeof key === 'number' ? key : key.key();
}

/**
 * Writes an id as text that tells strings and numbers apart: a string is
 * quoted, a number is not. `NaN`, `Infinity` and `-Infinity` stay distinct, and
 * `-0` is written as `0`, matching how `Map` compares them.
 */
export function encodeId(id: string | number): string {
  return typeof id === 'number' ? String(id) : JSON.stringify(id);
}

export function isKeyLike(value: unknown): value is KeyLike {
  return (
    typeof value === 'string' ||
    typeof value === 'number' ||
    (typeof value === 'object' &&
      value !== null &&
      typeof (value as { key?: unknown }).key === 'function')
  );
}
