import { HashSet } from './hash-set.js';

/**
 * A value that can be used as a `HashMap` key.
 *
 * Equal values must have the same hash. Different values may share a hash;
 * `equals` tells them apart.
 *
 * `equals` is only called with another `Hashable` key from the same collection
 * that has the same hash. In a collection whose keys are of several types,
 * that key can be of a different type than `T`, so `equals` must return
 * `false` for a value it does not recognise instead of throwing.
 */
export interface Hashable<T = unknown> {
  hash(): number;
  equals(other: T): boolean;
}

/**
 * A `HashMap` key: a `Hashable` value, or a string or number compared by value.
 */
export type HashLike<T = unknown> = Hashable<T> | string | number;

function isPrimitive(key: unknown): key is string | number {
  return typeof key === 'string' || typeof key === 'number';
}

function hashOf(key: HashLike): string | number {
  return isPrimitive(key) ? key : key.hash();
}

function same<K extends HashLike<K>>(a: K, b: K): boolean {
  if (isPrimitive(a) || isPrimitive(b)) {
    // SameValueZero, like `Map`: NaN equals NaN and 0 equals -0.
    return a === b || (a !== a && b !== b);
  }
  return a.equals(b);
}

interface Entry<K, V> {
  readonly key: K;
  value: V;
}

/**
 * The read-only view of a `HashMap`: everything except `set`, `delete` and
 * `clear`, like `ReadonlyMap`. Take this type in a parameter or field that must
 * not change the map. It is a type only: it does not stop the code that holds
 * the `HashMap` from changing it.
 */
export interface ReadonlyHashMap<K extends HashLike<K>, V> extends Iterable<
  [K, V]
> {
  readonly size: number;
  get(key: K): V | undefined;
  has(key: K): boolean;
  forEach(
    callback: (value: V, key: K, map: ReadonlyHashMap<K, V>) => void,
    thisArg?: unknown,
  ): void;
  entries(): IterableIterator<[K, V]>;
  keys(): IterableIterator<K>;
  values(): IterableIterator<V>;
  /**
   * Returns a new HashSet with this map's keys, in insertion order. It is a copy:
   * later changes to the map don't affect it, and changing it doesn't affect
   * the map.
   */
  keySet(): HashSet<K>;
  /**
   * Returns a new HashSet with this map's values, in insertion order, compared by
   * `keyOf(value)` like a set from `HashSet.associateBy`. For a map whose values
   * are keyed by their own id, as in `users.valueSet((user) => user.id)`.
   * Throws an error when a value's `keyOf` is not the key it is stored under.
   * It is a copy, like `keySet`.
   */
  valueSet(keyOf: (value: V) => K): HashSet<V>;
  /**
   * Returns a new map with the entries whose value passes `predicate`, keeping
   * the original keys and their order. Does not change this map.
   */
  filterValues<S extends V>(
    predicate: (value: V, key: K) => value is S,
  ): HashMap<K, S>;
  filterValues(predicate: (value: V, key: K) => boolean): HashMap<K, V>;
  /**
   * Returns a new map with the same keys, in the same order, and each value
   * replaced by `transform(value, key)`. Does not change this map.
   */
  mapValues<U>(transform: (value: V, key: K) => U): HashMap<K, U>;
  /**
   * Returns a new map with the entries whose key passes `predicate`, keeping
   * the original keys and their order. Does not change this map.
   */
  filterKeys<L extends K>(
    predicate: (key: K, value: V) => key is L,
  ): HashMap<L, V>;
  filterKeys(predicate: (key: K, value: V) => boolean): HashMap<K, V>;
  /**
   * Returns a new map with each key replaced by `transform(key, value)`, in
   * order. Throws an error when two entries get the same new key, so no value
   * is lost silently. Does not change this map.
   */
  mapKeys<L extends HashLike<L>>(
    transform: (key: K, value: V) => L,
  ): HashMap<L, V>;
}

/**
 * A map that compares keys with `hash()` and `equals()` instead of by reference.
 * Strings and numbers are also accepted as keys and compare by value.
 *
 * Iterates in insertion order, like `Map`. Setting an existing key keeps the
 * original key and replaces its value.
 */
export class HashMap<K extends HashLike<K>, V> implements ReadonlyHashMap<
  K,
  V
