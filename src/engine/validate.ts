import type { ForceRange } from './types';

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Returns a list of human-readable problems with a range for a list of `listLength` items. */
export function validateRange(range: ForceRange, listLength: number): string[] {
  const errors: string[] = [];
  if (!isInt(range.min) || !isInt(range.max)) {
    errors.push('Minimum and maximum must be whole numbers.');
    return errors;
  }
  if (range.min < 1) errors.push('Minimum must be at least 1.');
  if (range.max < range.min) errors.push('Maximum must be greater than or equal to the minimum.');
  if (range.max > listLength) {
    errors.push(
      `The list has ${listLength} item${listLength === 1 ? '' : 's'}, so the maximum can be at most ${listLength}.`,
    );
  }
  return errors;
}

/** True when `n` is a whole number inside the inclusive range. */
export function isInRange(n: number, range: ForceRange): boolean {
  return isInt(n) && n >= range.min && n <= range.max;
}

/** True when `seq` is a permutation of 0..n-1. */
export function isPermutation(seq: readonly number[], n: number): boolean {
  if (seq.length !== n) return false;
  const seen = new Uint8Array(n);
  for (const i of seq) {
    if (!isInt(i) || i < 0 || i >= n || seen[i]) return false;
    seen[i] = 1;
  }
  return true;
}
