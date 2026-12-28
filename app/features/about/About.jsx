import { useEffect, useState } from 'preact/hooks';
import { version as webuiVersion } from '../../../package.json';
import { Dialog } from '../../ui/Dialog.jsx';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { Tabs } from '../../ui/Tabs.jsx';
import { PathsPanel, SoftwarePanel } from './AboutPanels.jsx';

export function About({ api, version, onClose }) {
  const { t } = useLocale();
  const [tab, setTab] = useState('Included Software');
  const [paths, setPaths] = useState({});
  const [error, setError] = useState('');
  const tabItems = ['Included Software', 'Paths'].map((name) => ({
    id: name,
    tabId: 'about-' + name.toLowerCase().replaceAll(' ', '-') + '-tab',
    panelId: 'about-panel',
    label: t(name),
  }));
  useEffect(() => {
    const controller = new AbortController();
    if (window.metadata?.authenticated)
      api
        .get('system/paths', { signal: controller.signal })
        .then(setPaths)
        .catch((error) => {
          if (!controller.signal.aborted) setError(error.message);
        });
    return () => controller.abort();
  }, [api]);
  const panels = {
    'Included Software': <SoftwarePanel />,
    Paths: <PathsPanel paths={paths} />,
  };
  return (
    <Dialog title="About" large status="info" icon="heart" onClose={onClose}>
      <h2 class="text-center">
        <a href="https://syncshell.io" target="_blank" rel="noreferrer">
          Syncshell
        </a>
      </h2>
      <p class="text-center">
        {t('Web UI')} {webuiVersion} ·{' '}
        <a
          href="https://github.com/syncshell/syncshell-webui/blob/main/LICENSE"
          target="_blank"
          rel="noreferrer"
        >
          MPL 2.0
        </a>
        <br />
        {t('An independent project, not part of Syncthing.')}
      </p>
      <p class="text-center">
        Syncthing {version.version || ''} {version.codename || ''}
      </p>
      {version.date && (
        <p class="text-center">
          {t('Build')} {version.date.slice(0, 10)}{' '}
          {Array.isArray(version.tags) ? version.tags.join(', ') : ''}
        </p>
      )}
      {!version.version && (
        <p class="text-center">{t('Log in to see version information.')}</p>
      )}
      <p class="text-center">
        {t('Syncthing is Free and Open Source Software licensed as MPL v2.0.')}{' '}
        <a href="LICENSE.syncthing">MPL 2.0</a> ·{' '}
        <a
          href="https://github.com/syncthing/syncthing/blob/main/AUTHORS"
          target="_blank"
          rel="noreferrer"
        >
          {t('The Syncthing Authors')}
        </a>
      </p>
      <Tabs activeId={tab} items={tabItems} onSelect={setTab} />
      <div
        id="about-panel"
        role="tabpanel"
        aria-labelledby={
          'about-' + tab.toLowerCase().replaceAll(' ', '-') + '-tab'
        }
      >
        {error && (
          <p class="text-danger" role="alert">
            {error}
          </p>
        )}
        {panels[tab]}
      </div>
    </Dialog>
  );
}
