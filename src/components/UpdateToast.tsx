import { useEffect } from 'react';
import { CheckCircle2, DownloadCloud, Loader2, X } from 'lucide-react';
import { APP_VERSION } from '../lib/appMeta';
import { useAppUpdate } from '../lib/useAppUpdate';
import { confirmDiscardUnsaved } from '../lib/unsavedGuard';
import { useI18n } from '../i18n';

export function UpdateToast() {
  const { updateAvailable, offlineReady, updating, applyUpdate, dismissOfflineReady } = useAppUpdate();
  const { t, tf } = useI18n();
  // "Ready offline" is informational only, so it closes itself instead of covering content.
  useEffect(() => {
    if (!offlineReady || updateAvailable) return;
    const timer = window.setTimeout(dismissOfflineReady, 6000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, updateAvailable, dismissOfflineReady]);
  if (!updateAvailable && !offlineReady) return null;

  if (updateAvailable) {
    return <aside className="update-toast" role="status" aria-live="polite">
      <div className="update-toast-icon"><DownloadCloud size={18}/></div>
      <div className="update-toast-copy">
        <strong>{t('update.title')}</strong>
        <span>{t('update.text')}</span>
      </div>
      <button className="button primary compact" onClick={()=>{ if (confirmDiscardUnsaved()) void applyUpdate(); }} disabled={updating}>
        {updating ? <><Loader2 size={14}/> {t('update.updating')}</> : t('update.now')}
      </button>
    </aside>;
  }

  return <aside className="update-toast offline-ready" role="status" aria-live="polite">
    <div className="update-toast-icon"><CheckCircle2 size={18}/></div>
    <div className="update-toast-copy"><strong>{t('update.offlineTitle')}</strong><span>{tf('update.offlineText', { version: APP_VERSION })}</span></div>
    <button className="icon-button" onClick={dismissOfflineReady} aria-label={t('common.close')}><X size={15}/></button>
  </aside>;
}
