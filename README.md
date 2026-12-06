# Collections

Maps and sets for TypeScript that compare keys by value instead of by reference.

A native `Map` or `Set` treats two objects as different keys even when they hold the same data. `@bloom-group/collections` gives you two ways to say when keys are the same:

- **`Keyable`** values have a unique `key()` (a string or number). Use **`KeyMap`** and **`KeySet`**. This is the simplest and fastest choice when a value has a natural ID.
- **`Hashable`** values have `hash()` and `equals()`. Use **`HashMap`** and **`HashSet`**. Use this when equality depends on several fields and you don't want to build a string key.

Strings and numbers work as keys in all four collections too, compared by value like in a native `Map` or `Set`. That lets you mix ID-like primitives with your own types, or use a `HashSet<string>` where an API expects one of these collections.

## Installation

```bash
npm install @bloom-group/collections
```

The package is ESM-only and has no runtime dependencies. Import from the root, or from `/hash-map`, `/hash-set`, `/key-map` or `/key-set`.

## KeyMap and KeySet

```ts
import { KeyMap, KeySet, type Keyable } from '@bloom-group/collections';

class UserId implements Keyable {
  readonly value: string;

  constructor(value: string) {
    this.value = value;
  }

  key(): string {
    return this.value;
  }
}

const names = new KeyMap<UserId, string>();
names.set(new UserId('u1'), 'Ada');
names.get(new UserId('u1')); // 'Ada'

const ids = new KeySet([new UserId('u1'), new UserId('u1')]);
ids.size; // 1
```

`key()` must be unique: two values with the same key count as the same key. A string or number key is the same key as a `Keyable` whose `key()` returns it, so in a `KeyMap<UserId | string, string>`, `'u1'` and `new UserId('u1')` are the same key.

## HashMap and HashSet

```ts
import { HashMap, HashSet, type Hashable } from '@bloom-group/collections';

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

const labels = new HashMap<Point, string>([[new Point(0, 0), 'origin']]);
labels.get(new Point(0, 0)); // 'origin'

const visited = new HashSet<Point>();
visited.add(new Point(1, 2)).add(new Point(1, 2));
visited.size; // 1
```

Equal values must have the same hash. Different values may share a hash; `equals` tells them apart. A string or number key never equals a `Hashable` key.

`equals` is only called with another `Hashable` key that has the same hash. When a collection holds keys of several types, that key can be of another type, so `equals` must return `false` for a value it doesn't recognise instead of throwing.

## Read-only types

`ReadonlyHashMap`, `ReadonlyHashSet`, `ReadonlyKeyMap` and `ReadonlyKeySet` are interfaces with only the reading methods, like `ReadonlyMap` and `ReadonlySet`. Use them for parameters, fields and return values that must not change the collection. Each collection fits its read-only type, so you can pass it directly:

```ts
import { HashSet, type ReadonlyHashSet } from '@bloom-group/collections';

function countVisited(visited: ReadonlyHashSet<Point>): number {
  return visited.size; // visited.add(...) is a type error
}

countVisited(new HashSet([new Point(1, 2)]));
```

They are types only: code that holds the collection itself can still change it.

## Behaviour

The maps follow the `Map` API: `size`, `get`, `has`, `set` (returns the map), `delete`, `clear`, `forEach`, `keys`, `values`, `entries` and iteration. The sets follow the `Set` API: `size`, `has`, `add` (returns the set), `delete`, `clear`, `forEach`, `values` and iteration. `forEach` takes an optional `thisArg` and calls a set's callback with `(value, value, set)`, like `Set`. Each constructor takes an optional iterable of entries or values.

`KeySet` and `HashSet` have `filter`, `map` and `flatMap`, which return a new set of the same kind and never change the original. `filter` narrows the type when you pass a type guard. `map` and `flatMap` must produce values the new set can hold (`KeyLike` for a `KeySet`, `HashLike` for a `HashSet`), and results with the same key collapse into one, keeping the first:

```ts
const tenants = users.map((user) => user.tenantId); // KeySet<TenantId>, can be smaller than users
const active = users.filter((user) => user.isActive()); // KeySet<User>
const roles = users.flatMap((user) => user.roles); // KeySet<Role>, from arrays, sets or any iterable
```

`KeyMap` and `HashMap` have `keySet()`, which returns a new `KeySet` or `HashSet` with the map's keys. It is a copy, so changes to one don't affect the other.

When each value is stored under its own id, `valueSet(keyOf)` returns the values as a set compared by that id, like a set from `associateBy`. It throws when a value's `keyOf` is not the key it is stored under:

```ts
const people = usersById.valueSet((user) => user.id); // KeySet<User>
```

They also have `filterValues` and `mapValues`, which return a new map of the same kind with the original keys in the same order. Their callbacks get `(value, key)`, like `forEach`. `filterValues` narrows the value type when you pass a type guard. Neither changes the original map, and since keys stay the same, entries never collapse:

```ts
const lengths = names
  .filterValues((name) => name.length > 0)
  .mapValues((name) => name.length); // KeyMap<UserId, number>
```

