import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SceneNote } from '../../domain/scene';
import type { SpectatorBindings } from '../types';
import { Check, Checklist, ChevronLeft, Compose, Ellipsis, Markup, Paperclip, Share, Table, Undo } from './icons';

interface Props {
  bindings: SpectatorBindings;
  noteId: string;
  autofocus: boolean;
  keyboardOpen: boolean;
  onBack(): void;
  onCompose(): void;
}

export function NoteScreen({ bindings, noteId, autofocus, keyboardOpen, onBack, onCompose }: Props) {
  const note = bindings.notes.find((n) => n.id === noteId);
  const [editing, setEditing] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [empty, setEmpty] = useState(() => !note?.text.trim());
  // Notes shows an undo button once the note has been changed in this visit.
  const [edited, setEdited] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<EditorHandle | null>(null);

  // Freeze the list lines for as long as this note is on screen, then report that it was shown.
  const [lines] = useState(() => bindings.listLines);
  useEffect(() => {
    if (note?.kind === 'list') bindings.onListShown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!note) return <div className="screen note-screen" />;

  const showFormatBar = editing && bindings.presentation.showFormatBar;
  const composeDisabled = note.kind === 'created' && empty;

  return (
    <div className={`screen note-screen ${editing ? 'editing' : ''}`}>
      <div className="scroll note-scroll" ref={scrollRef} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}>
        <div className="nav-spacer" />
        <div
          className="note-content"
          onClick={(e) => {
            if (note.editable && e.target === e.currentTarget) editorRef.current?.focusEnd();
          }}
        >
          {note.kind === 'list' && <ListBody note={note} lines={lines} />}
          {note.kind === 'static' && <StaticBody text={note.text} />}
          {note.editable && (
            <EditableBody
              note={note}
              prefix={note.kind === 'input' ? inputTitle(note) : null}
              autofocus={autofocus}
              handleRef={editorRef}
              scrollRef={scrollRef}
              onText={(t) => {
                if (t !== note.text) setEdited(true);
                setEmpty(!t.trim());
                bindings.onNoteText(note.id, t);
              }}
              onEditing={setEditing}
            />
          )}
        </div>
      </div>

      <div className={`top-edge ${scrolled ? 'on' : ''}`} />
      <header className="nav">
        <button className="glass circle" onClick={onBack} aria-label="Back">
          <ChevronLeft size={28} />
        </button>
        <div className="nav-right">
          {edited && (
            <button className="glass circle" aria-label="Undo" onPointerDown={(e) => e.preventDefault()}>
              <Undo size={26} />
            </button>
          )}
          <div className="glass pill">
            <button aria-label="Share" className={empty && note.editable ? 'dim' : ''}>
              <Share size={28} />
            </button>
            <button aria-label="More">
              <Ellipsis size={25} />
            </button>
          </div>
          {editing && (
            <button
              className="circle done"
              aria-label="Done"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => editorRef.current?.blur()}
            >
              <Check size={26} />
            </button>
          )}
        </div>
      </header>

      {!editing && (
        <>
          <div className="bottom-edge" />
          <footer className="bottom-bar">
            <div className="glass pill tools">
              <button aria-label="Checklist">
                <Checklist size={30} />
              </button>
              <button aria-label="Attach">
                <Paperclip size={30} />
              </button>
              <button aria-label="Markup">
                <Markup size={26} />
              </button>
            </div>
            <span className="spacer" />
            <button className={`glass circle big ${composeDisabled ? 'disabled' : ''}`} onClick={composeDisabled ? undefined : onCompose} aria-label="New Note">
              <Compose size={27} />
            </button>
          </footer>
        </>
      )}

      {showFormatBar && keyboardOpen && (
        <div className="format-bar glass" onPointerDown={(e) => e.preventDefault()}>
          <span className="fmt-aa">Aa</span>
          <Checklist size={30} />
          <Table size={29} />
          <Paperclip size={30} />
          <Markup size={26} />
          <span className="fmt-cut">
            <Table size={29} />
          </span>
        </div>
      )}
    </div>
  );
}

function inputTitle(note: SceneNote): string | null {
  const [first, ...rest] = note.text.split('\n');
  return rest.length > 0 && first.trim() ? first : null;
}

function StaticBody({ text }: { text: string }) {
  const [title, ...body] = text.split('\n');
  return (
    <div className="note-text">
      <div className="note-title-line">{title}</div>
      {body.map((l, i) => (
        <div key={i} className="note-line">
          {l || ' '}
        </div>
      ))}
    </div>
  );
}

function ListBody({ note, lines }: { note: SceneNote; lines: string[] }) {
  return (
    <div className="note-text">
      <div className="note-title-line">{note.title}</div>
      {note.preview && note.preview !== lines[0] && <div className="note-line">{note.preview}</div>}
      <ol className="note-numbered">
        {lines.map((l, i) => (
          <li key={i}>
            <span className="num">{i + 1}.</span>
            <span className="txt">{l}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- editable body ----------

interface EditorHandle {
  focusEnd(): void;
  blur(): void;
}

function readText(el: HTMLElement): string {
  let t = el.innerText.replace(/ /g, ' ').replace(/\r/g, '');
  if (t.endsWith('\n') && el.lastChild?.nodeName === 'BR') t = t.slice(0, -1);
  return t;
}

function placeCaretAtEnd(el: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

function EditableBody({
  note,
  prefix,
  autofocus,
  handleRef,
  scrollRef,
  onText,
  onEditing,
}: {
  note: SceneNote;
  /** Pre-filled title shown above the editable area (input note). */
  prefix: string | null;
  autofocus: boolean;
  handleRef: React.MutableRefObject<EditorHandle | null>;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onText(text: string): void;
  onEditing(v: boolean): void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current!;
    const body = prefix !== null ? note.text.slice(prefix.length + 1) : note.text;
    el.textContent = body;
    handleRef.current = {
      focusEnd() {
        el.focus({ preventScroll: true });
        placeCaretAtEnd(el);
      },
      blur() {
        el.blur();
      },
    };
    if (autofocus) {
      el.focus({ preventScroll: true });
      placeCaretAtEnd(el);
    }
    // Initial content only: afterwards the DOM is the source of truth while typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keepCaretVisible = () => {
    const sel = window.getSelection();
    const scroller = scrollRef.current;
    if (!sel || !sel.rangeCount || !scroller) return;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect.height) return;
    const box = scroller.getBoundingClientRect();
    const bottomLimit = box.bottom - 90;
    if (rect.bottom > bottomLimit) scroller.scrollTop += rect.bottom - bottomLimit;
  };

  const emit = () => {
    const body = readText(ref.current!);
    onText(prefix !== null ? `${prefix}\n${body}` : body);
    requestAnimationFrame(keepCaretVisible);
  };

  return (
    <div className="note-text">
      {prefix !== null && (
        <div className="note-title-line" onClick={() => handleRef.current?.focusEnd()}>
          {prefix}
        </div>
      )}
      <div
        ref={ref}
        className={`note-editable ${prefix === null ? 'with-title' : ''}`}
        contentEditable={'plaintext-only' as unknown as boolean}
        suppressContentEditableWarning
        spellCheck
        autoCapitalize="sentences"
        autoCorrect="on"
        inputMode="text"
        role="textbox"
        aria-multiline
        onInput={emit}
        onFocus={() => {
          onEditing(true);
          setTimeout(keepCaretVisible, 350);
        }}
        onBlur={() => {
          onEditing(false);
          emit();
        }}
      />
    </div>
  );
}
