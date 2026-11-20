/** Recognize a complete, leading YAML block without parsing or rewriting its contents. */
export function extractFrontmatter(source: string) {
  const opening = /^(?:\uFEFF)?---[ \t]*\r?\n/.exec(source);
  if (!opening) return null;

  const closing = /^---[ \t]*\r?$/gm;
  closing.lastIndex = opening[0].length;
  const match = closing.exec(source);
  if (!match) return null;

  const end = match.index + match[0].length;
  const bodyStart = source[end] === '\n' ? end + 1 : end;
  return {
    value: source.slice(opening[0].length, match.index).replace(/\r?\n$/, ''),
    body: source.slice(bodyStart),
    bodyStart,
  };
}
