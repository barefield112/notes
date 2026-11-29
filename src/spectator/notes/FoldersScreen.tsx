import { Fragment, useState } from 'react';
import type { SpectatorBindings } from '../types';
import { useLongPress } from '../useLongPress';
import { ChevronDown, ChevronRight, Compose, Ellipsis, FolderFilled, NewFolder, Trash } from './icons';

interface Props {
  bindings: SpectatorBindings;
  onOpen(folder: string): void;
  onCompose(): void;
}

export function FoldersScreen({ bindings, onOpen, onCompose }: Props) {
  const { presentation: pres, notes } = bindings;
  const [scrolled, setScrolled] = useState(false);
  const [titleGone, setTitleGone] = useState(false);
  const titleLongPress = useLongPress(bindings.onSecretEnter, 900);

  const folderNames = Array.from(new Set([pres.folderTitle, 'All iCloud', pres.folderName].filter(Boolean)));
  const rows: { name: string; count: number | null; trash?: boolean; open?: boolean }[] = [
    ...folderNames.map((name) => ({ name, count: notes.length, open: true })),
    { name: 'Recently Deleted', count: 3, trash: true },
  ];

  return (
    <div className="screen list-screen">
      <div
        className="scroll"
        onScroll={(e) => {
          setScrolled(e.currentTarget.scrollTop > 4);
          setTitleGone(e.currentTarget.scrollTop > 44);
        }}
      >
        <div className="nav-spacer" />
        <h1 className="large-title" {...titleLongPress}>
          Folders
        </h1>
        <section className="note-section">
          <h2 className="section-header">
            <span>iCloud</span>
            <span className="section-chevron">
              <ChevronDown size={20} />
            </span>
          </h2>
          <div className="card">
            {rows.map((r, i) => (
              <Fragment key={r.name}>
                {i > 0 && <div className="row-sep folder-sep" />}
                <button className="folder-row" onClick={r.open ? () => onOpen(r.name) : undefined}>
                  <span className="folder-icon">{r.trash ? <Trash size={26} /> : <FolderFilled size={26} />}</span>
                  <span className="folder-name">{r.name}</span>
                  <span className="folder-count">{r.count}</span>
                  <span className="folder-chevron">
                    <ChevronRight size={14} />
                  </span>
                </button>
              </Fragment>
            ))}
          </div>
        </section>
        <div className="bottom-spacer" />
      </div>

      <div className={`top-edge ${scrolled ? 'on' : ''}`} />
      <header className="nav">
        <span />
        <div className={`nav-title ${titleGone ? 'on' : ''}`}>Folders</div>
        <button className="glass circle" data-morph="top-right" aria-label="More">
          <Ellipsis size={25} />
        </button>
      </header>

      <div className="bottom-edge" />
      <footer className="bottom-bar">
        <button className="glass circle big" data-morph="bottom-left" aria-label="New Folder">
          <NewFolder size={26} />
        </button>
        <span className="spacer" />
        <button className="glass circle big" data-morph="bottom-right" onClick={onCompose} aria-label="New Note">
          <Compose size={27} />
        </button>
      </footer>
    </div>
  );
}
