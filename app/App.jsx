import { desktopActions } from '../client/desktop.mjs';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { createSyncthingApi } from './core/http/syncthingApi.mjs';
import { runReportedSessionAction } from './core/session/createSession.mjs';
import { dataMoves } from './core/session/connectionState.mjs';
import { useSyncthingSession } from './core/session/useSyncthingSession.mjs';
import {
  directionOf,
  loadCatalog,
  resolveLocale,
  translator,
} from './core/locale/translate.mjs';
import { groupAndSortItems } from '../client/grouping.mjs';
import { deviceName } from './features/devices/device-status.mjs';
import { UsageReport } from './features/reports/UsageReport.jsx';
import { needsUsageConsent } from './features/reports/reports.mjs';
import { prepareFolderEditorAction } from './features/folders/folder-editor.mjs';
import { prepareDeviceEditorAction } from './features/devices/device-editor.mjs';
import { notices } from './features/notifications/notices.mjs';
import { FolderCard } from './features/folders/FolderCard.jsx';
import { localTotal } from './features/folders/folder-status.mjs';
import { DeviceCard } from './features/devices/DeviceCard.jsx';
import { FileTree } from './features/files/FileTree.jsx';
import { Login } from './features/authentication/Login.jsx';
import { Notifications } from './features/notifications/Notifications.jsx';
import { DialogHost } from './shell/DialogHost.jsx';
import { Conflicts } from './features/conflicts/Conflicts.jsx';
import { useConflictCounts } from './features/conflicts/useConflictCounts.mjs';
import { LocaleContext } from './core/locale/LocaleContext.jsx';
import { Icon } from './ui/Icon.jsx';
import { DashboardTabs } from './shell/DashboardTabs.jsx';
import { MainNavigation } from './shell/MainNavigation.jsx';
import { showTabIcon, tabState } from './shell/tabIcon.mjs';
const desktop = desktopActions();

