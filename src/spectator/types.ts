import type { SceneNote } from '../domain/scene';
import type { Appearance } from '../domain/models';

/**
 * The contract between the performance layer and ANY spectator interface.
 * A spectator UI receives what to show and reports what the spectator did.
 * It never sees the force item, the configuration, or the engine.
 */
export interface SpectatorPresentation {
  folderTitle: string;
  subtitle: string;
  showFolderLine: boolean;
  folderName: string;
  appearance: Appearance;
  showFormatBar: boolean;
}

export interface SpectatorBindings {
  /** Changes whenever a new performance starts; UIs reset transient state on change. */
  sessionId: string;
  presentation: SpectatorPresentation;
  notes: SceneNote[];
  /** Lines of the list note as they should appear right now. */
  listLines: string[];
  now: number;
  onNoteText(noteId: string, text: string): void;
  /** The list note became visible to the spectator. */
  onListShown(): void;
  /** Spectator created a new note; returns its id. */
  onCreateNote(): string | null;
  onDiscardNote(noteId: string): void;
  /** Hidden magician gesture: open the dashboard. */
  onSecretEnter(): void;
  /** Hidden magician gesture: silent reset (undefined = disabled). */
  onSecretReset?: () => void;
}
