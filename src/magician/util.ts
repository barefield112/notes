import type { ForceList, ListItem } from '../domain/models';
import { newId } from '../domain/ids';

export function relativeDate(ts: number): string {
  const diff = Date.now() - ts;
  const min = 60_000;
  if (diff < min) return 'just now';
  if (diff < 60 * min) return `${Math.floor(diff / min)} min ago`;
  if (diff < 24 * 60 * min) return `${Math.floor(diff / (60 * min))} h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** One item per non-empty line. */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Parse a .txt or .csv file into items: first column of each row, or a single comma-separated row. */
export function parseImport(text: string, filename: string): string[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const isCsv = /\.csv$/i.test(filename);
  if (!isCsv) return splitLines(text);
  const parseRow = (row: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (q) {
        if (ch === '"' && row[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') {
        out.push(cur);
        cur = '';
      } else cur += ch;
    }
    out.push(cur);
    return out.map((c) => c.trim());
  };
  if (lines.length === 1) return parseRow(lines[0]).filter(Boolean);
  return lines.map((l) => parseRow(l)[0]).filter(Boolean);
}

/** Build items from texts, reusing ids of existing items with the same text (keeps force selections valid). */
export function itemsFromTexts(texts: string[], existing: ListItem[]): ListItem[] {
  const pool = new Map<string, string[]>();
  for (const it of existing) {
    const arr = pool.get(it.text) ?? [];
    arr.push(it.id);
    pool.set(it.text, arr);
  }
  return texts.map((text) => {
    const ids = pool.get(text);
    const id = ids?.shift() ?? newId('it');
    return { id, text };
  });
}

export function blankList(): ForceList {
  const now = Date.now();
  return { id: newId('list'), name: '', spectatorTitle: '', items: [], createdAt: now, updatedAt: now };
}
