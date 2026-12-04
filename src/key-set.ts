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

  [Symbol.iterator](): IterableIterator<T> {
    return this.values();
  }
}
