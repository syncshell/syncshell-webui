import { useEffect, useRef, useState } from 'preact/hooks';
import { Dialog } from '../../ui/Dialog.jsx';
import { Icon } from '../../ui/Icon.jsx';
import { Tabs } from '../../ui/Tabs.jsx';
import { DiscardQuestion } from '../../ui/DiscardQuestion.jsx';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { cloneConfig } from '../../core/config/configValues.mjs';
import { EditorField } from '../../ui/EditorField.jsx';
import { ConfirmManagementAction } from '../management/ConfirmManagementAction.jsx';
import { folderFieldHelp } from './FolderDefinitionRow.jsx';
import {
  folderEditorFieldState,
  folderEditorFields,
  folderPath,
  newFolderSavePhases,
  overlappingPath,
  reduceNewFolderSavePhase,
  reduceFolderDraft,
  saveFolderEditor,
} from './folder-editor.mjs';
import { FolderExtendedAttributes } from './FolderExtendedAttributes.jsx';
import { FolderIgnorePatterns } from './FolderIgnorePatterns.jsx';
import { FolderSharingFields } from './FolderSharingFields.jsx';
import { FolderVersioningFields } from './FolderVersioningFields.jsx';
import { ignoreLines } from './folderIgnorePatterns.mjs';

export function FolderEditor({
  action,
  state,
  api,
  session,
  onClose,
  onSaved,
}) {
  const { t } = useLocale();
  const defaults = !!action.defaults;
  const isNew = action.type === 'add-folder';
  const [draft, setDraft] = useState(() => cloneConfig(action.folder));
  // A shared offer opens with its device already added, so that is an edit.
  const [original] = useState(
    () =>
      (!defaults &&
        state.config.folders.find((folder) => folder.id === draft.id)) ||
      action.folder,
  );
  const [tab, setTab] = useState(
    action.tab === 'sharing'
      ? 'Sharing'
      : action.tab === 'ignores'
        ? 'Ignore Patterns'
        : 'General',
  );
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [addIgnores, setAddIgnores] = useState(false);
  const autoPath = useRef(true);
  const [directories, setDirectories] = useState([]);
  const [savePhase, setSavePhase] = useState(newFolderSavePhases.editing);
  const [ignores, setIgnores] = useState('');
  const originalIgnores = useRef([]);
  const proposedDefaults = useRef(false);
  const [loadedIgnores, setLoadedIgnores] = useState(false);
  const saved = useRef(false);
  const [touched, setTouched] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [sharedAtFirst] = useState(
    () => new Set((original.devices || []).map(({ deviceID }) => deviceID)),
  );
  const form = useRef();
  const initialSetup = useRef({
    api,
    defaults,
    isNew,
    folderId: draft.id,
    folderType: draft.type,
    defaultPath: state.config.defaults.folder.path,
    defaultIgnores: state.config.defaults.ignores.lines,
    pathSeparator: state.system.pathSeparator,
  });
  const savingAddedIgnores = savePhase !== newFolderSavePhases.editing;
  const addedIgnoresReady = savePhase === newFolderSavePhases.editingIgnores;
  const [passwords, setPasswords] = useState(() =>
    Object.fromEntries(
      (draft.devices || []).map((member) => [
        member.deviceID,
        member.encryptionPassword || '',
      ]),
    ),
  );
  const tabs = [
    'General',
    'Sharing',
    'File Versioning',
    'Ignore Patterns',
    'Advanced',
  ];
  const tabItems = tabs.map((name) => ({
    id: name,
    tabId: 'editor-' + name.toLowerCase().replaceAll(' ', '-') + '-tab',
    panelId: 'editor-panel',
    label: t(name),
    disabled: tabDisabled(name),
  }));
  const fields = folderEditorFields(tab)
    .map((field) => folderEditorFieldState(field, draft, { isNew, defaults }))
    .filter(
      (field) =>
        !field.hidden &&
        (!defaults || !['id', 'deviceID'].includes(field.path)),
    );
  const title = defaults
    ? 'Edit Folder Defaults'
    : (isNew ? 'Add ' : 'Edit ') + 'Folder';
  const overlap = overlappingPath(draft, state.config, state.system);
  useEffect(() => {
    if ((!isNew && !defaults) || !draft.path) return;
    const controller = new AbortController();
    api
      .get('system/browse', {
        query: { current: draft.path },
        signal: controller.signal,
      })
      .then(setDirectories)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [api, isNew, defaults, draft.path]);
  useEffect(() => {
    const setup = initialSetup.current;
    if (setup.isNew && setup.defaultPath)
      setDraft((previous) => ({
        ...previous,
        path: folderPath(
          setup.defaultPath,
          previous.label || previous.id,
          setup.pathSeparator,
        ),
      }));
    if (setup.defaults) {
      originalIgnores.current = setup.defaultIgnores;
      setIgnores(originalIgnores.current.join('\n'));
      setLoadedIgnores(true);
      return;
    }
    if (!setup.isNew && setup.folderType !== 'receiveencrypted') {
      setup.api
        .get('db/ignores', { query: { folder: setup.folderId } })
        .then((data) => {
          originalIgnores.current = data.ignore || [];
          setIgnores(originalIgnores.current.join('\n'));
          setLoadedIgnores(true);
          if (data.error) setError(data.error);
        })
        .catch((error) => setError(error.message));
    }
  }, []);
  function tabDisabled(name) {
    return (
      (savingAddedIgnores && name !== 'Ignore Patterns') ||
      (draft.type === 'receiveencrypted' && name === 'Ignore Patterns')
    );
  }
  function touch() {
    setTouched(true);
    setError('');
  }
  function updateField(field, value) {
    touch();
    if (field.path === 'path') autoPath.current = false;
    setDraft((previous) =>
      reduceFolderDraft(
        previous,
        { type: field.action, value },
        {
          isNew,
          defaults,
          autoPath: autoPath.current,
          config: state.config,
          system: state.system,
        },
      ),
    );
  }
  function dispatchFolder(action) {
    touch();
    setDraft((previous) =>
      reduceFolderDraft(previous, action, {
        isNew,
        defaults,
        autoPath: autoPath.current,
        config: state.config,
        system: state.system,
      }),
    );
  }
  async function loadAddedIgnores() {
    setSavePhase((phase) =>
      reduceNewFolderSavePhase(phase, 'start-ignore-load'),
    );
    setLoadedIgnores(false);
    setBusy(true);
    setError('');
    try {
      const data = await api.get('db/ignores', {
        query: { folder: draft.id },
      });
      const useDefaults = !data.ignore?.length && !data.error;
      proposedDefaults.current = useDefaults;
      originalIgnores.current = useDefaults
        ? state.config.defaults?.ignores?.lines || []
        : data.ignore || [];
      setIgnores(originalIgnores.current.join('\n'));
      setLoadedIgnores(true);
      setSavePhase((phase) =>
        reduceNewFolderSavePhase(phase, 'ignore-load-succeeded'),
      );
      if (data.error) setError(data.error);
    } catch (error) {
      setSavePhase((phase) =>
        reduceNewFolderSavePhase(phase, 'ignore-load-failed'),
      );
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  function sharePassword(id, value) {
    touch();
    setPasswords((previous) => ({ ...previous, [id]: value }));
    setDraft((previous) => ({
      ...previous,
      devices: previous.devices.map((member) =>
        member.deviceID === id
          ? { ...member, encryptionPassword: value }
          : member,
      ),
    }));
  }
  // A device that comes back keeps what is known of it, like its introducer.
  const memberOf = (id) => ({
    ...(original.devices || []).find(({ deviceID }) => deviceID === id),
    deviceID: id,
    encryptionPassword: passwords[id] || '',
  });
  function selectFolderDevices(selected, ids) {
    touch();
    setDraft((previous) => {
      const others = previous.devices.filter(
        ({ deviceID }) => !ids.includes(deviceID),
      );
      return {
        ...previous,
        devices: selected ? [...others, ...ids.map(memberOf)] : others,
      };
    });
  }
  const shareDevice = (id, selected) => selectFolderDevices(selected, [id]);
  function saveDraft(options = {}) {
    const request = {
      session,
      api,
      state,
      original,
      draft,
      isNew,
      ...options,
    };
    return saveFolderEditor(request);
  }
  async function save() {
    if (!form.current.reportValidity()) return;
    setBusy(true);
    setError('');
    try {
      if (defaults) {
        await saveDraft({
          defaults,
          ignores: ignoreLines(ignores),
        });
      } else if (savingAddedIgnores) {
        if (!addedIgnoresReady) return;
        await api.post('db/ignores', {
          body: { ignore: ignoreLines(ignores) },
          query: { folder: draft.id },
        });
        await session.setPaused('folders', draft.id, !!draft.paused);
      } else if (isNew && addIgnores && draft.type !== 'receiveencrypted') {
        await saveDraft({
          draft: { ...cloneConfig(draft), paused: true },
        });
        setTab('Ignore Patterns');
        await loadAddedIgnores();
        return;
      } else {
        if (loadedIgnores && ignores !== originalIgnores.current.join('\n'))
          await api.post('db/ignores', {
            body: { ignore: ignoreLines(ignores) },
            query: { folder: draft.id },
          });
        await saveDraft();
      }
      saved.current = true;
      onSaved?.(cloneConfig(draft), ignoreLines(ignores));
      onClose();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function cancel(discarded = false) {
    if (busy) return;
    if (touched && !addedIgnoresReady && discarded !== true) {
      setDiscard(true);
      return;
    }
    if (!saved.current && addedIgnoresReady) {
      saved.current = true;
      try {
        // Patterns that came into the file meanwhile must stay.
        const query = { folder: draft.id };
        if (proposedDefaults.current && originalIgnores.current.length) {
          const now = await api.get('db/ignores', { query });
          if (!now.ignore?.length && !now.error)
            await api.post('db/ignores', {
              body: { ignore: originalIgnores.current },
              query,
            });
        }
        await session.setPaused('folders', draft.id, !!draft.paused);
      } catch (error) {
        session.reportError(error);
      }
    }
    onClose();
  }
  function fieldPanel() {
    return (
      <>
        {fields.map((field) => (
          <div class="form-group" key={field.path}>
            <EditorField
              field={field}
              draft={draft}
              help={folderFieldHelp[field.label]}
              hasError={Boolean(error)}
              isNew={isNew}
              isOffered={!!action.pending}
              defaults={defaults}
              onChange={(value) => updateField(field, value)}
            />
            {field.path === 'path' && overlap && (
              <p class="text-warning">
                {t(
                  overlap.type === 'subdirectory'
                    ? 'Warning, this path is a subdirectory of an existing folder "{%otherFolder%}".'
                    : 'Warning, this path is a parent directory of an existing folder "{%otherFolder%}".',
                  { otherFolder: overlap.folder.label || overlap.folder.id },
                )}
              </p>
            )}
          </div>
        ))}
        {tab === 'File Versioning' && (
          <FolderVersioningFields
            draft={draft}
            dispatch={dispatchFolder}
            version={state.version.version}
          />
        )}
        {tab === 'Advanced' && (draft.syncXattrs || draft.sendXattrs) && (
          <FolderExtendedAttributes draft={draft} dispatch={dispatchFolder} />
        )}
      </>
    );
  }
  function editorPanel() {
    switch (tab) {
      case 'Sharing':
        return (
          <FolderSharingFields
            folder={draft}
            sharedAtFirst={sharedAtFirst}
            devices={state.config.devices}
            localDeviceID={state.system.myID}
            pendingFolders={state.pendingFolders}
            completion={state.completion}
            passwords={passwords}
            onSelectAll={selectFolderDevices}
            onSelected={shareDevice}
            onPassword={sharePassword}
          />
        );
      case 'Ignore Patterns':
        return (
          <FolderIgnorePatterns
            folder={draft}
            file={
              !defaults &&
              folderPath(draft.path, '.stignore', state.system.pathSeparator)
            }
            isNew={isNew}
            savingAddedIgnores={savingAddedIgnores}
            addedIgnoresReady={addedIgnoresReady}
            busy={busy}
            addIgnores={addIgnores}
            ignores={ignores}
            loadedIgnores={loadedIgnores}
            onRetry={loadAddedIgnores}
            onToggleAdd={setAddIgnores}
            onInput={(text) => {
              touch();
              setIgnores(text);
            }}
          />
        );
      case 'General':
      case 'File Versioning':
      case 'Advanced':
        return fieldPanel();
      default:
        throw new Error(`Unknown folder editor tab: ${tab}`);
    }
  }
  const footer = (
    <>
      {!defaults && !isNew && savePhase === newFolderSavePhases.editing && (
        <button
          class="btn btn-warning btn-sm pull-left"
          disabled={busy}
          onClick={() => setRemoving(true)}
        >
          {t('Remove')}
        </button>
      )}
      <button
        class="btn btn-primary btn-sm"
        disabled={busy || (savingAddedIgnores && !addedIgnoresReady)}
        onClick={save}
      >
        <Icon name="check" />
        &nbsp;{t('Save')}
      </button>
      <button
        class="btn btn-default btn-sm"
        disabled={busy}
        onClick={() => cancel()}
      >
        <Icon name="x" />
        &nbsp;{t('Cancel')}
      </button>
    </>
  );
  return (
    <>
      <Dialog
        title={title}
        large
        icon="settings"
        footer={footer}
        onClose={() => cancel()}
        onCancel={() => cancel()}
      >
        <form
          ref={form}
          aria-describedby={error ? 'editor-error' : undefined}
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <Tabs activeId={tab} items={tabItems} onSelect={setTab} />
          {error && (
            <p id="editor-error" class="text-danger" role="alert">
              {t(error)}
            </p>
          )}
          <datalist id="directory-list">
            {directories.map((directory) => (
              <option key={directory} value={directory} />
            ))}
          </datalist>
          <datalist id="editor-groups">
            {[
              ...new Set(
                state.config.folders.map((item) => item.group).filter(Boolean),
              ),
            ].map((group) => (
              <option key={group} value={group} />
            ))}
          </datalist>
          <div
            id="editor-panel"
            class="tab-content"
            role="tabpanel"
            aria-labelledby={
              'editor-' + tab.toLowerCase().replaceAll(' ', '-') + '-tab'
            }
          >
            {editorPanel()}
          </div>
        </form>
      </Dialog>
      {discard && (
        <DiscardQuestion
          onDiscard={() => cancel(true)}
          onClose={() => setDiscard(false)}
        />
      )}
      {removing && (
        <ConfirmManagementAction
          action={{ type: 'remove-folder', folder: draft }}
          api={api}
          session={session}
          devices={state.config.devices}
          onClose={() => setRemoving(false)}
          onDone={onClose}
        />
      )}
    </>
  );
}
