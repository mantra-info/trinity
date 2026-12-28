'use client';
import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { PROJECTS, isProjectId } from '@/content/projects';
import { track } from '@/lib/client/analytics';
import { onConsentChange, readConsent, writeConsent, type ConsentState } from '@/lib/client/consent';
import { whatsappMessage, whatsappUrl } from '@/lib/client/whatsapp';
import { useSelection } from './SelectionProvider';
import { EnquiryForm } from './EnquiryForm';
import { CloseButton, Modal } from './Modal';
import { WhatsAppIcon } from './Icons';

/** Enquiry form: a full sheet from the page's buttons, or the short form opened once by <TimedEnquiry>. */
export function EnquiryDialog() {
  const { enquiry, closeEnquiry, view } = useSelection();
  const req = enquiry;
  const project = req?.project ?? view ?? 'help';
  const title =
    req?.intent === 'visit'
      ? 'Request a site visit'
      : req?.intent === 'brochure'
        ? 'Get the brochure'
        : isProjectId(project)
          ? PROJECTS[project].priceAction
          : 'Get pricing and availability';
  return (
    <Modal open={!!req} onClose={closeEnquiry} labelledBy="enquiry-dialog-title" className={req?.compact ? 'modal--small' : 'modal--sheet'}>
      {req && (
        <div className="sheet">
          <div className="sheet__head">
            <h2 id="enquiry-dialog-title" className="h3">
              {title}
            </h2>
            <CloseButton onClick={closeEnquiry} />
          </div>
          <EnquiryForm
            key={JSON.stringify(req)}
            variant={req.compact ? 'compact' : 'full'}
            formLocation={req.formLocation}
            defaults={{ intent: req.intent, project, bhk: req.bhk ?? null, planId: req.planId ?? null }}
            onDone={closeEnquiry}
          />
        </div>
      )}
    </Modal>
  );
}

/** Previewable WhatsApp message built from the buyer's selection. Opening WhatsApp never sends it. */
export function WhatsAppDialog() {
  const { whatsappFrom, closeWhatsApp, config, view, bhk, bhkChosen, planId } = useSelection();
  const [text, setText] = useState('');
  useEffect(() => {
    if (whatsappFrom) setText(whatsappMessage({ project: view, bhk: bhkChosen ? bhk : null, planId }));
  }, [whatsappFrom, view, bhk, bhkChosen, planId]);
  if (!config.whatsappNumber) return null;
  return (
    <Modal open={!!whatsappFrom} onClose={closeWhatsApp} labelledBy="wa-title" className="modal--small">
      <div className="sheet">
        <div className="sheet__head">
          <h2 id="wa-title" className="h3">
            Message Trinity on WhatsApp
          </h2>
          <CloseButton onClick={closeWhatsApp} />
        </div>
        <label className="field__label" htmlFor="wa-text">
          Your message (you can edit it)
        </label>
        <textarea id="wa-text" className="input wa__text" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        <p className="field__hint">WhatsApp opens with this message ready. Nothing is sent until you press send in WhatsApp.</p>
        <a
          className="btn btn--primary btn--block"
          href={whatsappUrl(config.whatsappNumber, text)}
          target="_blank"
          rel="noopener"
          onClick={() => {
            track('whatsapp_click', { project: view ?? 'general', bhk: bhkChosen ? bhk : undefined, plan_id: planId ?? undefined, ui_location: whatsappFrom ?? 'unknown' });
            closeWhatsApp();
          }}
        >
          <WhatsAppIcon /> Open WhatsApp
        </a>
      </div>
    </Modal>
  );
}

/**
 * Consent banner + tag loading. GTM loads only after analytics or advertising
 * consent; the Meta Pixel only after advertising consent. Declining still allows
 * every enquiry to be sent.
 */
export function ConsentAndTags() {
  const { config } = useSelection();
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [panel, setPanel] = useState(false);
  const [choice, setChoice] = useState({ analytics: false, ads: false });
  const hasTags = !!(config.gtmId || config.metaPixelId);

  useEffect(() => {
    const c = readConsent();
    setConsent(c);
    setChoice({ analytics: c.analytics, ads: c.ads });
    const off = onConsentChange(setConsent);
    const open = () => setPanel(true);
    window.addEventListener('trinity:consent-open', open);
    return () => {
      off();
      window.removeEventListener('trinity:consent-open', open);
    };
  }, []);

  // Google Consent Mode v2: denied by default, then updated to the stored choice.
  const defaultPushed = useRef(false);
  useEffect(() => {
    if (!consent) return;
    if (!defaultPushed.current) {
      gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
      defaultPushed.current = true;
    }
    if (consent.decided) {
      gtag('consent', 'update', {
        analytics_storage: consent.analytics ? 'granted' : 'denied',
        ad_storage: consent.ads ? 'granted' : 'denied',
        ad_user_data: consent.ads ? 'granted' : 'denied',
        ad_personalization: consent.ads ? 'granted' : 'denied',
      });
    }
  }, [consent]);

  const save = (analytics: boolean, ads: boolean) => {
    writeConsent(analytics, ads);
    setPanel(false);
  };

  const showBanner = hasTags && consent !== null && (!consent.decided || panel);
  const loadGtm = !!config.gtmId && !!consent && (consent.analytics || consent.ads);
  const loadPixel = !!config.metaPixelId && !!consent?.ads;

  return (
    <>
      {showBanner && (
        <div className="consent" role="region" aria-label="Cookie choices">
          <p className="consent__text">
            We use optional analytics and advertising cookies to measure which campaigns help buyers. Your enquiry works either way.{' '}
            <a href={config.links.privacy} target="_blank" rel="noopener">
              Privacy policy
            </a>
          </p>
          {panel && (
            <div className="consent__choices">
              <label className="check">
                <input type="checkbox" checked={choice.analytics} onChange={(e) => setChoice((c) => ({ ...c, analytics: e.target.checked }))} />
                <span>Analytics (Google Analytics)</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={choice.ads} onChange={(e) => setChoice((c) => ({ ...c, ads: e.target.checked }))} />
                <span>Advertising measurement (Google Ads, Meta)</span>
              </label>
            </div>
          )}
          <div className="consent__actions">
            {panel ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => save(choice.analytics, choice.ads)}>
                Save choices
              </button>
            ) : (
              <>
                <button type="button" className="btn btn--primary btn--sm" onClick={() => save(true, true)}>
                  Accept all
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => save(false, false)}>
                  Decline optional
                </button>
                <button type="button" className="link-btn" onClick={() => setPanel(true)}>
                  Choose
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {loadGtm && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(config.gtmId)});`}
        </Script>
      )}
      {loadPixel && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(config.metaPixelId)});fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}

/** gtag() must push the real `arguments` object; GTM ignores plain arrays for consent commands. */
function gtag(..._args: unknown[]): void {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}
