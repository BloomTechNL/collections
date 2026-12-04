import { HashMap, type HashLike } from './hash-map.js';

/**
 * The read-only view of a `HashSet`: everything except `add`, `delete` and
 * `clear`, like `ReadonlySet`. Take this type in a parameter or field that must
 * not change the set. It is a type only: it does not stop the code that holds
 * the `HashSet` from changing it.
 */
export interface ReadonlyHashSet<T> extends Iterable<T> {
  readonly size: number;
  has(value: T): boolean;
  forEach(
    callback: (value: T, value2: T, set: ReadonlyHashSet<T>) => void,
    thisArg?: unknown,
  ): void;
  values(): IterableIterator<T>;
  /**
   * Returns a new set with the values that pass `predicate`, in insertion
   * order. Does not change this set.
   */
  filter<S extends T>(predicate: (value: T) => value is S): HashSet<S>;
  filter(predicate: (value: T) => boolean): HashSet<T>;
  /**
   * Returns a new set with `transform(value)` for each value, in insertion
   * order. Results with the same key collapse into one, keeping the first, so
   * the new set can be smaller. Does not change this set.
   */
  map<U extends HashLike<U>>(transform: (value: T) => U): HashSet<U>;
  /**
   * Returns a new set with every value of every iterable that `transform`
   * returns (an array, a set or any other iterable), in order. Results with the
   * same key collapse into one, keeping the first. A string is not accepted as
   * the iterable, so it is never split into characters. Does not change this
   * set.
   */
  flatMap<U extends HashLike<U>>(
    transform: (value: T) => Iterable<U> & object,
  ): HashSet<U>;
  /**
   * Returns a new set with this set's values followed by the values of `other`
   * (an array, a set or any other iterable) that this set does not have. For
   * values that are equal, this set's value is kept. `other` can hold another
   * type, which widens the result to `HashSet<T | U>`. In a set made by
   * `associateBy`, the values of `other` go through its `keyOf` too. Does not
   * change either.
   */
  union(other: Iterable<T>): HashSet<T>;
  union<U extends HashLike<U>>(other: Iterable<U>): HashSet<T | U>;
  /**
   * Returns a new set with this set's values that `other` (an array, a set or
   * any other iterable) also has, in this set's order. Does not change either.
   */
  intersection(other: Iterable<T>): HashSet<T>;
  /**
   * Returns a new set with this set's values that `other` (an array, a set or
   * any other iterable) does not have, in this set's order. Does not change
   * either.
   */
  difference(other: Iterable<T>): HashSet<T>;
  /**
   * Returns a new array with this set's values, in insertion order. Changing
   * the array does not change this set.
   */
  toArray(): T[];
}

/**
 * A set that compares values with `hash()` and `equals()` instead of by reference.
 * Strings and numbers are also accepted and compare by value.
 *
 * Iterates in insertion order, like `Set`. Adding an equal value keeps the
 * original one.
 *
 * `HashSet.associateBy` makes a set of values of any type, compared by a key
 * that a function you pass gives for each value.
 */
export class HashSet<T> implements ReadonlyHashSet<T> {
  private readonly items = new HashMap<HashLike, T>();
  private keyOf: (value: unknown) => HashLike = (value) => value as HashLike;

  constructor(values?: Iterable<T & HashLike>) {
    if (values === undefined) return;
    for (const value of values) this.add(value);
  }

  /**
   * Creates a set from the given values, like `Array.of`. Duplicates keep the
   * first one. For an array in a variable, prefer `HashSet.from`: spreading a very
   * large array can exceed the engine's argument limit.
   */
  static of<T extends HashLike<T>>(this: void, ...values: T[]): HashSet<T> {
    return new HashSet(values);
  }

  /**
   * Creates a set from an iterable, like `Array.from`. Same as the constructor,
   * but can be passed as a function, as in `lists.map(HashSet.from)`.
   */
  static from<T extends HashLike<T>>(
    this: void,
    values: Iterable<T>,
  ): HashSet<T> {
    return new HashSet(values);
  }

  /**
   * Creates a set of `items` that compares them by `keyOf(item)` instead of by
   * the items themselves, in order. The items can be of any type. Throws an
   * error when two items get equal keys, so no item is lost silently. Can be
   * passed as a function.
   *
   * The set keeps using `keyOf` in `has`, `add`, `delete`, `filter`, `union`,
   * `intersection` and `difference`. `map` and `flatMap` return a plain set.
   */
  static associateBy<T, K extends HashLike<K>>(
    this: void,
    items: Iterable<T>,
    keyOf: (item: T) => K,
  ): HashSet<T> {
    const result = HashSet.keyedBy<T>(keyOf);
    for (const item of items) {
      if (result.has(item)) {
        throw new Error('associateBy got two items with the same key.');
      }
      result.add(item);
    }
    return result;
  }

  private static keyedBy<T>(keyOf: (value: T) => HashLike): HashSet<T> {
    const result = new HashSet<T>();
    result.keyOf = keyOf as (value: unknown) => HashLike;
    return result;
  }

  get size(): number {
    return this.items.size;
  }

  has(value: T): boolean {
    return this.items.has(this.keyOf(value));
  }

  add(value: T): this {
    const key = this.keyOf(value);
    if (!this.items.has(key)) this.items.set(key, value);
    return this;
  }

  delete(value: T): boolean {
    return this.items.delete(this.keyOf(value));
  }

  clear(): void {
    this.items.clear();
  }

  forEach(
    callback: (value: T, value2: T, set: this) => void,
    thisArg?: unknown,
  ): void {
    for (const value of this.items.values()) {
      callback.call(thisArg, value, value, this);
    }
  }

  values(): IterableIterator<T> {
    return this.items.values();
  }

  filter<S extends T>(predicate: (value: T) => value is S): HashSet<S>;
  filter(predicate: (value: T) => boolean): HashSet<T>;
  filter(predicate: (value: T) => boolean): HashSet<T> {
    const result = HashSet.keyedBy<T>(this.keyOf);
    for (const value of this) if (predicate(value)) result.add(value);
    return result;
  }

  map<U extends HashLike<U>>(transform: (value: T) => U): HashSet<U> {
    const result = new HashSet<U>();
    for (const value of this) result.add(transform(value));
    return result;
  }

  flatMap<U extends HashLike<U>>(
    transform: (value: T) => Iterable<U> & object,
  ): HashSet<U> {
    const result = new HashSet<U>();
    for (const value of this) {
      for (const item of transform(value)) result.add(item);
    }
    return result;
  }

  union(other: Iterable<T>): HashSet<T>;
  union<U extends HashLike<U>>(other: Iterable<U>): HashSet<T | U>;
  union(other: Iterable<T>): HashSet<T> {
    const result = this.filter(() => true);
    for (const value of other) result.add(value);
    return result;
  }

  intersection(other: Iterable<T>): HashSet<T> {
    const others = HashSet.keyedBy<T>(this.keyOf).union(other);
    return this.filter((value) => others.has(value));
  }

  difference(other: Iterable<T>): HashSet<T> {
    const others = HashSet.keyedBy<T>(this.keyOf).union(other);
    return this.filter((value) => !others.has(value));
  }

  toArray(): T[] {
    return [...this.values()];
  }

  [Symbol.iterator](): IterableIterator<T> {
    return this.values();
  }
}
