import { RefreshCw, TriangleAlert } from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext';
import { useI18n } from '../i18n';
import { confirmDiscardUnsaved } from '../lib/unsavedGuard';

/** Shown when another tab or window saved the workspace after this tab loaded it. */
export function ExternalChangeBanner() {
  const { externalChangeAt, reloadFromStorage } = useWorkspace();
  const { t } = useI18n();
  if (!externalChangeAt) return null;
  return <aside className="external-change-banner" role="alert">
    <TriangleAlert size={17} aria-hidden="true"/>
    <div><strong>{t('multitab.title')}</strong><span>{t('multitab.text')}</span></div>
    <button className="button primary compact" onClick={() => { if (confirmDiscardUnsaved()) void reloadFromStorage(); }}><RefreshCw size={14}/> {t('multitab.reload')}</button>
  </aside>;
}