export function App() {
  const [api] = useState(() => createSyncthingApi());
  const authenticated = Boolean(window.metadata?.authenticated);
  const [state, session] = useSyncthingSession(api, {
    active: authenticated,
    onAuthExpired: () => location.reload(),
  });
  const conflicts = useConflictCounts(api, state);
  const [locale, setLocale] = useState({ t: translator({}), locale: 'en' });
  const [activeTab, setActiveTab] = useState('files');
  const [action, setAction] = useState(null);
  const [askUsage, setAskUsage] = useState(false);
  const [usesMetricRates, setUsesMetricRates] = useState(false);
  const self = state.config.devices.find(
    (device) => device.deviceID === state.system.myID,
  );
  const others = state.config.devices.filter(
    (device) => device.deviceID !== state.system.myID,
  );
  const folderGroups = groupAndSortItems(state.config.folders, 'label', 'id');
  const deviceGroups = groupAndSortItems(others, 'name', 'deviceID');
  const cards = notices(state);
  const name = deviceName(self) || 'Syncthing';
  const { t } = locale;
  function toggleUnits() {
    setUsesMetricRates((value) => {
      try {
        localStorage.setItem('metricRates', String(!value));
      } catch {
        // Storage can be unavailable in restricted browser contexts.
      }
      return !value;
    });
  }
  const openAction = useCallback(
    async (next) => {
      try {
        if (next.type === 'add-device') {
          next = await prepareDeviceEditorAction(api, next);
        }
        if (next.type === 'add-folder') {
          next = await prepareFolderEditorAction(api, state, next);
        }
        if (next.type === 'changes')
          session.refreshGlobalChanges().catch(session.reportError);
        setAction(next);
      } catch (error) {
        session.reportError(error);
      }
    },
    [api, session, state],
  );
  const openedReady = useRef(false);
  useEffect(() => {
    if (!state.ready || openedReady.current) return;
    openedReady.current = true;
    setAskUsage(needsUsageConsent(state));
  }, [state]);
  useEffect(() => {
    if (!state.ready) return;
    const launch = desktop?.takeLaunchAction?.();
    if (launch?.type !== 'edit-device') return;
    const device = state.config.devices.find(
      (candidate) => candidate.deviceID === launch.device,
    );
    if (device) openAction({ type: 'edit-device', device });
  }, [openAction, state.ready, state.config.devices]);
  const applyLocale = useCallback(async (requested, persist = false) => {
    const loaded = await loadCatalog({ locale: requested });
    setLocale(loaded);
    document.documentElement.lang = loaded.locale;
    document.documentElement.dir = directionOf(loaded.locale);
    if (persist) {
      try {
        localStorage.setItem('SYN_LANG', loaded.locale);
      } catch {
        // Storage can be unavailable in restricted browser contexts.
      }
    }
  }, []);
  const changeLocale = useCallback(
    (requested) => {
      applyLocale(requested, true).catch((error) => session.reportError(error));
    },
    [applyLocale, session],
  );
  useEffect(() => {
    const query = new URLSearchParams(location.search).get('lang');
    let saved = '';
    try {
      saved = localStorage.getItem('SYN_LANG') || '';
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
    const languages =
      navigator.languages && navigator.languages.length
        ? navigator.languages
        : [navigator.language];
    const requested = resolveLocale({
      search: location.search,
      saved,
      languages,
    });
    applyLocale(requested, Boolean(query)).catch((error) =>
      session.reportError(error),
    );
    try {
      setUsesMetricRates(localStorage.getItem('metricRates') === 'true');
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }, [applyLocale, session]);
  const icon = tabState(state, cards);
  useEffect(() => showTabIcon(icon), [icon]);
  useEffect(() => {
    document.title = name + ' | Syncshell';
  }, [name]);
  return (
    <LocaleContext.Provider value={{ ...locale, changeLocale }}>
      <MainNavigation
        api={api}
        authenticated={authenticated}
        config={state.config}
        loaded={state.loaded}
        moving={state.online && dataMoves(state)}
        name={name}
        onAction={openAction}
        self={self}
        total={localTotal(state.config.folders, state.model)}
        upgradeInfo={state.upgradeInfo}
        uptime={state.online ? state.system.uptime : 0}
      />
      <main class="container content">
        {!authenticated ? (
          <Login api={api} />
        ) : (
          <>
            {state.error &&
              !['restart', 'shutdown', 'upgrade'].includes(action?.type) && (
                <div class="alert alert-danger" role="alert">
                  <button
                    class="close"
                    aria-label={t('Close')}
                    onClick={session.clearError}
                  >
                    <Icon name="x" />
                  </button>
                  {state.online || !state.loaded
                    ? state.error.message
                    : t(
                        'No connection to Syncthing. This is the last known state; trying again.',
                      )}
                </div>
              )}
            {!state.configInSync && (
              <div class="alert alert-warning">
                {t('Restart Needed')}{' '}
                <button
                  class="btn btn-default btn-sm"
                  onClick={() => openAction({ type: 'restart' })}
                >
                  {t('Restart')}
                </button>
              </div>
            )}
            {!state.ready && <p role="status">{t('Loading data...')}</p>}
            <div class="dashboard">
              <DashboardTabs
                activeTab={activeTab}
                conflicts={Object.values(conflicts).reduce((a, b) => a + b, 0)}
                onSelect={setActiveTab}
              />
              <div class="tab-content">
                <div
                  id="dashboard-files"
                  class={`tab-pane dashboard-primary ${activeTab === 'files' ? 'active' : ''}`}
                  role="tabpanel"
                  aria-labelledby="files-tab"
                >
                  <FileTree
                    api={api}
                    state={state}
                    active={activeTab === 'files'}
                    onAction={openAction}
                  />
                  <section
                    class="dashboard-folders"
                    aria-labelledby="folder-list"
                  >
                    <h3 id="folder-list">
                      {t('Folders')}
                      {state.config.folders.length > 1
                        ? ' (' + state.config.folders.length + ')'
                        : ''}
                    </h3>
                    {folderGroups.map(([group, folders]) => (
                      <div key={group}>
                        {group && (
                          <h4 class="folder-text" title={group}>
                            {group}
                            {folders.length > 1
                              ? ' (' + folders.length + ')'
                              : ''}
                          </h4>
                        )}
                        <div class="panel-group">
                          {folders.map((folder) => (
                            <FolderCard
                              key={folder.id}
                              api={api}
                              session={session}
                              state={state}
                              folder={folder}
                              progress={state.scanProgress[folder.id]}
                              info={state.model[folder.id]}
                              conflicts={conflicts[folder.id]}
                              stats={state.folderStats[folder.id]}
                              rescan={() => session.rescan(folder.id)}
                              onAction={openAction}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                    <div class="action-row">
                      {state.config.folders.some(
                        (folder) => !folder.paused,
                      ) && (
                        <button
                          class="btn btn-sm btn-default"
                          onClick={() =>
                            runReportedSessionAction(
                              () =>
                                session.setPaused('folders', undefined, true),
                              session.reportError,
                            )
                          }
                        >
                          <Icon name="pause" /> {t('Pause All')}
                        </button>
                      )}
                      {state.config.folders.some((folder) => folder.paused) && (
                        <button
                          class="btn btn-sm btn-default"
                          onClick={() =>
                            runReportedSessionAction(
                              () =>
                                session.setPaused('folders', undefined, false),
                              session.reportError,
                            )
                          }
                        >
                          <Icon name="play" /> {t('Resume All')}
                        </button>
                      )}
                      {state.config.folders.length > 0 && (
                        <button
                          class="btn btn-sm btn-default"
                          onClick={() =>
                            runReportedSessionAction(
                              () => session.rescan(),
                              session.reportError,
                            )
                          }
                        >
                          <Icon name="refresh" /> {t('Rescan All')}
                        </button>
                      )}
                      <button
                        class="btn btn-sm btn-default"
                        disabled={!state.loaded}
                        onClick={() => openAction({ type: 'add-folder' })}
                      >
                        <Icon name="plus" /> {t('Add Folder')}
                      </button>
                    </div>
                  </section>
                </div>
                <div
                  id="dashboard-devices"
                  class={`tab-pane ${activeTab === 'devices' ? 'active' : ''}`}
                  role="tabpanel"
                  aria-labelledby="devices-tab"
                >
                  <section class="dashboard-devices" aria-label={t('Devices')}>
                    <h3>{t('Devices')}</h3>
                    {self && (
                      <DeviceCard
                        device={self}
                        state={state}
                        session={session}
                        isLocalDevice
                        usesMetricRates={usesMetricRates}
                        toggleUnits={toggleUnits}
                        onAction={openAction}
                      />
                    )}
                    <div class="dashboard-remotes">
                      {deviceGroups.map(([group, devices]) => (
                        <div key={group}>
                          {group && (
                            <h4>
                              {group}
                              {devices.length > 1
                                ? ' (' + devices.length + ')'
                                : ''}
                            </h4>
                          )}
                          <div class="panel-group">
                            {devices.map((device) => (
                              <DeviceCard
                                key={device.deviceID}
                                device={device}
                                state={state}
                                session={session}
                                usesMetricRates={usesMetricRates}
                                toggleUnits={toggleUnits}
                                onAction={openAction}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                      <div class="action-row">
                        {others.some((device) => !device.paused) && (
                          <button
                            class="btn btn-sm btn-default"
                            onClick={() =>
                              runReportedSessionAction(
                                () =>
                                  session.setPaused('devices', undefined, true),
                                session.reportError,
                              )
                            }
                          >
                            {t('Pause All')}
                          </button>
                        )}
                        {others.some((device) => device.paused) && (
                          <button
                            class="btn btn-sm btn-default"
                            onClick={() =>
                              runReportedSessionAction(
                                () =>
                                  session.setPaused(
                                    'devices',
                                    undefined,
                                    false,
                                  ),
                                session.reportError,
                              )
                            }
                          >
                            {t('Resume All')}
                          </button>
                        )}
                        <button
                          class="btn btn-sm btn-default"
                          disabled={!state.loaded}
                          onClick={() => openAction({ type: 'add-device' })}
                        >
                          {t('Add Remote Device')}
                        </button>
                      </div>
                    </div>
                  </section>
                </div>
                <section
                  id="dashboard-notifications"
                  class={`tab-pane notifications ${activeTab === 'notifications' ? 'active' : ''}`}
                  role="tabpanel"
                  aria-labelledby="notifications-tab"
                >
                  <Notifications
                    cards={cards}
                    session={session}
                    onAction={openAction}
                  />
                </section>
                <section
                  id="dashboard-conflicts"
                  class={`tab-pane ${activeTab === 'conflicts' ? 'active' : ''}`}
                  role="tabpanel"
                  aria-labelledby="conflicts-tab"
                >
                  <Conflicts
                    api={api}
                    hostActions={desktop || window.syncshellHostActions || null}
                    device={state.system.myID}
                    folders={state.config.folders}
                    ready={state.ready}
                    active={activeTab === 'conflicts'}
                  />
                </section>
              </div>
            </div>
          </>
        )}
      </main>
      {action && (
        <DialogHost
          key={
            action.type + (action.device?.deviceID || action.folder?.id || '')
          }
          action={action}
          state={state}
          api={api}
          session={session}
          onClose={() => setAction(null)}
        />
      )}
      {askUsage && (
        <UsageReport
          api={api}
          session={session}
          state={state}
          consent
          onClose={() => setAskUsage(false)}
        />
      )}
    </LocaleContext.Provider>
  );
}
