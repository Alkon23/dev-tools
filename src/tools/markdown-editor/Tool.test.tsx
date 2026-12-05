import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MarkdownEditorTool from './Tool';

beforeEach(() => {
  let nextUrl = 0;
  URL.createObjectURL = vi.fn(() => `blob:markdown-draft-${++nextUrl}`);
  URL.revokeObjectURL = vi.fn();
});

describe('MarkdownEditorTool', () => {
  it('inserts a tab at the cursor without changing focus or formatting tables', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' }) as HTMLTextAreaElement;
    const source = '| A | B |\n| --- | --- |\n| x | longer |';
    fireEvent.change(editor, { target: { value: source } });
    editor.focus();
    const caret = source.indexOf('longer') + 3;
    editor.setSelectionRange(caret, caret);
    editor.scrollTop = 40;
    editor.scrollLeft = 20;
    await user.keyboard('{Tab}');
    expect(editor).toHaveFocus();
    expect(editor.value).toBe(`${source.slice(0, caret)}\t${source.slice(caret)}`);
    expect(editor.selectionStart).toBe(caret + 1);
    expect(editor.selectionEnd).toBe(caret + 1);
    expect(editor.scrollTop).toBe(40);
    expect(editor.scrollLeft).toBe(20);
  });

  it('replaces selected text with a tab and supports an empty editor', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' }) as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: 'before selected after' } });
    editor.focus();
    editor.setSelectionRange(7, 15, 'backward');
    await user.keyboard('{Tab}');
    expect(editor).toHaveValue('before \t after');
    expect(editor.selectionStart).toBe(8);
    expect(editor.selectionEnd).toBe(8);
    fireEvent.change(editor, { target: { value: '' } });
    await user.keyboard('{Tab}');
    expect(editor).toHaveValue('\t');
    expect(editor.selectionStart).toBe(1);
    editor.setSelectionRange(0, 1);
    await user.keyboard('{Tab}');
    expect(editor).toHaveValue('\t');
    expect(editor.selectionStart).toBe(1);
    expect(editor.selectionEnd).toBe(1);
  });

  it('leaves modified Tab shortcuts and composition events alone', () => {
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' }) as HTMLTextAreaElement;
    const source = editor.value;
    for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { isComposing: true }]) {
      expect(fireEvent.keyDown(editor, { key: 'Tab', ...modifiers })).toBe(true);
      expect(editor).toHaveValue(source);
    }
  });

  it('allows leaving the editor with Shift+Tab without inserting a tab', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' }) as HTMLTextAreaElement;
    editor.focus();
    const source = editor.value;
    await user.tab({ shift: true });
    expect(editor).not.toHaveFocus();
    expect(screen.getByRole('button', { name: 'Copy' })).toHaveFocus();
    expect(editor).toHaveValue(source);
    expect(editor).toHaveAccessibleDescription('Tab inserts a tab character. Shift+Tab moves focus out of the editor.');
  });

  it('shows frontmatter in a collapsed, live-updating panel, separate from Markdown', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' });
    const preview = screen.getByRole('region', { name: 'Markdown preview' });
    expect(screen.queryByText('Frontmatter', { exact: true })).not.toBeInTheDocument();
    fireEvent.change(editor, { target: { value: '---\ntitle: Notes\nhtml: <script>alert(1)</script>\n---\n# Body\n\n---\n' } });
    const panel = screen.getByText('Frontmatter', { exact: true }).closest('details')!;
    expect(panel).not.toHaveAttribute('open');
    expect(within(preview).getByRole('heading', { name: 'Body' })).toBeInTheDocument();
    expect(preview).not.toHaveTextContent('title: Notes');
    expect(preview.querySelector('hr')).toBeInTheDocument();
    await user.click(screen.getByText('Frontmatter', { exact: true }));
    expect(panel).toHaveAttribute('open');
    expect(panel).toHaveTextContent('title: Notes');
    expect(panel.querySelector('script')).not.toBeInTheDocument();
    fireEvent.change(editor, { target: { value: '---\ntitle: Updated\n---\n# Body' } });
    expect(panel).toHaveTextContent('title: Updated');
    expect(panel).toHaveAttribute('open');
    await user.click(screen.getByRole('button', { name: 'Viewer only' }));
    expect(screen.getByText('Frontmatter', { exact: true })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Live preview' }));
    await user.click(screen.getByRole('button', { name: 'Clear Markdown' }));
    expect(screen.queryByText('Frontmatter', { exact: true })).not.toBeInTheDocument();
  });

  it('keeps incomplete frontmatter visible as Markdown and supports metadata-only documents', () => {
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' });
    const preview = screen.getByRole('region', { name: 'Markdown preview' });
    fireEvent.change(editor, { target: { value: '---\ntitle: Incomplete' } });
    expect(screen.queryByText('Frontmatter', { exact: true })).not.toBeInTheDocument();
    expect(preview).toHaveTextContent('title: Incomplete');
    fireEvent.change(editor, { target: { value: '---\ntitle: [\n---' } });
    expect(screen.getByLabelText('Frontmatter YAML')).toHaveTextContent('title: [');
    expect(preview).toHaveTextContent('Your preview will appear here.');
  });

  it('preserves frontmatter when importing, copying, and downloading', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    render(<MarkdownEditorTool />);
    const source = '---\ntitle: Imported\ntags: [draft]\n---\n# Body';
    const file = new File([source], 'metadata.md', { type: 'text/markdown' });
    file.text = vi.fn().mockResolvedValue(source);
    fireEvent.change(screen.getByLabelText('Import Markdown file'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Markdown source' })).toHaveValue(source));
    expect(screen.getByText('Frontmatter', { exact: true })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith(source);
    const blob = vi.mocked(URL.createObjectURL).mock.lastCall?.[0] as Blob;
    const content = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blob);
    });
    expect(content).toBe(source);
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('download', 'metadata.md');
  });

  it('switches between split, editor-only, and viewer-only modes', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const editorButton = screen.getByRole('button', { name: 'Editor only' });
    const viewerButton = screen.getByRole('button', { name: 'Viewer only' });
    const splitButton = screen.getByRole('button', { name: 'Live preview' });

    expect(screen.getByRole('textbox', { name: 'Markdown source' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Markdown preview' })).toBeInTheDocument();
    await user.click(editorButton);
    expect(screen.getByRole('textbox', { name: 'Markdown source' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Markdown preview' })).not.toBeInTheDocument();
    expect(editorButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(viewerButton);
    expect(screen.queryByRole('textbox', { name: 'Markdown source' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Markdown preview' })).toBeInTheDocument();

    await user.click(splitButton);
    expect(screen.getByRole('textbox', { name: 'Markdown source' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Markdown preview' })).toBeInTheDocument();
    expect(splitButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('updates the live GFM preview and ignores unsafe HTML and links', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const preview = screen.getByRole('region', { name: 'Markdown preview' });
    const editor = screen.getByRole('textbox', { name: 'Markdown source' });

    expect(within(preview).getByRole('heading', { name: 'Hello, Markdown!' })).toBeInTheDocument();
    fireEvent.change(editor, { target: { value: '# Notes\n\n| Name | Value |\n| --- | --- |\n| A | 1 |\n\n- [x] Done\n\n~~Old~~\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))' } });

    expect(within(preview).getByRole('heading', { name: 'Notes' })).toBeInTheDocument();
    expect(within(preview).getByRole('table')).toBeInTheDocument();
    expect(within(preview).getByRole('checkbox')).toBeChecked();
    expect(within(preview).getByText('Old').tagName).toBe('DEL');
    expect(preview.querySelector('script')).not.toBeInTheDocument();
    expect(within(preview).getByText('bad').closest('a')).not.toHaveAttribute('href', expect.stringContaining('javascript:'));

    await user.click(screen.getByRole('button', { name: 'Clear Markdown' }));
    expect(within(preview).getByText('Your preview will appear here.')).toBeInTheDocument();
  });

  it('imports a local Markdown file, allows editing, and downloads its current content', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const file = new File(['# Imported'], 'notes.markdown', { type: 'text/markdown' });
    file.text = vi.fn().mockResolvedValue('# Imported');

    fireEvent.change(screen.getByLabelText('Import Markdown file'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Markdown source' })).toHaveValue('# Imported'));
    expect(screen.getByRole('textbox', { name: 'File name' })).toHaveValue('notes');
    expect(screen.getByRole('heading', { name: 'Imported' })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'Markdown source' }), { target: { value: '# Updated' } });
    const download = screen.getByRole('link', { name: 'Download' });
    expect(download).toHaveAttribute('download', 'notes.md');
    expect(download).toHaveAttribute('href', 'blob:markdown-draft-3');
    const blob = vi.mocked(URL.createObjectURL).mock.lastCall?.[0] as Blob;
    expect(blob.type).toBe('text/markdown;charset=utf-8');
    const content = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blob);
    });
    expect(content).toBe('# Updated');
    expect(URL.revokeObjectURL).toHaveBeenCalled();

    await user.clear(screen.getByRole('textbox', { name: 'File name' }));
    expect(download).toHaveAttribute('download', 'untitled.md');
  });

  it('keeps the draft if an invalid or unreadable file is selected', async () => {
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' });
    const input = screen.getByLabelText('Import Markdown file');
    fireEvent.change(input, { target: { files: [new File(['oops'], 'notes.txt')] } });
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a .md or .markdown file.');
    expect((editor as HTMLTextAreaElement).value).toContain('Hello, Markdown!');

    const unreadable = new File(['oops'], 'broken.md');
    unreadable.text = vi.fn().mockRejectedValue(new Error('Read failed'));
    fireEvent.change(input, { target: { files: [unreadable] } });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not read the selected file.'));
    expect((editor as HTMLTextAreaElement).value).toContain('Hello, Markdown!');
  });

  it('accepts a Markdown file dropped on the preview in viewer-only mode', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    await user.click(screen.getByRole('button', { name: 'Viewer only' }));
    const tool = screen.getByRole('region', { name: 'Markdown editor' });
    const preview = screen.getByRole('region', { name: 'Markdown preview' });
    const file = new File(['# Dropped'], 'notes.MARKDOWN');
    file.text = vi.fn().mockResolvedValue('# Dropped');
    const dataTransfer = { types: ['Files'], files: [file] };

    fireEvent.dragEnter(tool, { dataTransfer });
    expect(tool).toHaveClass('ring-accent');
    fireEvent.dragEnter(preview, { dataTransfer });
    fireEvent.dragLeave(tool, { dataTransfer });
    expect(tool).toHaveClass('ring-accent');
    fireEvent.dragLeave(preview, { dataTransfer });
    expect(tool).not.toHaveClass('ring-accent');

    fireEvent.dragEnter(preview, { dataTransfer });
    expect(fireEvent.dragOver(preview, { dataTransfer })).toBe(false);
    expect(fireEvent.drop(preview, { dataTransfer })).toBe(false);
    expect(tool).not.toHaveClass('ring-accent');
    expect(await within(preview).findByRole('heading', { name: 'Dropped' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'File name' })).toHaveValue('notes');
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('download', 'notes.md');
  });

  it('keeps the draft when a drop contains multiple files or a file that cannot be imported', async () => {
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' });
    fireEvent.change(editor, { target: { value: '# My draft' } });

    const unreadable = new File([], 'broken.md');
    unreadable.text = vi.fn().mockRejectedValue(new Error('Read failed'));
    const unsupported = new File([], 'notes.txt');
    fireEvent.drop(editor, { dataTransfer: { types: ['Files'], files: [unreadable, unsupported] } });
    expect(screen.getByRole('alert')).toHaveTextContent('Import one Markdown file at a time.');
    expect(unreadable.text).not.toHaveBeenCalled();

    fireEvent.drop(editor, { dataTransfer: { types: ['Files'], files: [unsupported] } });
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a .md or .markdown file.');
    fireEvent.drop(editor, { dataTransfer: { types: ['Files'], files: [unreadable] } });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not read the selected file.'));
    expect(editor).toHaveValue('# My draft');
    expect(screen.getByRole('textbox', { name: 'File name' })).toHaveValue('untitled');

    const textDrag = { types: ['text/plain'], files: [] };
    expect(fireEvent.dragOver(editor, { dataTransfer: textDrag })).toBe(true);
    expect(fireEvent.drop(editor, { dataTransfer: textDrag })).toBe(true);
  });

  it('aligns tables only on blur, restores selection, and offers a collapsed cheatsheet', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' }) as HTMLTextAreaElement;
    const input = '| Name | Value |\n| --- | ---: |\n| a | 12 |\n| longer | 1 |';
    const caret = input.indexOf('longer') + 3;
    editor.focus();
    fireEvent.change(editor, { target: { value: input } });
    editor.setSelectionRange(caret, caret + 3, 'backward');
    editor.scrollTop = 40;
    editor.scrollLeft = 20;

    vi.useFakeTimers();
    try {
      act(() => { vi.advanceTimersByTime(10_000); });
      expect(editor.value).toBe(input);
      expect(editor.selectionStart).toBe(caret);
    } finally {
      vi.useRealTimers();
    }
    const filename = screen.getByRole('textbox', { name: 'File name' });
    await user.click(filename);
    expect(editor.value).toContain('| Name   | Value |\n| ------ | ----: |\n| a      |    12 |');
    expect(editor.value.slice(editor.selectionStart - 3, editor.selectionStart + 3)).toBe('longer');
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe('ger');
    expect(editor.selectionDirection).toBe('backward');
    expect(editor.scrollTop).toBe(40);
    expect(editor.scrollLeft).toBe(20);
    expect(filename).toHaveFocus();
    expect(screen.getByRole('region', { name: 'Markdown preview' }).querySelector('table')).toBeInTheDocument();

    const details = screen.getByText('Markdown cheatsheet').closest('details')!;
    expect(details).not.toHaveAttribute('open');
    await user.click(screen.getByText('Markdown cheatsheet'));
    expect(details).toHaveAttribute('open');
    expect(details).toHaveTextContent('**bold**');
    expect(details).toHaveTextContent('| --- | ---: |');
  });

  it('keeps a cursor in trailing cell padding in that cell when editing resumes', async () => {
    const user = userEvent.setup();
    render(<MarkdownEditorTool />);
    const editor = screen.getByRole('textbox', { name: 'Markdown source' }) as HTMLTextAreaElement;
    const input = '| Name | Value |\n| --- | --- |\n| a    | longer |';
    editor.focus();
    fireEvent.change(editor, { target: { value: input } });
    editor.setSelectionRange(input.indexOf('a    |') + 2, input.indexOf('a    |') + 2);

    await user.click(screen.getByRole('textbox', { name: 'File name' }));
    const caret = editor.selectionStart;
    expect(editor.value.slice(caret - 2, caret)).toBe('a ');
    expect(editor.value.indexOf('longer')).toBeGreaterThan(caret);
    editor.focus();
    await user.keyboard('next');
    expect(editor.value).toContain('| a next');
  });
});
