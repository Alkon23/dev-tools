import { describe, expect, it } from 'vitest';
import { extractFrontmatter } from './frontmatter';

describe('extractFrontmatter', () => {
  it('extracts raw YAML and leaves the body untouched', () => {
    const yaml = 'title: Notes\ntags:\n  - draft\ntext: |\n  **not Markdown**';
    const prefix = `---\n${yaml}\n---\n`;
    expect(extractFrontmatter(`${prefix}\n# Body\n\n---\n`)).toEqual({
      value: yaml,
      body: '\n# Body\n\n---\n',
      bodyStart: prefix.length,
    });
  });

  it('supports BOM, CRLF, trailing fence whitespace, and closing at EOF', () => {
    expect(extractFrontmatter('\uFEFF--- \t\r\ntitle: Notes\r\n--- \t\r\n# Body')?.value).toBe('title: Notes');
    expect(extractFrontmatter('\uFEFF---\r\ntitle: Notes\r\n---\r\n# Body')?.body).toBe('# Body');
    expect(extractFrontmatter('---\ntitle: Notes\n---')?.body).toBe('');
    expect(extractFrontmatter('---\n---')?.value).toBe('');
  });

  it.each([
    '',
    '# Body\n\n---\ntitle: Notes\n---',
    '\n---\ntitle: Notes\n---',
    '```yaml\n---\ntitle: Notes\n---\n```',
    '---\ntitle: Notes',
    '---\n',
    '---',
    '---\ntitle: Notes\n  ---',
  ])('does not extract absent, non-leading, or incomplete frontmatter: %j', (source) => {
    expect(extractFrontmatter(source)).toBeNull();
  });

  it('preserves malformed YAML as text without evaluating it', () => {
    expect(extractFrontmatter('---\ntitle: [\nhtml: <script>alert(1)</script>\n---\n# Body')?.value)
      .toBe('title: [\nhtml: <script>alert(1)</script>');
  });
});
