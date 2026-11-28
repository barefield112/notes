import { createRng } from './rng';
import { getMethod } from './methods';
import { isInRange, isPermutation, validateRange } from './validate';
import { ForceError, type ArrangementMethod, type ForceRange } from './types';

export interface ForceRequest<T> {
  /** The full list, in its saved order. */
  items: readonly T[];
  /** Index (0-based) into `items` of the force item. */
  forceIndex: number;
  /** The spectator's number. 1-based: position 1 is the first line of the list. */
  position: number;
  range: ForceRange;
  /** Arrangement method id, e.g. "random" | "preserve" | "cyclic". */
  method: string;
  /** Seed for any randomness, so a performance is reproducible. */
  seed: number;
  /** Optional base order as a permutation of item indices. */
  sequence?: readonly number[];
  /**
   * Optional item (index into `items`) pinned to position 1 in every
   * arrangement. If the spectator's number is 1 the force item must take
   * position 1, and the pinned item moves to position 2.
   */
  anchorIndex?: number;
}

export interface BaselineRequest<T> {
  items: readonly T[];
  /** Optional force item index, so methods can keep the forced order close to this one. */
  forceIndex?: number;
  method: string;
  seed: number;
  sequence?: readonly number[];
  /** Optional item pinned to position 1. */
  anchorIndex?: number;
}

function checkCommon(n: number, method: string, sequence?: readonly number[]) {
  if (n === 0) throw new ForceError('The list is empty.');
  const m = getMethod(method);
  if (!m) throw new ForceError(`Unknown arrangement method "${method}".`);
  if (sequence && !isPermutation(sequence, n)) {
    throw new ForceError('The saved sequence does not match the list. Re-save the sequence.');
  }
  return m;
}

const validIndex = (i: number | undefined, n: number): i is number =>
  i !== undefined && Number.isInteger(i) && i >= 0 && i < n;

/**
 * Run a method on the list with the anchor item removed, mapping indices in and out.
 * `run` receives the reduced size, a reduced→full index map, and the reduced sequence.
 */
function withoutAnchor(
  n: number,
  anchor: number,
  sequence: readonly number[] | undefined,
  run: (m: number, toFull: number[], toReduced: Map<number, number>, seq?: number[]) => number[],
): number[] {
  const toFull: number[] = [];
  const toReduced = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    if (i === anchor) continue;
    toReduced.set(i, toFull.length);
    toFull.push(i);
  }
  const seq = sequence?.filter((i) => i !== anchor).map((i) => toReduced.get(i)!);
  return run(n - 1, toFull, toReduced, seq).map((i) => toFull[i]);
}

function arrangeIndices(method: ArrangementMethod, req: ForceRequest<unknown>, n: number): number[] {
  const target = req.position - 1;
  const anchor = req.anchorIndex;
  const rng = createRng(req.seed);
  if (!validIndex(anchor, n) || anchor === req.forceIndex || n < 2) {
    return method.arrange(n, req.forceIndex, target, { rng, sequence: req.sequence, forceIndex: req.forceIndex });
  }
  // Arrange everything except the anchor, then put the anchor on top
  // (or second, when the force itself must be on top).
  const rest = withoutAnchor(n, anchor, req.sequence, (m, _toFull, toReduced, seq) => {
    const f = toReduced.get(req.forceIndex)!;
    return method.arrange(m, f, target === 0 ? 0 : target - 1, { rng, sequence: seq, forceIndex: f });
  });
  return target === 0 ? [rest[0], anchor, ...rest.slice(1)] : [anchor, ...rest];
}

/**
 * Produce a new list in which `items[forceIndex]` appears at `position` (1-based),
 * and every other item appears exactly once. Throws ForceError on invalid input.
 */
export function generateForcedList<T>(req: ForceRequest<T>): T[] {
  const n = req.items.length;
  const method = checkCommon(n, req.method, req.sequence);
  const rangeErrors = validateRange(req.range, n);
  if (rangeErrors.length) throw new ForceError(rangeErrors[0]);
  if (!validIndex(req.forceIndex, n)) {
    throw new ForceError('The force item is not in the list.');
  }
  if (!isInRange(req.position, req.range)) {
    throw new ForceError(`${req.position} is outside ${req.range.min}–${req.range.max}.`);
  }

  const order = arrangeIndices(method, req, n);

  // Defensive post-conditions: a broken method must never reach a spectator.
  if (!isPermutation(order, n) || order[req.position - 1] !== req.forceIndex) {
    throw new ForceError(`Arrangement method "${req.method}" produced an invalid order.`);
  }
  return order.map((i) => req.items[i]);
}

/** The order shown before the spectator has given a number (no force applied). */
export function generateBaselineList<T>(req: BaselineRequest<T>): T[] {
  const n = req.items.length;
  if (n === 0) return [];
  const method = checkCommon(n, req.method, req.sequence);
  const forceIndex = validIndex(req.forceIndex, n) ? req.forceIndex : undefined;
  const anchor = req.anchorIndex;
  const rng = createRng(req.seed);

  let order: number[];
  if (validIndex(anchor, n) && anchor !== forceIndex && n >= 2) {
    const rest = withoutAnchor(n, anchor, req.sequence, (m, _toFull, toReduced, seq) =>
      method.baseline(m, { rng, sequence: seq, forceIndex: forceIndex === undefined ? undefined : toReduced.get(forceIndex) }),
    );
    order = [anchor, ...rest];
  } else {
    order = method.baseline(n, { rng, sequence: req.sequence, forceIndex });
  }
  if (!isPermutation(order, n)) {
    throw new ForceError(`Arrangement method "${req.method}" produced an invalid baseline.`);
  }
  return order.map((i) => req.items[i]);
}
