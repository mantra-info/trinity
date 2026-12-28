'use client';
import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { findPlan, type Bhk, type EnquiryProject, type FloorPlan, type ProjectId } from '@/content/projects';
import type { PublicConfig } from '@/config/public';
import type { Intent } from '@/lib/lead-schema';
import { captureAttribution } from '@/lib/client/attribution';
import { parseSelection, type Selection } from '@/lib/selection';

export { parseSelection, type Selection };
import { track } from '@/lib/client/analytics';

export interface EnquiryRequest {
  intent: Intent;
  project?: EnquiryProject;
  bhk?: Bhk | null;
  planId?: string | null;
  formLocation: string;
  /** Short form (name and phone) in a small centred dialog. */
  compact?: boolean;
}

interface Ctx extends Selection {
  config: PublicConfig;
  setView: (project: ProjectId | null, opts?: { scrollTo?: string }) => void;
  setBhk: (bhk: Bhk, source: string) => void;
  selectPlan: (plan: FloorPlan) => void;
  enquiry: EnquiryRequest | null;
  openEnquiry: (req: EnquiryRequest) => void;
  closeEnquiry: () => void;
  whatsappFrom: string | null;
  openWhatsApp: (uiLocation: string) => void;
  closeWhatsApp: () => void;
}

const SelectionContext = createContext<Ctx | null>(null);

export function useSelection(): Ctx {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error('useSelection must be used inside <SelectionProvider>');
  return ctx;
}

function writeUrl(sel: Selection, mode: 'push' | 'replace') {
  const url = new URL(window.location.href);
  // Campaign parameters (utm_*, gclid, fbclid …) are left untouched.
  if (sel.view) url.searchParams.set('project', sel.view);
  else url.searchParams.delete('project');
  if (sel.bhkChosen) url.searchParams.set('bhk', String(sel.bhk));
  else url.searchParams.delete('bhk');
  if (sel.planId) url.searchParams.set('plan', sel.planId);
  else url.searchParams.delete('plan');
  const next = url.pathname + url.search + url.hash;
  if (next === window.location.pathname + window.location.search + window.location.hash) return;
  if (mode === 'push') window.history.pushState({ trinity: true }, '', next);
  else window.history.replaceState(window.history.state, '', next);
}

export function SelectionProvider({ initial, config, children }: { initial: Selection; config: PublicConfig; children: ReactNode }) {
  const [sel, setSel] = useState<Selection>(initial);
  const [enquiry, setEnquiry] = useState<EnquiryRequest | null>(null);
  const [whatsappFrom, setWhatsappFrom] = useState<string | null>(null);
  const selRef = useRef(sel);
  selRef.current = sel;

  // First-touch attribution and back/forward restoration.
  useEffect(() => {
    captureAttribution();
    if (window.location.hash === '#compare') track('project_compare', { ui_location: 'landing_hash', bhk: selRef.current.bhk });
    const onPop = () => setSel(parseSelection(new URLSearchParams(window.location.search)));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // project_view: whenever a project detail view becomes active.
  const lastViewed = useRef<ProjectId | null>(null);
  useEffect(() => {
    if (sel.view && sel.view !== lastViewed.current) track('project_view', { project: sel.view });
    lastViewed.current = sel.view;
  }, [sel.view]);

  const setView = useCallback((project: ProjectId | null, opts?: { scrollTo?: string }) => {
    const cur = selRef.current;
    // Keep the bedroom preference; drop a plan that belongs to the previous project.
    const next: Selection = { ...cur, view: project, planId: cur.planId && findPlan(cur.planId)?.project === project ? cur.planId : null };
    if (project !== cur.view) {
      writeUrl(next, 'push');
      // A transition, so the hero's <ViewTransition> crossfades between the chooser and the project.
      startTransition(() => setSel(next));
    } else {
      setSel(next);
    }
    if (opts?.scrollTo) {
      requestAnimationFrame(() => document.getElementById(opts.scrollTo!)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }));
    }
  }, []);

  const setBhk = useCallback((bhk: Bhk, source: string) => {
    const cur = selRef.current;
    const plan = findPlan(cur.planId);
    const next: Selection = { ...cur, bhk, bhkChosen: true, planId: plan && plan.bhk === bhk ? cur.planId : null };
    writeUrl(next, 'replace');
    setSel(next);
    if (source === 'compare') track('project_compare', { ui_location: 'bhk_filter', bhk });
  }, []);

  const selectPlan = useCallback((plan: FloorPlan) => {
    const cur = selRef.current;
    const next: Selection = { view: plan.project, bhk: plan.bhk, bhkChosen: true, planId: plan.id };
    writeUrl(next, plan.project !== cur.view ? 'push' : 'replace');
    setSel(next);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ...sel,
      config,
      setView,
      setBhk,
      selectPlan,
      enquiry,
      openEnquiry: setEnquiry,
      closeEnquiry: () => setEnquiry(null),
      whatsappFrom,
      openWhatsApp: setWhatsappFrom,
      closeWhatsApp: () => setWhatsappFrom(null),
    }),
    [sel, config, setView, setBhk, selectPlan, enquiry, whatsappFrom],
  );

  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
