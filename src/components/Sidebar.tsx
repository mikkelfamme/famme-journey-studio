import { Activity, BarChart3, Boxes, GitBranch, LayoutDashboard, ListTodo, Settings, Share2, UsersRound, Waypoints } from 'lucide-react';
import { SpectrumMark } from './StageSpectrum';
import { APP_VERSION } from '../lib/appMeta';
import { useI18n } from '../i18n';

export type AppView = 'journeys' | 'master' | 'personas' | 'measurement' | 'insights' | 'backlog' | 'templates' | 'components' | 'share' | 'settings' | 'about';

type NavItem = { id: AppView; key: string; icon: typeof GitBranch };
const sections: Array<{ key: string; items: NavItem[] }> = [
  { key: 'nav.section.plan', items: [
    { id: 'journeys', key: 'nav.journeys', icon: GitBranch },
    { id: 'master', key: 'nav.master', icon: LayoutDashboard },
    { id: 'personas', key: 'nav.personas', icon: UsersRound }
  ] },
  { key: 'nav.section.measure', items: [
    { id: 'measurement', key: 'nav.measurement', icon: Activity },
    { id: 'insights', key: 'nav.insights', icon: BarChart3 },
    { id: 'backlog', key: 'nav.backlog', icon: ListTodo }
  ] },
  { key: 'nav.section.library', items: [
    { id: 'templates', key: 'nav.templates', icon: Waypoints },
    { id: 'components', key: 'nav.components', icon: Boxes },
    { id: 'share', key: 'nav.share', icon: Share2 },
    { id: 'settings', key: 'nav.settings', icon: Settings }
  ] }
];

export function Sidebar({ view, onView, badges = {} }: { view: AppView; onView: (view: AppView) => void; badges?: Partial<Record<AppView, number>> }) {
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
      <nav className="nav-list" aria-label={t('nav.label')}>
        {sections.map(section => <div className="nav-section" key={section.key}>
          <div className="nav-section-title">{t(section.key)}</div>
          {section.items.map(item => {
            const Icon = item.icon;
            const badge = badges[item.id];
            return (
              <button key={item.id} className={`nav-item ${view === item.id ? 'active' : ''}`} aria-current={view === item.id ? 'page' : undefined} onClick={() => onView(item.id)}>
                <Icon size={18} />
                <span>{t(item.key)}</span>
                {badge ? <b className="nav-badge">{badge}</b> : null}
              </button>
            );
          })}
        </div>)}
      </nav>
      {/* About & updates moved here from the main navigation: it is reference, not daily work. */}
      <button className={`sidebar-foot ${view === 'about' ? 'active' : ''}`} onClick={() => onView('about')} aria-current={view === 'about' ? 'page' : undefined} title={t('nav.about')}>
        <span className="sidebar-foot-label">{t('nav.about')}</span>
        <span className="sidebar-foot-version">{APP_VERSION}</span>
      </button>
    </aside>
  );
}
