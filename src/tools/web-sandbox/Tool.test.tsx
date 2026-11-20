import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSandboxTool from './Tool';
import { INITIAL_SOURCES } from './preview';

afterEach(() => {
  vi.useRealTimers();
  delete document.documentElement.dataset.theme;
  document.documentElement.style.removeProperty('--color-canvas');
  document.documentElement.style.removeProperty('--color-ink');
});

describe('WebSandboxTool', () => {
  it.each(['HTML', 'CSS', 'JS'])('inserts tabs in the %s editor without moving focus', async (language) => {
    const user = userEvent.setup();
    render(<WebSandboxTool />);
    await user.click(screen.getByRole('tab', { name: language }));
    const editor = screen.getByRole('textbox', { name: `${language} code` }) as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: 'before after' } });
    editor.focus();
    editor.setSelectionRange(7, 7);
    await user.keyboard('{Tab}');
    expect(editor).toHaveFocus();
    expect(editor).toHaveValue('before \tafter');
    expect(editor.selectionStart).toBe(8);
    expect(editor.selectionEnd).toBe(8);
    editor.setSelectionRange(7, 13);
    await user.keyboard('{Tab}');
    expect(editor).toHaveValue('before \t');
    expect(editor.selectionStart).toBe(8);
    await user.tab({ shift: true });
    expect(editor).not.toHaveFocus();
    expect(screen.getByRole('tab', { name: language })).toHaveFocus();
    expect(editor).toHaveValue('before \t');
  });

  it('uses the active dark theme colors in the source and first preview', () => {
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.style.setProperty('--color-canvas', '#19201b');
    document.documentElement.style.setProperty('--color-ink', '#eef3ef');
    render(<WebSandboxTool />);
    const editor = screen.getByRole('textbox', { name: 'HTML code' }) as HTMLTextAreaElement;
    expect(editor.value).toContain('background-color: #19201b;');
    expect(editor.value).toContain('color: #eef3ef;');
    expect(screen.getByTitle('Web sandbox preview')).toHaveAttribute('srcdoc', expect.stringContaining('background-color: #19201b;'));
  });

  it('does not replace edited code when the app theme changes', () => {
    const page = render(<WebSandboxTool />);
    const editor = screen.getByRole('textbox', { name: 'HTML code' });
    fireEvent.change(editor, { target: { value: '<style>body { background: pink; }</style><p>My draft</p>' } });
    document.documentElement.dataset.theme = 'dark';
    page.rerender(<WebSandboxTool />);
    expect(editor).toHaveValue('<style>body { background: pink; }</style><p>My draft</p>');
  });

  it('starts on HTML with the requested example and an isolated preview', () => {
    render(<WebSandboxTool />);
    expect(screen.getByRole('tab', { name: 'HTML' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('textbox', { name: 'HTML code' })).toHaveValue(INITIAL_SOURCES.html);
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    const preview = screen.getByTitle('Web sandbox preview');
    expect(preview).toHaveAttribute('sandbox', 'allow-scripts');
    expect(preview).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(preview).toHaveAttribute('srcdoc', expect.stringContaining('<p>Hello world</p>'));
  });

  it('preserves independent code drafts when switching tabs', async () => {
    const user = userEvent.setup();
    render(<WebSandboxTool />);
    fireEvent.change(screen.getByRole('textbox', { name: 'HTML code' }), { target: { value: '<p>Draft</p>' } });
    await user.click(screen.getByRole('tab', { name: 'CSS' }));
    expect(screen.getByRole('textbox', { name: 'CSS code' })).toHaveValue('');
    fireEvent.change(screen.getByRole('textbox', { name: 'CSS code' }), { target: { value: 'p { color: red; }' } });
    await user.click(screen.getByRole('tab', { name: 'JS' }));
    expect(screen.getByRole('textbox', { name: 'JS code' })).toHaveValue('');
    fireEvent.change(screen.getByRole('textbox', { name: 'JS code' }), { target: { value: 'console.log("draft");' } });
    await user.click(screen.getByRole('tab', { name: 'HTML' }));
    expect(screen.getByRole('textbox', { name: 'HTML code' })).toHaveValue('<p>Draft</p>');
    await user.click(screen.getByRole('tab', { name: 'CSS' }));
    expect(screen.getByRole('textbox', { name: 'CSS code' })).toHaveValue('p { color: red; }');
    await user.click(screen.getByRole('tab', { name: 'JS' }));
    expect(screen.getByRole('textbox', { name: 'JS code' })).toHaveValue('console.log("draft");');
  });

  it('supports arrow keys, Home, and End in the tablist', async () => {
    const user = userEvent.setup();
    render(<WebSandboxTool />);
    screen.getByRole('tab', { name: 'HTML' }).focus();
    for (const [key, tab] of [['{ArrowRight}', 'CSS'], ['{End}', 'JS'], ['{ArrowRight}', 'HTML'], ['{ArrowLeft}', 'JS'], ['{Home}', 'HTML']]) {
      await user.keyboard(key);
      expect(screen.getByRole('tab', { name: tab })).toHaveFocus();
      expect(screen.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tabpanel', { name: tab })).toBeInTheDocument();
    }
  });

  it('debounces preview updates and combines all three tabs', () => {
    vi.useFakeTimers();
    render(<WebSandboxTool />);
    const preview = screen.getByTitle('Web sandbox preview');
    fireEvent.change(screen.getByRole('textbox', { name: 'HTML code' }), { target: { value: '<p>Changed</p>' } });
    act(() => vi.advanceTimersByTime(200));
    expect(preview).not.toHaveAttribute('srcdoc', expect.stringContaining('<p>Changed</p>'));
    fireEvent.click(screen.getByRole('tab', { name: 'CSS' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'CSS code' }), { target: { value: 'p { color: red; }' } });
    fireEvent.click(screen.getByRole('tab', { name: 'JS' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'JS code' }), { target: { value: 'console.log(1);' } });
    act(() => vi.advanceTimersByTime(350));
    expect(preview).toHaveAttribute('srcdoc', expect.stringContaining('<p>Changed</p>'));
    expect(preview).toHaveAttribute('srcdoc', expect.stringContaining('p { color: red; }'));
    expect(preview).toHaveAttribute('srcdoc', expect.stringContaining('console.log(1);'));
  });

  it('runs the latest code immediately and can rerun unchanged JavaScript', () => {
    vi.useFakeTimers();
    render(<WebSandboxTool />);
    const initialFrame = screen.getByTitle('Web sandbox preview');
    fireEvent.change(screen.getByRole('textbox', { name: 'HTML code' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    const nextFrame = screen.getByTitle('Web sandbox preview');
    expect(nextFrame).not.toBe(initialFrame);
    expect(nextFrame).not.toHaveAttribute('srcdoc', expect.stringContaining('Hello world'));
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect(screen.getByTitle('Web sandbox preview')).not.toBe(nextFrame);
  });
});
