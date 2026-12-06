import { describe, it, expect } from 'vitest';
import { HashMap, type Hashable, type ReadonlyHashMap } from './hash-map.js';
import { HashSet } from './hash-set.js';

class Point implements Hashable<Point> {
  readonly x: number;
  readonly y: number;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  hash(): number {
    return this.x * 31 + this.y;
  }

  equals(other: Point): boolean {
    return this.x === other.x && this.y === other.y;
  }
}

class Collider implements Hashable<Collider> {
  readonly id: string;

  constructor(id: string) {
    this.id = id;
  }

  hash(): number {
    return 0;
  }

  equals(other: Collider): boolean {
    return this.id === other.id;
  }
}

describe('HashMap', () => {
  it('should find a value by an equal but different key', () => {
    const map = new HashMap<Point, string>();
    map.set(new Point(1, 2), 'a');

    expect(map.get(new Point(1, 2))).toBe('a');
    expect(map.has(new Point(1, 2))).toBe(true);
  });

  it('should return undefined for a missing key', () => {
    const map = new HashMap<Point, string>();
    expect(map.get(new Point(1, 2))).toBeUndefined();
    expect(map.has(new Point(1, 2))).toBe(false);
  });

  it('should replace the value and keep the original key for an equal key', () => {
    const original = new Point(1, 2);
    const map = new HashMap<Point, string>([[original, 'a']]);
    map.set(new Point(1, 2), 'b');

    expect(map.size).toBe(1);
    expect(map.get(original)).toBe('b');
    expect([...map.keys()][0]).toBe(original);
  });

  it('should keep keys with the same hash apart', () => {
    const map = new HashMap<Collider, number>([
      [new Collider('a'), 1],
      [new Collider('b'), 2],
    ]);

    expect(map.size).toBe(2);
    expect(map.get(new Collider('a'))).toBe(1);
    expect(map.get(new Collider('b'))).toBe(2);
  });

  it('should delete only the matching key from a shared bucket', () => {
    const map = new HashMap<Collider, number>([
      [new Collider('a'), 1],
      [new Collider('b'), 2],
    ]);

    expect(map.delete(new Collider('a'))).toBe(true);
    expect(map.delete(new Collider('a'))).toBe(false);
    expect(map.has(new Collider('a'))).toBe(false);
    expect(map.get(new Collider('b'))).toBe(2);
    expect(map.size).toBe(1);
  });

  it('should return false when deleting a missing key', () => {
    expect(new HashMap<Point, string>().delete(new Point(0, 0))).toBe(false);
  });

  it('should iterate in insertion order across buckets', () => {
    const map = new HashMap<Point, string>();
    map.set(new Point(2, 0), 'first');
    map.set(new Point(1, 0), 'second');
    map.set(new Point(2, 0), 'updated');

    expect([...map.values()]).toEqual(['updated', 'second']);
    expect([...map].map(([key, value]) => `${String(key.x)}:${value}`)).toEqual(
      ['2:updated', '1:second'],
    );
  });

  it('should call forEach with value, key and map', () => {
    const key = new Point(1, 1);
    const map = new HashMap<Point, string>([[key, 'a']]);
    const calls: unknown[] = [];
    map.forEach((value, k, m) => calls.push([value, k, m]));

    expect(calls).toEqual([['a', key, map]]);
  });

  it('should call forEach with thisArg as this', () => {
    const map = new HashMap<Point, string>([[new Point(1, 1), 'a']]);
    const context = { seen: [] as string[] };
    map.forEach(function (this: typeof context, value) {
      this.seen.push(value);
    }, context);

    expect(context.seen).toEqual(['a']);
  });

  it('should keep keys of different Hashable types with the same hash apart', () => {
    class Label implements Hashable<Label> {
      readonly text: string;

      constructor(text: string) {
        this.text = text;
      }

      hash(): number {
        return 0;
      }

      equals(other: unknown): boolean {
        return other instanceof Label && other.text === this.text;
      }
    }
    const map = new HashMap<Collider | Label, number>([
      [new Collider('a'), 1],
      [new Label('a'), 2],
    ]);

    expect(map.size).toBe(2);
    expect(map.get(new Label('a'))).toBe(2);
  });

  it('should be empty after clear', () => {
    const map = new HashMap<Point, string>([[new Point(1, 1), 'a']]);
    map.clear();

    expect(map.size).toBe(0);
    expect(map.has(new Point(1, 1))).toBe(false);
  });

  it('should return itself from set for chaining', () => {
    const map = new HashMap<Point, number>();
    expect(map.set(new Point(0, 0), 1).set(new Point(0, 1), 2).size).toBe(2);
  });

  it('should accept strings and numbers as keys', () => {
    const map = new HashMap<string | number, string>([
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

  it('should compare number keys like Map does', () => {
    const map = new HashMap<number, string>([
      [NaN, 'nan'],
      [0, 'zero'],
    ]);

    expect(map.get(NaN)).toBe('nan');
    expect(map.get(-0)).toBe('zero');
  });

  it('should keep a number key apart from a Hashable with that hash', () => {
    const map = new HashMap<number | Point, string>([
      [33, 'number'],
      [new Point(1, 2), 'point'],
    ]);

    expect(map.size).toBe(2);
    expect(map.get(33)).toBe('number');
    expect(map.get(new Point(1, 2))).toBe('point');
  });

  it('should use hash() and equals() of a function-valued Hashable', () => {
    interface Tag extends Hashable<Tag> {
      readonly id: string;
    }
    const makeTag = (id: string): Tag =>
      Object.assign(() => id, {
        id,
        hash: () => id.length,
        equals: (other: Tag) => other.id === id,
      });
    const map = new HashMap<Tag, number>([[makeTag('a'), 1]]);

    expect(map.get(makeTag('a'))).toBe(1);
    expect(map.has(makeTag('b'))).toBe(false);
  });
});

describe('ReadonlyHashMap', () => {
  it('should accept a HashMap and expose only read methods', () => {
    const map = new HashMap<Point, string>([[new Point(1, 1), 'a']]);
    const view: ReadonlyHashMap<Point, string> = map;

    expect(view.get(new Point(1, 1))).toBe('a');
    // @ts-expect-error a readonly map has no set
    expect(view.set).toBeTypeOf('function');
  });
});

describe('HashMap static constructors', () => {
  it('should create a map from entries with of, last value winning', () => {
    const map = HashMap.of([new Point(0, 0), 'a'], [new Point(0, 0), 'b']);

    expect(map).toBeInstanceOf(HashMap);
    expect(map.size).toBe(1);
    expect(map.get(new Point(0, 0))).toBe('b');
  });

  it('should create a map from a spread array with of', () => {
    const entries: [Point, number][] = [[new Point(1, 2), 3]];

    expect(HashMap.of(...entries).get(new Point(1, 2))).toBe(3);
  });

  it('should create a map from any iterable with from', () => {
    const map = HashMap.from(new Map([['a', 1]]));

    expect(map).toBeInstanceOf(HashMap);
    expect(map.get('a')).toBe(1);
  });

  it('should work as an unbound function', () => {
    const maps = [[['a', 1] as const], [['b', 2] as const]].map(HashMap.from);

    expect(maps.map((map) => map.size)).toEqual([1, 1]);
  });
});

describe('HashMap keySet', () => {
  it('should return the original keys as a HashSet in insertion order', () => {
    const b = new Point(1, 2);
    const a = new Point(0, 0);
    const map = HashMap.of([b, 'b'], [a, 'a']);

    const keys = map.keySet();

    expect(keys).toBeInstanceOf(HashSet);
    expect([...keys]).toEqual([b, a]);
    expect(keys.has(new Point(0, 0))).toBe(true);
  });

  it('should return a copy that is independent of the map', () => {
    const view: ReadonlyHashMap<string, number> = HashMap.of(['a', 1]);
    const keys = view.keySet();

    keys.add('b');
    expect(view.has('b')).toBe(false);
  });
});

describe('HashMap filterValues and mapValues', () => {
  it('should filter by value and key into a new map', () => {
    const a = new Point(0, 0);
    const map = HashMap.of([a, 1], [new Point(1, 1), 2], [new Point(2, 2), 3]);

    const filtered = map.filterValues(
      (value, key) => value !== 2 && key.x !== 2,
    );

    expect(filtered).toBeInstanceOf(HashMap);
    expect([...filtered]).toEqual([[a, 1]]);
    expect(map.size).toBe(3);
  });

  it('should narrow the value type with a type guard', () => {
    const map = HashMap.of<Point, string | number>(
      [new Point(0, 0), 'a'],
      [new Point(1, 1), 2],
    );

    const strings: HashMap<Point, string> = map.filterValues(
      (value): value is string => typeof value === 'string',
    );

    expect([...strings.values()]).toEqual(['a']);
  });

  it('should map values into a new map with the same keys and order', () => {
    const a = new Point(0, 0);
    const b = new Point(1, 2);
    const map = HashMap.of([a, 'origin'], [b, 'point']);

    const mapped = map.mapValues((value, key) => `${value}@${String(key.y)}`);

    expect(mapped).toBeInstanceOf(HashMap);
    expect([...mapped]).toEqual([
      [a, 'origin@0'],
      [b, 'point@2'],
    ]);
  });

  it('should work from a read-only view', () => {
    const view: ReadonlyHashMap<string, number> = HashMap.of(
      ['a', 1],
      ['b', 2],
    );

    const result = view.filterValues((v) => v > 1).mapValues((v) => v * 10);

    expect([...result]).toEqual([['b', 20]]);
  });
});

describe('HashMap filterKeys and mapKeys', () => {
  it('should filter by key and value into a new map', () => {
    const a = new Point(0, 0);
    const map = HashMap.of([a, 1], [new Point(1, 1), 2], [new Point(5, 5), 3]);

    const filtered = map.filterKeys((key, value) => key.x < 5 && value !== 2);

    expect(filtered).toBeInstanceOf(HashMap);
    expect([...filtered]).toEqual([[a, 1]]);
    expect(map.size).toBe(3);
  });

  it('should narrow the key type with a type guard', () => {
    const map = HashMap.of<Point | string, number>(
      [new Point(0, 0), 1],
      ['a', 2],
    );

    const byString: HashMap<string, number> = map.filterKeys(
      (key): key is string => typeof key === 'string',
    );

    expect([...byString]).toEqual([['a', 2]]);
  });

  it('should map keys into a new map in the same order', () => {
    const map = HashMap.of([new Point(1, 2), 'a'], [new Point(3, 4), 'b']);

    const mapped = map.mapKeys((key) => new Point(key.y, key.x));

    expect(mapped).toBeInstanceOf(HashMap);
    expect([...mapped.keys()].map((p) => [p.x, p.y])).toEqual([
      [2, 1],
      [4, 3],
    ]);
    expect(mapped.get(new Point(2, 1))).toBe('a');
  });

  it('should throw when two keys map to equal keys', () => {
    const map = HashMap.of([new Point(1, 2), 1], [new Point(1, 3), 2]);

    expect(() => map.mapKeys((key) => new Point(key.x, 0))).toThrow(/same key/);
  });

  it('should work from a read-only view', () => {
    const view: ReadonlyHashMap<string, number> = HashMap.of(
      ['a', 1],
      ['b', 2],
    );

    const result = view
      .filterKeys((k) => k !== 'a')
      .mapKeys((k) => k.toUpperCase());

    expect([...result]).toEqual([['B', 2]]);
  });
});

describe('HashMap associateBy', () => {
  it('should key each item by keyOf, in order', () => {
    const a = { at: new Point(1, 2), label: 'a' };
    const b = { at: new Point(3, 4), label: 'b' };

    const map = HashMap.associateBy([a, b], (item) => item.at);

    expect(map).toBeInstanceOf(HashMap);
    expect(map.get(new Point(3, 4))).toBe(b);
    expect([...map.values()]).toEqual([a, b]);
  });

  it('should throw when two items get equal keys', () => {
    expect(() => HashMap.associateBy([1, 2], () => new Point(0, 0))).toThrow(
      'associateBy got two items with the same key.',
    );
  });
});

describe('HashMap associateWith', () => {
  it('should map each key to valueOf(key), in order', () => {
    const map = HashMap.associateWith(
      [new Point(1, 2), new Point(3, 4)],
      (p) => p.x + p.y,
    );

    expect(map).toBeInstanceOf(HashMap);
    expect(map.get(new Point(3, 4))).toBe(7);
    expect([...map.values()]).toEqual([3, 7]);
  });

  it('should throw when two keys are equal', () => {
    expect(() =>
      HashMap.associateWith([new Point(0, 0), new Point(0, 0)], () => 0),
    ).toThrow('associateWith got the same key twice.');
  });
});

describe('HashMap valueSet', () => {
  const home = { at: new Point(1, 2), label: 'home' };
  const work = { at: new Point(3, 4), label: 'work' };

  it('should return the values as a HashSet compared by keyOf', () => {
    const view: ReadonlyHashMap<Point, typeof home> = HashMap.associateBy(
      [home, work],
      (place) => place.at,
    );

    const places = view.valueSet((place) => place.at);

    expect(places).toBeInstanceOf(HashSet);
    expect(places.toArray()).toEqual([home, work]);
    expect(places.has({ at: new Point(3, 4), label: 'copy' })).toBe(true);
  });

  it('should throw when a value is not stored under an equal key', () => {
    const map = HashMap.of([new Point(9, 9), home]);

    expect(() => map.valueSet((place) => place.at)).toThrow(
      'valueSet got a value whose key is not its entry key.',
    );
  });
});
