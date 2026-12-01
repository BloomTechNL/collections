/**
 * A value that can be used as a `HashMap` key.
 *
 * Equal values must have the same hash. Different values may share a hash;
 * `equals` tells them apart.
 */
export interface Hashable<T = unknown> {
  hash(): number;
  equals(other: T): boolean;
}

interface Entry<K, V> {
  readonly key: K;
  value: V;
}

/**
 * A map that compares keys with `hash()` and `equals()` instead of by reference.
 *
 * Iterates in insertion order, like `Map`. Setting an existing key keeps the
 * original key and replaces its value.
 */
export class HashMap<K extends Hashable<K>, V> implements Iterable<[K, V]> {
  private readonly buckets = new Map<number, Entry<K, V>[]>();
  private readonly order = new Set<Entry<K, V>>();

  constructor(entries?: Iterable<readonly [K, V]>) {
    if (entries === undefined) return;
    for (const [key, value] of entries) this.set(key, value);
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
    const hash = key.hash();
    const bucket = this.buckets.get(hash);
    if (bucket === undefined) this.buckets.set(hash, [entry]);
    else bucket.push(entry);
    this.order.add(entry);
    return this;
  }

  delete(key: K): boolean {
    const hash = key.hash();
    const bucket = this.buckets.get(hash);
    if (bucket === undefined) return false;

    const index = bucket.findIndex((entry) => entry.key.equals(key));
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

  forEach(callback: (value: V, key: K, map: this) => void): void {
    for (const entry of this.order) callback(entry.value, entry.key, this);
  }

  *entries(): Generator<[K, V], undefined, undefined> {
    for (const entry of this.order) yield [entry.key, entry.value];
  }

  *keys(): Generator<K, undefined, undefined> {
    for (const entry of this.order) yield entry.key;
  }

  *values(): Generator<V, undefined, undefined> {
    for (const entry of this.order) yield entry.value;
  }

  [Symbol.iterator](): Generator<[K, V], undefined, undefined> {
    return this.entries();
  }

  private find(key: K): Entry<K, V> | undefined {
    return this.buckets.get(key.hash())?.find((entry) => entry.key.equals(key));
  }
}
