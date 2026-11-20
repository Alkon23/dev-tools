import type { KeyboardEvent } from 'react';

export function insertTextareaTab(event: KeyboardEvent<HTMLTextAreaElement>, onChange: (text: string) => void) {
  if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing) return;
  event.preventDefault();
  const field = event.currentTarget;
  const { scrollTop, scrollLeft } = field;
  field.setRangeText('\t', field.selectionStart, field.selectionEnd, 'end');
  onChange(field.value);
  field.scrollTop = scrollTop;
  field.scrollLeft = scrollLeft;
}
