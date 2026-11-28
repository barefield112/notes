import { describe, expect, it } from 'vitest';
import { isInRange, parseSpectatorNumber, validateRange } from './index';

describe('parseSpectatorNumber', () => {
  it.each([
    ['23', 23],
    [' 7 ', 7],
    ['#42', 42],
    ['23rd', 23],
    ['my number is 17', 17],
    ['1,000', 1000],
    ['seven', 7],
    ['Twenty three', 23],
    ['twenty-three', 23],
    ['forty two', 42],
    ['one hundred and five', 105],
    ['a hundred', 100],
    ['I picked 12 no wait 31', 31],
    ['twelve… actually 9', 9],
    ['3 then fifty', 50],
  ])('%s → %s', (text, expected) => {
    expect(parseSpectatorNumber(text)).toBe(expected);
  });

  it.each(['', 'hello', 'someone often', 'apple', 'A Quick Thought'])('"%s" → null', (text) => {
    expect(parseSpectatorNumber(text)).toBeNull();
  });
});

describe('validation', () => {
  it('accepts a valid range', () => {
    expect(validateRange({ min: 1, max: 50 }, 52)).toEqual([]);
  });
  it('flags bad ranges', () => {
    expect(validateRange({ min: 0, max: 50 }, 52)).toHaveLength(1);
    expect(validateRange({ min: 10, max: 5 }, 52)).toHaveLength(1);
    expect(validateRange({ min: 1, max: 60 }, 52)).toHaveLength(1);
    expect(validateRange({ min: 1.5, max: 6 }, 52)).toHaveLength(1);
  });
  it('checks range membership inclusively', () => {
    const r = { min: 1, max: 50 };
    expect(isInRange(1, r)).toBe(true);
    expect(isInRange(50, r)).toBe(true);
    expect(isInRange(0, r)).toBe(false);
    expect(isInRange(51, r)).toBe(false);
  });
});
