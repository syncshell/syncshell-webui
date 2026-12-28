import { shortBytes, shortDuration } from '../../client/format.mjs';
import { Icon } from '../ui/Icon.jsx';
import { useLocale } from '../core/locale/LocaleContext.jsx';
import { locales } from '../core/locale/translate.mjs';
import { MenuButton } from '../ui/MenuButton.jsx';
import { Logo } from './Logo.jsx';
import './MainNavigation.css';

const repository = 'https://github.com/syncshell/syncshell-webui';

const helpLinks = [
  { label: 'Documentation', url: 'https://syncshell.io/docs/web/' },
  { label: 'Syncthing Docs', url: 'https://docs.syncthing.net/' },
  null,
  { label: 'Home Page', url: 'https://syncshell.io' },
  { label: 'Changelog', url: repository + '/releases' },
  { label: 'Source Code', url: repository },
  { label: 'Report a Problem', url: repository + '/issues' },
];

const Divider = () => <li class="divider" role="separator" />;

export function MainNavigation({
  api,
  authenticated,
  config,
  loaded,
  moving,
  name,
  onAction,
  self,
  total,
  upgradeInfo,
  uptime,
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
    <nav class="navbar navbar-top navbar-default" aria-label={t('Main')}>
      <div class="container">
        <span class="navbar-brand syncshell-brand">
          <Logo moving={moving} />
        </span>
        {authenticated && (
          <p class="navbar-text syncshell-device">
            <span class="text-muted">@</span>
            <Icon name="house" class="text-success" />
            <strong title={name}>{name}</strong>
            {total > 0 && (
              <span
                class="syncshell-total"
                title={t('Files of all folders on this device')}
              >
                ({shortBytes(total)})
              </span>
            )}
          </p>
        )}
        {uptime > 0 && (
          <p class="navbar-text syncshell-uptime">
            <span class="text-muted">{t('Uptime')}:</span>{' '}
            {shortDuration(uptime)}
          </p>
        )}
        <ul class="nav navbar-nav navbar-right">
          <MenuButton
            as="li"
            className="action-menu language-menu"
            triggerAs="a"
            triggerHref="#language"
            label={
              <>
                <Icon name="globe" />{' '}
                <span class="menu-label language-name">{languageName}</span>{' '}
                <span class="caret" />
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
                <Icon name="help" /> <span class="menu-label">{t('Help')}</span>{' '}
                <span class="caret" />
              </>
            }
          >
            {({ close }) => (
              <>
                {helpLinks.map((link) =>
                  link ? (
                    <li key={link.label}>
                      <a href={link.url} target="_blank" rel="noreferrer">
                        {t(link.label)}
                      </a>
                    </li>
                  ) : (
                    <Divider key="divider" />
                  ),
                )}
                <Divider />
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
                  <Icon name="settings" />{' '}
                  <span class="menu-label">{t('Actions')}</span>{' '}
                  <span class="caret" />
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
                  {((config.gui?.user && config.gui?.password) ||
                    config.gui?.authMode === 'ldap') && (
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
                  <Divider />
                  <li>
                    <a href="rest/debug/support" target="_blank">
                      {t('Syncthing Support Bundle')}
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
                        {t('Upgrade Syncthing to')} {upgradeInfo.latest}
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
                      {t('Restart Syncthing')}
                    </a>
                  </li>
                  <li>
                    <a
                      href="#shutdown"
                      onClick={(event) =>
                        open(event, { type: 'shutdown' }, close)
                      }
                    >
                      {t('Shut Down Syncthing')}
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
