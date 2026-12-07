import { useEffect, useRef, useState } from 'react';
import * as monaco from 'monaco-editor/editor/editor.api.js';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import 'monaco-editor/features/codicon/register.js';
import { monacoDarkColors } from '../../components/monacoDarkColors';

const DARK_THEME_ID = 'text-diff-dark';

(globalThis as typeof globalThis & { MonacoEnvironment: { getWorker: () => Worker } }).MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
};

function bindFileDrop(
  pane: monaco.editor.ICodeEditor,
  model: monaco.editor.ITextModel,
  label: string,
  setError: (message: string | null) => void,
) {
  const node = pane.getDomNode();
  let importSequence = 0;

  function handleDragOver(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
  }

  async function handleDrop(event: DragEvent) {
    const transfer = event.dataTransfer;
    if (!transfer?.types.includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();

    const sequence = ++importSequence;
    if (transfer.files.length !== 1) {
      setError(`${label}: Drop one text file at a time.`);
      return;
    }

    const file = transfer.files[0];
    const version = model.getVersionId();
    setError(null);
    try {
      const text = await file.text();
      if (sequence !== importSequence) return;
      if (version !== model.getVersionId()) {
        setError(`${label}: Text changed while the file was loading. Drop it again to replace the text.`);
        return;
      }

      pane.pushUndoStop();
      pane.executeEdits('file-drop', [{ range: model.getFullModelRange(), text }]);
      pane.pushUndoStop();
    } catch {
      if (sequence === importSequence) setError(`${label}: Could not read the dropped file.`);
    }
  }

  node?.addEventListener('dragover', handleDragOver, true);
  node?.addEventListener('drop', handleDrop, true);
  return () => {
    ++importSequence;
    node?.removeEventListener('dragover', handleDragOver, true);
    node?.removeEventListener('drop', handleDrop, true);
  };
}

export default function TextDiffTool() {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (!editorContainerRef.current) {
      return;
    }

    const originalModel = monaco.editor.createModel('original text', 'plaintext');
    const modifiedModel = monaco.editor.createModel('modified text', 'plaintext');
    monaco.editor.defineTheme(DARK_THEME_ID, {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: monacoDarkColors,
    });
    const syncTheme = () => monaco.editor.setTheme(document.documentElement.dataset.theme === 'dark' ? DARK_THEME_ID : 'vs');
    syncTheme();
    const themeObserver = new MutationObserver(syncTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const editor = monaco.editor.createDiffEditor(editorContainerRef.current, {
      automaticLayout: true,
      diffWordWrap: 'on',
      minimap: { enabled: false },
      modifiedAriaLabel: 'Modified text',
      originalAriaLabel: 'Original text',
      originalEditable: true,
      renderSideBySide: true,
      scrollbar: { horizontal: 'hidden' },
      useInlineViewWhenSpaceIsLimited: true,
      wordWrap: 'on',
    });

    editor.setModel({ original: originalModel, modified: modifiedModel });

    const originalEditor = editor.getOriginalEditor();
    const unbindOriginalDrop = bindFileDrop(originalEditor, originalModel, 'Original text', setImportError);
    const unbindModifiedDrop = bindFileDrop(editor.getModifiedEditor(), modifiedModel, 'Modified text', setImportError);
    // Monaco disables wrapping in the hidden inline editor but does not restore it on resize.
    const wrappingObserver = originalEditor.onDidLayoutChange(({ contentWidth }) => {
      if (contentWidth > 0) {
        originalEditor.updateOptions({ wordWrapOverride2: 'on' });
      }
    });

    return () => {
      unbindOriginalDrop();
      unbindModifiedDrop();
      wrappingObserver.dispose();
      themeObserver.disconnect();
      editor.dispose();
      originalModel.dispose();
      modifiedModel.dispose();
    };
  }, []);

  return (
    <section className="tool-card overflow-hidden p-0" aria-label="Text diff">
      <div className="h-[clamp(520px,calc(100vh-260px),800px)] min-w-0 w-full max-[760px]:h-[max(480px,calc(100vh-250px))]" ref={editorContainerRef} />
      <p className="m-0 px-3 py-2 text-xs text-muted">Drop a text file onto an editor pane to replace its contents.</p>
      {importError && <p className="m-0 px-3 pb-2 text-sm" role="alert">{importError}</p>}
    </section>
  );
}
