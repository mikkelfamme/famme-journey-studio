import { useMemo, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, FileDown, FileText, Globe, Info, Plus, ShieldCheck, Target, TriangleAlert, X } from 'lucide-react';
import type { DomainRole, Journey, MeasurementSettings } from '../../types/domain';
import { useWorkspace } from '../../store/WorkspaceContext';
import { useI18n } from '../../i18n';
import { validateJourney, validateMeasurementSetup, type HealthIssue } from '../../lib/health';
import { COMMON_PAYMENT_GATEWAYS, cleanHost, measurementCoverage, measurementPlanCsv, measurementPlanMarkdown, measurementPlanRows } from '../../lib/measurement';
import { downloadText } from '../../lib/files';
import { useHealthText } from '../journeys/HealthPanel';
import { createBacklogItem } from '../../lib/experience';

const ROLES: DomainRole[] = ['site', 'shop', 'booking', 'app', 'other'];

function safeName(value: string) { return value.replace(/[^a-z0-9æøå]+/gi, '-').replace(/^-|-$/g, '') || 'workspace'; }

function SeverityIcon({ severity }: { severity: HealthIssue['severity'] }) {
  return severity === 'error' ? <AlertCircle size={14}/> : severity === 'warning' ? <TriangleAlert size={14}/> : <Info size={14}/>;
}

