import { useEffect, useState } from 'react';
import { getMethod } from '../engine';
import type { PerformanceConfig } from '../domain/models';
import { configProblems, forceItemText } from '../domain/performance';
import { defaultConfig } from '../domain/samples';
import { actions, useAppData, type AppData } from '../state/store';
import { ConfigEditor } from './ConfigEditor';
import { ListEditor } from './ListEditor';
import { Preview } from './Preview';
import { SettingsPanel } from './SettingsPanel';
import { Panel, TopBar } from './ui';
import { blankList, relativeDate } from './util';
import './dashboard.css';

type View =
  | { name: 'home' }
  | { name: 'list'; id: string | null }
  | { name: 'config'; id: string | null; listId?: string }
  | { name: 'settings' }
  | { name: 'preview'; configId: string };

export function Dashboard({ onLaunch }: { onLaunch(): void }) {
  const data = useAppData();
  const [view, setView] = useState<View>({ name: 'home' });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  if (!data) return null;
  const home = () => setView({ name: 'home' });

  return (
    <div className="magician">
      {view.name === 'home' && <Home data={data} go={setView} onLaunch={onLaunch} />}
      {view.name === 'list' && (
        <ListEditor
          key={view.id ?? 'new'}
          initial={data.lists.find((l) => l.id === view.id) ?? blankList()}
          isNew={!view.id}
          configs={data.configs}
          onDone={home}
          onCreateConfig={(listId) => setView({ name: 'config', id: null, listId })}
        />
      )}
      {view.name === 'config' && (
        <ConfigEditor
          key={view.id ?? 'new'}
          data={data}
          initial={
            data.configs.find((c) => c.id === view.id) ??
            newConfigFor(data, view.listId)
          }
          isNew={!view.id}
          onDone={home}
          onPreview={(id) => setView({ name: 'preview', configId: id })}
          onLaunch={onLaunch}
        />
      )}
      {view.name === 'settings' && <SettingsPanel data={data} onDone={home} />}
      {view.name === 'preview' && <Preview data={data} configId={view.configId} onDone={home} />}
    </div>
  );
}

function newConfigFor(data: AppData, listId?: string): PerformanceConfig {
  const list = data.lists.find((l) => l.id === listId) ?? data.lists[0];
  const cfg = defaultConfig(list ?? blankList());
  return { ...cfg, name: '' };
}

function statusText(data: AppData): { label: string; tone: 'wait' | 'armed' | 'done' | 'warn' } {
  const p = data.performance;
  if (!p) return { label: 'No performance', tone: 'warn' };
  if (p.status === 'revealed') return { label: `Revealed · number ${p.number}`, tone: 'done' };
  if (p.status === 'armed') return { label: `Number received · ${p.number}`, tone: 'armed' };
  if (p.rejectedNumber !== null) return { label: `Out of range: ${p.rejectedNumber}`, tone: 'warn' };
  return { label: 'Waiting for a number', tone: 'wait' };
}

