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

describe('KeySet filter and map', () => {
  it('should filter into a new set in insertion order', () => {
    const u3 = new UserId('u3');
    const u1 = new UserId('u1');
    const set = KeySet.of(u3, new UserId('u2'), u1);

    const filtered = set.filter((id) => id.value !== 'u2');

    expect(filtered).toBeInstanceOf(KeySet);
    expect([...filtered]).toEqual([u3, u1]);
    expect(set.size).toBe(3);
  });

  it('should narrow the type with a type guard', () => {
    const set = KeySet.of<UserId | string>(new UserId('u1'), 'a');

    const strings: KeySet<string> = set.filter(
      (value): value is string => typeof value === 'string',
    );

    expect([...strings]).toEqual(['a']);
  });

  it('should map into a new set, keeping the first of results with the same key', () => {
    const set = KeySet.of('ada', 'grace', 'alan');

    const initials = set.map((name) => new UserId(name.charAt(0)));

    expect(initials).toBeInstanceOf(KeySet);
    expect([...initials].map((id) => id.value)).toEqual(['a', 'g']);
    expect(set.size).toBe(3);
  });

  it('should filter and map from a read-only view', () => {
    const view: ReadonlyKeySet<number> = KeySet.of(1, 2, 3);

    expect([...view.filter((n) => n > 1).map((n) => n * 10)]).toEqual([20, 30]);
  });
});

describe('HashSet filter and map', () => {
  it('should filter into a new set in insertion order', () => {
    const b = new Point(1, 2);
    const a = new Point(0, 0);
    const set = HashSet.of(b, new Point(5, 5), a);

    const filtered = set.filter((p) => p.x < 5);

    expect(filtered).toBeInstanceOf(HashSet);
    expect([...filtered]).toEqual([b, a]);
    expect(set.size).toBe(3);
  });

  it('should narrow the type with a type guard', () => {
    const set = HashSet.of<Point | string>(new Point(0, 0), 'a');

    const strings: HashSet<string> = set.filter(
      (value): value is string => typeof value === 'string',
    );

    expect([...strings]).toEqual(['a']);
  });

  it('should map into a new set, keeping the first of results that are equal', () => {
    const set = HashSet.of(new Point(1, 2), new Point(1, 3), new Point(4, 2));

    const columns = set.map((p) => new Point(p.x, 0));

    expect(columns).toBeInstanceOf(HashSet);
    expect([...columns].map((p) => p.x)).toEqual([1, 4]);
  });

  it('should filter and map from a read-only view', () => {
    const view: ReadonlyHashSet<number> = HashSet.of(1, 2, 3);

    expect([...view.filter((n) => n > 1).map((n) => n * 10)]).toEqual([20, 30]);
  });
});

describe('KeySet flatMap', () => {
  it('should flatten arrays, sets and other iterables into one set', () => {
    const set = KeySet.of('a', 'b', 'c');

    const result = set.flatMap((name) => {
      if (name === 'a') return [new UserId('a1'), new UserId('a2')];
      if (name === 'b') return KeySet.of(new UserId('b1'));
      return (function* () {
        yield new UserId('c1');
      })();
    });

    expect(result).toBeInstanceOf(KeySet);
    expect([...result].map((id) => id.value)).toEqual(['a1', 'a2', 'b1', 'c1']);
  });

  it('should keep the first of results with the same key', () => {
    const first = new UserId('x');
    const set = KeySet.of(1, 2);

    const result = set.flatMap((n) =>
      n === 1 ? [first, new UserId('y')] : [new UserId('x')],
    );

    expect([...result]).toEqual([first, new UserId('y')]);
    expect([...result][0]).toBe(first);
  });

  it('should not accept a string as the iterable', () => {
    const set = KeySet.of('ab');

    // @ts-expect-error a string would be split into characters
    expect(set.flatMap((value) => value).size).toBe(2);
  });

  it('should work from a read-only view', () => {
    const view: ReadonlyKeySet<number> = KeySet.of(1, 2);

    expect([...view.flatMap((n) => [n, n * 10])]).toEqual([1, 10, 2, 20]);
  });
});

describe('HashSet flatMap', () => {
  it('should flatten iterables into one set, keeping the first of equal results', () => {
    const first = new Point(0, 0);
    const set = HashSet.of(1, 2);

    const result = set.flatMap((n) =>
      n === 1 ? [first, new Point(1, 1)] : HashSet.of(new Point(0, 0)),
    );

    expect(result).toBeInstanceOf(HashSet);
    expect(result.size).toBe(2);
    expect([...result][0]).toBe(first);
  });

  it('should not accept a string as the iterable', () => {
    const set = HashSet.of('ab');

    // @ts-expect-error a string would be split into characters
    expect(set.flatMap((value) => value).size).toBe(2);
  });

  it('should work from a read-only view', () => {
    const view: ReadonlyHashSet<number> = HashSet.of(1, 2);

    expect([...view.flatMap((n) => [n, n * 10])]).toEqual([1, 10, 2, 20]);
  });
});

