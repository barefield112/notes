import type { ForceRange } from '../engine';

export interface ListItem {
  id: string;
  text: string;
}

/** A reusable list of items. Lists never own a force item — configurations do. */
export interface ForceList {
  id: string;
  name: string;
  /** Default title of the note the spectator sees, e.g. "List of Cards". */
  spectatorTitle: string;
  items: ListItem[];
  createdAt: number;
  updatedAt: number;
}

export type MethodId = 'random' | 'preserve' | 'cyclic' | (string & {});

export interface ListNoteSettings {
  /** Overrides the list's spectatorTitle when non-empty. */
  title: string;
  /** Optional line shown under the title (also the preview on the main screen). */
  intro: string;
  pinned: boolean;
  /** How many days before "today" the note appears to have been written. */
  daysAgo: number;
}

export interface InputNoteSettings {
  /** Title of the note the spectator types into. Empty = a blank note. */
  title: string;
  pinned: boolean;
  daysAgo: number;
}

/** A saved performance: which list, which force, which rules, how it is presented. */
export interface PerformanceConfig {
  id: string;
  name: string;
  listId: string;
  forceItemId: string | null;
  range: ForceRange;
  method: MethodId;
  /** Optional custom base order (item ids). Null = use the list's saved order. */
  sequence: string[] | null;
  /**
   * Keep the same item on line 1 in every performance (it is the note's preview
   * on the main screen). Missing on older saved data = on.
   */
  pinTop?: boolean;
  /** Item pinned to line 1. Null = automatic (first item of the base order that isn't the force). */
  topItemId?: string | null;
  /** Show only the first N lines of the generated list. Null = show all. */
  visibleCount: number | null;
  listNote: ListNoteSettings;
  inputNote: InputNoteSettings;
  /** Numbers typed into brand-new notes (compose button) also count as input. */
  acceptNewNotes: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Background notes that make the Notes app look lived-in. */
export interface DecoyNote {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  daysAgo: number;
  /** "HH:MM", 24h. Used for "Today" timestamps and the in-note date. */
  time: string;
}

export type Appearance = 'dark' | 'light' | 'system';

export interface Settings {
  folderTitle: string;
  subtitle: string;
  /** Show the "📁 Notes" line under each note (as in the All iCloud view). */
  showFolderLine: boolean;
  folderName: string;
  appearance: Appearance;
  /** Optional PIN required to open the dashboard from the spectator app. */
  pin: string;
  /** Draw the Notes formatting bar above the keyboard while typing. */
  showFormatBar: boolean;
  /** Long-press the ••• button on the main Notes screen to silently reset. */
  secretReset: boolean;
  /** Start a fresh performance every time the app is loaded or reloaded. */
  resetOnReload: boolean;
  decoyNotes: DecoyNote[];
  activeConfigId: string | null;
}

export type PerformanceStatus = 'awaiting' | 'armed' | 'revealed';

/** Everything a performance needs, frozen at the moment it started. */
export interface PerformanceSnapshot {
  config: PerformanceConfig;
  listTitle: string;
  items: ListItem[];
}

export interface CreatedNote {
  id: string;
  createdAt: number;
}

export interface PerformanceState {
  id: string;
  startedAt: number;
  seed: number;
  snapshot: PerformanceSnapshot;
  status: PerformanceStatus;
  /** Text the spectator has typed, keyed by note id (input note + created notes). */
  noteTexts: Record<string, string>;
  noteEditedAt: Record<string, number>;
  createdNotes: CreatedNote[];
  /** The note that supplied the current number. */
  inputNoteId: string | null;
  /** Current valid spectator number (null until a valid one is typed). */
  number: number | null;
  /** Last number typed that was outside the range, for the dashboard. */
  rejectedNumber: number | null;
  /** Locked list lines, set the first time the list note is shown after a valid number. */
  lockedLines: string[] | null;
  revealedAt: number | null;
}

export const INPUT_NOTE_ID = 'input-note';
export const LIST_NOTE_ID = 'list-note';
