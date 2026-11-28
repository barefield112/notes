/**
 * Builds the set of notes a spectator interface displays, from settings and the
 * current performance. UI-agnostic: a future spectator theme can reuse it.
 */
import { INPUT_NOTE_ID, LIST_NOTE_ID, type PerformanceState, type Settings } from './models';
import { currentListLines } from './performance';

export type SceneNoteKind = 'static' | 'input' | 'list' | 'created';

export interface SceneNote {
  id: string;
  kind: SceneNoteKind;
  pinned: boolean;
  timestamp: number;
  title: string;
  preview: string;
  /** Full text for static/input/created notes (first line = title). Empty for the list note. */
  text: string;
  editable: boolean;
}

const DAY = 86_400_000;

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Timestamp for "N days ago at HH:MM", never in the future. */
export function relativeTimestamp(now: number, daysAgo: number, time: string): number {
  const [h, m] = time.split(':').map((x) => parseInt(x, 10) || 0);
  const day = new Date(startOfDay(now) - Math.max(0, daysAgo) * DAY + 12 * 3600_000);
  day.setHours(h, m, 0, 0);
  const t = day.getTime();
  return t > now ? now - 23 * 60_000 : t;
}

function firstLines(text: string): { title: string; preview: string } {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  return { title: lines[0] ?? 'New Note', preview: lines[1] ?? 'No additional text' };
}

export function inputNoteText(perf: PerformanceState): string {
  const saved = perf.noteTexts[INPUT_NOTE_ID];
  if (saved !== undefined) return saved;
  const title = perf.snapshot.config.inputNote.title.trim();
  return title ? `${title}\n` : '';
}

export function buildScene(settings: Settings, perf: PerformanceState, now: number): SceneNote[] {
  const cfg = perf.snapshot.config;
  const notes: SceneNote[] = [];

  for (const d of settings.decoyNotes) {
    const text = d.body ? `${d.title}\n${d.body}` : d.title;
    notes.push({
      id: d.id,
      kind: 'static',
      pinned: d.pinned,
      timestamp: relativeTimestamp(now, d.daysAgo, d.time),
      ...firstLines(text),
      text,
      editable: false,
    });
  }

  const listLines = currentListLines(perf);
  const intro = cfg.listNote.intro.trim();
  notes.push({
    id: LIST_NOTE_ID,
    kind: 'list',
    pinned: cfg.listNote.pinned,
    timestamp: relativeTimestamp(now, cfg.listNote.daysAgo, '19:42'),
    title: perf.snapshot.listTitle,
    preview: intro || listLines[0] || 'No additional text',
    text: '',
    editable: false,
  });

  const inputText = inputNoteText(perf);
  notes.push({
    id: INPUT_NOTE_ID,
    kind: 'input',
    pinned: cfg.inputNote.pinned,
    timestamp: perf.noteEditedAt[INPUT_NOTE_ID] ?? relativeTimestamp(perf.startedAt, cfg.inputNote.daysAgo, '09:41'),
    ...firstLines(inputText),
    text: inputText,
    editable: true,
  });

  for (const c of perf.createdNotes) {
    const text = perf.noteTexts[c.id] ?? '';
    notes.push({
      id: c.id,
      kind: 'created',
      pinned: false,
      timestamp: perf.noteEditedAt[c.id] ?? c.createdAt,
      ...firstLines(text),
      text,
      editable: true,
    });
  }

  return notes.sort((a, b) => b.timestamp - a.timestamp);
}

export type SectionKey = 'pinned' | 'today' | 'yesterday' | 'week' | 'month' | `m:${string}` | `y:${string}`;

export interface NoteSection {
  key: SectionKey;
  label: string;
  notes: SceneNote[];
}

/** Group notes the way Notes does: Pinned, Today, Yesterday, Previous 7/30 Days, months, years. */
export function groupNotes(notes: SceneNote[], now: number, locale?: string): NoteSection[] {
  const today = startOfDay(now);
  const thisYear = new Date(now).getFullYear();
  const sections = new Map<string, NoteSection>();
  const add = (key: SectionKey, label: string, n: SceneNote) => {
    if (!sections.has(key)) sections.set(key, { key, label, notes: [] });
    sections.get(key)!.notes.push(n);
  };
  const monthFmt = new Intl.DateTimeFormat(locale, { month: 'long' });

  for (const n of notes) {
    if (n.pinned) {
      add('pinned', 'Pinned', n);
      continue;
    }
    const day = startOfDay(n.timestamp);
    const diff = Math.round((today - day) / DAY);
    const d = new Date(n.timestamp);
    if (diff <= 0) add('today', 'Today', n);
    else if (diff === 1) add('yesterday', 'Yesterday', n);
    else if (diff <= 7) add('week', 'Previous 7 Days', n);
    else if (diff <= 30) add('month', 'Previous 30 Days', n);
    else if (d.getFullYear() === thisYear) add(`m:${d.getMonth()}`, monthFmt.format(d), n);
    else add(`y:${d.getFullYear()}`, String(d.getFullYear()), n);
  }
  const order = (s: NoteSection) => (s.key === 'pinned' ? -1 : 0);
  return [...sections.values()].sort((a, b) => order(a) - order(b));
}
