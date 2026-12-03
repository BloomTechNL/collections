import { HashMap, type HashLike } from './hash-map.js';

/**
 * A set that compares values with `hash()` and `equals()` instead of by reference.
 * Strings and numbers are also accepted and compare by value.
 *
 * Iterates in insertion order, like `Set`. Adding an equal value keeps the
 * original one.
 */
export class HashSet<T extends HashLike<T>> implements Iterable<T> {
  private readonly items = new HashMap<T, T>();

  constructor(values?: Iterable<T>) {
    if (values === undefined) return;
    for (const value of values) this.add(value);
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

  forEach(callback: (value: T, set: this) => void): void {
    for (const value of this.items.keys()) callback(value, this);
  }

  values(): Generator<T, undefined, undefined> {
    return this.items.keys();
  }

  [Symbol.iterator](): Generator<T, undefined, undefined> {
    return this.values();
  }
}