describe('toArray', () => {
  it('should return the values of a KeySet in insertion order', () => {
    const u2 = new UserId('u2');
    const u1 = new UserId('u1');
    const view: ReadonlyKeySet<UserId> = KeySet.of(u2, u1);

    expect(view.toArray()).toEqual([u2, u1]);
  });

  it('should return the values of a HashSet in insertion order', () => {
    const view: ReadonlyHashSet<Point> = HashSet.of(
      new Point(1, 1),
      new Point(2, 2),
    );

    expect(view.toArray()).toEqual([new Point(1, 1), new Point(2, 2)]);
  });

  it('should return a copy that is independent of the set', () => {
    const set = KeySet.of<string>('a', 'b');
    const array = set.toArray();
    array.push('c');

    expect(set.size).toBe(2);
  });
});

describe('KeySet union, intersection and difference', () => {
  it('should union in order, keeping this set value for a shared key', () => {
    const u1 = new UserId('u1');
    const u2 = new UserId('u2');
    const set = KeySet.of(u1, u2);

    const union = set.union([new UserId('u2'), new UserId('u3')]);

    expect(union).toBeInstanceOf(KeySet);
    expect(union.toArray().map((id) => id.value)).toEqual(['u1', 'u2', 'u3']);
    expect(union.toArray()[1]).toBe(u2);
    expect(set.size).toBe(2);
  });

  it('should widen the type in a union', () => {
    const union: KeySet<UserId | number> = KeySet.of(new UserId('u1')).union([
      1,
    ]);

    expect(union.size).toBe(2);
  });

  it('should intersect in this set order, keeping this set values', () => {
    const u3 = new UserId('u3');
    const u1 = new UserId('u1');
    const set = KeySet.of(u3, new UserId('u2'), u1);

    const intersection = set.intersection([new UserId('u1'), new UserId('u3')]);

    expect(intersection).toBeInstanceOf(KeySet);
    expect(intersection.toArray()).toEqual([u3, u1]);
    expect(intersection.toArray()[0]).toBe(u3);
  });

  it('should give the difference in this set order', () => {
    const set = KeySet.of('a', 'b', 'c');

    expect(set.difference(KeySet.of('b')).toArray()).toEqual(['a', 'c']);
  });

  it('should accept an iterator that can be read only once', () => {
    const set = KeySet.of<string>('a', 'b', 'c');

    expect(set.intersection(['c', 'a'].values()).toArray()).toEqual(['a', 'c']);
    expect(set.difference(['c', 'a'].values()).toArray()).toEqual(['b']);
  });

  it('should work from a read-only view', () => {
    const view: ReadonlyKeySet<number> = KeySet.of(1, 2, 3);

    expect(view.union([4]).toArray()).toEqual([1, 2, 3, 4]);
    expect(view.intersection([2, 5]).toArray()).toEqual([2]);
    expect(view.difference([2]).toArray()).toEqual([1, 3]);
  });
});

describe('HashSet union, intersection and difference', () => {
  it('should union in order, keeping this set value for an equal value', () => {
    const p1 = new Point(1, 1);
    const set = HashSet.of(p1, new Point(2, 2));

    const union = set.union([new Point(1, 1), new Point(3, 3)]);

    expect(union).toBeInstanceOf(HashSet);
    expect(union.toArray()).toEqual([
      new Point(1, 1),
      new Point(2, 2),
      new Point(3, 3),
    ]);
    expect(union.toArray()[0]).toBe(p1);
  });

  it('should widen the type in a union', () => {
    const union: HashSet<Point | number> = HashSet.of(new Point(1, 1)).union([
      1,
    ]);

    expect(union.toArray()).toEqual([new Point(1, 1), 1]);
  });

  it('should intersect and give the difference in this set order', () => {
    const view: ReadonlyHashSet<Point> = HashSet.of(
      new Point(3, 3),
      new Point(2, 2),
      new Point(1, 1),
    );

    expect(
      view.intersection([new Point(1, 1), new Point(3, 3)]).toArray(),
    ).toEqual([new Point(3, 3), new Point(1, 1)]);
    expect(view.difference([new Point(2, 2)]).toArray()).toEqual([
      new Point(3, 3),
      new Point(1, 1),
    ]);
  });
});

