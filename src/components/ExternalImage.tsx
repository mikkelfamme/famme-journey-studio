import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useI18n } from '../i18n';
import { hostOf } from '../lib/measurement';

/**
 * Shows an image the user stored locally (data URL) right away. An image referenced by an
 * external URL is only requested after an explicit click, and without a referrer, so opening a
 * journey never contacts a third-party server on its own.
 */
export function ExternalImage({ dataUrl, url, alt, className }: { dataUrl?: string; url?: string; alt: string; className?: string }) {
  const { t, tf } = useI18n();
  const [allowed, setAllowed] = useState(false);
  if (dataUrl) return <img className={className} src={dataUrl} alt={alt}/>;
  if (!url) return null;
  if (!allowed) {
    return <button type="button" className={`external-image-gate ${className ?? ''}`} onClick={() => setAllowed(true)} title={t('image.externalHelp')}>
      <ImageOff size={16}/>
      <span><strong>{t('image.externalShow')}</strong><small>{tf('image.externalFrom', { host: hostOf(url) || url })}</small></span>
    </button>;
  }
  return <img className={className} src={url} alt={alt} referrerPolicy="no-referrer" loading="lazy"/>;
}
