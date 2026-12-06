import { describe, it, expect } from 'vitest';
import { KeyMap, type Keyable, type ReadonlyKeyMap } from './key-map.js';
import { KeySet } from './key-set.js';

class UserId implements Keyable {
  readonly value: string;

  constructor(value: string) {
    this.value = value;
  }

  key(): string {
    return this.value;
  }
}

describe('KeyMap', () => {
  it('should find a value by an equal but different key', () => {
    const map = new KeyMap<UserId, string>();
    map.set(new UserId('u1'), 'Ada');

    expect(map.get(new UserId('u1'))).toBe('Ada');
    expect(map.has(new UserId('u1'))).toBe(true);
  });

  it('should return undefined for a missing key', () => {
    const map = new KeyMap<UserId, string>();
    expect(map.get(new UserId('u1'))).toBeUndefined();
    expect(map.has(new UserId('u1'))).toBe(false);
  });

  it('should replace the value and keep the original key for an equal key', () => {
    const original = new UserId('u1');
    const map = new KeyMap<UserId, string>([[original, 'Ada']]);
    map.set(new UserId('u1'), 'Grace');

    expect(map.size).toBe(1);
    expect(map.get(original)).toBe('Grace');
    expect([...map.keys()][0]).toBe(original);
  });

  it('should delete by an equal key', () => {
    const map = new KeyMap<UserId, string>([[new UserId('u1'), 'Ada']]);

    expect(map.delete(new UserId('u1'))).toBe(true);
    expect(map.delete(new UserId('u1'))).toBe(false);
    expect(map.size).toBe(0);
  });

  it('should iterate in insertion order', () => {
    const map = new KeyMap<UserId, number>([
      [new UserId('b'), 1],
      [new UserId('a'), 2],
    ]);

    expect([...map.keys()].map((k) => k.value)).toEqual(['b', 'a']);
    expect([...map.values()]).toEqual([1, 2]);
    expect([...map].map(([k, v]) => `${k.value}${String(v)}`)).toEqual([
      'b1',
      'a2',
    ]);
  });

  it('should call forEach with value, key and map', () => {
    const key = new UserId('u1');
    const map = new KeyMap<UserId, string>([[key, 'Ada']]);
    const calls: unknown[] = [];
    map.forEach((value, k, m) => calls.push([value, k, m]));

    expect(calls).toEqual([['Ada', key, map]]);
  });

  it('should call forEach with thisArg as this', () => {
    const map = new KeyMap<UserId, string>([[new UserId('u1'), 'Ada']]);
    const context = { seen: [] as string[] };
    map.forEach(function (this: typeof context, value) {
      this.seen.push(value);
    }, context);

    expect(context.seen).toEqual(['Ada']);
  });

  it('should be empty after clear', () => {
    const map = new KeyMap<UserId, string>([[new UserId('u1'), 'Ada']]);
    map.clear();

    expect(map.size).toBe(0);
  });

  it('should accept strings and numbers as keys', () => {
    const map = new KeyMap<string | number, string>([
      ['a', 'string'],
      [1, 'number'],
    ]);
    map.set('a', 'updated');

    expect(map.size).toBe(2);
    expect(map.get('a')).toBe('updated');
    expect(map.get(1)).toBe('number');
    expect(map.has('1')).toBe(false);
    expect(map.delete(1)).toBe(true);
    expect([...map.keys()]).toEqual(['a']);
  });

  it('should use key() of a function-valued Keyable', () => {
    const makeKey = (id: string): Keyable =>
      Object.assign(() => id, { key: () => id });
    const map = new KeyMap<Keyable, string>([[makeKey('u1'), 'Ada']]);

    expect(map.get(makeKey('u1'))).toBe('Ada');
  });
});

describe('ReadonlyKeyMap', () => {
  it('should accept a KeyMap and expose only read methods', () => {
    const map = new KeyMap<UserId, string>([[new UserId('u1'), 'Ada']]);
    const view: ReadonlyKeyMap<UserId, string> = map;

    expect(view.get(new UserId('u1'))).toBe('Ada');
    // @ts-expect-error a readonly map has no set
    expect(view.set).toBeTypeOf('function');
  });
});

describe('KeyMap static constructors', () => {
  it('should create a map from entries with of, last value winning', () => {
    const original = new UserId('u1');
    const map = KeyMap.of([original, 'Ada'], [new UserId('u1'), 'Grace']);

    expect(map).toBeInstanceOf(KeyMap);
    expect(map.size).toBe(1);
    expect(map.get(original)).toBe('Grace');
    expect([...map.keys()][0]).toBe(original);
  });

  it('should create a map from a spread array with of', () => {
    const entries: [UserId, number][] = [
      [new UserId('u1'), 1],
      [new UserId('u2'), 2],
    ];

    expect(KeyMap.of(...entries).get(new UserId('u2'))).toBe(2);
  });

  it('should create a map from any iterable with from', () => {
    const map = KeyMap.from(new Map([['a', 1]]));

    expect(map).toBeInstanceOf(KeyMap);
    expect(map.get('a')).toBe(1);
  });

  it('should work as an unbound function', () => {
    const maps = [[['a', 1] as const], [['b', 2] as const]].map(KeyMap.from);

    expect(maps.map((map) => map.size)).toEqual([1, 1]);
  });
});