> {
  private readonly buckets = new Map<string | number, Entry<K, V>[]>();
  private readonly order = new Set<Entry<K, V>>();

  constructor(entries?: Iterable<readonly [K, V]>) {
    if (entries === undefined) return;
    for (const [key, value] of entries) this.set(key, value);
  }

  /**
   * Creates a map from the given entries, like `Array.of`. For a duplicate key
   * the first key is kept and the last value wins. For an array in a variable,
   * prefer `HashMap.from`: spreading a very large array can exceed the engine's
   * argument limit.
   */
  static of<K extends HashLike<K>, V>(
    this: void,
    ...entries: (readonly [K, V])[]
  ): HashMap<K, V> {
    return new HashMap(entries);
  }

  /**
   * Creates a map from an iterable of entries, like `Array.from`. Same as the
   * constructor, but can be passed as a function, as in `lists.map(HashMap.from)`.
   */
  static from<K extends HashLike<K>, V>(
    this: void,
    entries: Iterable<readonly [K, V]>,
  ): HashMap<K, V> {
    return new HashMap(entries);
  }

  /**
   * Creates a map from `items`, keyed by `keyOf(item)`, with each item as its
   * value, in order. Throws an error when two items get the same key, so no
   * item is lost silently. Can be passed as a function.
   */
  static associateBy<T, K extends HashLike<K>>(
    this: void,
    items: Iterable<T>,
    keyOf: (item: T) => K,
  ): HashMap<K, T> {
    const result = new HashMap<K, T>();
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
  static associateWith<K extends HashLike<K>, V>(
    this: void,
    keys: Iterable<K>,
    valueOf: (key: K) => V,
  ): HashMap<K, V> {
    const result = new HashMap<K, V>();
    for (const key of keys) {
      if (result.has(key)) {
        throw new Error('associateWith got the same key twice.');
      }
      result.set(key, valueOf(key));
    }
    return result;
  }

  get size(): number {
    return this.order.size;
  }

  get(key: K): V | undefined {
    return this.find(key)?.value;
  }

  has(key: K): boolean {
    return this.find(key) !== undefined;
  }

  set(key: K, value: V): this {
    const existing = this.find(key);
    if (existing !== undefined) {
      existing.value = value;
      return this;
    }

    const entry: Entry<K, V> = { key, value };
    const hash = hashOf(key);
    const bucket = this.buckets.get(hash);
    if (bucket === undefined) this.buckets.set(hash, [entry]);
    else bucket.push(entry);
    this.order.add(entry);
    return this;
  }

  delete(key: K): boolean {
    const hash = hashOf(key);
    const bucket = this.buckets.get(hash);
    if (bucket === undefined) return false;

    const index = bucket.findIndex((entry) => same(entry.key, key));
    const entry = bucket[index];
    if (entry === undefined) return false;

    bucket.splice(index, 1);
    if (bucket.length === 0) this.buckets.delete(hash);
    this.order.delete(entry);
    return true;
  }

  clear(): void {
    this.buckets.clear();
    this.order.clear();
  }

  forEach(
    callback: (value: V, key: K, map: this) => void,
    thisArg?: unknown,
  ): void {
    for (const entry of this.order) {
      callback.call(thisArg, entry.value, entry.key, this);
    }
  }

  *entries(): IterableIterator<[K, V]> {
    for (const entry of this.order) yield [entry.key, entry.value];
  }

  *keys(): IterableIterator<K> {
    for (const entry of this.order) yield entry.key;
  }

  *values(): IterableIterator<V> {
    for (const entry of this.order) yield entry.value;
  }

  keySet(): HashSet<K> {
    return new HashSet(this.keys());
  }

  valueSet(keyOf: (value: V) => K): HashSet<V> {
    for (const entry of this.order) {
      if (!same(keyOf(entry.value), entry.key)) {
        throw new Error('valueSet got a value whose key is not its entry key.');
      }
    }
    return HashSet.associateBy(this.values(), keyOf);
  }

  filterValues<S extends V>(
    predicate: (value: V, key: K) => value is S,
  ): HashMap<K, S>;
  filterValues(predicate: (value: V, key: K) => boolean): HashMap<K, V>;
  filterValues(predicate: (value: V, key: K) => boolean): HashMap<K, V> {
    const result = new HashMap<K, V>();
    for (const [key, value] of this) {
      if (predicate(value, key)) result.set(key, value);
    }
    return result;
  }

  mapValues<U>(transform: (value: V, key: K) => U): HashMap<K, U> {
    const result = new HashMap<K, U>();
    for (const [key, value] of this) result.set(key, transform(value, key));
    return result;
  }

  filterKeys<L extends K>(
    predicate: (key: K, value: V) => key is L,
  ): HashMap<L, V>;
  filterKeys(predicate: (key: K, value: V) => boolean): HashMap<K, V>;
  filterKeys(predicate: (key: K, value: V) => boolean): HashMap<K, V> {
    const result = new HashMap<K, V>();
    for (const [key, value] of this) {
      if (predicate(key, value)) result.set(key, value);
    }
    return result;
  }

  mapKeys<L extends HashLike<L>>(
    transform: (key: K, value: V) => L,
  ): HashMap<L, V> {
    const result = new HashMap<L, V>();
    for (const [key, value] of this) {
      const newKey = transform(key, value);
      if (result.has(newKey)) {
        throw new Error('mapKeys mapped two keys to the same key.');
      }
      result.set(newKey, value);
    }
    return result;
  }

  [Symbol.iterator](): IterableIterator<[K, V]> {
    return this.entries();
  }

  private find(key: K): Entry<K, V> | undefined {
    return this.buckets.get(hashOf(key))?.find((entry) => same(entry.key, key));
  }
}
