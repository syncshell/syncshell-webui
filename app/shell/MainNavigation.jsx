import syncshellMark from '../../assets/status-default.svg?url';
import { Icon } from '../ui/Icon.jsx';
import { useLocale } from '../core/locale/LocaleContext.jsx';
import { locales } from '../core/locale/translate.mjs';
import { MenuButton } from '../ui/MenuButton.jsx';
import './MainNavigation.css';

const helpLinks = [
  {
    label: 'Introduction',
    url: 'https://github.com/syncshell/syncshell-webui#readme',
  },
  {
    label: 'Home page',
    url: 'https://github.com/syncshell/syncshell-webui',
  },
  { label: 'Documentation', url: 'https://docs.syncthing.net/' },
  {
    label: 'Support',
    url: 'https://github.com/syncshell/syncshell-webui/issues',
  },
  {
    label: 'Changelog',
    url: 'https://github.com/syncshell/syncshell-webui/releases',
  },
  { label: 'Statistics', url: 'https://data.syncthing.net/' },
  {
    label: 'Bugs',
    url: 'https://github.com/syncshell/syncshell-webui/issues',
  },
  {
    label: 'Source Code',
    url: 'https://github.com/syncshell/syncshell-webui',
  },
];

export function MainNavigation({
  api,
  authenticated,
  config,
  loaded,
  name,
  onAction,
  self,
  upgradeInfo,
}) {
  const { t, locale, changeLocale } = useLocale();
  const languageName = locales.find(({ id }) => id === locale)?.name || locale;
  function open(event, action, close) {
    event.preventDefault();
    if (event.currentTarget.getAttribute('aria-disabled') === 'true') return;
    close();
    onAction(action);
  }

  return (
    <nav class="navbar navbar-top navbar-default" aria-label="Main">
      <div class="container">
        <span class="navbar-brand syncshell-brand">
          <span
            class="syncshell-mark"
            aria-hidden="true"
            style={{ '--syncshell-mark': `url("${syncshellMark}")` }}
          />
          <span class="text-success">Syncshell</span>
        </span>
        {authenticated && <p class="navbar-text hidden-xs">{name}</p>}
        <ul class="nav navbar-nav navbar-right">
          <MenuButton
            as="li"
            className="action-menu"
            triggerAs="a"
            triggerHref="#language"
            label={
              <>
                <Icon name="globe" /> {languageName} <span class="caret" />
              </>
            }
          >
            {({ close }) => (
              <>
                {locales.map(({ id, name }) => (
                  <li key={id} class={id === locale ? 'active' : undefined}>
                    <a
                      href={'?lang=' + id}
                      hreflang={id}
                      lang={id}
                      onClick={(event) => {
                        event.preventDefault();
                        changeLocale(id);
                        close();
                      }}
                    >
                      {name}
                    </a>
                  </li>
                ))}
              </>
            )}
          </MenuButton>
          <MenuButton
            as="li"
            className="action-menu"
            triggerAs="a"
            triggerHref="#help"
            label={
              <>
                <Icon name="help" /> {t('Help')} <span class="caret" />
              </>
            }
          >
            {({ close }) => (
              <>
                {helpLinks.map(({ label, url }) => (
                  <li key={label}>
                    <a href={url} target="_blank" rel="noreferrer">
                      {t(label)}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="#about"
                    onClick={(event) => open(event, { type: 'about' }, close)}
                  >
                    {t('About')}
                  </a>
                </li>
              </>
            )}
          </MenuButton>
          {authenticated && (
            <MenuButton
              as="li"
              className="action-menu"
              triggerAs="a"
              triggerHref="#actions"
              label={
                <>
                  <Icon name="settings" /> {t('Actions')} <span class="caret" />
                </>
              }
            >
              {({ close }) => (
                <>
                  <li class={loaded ? undefined : 'disabled'}>
                    <a
                      href="#settings"
                      aria-disabled={!loaded}
                      onClick={(event) =>
                        open(event, { type: 'settings' }, close)
                      }
                    >
                      {t('Settings')}
                    </a>
                  </li>
                  <li class={loaded ? undefined : 'disabled'}>
                    <a
                      href="#advanced"
                      aria-disabled={!loaded}
                      onClick={(event) =>
                        open(event, { type: 'advanced' }, close)
                      }
                    >
                      {t('Advanced')}
                    </a>
                  </li>
                  <li class={loaded ? undefined : 'disabled'}>
                    <a
                      href="#identification"
                      aria-disabled={!loaded}
                      onClick={(event) =>
                        open(
                          event,
                          { type: 'identification', device: self },
                          close,
                        )
                      }
                    >
                      {t('Show ID')}
                    </a>
                  </li>
                  <li>
                    <a
                      href="#logs"
                      onClick={(event) => open(event, { type: 'logs' }, close)}
                    >
                      {t('Logs')}
                    </a>
                  </li>
                  {(upgradeInfo?.newer || upgradeInfo?.majorNewer) && (
                    <li>
                      <a
                        href="#upgrade"
                        onClick={(event) =>
                          open(event, { type: 'upgrade' }, close)
                        }
                      >
                        {t('Upgrade')} {upgradeInfo.latest}
                      </a>
                    </li>
                  )}
                  <li>
                    <a href="rest/debug/support" target="_blank">
                      {t('Support Bundle')}
                    </a>
                  </li>
                  {(config.gui?.user || config.gui?.authMode === 'ldap') && (
                    <li>
                      <a
                        href="#logout"
                        onClick={async (event) => {
                          event.preventDefault();
                          await api.post('noauth/auth/logout', { body: {} });
                          location.reload();
                        }}
                      >
                        {t('Log Out')}
                      </a>
                    </li>
                  )}
                  <li>
                    <a
                      href="#restart"
                      onClick={(event) =>
                        open(event, { type: 'restart' }, close)
                      }
                    >
                      {t('Restart')}
                    </a>
                  </li>
                  <li>
                    <a
                      href="#shutdown"
                      onClick={(event) =>
                        open(event, { type: 'shutdown' }, close)
                      }
                    >
                      {t('Shut Down')}
                    </a>
                  </li>
                </>
              )}
            </MenuButton>
          )}
        </ul>
      </div>
    </nav>
  );
}
