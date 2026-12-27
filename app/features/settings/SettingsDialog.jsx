import { useEffect, useRef, useState } from 'preact/hooks';
import {
  cloneConfig,
  requireNumbers,
  setValue,
} from '../../core/config/configValues.mjs';
import { settingsTabs, settingsFields, upgradeMode } from './settings.mjs';
import { buildAdvancedConfigSections } from './advancedConfigFields.mjs';
import { loadSettingsOptions } from './loadSettingsOptions.mjs';
import { prepareSettingsForSave } from './prepareSettingsForSave.mjs';
import { Dialog } from '../../ui/Dialog.jsx';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { Tabs } from '../../ui/Tabs.jsx';
import { DeviceEditor } from '../devices/DeviceEditor.jsx';
import { FolderEditor } from '../folders/FolderEditor.jsx';
import { UsageReport } from '../reports/UsageReport.jsx';
import {
  IgnoredDevicesSettings,
  IgnoredFoldersSettings,
} from './IgnoredSettings.jsx';
import { GeneralSettings } from './GeneralSettings.jsx';
import { ConnectionSettings, GuiSettings } from './StandardSettings.jsx';
import { AdvancedConfigFields } from './AdvancedConfigFields.jsx';

export function SettingsDialog({
  state,
  api,
  session,
  onClose,
  advanced = false,
}) {
  const { t } = useLocale();
  const form = useRef();
  const [initial] = useState(() => cloneConfig(state.config));
  // An emptied number would turn its field into a text field.
  const [advancedSections] = useState(() =>
    advanced ? buildAdvancedConfigSections(initial) : [],
  );
  const [draft, setDraft] = useState(() => cloneConfig(initial));
  const [mode, setMode] = useState(upgradeMode(initial));
  const [tab, setTab] = useState('General');
  const [options, setOptions] = useState({ themes: [], upgrade: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [nested, setNested] = useState(null);
  const [report, setReport] = useState(null);
  const [discard, setDiscard] = useState(false);
  const NestedEditor = nested?.folder ? FolderEditor : DeviceEditor;
  const fields = settingsFields(tab, draft, state.system.myID, options.themes);
  const tabItems = settingsTabs.map((name) => ({
    id: name,
    tabId: 'settings-' + name.toLowerCase().replaceAll(' ', '-') + '-tab',
    panelId: 'settings-panel',
    label: t(name),
  }));
  useEffect(() => {
    const controller = new AbortController();
    loadSettingsOptions(api, controller.signal).then((value) => {
      if (!controller.signal.aborted) setOptions(value);
    });
    return () => controller.abort();
  }, [api]);
  function update(path, value) {
    setDraft((previous) => setValue(previous, path, value));
  }
  async function save() {
    if (!form.current.reportValidity()) return;
    setBusy(true);
    setError('');
    try {
      if (advanced)
        requireNumbers(
          draft,
          advancedSections.flatMap(({ fields }) => fields),
        );
      const config = advanced
        ? cloneConfig(draft)
        : prepareSettingsForSave(
            draft,
            mode,
            state.system,
            state.version,
            !!options.upgrade,
          );
      await session.saveConfig(initial, config);
      onClose();
      if (initial.gui.theme !== config.gui.theme) location.reload();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  function close() {
    if (busy) return;
    if (
      JSON.stringify(draft) !== JSON.stringify(initial) ||
      mode !== upgradeMode(initial)
    )
      setDiscard(true);
    else onClose();
  }
  async function defaults(kind) {
    try {
      setNested({
        type: 'edit-' + kind,
        defaults: true,
        [kind]: await api.get('config/defaults/' + kind),
      });
    } catch (error) {
      setError(error.message);
    }
  }
  async function generateKey() {
    try {
      update(
        'gui.apiKey',
        (await api.get('svc/random/string', { query: { length: 32 } })).random,
      );
    } catch (error) {
      setError(error.message);
    }
  }
  function preview() {
    setReport(true);
  }
  function standardPanel() {
    switch (tab) {
      case 'Ignored Devices':
        return <IgnoredDevicesSettings config={draft} onChange={setDraft} />;
      case 'Ignored Folders':
        return <IgnoredFoldersSettings config={draft} onChange={setDraft} />;
      case 'General':
        return (
          <GeneralSettings
            describedBy={error ? 'settings-error' : undefined}
            draft={draft}
            fields={fields}
            mode={mode}
            options={options}
            system={state.system}
            version={state.version}
            onDefaults={defaults}
            onGenerateKey={generateKey}
            onMode={setMode}
            onPreview={preview}
            onUpdate={update}
          />
        );
      case 'GUI':
        return (
          <GuiSettings
            addressOverridden={state.system.guiAddressOverridden}
            describedBy={error ? 'settings-error' : undefined}
            draft={draft}
            fields={fields}
            onUpdate={update}
          />
        );
      case 'Connections':
        return (
          <ConnectionSettings
            describedBy={error ? 'settings-error' : undefined}
            draft={draft}
            fields={fields}
            onUpdate={update}
          />
        );
      default:
        throw new Error(`Unknown settings tab: ${tab}`);
    }
  }
  return (
    <>
      <Dialog
        title={advanced ? 'Advanced Configuration' : 'Settings'}
        status={advanced ? 'danger' : 'default'}
        icon="settings"
        large
        onClose={onClose}
        onCancel={close}
        footer={
          <>
            <button
              class="btn btn-primary btn-sm"
              disabled={busy}
              onClick={save}
            >
              {t('Save')}
            </button>
            <button
              class="btn btn-default btn-sm"
              disabled={busy}
              onClick={close}
            >
              {t('Close')}
            </button>
          </>
        }
      >
        <form
          ref={form}
          aria-describedby={error ? 'settings-error' : undefined}
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          {error && (
            <p id="settings-error" class="text-danger" role="alert">
              {t(error)}
            </p>
          )}
          <fieldset disabled={busy}>
            {advanced ? (
              <>
                <p class="text-danger">
                  <strong>{t('Be careful!')}</strong>{' '}
                  {t(
                    'Incorrect configuration may damage your folder contents and render Syncthing inoperable.',
                  )}
                </p>
                {advancedSections.map((section) => (
                  <details key={section.path} class="panel panel-default">
                    <summary class="panel-heading">{t(section.label)}</summary>
                    <div class="panel-body">
                      <AdvancedConfigFields
                        describedBy={error ? 'settings-error' : undefined}
                        draft={draft}
                        fields={section.fields}
                        onChange={update}
                      />
                    </div>
                  </details>
                ))}
              </>
            ) : (
              <>
                <Tabs activeId={tab} items={tabItems} onSelect={setTab} />
                <div
                  id="settings-panel"
                  role="tabpanel"
                  aria-labelledby={
                    'settings-' +
                    tab.toLowerCase().replaceAll(' ', '-') +
                    '-tab'
                  }
                >
                  {standardPanel()}
                </div>
              </>
            )}
          </fieldset>
        </form>
      </Dialog>
      {nested && (
        <NestedEditor
          action={nested}
          state={state}
          api={api}
          session={session}
          onSaved={(value, lines) => {
            setDraft((previous) => {
              const next = setValue(
                previous,
                'defaults.' + (nested.folder ? 'folder' : 'device'),
                value,
              );
              if (nested.folder) next.defaults.ignores.lines = lines;
              return next;
            });
          }}
          onClose={() => setNested(null)}
        />
      )}
      {report && (
        <UsageReport
          api={api}
          session={session}
          state={state}
          onClose={() => setReport(null)}
        />
      )}
      {discard && (
        <Dialog
          title="Discard Changes"
          onClose={() => setDiscard(false)}
          footer={
            <>
              <button class="btn btn-warning" onClick={onClose}>
                {t('Discard Changes')}
              </button>
              <button class="btn btn-default" onClick={() => setDiscard(false)}>
                {t('Cancel')}
              </button>
            </>
          }
        >
          <p>{t('Discard unsaved changes?')}</p>
        </Dialog>
      )}
    </>
  );
}
