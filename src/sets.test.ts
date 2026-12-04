import { describe, it, expect } from 'vitest';
import type { Hashable } from './hash-map.js';
import { HashSet, type ReadonlyHashSet } from './hash-set.js';
import type { Keyable } from './key-map.js';
import { KeySet, type ReadonlyKeySet } from './key-set.js';

class Point implements Hashable<Point> {
  readonly x: number;
  readonly y: number;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  hash(): number {
    return 0;
  }

  equals(other: Point): boolean {
    return this.x === other.x && this.y === other.y;
  }
}

class UserId implements Keyable {
  readonly value: string;

  constructor(value: string) {
    this.value = value;
  }

  key(): string {
    return this.value;
  }
}

describe('HashSet', () => {
  it('should contain an equal but different value', () => {
    const set = new HashSet([new Point(1, 2)]);
    expect(set.has(new Point(1, 2))).toBe(true);
    expect(set.has(new Point(2, 1))).toBe(false);
  });

  it('should ignore an equal value and keep the original', () => {
    const original = new Point(1, 2);
    const set = new HashSet([original]).add(new Point(1, 2));

    expect(set.size).toBe(1);
    expect([...set][0]).toBe(original);
  });

  it('should delete by an equal value', () => {
    const set = new HashSet([new Point(1, 2), new Point(3, 4)]);

    expect(set.delete(new Point(1, 2))).toBe(true);
    expect(set.delete(new Point(1, 2))).toBe(false);
    expect([...set]).toEqual([new Point(3, 4)]);
  });

  it('should iterate in insertion order and support forEach and clear', () => {
    const a = new Point(5, 0);
    const b = new Point(1, 0);
    const set = new HashSet([a, b]);
    const seen: unknown[] = [];
    set.forEach((value, value2, s) => seen.push([value, value2, s]));

    expect([...set.values()]).toEqual([a, b]);
    expect(seen).toEqual([
      [a, a, set],
      [b, b, set],
    ]);

    set.clear();
    expect(set.size).toBe(0);
  });
});

describe('KeySet', () => {
  it('should contain a value with the same key', () => {
    const set = new KeySet([new UserId('u1')]);
    expect(set.has(new UserId('u1'))).toBe(true);
    expect(set.has(new UserId('u2'))).toBe(false);
  });

  it('should ignore a value with an existing key and keep the original', () => {
    const original = new UserId('u1');
    const set = new KeySet([original]).add(new UserId('u1'));

    expect(set.size).toBe(1);
    expect([...set][0]).toBe(original);
  });

  it('should delete by key', () => {
    const set = new KeySet([new UserId('u1')]);

    expect(set.delete(new UserId('u1'))).toBe(true);
    expect(set.delete(new UserId('u1'))).toBe(false);
    expect(set.size).toBe(0);
  });

  it('should iterate in insertion order and support forEach and clear', () => {
    const b = new UserId('b');
    const a = new UserId('a');
    const set = new KeySet([b, a]);
    const seen: unknown[] = [];
    set.forEach((value, value2, s) => seen.push([value, value2, s]));

    expect([...set.values()]).toEqual([b, a]);
    expect(seen).toEqual([
      [b, b, set],
      [a, a, set],
    ]);

    set.clear();
    expect(set.size).toBe(0);
  });
});

describe('sets of strings and numbers', () => {
  it('should treat equal strings and numbers as the same value', () => {
    for (const set of [
      new HashSet<string | number>(['a', 1, 'a', 1]),
      new KeySet<string | number>(['a', 1, 'a', 1]),
    ]) {
      expect(set.size).toBe(2);
      expect(set.has('a')).toBe(true);
      expect(set.has(1)).toBe(true);
      expect(set.has('1')).toBe(false);
      expect([...set]).toEqual(['a', 1]);
    }
  });
});

describe('forEach thisArg', () => {
  it('should call the set callback with thisArg as this', () => {
    for (const set of [new HashSet<string>(['a']), new KeySet<string>(['a'])]) {
      const context = { seen: [] as string[] };
      set.forEach(function (this: typeof context, value) {
        this.seen.push(value);
      }, context);

      expect(context.seen).toEqual(['a']);
    }
  });
});

describe('readonly types', () => {
  it('should accept the mutable collections where a readonly one is expected', () => {
    const count = (
      set: ReadonlyHashSet<string> | ReadonlyKeySet<string>,
    ): number => set.size;

    expect(count(new HashSet(['a', 'b']))).toBe(2);
    expect(count(new KeySet(['a']))).toBe(1);
  });
});

describe('HashSet static constructors', () => {
  it('should create a set from values with of, keeping the first duplicate', () => {
    const set = HashSet.of('b', 'a', 'b');

    expect(set).toBeInstanceOf(HashSet);
    expect([...set]).toEqual(['b', 'a']);
  });

  it('should create a set from a spread array with of', () => {
    const values = ['a', 'b', 'a'];

    expect([...HashSet.of(...values)]).toEqual(['a', 'b']);
  });

  it('should create a set from any iterable with from', () => {
    const set = HashSet.from(new Set(['a', 'b']).values());

    expect(set).toBeInstanceOf(HashSet);
    expect([...set]).toEqual(['a', 'b']);
  });

  it('should work as an unbound function', () => {
    const sets = [['a', 'a'], ['b']].map(HashSet.from);

    expect(sets.map((set) => set.size)).toEqual([1, 1]);
  });
});

describe('KeySet static constructors', () => {
  it('should create a set from values with of, keeping the first duplicate', () => {
    const set = KeySet.of('b', 'a', 'b');

    expect(set).toBeInstanceOf(KeySet);
    expect([...set]).toEqual(['b', 'a']);
  });

  it('should create a set from a spread array with of', () => {
    const values = ['a', 'b', 'a'];

    expect([...KeySet.of(...values)]).toEqual(['a', 'b']);
  });

  it('should create a set from any iterable with from', () => {
    const set = KeySet.from(new Set(['a', 'b']).values());

    expect(set).toBeInstanceOf(KeySet);
    expect([...set]).toEqual(['a', 'b']);
  });

  it('should work as an unbound function', () => {
    const sets = [['a', 'a'], ['b']].map(KeySet.from);

    expect(sets.map((set) => set.size)).toEqual([1, 1]);
  });
});
