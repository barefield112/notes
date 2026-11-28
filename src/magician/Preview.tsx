import { useMemo, useState } from 'react';
import { randomSeed } from '../engine';
import { newId } from '../domain/ids';
import type { PerformanceState } from '../domain/models';
import { addCreatedNote, applyNoteText, discardCreatedNote, forceItemText, revealList, startPerformance } from '../domain/performance';
import { useBindings } from '../app/bindings';
import { NotesApp } from '../spectator/notes/NotesApp';
import type { AppData } from '../state/store';
import { TopBar } from './ui';

/**
 * Runs the real spectator interface against a throw-away performance, so the
 * magician can rehearse without touching the live performance.
 */
export function Preview({ data, configId, onDone }: { data: AppData; configId: string; onDone(): void }) {
  const config = data.configs.find((c) => c.id === configId);
  const list = config && data.lists.find((l) => l.id === config.listId);
  const make = () => (config && list ? startPerformance(config, list, randomSeed(), Date.now(), newId('preview')) : null);
  const [perf, setPerf] = useState<PerformanceState | null>(make);

  if (!perf) {
    return (
      <>
        <TopBar title="Preview" onBack={onDone} />
        <main className="m-main narrow">
          <p>This performance can't be previewed (its list is missing).</p>
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar
        title={`Preview · ${config!.name}`}
        onBack={onDone}
        actions={
          <button className="m-btn" onClick={() => setPerf(make())}>
            Restart preview
          </button>
        }
      />
      <main className="m-preview">
        <div className="m-phone">
          <PreviewPhone data={data} perf={perf} setPerf={setPerf} />
        </div>
        <aside className="m-preview-side">
          <h3>Behind the scenes</h3>
          <dl>
            <dt>Force item</dt>
            <dd>{forceItemText(perf) ?? '—'}</dd>
            <dt>Status</dt>
            <dd>{perf.status === 'awaiting' ? 'Waiting for a number' : perf.status === 'armed' ? 'Number received (not yet shown)' : 'List shown and locked'}</dd>
            <dt>Spectator's number</dt>
            <dd>{perf.number ?? (perf.rejectedNumber !== null ? `${perf.rejectedNumber} (out of range)` : '—')}</dd>
          </dl>
          <p className="m-hint">
            This is a sandbox: nothing here affects the live performance. Click a note, type a number, go back, then open the pinned list.
            On a phone, use the real app for keyboard behaviour.
          </p>
        </aside>
      </main>
    </>
  );
}

function PreviewPhone({ data, perf, setPerf }: { data: AppData; perf: PerformanceState; setPerf(fn: (p: PerformanceState | null) => PerformanceState | null): void }) {
  const handlers = useMemo(
    () => ({
      onNoteText: (id: string, text: string) => setPerf((p) => p && applyNoteText(p, id, text, Date.now())),
      onListShown: () => setPerf((p) => p && revealList(p, Date.now())),
      onCreateNote: () => {
        const id = newId('new');
        setPerf((p) => p && addCreatedNote(p, id, Date.now()));
        return id;
      },
      onDiscardNote: (id: string) => setPerf((p) => p && discardCreatedNote(p, id)),
      onSecretEnter: () => {},
    }),
    [setPerf],
  );
  const bindings = useBindings(data.settings, perf, handlers);
  return <NotesApp bindings={bindings} framed />;
}
