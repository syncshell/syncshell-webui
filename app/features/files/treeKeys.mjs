import { readingKey } from '../../ui/readingKey.mjs';

const PAGE = 12;

/**
 * Moves the focus in a tree as file managers do: right opens and goes deeper,
 * left closes and goes out.
 */
export function moveInTree(event, open, setOpen) {
  const item = event.currentTarget;
  // An item contains those below it, which had their turn already.
  if (event.target !== item) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const tree = item.closest('[role="tree"]');
  const items = [...tree.querySelectorAll('.file-item')];
  const at = items.indexOf(item);
  const go = (index) =>
    items[Math.max(0, Math.min(items.length - 1, index))].focus();
  switch (readingKey(event)) {
    case 'ArrowDown':
      go(at + 1);
      break;
    case 'ArrowUp':
      go(at - 1);
      break;
    case 'PageDown':
      go(at + PAGE);
      break;
    case 'PageUp':
      go(at - PAGE);
      break;
    case 'Home':
      go(0);
      break;
    case 'End':
      go(items.length - 1);
      break;
    case 'ArrowRight':
      if (!open) setOpen(true);
      else if (item.contains(items[at + 1] ?? null)) go(at + 1);
      break;
    case 'ArrowLeft':
      if (open) setOpen(false);
      else item.parentElement.closest('.file-item')?.focus();
      break;
    case 'Enter':
    case ' ':
      setOpen(!open);
      break;
    default:
      return;
  }
  event.preventDefault();
}
