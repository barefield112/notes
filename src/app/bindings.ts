import { useEffect, useMemo, useState } from 'react';
import type { PerformanceState, Settings } from '../domain/models';
import { currentListLines } from '../domain/performance';
import { buildScene } from '../domain/scene';
import type { SpectatorBindings } from '../spectator/types';

export interface SpectatorHandlers {
  onNoteText(noteId: string, text: string): void;
  onListShown(): void;
  onCreateNote(): string | null;
  onDiscardNote(noteId: string): void;
  onSecretEnter(): void;
  onSecretReset?: () => void;
}

/** Re-render once a minute so "Today"/"Yesterday" stay correct during long sessions. */
export function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** Adapts settings + performance into the spectator-interface contract. */
export function useBindings(settings: Settings, perf: PerformanceState, handlers: SpectatorHandlers): SpectatorBindings {
  const clock = useMinuteClock();
  // Use the latest edit time too, so an edited note shows the right timestamp immediately.
  const now = Math.max(clock, ...Object.values(perf.noteEditedAt));
  const notes = useMemo(() => buildScene(settings, perf, now), [settings, perf, now]);
  const listLines = useMemo(() => currentListLines(perf), [perf]);
  return {
    sessionId: perf.id,
    presentation: {
      folderTitle: settings.folderTitle || 'Notes',
      subtitle: settings.subtitle,
      showFolderLine: settings.showFolderLine,
      folderName: settings.folderName || 'Notes',
      appearance: settings.appearance,
      showFormatBar: settings.showFormatBar,
    },
    notes,
    listLines,
    now,
    ...handlers,
  };
}
