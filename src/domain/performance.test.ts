import { describe, expect, it } from 'vitest';
import { INPUT_NOTE_ID, type PerformanceConfig } from './models';
import {
  addCreatedNote,
  applyNoteText,
  configProblems,
  currentListLines,
  discardCreatedNote,
  revealList,
  startPerformance,
} from './performance';
import { defaultConfig, sampleData } from './samples';

const { lists } = sampleData(0);
const list = lists[0]; // 52 playing cards
const queen = list.items.find((i) => i.text === 'Queen of Hearts')!;

function cfg(over: Partial<PerformanceConfig> = {}): PerformanceConfig {
  return { ...defaultConfig(list, 0), forceItemId: queen.id, ...over };
}

const start = (c = cfg(), seed = 1) => startPerformance(c, list, seed, 1000, 'p1');
const TITLE = 'A Quick Thought';

describe('configuration checks', () => {
  it('accepts the sample configuration', () => {
    expect(configProblems(cfg(), list)).toEqual([]);
  });
  it('requires a force item and a range that fits the list', () => {
    expect(configProblems(cfg({ forceItemId: null }), list)).toContain('No force item selected.');
    expect(configProblems(cfg({ range: { min: 1, max: 60 } }), list).length).toBe(1);
  });
});

describe('performance lifecycle', () => {
  it('the acceptance run: every valid number reveals the force item at that position', () => {
    for (const method of ['random', 'preserve', 'cyclic']) {
      for (let n = 1; n <= 50; n++) {
        let p = start(cfg({ method }), n * 31);
        p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n${n}`, 2000);
        expect(p.status).toBe('armed');
        p = revealList(p, 3000);
        expect(p.status).toBe('revealed');
        const lines = currentListLines(p);
        expect(lines[n - 1]).toBe('Queen of Hearts');
        expect(new Set(lines).size).toBe(52);
      }
    }
  });

  it('allows editing the number until the list is revealed', () => {
    let p = start();
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n2`, 2000);
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n23`, 2100);
    expect(p.number).toBe(23);
    p = revealList(p, 3000);
    expect(currentListLines(p)[22]).toBe('Queen of Hearts');
  });

  it('locks the list once revealed: later edits and reopenings do not change it', () => {
    let p = start();
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n17`, 2000);
    p = revealList(p, 3000);
    const locked = currentListLines(p);
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n40`, 4000);
    p = revealList(p, 5000);
    expect(p.number).toBe(17);
    expect(currentListLines(p)).toEqual(locked);
    expect(p.noteTexts[INPUT_NOTE_ID]).toBe(`${TITLE}\n40`);
  });

  it('survives a serialisation round trip (app refresh)', () => {
    let p = start();
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n8`, 2000);
    const before = currentListLines(p);
    const restored = JSON.parse(JSON.stringify(p));
    expect(currentListLines(restored)).toEqual(before);
    expect(currentListLines(revealList(restored, 3000))[7]).toBe('Queen of Hearts');
  });

  it('rejects numbers outside the range and does not arm', () => {
    let p = start();
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n51`, 2000);
    expect(p.status).toBe('awaiting');
    expect(p.rejectedNumber).toBe(51);
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n0`, 2000);
    expect(p.status).toBe('awaiting');
    expect(revealList(p, 3000).status).toBe('awaiting');
  });

  it('clearing the number returns to awaiting', () => {
    let p = start();
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n12`, 2000);
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n`, 2100);
    expect(p.status).toBe('awaiting');
    expect(p.number).toBeNull();
  });

  it('ignores digits in the pre-filled title', () => {
    let p = start(cfg({ inputNote: { title: 'Note 2', pinned: false, daysAgo: 0 } }));
    p = applyNoteText(p, INPUT_NOTE_ID, 'Note 2\n', 2000);
    expect(p.number).toBeNull();
    p = applyNoteText(p, INPUT_NOTE_ID, 'Note 2\n33', 2000);
    expect(p.number).toBe(33);
  });

  it('accepts a number typed into a brand-new note', () => {
    let p = start();
    p = addCreatedNote(p, 'n1', 1500);
    p = applyNoteText(p, 'n1', '44', 2000);
    expect(p.number).toBe(44);
    expect(currentListLines(revealList(p, 3000))[43]).toBe('Queen of Hearts');
  });

  it('discarding an empty new note that held the number disarms', () => {
    let p = start();
    p = addCreatedNote(p, 'n1', 1500);
    p = applyNoteText(p, 'n1', '44', 2000);
    p = discardCreatedNote(p, 'n1');
    expect(p.status).toBe('awaiting');
  });

  it('the first line (main-screen preview) does not change when a number other than 1 is entered', () => {
    for (const method of ['random', 'preserve']) {
      for (let seed = 1; seed <= 40; seed++) {
        const before = start(cfg({ method }), seed);
        const first = currentListLines(before)[0];
        expect(first).not.toBe(method === 'random' ? 'Queen of Hearts' : '__');
        for (const n of [2, 17, 50]) {
          const p = applyNoteText(before, INPUT_NOTE_ID, `${TITLE}\n${n}`, 2000);
          expect(currentListLines(p)[0]).toBe(first);
        }
      }
    }
  });

  it('line 1 is the same item in every performance and for every number except 1', () => {
    for (const method of ['random', 'preserve', 'cyclic']) {
      const c = cfg({ method });
      const expected = list.items[0].text; // automatic: first list item that isn't the force
      for (let seed = 1; seed <= 25; seed++) {
        const fresh = start(c, seed * 977);
        expect(currentListLines(fresh)[0]).toBe(expected);
        for (let n = 1; n <= 50; n++) {
          const p = revealList(applyNoteText(fresh, INPUT_NOTE_ID, `${TITLE}\n${n}`, 2000), 3000);
          const lines = currentListLines(p);
          expect(lines[n - 1]).toBe('Queen of Hearts');
          expect(new Set(lines).size).toBe(52);
          expect(n === 1 ? lines[1] : lines[0]).toBe(expected);
        }
      }
    }
  });

  it('uses a chosen top item, and falls back to automatic if it is the force item', () => {
    const chosen = list.items[10];
    let p = start(cfg({ topItemId: chosen.id }), 4);
    expect(currentListLines(p)[0]).toBe(chosen.text);
    p = start(cfg({ topItemId: queen.id }), 4);
    expect(currentListLines(p)[0]).toBe(list.items[0].text);
  });

  it('pinning can be turned off', () => {
    const firsts = new Set(Array.from({ length: 10 }, (_, s) => currentListLines(start(cfg({ pinTop: false }), s + 1))[0]));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('new performances start clean', () => {
    const p = start(cfg(), 99);
    expect(p.number).toBeNull();
    expect(p.noteTexts).toEqual({});
    expect(p.lockedLines).toBeNull();
  });

  it('visibleCount trims the list but never below the max number', () => {
    let p = start(cfg({ visibleCount: 50 }));
    p = applyNoteText(p, INPUT_NOTE_ID, `${TITLE}\n50`, 2000);
    const lines = currentListLines(revealList(p, 3000));
    expect(lines).toHaveLength(50);
    expect(lines[49]).toBe('Queen of Hearts');
  });
});
