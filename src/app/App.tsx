import { useEffect, useState } from 'react';
import { actions, useAppData } from '../state/store';
import { NotesApp } from '../spectator/notes/NotesApp';
import { Dashboard } from '../magician/Dashboard';
import { PinGate } from './PinGate';
import { useBindings } from './bindings';
import type { AppData } from '../state/store';
import type { PerformanceState } from '../domain/models';

type Mode = 'spectator' | 'pin' | 'magician';

function initialMode(): Mode {
  // Desktop convenience: open /#magician directly. The installed iPhone app has no URL bar,
  // so on the phone the only way in is the hidden gesture.
  return location.hash.replace('#', '') === 'magician' ? 'magician' : 'spectator';
}

export function App() {
  const data = useAppData();
  const [mode, setMode] = useState<Mode>(initialMode);

  useEffect(() => {
    document.documentElement.dataset.mode = mode === 'magician' ? 'magician' : 'spectator';
    if (mode !== 'magician' && location.hash) history.replaceState(null, '', location.pathname + location.search);
  }, [mode]);

  if (!data) return null; // black screen while loading: nothing magical flashes up

  if (mode === 'magician') {
    return <Dashboard onLaunch={() => setMode('spectator')} />;
  }

  return (
    <>
      {data.performance && (
        <Spectator
          data={data}
          perf={data.performance}
          onEnter={() => setMode(data.settings.pin ? 'pin' : 'magician')}
        />
      )}
      {mode === 'pin' && (
        <PinGate pin={data.settings.pin} onSuccess={() => setMode('magician')} onCancel={() => setMode('spectator')} />
      )}
    </>
  );
}

function Spectator({ data, perf, onEnter }: { data: AppData; perf: PerformanceState; onEnter(): void }) {
  const bindings = useBindings(data.settings, perf, {
    onNoteText: actions.noteText,
    onListShown: actions.listShown,
    onCreateNote: actions.createNote,
    onDiscardNote: actions.discardNote,
    onSecretEnter: onEnter,
    onSecretReset: data.settings.secretReset ? actions.resetPerformance : undefined,
  });
  return <NotesApp bindings={bindings} persistKey="notes-force:route" />;
}