describe('KeySet associateBy', () => {
  const ada = { id: new UserId('u1'), name: 'Ada' };
  const grace = { id: new UserId('u2'), name: 'Grace' };

  it('should hold the items, compared by keyOf, in order', () => {
    const users: KeySet<{ id: UserId; name: string }> = KeySet.associateBy(
      [ada, grace],
      (user) => user.id,
    );

    expect(users).toBeInstanceOf(KeySet);
    expect(users.toArray()).toEqual([ada, grace]);
    expect(users.has({ id: new UserId('u2'), name: 'Other' })).toBe(true);
  });

  it('should keep comparing by keyOf after add, delete and filter', () => {
    const users = KeySet.associateBy([ada], (user) => user.id);

    users.add({ id: new UserId('u1'), name: 'Copy' }).add(grace);
    expect(users.toArray()).toEqual([ada, grace]);

    expect(users.delete({ id: new UserId('u1'), name: 'Copy' })).toBe(true);
    const filtered = users.filter(() => true);
    filtered.add({ id: new UserId('u2'), name: 'Copy' });
    expect(filtered.toArray()).toEqual([grace]);
  });

  it('should compare by keyOf in union, intersection and difference', () => {
    const users = KeySet.associateBy([ada, grace], (user) => user.id);
    const adaCopy = { id: new UserId('u1'), name: 'Copy' };

    expect(users.union([adaCopy]).toArray()).toEqual([ada, grace]);
    expect(users.intersection([adaCopy]).toArray()).toEqual([ada]);
    expect(users.difference([adaCopy]).toArray()).toEqual([grace]);
  });

  it('should throw when two items get the same key', () => {
    expect(() =>
      KeySet.associateBy(['ada', 'alan'], (name) => name.charAt(0)),
    ).toThrow('associateBy got two items with the same key.');
  });

  it('should work as an unbound function', () => {
    const { associateBy } = KeySet;

    expect(associateBy([1.2, 2.5], Math.floor).has(2.9)).toBe(true);
  });
});

describe('HashSet associateBy', () => {
  const home = { at: new Point(1, 2), label: 'home' };
  const work = { at: new Point(3, 4), label: 'work' };

  it('should hold the items, compared by keyOf, in order', () => {
    const places: HashSet<{ at: Point; label: string }> = HashSet.associateBy(
      [home, work],
      (place) => place.at,
    );

    expect(places).toBeInstanceOf(HashSet);
    expect(places.toArray()).toEqual([home, work]);
    expect(places.has({ at: new Point(3, 4), label: 'other' })).toBe(true);
  });

  it('should compare by keyOf in filter and set operations', () => {
    const places = HashSet.associateBy([home, work], (place) => place.at);
    const homeCopy = { at: new Point(1, 2), label: 'copy' };

    expect(places.filter(() => true).has(homeCopy)).toBe(true);
    expect(places.union([homeCopy]).toArray()).toEqual([home, work]);
    expect(places.intersection([homeCopy]).toArray()).toEqual([home]);
    expect(places.difference([homeCopy]).toArray()).toEqual([work]);
  });

  it('should throw when two items get equal keys', () => {
    expect(() => HashSet.associateBy([1, 2], () => new Point(0, 0))).toThrow(
      'associateBy got two items with the same key.',
    );
  });
});

describe('KeySet as a key', () => {
  it('should give sets with the same values the same key, in any order', () => {
    expect(KeySet.of('a', 'b').key()).toBe(KeySet.of('b', 'a').key());
    expect(KeySet.of('a').key()).not.toBe(KeySet.of('a', 'b').key());
  });

  it('should tell strings and numbers apart', () => {
    expect(KeySet.of(1).key()).not.toBe(KeySet.of('1').key());
    expect(KeySet.of(NaN).key()).not.toBe(KeySet.of(Infinity).key());
  });

  it('should not be fooled by commas inside strings', () => {
    expect(KeySet.of('a,b').key()).not.toBe(KeySet.of('a', 'b').key());
  });

  it('should work as a value in a KeySet', () => {
    const groups = KeySet.of(
      KeySet.of(new UserId('u1'), new UserId('u2')),
      KeySet.of(new UserId('u2'), new UserId('u1')),
      KeySet.of(new UserId('u3')),
    );

    expect(groups.size).toBe(2);
    expect(groups.has(KeySet.of(new UserId('u3')))).toBe(true);
  });

  it('should nest', () => {
    const a = KeySet.of<KeySet<number>>(KeySet.of(1, 2), KeySet.of(3));
    const b = KeySet.of<KeySet<number>>(KeySet.of(3), KeySet.of(2, 1));

    expect(a.key()).toBe(b.key());
  });

  it('should compare a set from associateBy by its keyOf keys', () => {
    const one = KeySet.associateBy([{ id: 1, name: 'Ada' }], (u) => u.id);
    const other = KeySet.associateBy([{ id: 1, name: 'Copy' }], (u) => u.id);

    expect(one.key()).toBe(other.key());
  });

  it('should be accepted through the readonly type', () => {
    const view: ReadonlyKeySet<string> = KeySet.of('a');

    expect(KeySet.of(view).has(KeySet.of('a'))).toBe(true);
  });
});
