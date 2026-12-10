import { Trash2 } from 'lucide-react';
import type { JourneyEdge } from '../../types/domain';
import { useI18n } from '../../i18n';

export function EdgePropertiesPanel({ edge, sourceLabel, targetLabel, onChange, onDelete }: { edge: JourneyEdge; sourceLabel?: string; targetLabel?: string; onChange: (edge: JourneyEdge) => void; onDelete: () => void }) {
  const { t } = useI18n();
  const data = edge.data ?? {};
  function update(key: 'label' | 'condition' | 'signal' | 'timing' | 'comment', value: string) {
    onChange({ ...edge, label: key === 'label' ? value : edge.label, data: { ...data, [key]: value } });
  }
  function setRate(value: string) {
    const parsed = value === '' ? undefined : Math.max(0, Math.min(100, Number(value)));
    onChange({ ...edge, data: { ...data, expectedRatePct: parsed === undefined || Number.isNaN(parsed) ? undefined : parsed } });
  }
  return <aside className="editor-panel properties-panel">
    <div className="inspector-node-header"><div className="inspector-type-mark edge-mark"/><div><span className="panel-heading">{t('edge.title')}</span><strong>{sourceLabel ?? edge.source} {data.connectionStyle === 'attached' ? '—' : '→'} {targetLabel ?? edge.target}</strong></div></div>
    <label>{t('edge.label')}<input value={data.label ?? ''} onChange={e => update('label', e.target.value)}/></label>
    <label>{t('edge.expectedRate')}<div className="input-suffix"><input type="number" min={0} max={100} step="any" value={data.expectedRatePct ?? ''} placeholder={t('edge.expectedRatePlaceholder')} onChange={e => setRate(e.target.value)}/><span>%</span></div><span className="field-help">{t('edge.expectedRateHelp')}</span></label>
    <div className="property-two-col">
      <label>{t('edge.condition')}<input value={data.condition ?? ''} onChange={e => update('condition', e.target.value)} placeholder={t('edge.conditionPlaceholder')}/></label>
      <label>{t('edge.timing')}<input value={data.timing ?? ''} onChange={e => update('timing', e.target.value)} placeholder={t('edge.timingPlaceholder')}/></label>
    </div>
    <label>{t('edge.signal')}<input value={data.signal ?? ''} onChange={e => update('signal', e.target.value)} placeholder="cta_click"/></label>
    <label>{t('edge.comment')}<textarea rows={3} value={data.comment ?? ''} onChange={e => update('comment', e.target.value)}/></label>
    <label>{t('edge.style')}<select value={data.connectionStyle ?? 'arrow'} onChange={e => onChange({ ...edge, data: { ...data, connectionStyle: e.target.value as 'arrow' | 'attached' } })}><option value="arrow">{t('edge.styleArrow')}</option><option value="attached">{t('edge.styleAttached')}</option></select><span className="field-help">{t('edge.styleHelp')}</span></label>
    <p className="muted-small">{t('edge.portsHelp')}</p>
    <button className="button danger full" onClick={onDelete}><Trash2 size={14}/> {t('edge.delete')}</button>
  </aside>;
}
