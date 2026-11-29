/**
 * iOS 26-style control morph for push/pop navigation.
 *
 * Controls tagged with `data-morph="<slot>"` (back, top-right, bottom-left, …)
 * stay fixed on screen while the pages slide underneath. For each slot, a glass
 * "blob" stretches from the outgoing control's shape to the incoming one's with
 * a soft spring, swelling slightly on the way, while the old icons blur out and
 * the new ones blur in (e.g. the ••• circle stretching into the Share + ••• pill).
 *
 * Performance notes (this runs while a whole page slides and mounts):
 * - Icons are never blurred per frame. Each icon set has a sharp copy and a
 *   pre-blurred copy and only their opacity animates (GPU-composited).
 * - The swell is a transform animation (composited); only the blob's box
 *   animates layout, and it is a single small absolutely positioned element.
 * - Cleanup waits for the animations to really finish rather than a timer, so a
 *   slow first frame on the phone can't make the controls snap mid-animation.
 */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function boxIn(el: HTMLElement, layer: HTMLElement): Box {
  const r = el.getBoundingClientRect();
  const l = layer.getBoundingClientRect();
  return { x: r.left - l.left, y: r.top - l.top, w: r.width, h: r.height };
}

function slots(layer: HTMLElement | null): Map<string, HTMLElement> {
  const m = new Map<string, HTMLElement>();
  layer?.querySelectorAll<HTMLElement>('[data-morph]').forEach((el) => {
    if (el.getClientRects().length) m.set(el.dataset.morph!, el);
  });
  return m;
}

function sameShape(a: Box, b: Box) {
  return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1;
}

function clone(el: HTMLElement, box: Box, blurred: boolean): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  c.removeAttribute('data-morph');
  c.classList.add('morph-content');
  if (blurred) c.classList.add('morph-blurred');
  c.style.width = `${box.w}px`;
  c.style.height = `${box.h}px`;
  return c;
}

function frame(b: Box): Keyframe {
  const r = Math.min(b.w, b.h) / 2;
  return { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, borderRadius: `${r}px` };
}

/** A soft spring with a small overshoot, as a linear() easing where supported. */
const SPRING = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    // Damped spring response, normalised to end exactly at 1.
    const v = 1 - Math.exp(-6.2 * t) * Math.cos(7.2 * t);
    pts.push((i === 24 ? 1 : v).toFixed(4));
  }
  const linear = `linear(${pts.join(', ')})`;
  return typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', linear)
    ? linear
    : 'cubic-bezier(0.25, 1.12, 0.4, 1)';
})();

type Fade = [opacity: number, offset: number][];

function fade(el: HTMLElement, steps: Fade, duration: number): Animation {
  return el.animate(
    steps.map(([opacity, offset]) => ({ opacity, offset })),
    { duration, easing: 'linear', fill: 'forwards' },
  );
}

/** Run the morph between two navigation layers. Returns a cleanup function. */
export function morphControls(root: HTMLElement, fromLayer: HTMLElement | null, toLayer: HTMLElement | null, duration: number): () => void {
  if (!fromLayer || !toLayer) return () => {};
  const from = slots(fromLayer);
  const to = slots(toLayer);
  const keys = new Set([...from.keys(), ...to.keys()]);
  if (!keys.size) return () => {};

  const overlay = document.createElement('div');
  overlay.className = 'morph-layer';
  root.appendChild(overlay);
  const hidden: HTMLElement[] = [];
  const animations: Animation[] = [];

  for (const key of keys) {
    const a = from.get(key);
    const b = to.get(key);
    const src = (b ?? a)!;
    const aBox = a && boxIn(a, fromLayer);
    const bBox = b && boxIn(b, toLayer);

    for (const el of [a, b]) {
      if (el) {
        el.style.visibility = 'hidden';
        hidden.push(el);
      }
    }

    const blob = document.createElement('div');
    blob.className = 'morph-blob';
    if (src.classList.contains('glass')) blob.classList.add('glass');
    else blob.style.background = getComputedStyle(src).backgroundColor;
    overlay.appendChild(blob);

    if (aBox && bBox) {
      if (sameShape(aBox, bBox) && a!.innerHTML === b!.innerHTML) {
        // Identical control (Back, Compose): it simply stays put.
        Object.assign(blob.style, frame(bBox));
        blob.append(clone(b!, bBox, false));
        continue;
      }
      Object.assign(blob.style, frame(aBox));
      const aSharp = clone(a!, aBox, false);
      const aBlur = clone(a!, aBox, true);
      const bSharp = clone(b!, bBox, false);
      const bBlur = clone(b!, bBox, true);
      blob.append(aBlur, aSharp, bBlur, bSharp);

      animations.push(
        blob.animate([frame(aBox), frame(bBox)], { duration, easing: SPRING, fill: 'forwards' }),
        // A slight liquid swell while it stretches (transform only: cheap).
        blob.animate(
          [
            { transform: 'scale(1, 1)' },
            { transform: 'scale(1.04, 1.1)', offset: 0.3 },
            { transform: 'scale(1, 1)' },
          ],
          { duration: duration * 0.8, easing: 'ease-in-out' },
        ),
        fade(aSharp, [[1, 0], [0, 0.22], [0, 1]], duration),
        fade(aBlur, [[0, 0], [1, 0.15], [0, 0.45], [0, 1]], duration),
        fade(bBlur, [[0, 0], [0, 0.3], [1, 0.5], [0, 0.85], [0, 1]], duration),
        fade(bSharp, [[0, 0], [0, 0.55], [1, 0.9], [1, 1]], duration),
      );
    } else {
      // Control appears or disappears in place: fade through a blurred copy.
      const box = (bBox ?? aBox)!;
      Object.assign(blob.style, frame(box));
      const sharp = clone(src, box, false);
      const blur = clone(src, box, true);
      blob.append(blur, sharp);
      const appear = !!bBox;
      animations.push(
        blob.animate(
          appear
            ? [{ opacity: 0, transform: 'scale(0.75)' }, { opacity: 1, transform: 'scale(1)' }]
            : [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.75)' }],
          { duration: duration * 0.7, easing: SPRING, fill: 'forwards' },
        ),
        fade(sharp, appear ? [[0, 0], [0, 0.5], [1, 1]] : [[1, 0], [0, 0.4], [0, 1]], duration * 0.7),
        fade(blur, appear ? [[1, 0], [1, 0.5], [0, 1]] : [[0, 0], [1, 0.4], [1, 1]], duration * 0.7),
      );
    }
  }

  // Keep the overlay for the whole navigation even if every control is unchanged.
  animations.push(overlay.animate([{ opacity: 1 }, { opacity: 1 }], { duration }));

  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    hidden.forEach((el) => (el.style.visibility = ''));
    overlay.remove();
  };
  // Finish when the animations actually finish (robust to a slow first frame);
  // the timer is only a safety net in case an animation is cancelled.
  Promise.all(animations.map((an) => an.finished)).then(cleanup, cleanup);
  window.setTimeout(cleanup, duration + 1500);
  return cleanup;
}
