import { Icon } from '../ui/Icon.jsx';
import { useLocale } from '../core/locale/LocaleContext.jsx';
import { Tabs } from '../ui/Tabs.jsx';

const dashboardTabs = [
  { id: 'files', label: 'Files and Folders' },
  { id: 'devices', label: 'Devices' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'conflicts', label: 'Resolve sync conflicts' },
];

export function DashboardTabs({ activeTab, conflicts, onSelect }) {
  const { t } = useLocale();
  const items = dashboardTabs.map(({ id, label }) => ({
    id,
    tabId: id + '-tab',
    panelId: 'dashboard-' + id,
    label: (
      <>
        {t(label)}
        {id === 'conflicts' ? ' ' + t('(beta)') : ''}
        {id === 'conflicts' && conflicts > 0 && (
          <>
            {' '}
            <span class="conflict-count">{conflicts}</span>
          </>
        )}
        {id === 'notifications' && (
          <span class="notification-indicator">
            <Icon
              name="dot"
              class="text-success"
              role="img"
              aria-label={t('Pending notifications')}
            />
            <Icon
              name="dot"
              class="text-warning"
              role="img"
              aria-label={t('Pending warnings')}
            />
            <Icon
              name="dot"
              class="text-danger"
              role="img"
              aria-label={t('Pending errors')}
            />
          </span>
        )}
      </>
    ),
  }));
  return (
    <Tabs
      activeId={activeTab}
      className="dashboard-tabs"
      items={items}
      onSelect={onSelect}
    />
  );
}