For keys there are `filterKeys` and `mapKeys`, whose callbacks get `(key, value)`. `filterKeys` narrows the key type when you pass a type guard. `mapKeys` throws when two keys map to the same new key, so no value is lost silently:

```ts
const byEmail = users.mapKeys((userId, user) => user.email); // KeyMap<string, User>
```

To build a map from a list, use the static `associateBy`. It keys each item by the function you pass and keeps the item as the value. Like `mapKeys`, it throws when two items get the same key:

```ts
const usersById = KeyMap.associateBy(users, (user) => user.id); // KeyMap<UserId, User>
const lines = KeyMap.associateBy(rows, (row) => `${row.orderId}:${row.lineNo}`); // a string key can combine fields
```

The static `associateWith` goes the other way: the items become the keys, and the function you pass gives each key's value. It throws when the same key appears twice:

```ts
const scores = KeyMap.associateWith(userIds, (userId) => scoreOf(userId)); // KeyMap<UserId, number>
```

`KeySet` and `HashSet` have a static `associateBy` too. It makes a set of the items themselves, which can be of any type, compared by the key the function gives. The set keeps comparing that way in `has`, `add`, `delete`, `filter`, `union`, `intersection` and `difference`, while `map` and `flatMap` return a plain set. It throws when two items get the same key:

```ts
const people = KeySet.associateBy(users, (user) => user.id); // KeySet<User>
people.has(otherUserWithSameId); // true
```

`KeyMap` and `KeySet` are `Keyable` themselves, so they can be keys and values in other maps and sets. Two sets get the same key when they have the same values, and two maps when they have the same keys with the same values, in any order. A map's values must be keys too (strings, numbers or `Keyable` values), or `key()` throws. The key follows the contents, so don't change a map or set while it is used as a key:

```ts
const prices = KeyMap.of([KeyMap.of(['size', 'L'], ['color', 'red']), 25]);
prices.get(KeyMap.of(['color', 'red'], ['size', 'L'])); // 25

const groups = KeySet.of(KeySet.of('ada', 'grace'), KeySet.of('grace', 'ada')); // size 1
```

The sets have `toArray()`, which returns a new array with the values in insertion order.

They also have `union`, `intersection` and `difference`, which take any iterable (an array, another set) and return a new set. Results follow this set's order, and `union` appends the new values of the other. Where both have the same value, this set's value is kept:

```ts
const everyone = KeySet.from(owners).union(members); // KeySet<UserId>
const both = admins.intersection(activeUsers);
const rest = invited.difference(joined);
```

Each collection also has two static constructors, like `Array.of` and `Array.from`. `of` takes values or entries as arguments. `from` takes an iterable and does the same as the constructor, but you can pass it as a function:

```ts
KeySet.of(new UserId('u1'), new UserId('u2'));
KeyMap.of([new UserId('u1'), 'Ada'], [new UserId('u2'), 'Grace']);

KeySet.from(ids); // any iterable
lists.map(KeySet.from); // KeySet<UserId>[]
```

`of(...array)` works too, but prefer `from` for an array in a variable: spreading a very large array can exceed the engine's limit on function arguments.

- Iteration follows insertion order.
- Setting or adding a value equal to an existing one keeps the original key. A map replaces the value.
- Keys must not change in a way that changes their `key()`, `hash()` or `equals()` while they are in a collection.

## API

| Export                 | Entry point | Description                                      |
| ---------------------- | ----------- | ------------------------------------------------ |
| `Keyable`              | `/key-map`  | Interface with `key(): string \| number`         |
| `KeyLike`              | `/key-map`  | `Keyable \| string \| number`                    |
| `KeyMap<K,V>`          | `/key-map`  | Map with `KeyLike` keys                          |
| `KeySet<T>`            | `/key-set`  | Set of `KeyLike` values, or keyed by a function  |
| `Hashable<T>`          | `/hash-map` | Interface with `hash(): number` and `equals(T)`  |
| `HashLike<T>`          | `/hash-map` | `Hashable<T> \| string \| number`                |
| `HashMap<K,V>`         | `/hash-map` | Map with `HashLike` keys                         |
| `HashSet<T>`           | `/hash-set` | Set of `HashLike` values, or keyed by a function |
| `ReadonlyKeyMap<K,V>`  | `/key-map`  | Read-only view of a `KeyMap`                     |
| `ReadonlyKeySet<T>`    | `/key-set`  | Read-only view of a `KeySet`                     |
| `ReadonlyHashMap<K,V>` | `/hash-map` | Read-only view of a `HashMap`                    |
| `ReadonlyHashSet<T>`   | `/hash-set` | Read-only view of a `HashSet`                    |

Everything is also exported from the root entry point.

## Contributing and releases

Use `npm run deps:install` to install (it audits the frozen lockfile first and installs without lifecycle scripts), and run `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` before pushing to `main`. Releases are published from GitHub Actions with provenance: bump `version` in `package.json`, push to `main`, wait for **CI**, then run **npm release** with that version. See [AGENTS.md](AGENTS.md) for the full process and settings.

## License

MIT
