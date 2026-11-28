import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { INPUT_NOTE_ID } from '../domain/models';
import { actions, getData, loadStore } from './store';

async function settle() {
  // Let queued IndexedDB writes finish before simulating a reload.
  await new Promise((r) => setTimeout(r, 50));
}

describe('reload behaviour', () => {
  beforeEach(async () => {
    await loadStore();
    await actions.resetAllData();
  });

  it('starts a fresh performance on reload when "reset on reload" is on (default)', async () => {
    const config = getData()!.performance!.snapshot.config;
    actions.noteText(INPUT_NOTE_ID, `${config.inputNote.title}\n25`);
    actions.listShown();
    const before = getData()!.performance!;
    expect(before.status).toBe('revealed');
    await settle();

    await loadStore(); // simulated reload
    const after = getData()!.performance!;
    expect(after.id).not.toBe(before.id);
    expect(after.status).toBe('awaiting');
    expect(after.number).toBeNull();
    expect(after.noteTexts).toEqual({});
    expect(after.snapshot.config.id).toBe(before.snapshot.config.id);
  });

  it('keeps the locked performance across reloads when the setting is off', async () => {
    actions.saveSettings({ resetOnReload: false });
    const config = getData()!.performance!.snapshot.config;
    actions.noteText(INPUT_NOTE_ID, `${config.inputNote.title}\n25`);
    actions.listShown();
    const before = getData()!.performance!;
    await settle();

    await loadStore();
    const after = getData()!.performance!;
    expect(after.id).toBe(before.id);
    expect(after.status).toBe('revealed');
    expect(after.lockedLines).toEqual(before.lockedLines);
  });
});
