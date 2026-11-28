import { describe, expect, it } from 'vitest';
import {
  ForceError,
  createRng,
  generateBaselineList,
  generateForcedList,
  listMethods,
  shuffleInPlace,
} from './index';

const methods = listMethods().map((m) => m.id);
const makeList = (n: number) => Array.from({ length: n }, (_, i) => `item-${i + 1}`);

/** Assert all brief requirements for one generated list. */
function assertValid(out: string[], items: string[], forceIndex: number, position: number) {
  expect(out).toHaveLength(items.length);
  expect(out[position - 1]).toBe(items[forceIndex]);
  expect(new Set(out).size).toBe(items.length);
  expect([...out].sort()).toEqual([...items].sort());
}

describe('registry', () => {
  it('ships the three required methods', () => {
    expect(methods).toEqual(expect.arrayContaining(['random', 'preserve', 'cyclic']));
  });
});

describe.each(methods)('method "%s"', (method) => {
  it('places every possible force item at every possible position (52 items, 1–52)', () => {
    const items = makeList(52);
    const range = { min: 1, max: 52 };
    for (let forceIndex = 0; forceIndex < items.length; forceIndex++) {
      for (let position = range.min; position <= range.max; position++) {
        const out = generateForcedList({ items, forceIndex, position, range, method, seed: forceIndex * 1000 + position });
        assertValid(out, items, forceIndex, position);
      }
    }
  });

  it('works for the default 1–50 range on a 50 item list, including both ends', () => {
    const items = makeList(50);
    const range = { min: 1, max: 50 };
    for (const forceIndex of [0, 1, 24, 48, 49]) {
      for (let position = 1; position <= 50; position++) {
        const out = generateForcedList({ items, forceIndex, position, range, method, seed: 7 });
        assertValid(out, items, forceIndex, position);
      }
    }
  });

  it('works for ranges that do not start at 1 and lists longer than the range', () => {
    const items = makeList(80);
    const range = { min: 10, max: 30 };
    for (const forceIndex of [0, 39, 79]) {
      for (let position = range.min; position <= range.max; position++) {
        const out = generateForcedList({ items, forceIndex, position, range, method, seed: 99 });
        assertValid(out, items, forceIndex, position);
      }
    }
  });

  it('handles single-item and two-item lists', () => {
    expect(generateForcedList({ items: ['a'], forceIndex: 0, position: 1, range: { min: 1, max: 1 }, method, seed: 1 })).toEqual(['a']);
    for (const forceIndex of [0, 1]) {
      for (const position of [1, 2]) {
        const out = generateForcedList({ items: ['a', 'b'], forceIndex, position, range: { min: 1, max: 2 }, method, seed: 3 });
        assertValid(out, ['a', 'b'], forceIndex, position);
      }
    }
  });

  it('works with duplicate item text (items are tracked by index)', () => {
    const items = ['x', 'x', 'y', 'x'];
    const out = generateForcedList({ items, forceIndex: 2, position: 4, range: { min: 1, max: 4 }, method, seed: 5 });
    expect(out[3]).toBe('y');
    expect(out.filter((v) => v === 'x')).toHaveLength(3);
  });

  it('is deterministic for a given seed', () => {
    const items = makeList(30);
    const req = { items, forceIndex: 12, position: 7, range: { min: 1, max: 30 }, method, seed: 4242 };
    expect(generateForcedList(req)).toEqual(generateForcedList(req));
  });

  it('respects a custom base sequence', () => {
    const items = makeList(20);
    const sequence = shuffleInPlace(Array.from({ length: 20 }, (_, i) => i), createRng(11));
    for (let position = 1; position <= 20; position++) {
      const out = generateForcedList({ items, forceIndex: 5, position, range: { min: 1, max: 20 }, method, seed: 1, sequence });
      assertValid(out, items, 5, position);
    }
  });

  it('rejects numbers outside the configured range', () => {
    const items = makeList(50);
    const range = { min: 1, max: 50 };
    for (const position of [0, -1, 51, 2.5, NaN]) {
      expect(() => generateForcedList({ items, forceIndex: 0, position, range, method, seed: 1 })).toThrow(ForceError);
    }
  });

  it('rejects a range larger than the list', () => {
    expect(() =>
      generateForcedList({ items: makeList(10), forceIndex: 0, position: 5, range: { min: 1, max: 50 }, method, seed: 1 }),
    ).toThrow(/at most 10/);
  });

  it('rejects an invalid force index and an invalid sequence', () => {
    const items = makeList(10);
    const range = { min: 1, max: 10 };
    expect(() => generateForcedList({ items, forceIndex: 10, position: 1, range, method, seed: 1 })).toThrow(ForceError);
    expect(() => generateForcedList({ items, forceIndex: 0, position: 1, range, method, seed: 1, sequence: [0, 1, 2] })).toThrow(ForceError);
  });

  it('keeps the anchor item on line 1 for every number except 1 (then it is line 2)', () => {
    const items = makeList(52);
    const range = { min: 1, max: 52 };
    for (const anchorIndex of [0, 7, 51]) {
      for (const forceIndex of [0, 3, 51]) {
        if (forceIndex === anchorIndex) continue;
        const base = generateBaselineList({ items, method, seed: 5, forceIndex, anchorIndex });
        expect(base[0]).toBe(items[anchorIndex]);
        for (let position = 1; position <= 52; position++) {
          const out = generateForcedList({ items, forceIndex, position, range, method, seed: position, anchorIndex });
          assertValid(out, items, forceIndex, position);
          if (position === 1) expect(out[1]).toBe(items[anchorIndex]);
          else expect(out[0]).toBe(items[anchorIndex]);
        }
      }
    }
  });

  it('ignores an anchor that is the force item', () => {
    const items = makeList(10);
    for (let position = 1; position <= 10; position++) {
      const out = generateForcedList({ items, forceIndex: 2, position, range: { min: 1, max: 10 }, method, seed: 1, anchorIndex: 2 });
      assertValid(out, items, 2, position);
    }
  });

  it('produces a valid baseline permutation', () => {
    const items = makeList(52);
    const out = generateBaselineList({ items, method, seed: 9 });
    expect([...out].sort()).toEqual([...items].sort());
  });
});

describe('method-specific behaviour', () => {
  const items = makeList(12);
  const range = { min: 1, max: 12 };

  it('random: different seeds produce different orders of the remaining items', () => {
    const a = generateForcedList({ items, forceIndex: 3, position: 6, range, method: 'random', seed: 1 });
    const b = generateForcedList({ items, forceIndex: 3, position: 6, range, method: 'random', seed: 2 });
    expect(a).not.toEqual(b);
  });

  it('preserve: the other items keep their saved relative order', () => {
    for (let position = 1; position <= 12; position++) {
      const out = generateForcedList({ items, forceIndex: 4, position, range, method: 'preserve', seed: 1 });
      expect(out.filter((v) => v !== items[4])).toEqual(items.filter((_, i) => i !== 4));
    }
  });

  it('cyclic: the whole list is a rotation of the saved order', () => {
    for (let position = 1; position <= 12; position++) {
      const out = generateForcedList({ items, forceIndex: 8, position, range, method: 'cyclic', seed: 1 });
      const start = items.indexOf(out[0]);
      const rotated = [...items.slice(start), ...items.slice(0, start)];
      expect(out).toEqual(rotated);
    }
  });
});