function Home({ data, go, onLaunch }: { data: AppData; go(v: View): void; onLaunch(): void }) {
  const perf = data.performance;
  const activeConfig = perf ? data.configs.find((c) => c.id === perf.snapshot.config.id) : undefined;
  const activeList = activeConfig && data.lists.find((l) => l.id === activeConfig.listId);
  const problems = activeConfig ? configProblems(activeConfig, activeList) : ['Choose a performance below.'];
  const status = statusText(data);
  const [toast, setToast] = useState<string | null>(null);

  return (
    <>
      <TopBar
        title="Backstage"
        actions={
          <button className="m-btn ghost" onClick={() => go({ name: 'settings' })}>
            Settings
          </button>
        }
      />
      <main className="m-main">
        {toast && (
          <div className="m-toast" onAnimationEnd={() => setToast(null)}>
            {toast}
          </div>
        )}
        <Panel title="Current performance">
          {perf ? (
            <div className="m-live">
              {perf.status === 'revealed' && (
                <p className="m-locked">
                  The list is locked on number {perf.number}. Reset before testing again: typing a new number won't change the list
                  until you do.
                </p>
              )}
              <div className="m-live-head">
                <div>
                  <div className="m-live-name">{perf.snapshot.config.name || 'Untitled performance'}</div>
                  <div className="m-muted">
                    {perf.snapshot.listTitle} · force <strong>{forceItemText(perf) ?? '—'}</strong> · {perf.snapshot.config.range.min}–
                    {perf.snapshot.config.range.max} · {getMethod(perf.snapshot.config.method)?.label}
                  </div>
                </div>
                <span className={`m-chip ${status.tone}`}>{status.label}</span>
              </div>
              {problems.length > 0 && (
                <ul className="m-problems">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              <div className="m-row-buttons">
                <button className="m-btn primary" onClick={onLaunch}>
                  Launch spectator mode
                </button>
                <button
                  className="m-btn"
                  onClick={() => {
                    actions.resetPerformance();
                    setToast('Reset. Ready for a new spectator.');
                  }}
                >
                  Reset performance
                </button>
                <button className="m-btn" onClick={() => go({ name: 'preview', configId: perf.snapshot.config.id })}>
                  Preview
                </button>
              </div>
              <p className="m-hint">
                Reset clears the spectator's number and any notes they typed, and prepares a fresh arrangement. To return here from the
                Notes screen, press and hold the large title for about a second.
              </p>
            </div>
          ) : (
            <p className="m-muted">Create a list and a performance to begin.</p>
          )}
        </Panel>

        <Panel
          title="Performances"
          aside={
            <button className="m-btn small" onClick={() => go({ name: 'config', id: null })} disabled={!data.lists.length}>
              + New performance
            </button>
          }
        >
          <div className="m-grid">
            {data.configs.map((c) => {
              const list = data.lists.find((l) => l.id === c.listId);
              const force = list?.items.find((i) => i.id === c.forceItemId)?.text;
              const isActive = perf?.snapshot.config.id === c.id;
              const issues = configProblems(c, list);
              return (
                <article key={c.id} className={`m-card ${isActive ? 'active' : ''}`}>
                  <button className="m-card-main" onClick={() => go({ name: 'config', id: c.id })}>
                    <div className="m-card-title">{c.name || 'Untitled'}</div>
                    <div className="m-card-meta">
                      {list?.name ?? 'Missing list'} · {c.range.min}–{c.range.max} · {getMethod(c.method)?.label ?? c.method}
                    </div>
                    <div className="m-card-force">{force ? <>Force: {force}</> : <span className="m-warn">No force item</span>}</div>
                    {issues.length > 0 && <div className="m-warn small">{issues[0]}</div>}
                  </button>
                  <div className="m-card-actions">
                    {isActive ? (
                      <span className="m-chip armed">Active</span>
                    ) : (
                      <button className="m-btn small primary" disabled={issues.length > 0} onClick={() => actions.startPerformance(c.id)}>
                        Use
                      </button>
                    )}
                    <button className="m-btn small ghost" onClick={() => actions.duplicateConfig(c.id)}>
                      Duplicate
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </Panel>

        <Panel
          title="Lists"
          aside={
            <button className="m-btn small" onClick={() => go({ name: 'list', id: null })}>
              + New list
            </button>
          }
        >
          <div className="m-grid">
            {data.lists.map((l) => {
              const forces = data.configs
                .filter((c) => c.listId === l.id)
                .map((c) => l.items.find((i) => i.id === c.forceItemId)?.text)
                .filter(Boolean);
              return (
                <button key={l.id} className="m-card m-card-main" onClick={() => go({ name: 'list', id: l.id })}>
                  <div className="m-card-title">{l.name || 'Untitled list'}</div>
                  <div className="m-card-meta">
                    {l.items.length} items · “{l.spectatorTitle}”
                  </div>
                  <div className="m-card-force">{forces.length ? <>Force: {Array.from(new Set(forces)).join(', ')}</> : <span className="m-muted">No force configured</span>}</div>
                  <div className="m-card-date">Edited {relativeDate(l.updatedAt)}</div>
                </button>
              );
            })}
          </div>
        </Panel>
      </main>
    </>
  );
}
