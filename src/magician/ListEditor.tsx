import { useRef, useState } from 'react';
import { createRng, randomSeed, shuffleInPlace } from '../engine';
import { newId } from '../domain/ids';
import type { ForceList, ListItem, PerformanceConfig } from '../domain/models';
import { actions } from '../state/store';
import { Field, Panel, TopBar } from './ui';
import { itemsFromTexts, parseImport, splitLines } from './util';

interface Props {
  initial: ForceList;
  isNew: boolean;
  configs: PerformanceConfig[];
  onDone(): void;
  onCreateConfig(listId: string): void;
}

export function ListEditor({ initial, isNew, configs, onDone, onCreateConfig }: Props) {
  const [list, setList] = useState<ForceList>(() => structuredClone(initial));
  const [dirty, setDirty] = useState(isNew);
  const [bulk, setBulk] = useState('');
  const [newItem, setNewItem] = useState('');
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const dragFrom = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const usedBy = configs.filter((c) => c.listId === list.id);
  const forceIds = new Set(usedBy.map((c) => c.forceItemId));

  const update = (patch: Partial<ForceList>) => {
    setList((l) => ({ ...l, ...patch }));
    setDirty(true);
  };
  const setItems = (items: ListItem[]) => update({ items });

  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.items.length || from === to) return;
    const items = list.items.slice();
    const [it] = items.splice(from, 1);
    items.splice(to, 0, it);
    setItems(items);
  };

  const removeItem = (i: number) => {
    const it = list.items[i];
    if (forceIds.has(it.id) && !confirm(`“${it.text}” is a force item in a saved performance. Remove it anyway?`)) return;
    setItems(list.items.filter((_, j) => j !== i));
  };

  const addItem = () => {
    const text = newItem.trim();
    if (!text) return;
    setItems([...list.items, { id: newId('it'), text }]);
    setNewItem('');
  };

  const applyBulk = (mode: 'append' | 'replace') => {
    const texts = splitLines(bulk);
    if (!texts.length) return;
    if (mode === 'replace') {
      if (list.items.length && !confirm(`Replace all ${list.items.length} items with ${texts.length} pasted items?`)) return;
      setItems(itemsFromTexts(texts, list.items));
    } else {
      setItems([...list.items, ...texts.map((text) => ({ id: newId('it'), text }))]);
    }
    setBulk('');
    setMessage(`${mode === 'replace' ? 'Replaced with' : 'Added'} ${texts.length} item${texts.length === 1 ? '' : 's'}.`);
  };

  const onFile = async (file: File) => {
    const text = await file.text();
    const texts = parseImport(text, file.name);
    if (!texts.length) {
      setMessage('No items found in that file.');
      return;
    }
    setBulk(texts.join('\n'));
    setMessage(`Loaded ${texts.length} items from ${file.name}. Choose Append or Replace below.`);
  };

  const save = () => {
    const name = list.name.trim() || 'Untitled list';
    const cleaned = list.items.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text);
    const saved = actions.saveList({ ...list, name, spectatorTitle: list.spectatorTitle.trim() || name, items: cleaned });
    setList(structuredClone(saved));
    setDirty(false);
    setMessage('Saved.');
    return saved;
  };

  const leave = () => {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    onDone();
  };

  const q = filter.trim().toLowerCase();

  return (
    <>
      <TopBar
        title={isNew ? 'New list' : list.name || 'List'}
        onBack={leave}
        actions={
          <button className="m-btn primary" onClick={save} disabled={!dirty}>
            Save
          </button>
        }
      />
      <main className="m-main narrow">
        {message && (
          <div className="m-toast" onAnimationEnd={() => setMessage(null)}>
            {message}
          </div>
        )}
        <Panel title="Details">
          <div className="m-two">
            <Field label="List name" hint="Only you see this.">
              <input value={list.name} onChange={(e) => update({ name: e.target.value })} placeholder="e.g. Cities" />
            </Field>
            <Field label="Note title (seen by the spectator)" hint="The pinned note's title, e.g. “List of Cards”.">
              <input value={list.spectatorTitle} onChange={(e) => update({ spectatorTitle: e.target.value })} placeholder="e.g. Places to Visit" />
            </Field>
          </div>
        </Panel>

        <Panel
          title={`Items (${list.items.length})`}
          aside={
            <div className="m-inline">
              <button className="m-btn small ghost" onClick={() => setItems(shuffleInPlace(list.items.slice(), createRng(randomSeed())))}>
                Shuffle
              </button>
              <button className="m-btn small ghost" onClick={() => setItems(list.items.slice().sort((a, b) => a.text.localeCompare(b.text)))}>
                Sort A–Z
              </button>
              <button className="m-btn small ghost" onClick={() => setItems(list.items.slice().reverse())}>
                Reverse
              </button>
            </div>
          }
        >
          {list.items.length > 12 && (
            <input className="m-filter" placeholder="Find an item…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          )}
          <ol className="m-items">
            {list.items.map((it, i) =>
              q && !it.text.toLowerCase().includes(q) ? null : (
                <li
                  key={it.id}
                  draggable={!q}
                  onDragStart={() => (dragFrom.current = i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragFrom.current !== null) move(dragFrom.current, i);
                    dragFrom.current = null;
                  }}
                  className={forceIds.has(it.id) ? 'is-force' : ''}
                >
                  <span className="m-handle" title="Drag to reorder">
                    ⋮⋮
                  </span>
                  <span className="m-idx">{i + 1}</span>
                  <input
                    value={it.text}
                    onChange={(e) => setItems(list.items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                  />
                  {forceIds.has(it.id) && <span className="m-chip armed tiny">force</span>}
                  <button className="m-icon" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up">
                    ↑
                  </button>
                  <button className="m-icon" onClick={() => move(i, i + 1)} disabled={i === list.items.length - 1} aria-label="Move down">
                    ↓
                  </button>
                  <button className="m-icon danger" onClick={() => removeItem(i)} aria-label="Remove">
                    ×
                  </button>
                </li>
              ),
            )}
          </ol>
          <div className="m-add">
            <input
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addItem()}
              placeholder="Add an item and press Enter"
            />
            <button className="m-btn" onClick={addItem}>
              Add
            </button>
          </div>
        </Panel>

        <Panel title="Paste or import many items">
          <Field label="One item per line">
            <textarea rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Paris\nLondon\nTokyo\n…'} />
          </Field>
          <div className="m-row-buttons">
            <button className="m-btn" onClick={() => applyBulk('append')} disabled={!bulk.trim()}>
              Append {splitLines(bulk).length || ''}
            </button>
            <button className="m-btn" onClick={() => applyBulk('replace')} disabled={!bulk.trim()}>
              Replace all
            </button>
            <button className="m-btn ghost" onClick={() => fileRef.current?.click()}>
              Import .txt / .csv…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.csv,text/plain,text/csv"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f);
                e.target.value = '';
              }}
            />
          </div>
          <p className="m-hint">CSV files use the first column of each row (or every value, if the file is a single row).</p>
        </Panel>

        {!isNew && (
          <Panel title="Used by">
            {usedBy.length ? (
              <ul className="m-plain">
                {usedBy.map((c) => (
                  <li key={c.id}>{c.name}</li>
                ))}
              </ul>
            ) : (
              <p className="m-muted">No performances use this list yet.</p>
            )}
          </Panel>
        )}

        <div className="m-row-buttons end">
          {!isNew && (
            <>
              <button
                className="m-btn ghost danger"
                onClick={() => {
                  const extra = usedBy.length ? ` and ${usedBy.length} performance${usedBy.length === 1 ? '' : 's'} using it` : '';
                  if (confirm(`Delete “${list.name}”${extra}? This cannot be undone.`)) {
                    actions.deleteList(list.id);
                    onDone();
                  }
                }}
              >
                Delete list
              </button>
              <button
                className="m-btn ghost"
                onClick={() => {
                  actions.duplicateList(list.id);
                  onDone();
                }}
              >
                Duplicate
              </button>
            </>
          )}
          <button
            className="m-btn"
            onClick={() => {
              const saved = save();
              onCreateConfig(saved.id);
            }}
            disabled={!list.items.length}
          >
            Save & create performance
          </button>
          <button className="m-btn primary" onClick={save} disabled={!dirty}>
            Save
          </button>
        </div>
      </main>
    </>
  );
}
