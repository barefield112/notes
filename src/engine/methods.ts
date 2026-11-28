import { shuffleInPlace } from './rng';
import type { ArrangeContext, ArrangementMethod } from './types';

function identity(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

function baseSequence(n: number, ctx: ArrangeContext): number[] {
  return ctx.sequence ? [...ctx.sequence] : identity(n);
}

/** Insert `forceIndex` into `others` so it lands at `targetIndex`. */
function insertAt(others: number[], forceIndex: number, targetIndex: number): number[] {
  const out = others.slice();
  out.splice(targetIndex, 0, forceIndex);
  return out;
}

/**
 * Method 1 — a fresh random order each performance; the force item is swapped
 * into the chosen position. Because the forced order is derived from the same
 * shuffle as the pre-input order, only two lines differ between them, so the
 * first line (shown as the note preview) only changes if the spectator picks 1.
 */
export const randomMethod: ArrangementMethod = {
  id: 'random',
  label: 'Randomize remaining items',
  description:
    'Every other item is shuffled into a fresh random order for each performance. The force item is placed at the chosen number.',
  arrange(n, forceIndex, targetIndex, ctx) {
    const order = randomMethod.baseline(n, { ...ctx, forceIndex });
    const k = order.indexOf(forceIndex);
    order[k] = order[targetIndex];
    order[targetIndex] = forceIndex;
    return order;
  },
  baseline(n, ctx) {
    const order = shuffleInPlace(identity(n), ctx.rng);
    // Never lead with the force item before the spectator has chosen.
    if (n > 1 && ctx.forceIndex !== undefined && order[0] === ctx.forceIndex) {
      order[0] = order[1];
      order[1] = ctx.forceIndex;
    }
    return order;
  },
};

/** Method 2 — keep the saved sequence of the other items; move the force item. */
export const preserveMethod: ArrangementMethod = {
  id: 'preserve',
  label: 'Preserve predetermined sequence',
  description:
    'The other items keep the exact order you set. Only the force item moves, into the chosen position.',
  arrange(n, forceIndex, targetIndex, ctx) {
    const others = baseSequence(n, ctx).filter((i) => i !== forceIndex);
    return insertAt(others, forceIndex, targetIndex);
  },
  baseline(n, ctx) {
    return baseSequence(n, ctx);
  },
};

/** Method 3 — rotate the whole sequence like cutting a deck. */
export const cyclicMethod: ArrangementMethod = {
  id: 'cyclic',
  label: 'Cyclic rotation',
  description:
    'The entire sequence keeps its relative order and is rotated (like cutting a deck) until the force item reaches the chosen position.',
  arrange(n, forceIndex, targetIndex, ctx) {
    const seq = baseSequence(n, ctx);
    const k = seq.indexOf(forceIndex);
    const out = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      out[i] = seq[(((k - targetIndex + i) % n) + n) % n];
    }
    return out;
  },
  baseline(n, ctx) {
    return baseSequence(n, ctx);
  },
};

const registry = new Map<string, ArrangementMethod>();

/** Register an arrangement method. New methods can be added without touching the rest of the engine. */
export function registerMethod(method: ArrangementMethod): void {
  registry.set(method.id, method);
}

export function getMethod(id: string): ArrangementMethod | undefined {
  return registry.get(id);
}

export function listMethods(): ArrangementMethod[] {
  return [...registry.values()];
}

registerMethod(randomMethod);
registerMethod(preserveMethod);
registerMethod(cyclicMethod);
