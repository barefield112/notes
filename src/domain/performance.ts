/**
 * Performance lifecycle. Pure functions: (state, event) → new state.
 * The spectator UI and storage layers call these; they never touch the engine directly.
 *
 * Lifecycle:
 *   awaiting  — no valid number yet. The list note shows a neutral (unforced) order.
 *   armed     — a valid number is held. The number can still be edited; the forced
 *               list is derived from it but not yet locked.
 *   revealed  — the list note has been shown with the forced order. The lines are
 *               locked and never change until the magician resets.
 */
import {
  generateBaselineList,
  generateForcedList,
  getMethod,
  isInRange,
  parseSpectatorNumber,
  validateRange,
} from '../engine';
import {
  INPUT_NOTE_ID,
  type ForceList,
  type PerformanceConfig,
  type PerformanceState,
} from './models';

/** Problems that would stop a configuration from forcing correctly. Empty = ready. */
export function configProblems(config: PerformanceConfig, list: ForceList | undefined): string[] {
  if (!list) return ['The selected list no longer exists.'];
  const problems: string[] = [];
  const n = list.items.length;
  if (n === 0) problems.push('The list has no items.');
  if (!config.forceItemId) problems.push('No force item selected.');
  else if (!list.items.some((i) => i.id === config.forceItemId)) {
    problems.push('The force item is no longer in the list.');
  }
  problems.push(...validateRange(config.range, n));
  if (!getMethod(config.method)) problems.push(`Unknown arrangement method "${config.method}".`);
  if (config.sequence && sequenceIndices(config.sequence, list.items) === undefined) {
    problems.push('The saved sequence is out of date with the list. Re-save the sequence.');
  }
  if (config.visibleCount !== null) {
    if (!Number.isInteger(config.visibleCount) || config.visibleCount < config.range.max) {
      problems.push(`"Lines shown" must be at least the maximum number (${config.range.max}).`);
    }
  }
  return problems;
}

function sequenceIndices(sequence: string[], items: { id: string }[]): number[] | undefined {
  if (sequence.length !== items.length) return undefined;
  const indexById = new Map(items.map((it, i) => [it.id, i]));
  const out: number[] = [];
  const seen = new Set<number>();
  for (const id of sequence) {
    const i = indexById.get(id);
    if (i === undefined || seen.has(i)) return undefined;
    seen.add(i);
    out.push(i);
  }
  return out;
}

export function startPerformance(
  config: PerformanceConfig,
  list: ForceList,
  seed: number,
  now: number,
  id: string,
): PerformanceState {
  return {
    id,
    startedAt: now,
    seed,
    snapshot: {
      config: structuredClone(config),
      listTitle: config.listNote.title.trim() || list.spectatorTitle || list.name,
      items: list.items.map((i) => ({ ...i })),
    },
    status: 'awaiting',
    noteTexts: {},
    noteEditedAt: {},
    createdNotes: [],
    inputNoteId: null,
    number: null,
    rejectedNumber: null,
    lockedLines: null,
    revealedAt: null,
  };
}

/** True while nothing the spectator could have seen depends on the snapshot. */
export function isPristine(perf: PerformanceState): boolean {
  return perf.status === 'awaiting' && Object.keys(perf.noteTexts).length === 0 && perf.createdNotes.length === 0;
}

/** The text the spectator typed, excluding a pre-filled title line. */
export function typedPortion(perf: PerformanceState, noteId: string, text: string): string {
  if (noteId !== INPUT_NOTE_ID) return text;
  const title = perf.snapshot.config.inputNote.title.trim();
  if (!title) return text;
  const [first, ...rest] = text.split('\n');
  return first.trim() === title ? rest.join('\n') : text;
}

function acceptsInput(perf: PerformanceState, noteId: string): boolean {
  if (noteId === INPUT_NOTE_ID) return true;
  return perf.snapshot.config.acceptNewNotes && perf.createdNotes.some((n) => n.id === noteId);
}

/** Record spectator typing. Updates the held number unless the list is already revealed. */
export function applyNoteText(perf: PerformanceState, noteId: string, text: string, now: number): PerformanceState {
  const next: PerformanceState = {
    ...perf,
    noteTexts: { ...perf.noteTexts, [noteId]: text },
    noteEditedAt: { ...perf.noteEditedAt, [noteId]: now },
  };
  if (perf.status === 'revealed' || !acceptsInput(perf, noteId)) return next;

  const n = parseSpectatorNumber(typedPortion(perf, noteId, text));
  if (n !== null && isInRange(n, perf.snapshot.config.range)) {
    return { ...next, number: n, inputNoteId: noteId, status: 'armed', rejectedNumber: null };
  }
  const out = { ...next, rejectedNumber: n !== null ? n : next.rejectedNumber };
  if (perf.inputNoteId === noteId) {
    // The note that held the number no longer contains a valid one.
    return { ...out, number: null, inputNoteId: null, status: 'awaiting' };
  }
  return out;
}

