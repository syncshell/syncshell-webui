import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { aboutPaths } from './about.mjs';
import './AboutPanels.css';

// Only what this page itself is made of. Syncthing keeps its own list.
const software = [
  { name: 'Preact', license: 'licenses/preact.txt' },
  { name: 'Lucide', license: 'licenses/lucide.txt' },
  { name: 'Bootstrap', license: 'vendor/bootstrap/LICENSE' },
  { name: 'Raleway', license: 'licenses/font-notices.txt' },
];

export function SoftwarePanel() {
  const { t } = useLocale();
  return (
    <ul class="list-unstyled about-software">
      {software.map(({ name, license }) => (
        <li key={name}>
          {name} · <a href={license}>{t('License')}</a>
        </li>
      ))}
    </ul>
  );
}

export function PathsPanel({ paths }) {
  const { t } = useLocale();
  return (
    <table class="table table-condensed table-striped about-paths">
      <caption>{t('Internally used paths:')}</caption>
      <tbody>
        {aboutPaths.map(({ label, keys }) => (
          <tr key={label}>
            <th>{t(label)}</th>
            <td>
              {keys.map((key) => (
                <div key={key}>
                  <code class="word-break-all">{paths[key] || ''}</code>
                </div>
              ))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
