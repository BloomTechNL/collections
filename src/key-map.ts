import { encodeId, idOf, isKeyLike } from './key-id.js';
import { KeySet } from './key-set.js';

/**
 * A value that can be used as a `KeyMap` key.
 *
 * `key()` must be unique: two values with the same key are the same key.
 */
export interface Keyable {
  key(): string | number;
}

/**
 * A `KeyMap` key: a `Keyable` value, or a string or number used as its own key.
 *
 * A string or number key is the same key as a `Keyable` whose `key()` returns it.
 */
export type KeyLike = Keyable | string | number;

interface Entry<K, V> {
  readonly key: K;
  value: V;
}

/**
 * The read-only view of a `KeyMap`: everything except `set`, `delete` and
 * `clear`, like `ReadonlyMap`. Take this type in a parameter or field that must
 * not change the map. It is a type only: it does not stop the code that holds
 * the `KeyMap` from changing it.
 */
export interface ReadonlyKeyMap<K extends KeyLike, V>
  extends Iterable<[K, V]>, Keyable {
  readonly size: number;
  get(key: K): V | undefined;
  has(key: K): boolean;
  forEach(
    callback: (value: V, key: K, map: ReadonlyKeyMap<K, V>) => void,
    thisArg?: unknown,
  ): void;
  entries(): IterableIterator<[K, V]>;
  keys(): IterableIterator<K>;
  values(): IterableIterator<V>;
  /**
   * Returns a new KeySet with this map's keys, in insertion order. It is a copy:
   * later changes to the map don't affect it, and changing it doesn't affect
   * the map.
   */
  keySet(): KeySet<K>;
  /**
   * Returns a new KeySet with this map's values, in insertion order, compared by
   * `keyOf(value)` like a set from `KeySet.associateBy`. For a map whose values
   * are keyed by their own id, as in `users.valueSet((user) => user.id)`.
   * Throws an error when a value's `keyOf` is not the key it is stored under.
   * It is a copy, like `keySet`.
   */
  valueSet(keyOf: (value: V) => K): KeySet<V>;
  /**
   * Returns a new map with the entries whose value passes `predicate`, keeping
   * the original keys and their order. Does not change this map.
   */
  filterValues<S extends V>(
    predicate: (value: V, key: K) => value is S,
  ): KeyMap<K, S>;
  filterValues(predicate: (value: V, key: K) => boolean): KeyMap<K, V>;
  /**
   * Returns a new map with the same keys, in the same order, and each value
   * replaced by `transform(value, key)`. Does not change this map.
   */
  mapValues<U>(transform: (value: V, key: K) => U): KeyMap<K, U>;
  /**
   * Returns a new map with the entries whose key passes `predicate`, keeping
   * the original keys and their order. Does not change this map.
   */
  filterKeys<L extends K>(
    predicate: (key: K, value: V) => key is L,
  ): KeyMap<L, V>;
  filterKeys(predicate: (key: K, value: V) => boolean): KeyMap<K, V>;
  /**
   * Returns a new map with each key replaced by `transform(key, value)`, in
   * order. Throws an error when two entries get the same new key, so no value
   * is lost silently. Does not change this map.
   */
  mapKeys<L extends KeyLike>(transform: (key: K, value: V) => L): KeyMap<L, V>;
  /**
   * Returns this map's key, so a map can be a key or value in a `KeyMap` or
   * `KeySet`. Two maps get the same key when they have the same keys with the
   * same values, in any order. The values must be keys too: strings, numbers
   * or `Keyable` values, else it throws an error. The key follows the map's
   * contents, so don't change a map while it is used as a key.
   */
  key(): string;
}

/**
 * A map that compares keys by their `key()` instead of by reference. Strings
 * and numbers are also accepted as keys and compare by value.
 *
 * Iterates in insertion order, like `Map`. Setting an existing key keeps the
 * original key and replaces its value.
 */
export class KeyMap<K extends KeyLike, V> implements ReadonlyKeyMap<K, V> {
  private readonly items = new Map<string | number, Entry<K, V>>();

  constructor(entries?: Iterable<readonly [K, V]>) {
    if (entries === undefined) return;
    for (const [key, value] of entries) this.set(key, value);
  }

  /**
   * Creates a map from the given entries, like `Array.of`. For a duplicate key
   * the first key is kept and the last value wins. For an array in a variable,
   * prefer `KeyMap.from`: spreading a very large array can exceed the engine's
   * argument limit.
   */
  static of<K extends KeyLike, V>(
    this: void,
    ...entries: (readonly [K, V])[]
  ): KeyMap<K, V> {
    return new KeyMap(entries);
  }

  /**
   * Creates a map from an iterable of entries, like `Array.from`. Same as the
   * constructor, but can be passed as a function, as in `lists.map(KeyMap.from)`.
   */
  static from<K extends KeyLike, V>(
    this: void,
    entries: Iterable<readonly [K, V]>,
  ): KeyMap<K, V> {
    return new KeyMap(entries);
  }

