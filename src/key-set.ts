import { KeyMap, type KeyLike } from './key-map.js';

/**
 * The read-only view of a `KeySet`: everything except `add`, `delete` and
 * `clear`, like `ReadonlySet`. Take this type in a parameter or field that must
 * not change the set. It is a type only: it does not stop the code that holds
 * the `KeySet` from changing it.
 */
export interface ReadonlyKeySet<T extends KeyLike> extends Iterable<T> {
  readonly size: number;
  has(value: T): boolean;
  forEach(
    callback: (value: T, value2: T, set: ReadonlyKeySet<T>) => void,
    thisArg?: unknown,
  ): void;
  values(): IterableIterator<T>;
  /**
   * Returns a new set with the values that pass `predicate`, in insertion
   * order. Does not change this set.
   */
  filter<S extends T>(predicate: (value: T) => value is S): KeySet<S>;
  filter(predicate: (value: T) => boolean): KeySet<T>;
  /**
   * Returns a new set with `transform(value)` for each value, in insertion
   * order. Results with the same key collapse into one, keeping the first, so
   * the new set can be smaller. Does not change this set.
   */
  map<U extends KeyLike>(transform: (value: T) => U): KeySet<U>;
  /**
   * Returns a new set with every value of every iterable that `transform`
   * returns (an array, a set or any other iterable), in order. Results with the
   * same key collapse into one, keeping the first. A string is not accepted as
   * the iterable, so it is never split into characters. Does not change this
   * set.
   */
  flatMap<U extends KeyLike>(
    transform: (value: T) => Iterable<U> & object,
  ): KeySet<U>;
  /**
   * Returns a new set with this set's values followed by the values of `other`
   * (an array, a set or any other iterable) that this set does not have. For
   * values with the same key, this set's value is kept. Does not change either.
   */
  union<U extends KeyLike>(other: Iterable<U>): KeySet<T | U>;
  /**
   * Returns a new set with this set's values that `other` (an array, a set or
   * any other iterable) also has, in this set's order. Does not change either.
   */
  intersection(other: Iterable<T>): KeySet<T>;
  /**
   * Returns a new set with this set's values that `other` (an array, a set or
   * any other iterable) does not have, in this set's order. Does not change
   * either.
   */
  difference(other: Iterable<T>): KeySet<T>;
  /**
   * Returns a new array with this set's values, in insertion order. Changing
   * the array does not change this set.
   */
  toArray(): T[];
}

/**
 * A set that compares values by their `key()` instead of by reference. Strings
 * and numbers are also accepted and compare by value.
 *
 * Iterates in insertion order, like `Set`. Adding a value with an existing key
 * keeps the original one.
 */
export class KeySet<T extends KeyLike> implements ReadonlyKeySet<T> {
  private readonly items = new KeyMap<T, T>();

  constructor(values?: Iterable<T>) {
    if (values === undefined) return;
    for (const value of values) this.add(value);
  }

  /**
   * Creates a set from the given values, like `Array.of`. Duplicates keep the
   * first one. For an array in a variable, prefer `KeySet.from`: spreading a very
   * large array can exceed the engine's argument limit.
   */
  static of<T extends KeyLike>(this: void, ...values: T[]): KeySet<T> {
    return new KeySet(values);
  }

  /**
   * Creates a set from an iterable, like `Array.from`. Same as the constructor,
   * but can be passed as a function, as in `lists.map(KeySet.from)`.
   */
  static from<T extends KeyLike>(this: void, values: Iterable<T>): KeySet<T> {
    return new KeySet(values);
  }

  get size(): number {
    return this.items.size;
  }

  has(value: T): boolean {
    return this.items.has(value);
  }

  add(value: T): this {
    if (!this.items.has(value)) this.items.set(value, value);
    return this;
  }

  delete(value: T): boolean {
    return this.items.delete(value);
  }

  clear(): void {
    this.items.clear();
  }

  forEach(
    callback: (value: T, value2: T, set: this) => void,
    thisArg?: unknown,
  ): void {
    for (const value of this.items.keys()) {
      callback.call(thisArg, value, value, this);
    }
  }

  values(): IterableIterator<T> {
    return this.items.keys();
  }

  filter<S extends T>(predicate: (value: T) => value is S): KeySet<S>;
  filter(predicate: (value: T) => boolean): KeySet<T>;
  filter(predicate: (value: T) => boolean): KeySet<T> {
    const result = new KeySet<T>();
    for (const value of this) if (predicate(value)) result.add(value);
    return result;
  }

  map<U extends KeyLike>(transform: (value: T) => U): KeySet<U> {
    const result = new KeySet<U>();
    for (const value of this) result.add(transform(value));
    return result;
  }

  flatMap<U extends KeyLike>(
    transform: (value: T) => Iterable<U> & object,
  ): KeySet<U> {
    const result = new KeySet<U>();
    for (const value of this) {
      for (const item of transform(value)) result.add(item);
    }
    return result;
  }

  union<U extends KeyLike>(other: Iterable<U>): KeySet<T | U> {
    const result = new KeySet<T | U>(this);
    for (const value of other) result.add(value);
    return result;
  }

  intersection(other: Iterable<T>): KeySet<T> {
    const others = new KeySet(other);
    return this.filter((value) => others.has(value));
  }

  difference(other: Iterable<T>): KeySet<T> {
    const others = new KeySet(other);
    return this.filter((value) => !others.has(value));
  }

  toArray(): T[] {
    return [...this.values()];
  }

  [Symbol.iterator](): IterableIterator<T> {
    return this.values();
  }
}
