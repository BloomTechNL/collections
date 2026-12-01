/**
 * A value that can be used as a `KeyMap` key.
 *
 * `key()` must be unique: two values with the same key are the same key.
 */
export interface Keyable {
  key(): string | number;
}

interface Entry<K, V> {
  readonly key: K;
  value: V;
}

/**
 * A map that compares keys by their `key()` instead of by reference.
 *
 * Iterates in insertion order, like `Map`. Setting an existing key keeps the
 * original key and replaces its value.
 */
export class KeyMap<K extends Keyable, V> implements Iterable<[K, V]> {
  private readonly items = new Map<string | number, Entry<K, V>>();

  constructor(entries?: Iterable<readonly [K, V]>) {
    if (entries === undefined) return;
    for (const [key, value] of entries) this.set(key, value);
  }

  get size(): number {
    return this.items.size;
  }

  get(key: K): V | undefined {
    return this.items.get(key.key())?.value;
  }

  has(key: K): boolean {
    return this.items.has(key.key());
  }

  set(key: K, value: V): this {
    const id = key.key();
    const existing = this.items.get(id);
    if (existing === undefined) this.items.set(id, { key, value });
    else existing.value = value;
    return this;
  }

  delete(key: K): boolean {
    return this.items.delete(key.key());
  }

  clear(): void {
    this.items.clear();
  }

  forEach(callback: (value: V, key: K, map: this) => void): void {
    for (const entry of this.items.values()) {
      callback(entry.value, entry.key, this);
    }
  }

  *entries(): Generator<[K, V], undefined, undefined> {
    for (const entry of this.items.values()) yield [entry.key, entry.value];
  }

  *keys(): Generator<K, undefined, undefined> {
    for (const entry of this.items.values()) yield entry.key;
  }

  *values(): Generator<V, undefined, undefined> {
    for (const entry of this.items.values()) yield entry.value;
  }

  [Symbol.iterator](): Generator<[K, V], undefined, undefined> {
    return this.entries();
  }
}
