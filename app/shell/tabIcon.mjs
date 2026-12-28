import icon from '../../static/assets/img/favicon.svg?raw';
import { folderStatus } from '../features/folders/folder-status.mjs';

const colors = { danger: '#e5484d', warning: '#f5b83d' };

/** What needs the user comes before what goes on by itself. */
export function tabState(state, notices) {
  if (!state.loaded) return '';
  const folders = state.config.folders.map((folder) =>
    folderStatus(folder, state.model[folder.id]),
  );
  if (
    !state.online ||
    folders.some((status) => ['stopped', 'faileditems'].includes(status)) ||
    notices.some(({ severity }) => severity === 'danger')
  )
    return 'danger';
  return folders.includes('syncing') ? 'warning' : '';
}

/** The icon of the browser tab, with a dot while there is something to say. */
export function showTabIcon(state) {
  const link = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
  if (!link || link.dataset.state === state) return;
  link.dataset.state = state;
  link.dataset.plain ||= link.getAttribute('href');
  const dot = `<circle cx="25" cy="25" r="6.5" fill="${colors[state]}" stroke="#141111" stroke-width="2"/>`;
  link.href = state
    ? 'data:image/svg+xml,' +
      encodeURIComponent(icon.replace('</svg>', dot + '</svg>'))
    : link.dataset.plain;
}