  /**
   * Creates a map from `items`, keyed by `keyOf(item)`, with each item as its
   * value, in order. Throws an error when two items get the same key, so no
   * item is lost silently. Can be passed as a function.
   */
  static associateBy<T, K extends KeyLike>(
    this: void,
    items: Iterable<T>,
    keyOf: (item: T) => K,
  ): KeyMap<K, T> {
    const result = new KeyMap<K, T>();
    for (const item of items) {
      const key = keyOf(item);
      if (result.has(key)) {
        throw new Error('associateBy got two items with the same key.');
      }
      result.set(key, item);
    }
    return result;
  }

  /**
   * Creates a map from `keys`, with `valueOf(key)` as each key's value, in
   * order. Throws an error when two keys are the same, so no value is lost
   * silently. Can be passed as a function.
   */
  static associateWith<K extends KeyLike, V>(
    this: void,
    keys: Iterable<K>,
    valueOf: (key: K) => V,
  ): KeyMap<K, V> {
    const result = new KeyMap<K, V>();
    for (const key of keys) {
      if (result.has(key)) {
        throw new Error('associateWith got the same key twice.');
      }
      result.set(key, valueOf(key));
    }
    return result;
  }

  get size(): number {
    return this.items.size;
  }

  get(key: K): V | undefined {
    return this.items.get(idOf(key))?.value;
  }

  has(key: K): boolean {
    return this.items.has(idOf(key));
  }

  set(key: K, value: V): this {
    const id = idOf(key);
    const existing = this.items.get(id);
    if (existing === undefined) this.items.set(id, { key, value });
    else existing.value = value;
    return this;
  }

  delete(key: K): boolean {
    return this.items.delete(idOf(key));
  }

  clear(): void {
    this.items.clear();
  }

  forEach(
    callback: (value: V, key: K, map: this) => void,
    thisArg?: unknown,
  ): void {
    for (const entry of this.items.values()) {
      callback.call(thisArg, entry.value, entry.key, this);
    }
  }

  *entries(): IterableIterator<[K, V]> {
    for (const entry of this.items.values()) yield [entry.key, entry.value];
  }

  *keys(): IterableIterator<K> {
    for (const entry of this.items.values()) yield entry.key;
  }

  *values(): IterableIterator<V> {
    for (const entry of this.items.values()) yield entry.value;
  }

  keySet(): KeySet<K> {
    return new KeySet(this.keys());
  }

  valueSet(keyOf: (value: V) => K): KeySet<V> {
    for (const entry of this.items.values()) {
      if (this.items.get(idOf(keyOf(entry.value))) !== entry) {
        throw new Error('valueSet got a value whose key is not its entry key.');
      }
    }
    return KeySet.associateBy(this.values(), keyOf);
  }

  filterValues<S extends V>(
    predicate: (value: V, key: K) => value is S,
  ): KeyMap<K, S>;
  filterValues(predicate: (value: V, key: K) => boolean): KeyMap<K, V>;
  filterValues(predicate: (value: V, key: K) => boolean): KeyMap<K, V> {
    const result = new KeyMap<K, V>();
    for (const [key, value] of this) {
      if (predicate(value, key)) result.set(key, value);
    }
    return result;
  }

  mapValues<U>(transform: (value: V, key: K) => U): KeyMap<K, U> {
    const result = new KeyMap<K, U>();
    for (const [key, value] of this) result.set(key, transform(value, key));
    return result;
  }

  filterKeys<L extends K>(
    predicate: (key: K, value: V) => key is L,
  ): KeyMap<L, V>;
  filterKeys(predicate: (key: K, value: V) => boolean): KeyMap<K, V>;
  filterKeys(predicate: (key: K, value: V) => boolean): KeyMap<K, V> {
    const result = new KeyMap<K, V>();
    for (const [key, value] of this) {
      if (predicate(key, value)) result.set(key, value);
    }
    return result;
  }

  mapKeys<L extends KeyLike>(transform: (key: K, value: V) => L): KeyMap<L, V> {
    const result = new KeyMap<L, V>();
    for (const [key, value] of this) {
      const newKey = transform(key, value);
      if (result.has(newKey)) {
        throw new Error('mapKeys mapped two keys to the same key.');
      }
      result.set(newKey, value);
    }
    return result;
  }

  key(): string {
    const entries: [string, string][] = [];
    for (const [id, entry] of this.items) {
      if (!isKeyLike(entry.value)) {
        throw new Error(
          'key got a value that is not a string, number or Keyable.',
        );
      }
      entries.push([encodeId(id), encodeId(idOf(entry.value))]);
    }
    entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `Map{${entries.map(([k, v]) => `${k}:${v}`).join(',')}}`;
  }

  [Symbol.iterator](): IterableIterator<[K, V]> {
    return this.entries();
  }
}
