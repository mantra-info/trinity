'use client';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type { CountryCode } from 'libphonenumber-js/min';
import {
  PROJECTS,
  enquiryProjectLabel,
  findPlan,
  isProjectId,
  visiblePlans,
  type Bhk,
  type EnquiryProject,
} from '@/content/projects';
import {
  VISIT_SLOTS,
  VISIT_WINDOW_DAYS,
  addDays,
  todayInIndia,
  validateLead,
  type Delivery,
  type FieldErrors,
  type Intent,
  type LeadInput,
} from '@/lib/lead-schema';
import { captureAttribution, gaClientId, metaCookies } from '@/lib/client/attribution';
import { readConsent } from '@/lib/client/consent';
import { trackLeadOnce } from '@/lib/client/analytics';
import { PhoneField } from './PhoneField';
import { useSelection } from './SelectionProvider';
import { BrochureOffers, rememberLeadRef, type BrochureOffer } from './Brochure';

interface Defaults {
  intent: Intent;
  project: EnquiryProject;
  bhk: Bhk | null;
  planId: string | null;
}

interface Success {
  leadId: string;
  firstName: string;
  project: EnquiryProject;
  intent: Intent;
  brochures: BrochureOffer[];
  testMode: boolean;
}

const INTENT_LABEL: Record<Intent, string> = {
  pricing: 'Get pricing and availability',
  visit: 'Request a site visit',
  brochure: 'Get the brochure',
};

const DELIVERY_LABEL: Record<Delivery, string> = { call: 'Phone call', whatsapp: 'WhatsApp', email: 'Email' };

function newKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function slotLabel(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

export function EnquiryForm({
  variant = 'full',
  formLocation,
  defaults,
  syncWithSelection = false,
  headingId,
  title,
  onDone,
}: {
  variant?: 'full' | 'compact';
  formLocation: string;
  defaults: Defaults;
  /** Inline forms follow project/plan switches made elsewhere on the page. */
  syncWithSelection?: boolean;
  headingId?: string;
  title?: string;
  onDone?: () => void;
}) {
  const { config, view, planId: selectedPlanId, openEnquiry } = useSelection();
  const uid = useId();
  const f = (name: string) => `${uid}-${name}`;

  const [intent, setIntent] = useState<Intent>(defaults.intent);
  const [project, setProject] = useState<EnquiryProject>(defaults.project);
  const [bhk, setBhk] = useState<'' | '3' | '4'>(defaults.bhk ? (String(defaults.bhk) as '3' | '4') : '');
  const [planId, setPlanId] = useState<string | null>(defaults.planId);
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState('');
  const [country, setCountry] = useState<CountryCode>('IN');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [delivery, setDelivery] = useState<Delivery>('call');
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('');
  const [marketing, setMarketing] = useState(false);
  const [website, setWebsite] = useState('');

  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error' | 'success'>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<Success | null>(null);
  const keyRef = useRef<string>('');
  const pendingRetry = useRef(false);
  const inFlight = useRef(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  if (!keyRef.current) keyRef.current = newKey();

  // Follow project / plan switches made elsewhere on the page (brief: switching projects changes every related form).
  const syncKey = `${view ?? 'general'}|${selectedPlanId ?? ''}`;
  const firstSync = useRef(true);
  useEffect(() => {
    if (!syncWithSelection) return;
    if (firstSync.current) {
      firstSync.current = false;
      return;
    }
    const plan = findPlan(selectedPlanId);
    setProject(view ?? 'help');
    setPlanId(plan && plan.project === view ? plan.id : null);
    if (plan) setBhk(String(plan.bhk) as '3' | '4');
    setErrors((e) => ({ ...e, project: undefined, planId: undefined }));
  }, [syncKey, syncWithSelection, view, selectedPlanId]);

  const plan = findPlan(planId);
  const planOptions = useMemo(() => (isProjectId(project) ? visiblePlans(project, bhk ? (Number(bhk) as Bhk) : undefined) : []), [project, bhk]);

  const changeProject = (p: EnquiryProject) => {
    setProject(p);
    if (plan && plan.project !== p) setPlanId(null);
  };
  const changeBhk = (b: '' | '3' | '4') => {
    setBhk(b);
    if (plan && b && String(plan.bhk) !== b) setPlanId(null);
  };

  const summary = useMemo(() => {
    const parts = [enquiryProjectLabel(project)];
    if (plan) parts.push(`${plan.name} · ${plan.bhk} BHK`, plan.floorVariant);
    else if (bhk) parts.push(`${bhk} BHK`);
    return parts;
  }, [project, plan, bhk]);

  const today = todayInIndia();
  const describedBy = (field: keyof FieldErrors, hint?: string) => [hint, errors[field] ? f(`${field}-error`) : null].filter(Boolean).join(' ') || undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (inFlight.current) return; // a double tap never sends twice
    const attr = captureAttribution();
    const consent = readConsent();
    const payload: LeadInput = {
      idempotencyKey: keyRef.current,
      name,
      phoneCountry: country,
      phone,
      email,
      delivery,
      project,
      bhk,
      planId,
      intent,
      visitDate,
      visitTime,
      marketingConsent: marketing,
      website,
      context: {
        landingProject: attr.landingProject,
        viewProject: view,
        formLocation,
        utm: attr.utm,
        clickIds: attr.clickIds,
        landingPath: attr.landingPath,
        landedAt: attr.landedAt,
        consent: { analytics: consent.analytics, ads: consent.ads },
        gaClientId: consent.analytics ? gaClientId() : null,
        ...(consent.ads ? metaCookies(attr.clickIds.fbclid) : { fbp: null, fbc: null }),
      },
    };

    const local = validateLead(payload);
    if (!local.ok) {
      setErrors(local.errors);
      if (local.errors.project || local.errors.planId || local.errors.bhk) setEditing(true);
      setStatus('error');
      setFormError('Please check the highlighted fields.');
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    inFlight.current = true;
    setStatus('submitting');
    setErrors({});
    setFormError(null);
    const isRetry = pendingRetry.current;
    pendingRetry.current = true;
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) {
        // Recoverable: keep every entered value and the same idempotency key.
        if (res.status === 422 && body.fieldErrors) {
          setErrors(body.fieldErrors);
          pendingRetry.current = false;
        }
        setFormError(body.error ?? 'We could not send your enquiry. Your details are still here. Please try again.');
        setStatus('error');
        requestAnimationFrame(() => errorSummaryRef.current?.focus());
        return;
      }
      pendingRetry.current = false;
      const s: Success = { leadId: body.leadId, firstName: body.firstName, project: body.project, intent: body.intent, brochures: body.brochures, testMode: body.testMode };
      rememberLeadRef(s.leadId);
      // Primary conversion only for a newly accepted enquiry (or a retry whose first response never arrived).
      if (body.created || isRetry) {
        trackLeadOnce(
          s.leadId,
          {
            enquiry_project: project,
            campaign_project: attr.landingProject,
            project: view ?? undefined,
            bhk: bhk || undefined,
            plan_id: planId ?? undefined,
            floor_variant: plan?.floorVariantId,
            lead_action: intent,
            form_location: formLocation,
            test_mode: s.testMode,
          },
          intent === 'visit',
        );
      }
      setSuccess(s);
      setStatus('success');
      requestAnimationFrame(() => successRef.current?.focus());
    } catch {
      setFormError(`We could not reach our server. Your details are still here. Check your connection and try again, or call ${config.phone.display}.`);
      setStatus('error');
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
    } finally {
      inFlight.current = false;
    }
  }

  function reset() {
    keyRef.current = newKey();
    pendingRetry.current = false;
    setSuccess(null);
    setStatus('idle');
    setVisitDate('');
    setVisitTime('');
  }

  if (status === 'success' && success) {
    const projectName = isProjectId(success.project) ? PROJECTS[success.project].name : null;
    let message: string;
    if (success.intent === 'visit') {
      message = projectName
        ? `Thanks, ${success.firstName}. Trinity’s sales team will contact you to confirm your visit to ${projectName}.`
        : `Thanks, ${success.firstName}. Trinity’s sales team will contact you to confirm your visit.`;
    } else if (success.intent === 'pricing') {
      message = `Thanks, ${success.firstName}. Trinity’s sales team will share the current quote and available floors${projectName ? ` for ${projectName}` : ''}.`;
    } else {
      message = `Thanks, ${success.firstName}. Your enquiry has been received.`;
    }
    return (
      <div className="form-success" ref={successRef} tabIndex={-1} role="status" aria-live="polite">
        {success.testMode && <p className="test-flag">Test mode · not sent to sales</p>}
        <h3 className="form-success__title">{message}</h3>
        <p className="form-success__ref">
          Your reference: <strong>{success.leadId}</strong>
        </p>
        <BrochureOffers leadId={success.leadId} offers={success.brochures} uiLocation={formLocation} />
        <div className="form-success__actions">
          <button type="button" className="btn btn--ghost" onClick={reset}>
            Send another enquiry
          </button>
          {onDone && (
            <button type="button" className="btn btn--quiet" onClick={onDone}>
              Close
            </button>
          )}
        </div>
      </div>
    );
  }

  const compact = variant === 'compact';
  const errorList = Object.entries(errors).filter(([, v]) => v) as [keyof FieldErrors, string][];
  const submitLabel = compact && isProjectId(project) ? (project === 'nova' ? 'Get Nova pricing' : 'Get Lakeview pricing') : INTENT_LABEL[intent];

  return (
    <form className={`enquiry enquiry--${variant}`} onSubmit={submit} noValidate aria-labelledby={headingId} aria-busy={status === 'submitting'}>
      {title && (
        <h3 className="enquiry__title" id={headingId}>
          {title}
        </h3>
      )}
      {config.testMode && <p className="test-flag">Test mode · enquiries stay on this server</p>}

      {(formError || errorList.length > 0) && (
        <div className="error-summary" role="alert" tabIndex={-1} ref={errorSummaryRef}>
          <p className="error-summary__title">{formError ?? 'Please check the highlighted fields.'}</p>
          {errorList.length > 0 && (
            <ul>
              {errorList.map(([field, msg]) => (
                <li key={field}>
                  <a href={`#${f(field === 'phone' ? 'phone' : field)}`}>{msg}</a>
                </li>
              ))}
            </ul>
          )}
          {status === 'error' && !errorList.length && (
            <p>
              Or call <a href={`tel:${config.phone.tel}`}>{config.phone.display}</a>.
            </p>
          )}
        </div>
      )}

      {/* Selected property and plan, with an Edit control */}
      <div className="selection-summary">
        <div>
          <span className="selection-summary__label">Your selection</span>
          <span className="selection-summary__value">{summary.join(' · ')}</span>
        </div>
        <button type="button" className="link-btn" aria-expanded={editing} aria-controls={f('selection')} onClick={() => setEditing((v) => !v)}>
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>

      <div id={f('selection')} hidden={!editing} className="selection-edit">
        <fieldset className="field" aria-describedby={describedBy('project')}>
          <legend className="field__label">
            Project <span className="req">required</span>
          </legend>
          <div className="choice-grid choice-grid--2">
            {(['nova', 'lakeview', 'both', 'help'] as EnquiryProject[]).map((p) => (
              <label key={p} className="choice">
                <input type="radio" name={f('project')} id={p === 'nova' ? f('project') : undefined} value={p} checked={project === p} onChange={() => changeProject(p)} />
                <span>{p === 'nova' ? 'Trinity Nova · Kakkanad' : p === 'lakeview' ? 'Trinity Lakeview · Kundannoor' : enquiryProjectLabel(p)}</span>
              </label>
            ))}
          </div>
          {errors.project && (
            <p className="field__error" id={f('project-error')}>
              {errors.project}
            </p>
          )}
        </fieldset>

        <fieldset className="field">
          <legend className="field__label">
            Bedrooms <span className="opt">optional</span>
          </legend>
          <div className="choice-grid choice-grid--3">
            {(
              [
                ['3', '3 BHK'],
                ['4', '4 BHK'],
                ['', 'Not sure'],
              ] as const
            ).map(([v, l]) => (
              <label key={l} className="choice">
                <input type="radio" name={f('bhk')} value={v} checked={bhk === v} onChange={() => changeBhk(v)} />
                <span>{l}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {isProjectId(project) && (
          <div className="field">
            <label className="field__label" htmlFor={f('planId')}>
              Floor plan <span className="opt">optional</span>
            </label>
            <select
              id={f('planId')}
              className="input"
              value={planId ?? ''}
              aria-invalid={!!errors.planId}
              aria-describedby={describedBy('planId')}
              onChange={(e) => setPlanId(e.target.value || null)}
            >
              <option value="">No specific plan</option>
              {planOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.bhk} BHK · {p.floorLabel ? `${p.floorLabel} · ` : ''}
                  {p.areas.approximate ? 'approx. ' : ''}
                  {p.areas.saleable.toLocaleString('en-IN')} sq. ft. saleable
                </option>
              ))}
            </select>
            {errors.planId && (
              <p className="field__error" id={f('planId-error')}>
                {errors.planId}
              </p>
            )}
          </div>
        )}
      </div>

      {!compact && (
        <fieldset className="field">
          <legend className="field__label">I’d like to</legend>
          <div className="choice-grid choice-grid--3">
            {(Object.keys(INTENT_LABEL) as Intent[]).map((i) => (
              <label key={i} className="choice">
                <input type="radio" name={f('intent')} value={i} checked={intent === i} onChange={() => setIntent(i)} />
                <span>{i === 'pricing' ? 'Get pricing' : i === 'visit' ? 'Visit the site' : 'Get the brochure'}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className={compact ? 'enquiry__row' : undefined}>
        <div className="field">
          <label className="field__label" htmlFor={f('name')}>
            Name <span className="req">required</span>
          </label>
          <input
            id={f('name')}
            className="input"
            autoComplete="name"
            value={name}
            required
            aria-required="true"
            aria-invalid={!!errors.name}
            aria-describedby={describedBy('name')}
            onChange={(e) => setName(e.target.value)}
          />
          {errors.name && (
            <p className="field__error" id={f('name-error')}>
              {errors.name}
            </p>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor={f('phone')}>
            Phone <span className="req">required</span>
          </label>
          <PhoneField
            id={f('phone')}
            country={country}
            onCountry={setCountry}
            value={phone}
            onChange={setPhone}
            error={errors.phone}
            describedBy={describedBy('phone')}
          />
          {errors.phone && (
            <p className="field__error" id={f('phone-error')}>
              {errors.phone}
            </p>
          )}
        </div>
      </div>

      {!compact && intent === 'visit' && (
        <div className="enquiry__row">
          <div className="field">
            <label className="field__label" htmlFor={f('visitDate')}>
              Preferred date <span className="req">required</span>
            </label>
            <input
              id={f('visitDate')}
              type="date"
              className="input"
              min={today}
              max={addDays(today, VISIT_WINDOW_DAYS)}
              value={visitDate}
              aria-invalid={!!errors.visitDate}
              aria-describedby={describedBy('visitDate', f('visit-hint'))}
              onChange={(e) => setVisitDate(e.target.value)}
            />
            {errors.visitDate && (
              <p className="field__error" id={f('visitDate-error')}>
                {errors.visitDate}
              </p>
            )}
          </div>
          <div className="field">
            <label className="field__label" htmlFor={f('visitTime')}>
              Preferred time (India time) <span className="req">required</span>
            </label>
            <select
              id={f('visitTime')}
              className="input"
              value={visitTime}
              aria-invalid={!!errors.visitTime}
              aria-describedby={describedBy('visitTime', f('visit-hint'))}
              onChange={(e) => setVisitTime(e.target.value)}
            >
              <option value="">Choose a time</option>
              {VISIT_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {slotLabel(s)} IST
                </option>
              ))}
            </select>
            {errors.visitTime && (
              <p className="field__error" id={f('visitTime-error')}>
                {errors.visitTime}
              </p>
            )}
          </div>
          <p className="field__hint enquiry__full" id={f('visit-hint')}>
            This records your preference. The sales team will call to confirm the appointment.
          </p>
        </div>
      )}

      {!compact && (
        <>
          <fieldset className="field">
            <legend className="field__label">Send details by</legend>
            <div className="choice-grid choice-grid--3">
              {(Object.keys(DELIVERY_LABEL) as Delivery[]).map((d) => (
                <label key={d} className="choice">
                  <input type="radio" name={f('delivery')} value={d} checked={delivery === d} onChange={() => setDelivery(d)} />
                  <span>{DELIVERY_LABEL[d]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label className="field__label" htmlFor={f('email')}>
              Email {delivery === 'email' ? <span className="req">required</span> : <span className="opt">optional</span>}
            </label>
            <input
              id={f('email')}
              type="email"
              className="input"
              autoComplete="email"
              value={email}
              required={delivery === 'email'}
              aria-required={delivery === 'email'}
              aria-invalid={!!errors.email}
              aria-describedby={describedBy('email')}
              onChange={(e) => setEmail(e.target.value)}
            />
            {errors.email && (
              <p className="field__error" id={f('email-error')}>
                {errors.email}
              </p>
            )}
          </div>
        </>
      )}

      <div className="honeypot" aria-hidden="true">
        <label htmlFor={f('website')}>Leave this field empty</label>
        <input id={f('website')} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <label className="check">
        <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
        <span>Send me occasional updates about Trinity projects. Optional, and you can opt out at any time.</span>
      </label>

      <div className="enquiry__submit">
        <button type="submit" className="btn btn--primary btn--block" disabled={status === 'submitting'}>
          {status === 'submitting' ? 'Sending…' : submitLabel}
        </button>
        <p className="enquiry__purpose">
          Trinity’s sales team uses these details only to respond to this enquiry.{' '}
          <a href={config.links.privacy} target="_blank" rel="noopener">
            Privacy policy
          </a>
        </p>
      </div>

      {compact && (
        <button
          type="button"
          className="link-btn enquiry__more"
          onClick={() => openEnquiry({ intent: 'visit', project, bhk: bhk ? (Number(bhk) as Bhk) : null, planId, formLocation: `${formLocation}:more` })}
        >
          Prefer a site visit or brochure?
        </button>
      )}
    </form>
  );
}

