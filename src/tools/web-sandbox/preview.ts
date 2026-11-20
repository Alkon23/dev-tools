export interface SandboxSources {
  html: string;
  css: string;
  js: string;
}

export const INITIAL_SOURCES: SandboxSources = {
  html: `<style>
  p {
    color: #2563eb;
    font-family: sans-serif;
  }
</style>

<div>
  <p>Hello world</p>
</div>`,
  css: '',
  js: '',
};

export function createInitialSources(theme?: { background: string; text: string }): SandboxSources {
  if (!theme) return { ...INITIAL_SOURCES };
  return {
    ...INITIAL_SOURCES,
    html: INITIAL_SOURCES.html
      .replace('<style>', `<style>\n  body {\n    background-color: ${theme.background};\n    color: ${theme.text};\n  }\n`)
      .replace('color: #2563eb;', `color: ${theme.text};`),
  };
}

function scriptString(value: string): string {
  // Keep literal closing tags in CSS/JS from terminating the bootstrap script.
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** This document must only be rendered inside an iframe with sandbox="allow-scripts". */
export function buildPreview({ html, css, js }: SandboxSources): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sandbox preview</title>
</head>
<body>
${html}
<script>
(() => {
  const style = document.createElement('style');
  style.textContent = ${scriptString(css)};
  document.body.append(style);
  const script = document.createElement('script');
  script.textContent = ${scriptString(js)};
  document.body.append(script);
})();
</script>
</body>
</html>`;
}
