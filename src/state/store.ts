/**
 * Application store: in-memory state + write-through persistence.
 * UI code reads with useAppData() and changes state only through `actions`.
 */
import { useSyncExternalStore } from 'react';
import { randomSeed } from '../engine';
import { newId } from '../domain/ids';
import type { ForceList, PerformanceConfig, PerformanceState, Settings } from '../domain/models';
import {
  addCreatedNote,
  applyNoteText,
  discardCreatedNote,
  isPristine,
  revealList,
  startPerformance,
} from '../domain/performance';
import { sampleData } from '../domain/samples';
import { openBackend, type Backend } from '../storage/db';

export interface AppData {
  lists: ForceList[];
  configs: PerformanceConfig[];
  settings: Settings;
  performance: PerformanceState | null;
}

const BACKUP_VERSION = 1;

let backend: Backend | null = null;
let data: AppData | null = null;
const listeners = new Set<() => void>();
let writeQueue: Promise<unknown> = Promise.resolve();

function emit() {
  listeners.forEach((l) => l());
}

function persist(fn: (b: Backend) => Promise<unknown>) {
  const b = backend;
  if (!b) return;
  writeQueue = writeQueue.then(() => fn(b)).catch((e) => console.error('persist failed', e));
}

function set(next: AppData) {
  data = next;
  emit();
}

function must(): AppData {
  if (!data) throw new Error('Store not loaded');
  return data;
}

function makePerformance(d: AppData, configId: string | null): PerformanceState | null {
  const config = d.configs.find((c) => c.id === configId) ?? d.configs[0];
  if (!config) return null;
  const list = d.lists.find((l) => l.id === config.listId);
  if (!list) return null;
  return startPerformance(config, list, randomSeed(), Date.now(), newId('perf'));
}

function savePerformance(perf: PerformanceState | null) {
  const d = must();
  set({ ...d, performance: perf });
  persist((b) => b.setKV('performance', perf));
}

export async function loadStore(): Promise<void> {
  backend = await openBackend();
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* best effort */
  }
  const seeded = await backend.getKV<boolean>('seeded');
  if (!seeded) {
    const s = sampleData();
    await Promise.all([
      ...s.lists.map((l) => backend!.put('lists', l)),
      ...s.configs.map((c) => backend!.put('configs', c)),
      backend.setKV('settings', s.settings),
    ]);
    await backend.setKV('seeded', true);
  }
  const [lists, configs, settings, performance] = await Promise.all([
    backend.getAll<ForceList>('lists'),
    backend.getAll<PerformanceConfig>('configs'),
    backend.getKV<Settings>('settings'),
    backend.getKV<PerformanceState | null>('performance'),
  ]);
  const defaults = sampleData().settings;
  data = {
    lists: lists.sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name)),
    configs: configs.sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name)),
    settings: { ...defaults, ...(settings ?? {}) },
    performance: performance ?? null,
  };
  if (!data.performance || data.settings.resetOnReload) {
    // Either nothing to restore, or the magician wants every reload to start clean.
    const configId = data.performance?.snapshot.config.id ?? data.settings.activeConfigId;
    data.performance = makePerformance(data, configId) ?? makePerformance(data, data.settings.activeConfigId);
    persist((b) => b.setKV('performance', data!.performance));
  }
  emit();
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function getData(): AppData | null {
  return data;
}

export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, getData);
}

/** If the active performance is untouched and depends on what changed, rebuild it. */
function refreshPristinePerformance(d: AppData): AppData {
  const p = d.performance;
  if (!p || !isPristine(p)) return d;
  const config = d.configs.find((c) => c.id === p.snapshot.config.id);
  const list = config && d.lists.find((l) => l.id === config.listId);
  if (!config || !list) return d;
  const perf = startPerformance(config, list, p.seed, p.startedAt, p.id);
  persist((b) => b.setKV('performance', perf));
  return { ...d, performance: perf };
}

