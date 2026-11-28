/**
 * Core force-engine types. Nothing in src/engine may import React, the DOM,
 * storage, or any UI module — it is pure, deterministic logic.
 */

/** Inclusive range of numbers the spectator may choose. 1-based. */
export interface ForceRange {
  min: number;
  max: number;
}

/** A function returning a float in [0, 1). Must be deterministic for a given seed. */
export type Rng = () => number;

export interface ArrangeContext {
  /** Seeded random source. */
  rng: Rng;
  /**
   * Optional base ordering of the list, expressed as a permutation of item
   * indices (0..n-1). Used by order-preserving methods. Defaults to list order.
   */
  sequence?: readonly number[];
  /**
   * The force item's index, when known. Methods may use it to keep the
   * pre-input order and the forced order as similar as possible.
   */
  forceIndex?: number;
}

/**
 * An arrangement method produces a permutation of item indices.
 * Methods work on indices only so they are independent of item type.
 */
export interface ArrangementMethod {
  id: string;
  label: string;
  description: string;
  /**
   * Return a permutation of 0..n-1 in which `forceIndex` sits at array index
   * `targetIndex` (0-based). Implementations may assume inputs are valid.
   */
  arrange(n: number, forceIndex: number, targetIndex: number, ctx: ArrangeContext): number[];
  /** Order to show when no spectator input exists yet (no force applied). */
  baseline(n: number, ctx: ArrangeContext): number[];
}

export class ForceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ForceError';
  }
}