/**
 * The item kept on line 1 (the main-screen preview), or null when pinning is off.
 * A chosen item is used if it is still in the list and isn't the force item;
 * otherwise the first item of the base order that isn't the force item.
 */
export function topItemIndex(config: PerformanceConfig, items: { id: string }[]): number | null {
  if (config.pinTop === false || items.length < 2) return null;
  const forceIndex = items.findIndex((i) => i.id === config.forceItemId);
  const chosen = config.topItemId ? items.findIndex((i) => i.id === config.topItemId) : -1;
  if (chosen >= 0 && chosen !== forceIndex) return chosen;
  const base = (config.sequence && sequenceIndices(config.sequence, items)) || items.map((_, i) => i);
  return base.find((i) => i !== forceIndex) ?? null;
}

function forceSetup(perf: PerformanceState) {
  const { config, items } = perf.snapshot;
  const texts = items.map((i) => i.text);
  const forceIndex = items.findIndex((i) => i.id === config.forceItemId);
  const sequence = config.sequence ? sequenceIndices(config.sequence, items) : undefined;
  const anchorIndex = topItemIndex(config, items) ?? undefined;
  return { config, texts, forceIndex, sequence, anchorIndex };
}

function truncate(lines: string[], perf: PerformanceState): string[] {
  const { visibleCount, range } = perf.snapshot.config;
  if (visibleCount === null) return lines;
  return lines.slice(0, Math.max(visibleCount, range.max));
}

/** The unforced order shown if the list is opened before any number is given. */
export function baselineLines(perf: PerformanceState): string[] {
  const { config, texts, sequence, forceIndex, anchorIndex } = forceSetup(perf);
  try {
    return truncate(
      generateBaselineList({ items: texts, method: config.method, seed: perf.seed, sequence, forceIndex, anchorIndex }),
      perf,
    );
  } catch {
    return truncate(texts, perf);
  }
}

/** The lines the list note shows right now. */
export function currentListLines(perf: PerformanceState): string[] {
  if (perf.lockedLines) return perf.lockedLines;
  if (perf.number === null) return baselineLines(perf);
  const { config, texts, forceIndex, sequence, anchorIndex } = forceSetup(perf);
  if (forceIndex < 0) return baselineLines(perf);
  try {
    const lines = generateForcedList({
      items: texts,
      forceIndex,
      position: perf.number,
      range: config.range,
      method: config.method,
      seed: perf.seed,
      sequence,
      anchorIndex,
    });
    return truncate(lines, perf);
  } catch {
    return baselineLines(perf);
  }
}

/** Called when the list note is displayed. Locks the forced order the first time. */
export function revealList(perf: PerformanceState, now: number): PerformanceState {
  if (perf.status !== 'armed') return perf;
  return { ...perf, status: 'revealed', lockedLines: currentListLines(perf), revealedAt: now };
}

export function addCreatedNote(perf: PerformanceState, id: string, now: number): PerformanceState {
  return {
    ...perf,
    createdNotes: [...perf.createdNotes, { id, createdAt: now }],
    noteTexts: { ...perf.noteTexts, [id]: '' },
    noteEditedAt: { ...perf.noteEditedAt, [id]: now },
  };
}

/** Real Notes deletes a new note that is left empty. */
export function discardCreatedNote(perf: PerformanceState, id: string): PerformanceState {
  const noteTexts = { ...perf.noteTexts };
  const noteEditedAt = { ...perf.noteEditedAt };
  delete noteTexts[id];
  delete noteEditedAt[id];
  const wasInput = perf.inputNoteId === id && perf.status !== 'revealed';
  return {
    ...perf,
    createdNotes: perf.createdNotes.filter((n) => n.id !== id),
    noteTexts,
    noteEditedAt,
    ...(wasInput ? { number: null, inputNoteId: null, status: 'awaiting' as const } : {}),
  };
}

/** The force item text for this performance (for the dashboard only). */
export function forceItemText(perf: PerformanceState): string | null {
  const { config, items } = perf.snapshot;
  return items.find((i) => i.id === config.forceItemId)?.text ?? null;
}