export const actions = {
  // ---- lists ----
  saveList(list: ForceList) {
    const d = must();
    const saved = { ...list, updatedAt: Date.now() };
    const exists = d.lists.some((l) => l.id === list.id);
    const lists = exists ? d.lists.map((l) => (l.id === list.id ? saved : l)) : [...d.lists, saved];
    persist((b) => b.put('lists', saved));
    set(refreshPristinePerformance({ ...d, lists }));
    return saved;
  },
  duplicateList(id: string) {
    const d = must();
    const src = d.lists.find((l) => l.id === id);
    if (!src) return null;
    const now = Date.now();
    const copy: ForceList = {
      ...structuredClone(src),
      id: newId('list'),
      name: `${src.name} copy`,
      items: src.items.map((i) => ({ id: newId('it'), text: i.text })),
      createdAt: now,
      updatedAt: now,
    };
    return actions.saveList(copy);
  },
  /** Deletes a list and every configuration that uses it. */
  deleteList(id: string) {
    const d = must();
    const doomed = d.configs.filter((c) => c.listId === id).map((c) => c.id);
    doomed.forEach((cid) => persist((b) => b.delete('configs', cid)));
    persist((b) => b.delete('lists', id));
    set({ ...d, lists: d.lists.filter((l) => l.id !== id), configs: d.configs.filter((c) => !doomed.includes(c.id)) });
  },

  // ---- configurations ----
  saveConfig(config: PerformanceConfig) {
    const d = must();
    const saved = { ...config, updatedAt: Date.now() };
    const exists = d.configs.some((c) => c.id === config.id);
    const configs = exists ? d.configs.map((c) => (c.id === config.id ? saved : c)) : [...d.configs, saved];
    persist((b) => b.put('configs', saved));
    set(refreshPristinePerformance({ ...d, configs }));
    return saved;
  },
  duplicateConfig(id: string) {
    const d = must();
    const src = d.configs.find((c) => c.id === id);
    if (!src) return null;
    const now = Date.now();
    return actions.saveConfig({ ...structuredClone(src), id: newId('cfg'), name: `${src.name} copy`, createdAt: now, updatedAt: now });
  },
  deleteConfig(id: string) {
    const d = must();
    persist((b) => b.delete('configs', id));
    set({ ...d, configs: d.configs.filter((c) => c.id !== id) });
  },

  // ---- settings ----
  saveSettings(patch: Partial<Settings>) {
    const d = must();
    const settings = { ...d.settings, ...patch };
    persist((b) => b.setKV('settings', settings));
    set({ ...d, settings });
  },

  // ---- performance lifecycle ----
  /** Start a fresh performance with the given configuration (clears all spectator input). */
  startPerformance(configId: string) {
    const d = must();
    const settings = { ...d.settings, activeConfigId: configId };
    persist((b) => b.setKV('settings', settings));
    set({ ...d, settings });
    savePerformance(makePerformance(must(), configId));
  },
  /** Reset: same configuration, new seed, no spectator input. */
  resetPerformance() {
    const d = must();
    savePerformance(makePerformance(d, d.performance?.snapshot.config.id ?? d.settings.activeConfigId));
  },
  noteText(noteId: string, text: string) {
    const p = must().performance;
    if (!p) return;
    savePerformance(applyNoteText(p, noteId, text, Date.now()));
  },
  listShown() {
    const p = must().performance;
    if (!p) return;
    const next = revealList(p, Date.now());
    if (next !== p) savePerformance(next);
  },
  createNote(): string | null {
    const p = must().performance;
    if (!p) return null;
    const id = newId('new');
    savePerformance(addCreatedNote(p, id, Date.now()));
    return id;
  },
  discardNote(id: string) {
    const p = must().performance;
    if (!p) return;
    savePerformance(discardCreatedNote(p, id));
  },

  // ---- backup ----
  exportBackup(): string {
    const d = must();
    return JSON.stringify({ app: 'notes-force', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), lists: d.lists, configs: d.configs, settings: d.settings }, null, 2);
  },
  async importBackup(json: string) {
    const parsed = JSON.parse(json);
    if (parsed?.app !== 'notes-force' || !Array.isArray(parsed.lists) || !Array.isArray(parsed.configs)) {
      throw new Error('This file is not a backup from this app.');
    }
    const b = backend!;
    await writeQueue;
    await b.clear();
    await b.setKV('seeded', true);
    await Promise.all([
      ...parsed.lists.map((l: ForceList) => b.put('lists', l)),
      ...parsed.configs.map((c: PerformanceConfig) => b.put('configs', c)),
      b.setKV('settings', parsed.settings),
    ]);
    await loadStore();
  },
  async resetAllData() {
    const b = backend!;
    await writeQueue;
    await b.clear();
    await loadStore();
  },
};
