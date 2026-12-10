import { useState } from 'react';
import { ExternalLink, ListTodo, Plus, Trash2 } from 'lucide-react';
import type { BacklogItem, BacklogStatus, Journey } from '../../types/domain';
import { useWorkspace } from '../../store/WorkspaceContext';
import { useI18n } from '../../i18n';
import { createBacklogItem, iceScore, sortBacklog } from '../../lib/experience';

const STATUSES: BacklogStatus[] = ['idea', 'planned', 'doing', 'done', 'dropped'];
const SCORES = [1, 2, 3, 4, 5];

export function BacklogView({ onOpenNode }: { onOpenNode: (journey: Journey, nodeId?: string) => void }) {
  const { workspace, updateWorkspace } = useWorkspace();
  const { t, tf } = useI18n();
  const [title, setTitle] = useState('');
  const [journeyId, setJourneyId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'open' | 'all' | BacklogStatus>('open');
  if (!workspace) return null;
  const ws = workspace;

  function add() {
    if (!title.trim()) return;
    updateWorkspace(current => ({ ...current, backlog: [...current.backlog, createBacklogItem({ title: title.trim(), journeyId: journeyId || undefined })] }));
    setTitle('');
  }
  function update(id: string, patch: Partial<BacklogItem>) {
    updateWorkspace(current => ({ ...current, backlog: current.backlog.map(item => item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item) }));
  }
  function remove(id: string) {
    if (!window.confirm(t('backlog.deleteConfirm'))) return;
    updateWorkspace(current => ({ ...current, backlog: current.backlog.filter(item => item.id !== id) }));
  }

  const sorted = sortBacklog(ws.backlog);
  const visible = sorted.filter(item => statusFilter === 'all' ? true : statusFilter === 'open' ? !['done', 'dropped'].includes(item.status) : item.status === statusFilter);
  const counts = Object.fromEntries(STATUSES.map(status => [status, ws.backlog.filter(item => item.status === status).length])) as Record<BacklogStatus, number>;

  return <section className="content-section backlog-view">
    <div className="section-toolbar">
      <div><h2>{t('backlog.title')}</h2><p>{t('backlog.subtitle')}</p></div>
    </div>
    <div className="backlog-composer settings-card">
      <input value={title} placeholder={t('backlog.placeholder')} onChange={event => setTitle(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') add(); }}/>
      <select value={journeyId} onChange={event => setJourneyId(event.target.value)} aria-label={t('backlog.journey')}><option value="">{t('backlog.noJourney')}</option>{ws.journeys.map(journey => <option key={journey.id} value={journey.id}>{journey.name}</option>)}</select>
      <button className="button primary" onClick={add} disabled={!title.trim()}><Plus size={15}/> {t('backlog.addManual')}</button>
    </div>
    <div className="segmented backlog-filter" role="tablist">
      {(['open', 'all', ...STATUSES] as const).map(key => <button key={key} role="tab" aria-selected={statusFilter === key} className={statusFilter === key ? 'active' : ''} onClick={() => setStatusFilter(key)}>{t(`backlog.filter.${key}`)}{key !== 'open' && key !== 'all' ? <b>{counts[key]}</b> : null}</button>)}
    </div>
    {ws.backlog.length === 0 ? <div className="empty-state"><ListTodo size={32}/><h3>{t('backlog.emptyTitle')}</h3><p>{t('backlog.emptyText')}</p></div>
      : visible.length === 0 ? <div className="empty-mini">{t('backlog.noneInFilter')}</div>
      : <div className="backlog-list">{visible.map(item => {
        const journey = ws.journeys.find(j => j.id === item.journeyId);
        const node = journey?.nodes.find(n => n.id === item.nodeId);
        const score = iceScore(item);
        return <article className={`backlog-item status-${item.status}`} key={item.id}>
          <div className={`ice-badge ${score >= 60 ? 'high' : score >= 27 ? 'mid' : 'low'}`} title={t('backlog.iceHelp')}><strong>{score}</strong><span>ICE</span></div>
          <div className="backlog-main">
            <input className="backlog-title" value={item.title} onChange={event => update(item.id, { title: event.target.value })} aria-label={t('backlog.itemTitle')}/>
            <textarea rows={1} value={item.detail} placeholder={t('backlog.detailPlaceholder')} onChange={event => update(item.id, { detail: event.target.value })}/>
            <div className="backlog-meta">
              <span className={`chip source-${item.source}`}>{t(`backlog.source.${item.source}`)}</span>
              {journey && <button className="chip chip-link" onClick={() => onOpenNode(journey, item.nodeId)}>{journey.name}{node ? ` · ${node.data.label}` : ''}<ExternalLink size={11}/></button>}
              <input className="backlog-owner" value={item.owner} placeholder={t('backlog.owner')} onChange={event => update(item.id, { owner: event.target.value })}/>
            </div>
          </div>
          <div className="backlog-scores">
            {(['impact', 'confidence', 'ease'] as const).map(key => <label key={key}><span>{t(`backlog.${key}`)}</span><select value={item[key]} onChange={event => update(item.id, { [key]: Number(event.target.value) })}>{SCORES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>)}
          </div>
          <div className="backlog-actions">
            <select value={item.status} onChange={event => update(item.id, { status: event.target.value as BacklogStatus })} aria-label={t('backlog.status')}>{STATUSES.map(status => <option key={status} value={status}>{t(`backlog.filter.${status}`)}</option>)}</select>
            <button className="icon-button danger-icon" title={t('common.delete')} aria-label={t('common.delete')} onClick={() => remove(item.id)}><Trash2 size={14}/></button>
          </div>
        </article>;
      })}</div>}
    {ws.backlog.length > 0 && <p className="muted-small">{tf('backlog.footer', { open: counts.idea + counts.planned + counts.doing, done: counts.done })}</p>}
  </section>;
}
