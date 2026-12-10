import { BarChart3, Boxes, GitBranch, LayoutDashboard, Settings, Share2, Waypoints } from 'lucide-react';
import { SpectrumMark } from './StageSpectrum';
import { APP_VERSION } from '../lib/appMeta';
import { useI18n } from '../i18n';

export type AppView = 'journeys' | 'master' | 'insights' | 'templates' | 'components' | 'share' | 'settings' | 'about';

const items: Array<{ id: AppView; key: string; icon: typeof GitBranch }> = [
  { id: 'journeys', key: 'nav.journeys', icon: GitBranch },
  { id: 'master', key: 'nav.master', icon: LayoutDashboard },
  { id: 'insights', key: 'nav.insights', icon: BarChart3 },
  { id: 'templates', key: 'nav.templates', icon: Waypoints },
  { id: 'components', key: 'nav.components', icon: Boxes },
  { id: 'share', key: 'nav.share', icon: Share2 },
  { id: 'settings', key: 'nav.settings', icon: Settings }
];

export function Sidebar({ view, onView }: { view: AppView; onView: (view: AppView) => void }) {
  const { t } = useI18n();
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><SpectrumMark/></div>
        <div>
          <div className="brand-title">Journey Studio</div>
          <div className="brand-subtitle">by Famme</div>
        </div>
      </div>
      <nav className="nav-list">
        {items.map(item => {
          const Icon = item.icon;
          return (
            <button key={item.id} className={`nav-item ${view === item.id ? 'active' : ''}`} aria-current={view === item.id ? 'page' : undefined} onClick={() => onView(item.id)}>
              <Icon size={18} />
              <span>{t(item.key)}</span>
            </button>
          );
        })}
      </nav>
      {/* About & updates moved here from the main navigation: it is reference, not daily work. */}
      <button className={`sidebar-foot ${view === 'about' ? 'active' : ''}`} onClick={() => onView('about')} aria-current={view === 'about' ? 'page' : undefined} title={t('nav.about')}>
        <span className="sidebar-foot-label">{t('nav.about')}</span>
        <span className="sidebar-foot-version">{APP_VERSION}</span>
      </button>
    </aside>
  );
}
