import { describe, expect, it } from 'vitest';
import { buildPreview, createInitialSources, INITIAL_SOURCES } from './preview';

describe('buildPreview', () => {
  it('adds theme colors to the editable starter style without changing the light default', () => {
    const themed = createInitialSources({ background: '#171c19', text: '#f0ede6' });
    expect(themed.html).toContain('body {\n    background-color: #171c19;\n    color: #f0ede6;');
    expect(themed.html).toContain('p {\n    color: #f0ede6;');
    expect(themed.html).toContain('<p>Hello world</p>');
    expect(themed.css).toBe('');
    expect(themed.js).toBe('');
    expect(createInitialSources()).toEqual(INITIAL_SOURCES);
    expect(INITIAL_SOURCES.html).not.toContain('background-color:');
  });

  it('starts with inline styling and a Hello world paragraph', () => {
    expect(INITIAL_SOURCES.html).toContain('<style>');
    expect(INITIAL_SOURCES.html).toContain('<div>\n  <p>Hello world</p>\n</div>');
    expect(INITIAL_SOURCES.css).toBe('');
    expect(INITIAL_SOURCES.js).toBe('');
    expect(buildPreview(INITIAL_SOURCES)).toContain(INITIAL_SOURCES.html);
  });

  it('combines HTML with CSS and JS that execute after the markup', () => {
    const result = buildPreview({ html: '<p id="hello">Hi</p>', css: 'p { color: red; }', js: 'document.querySelector("p").textContent = "Updated";' });
    expect(result).toContain('<!doctype html>');
    expect(result).toContain('<meta name="viewport"');
    expect(result).toContain('style.textContent = "p { color: red; }"');
    expect(result).toContain('script.textContent = "document.querySelector(\\"p\\").textContent = \\"Updated\\";"');
    expect(result.indexOf('<p id="hello">')).toBeLessThan(result.indexOf('<script>'));
    expect(result).toContain('document.body.append(style)');
    expect(result.indexOf('document.body.append(style)')).toBeLessThan(result.indexOf('document.body.append(script)'));
  });

  it('keeps quotes, line breaks, and closing tags inside CSS/JS strings', () => {
    const css = 'p::after { content: "</style><script>bad()</script>"; }\n';
    const js = 'const text = "</script><p>Literal</p>";\nconsole.log(text);';
    const result = buildPreview({ html: '', css, js });
    expect(result.match(/<\/script>/g)).toHaveLength(1);
    const cssString = result.match(/style\.textContent = (.*);/)![1];
    const jsString = result.match(/script\.textContent = (.*);/)![1];
    expect(JSON.parse(cssString)).toBe(css);
    expect(JSON.parse(jsString)).toBe(js);
  });

  it('accepts empty and malformed code without losing the draft', () => {
    expect(buildPreview({ html: '', css: '', js: '' })).toContain('<body>');
    const result = buildPreview({ html: '<div><p', css: 'p {', js: 'const =' });
    expect(result).toContain('<div><p');
    expect(result).toContain('style.textContent = "p {"');
    expect(result).toContain('script.textContent = "const ="');
  });
});
