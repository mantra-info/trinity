'use client';
import { track } from '@/lib/client/analytics';
import { useSelection } from './SelectionProvider';
import { PhoneIcon, WhatsAppIcon, WhatsAppMark } from './Icons';

export function PhoneLink({ uiLocation, className = '', children }: { uiLocation: string; className?: string; children?: React.ReactNode }) {
  const { config, view } = useSelection();
  return (
    <a className={className} href={`tel:${config.phone.tel}`} onClick={() => track('phone_click', { project: view ?? 'general', ui_location: uiLocation })}>
      {children ?? (
        <>
          <PhoneIcon /> <span>{config.phone.display}</span>
        </>
      )}
    </a>
  );
}

/** Opens a preview of the prefilled message first; nothing is sent automatically. */
export function WhatsAppButton({ uiLocation, className = '', children }: { uiLocation: string; className?: string; children?: React.ReactNode }) {
  const { config, openWhatsApp } = useSelection();
  if (!config.whatsappNumber) return null;
  return (
    <button type="button" className={className} onClick={() => openWhatsApp(uiLocation)} aria-haspopup="dialog">
      {children ?? (
        <>
          <WhatsAppIcon /> <span>WhatsApp</span>
        </>
      )}
    </button>
  );
}

/** Desktop only: phones have WhatsApp in the bottom bar. */
export function WhatsAppFloat() {
  return (
    <WhatsAppButton uiLocation="floating_button" className="whatsapp-float">
      <WhatsAppMark />
      <span className="visually-hidden">Chat on WhatsApp</span>
    </WhatsAppButton>
  );
}
