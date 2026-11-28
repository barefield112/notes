import { useRef, useState } from 'react';
import { newId } from '../domain/ids';
import type { DecoyNote, Settings } from '../domain/models';
import { actions, type AppData } from '../state/store';
import { Field, Panel, Toggle, TopBar } from './ui';

export function SettingsPanel({ data, onDone }: { data: AppData; onDone(): void }) {
  const [s, setS] = useState<Settings>(() => structuredClone(data.settings));
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<Settings>) => {
    setS((x) => ({ ...x, ...patch }));
    setDirty(true);
  };
  const updateNote = (id: string, patch: Partial<DecoyNote>) =>
    update({ decoyNotes: s.decoyNotes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });

  const save = () => {
    actions.saveSettings({ ...s, activeConfigId: data.settings.activeConfigId });
    setDirty(false);
    setMsg('Saved.');
  };

  const download = () => {
    const blob = new Blob([actions.exportBackup()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `notes-force-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <TopBar
        title="Settings"
        onBack={() => {
          if (dirty && !confirm('Discard unsaved changes?')) return;
          onDone();
        }}
        actions={
          <button className="m-btn primary" onClick={save} disabled={!dirty}>
            Save
          </button>
        }
      />
      <main className="m-main narrow">
        {msg && (
          <div className="m-toast" onAnimationEnd={() => setMsg(null)}>
            {msg}
          </div>
        )}
        <Panel title="Notes app appearance">
          <div className="m-two">
            <Field label="Folder title" hint="The large title on the main screen, e.g. “Notes” or “All iCloud”.">
              <input value={s.folderTitle} onChange={(e) => update({ folderTitle: e.target.value })} />
            </Field>
            <Field label="Line under the title (optional)" hint="e.g. “12 Notes”. Leave empty for none.">
              <input value={s.subtitle} onChange={(e) => update({ subtitle: e.target.value })} />
            </Field>
            <Field label="Appearance">
              <select value={s.appearance} onChange={(e) => update({ appearance: e.target.value as Settings['appearance'] })}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
                <option value="system">Match the phone</option>
              </select>
            </Field>
            <Field label="Folder name on each note" hint="Shown with a folder icon under each note when enabled.">
              <input value={s.folderName} onChange={(e) => update({ folderName: e.target.value })} />
            </Field>
            <Toggle label="Show the folder line under each note" checked={s.showFolderLine} onChange={(v) => update({ showFolderLine: v })} />
            <Toggle
              label="Show the formatting bar above the keyboard"
              hint="Draws the Aa / checklist / table bar while the spectator types."
              checked={s.showFormatBar}
              onChange={(v) => update({ showFormatBar: v })}
            />
          </div>
        </Panel>

        <Panel title="Getting back here">
          <ul className="m-plain">
            <li>
              <strong>Open this dashboard:</strong> on the Notes screen (or Folders screen), press and hold the large title for about one
              second.
            </li>
            <li>
              <strong>Silent reset:</strong> press and hold the <code>•••</code> button on the main Notes screen for about 1.5 seconds. The
              spectator's number and typing are cleared; nothing visible happens except the note text resetting.
            </li>
            <li>
              On a computer you can also open <code>/#magician</code>.
            </li>
          </ul>
          <div className="m-two">
            <Field label="Passcode (optional)" hint="Digits only. Asked after the hold gesture. Leave empty for none.">
              <input inputMode="numeric" value={s.pin} onChange={(e) => update({ pin: e.target.value.replace(/\D/g, '').slice(0, 8) })} />
            </Field>
            <Toggle label="Enable silent reset gesture" checked={s.secretReset} onChange={(v) => update({ secretReset: v })} />
            <Toggle
              label="Reset when the app reloads"
              hint="Every reload or relaunch starts a fresh performance. Turn off for live shows if you want a reload mid-trick to keep the spectator's number."
              checked={s.resetOnReload}
              onChange={(v) => update({ resetOnReload: v })}
            />
          </div>
        </Panel>

        <Panel
          title="Other notes on the main screen"
          aside={
            <button
              className="m-btn small"
              onClick={() =>
                update({ decoyNotes: [...s.decoyNotes, { id: newId('note'), title: 'New note', body: '', pinned: false, daysAgo: 2, time: '14:30' }] })
              }
            >
              + Add note
            </button>
          }
        >
          <p className="m-hint">
            These make the Notes app look lived-in. Dates are relative (“2 days ago”) so they stay believable every time you perform.
          </p>
          <div className="m-decoys">
            {s.decoyNotes.map((n) => (
              <div key={n.id} className="m-decoy">
                <div className="m-two">
                  <Field label="Title">
                    <input value={n.title} onChange={(e) => updateNote(n.id, { title: e.target.value })} />
                  </Field>
                  <div className="m-inline">
                    <Field label="Days ago">
                      <input type="number" min={0} value={n.daysAgo} onChange={(e) => updateNote(n.id, { daysAgo: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
                    </Field>
                    <Field label="Time">
                      <input type="time" value={n.time} onChange={(e) => updateNote(n.id, { time: e.target.value || '12:00' })} />
                    </Field>
                  </div>
                </div>
                <Field label="Body">
                  <textarea rows={3} value={n.body} onChange={(e) => updateNote(n.id, { body: e.target.value })} />
                </Field>
                <div className="m-inline spread">
                  <Toggle label="Pinned" checked={n.pinned} onChange={(v) => updateNote(n.id, { pinned: v })} />
                  <button className="m-btn small ghost danger" onClick={() => update({ decoyNotes: s.decoyNotes.filter((x) => x.id !== n.id) })}>
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Backup & data">
          <p className="m-hint">Everything is stored only on this device. Export a backup before clearing website data or switching phones.</p>
          <div className="m-row-buttons">
            <button className="m-btn" onClick={download}>
              Export backup
            </button>
            <button className="m-btn" onClick={() => fileRef.current?.click()}>
              Import backup…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                if (!confirm('Importing replaces all lists, performances and settings on this device. Continue?')) return;
                try {
                  await actions.importBackup(await f.text());
                  onDone();
                } catch (err) {
                  alert((err as Error).message);
                }
              }}
            />
            <button
              className="m-btn ghost danger"
              onClick={async () => {
                if (confirm('Erase everything and restore the sample lists? This cannot be undone.')) {
                  await actions.resetAllData();
                  onDone();
                }
              }}
            >
              Restore samples (erase all)
            </button>
          </div>
        </Panel>
      </main>
    </>
  );
}