describe('KeyMap keySet', () => {
  it('should return the original keys as a KeySet in insertion order', () => {
    const u2 = new UserId('u2');
    const u1 = new UserId('u1');
    const map = KeyMap.of([u2, 'Grace'], [u1, 'Ada']);

    const keys = map.keySet();

    expect(keys).toBeInstanceOf(KeySet);
    expect([...keys]).toEqual([u2, u1]);
    expect(keys.has(new UserId('u1'))).toBe(true);
  });

  it('should return a copy that is independent of the map', () => {
    const view: ReadonlyKeyMap<string, number> = KeyMap.of(['a', 1]);
    const keys = view.keySet();

    keys.add('b');
    expect(view.has('b')).toBe(false);
  });
});

describe('KeyMap filterValues and mapValues', () => {
  it('should filter by value and key into a new map', () => {
    const u1 = new UserId('u1');
    const map = KeyMap.of(
      [u1, 1],
      [new UserId('u2'), 2],
      [new UserId('u3'), 3],
    );

    const filtered = map.filterValues(
      (value, key) => value !== 2 && key.value !== 'u3',
    );

    expect(filtered).toBeInstanceOf(KeyMap);
    expect([...filtered]).toEqual([[u1, 1]]);
    expect(map.size).toBe(3);
  });

  it('should narrow the value type with a type guard', () => {
    const map = KeyMap.of<UserId, string | number>(
      [new UserId('u1'), 'Ada'],
      [new UserId('u2'), 2],
    );

    const strings: KeyMap<UserId, string> = map.filterValues(
      (value): value is string => typeof value === 'string',
    );

    expect([...strings.values()]).toEqual(['Ada']);
  });

  it('should map values into a new map with the same keys and order', () => {
    const u1 = new UserId('u1');
    const u2 = new UserId('u2');
    const map = KeyMap.of([u1, 'Ada'], [u2, 'Grace']);

    const mapped = map.mapValues((value, key) => `${key.value}:${value}`);

    expect(mapped).toBeInstanceOf(KeyMap);
    expect([...mapped]).toEqual([
      [u1, 'u1:Ada'],
      [u2, 'u2:Grace'],
    ]);
    expect(map.get(u1)).toBe('Ada');
  });

  it('should work from a read-only view', () => {
    const view: ReadonlyKeyMap<string, number> = KeyMap.of(['a', 1], ['b', 2]);

    const result = view.filterValues((v) => v > 1).mapValues((v) => v * 10);

    expect([...result]).toEqual([['b', 20]]);
  });
});

describe('KeyMap filterKeys and mapKeys', () => {
  it('should filter by key and value into a new map', () => {
    const u1 = new UserId('u1');
    const map = KeyMap.of(
      [u1, 1],
      [new UserId('u2'), 2],
      [new UserId('x3'), 3],
    );

    const filtered = map.filterKeys(
      (key, value) => key.value.startsWith('u') && value !== 2,
    );

    expect(filtered).toBeInstanceOf(KeyMap);
    expect([...filtered]).toEqual([[u1, 1]]);
    expect(map.size).toBe(3);
  });

  it('should narrow the key type with a type guard', () => {
    const map = KeyMap.of<UserId | string, number>(
      [new UserId('u1'), 1],
      ['a', 2],
    );

    const byString: KeyMap<string, number> = map.filterKeys(
      (key): key is string => typeof key === 'string',
    );

    expect([...byString]).toEqual([['a', 2]]);
  });

  it('should map keys into a new map in the same order', () => {
    const map = KeyMap.of(['u1', 'Ada'], ['u2', 'Grace']);

    const mapped = map.mapKeys((key, value) => new UserId(`${key}-${value}`));

    expect(mapped).toBeInstanceOf(KeyMap);
    expect([...mapped.keys()].map((id) => id.value)).toEqual([
      'u1-Ada',
      'u2-Grace',
    ]);
    expect(mapped.get(new UserId('u1-Ada'))).toBe('Ada');
  });

  it('should throw when two keys map to the same key', () => {
    const map = KeyMap.of(['a1', 1], ['a2', 2]);

    expect(() => map.mapKeys((key) => key.charAt(0))).toThrow(/same key/);
  });

  it('should work from a read-only view', () => {
    const view: ReadonlyKeyMap<string, number> = KeyMap.of(['a', 1], ['b', 2]);

    const result = view
      .filterKeys((k) => k !== 'a')
      .mapKeys((k) => k.toUpperCase());

    expect([...result]).toEqual([['B', 2]]);
  });
});

