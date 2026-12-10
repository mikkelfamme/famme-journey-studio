import { useState } from 'react';
import { Link2, Plus, Quote, Trash2, UsersRound } from 'lucide-react';
import type { Persona } from '../../types/domain';
import { useWorkspace } from '../../store/WorkspaceContext';
import { useI18n } from '../../i18n';
import { makeId } from '../../lib/ids';

const COLORS = ['#7b61ff', '#2f9bda', '#1fa77a', '#f0a429', '#e0533d', '#5b47e0'];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?';
}

export function PersonaAvatar({ persona, size = 40 }: { persona: Pick<Persona, 'name' | 'color'>; size?: number }) {
  return <span className="persona-avatar" style={{ width: size, height: size, background: persona.color ?? COLORS[0], fontSize: size * 0.38 }} aria-hidden>{initials(persona.name)}</span>;
}

export function PersonasView() {
  const { workspace, updateWorkspace } = useWorkspace();
  const { t, tf } = useI18n();
  const [editingId, setEditingId] = useState<string | null>(null);
  if (!workspace) return null;
  const ws = workspace;
  const editing = ws.personas.find(persona => persona.id === editingId) ?? null;

  function create() {
    const timestamp = new Date().toISOString();
    const persona: Persona = { id: makeId('persona'), name: t('personas.newName'), role: '', description: '', goals: '', needs: '', painPoints: '', channels: '', quote: '', color: COLORS[ws.personas.length % COLORS.length], createdAt: timestamp, updatedAt: timestamp };
    updateWorkspace(current => ({ ...current, personas: [...current.personas, persona] }));
    setEditingId(persona.id);
  }
  function update(id: string, patch: Partial<Persona>) {
    updateWorkspace(current => ({ ...current, personas: current.personas.map(persona => persona.id === id ? { ...persona, ...patch, updatedAt: new Date().toISOString() } : persona) }));
  }
  function remove(id: string) {
    const persona = ws.personas.find(item => item.id === id);
    if (!persona || !window.confirm(tf('personas.deleteConfirm', { name: persona.name }))) return;
    updateWorkspace(current => ({ ...current, personas: current.personas.filter(item => item.id !== id), journeys: current.journeys.map(journey => ({ ...journey, personaIds: (journey.personaIds ?? []).filter(pid => pid !== id) })) }));
    if (editingId === id) setEditingId(null);
  }
  function toggleJourney(personaId: string, journeyId: string) {
    updateWorkspace(current => ({ ...current, journeys: current.journeys.map(journey => {
      if (journey.id !== journeyId) return journey;
      const ids = journey.personaIds ?? [];
      return { ...journey, personaIds: ids.includes(personaId) ? ids.filter(id => id !== personaId) : [...ids, personaId] };
    }) }));
  }
  const linkedJourneys = (id: string) => ws.journeys.filter(journey => journey.personaIds?.includes(id));

  return <section className="content-section personas-view">
    <div className="section-toolbar">
      <div><h2>{t('personas.title')}</h2><p>{t('personas.subtitle')}</p></div>
      <button className="button primary" onClick={create}><Plus size={15}/> {t('personas.create')}</button>
    </div>
    {ws.personas.length === 0 ? <div className="empty-state">
      <UsersRound size={32}/><h3>{t('personas.emptyTitle')}</h3><p>{t('personas.emptyText')}</p>
      <button className="button primary" onClick={create}><Plus size={15}/> {t('personas.create')}</button>
    </div> : <div className={`persona-layout ${editing ? 'with-editor' : ''}`}>
      <div className="persona-grid">{ws.personas.map(persona => {
        const journeys = linkedJourneys(persona.id);
        return <article className={`persona-card ${editingId === persona.id ? 'selected' : ''}`} key={persona.id} onClick={() => setEditingId(persona.id)}>
          <header><PersonaAvatar persona={persona}/><div><h3>{persona.name || t('personas.unnamed')}</h3><span>{persona.role || t('personas.noRole')}</span></div></header>
          {persona.quote && <blockquote><Quote size={13}/>{persona.quote}</blockquote>}
          <dl>
            {persona.goals && <><dt>{t('personas.goals')}</dt><dd>{persona.goals}</dd></>}
            {persona.needs && <><dt>{t('personas.needs')}</dt><dd>{persona.needs}</dd></>}
            {persona.painPoints && <><dt>{t('personas.painPoints')}</dt><dd>{persona.painPoints}</dd></>}
            {persona.channels && <><dt>{t('personas.channels')}</dt><dd>{persona.channels}</dd></>}
          </dl>
          <footer><Link2 size={12}/>{journeys.length ? journeys.map(journey => <span className="chip" key={journey.id}>{journey.name}</span>) : <span className="muted-small">{t('personas.noJourneys')}</span>}</footer>
        </article>;
      })}</div>
      {editing && <aside className="settings-card persona-editor">
        <div className="card-heading-row"><div><h3>{t('personas.edit')}</h3></div><button className="icon-button danger-icon" title={t('common.delete')} aria-label={t('common.delete')} onClick={() => remove(editing.id)}><Trash2 size={14}/></button></div>
        <div className="property-two-col">
          <label>{t('personas.name')}<input value={editing.name} onChange={event => update(editing.id, { name: event.target.value })}/></label>
          <label>{t('personas.role')}<input value={editing.role} placeholder={t('personas.rolePlaceholder')} onChange={event => update(editing.id, { role: event.target.value })}/></label>
        </div>
        <label>{t('personas.quote')}<input value={editing.quote ?? ''} placeholder={t('personas.quotePlaceholder')} onChange={event => update(editing.id, { quote: event.target.value })}/></label>
        <label>{t('personas.description')}<textarea rows={2} value={editing.description} onChange={event => update(editing.id, { description: event.target.value })}/></label>
        <label>{t('personas.goals')}<textarea rows={2} value={editing.goals} onChange={event => update(editing.id, { goals: event.target.value })}/></label>
        <label>{t('personas.needs')}<textarea rows={2} value={editing.needs} onChange={event => update(editing.id, { needs: event.target.value })}/></label>
        <label>{t('personas.painPoints')}<textarea rows={2} value={editing.painPoints} onChange={event => update(editing.id, { painPoints: event.target.value })}/></label>
        <label>{t('personas.channels')}<input value={editing.channels} placeholder={t('personas.channelsPlaceholder')} onChange={event => update(editing.id, { channels: event.target.value })}/></label>
        <div className="persona-colors" role="radiogroup" aria-label={t('personas.color')}>{COLORS.map(color => <button key={color} type="button" role="radio" aria-checked={editing.color === color} className={editing.color === color ? 'selected' : ''} style={{ background: color }} onClick={() => update(editing.id, { color })}/>)}</div>
        <div className="setup-block">
          <h4>{t('personas.linkJourneys')}</h4>
          {ws.journeys.length === 0 ? <p className="muted-small">{t('personas.noJourneysYet')}</p> : ws.journeys.map(journey => <label className="toggle-inline" key={journey.id}><input type="checkbox" checked={Boolean(journey.personaIds?.includes(editing.id))} onChange={() => toggleJourney(editing.id, journey.id)}/><span>{journey.name}</span></label>)}
        </div>
        <button className="button full" onClick={() => setEditingId(null)}>{t('common.done')}</button>
      </aside>}
    </div>}
  </section>;
}
