import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { groupAndSortItems } from '../../../client/grouping.mjs';
import { unitPrefixed } from '../../../client/format.mjs';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { Icon } from '../../ui/Icon.jsx';
import { Tooltip } from '../../ui/Tooltip.jsx';
import { FileDetails } from './FileDetails.jsx';
import {
  createFileSource,
  createReader,
  folderRevision,
} from './fileSource.mjs';
import { folderEntry, listDirectory } from './file-states.mjs';
import { moveInTree } from './treeKeys.mjs';
import './FileTree.css';

const legend = [
  { here: 'latest', sync: 'success', label: 'Up to date' },
  {
    here: 'another',
    sync: 'warning',
    label: 'Out of sync, or something in it is',
  },
  { here: 'latest', sync: 'danger', label: 'Failed or stopped' },
  {
    here: 'latest',
    sync: 'muted',
    label: 'Not compared: ignored, paused or not shared',
  },
];

// The theme's yellow, as in every Syncshell program; .text-warning is another.
const roleClass = (role) =>
  role === 'warning' ? 'file-role-warning' : 'text-' + role;

// The color says whether it is in sync, the shape what is on this device.
const Mark = ({ here, sync }) => (
  <i class={`file-mark file-${here} ${roleClass(sync)}`} aria-hidden="true" />
);

function Note({ level, children }) {
  return (
    <li
      class="file-note text-muted"
      role="treeitem"
      aria-disabled="true"
      aria-selected="false"
      aria-level={level}
      style={{ '--file-level': level }}
    >
      {children}
    </li>
  );
}

function TreeItem({ entry, level, progress, first, children }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const { directory, state } = entry;
  let label = t(state);
  if (progress && entry.sync === 'warning')
    label = `${t('Syncing')} ${Math.floor((100 * progress.bytesDone) / progress.bytesTotal)}%`;
  let icon = 'file';
  if (directory) icon = open ? 'folder-open' : 'folder';
  return (
    <li
      class="file-item"
      role="treeitem"
      aria-label={[entry.name, label].filter(Boolean).join(', ')}
      aria-level={level}
      aria-expanded={open}
      aria-selected={open && !directory}
      tabIndex={first ? 0 : -1}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target.closest('.file-row')) setOpen(!open);
      }}
      onKeyDown={(event) => moveInTree(event, open, setOpen)}
    >
      <div class="file-row" style={{ '--file-level': level }}>
        <Icon name="chevron" class={open ? 'file-fold open' : 'file-fold'} />
        <Icon name={icon} class="text-muted" />
        <span class="file-name" title={entry.name}>
          {entry.name}
        </span>
        {label && (
          <span
            class={`file-state ${roleClass(entry.role)}`}
            title={entry.help}
          >
            {label}
          </span>
        )}
        <span class="file-count">{entry.files?.toLocaleString()}</span>
        <span class="file-size">
          {entry.size !== undefined && unitPrefixed(entry.size, true) + 'B'}
        </span>
        <span class="file-mark-cell" title={entry.help}>
          <Mark {...entry} />
        </span>
      </div>
      {open && children}
    </li>
  );
}

function Directory({ source, view, path, level, failure }) {
  const { t } = useLocale();
  const [answer, setAnswer] = useState(null);
  const latest = useRef(view);
  latest.current = view;
  const reader = useRef();
  useEffect(() => {
    const current = createReader(
      () => source.list(latest.current, path),
      setAnswer,
    );
    reader.current = current;
    return () => current.stop();
  }, [source, path]);
  useEffect(() => {
    if (view.active) reader.current.want(view.revision);
    else reader.current.rest();
  }, [source, path, view.active, view.revision]);
  const listing = useMemo(
    () =>
      answer?.value &&
      listDirectory({ ...view, directory: path, found: answer.value }),
    [answer, path, view],
  );
  return (
    <ul role="group">
      {failure && (
        <Note level={level}>
          <span class="text-danger file-help">{failure}</span>
        </Note>
      )}
      {!answer && <Note level={level}>{t('Reading')}</Note>}
      {answer?.error && (
        <Note level={level}>
          <span class="text-danger">{answer.error.message}</span>
        </Note>
      )}
      {listing?.note && <Note level={level}>{t(listing.note)}</Note>}
      {listing && !listing.note && !listing.entries.length && (
        <Note level={level}>{t('Empty')}</Note>
      )}
      {listing?.entries.map((entry) => {
        const file = path ? path + '/' + entry.name : entry.name;
        return (
          <TreeItem
            key={entry.name}
            entry={entry}
            level={level}
            progress={view.progress?.[file]}
          >
            {entry.directory ? (
              <Directory
                source={source}
                view={view}
                path={file}
                level={level + 1}
                failure={entry.state === 'Failed' && entry.help}
              />
            ) : (
              <FileDetails
                source={source}
                view={view}
                path={file}
                entry={entry}
                level={level}
              />
            )}
          </TreeItem>
        );
      })}
      {listing?.more > 0 && (
        <Note level={level}>
          {t('{%count%} more are not shown.', {
            count: listing.more.toLocaleString(),
          })}
        </Note>
      )}
    </ul>
  );
}