describe('KeyMap associateBy', () => {
  it('should key each item by keyOf, in order', () => {
    const ada = { id: new UserId('u1'), name: 'Ada' };
    const grace = { id: new UserId('u2'), name: 'Grace' };

    const map = KeyMap.associateBy([ada, grace], (user) => user.id);

    expect(map).toBeInstanceOf(KeyMap);
    expect(map.get(new UserId('u2'))).toBe(grace);
    expect([...map.values()]).toEqual([ada, grace]);
  });

  it('should accept string keys and any iterable', () => {
    const map = KeyMap.associateBy(new Set(['ada', 'grace']), (name) =>
      name.charAt(0),
    );

    expect([...map]).toEqual([
      ['a', 'ada'],
      ['g', 'grace'],
    ]);
  });

  it('should throw when two items get the same key', () => {
    expect(() =>
      KeyMap.associateBy(['ada', 'alan'], (name) => name.charAt(0)),
    ).toThrow('associateBy got two items with the same key.');
  });

  it('should work as an unbound function', () => {
    const { associateBy } = KeyMap;

    expect(associateBy([1, 2], (n) => n * 10).get(20)).toBe(2);
  });
});

describe('KeyMap associateWith', () => {
  it('should map each key to valueOf(key), in order', () => {
    const map = KeyMap.associateWith(
      [new UserId('u1'), new UserId('u2')],
      (id) => id.value.toUpperCase(),
    );

    expect(map).toBeInstanceOf(KeyMap);
    expect([...map.keys()]).toEqual([new UserId('u1'), new UserId('u2')]);
    expect(map.get(new UserId('u2'))).toBe('U2');
  });

  it('should accept string keys and any iterable', () => {
    const map = KeyMap.associateWith(new Set(['ada', 'grace']), (name) =>
      name.toUpperCase(),
    );

    expect([...map]).toEqual([
      ['ada', 'ADA'],
      ['grace', 'GRACE'],
    ]);
  });

  it('should throw when a key appears twice', () => {
    expect(() =>
      KeyMap.associateWith([new UserId('u1'), new UserId('u1')], () => 0),
    ).toThrow('associateWith got the same key twice.');
  });

  it('should work as an unbound function', () => {
    const { associateWith } = KeyMap;

    expect(associateWith([1, 2], (n) => n * 10).get(2)).toBe(20);
  });
});

describe('KeyMap valueSet', () => {
  const ada = { id: new UserId('u1'), name: 'Ada' };
  const grace = { id: new UserId('u2'), name: 'Grace' };

  it('should return the values as a KeySet compared by keyOf', () => {
    const view: ReadonlyKeyMap<UserId, typeof ada> = KeyMap.associateBy(
      [ada, grace],
      (user) => user.id,
    );

    const users = view.valueSet((user) => user.id);

    expect(users).toBeInstanceOf(KeySet);
    expect(users.toArray()).toEqual([ada, grace]);
    expect(users.has({ id: new UserId('u2'), name: 'Copy' })).toBe(true);
  });

  it('should throw when a value is not stored under its own key', () => {
    const map = KeyMap.of([new UserId('u2'), ada]);

    expect(() => map.valueSet((user) => user.id)).toThrow(
      'valueSet got a value whose key is not its entry key.',
    );
  });

  it('should return a copy that is independent of the map', () => {
    const map = KeyMap.of<string, string>(['a', 'a'], ['b', 'b']);
    const values = map.valueSet((value) => value);

    values.delete('a');
    map.delete('b');
    expect(map.has('a')).toBe(true);
    expect(values.toArray()).toEqual(['b']);
  });
});

describe('KeyMap as a key', () => {
  it('should give maps with the same entries the same key, in any order', () => {
    const a = KeyMap.of(['x', 1], ['y', 2]);
    const b = KeyMap.of(['y', 2], ['x', 1]);

    expect(a.key()).toBe(b.key());
    expect(a.key()).not.toBe(KeyMap.of(['x', 1], ['y', 3]).key());
    expect(a.key()).not.toBe(KeyMap.of(['x', 2], ['y', 1]).key());
  });

  it('should compare Keyable keys and values by their key()', () => {
    const a = KeyMap.of([new UserId('u1'), new UserId('u2')]);
    const b = KeyMap.of([new UserId('u1'), new UserId('u2')]);

    expect(a.key()).toBe(b.key());
  });

  it('should differ from a KeySet with the same contents', () => {
    expect(new KeyMap<string, string>().key()).not.toBe(
      new KeySet<string>().key(),
    );
  });

  it('should work as a key in a KeyMap', () => {
    const prices = KeyMap.of([KeyMap.of(['size', 'L'], ['color', 'red']), 25]);

    expect(prices.get(KeyMap.of(['color', 'red'], ['size', 'L']))).toBe(25);
  });

  it('should accept KeySets as values', () => {
    const a = KeyMap.of(['team', KeySet.of('ada', 'grace')]);
    const b = KeyMap.of(['team', KeySet.of('grace', 'ada')]);

    expect(a.key()).toBe(b.key());
  });

  it('should throw when a value is not a key', () => {
    expect(() => KeyMap.of(['x', { name: 'Ada' }]).key()).toThrow(
      'key got a value that is not a string, number or Keyable.',
    );
  });

  it('should be accepted through the readonly type', () => {
    const view: ReadonlyKeyMap<string, number> = KeyMap.of(['x', 1]);

    expect(KeyMap.of([view, 'found']).get(KeyMap.of(['x', 1]))).toBe('found');
  });
});
