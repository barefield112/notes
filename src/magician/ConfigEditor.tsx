import { useMemo, useState } from 'react';
import { createRng, listMethods, randomSeed, shuffleInPlace } from '../engine';
import { INPUT_NOTE_ID, type PerformanceConfig } from '../domain/models';
import { applyNoteText, configProblems, currentListLines, revealList, startPerformance, topItemIndex } from '../domain/performance';
import { actions, type AppData } from '../state/store';
import { Field, Panel, Toggle, TopBar } from './ui';

interface Props {
  data: AppData;
  initial: PerformanceConfig;
  isNew: boolean;
  onDone(): void;
  onPreview(configId: string): void;
  onLaunch(): void;
}

export function ConfigEditor({ data, initial, isNew, onDone, onPreview, onLaunch }: Props) {
  const [cfg, setCfg] = useState<PerformanceConfig>(() => structuredClone(initial));
  const [dirty, setDirty] = useState(isNew);
  const [search, setSearch] = useState('');
  const [testNumber, setTestNumber] = useState(initial.range.min);
  const [verify, setVerify] = useState<string | null>(null);

  const list = data.lists.find((l) => l.id === cfg.listId);
  const problems = configProblems(cfg, list);
  const forceItem = list?.items.find((i) => i.id === cfg.forceItemId);

  const update = (patch: Partial<PerformanceConfig>) => {
    setCfg((c) => ({ ...c, ...patch }));
    setDirty(true);
    setVerify(null);
  };

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list?.items ?? []).map((it, i) => ({ it, i })).filter(({ it }) => !q || it.text.toLowerCase().includes(q));
  }, [list, search]);

  /** Run the real performance lifecycle for a number, exactly as the spectator would. */
  const simulate = (n: number, seed: number) => {
    if (!list) return null;
    let p = startPerformance(cfg, list, seed, Date.now(), 'test');
    const title = cfg.inputNote.title.trim();
    p = applyNoteText(p, INPUT_NOTE_ID, title ? `${title}\n${n}` : String(n), Date.now());
    p = revealList(p, Date.now());
    return { perf: p, lines: currentListLines(p) };
  };

  const [testSeed, setTestSeed] = useState(() => randomSeed());
  const test = problems.length === 0 ? simulate(testNumber, testSeed) : null;

  const runVerify = () => {
    if (!forceItem) return;
    let failures = 0;
    let runs = 0;
    for (let n = cfg.range.min; n <= cfg.range.max; n++) {
      for (let k = 0; k < 5; k++) {
        const r = simulate(n, randomSeed());
        runs++;
        if (!r || r.lines[n - 1] !== forceItem.text || r.perf.status !== 'revealed') failures++;
      }
    }
    setVerify(failures === 0 ? `All ${runs} simulated performances (every number ${cfg.range.min}–${cfg.range.max}, 5 shuffles each) put “${forceItem.text}” at the right position.` : `${failures} of ${runs} simulations failed.`);
  };

  const save = () => {
    const name = cfg.name.trim() || `${list?.name ?? 'List'} – ${forceItem?.text ?? 'no force'}`;
    const saved = actions.saveConfig({ ...cfg, name });
    setCfg(structuredClone(saved));
    setDirty(false);
    return saved;
  };

  const leave = () => {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    onDone();
  };

  const usesSequence = cfg.method === 'preserve' || cfg.method === 'cyclic';
  const pinTop = cfg.pinTop !== false;
  const topIdx = list ? topItemIndex(cfg, list.items) : null;
  const topText = topIdx !== null && list ? list.items[topIdx].text : null;

  return (
    <>
      <TopBar
        title={isNew ? 'New performance' : cfg.name || 'Performance'}
        onBack={leave}
        actions={
          <button className="m-btn primary" onClick={save} disabled={!dirty}>
            Save
          </button>
        }
      />
      <main className="m-main narrow">
        <Panel title="Basics">
          <div className="m-two">
            <Field label="Performance name" hint="Only you see this.">
              <input value={cfg.name} onChange={(e) => update({ name: e.target.value })} placeholder="e.g. Cities – Paris" />
            </Field>
            <Field label="List">
              <select
                value={cfg.listId}
                onChange={(e) => {
                  const l = data.lists.find((x) => x.id === e.target.value);
                  update({
                    listId: e.target.value,
                    forceItemId: null,
                    sequence: null,
                    range: { min: 1, max: Math.min(50, l?.items.length || 1) },
                  });
                }}
              >
                {data.lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.items.length})
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Panel>

        <Panel title="Force item" aside={forceItem && <span className="m-chip armed">{forceItem.text}</span>}>
          <input className="m-filter" placeholder="Search the list…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="m-picker" role="listbox">
            {candidates.map(({ it, i }) => (
              <button
                key={it.id}
                role="option"
                aria-selected={it.id === cfg.forceItemId}
                className={it.id === cfg.forceItemId ? 'on' : ''}
                onClick={() => update({ forceItemId: it.id })}
              >
                <span className="m-idx">{i + 1}</span>
                {it.text}
              </button>
            ))}
            {!candidates.length && <p className="m-muted">No matching items.</p>}
          </div>
        </Panel>

        <Panel title="Number range">
          <div className="m-two">
            <Field label="Minimum">
              <input
                type="number"
                inputMode="numeric"
                value={Number.isNaN(cfg.range.min) ? '' : cfg.range.min}
                onChange={(e) => update({ range: { ...cfg.range, min: parseInt(e.target.value, 10) } })}
              />
            </Field>
            <Field label="Maximum" hint={list ? `The list has ${list.items.length} items.` : undefined}>
              <input
                type="number"
                inputMode="numeric"
                value={Number.isNaN(cfg.range.max) ? '' : cfg.range.max}
                onChange={(e) => update({ range: { ...cfg.range, max: parseInt(e.target.value, 10) } })}
              />
            </Field>
          </div>
          <Field
            label="Lines shown in the note"
            hint="Leave empty to show the whole list. A number trims the list (never below the maximum)."
          >
            <input
              type="number"
              inputMode="numeric"
              value={cfg.visibleCount ?? ''}
              placeholder={`All ${list?.items.length ?? ''}`}
              onChange={(e) => update({ visibleCount: e.target.value === '' ? null : parseInt(e.target.value, 10) })}
            />
          </Field>
        </Panel>

        <Panel title="Arrangement method">
          <div className="m-methods">
            {listMethods().map((m) => (
              <label key={m.id} className={`m-method ${cfg.method === m.id ? 'on' : ''}`}>
                <input type="radio" name="method" checked={cfg.method === m.id} onChange={() => update({ method: m.id })} />
                <span className="m-method-title">{m.label}</span>
                <span className="m-hint">{m.description}</span>
              </label>
            ))}
          </div>
          {usesSequence && list && (
            <div className="m-sequence">
              <div>
                <strong>Base order:</strong>{' '}
                {cfg.sequence ? 'a custom fixed order saved with this performance' : 'the list’s saved order'}
              </div>
              <div className="m-row-buttons">
                <button
                  className="m-btn small"
                  onClick={() => update({ sequence: shuffleInPlace(list.items.map((i) => i.id), createRng(randomSeed())) })}
                >
                  Shuffle into a new fixed order
                </button>
                {cfg.sequence && (
                  <button className="m-btn small ghost" onClick={() => update({ sequence: null })}>
                    Use the list’s order
                  </button>
                )}
              </div>
              {cfg.sequence && (
                <p className="m-hint">
                  Starts:{' '}
                  {cfg.sequence
                    .slice(0, 6)
                    .map((id) => list.items.find((i) => i.id === id)?.text ?? '?')
                    .join(', ')}
                  …
                </p>
              )}
            </div>
          )}
        </Panel>

        <Panel title="What the spectator sees">
          <div className="m-two">
            <Toggle
              label="Keep the same top line every time"
              hint={`Line 1 is the note's preview on the main screen, so it never changes, across numbers or performances. If the spectator picks 1, the force item has to be first and ${topText ? `“${topText}”` : 'this line'} becomes line 2.`}
              checked={pinTop}
              onChange={(v) => update({ pinTop: v })}
            />
            {pinTop && list && (
              <Field label="Top line">
                <select value={cfg.topItemId ?? ''} onChange={(e) => update({ topItemId: e.target.value || null })}>
                  <option value="">Automatic{topText && !cfg.topItemId ? ` (${topText})` : ''}</option>
                  {list.items
                    .filter((i) => i.id !== cfg.forceItemId)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.text}
                      </option>
                    ))}
                </select>
              </Field>
            )}
          </div>
          <hr />
          <div className="m-two">
            <Field label="List note title" hint={`Empty = “${list?.spectatorTitle ?? ''}” (from the list).`}>
              <input value={cfg.listNote.title} placeholder={list?.spectatorTitle} onChange={(e) => update({ listNote: { ...cfg.listNote, title: e.target.value } })} />
            </Field>
            <Field label="Line under the title (optional)" hint="Shown under the title inside the note, and used as the main-screen preview instead of line 1.">
              <input value={cfg.listNote.intro} placeholder="e.g. Random order" onChange={(e) => update({ listNote: { ...cfg.listNote, intro: e.target.value } })} />
            </Field>
            <Field label="List note written … days ago">
              <input
                type="number"
                min={0}
                value={cfg.listNote.daysAgo}
                onChange={(e) => update({ listNote: { ...cfg.listNote, daysAgo: Math.max(0, parseInt(e.target.value, 10) || 0) } })}
              />
            </Field>
            <Toggle label="Pin the list note" checked={cfg.listNote.pinned} onChange={(v) => update({ listNote: { ...cfg.listNote, pinned: v } })} />
          </div>
          <hr />
          <div className="m-two">
            <Field label="Number note title" hint="The note the spectator types into. Empty = an untitled note.">
              <input value={cfg.inputNote.title} placeholder="A Quick Thought" onChange={(e) => update({ inputNote: { ...cfg.inputNote, title: e.target.value } })} />
            </Field>
            <Field label="Number note written … days ago">
              <input
                type="number"
                min={0}
                value={cfg.inputNote.daysAgo}
                onChange={(e) => update({ inputNote: { ...cfg.inputNote, daysAgo: Math.max(0, parseInt(e.target.value, 10) || 0) } })}
              />
            </Field>
            <Toggle label="Pin the number note" checked={cfg.inputNote.pinned} onChange={(v) => update({ inputNote: { ...cfg.inputNote, pinned: v } })} />
            <Toggle
              label="Also accept a number typed into a new note"
              hint="The spectator can tap the compose button and type their number into a brand-new note."
              checked={cfg.acceptNewNotes}
              onChange={(v) => update({ acceptNewNotes: v })}
            />
          </div>
        </Panel>

        <Panel title="Test">
          {problems.length > 0 ? (
            <ul className="m-problems">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <>
              <div className="m-test-controls">
                <label>
                  Spectator's number
                  <input
                    type="range"
                    min={cfg.range.min}
                    max={cfg.range.max}
                    value={Math.min(Math.max(testNumber, cfg.range.min), cfg.range.max)}
                    onChange={(e) => setTestNumber(parseInt(e.target.value, 10))}
                  />
                  <strong>{Math.min(Math.max(testNumber, cfg.range.min), cfg.range.max)}</strong>
                </label>
                <button className="m-btn small ghost" onClick={() => setTestSeed(randomSeed())}>
                  New shuffle
                </button>
                <button className="m-btn small" onClick={runVerify}>
                  Verify every number
                </button>
              </div>
              {verify && <p className={verify.startsWith('All') ? 'm-ok' : 'm-warn'}>{verify}</p>}
              {test && (
                <ol className="m-test-list">
                  {test.lines.map((l, i) => (
                    <li key={i} className={i === Math.min(Math.max(testNumber, cfg.range.min), cfg.range.max) - 1 ? 'hit' : ''}>
                      <span className="m-idx">{i + 1}.</span> {l}
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </Panel>

        <div className="m-row-buttons end">
          {!isNew && (
            <>
              <button
                className="m-btn ghost danger"
                onClick={() => {
                  if (confirm(`Delete “${cfg.name}”?`)) {
                    actions.deleteConfig(cfg.id);
                    onDone();
                  }
                }}
              >
                Delete
              </button>
              <button
                className="m-btn ghost"
                onClick={() => {
                  actions.duplicateConfig(cfg.id);
                  onDone();
                }}
              >
                Duplicate
              </button>
            </>
          )}
          <button
            className="m-btn"
            disabled={problems.length > 0}
            onClick={() => {
              const saved = save();
              onPreview(saved.id);
            }}
          >
            Save & preview
          </button>
          <button
            className="m-btn primary"
            disabled={problems.length > 0}
            onClick={() => {
              const saved = save();
              actions.startPerformance(saved.id);
              onLaunch();
            }}
          >
            Save & perform
          </button>
        </div>
      </main>
    </>
  );
}
