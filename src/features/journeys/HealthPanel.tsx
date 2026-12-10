import { AlertCircle, CheckCircle2, Info, ListPlus, TriangleAlert, Wrench } from 'lucide-react';
import type { Journey, Workspace } from '../../types/domain';
import { validateJourney, type HealthIssue } from '../../lib/health';
import { useI18n } from '../../i18n';

export function useHealthText() {
  const { tf } = useI18n();
  return (issue: { code?: string; params?: Record<string, string | number>; title: string; detail: string }) => ({
    title: issue.code ? tf(`health.${issue.code}.title`, issue.params, issue.title) : issue.title,
    detail: issue.code ? tf(`health.${issue.code}.detail`, issue.params, issue.detail) : issue.detail
  });
}

const CATEGORY_ORDER: HealthIssue['category'][] = ['measurement', 'structure', 'content'];

export function HealthPanel({ journey, workspace, onSelectNode, onFix, onAddToBacklog }: { journey: Journey; workspace?: Workspace; onSelectNode: (nodeId: string) => void; onFix?: (issue: HealthIssue) => void; onAddToBacklog?: (issue: HealthIssue) => void }) {
  const { t, tf } = useI18n();
  const text = useHealthText();
  const issues = validateJourney(journey, workspace);
  const errors = issues.filter(i => i.severity === 'error').length;
  const warnings = issues.filter(i => i.severity === 'warning').length;
  const inBacklog = new Set((workspace?.backlog ?? []).map(item => item.sourceId));
  return <aside className="editor-panel inspector-special">
    <div className="panel-heading">{t('health.title')}</div>
    <div className={`health-score ${issues.length === 0 ? 'healthy' : ''}`}>
      {issues.length === 0 ? <CheckCircle2 size={22}/> : <TriangleAlert size={22}/>}
      <div><strong>{issues.length === 0 ? t('health.healthy') : tf('health.findings', { count: issues.length })}</strong><span>{tf('health.summary', { errors, warnings })}</span></div>
    </div>
    {issues.length === 0 && <p className="muted-small">{t('health.none')}</p>}
    {CATEGORY_ORDER.map(category => {
      const list = issues.filter(issue => issue.category === category);
      if (!list.length) return null;
      return <section className="health-group" key={category}>
        <h4>{t(`health.category.${category}`)} <small>{list.length}</small></h4>
        <div className="health-list">{list.map(issue => { const copy = text(issue); return <div className={`health-item health-${issue.severity}`} key={issue.id}>
          <button className="health-item-main" onClick={() => issue.nodeId && onSelectNode(issue.nodeId)} disabled={!issue.nodeId}>
            {issue.severity === 'error' ? <AlertCircle size={14}/> : issue.severity === 'warning' ? <TriangleAlert size={14}/> : <Info size={14}/>}<span><strong>{copy.title}</strong><small>{copy.detail}</small></span>
          </button>
          {(issue.fix && onFix) || onAddToBacklog ? <div className="health-item-actions">
            {issue.fix && onFix && <button className="button compact" onClick={() => onFix(issue)}><Wrench size={12}/> {t(`health.fix.${issue.fix}`)}</button>}
            {onAddToBacklog && <button className="button compact" disabled={inBacklog.has(`${journey.id}:${issue.id}`)} onClick={() => onAddToBacklog(issue)}><ListPlus size={12}/> {inBacklog.has(`${journey.id}:${issue.id}`) ? t('backlog.added') : t('backlog.add')}</button>}
          </div> : null}
        </div>; })}</div>
      </section>;
    })}
  </aside>;
}
