import { useRef, useState } from 'preact/hooks';
import { Dialog } from '../../ui/Dialog.jsx';
import { Icon } from '../../ui/Icon.jsx';
import { Tabs } from '../../ui/Tabs.jsx';
import { DiscardQuestion } from '../../ui/DiscardQuestion.jsx';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { cloneConfig } from '../../core/config/configValues.mjs';
import { EditorField } from '../../ui/EditorField.jsx';
import { ConfirmManagementAction } from '../management/ConfirmManagementAction.jsx';
import { deviceFieldHelp } from './DeviceDefinitionRow.jsx';
import { DeviceSharingFields } from './DeviceSharingFields.jsx';
import { ShareDeviceIdentity } from './ShareDeviceIdentity.jsx';
import {
  deviceEditorFieldState,
  deviceEditorFields,
  deviceShares,
  nearbyDevices,
  reduceDeviceDraft,
  saveDeviceEditor,
} from './device-editor.mjs';

export function DeviceEditor({
  action,
  state,
  api,
  session,
  onClose,
  onSaved,
}) {
  const { t } = useLocale();
  const defaults = !!action.defaults;
  const isNew = action.type === 'add-device';
  const [draft, setDraft] = useState(() => cloneConfig(action.device));
  const [tab, setTab] = useState(
    action.tab === 'sharing' ? 'Sharing' : 'General',
  );
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef();
  // Only what was touched here, so shares added elsewhere stay.
  const [editedShares, setEditedShares] = useState({});
  const [touched, setTouched] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [sharedAtFirst] = useState(
    () =>
      new Set(
        Object.entries(deviceShares(state.config.folders, draft.deviceID))
          .filter(([, share]) => share.selected)
          .map(([id]) => id),
      ),
  );
  const nearby =
    isNew && !action.pending
      ? nearbyDevices(state.discoveryCache, state.config.devices)
      : [];
  const shares = {
    ...deviceShares(state.config.folders, draft.deviceID),
    ...editedShares,
  };
  const tabs = ['General', 'Sharing', 'Advanced'].filter(
    (name) => !defaults || name !== 'Sharing',
  );
  const tabItems = tabs.map((name) => ({
    id: name,
    tabId: 'editor-' + name.toLowerCase().replaceAll(' ', '-') + '-tab',
    panelId: 'editor-panel',
    label: t(name),
    disabled: false,
  }));
  const fields = deviceEditorFields(tab)
    .map((field) => deviceEditorFieldState(field, draft, state.system.myID))
    .filter(
      (field) =>
        !field.hidden &&
        (!defaults || !['id', 'deviceID'].includes(field.path)),
    );
  const title = defaults
    ? 'Edit Device Defaults'
    : (isNew ? 'Add ' : 'Edit ') + 'Device';

  function touch() {
    setTouched(true);
    setError('');
  }

  function updateField(field, value) {
    touch();
    setDraft((previous) =>
      reduceDeviceDraft(previous, { type: field.action, value }),
    );
  }

  function updateShare(id, property, value) {
    touch();
    setEditedShares((previous) => ({
      ...previous,
      [id]: { ...shares[id], ...previous[id], [property]: value },
    }));
  }

  function selectAllFolders(selected, ids) {
    touch();
    setEditedShares((previous) => ({
      ...previous,
      ...Object.fromEntries(
        ids.map((id) => [id, { ...shares[id], ...previous[id], selected }]),
      ),
    }));
  }

  async function save() {
    if (!form.current.reportValidity()) return;
    setBusy(true);
    setError('');
    try {
      await saveDeviceEditor({
        session,
        api,
        state,
        original: action.device,
        draft,
        isNew,
        shares,
        defaults,
      });
      onSaved?.(cloneConfig(draft), []);
      onClose();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    if (busy) return;
    if (touched) setDiscard(true);
    else onClose();
  }

  const footer = (
    <>
      {!defaults && !isNew && draft.deviceID !== state.system.myID && (
        <button
          class="btn btn-warning btn-sm pull-left"
          disabled={busy}
          onClick={() => setRemoving(true)}
        >
          {t('Remove')}
        </button>
      )}
      <button class="btn btn-primary btn-sm" disabled={busy} onClick={save}>
        <Icon name="check" />
        &nbsp;{t('Save')}
      </button>
      <button class="btn btn-default btn-sm" disabled={busy} onClick={cancel}>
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
        onClose={cancel}
        onCancel={cancel}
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
          <datalist id="editor-groups">
            {[
              ...new Set(
                state.config.devices
                  .map((device) => device.group)
                  .filter(Boolean),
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
            {tab === 'Sharing' ? (
              <DeviceSharingFields
                device={draft}
                sharedAtFirst={sharedAtFirst}
                folders={state.config.folders}
                pendingFolders={state.pendingFolders}
                completion={state.completion}
                shares={shares}
                onSelectAll={selectAllFolders}
                onChange={updateShare}
              />
            ) : (
              <>
                {tab === 'General' && !defaults && (
                  <ShareDeviceIdentity device={draft} api={api} withCode />
                )}
                {fields.map((field) => (
                  <div class="form-group" key={field.path}>
                    <EditorField
                      field={field}
                      draft={draft}
                      help={deviceFieldHelp[field.label]}
                      hasError={Boolean(error)}
                      isNew={isNew}
                      isOffered={!!action.pending}
                      defaults={defaults}
                      onChange={(value) => updateField(field, value)}
                    />
                    {field.path === 'deviceID' && nearby.length > 0 && (
                      <div class="help-block">
                        {t('Nearby devices')}:{' '}
                        {nearby.map(({ id, addresses }) => (
                          <button
                            key={id}
                            type="button"
                            class="btn btn-link nearby-device"
                            title={addresses.join(', ')}
                            onClick={() => updateField(field, id)}
                          >
                            {id}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </form>
      </Dialog>
      {discard && (
        <DiscardQuestion
          onDiscard={onClose}
          onClose={() => setDiscard(false)}
        />
      )}
      {removing && (
        <ConfirmManagementAction
          action={{ type: 'remove-device', device: draft }}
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
