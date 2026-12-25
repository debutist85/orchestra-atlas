export function calibrationKey(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
    (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) return
  return event.key.toLowerCase()
}
