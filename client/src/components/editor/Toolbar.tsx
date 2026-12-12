import { type Editor, useEditorState } from '@tiptap/react';
import { formatShortcut } from '../../lib/shortcuts';

interface ToolbarButton {
  id: string;
  label: string;
  text: string;
  shortcut: string;
  run: (editor: Editor) => void;
  /** Toggle buttons show pressed state; actions (undo/redo) don't. */
  toggle: boolean;
}

const chain = (e: Editor) => e.chain().focus();

const BUTTONS: ToolbarButton[][] = [
  [
    { id: 'bold', label: 'Bold', text: 'B', shortcut: 'Mod-B', toggle: true, run: (e) => chain(e).toggleBold().run() },
    { id: 'italic', label: 'Italic', text: 'I', shortcut: 'Mod-I', toggle: true, run: (e) => chain(e).toggleItalic().run() },
    { id: 'underline', label: 'Underline', text: 'U', shortcut: 'Mod-U', toggle: true, run: (e) => chain(e).toggleUnderline().run() },
  ],
  [
    { id: 'h1', label: 'Heading 1', text: 'H1', shortcut: 'Mod-Alt-1', toggle: true, run: (e) => chain(e).toggleHeading({ level: 1 }).run() },
    { id: 'h2', label: 'Heading 2', text: 'H2', shortcut: 'Mod-Alt-2', toggle: true, run: (e) => chain(e).toggleHeading({ level: 2 }).run() },
    { id: 'h3', label: 'Heading 3', text: 'H3', shortcut: 'Mod-Alt-3', toggle: true, run: (e) => chain(e).toggleHeading({ level: 3 }).run() },
    { id: 'paragraph', label: 'Paragraph', text: '¶', shortcut: 'Mod-Alt-0', toggle: true, run: (e) => chain(e).setParagraph().run() },
  ],
  [
    { id: 'bulletList', label: 'Bullet list', text: '• List', shortcut: 'Mod-Shift-8', toggle: true, run: (e) => chain(e).toggleBulletList().run() },
    { id: 'orderedList', label: 'Numbered list', text: '1. List', shortcut: 'Mod-Shift-7', toggle: true, run: (e) => chain(e).toggleOrderedList().run() },
  ],
  [
    { id: 'undo', label: 'Undo', text: '↶', shortcut: 'Mod-Z', toggle: false, run: (e) => chain(e).undo().run() },
    { id: 'redo', label: 'Redo', text: '↷', shortcut: 'Mod-Shift-Z', toggle: false, run: (e) => chain(e).redo().run() },
  ],
];

interface Props {
  editor: Editor;
  /** Saving stopped (conflict/blocked): keep the toolbar in place, but inert. */
  disabled?: boolean;
}

export function Toolbar({ editor, disabled = false }: Props) {
  // v3 doesn't re-render on every transaction; subscribe to exactly what the buttons show.
  const state = useEditorState({
    editor,
    selector: ({ editor: e }): Record<string, boolean> => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      h1: e.isActive('heading', { level: 1 }),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      paragraph: e.isActive('paragraph'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting" aria-disabled={disabled || undefined}>
      {BUTTONS.map((group, i) => (
        <div className="toolbar-group" key={i}>
          {group.map((b) => {
            const tooltip = `${b.label} (${formatShortcut(b.shortcut)})`;
            const unavailable = (b.id === 'undo' && !state.canUndo) || (b.id === 'redo' && !state.canRedo);
            return (
              <button
                key={b.id}
                type="button"
                className={`toolbar-btn toolbar-${b.id}`}
                aria-label={b.label}
                title={tooltip}
                aria-pressed={b.toggle ? Boolean(state[b.id]) : undefined}
                disabled={disabled || unavailable}
                // Keep focus in the editor (no blur-triggered save on every toolbar click).
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => b.run(editor)}
              >
                {b.text}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
