import { useMemo } from 'react';
import type { Journey } from '../../types/domain';
import { useI18n } from '../../i18n';
import { journeySvg } from '../../lib/journeyImageExport';

export function JourneyPrintSheet({ journey }: { journey: Journey }) {
  const { t, status, nodeType, stage, language } = useI18n();
  const diagram = useMemo(() => journeySvg(journey, language), [journey, language]);
  const detailNodes = journey.nodes.filter(node => {
    const url = node.data.url || node.data.landingPage;
    return Boolean(url || node.data.tracking.length || node.data.creatives.length || node.data.description);
  });

  return <section className="journey-print-sheet print-only">
    <header className="print-report-head">
      <div>
        <div className="print-brand">Journey Studio by Famme</div>
        <h1>{journey.name}</h1>
        <p>{status(journey.status)} · {journey.scope} · {journey.nodes.length} {t('journeys.nodes')} · {journey.edges.length} {t('journeys.connections')}</p>
      </div>
      <div className="print-report-meta"><span>{journey.audience || journey.product || 'Journey architecture'}</span><strong>{new Date().toLocaleDateString(language === 'da' ? 'da-DK' : 'en-GB')}</strong></div>
    </header>

    {/* The generated SVG contains only fixed markup, numeric geometry and escaped text. */}
    <div className="print-graph-frame" dangerouslySetInnerHTML={{ __html: diagram }} />

    {detailNodes.length > 0 && <section className="print-detail-section">
      <div className="print-section-heading">{t('viewer.details')}</div>
      <div className="print-detail-grid">
        {detailNodes.map(node => {
          const url = node.data.url || node.data.landingPage;
          return <article className="print-detail-card" key={node.id}>
            <div className="print-detail-card-head"><strong>{node.data.label}</strong><span>{nodeType(node.data.type)} · {stage(node.data.stage)}</span></div>
            {node.data.description && <p>{node.data.description}</p>}
            {url && <div className="print-detail-line"><b>URL</b><span>{url}</span></div>}
            {node.data.tracking.length > 0 && <div className="print-detail-line"><b>{t('viewer.tracking')}</b><span>{node.data.tracking.map(item => `${item.platform}: ${item.event || 'Signal'} (${item.status})`).join(' · ')}</span></div>}
            {node.data.creatives.length > 0 && <>
              <div className="print-detail-line"><b>{t('viewer.creatives')}</b><span>{node.data.creatives.map(item => `${item.name || 'Creative'}${item.format ? ` [${item.format}]` : ''}`).join(' · ')}</span></div>
              {node.data.creatives.some(item => item.imageDataUrl || item.imageUrl) && <div className="print-creative-thumbs">{node.data.creatives.filter(item => item.imageDataUrl || item.imageUrl).slice(0, 3).map(item => <figure key={item.id}><img src={item.imageDataUrl || item.imageUrl} alt={item.name || 'Creative preview'}/><figcaption>{item.name || 'Creative'}</figcaption></figure>)}</div>}
            </>}
          </article>;
        })}
      </div>
    </section>}

    <footer className="print-report-footer"><span>Journey Studio by Famme · Designed &amp; developed by Mikkel Famme</span><span>{journey.name}</span></footer>
  </section>;
}
