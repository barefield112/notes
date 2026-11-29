import { Fragment, useMemo, useRef, useState } from 'react';
import { groupNotes, type SceneNote } from '../../domain/scene';
import type { SpectatorBindings } from '../types';
import { useLongPress } from '../useLongPress';
import { rowDate } from './format';
import { ChevronDown, ChevronLeft, Close, Compose, Ellipsis, Folder, Mic, Search } from './icons';

interface Props {
  bindings: SpectatorBindings;
  folder: string;
  onBack(): void;
  onOpen(id: string): void;
  onCompose(): void;
}

export function NoteListScreen({ bindings, folder, onBack, onOpen, onCompose }: Props) {
  const { presentation: pres, notes, now } = bindings;
  const [scrolled, setScrolled] = useState(false);
  const [titleGone, setTitleGone] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const titleLongPress = useLongPress(bindings.onSecretEnter, 900);
  const [pulse, setPulse] = useState(0);
  const resetLongPress = useLongPress(
    bindings.onSecretReset &&
      (() => {
        bindings.onSecretReset!();
        setPulse((n) => n + 1); // quick tap-like bounce so the magician knows it worked
      }),
    1200,
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => n.title.toLowerCase().includes(q) || n.text.toLowerCase().includes(q) || n.preview.toLowerCase().includes(q));
  }, [notes, query]);
  const sections = useMemo(() => groupNotes(visible, now), [visible, now]);

  const showFolderLine = pres.showFolderLine && folder === pres.folderTitle;

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const y = e.currentTarget.scrollTop;
    setScrolled(y > 4);
    setTitleGone(y > 44);
  };

  const endSearch = () => {
    setQuery('');
    setSearching(false);
    searchRef.current?.blur();
  };

  return (
    <div className="screen list-screen">
      <div className="scroll" onScroll={onScroll}>
        <div className="nav-spacer" />
        <h1 className="large-title" {...titleLongPress}>
          {folder}
        </h1>
        {pres.subtitle && <div className="list-subtitle">{pres.subtitle}</div>}

        {sections.map((s) => {
          const isPinned = s.key === 'pinned';
          const open = !isPinned || pinnedOpen;
          return (
            <section key={s.key} className="note-section">
              <h2 className="section-header" onClick={isPinned ? () => setPinnedOpen((o) => !o) : undefined}>
                <span>{s.label}</span>
                {isPinned && (
                  <span className={`section-chevron ${open ? '' : 'closed'}`}>
                    <ChevronDown size={20} />
                  </span>
                )}
              </h2>
              {open && (
                <div className="card">
                  {s.notes.map((n, i) => (
                    <Fragment key={n.id}>
                      {i > 0 && <div className="row-sep" />}
                      <NoteRow note={n} now={now} folderName={showFolderLine ? pres.folderName : null} onOpen={onOpen} />
                    </Fragment>
                  ))}
                </div>
              )}
            </section>
          );
        })}
        <div className="bottom-spacer" />
      </div>

      <div className={`top-edge ${scrolled ? 'on' : ''}`} />
      <header className="nav">
        <button className="glass circle" data-morph="back" onClick={onBack} aria-label="Back">
          <ChevronLeft size={28} />
        </button>
        <div className={`nav-title ${titleGone ? 'on' : ''}`}>{folder}</div>
        <button key={pulse} className={`glass circle ${pulse ? 'pulse' : ''}`} data-morph="top-right" aria-label="More" {...resetLongPress}>
          <Ellipsis size={25} />
        </button>
      </header>

      <div className="bottom-edge" />
      <footer className="bottom-bar">
        <label className="glass search-pill" data-morph="bottom-left">
          <Search size={23} />
          <input
            ref={searchRef}
            type="search"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearching(true)}
            onBlur={() => !query && setSearching(false)}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {!query && <Mic size={23} className="mic" />}
        </label>
        {searching ? (
          <button className="glass circle big" data-morph="bottom-right" onPointerDown={(e) => e.preventDefault()} onClick={endSearch} aria-label="Cancel">
            <Close size={22} />
          </button>
        ) : (
          <button className="glass circle big" data-morph="bottom-right" onClick={onCompose} aria-label="New Note">
            <Compose size={27} />
          </button>
        )}
      </footer>
    </div>
  );
}

function NoteRow({
  note,
  now,
  folderName,
  onOpen,
}: {
  note: SceneNote;
  now: number;
  folderName: string | null;
  onOpen(id: string): void;
}) {
  return (
    <button className="row" onClick={() => onOpen(note.id)}>
      <div className="row-title">{note.title}</div>
      <div className="row-meta">
        <span className="row-date">{rowDate(note.timestamp, now)}</span>
        <span className="row-preview">{note.preview}</span>
      </div>
      {folderName && (
        <div className="row-folder">
          <Folder size={17} />
          <span>{folderName}</span>
        </div>
      )}
    </button>
  );
}