function FolderItem({
  source,
  folder,
  info,
  stats,
  statsLoaded,
  progress,
  devices,
  active,
  first,
}) {
  const view = useMemo(() => {
    const unscanned = statsLoaded && !(Date.parse(stats?.lastScan) > 0);
    return {
      folder,
      info,
      unscanned,
      progress,
      devices,
      active,
      revision: folderRevision(folder, info, unscanned),
    };
  }, [folder, info, stats, statsLoaded, progress, devices, active]);
  // An event of one folder must not draw the files of all others again.
  return useMemo(
    () => (
      <TreeItem
        entry={folderEntry(view.folder, view.info, view.unscanned)}
        level={1}
        first={first}
      >
        <Directory source={source} view={view} path="" level={2} />
      </TreeItem>
    ),
    [source, view, first],
  );
}

export function FileTree({ api, state, active, onAction }) {
  const { t } = useLocale();
  const [source] = useState(() => createFileSource(api));
  const tree = useRef();
  const folders = groupAndSortItems(
    state.config.folders,
    'label',
    'id',
  ).flatMap(([, items]) => items);
  // Tab enters the tree at the item that had the focus last.
  function keepFocus(event) {
    const item = event.target.closest('.file-item');
    for (const other of tree.current.querySelectorAll('[tabindex="0"]'))
      if (other.matches('.file-item')) other.tabIndex = -1;
    if (item) item.tabIndex = 0;
  }
  useEffect(() => {
    if (!tree.current?.querySelector('.file-item[tabindex="0"]'))
      tree.current?.querySelector('.file-item')?.setAttribute('tabindex', '0');
  });
  return (
    <section class="dashboard-files" aria-labelledby="file-tree-title">
      <div class="dashboard-heading">
        <h3 id="file-tree-title">
          {t('Files')}{' '}
          <small>
            <Tooltip icon="help" label={t('What the marks mean')}>
              {t(
                'The marks compare this device with the latest version in the cluster, as of the last scan.',
              )}
              {legend.map(({ label, ...mark }) => (
                <div key={label} class="file-legend">
                  <Mark {...mark} /> {t(label)}
                </div>
              ))}
            </Tooltip>
          </small>
        </h3>
        <button
          class="btn btn-sm btn-default"
          onClick={() => onAction({ type: 'changes' })}
        >
          <Icon name="clock" /> {t('Recent Changes')}
        </button>
      </div>
      <div class="panel panel-default file-tree">
        <div class="file-row file-columns text-muted" aria-hidden="true">
          <span class="file-name">{t('Name')}</span>
          <span class="file-count">{t('Files')}</span>
          <span class="file-size">{t('Size')}</span>
          <span class="file-mark-cell">{t('State')}</span>
        </div>
        <ul
          ref={tree}
          role="tree"
          aria-labelledby="file-tree-title"
          onFocusCapture={keepFocus}
        >
          {folders.map((folder, index) => (
            <FolderItem
              key={folder.id}
              source={source}
              folder={folder}
              info={state.model[folder.id]}
              stats={state.folderStats[folder.id]}
              statsLoaded={state.loaded}
              progress={state.downloadProgress[folder.id]}
              devices={state.config.devices}
              active={active && state.online}
              first={index === 0}
            />
          ))}
        </ul>
        {state.loaded && !folders.length && (
          <p class="file-note text-muted">{t('No folders yet.')}</p>
        )}
      </div>
    </section>
  );
}
