'use client';
import { useEffect, useState } from 'react';
import { PROJECTS, type ProjectId } from '@/content/projects';
import { track } from '@/lib/client/analytics';
import { useSelection } from './SelectionProvider';

export interface BrochureOffer {
  project: ProjectId;
  projectName: string;
  available: boolean;
  label: string;
}

const REF_KEY = 'trinity:lead-ref';

/** The lead reference is opaque (no personal data) and lets repeat downloads reuse the same enquiry. */
export function rememberLeadRef(id: string) {
  try {
    localStorage.setItem(REF_KEY, id);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('trinity:lead-ref'));
}

export function useLeadRef(): string | null {
  const [ref, setRef] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        setRef(localStorage.getItem(REF_KEY));
      } catch {
        setRef(null);
      }
    };
    read();
    window.addEventListener('trinity:lead-ref', read);
    return () => window.removeEventListener('trinity:lead-ref', read);
  }, []);
  return ref;
}

export function brochureHref(project: ProjectId, leadId: string) {
  return `/api/brochure/${project}?ref=${encodeURIComponent(leadId)}`;
}

function RequestBrochure({ leadId, project, uiLocation }: { leadId: string; project: ProjectId; uiLocation: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const name = PROJECTS[project].name;
  if (state === 'done') {
    return (
      <p className="brochure__done" role="status">
        Brochure requested. Trinity’s sales team will send the {name} brochure to you.
      </p>
    );
  }
  return (
    <div>
      <button
        type="button"
        className="btn btn--ghost"
        disabled={state === 'sending'}
        onClick={async () => {
          setState('sending');
          try {
            const res = await fetch('/api/brochure-request', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ leadId, project }),
            });
            setState(res.ok ? 'done' : 'error');
          } catch {
            setState('error');
          }
          void uiLocation;
        }}
      >
        {state === 'sending' ? 'Requesting…' : `Request the ${name} brochure`}
      </button>
      {state === 'error' && (
        <p className="field__error" role="alert">
          We could not send the request. Please try again.
        </p>
      )}
    </div>
  );
}

export function BrochureOffers({ leadId, offers, uiLocation }: { leadId: string; offers: BrochureOffer[]; uiLocation: string }) {
  if (!offers?.length) return null;
  return (
    <div className="brochure">
      <p className="brochure__title">Brochure</p>
      <ul className="brochure__list">
        {offers.map((o) => (
          <li key={o.project}>
            {o.available ? (
              <a
                className="btn btn--ghost"
                href={brochureHref(o.project, leadId)}
                download
                onClick={() => track('brochure_download', { project: o.project, ui_location: uiLocation, file_name: `${o.project}-brochure.pdf` })}
              >
                Download the {o.projectName} brochure (PDF)
              </a>
            ) : (
              <RequestBrochure leadId={leadId} project={o.project} uiLocation={uiLocation} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Brochure control for a project outside the form: direct download if the buyer has already enquired. */
export function BrochureButton({ project, uiLocation }: { project: ProjectId; uiLocation: string }) {
  const ref = useLeadRef();
  const { openEnquiry } = useSelection();
  const p = PROJECTS[project];
  if (ref && p.brochure) {
    return (
      <a
        className="btn btn--ghost"
        href={brochureHref(project, ref)}
        download
        onClick={() => track('brochure_download', { project, ui_location: uiLocation, file_name: `${project}-brochure.pdf` })}
      >
        Download brochure
      </a>
    );
  }
  return (
    <button type="button" className="btn btn--ghost" onClick={() => openEnquiry({ intent: 'brochure', project, formLocation: `${uiLocation}:brochure` })}>
      {p.brochure ? 'Get the brochure' : 'Request brochure'}
    </button>
  );
}