export function MeasurementView({ onOpenNode }: { onOpenNode: (journey: Journey, nodeId?: string) => void }) {
  const { workspace, updateWorkspace } = useWorkspace();
  const { t, tf, nodeType } = useI18n();
  const healthText = useHealthText();
  const [journeyFilter, setJourneyFilter] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [gapsOnly, setGapsOnly] = useState(false);
  const [domainInput, setDomainInput] = useState('');
  const [domainRole, setDomainRole] = useState<DomainRole>('site');
  const [referralInput, setReferralInput] = useState('');
  const rows = useMemo(() => workspace ? measurementPlanRows(workspace) : [], [workspace]);
  if (!workspace) return null;
  const ws = workspace;
  const m = ws.measurement;
  const coverage = measurementCoverage(ws.journeys);
  const setupIssues = validateMeasurementSetup(ws);
  const journeyIssues = ws.journeys.flatMap(journey => validateJourney(journey, ws).filter(issue => issue.category === 'measurement').map(issue => ({ journey, issue })));
  const backlogIds = new Set(ws.backlog.map(item => item.sourceId));

  const setM = (patch: Partial<MeasurementSettings>) => updateWorkspace(current => ({ ...current, measurement: { ...current.measurement, ...patch } }));
  function addDomain() {
    const host = cleanHost(domainInput);
    if (!host || m.domains.some(item => item.host === host)) { setDomainInput(''); return; }
    setM({ domains: [...m.domains, { id: crypto.randomUUID(), host, role: domainRole }] });
    setDomainInput('');
  }
  function addReferral(value: string) {
    const host = cleanHost(value);
    if (!host || m.referralExclusions.includes(host)) { setReferralInput(''); return; }
    setM({ referralExclusions: [...m.referralExclusions, host] });
    setReferralInput('');
  }
  function addToBacklog(journey: Journey | undefined, issue: HealthIssue) {
    const sourceId = `${journey?.id ?? 'workspace'}:${issue.id}`;
    const copy = healthText(issue);
    updateWorkspace(current => current.backlog.some(item => item.sourceId === sourceId) ? current : ({ ...current, backlog: [...current.backlog, createBacklogItem({ title: copy.title, detail: copy.detail, journeyId: journey?.id, nodeId: issue.nodeId, source: 'measurement', sourceId, impact: issue.severity === 'error' ? 5 : 3 })] }));
  }

  const platforms = [...new Set(rows.map(row => row.platform).filter(Boolean))].sort();
  const visible = rows.filter(row => (!journeyFilter || row.journeyId === journeyFilter) && (!platformFilter || row.platform === platformFilter) && (!gapsOnly || row.status === 'gap' || row.status === 'missing' || row.status === 'validate' || !row.consent && row.platform && !/^(crm|manual|bigquery|other)$/i.test(row.platform)));
  const exportRows = journeyFilter ? rows.filter(row => row.journeyId === journeyFilter) : rows;
  const fileBase = `Measurement-plan-${safeName(ws.organization || ws.name)}`;
  const totalIssues = setupIssues.length + journeyIssues.length;

  return <section className="content-section measurement-view">
    <div className="section-toolbar">
      <div><h2>{t('measurement.title')}</h2><p>{t('measurement.subtitle')}</p></div>
      <div className="toolbar-actions">
        <button className="button" disabled={!exportRows.length} onClick={() => downloadText(measurementPlanCsv(exportRows), `${fileBase}.csv`, 'text/csv;charset=utf-8')}><FileDown size={15}/> {t('measurement.exportCsv')}</button>
        <button className="button primary" disabled={!exportRows.length} onClick={() => downloadText(measurementPlanMarkdown(ws, exportRows), `${fileBase}.md`, 'text/markdown;charset=utf-8')}><FileText size={15}/> {t('measurement.exportMd')}</button>
      </div>
    </div>

    <div className="summary-grid">
      <div className={`summary-card ${coverage.pct < 70 ? 'tone-warn' : 'tone-good'}`}><Activity/><strong>{coverage.pct}%</strong><span>{tf('measurement.coverage', { measured: coverage.measured, total: coverage.measurable })}</span></div>
      <div className={`summary-card ${coverage.conversionsMeasured < coverage.conversions ? 'tone-bad' : 'tone-good'}`}><Target/><strong>{coverage.conversionsMeasured}/{coverage.conversions}</strong><span>{t('measurement.conversionsMeasured')}</span></div>
      <div className={`summary-card ${coverage.eventsWithConsent < coverage.events ? 'tone-warn' : 'tone-good'}`}><ShieldCheck/><strong>{coverage.eventsWithConsent}/{coverage.events}</strong><span>{t('measurement.eventsConsent')}</span></div>
      <div className="summary-card"><CheckCircle2/><strong>{coverage.implemented}/{coverage.events}</strong><span>{t('measurement.implemented')}</span></div>
    </div>

    <div className="measurement-grid">
      <div className="settings-card measurement-setup">
        <div className="card-heading-row"><div><h3>{t('measurement.setup')}</h3><p>{t('measurement.setupHelp')}</p></div></div>
        <div className="property-two-col">
          <label>{t('measurement.ga4Id')}<input value={m.ga4MeasurementId} placeholder="G-XXXXXXXXXX" onChange={event => setM({ ga4MeasurementId: event.target.value.trim() })}/></label>
          <label>{t('measurement.gtmId')}<input value={m.gtmContainerId} placeholder="GTM-XXXXXXX" onChange={event => setM({ gtmContainerId: event.target.value.trim() })}/></label>
          <label>{t('measurement.metaId')}<input value={m.metaPixelId} placeholder="123456789012345" onChange={event => setM({ metaPixelId: event.target.value.trim() })}/></label>
          <label>{t('measurement.adsId')}<input value={m.googleAdsId} placeholder="AW-XXXXXXXXX" onChange={event => setM({ googleAdsId: event.target.value.trim() })}/></label>
        </div>
        <div className="property-two-col">
          <label>{t('measurement.consentPlatform')}<input value={m.consentPlatform} placeholder="Cookiebot, Cookie Information, OneTrust …" onChange={event => setM({ consentPlatform: event.target.value })}/></label>
          <label>{t('measurement.consentMode')}<select value={m.consentMode} onChange={event => setM({ consentMode: event.target.value as MeasurementSettings['consentMode'] })}><option value="">{t('common.notSet')}</option><option value="advanced">{t('measurement.consentAdvanced')}</option><option value="basic">{t('measurement.consentBasic')}</option></select></label>
        </div>
        <p className="field-help">{t('measurement.consentModeHelp')}</p>

        <div className="setup-block">
          <h4><Globe size={14}/> {t('measurement.domains')}</h4>
          <p className="field-help">{t('measurement.domainsHelp')}</p>
          <div className="chip-list">{m.domains.map(domain => <span className="chip removable" key={domain.id}>{domain.host}<small>{t(`domainRole.${domain.role}`)}</small><button aria-label={t('common.remove')} onClick={() => setM({ domains: m.domains.filter(item => item.id !== domain.id) })}><X size={11}/></button></span>)}{m.domains.length === 0 && <span className="muted-small">{t('measurement.noDomains')}</span>}</div>
          <div className="inline-add">
            <input value={domainInput} placeholder="example.com" onChange={event => setDomainInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') addDomain(); }}/>
            <select value={domainRole} onChange={event => setDomainRole(event.target.value as DomainRole)}>{ROLES.map(role => <option key={role} value={role}>{t(`domainRole.${role}`)}</option>)}</select>
            <button className="button compact" onClick={addDomain} disabled={!domainInput.trim()}><Plus size={13}/> {t('common.add')}</button>
          </div>
          <label className="toggle-inline"><input type="checkbox" checked={m.crossDomainConfigured} onChange={event => setM({ crossDomainConfigured: event.target.checked })}/><span>{t('measurement.crossDomain')}</span></label>
          {m.domains.length >= 2 && <p className="field-help">{t('measurement.crossDomainHelp')}</p>}
        </div>

        <div className="setup-block">
          <h4><ShieldCheck size={14}/> {t('measurement.referrals')}</h4>
          <p className="field-help">{t('measurement.referralsHelp')}</p>
          <div className="chip-list">{m.referralExclusions.map(host => <span className="chip removable" key={host}>{host}<button aria-label={t('common.remove')} onClick={() => setM({ referralExclusions: m.referralExclusions.filter(item => item !== host) })}><X size={11}/></button></span>)}</div>
          <div className="inline-add">
            <input value={referralInput} placeholder="nets.eu" list="fjs-gateways" onChange={event => setReferralInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') addReferral(referralInput); }}/>
            <datalist id="fjs-gateways">{COMMON_PAYMENT_GATEWAYS.map(host => <option key={host} value={host}/>)}</datalist>
            <button className="button compact" onClick={() => addReferral(referralInput)} disabled={!referralInput.trim()}><Plus size={13}/> {t('common.add')}</button>
          </div>
        </div>
        <label>{t('measurement.notes')}<textarea rows={3} value={m.notes} placeholder={t('measurement.notesPlaceholder')} onChange={event => setM({ notes: event.target.value })}/></label>
      </div>

      <div className="settings-card measurement-health">
        <div className="card-heading-row"><div><h3>{t('measurement.health')}</h3><p>{totalIssues ? tf('measurement.healthCount', { count: totalIssues }) : t('measurement.healthNone')}</p></div></div>
        {totalIssues === 0 && <div className="empty-mini"><CheckCircle2 size={16}/> {t('measurement.healthNone')}</div>}
        <div className="health-list">
          {setupIssues.map(issue => { const copy = healthText(issue); const id = `workspace:${issue.id}`; return <div className={`health-item health-${issue.severity}`} key={issue.id}>
            <div className="health-item-main static"><SeverityIcon severity={issue.severity}/><span><strong>{copy.title}</strong><small>{copy.detail}</small></span></div>
            <div className="health-item-actions"><button className="button compact" disabled={backlogIds.has(id)} onClick={() => addToBacklog(undefined, issue)}>{backlogIds.has(id) ? t('backlog.added') : t('backlog.add')}</button></div>
          </div>; })}
          {journeyIssues.map(({ journey, issue }) => { const copy = healthText(issue); const id = `${journey.id}:${issue.id}`; return <div className={`health-item health-${issue.severity}`} key={id}>
            <button className="health-item-main" onClick={() => onOpenNode(journey, issue.nodeId)}><SeverityIcon severity={issue.severity}/><span><strong>{copy.title}</strong><small>{journey.name} · {copy.detail}</small></span></button>
            <div className="health-item-actions"><button className="button compact" disabled={backlogIds.has(id)} onClick={() => addToBacklog(journey, issue)}>{backlogIds.has(id) ? t('backlog.added') : t('backlog.add')}</button></div>
          </div>; })}
        </div>
      </div>
    </div>

    <div className="settings-card measurement-table-card">
      <div className="card-heading-row"><div><h3>{t('measurement.events')}</h3><p>{tf('measurement.eventsCount', { count: visible.length, total: rows.length })}</p></div>
        <div className="table-filters">
          <select value={journeyFilter} onChange={event => setJourneyFilter(event.target.value)} aria-label={t('measurement.filterJourney')}><option value="">{t('measurement.allJourneys')}</option>{ws.journeys.map(journey => <option key={journey.id} value={journey.id}>{journey.name}</option>)}</select>
          <select value={platformFilter} onChange={event => setPlatformFilter(event.target.value)} aria-label={t('measurement.filterPlatform')}><option value="">{t('measurement.allPlatforms')}</option>{platforms.map(platform => <option key={platform}>{platform}</option>)}</select>
          <label className="toggle-inline"><input type="checkbox" checked={gapsOnly} onChange={event => setGapsOnly(event.target.checked)}/><span>{t('measurement.gapsOnly')}</span></label>
        </div>
      </div>
      {rows.length === 0 ? <div className="empty-state compact"><Activity size={28}/><h3>{t('measurement.emptyTitle')}</h3><p>{t('measurement.emptyText')}</p></div> : <div className="table-scroll"><table className="data-table measurement-table">
        <thead><tr><th>{t('measurement.col.step')}</th><th>{t('measurement.col.platform')}</th><th>{t('measurement.col.event')}</th><th>{t('measurement.col.details')}</th><th>{t('measurement.col.consent')}</th><th>{t('measurement.col.status')}</th></tr></thead>
        <tbody>{visible.map((row, index) => { const journey = ws.journeys.find(item => item.id === row.journeyId)!; return <tr key={`${row.nodeId}-${index}`} onClick={() => onOpenNode(journey, row.nodeId)} className={row.status === 'gap' ? 'row-gap' : ''}>
          <td><strong>{row.step}</strong><small>{journey.name} · {nodeType(row.stepType as Journey['nodes'][number]['data']['type'])}</small></td>
          <td>{row.platform || <span className="muted-cell">–</span>}</td>
          <td>{row.event ? <code>{row.event}</code> : <span className="muted-cell">{row.utm ? `UTM: ${row.utm}` : t('measurement.noEvent')}</span>}{row.parameters && <small className="param-summary">{row.parameters}</small>}</td>
          <td className="flag-cell">{row.keyEvent === 'yes' && <span className="flag">{t('measure.keyEventShort')}</span>}{row.metaCapi === 'yes' && <span className="flag">CAPI</span>}{row.dedupKey && <span className="flag">dedup</span>}{row.adsConversion && <span className="flag">{row.adsConversion}</span>}{row.enhancedConversions === 'yes' && <span className="flag">EC</span>}</td>
          <td>{row.consent ? <span className="consent-summary">{row.consent}</span> : row.platform && !/^(crm|manual|bigquery|other)$/i.test(row.platform) ? <span className="status-pill status-missing">{t('measurement.noConsent')}</span> : <span className="muted-cell">–</span>}</td>
          <td><span className={`status-pill status-${row.status.replace(' ', '-')}`}>{row.status === 'gap' ? t('measurement.gap') : row.status === 'utm only' ? t('measurement.utmOnly') : t(`trackingStatus.${row.status}`)}</span></td>
        </tr>; })}</tbody>
      </table></div>}
      <p className="muted-small">{t('measurement.privacyNote')}</p>
    </div>
  </section>;
}
