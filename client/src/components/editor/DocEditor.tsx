import { EditorContent, useEditor } from '@tiptap/react';
import { type MouseEvent, useEffect } from 'react';
import { useAutosave } from '../../hooks/useAutosave';
import { useDocTitle } from '../../hooks/useDocTitle';
import { editorExtensions } from '../../lib/editorExtensions';
import type { DocumentDto } from '../../shared';
import { DocHeader } from './DocHeader';
import { SaveStoppedBanner } from './SaveStoppedBanner';
import { Toolbar } from './Toolbar';
import { ViewOnlyBanner } from './ViewOnlyBanner';

interface Props {
  doc: DocumentDto;
  onReload: () => void;
}

/** One loaded document. DocPage remounts this (via key) after a Reload. */
export function DocEditor({ doc, onReload }: Props) {
  const isViewer = doc.role === 'viewer';
  const editor = useEditor({
    extensions: editorExtensions,
    content: doc.contentHtml,
    editable: !isViewer,
    editorProps: { attributes: { class: 'doc-content', 'aria-label': 'Document content' } },
  });

  const { title, getTitle, rename, applyAutoTitle } = useDocTitle(doc.id, doc.title);
  const autosave = useAutosave({
    editor,
    docId: doc.id,
    initialVersion: doc.version,
    enabled: !isViewer,
    getTitle,
    onAutoTitle: applyAutoTitle,
  });
  const stopped = autosave.status === 'conflict' || autosave.status === 'blocked';

  // Once saving has stopped, anything typed would be lost on Reload, so don't accept it.
  useEffect(() => {
    if (editor && stopped) editor.setEditable(false, false);
  }, [editor, stopped]);

  // Clicks on the page around the text (margins, empty space below) focus the editor.
  function focusFromPage(e: MouseEvent<HTMLDivElement>) {
    if (!editor?.isEditable) return;
    if (e.target instanceof Element && e.target.closest('.ProseMirror')) return;
    e.preventDefault();
    editor.commands.focus('end');
  }

  return (
    <article className="doc">
      <DocHeader
        doc={doc}
        title={title}
        onRename={rename}
        locked={isViewer || stopped}
        saveStatus={isViewer ? null : autosave.status}
        pauseAutosave={autosave.pause}
        resumeAutosave={autosave.resume}
      />
      {/* Viewers and stopped saves get the same inert toolbar, so the layout never jumps. */}
      {editor && <Toolbar editor={editor} disabled={isViewer || stopped} />}
      {isViewer && <ViewOnlyBanner ownerName={doc.owner.name} />}
      {stopped && editor && (
        <SaveStoppedBanner
          kind={autosave.status === 'conflict' ? 'conflict' : 'blocked'}
          message={autosave.message}
          reason={autosave.reason}
          getText={() => editor.getText({ blockSeparator: '\n\n' })}
          onReload={onReload}
        />
      )}
      <div className="doc-page" onMouseDown={focusFromPage}>
        <EditorContent editor={editor} />
      </div>
    </article>
  );
}
