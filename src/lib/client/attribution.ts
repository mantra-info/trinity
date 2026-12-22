'use client';
import { CLICK_ID_KEYS, UTM_KEYS, sanitiseCampaignValue, type ClickIdKey, type LandingProject, type UtmKey } from '@/lib/lead-schema';
import { isProjectId } from '@/content/projects';

/**
 * First-touch attribution for this visit. The campaign project (from the ad's
 * landing URL) is captured once and never overwritten by later project switches.
 */
export interface Attribution {
  landingProject: LandingProject;
  utm: Partial<Record<UtmKey, string>>;
  clickIds: Partial<Record<ClickIdKey, string>>;
  landingPath: string;
  landedAt: string;
}

const KEY = 'trinity:attribution';

export function captureAttribution(): Attribution {
  const existing = readAttribution();
  if (existing) return existing;
  const params = new URLSearchParams(window.location.search);
  const project = params.get('project');
  const utm: Attribution['utm'] = {};
  for (const k of UTM_KEYS) {
    const v = sanitiseCampaignValue(params.get(k));
    if (v) utm[k] = v;
  }
  const clickIds: Attribution['clickIds'] = {};
  for (const k of CLICK_ID_KEYS) {
    const v = params.get(k);
    if (v && /^[A-Za-z0-9_\-.~]{1,255}$/.test(v)) clickIds[k] = v;
  }
  const attr: Attribution = {
    landingProject: isProjectId(project) ? project : 'general',
    utm,
    clickIds,
    landingPath: window.location.pathname,
    landedAt: new Date().toISOString(),
  };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(attr));
  } catch {
    /* storage disabled: keep in memory for this page */
  }
  memo = attr;
  return attr;
}

let memo: Attribution | null = null;

export function readAttribution(): Attribution | null {
  if (memo) return memo;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) memo = JSON.parse(raw) as Attribution;
  } catch {
    /* ignore */
  }
  return memo;
}

function cookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&')}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/** GA client id from the _ga cookie (GA1.1.123.456 → 123.456). */
export function gaClientId(): string | null {
  const v = cookie('_ga');
  const m = v?.match(/^GA\d\.\d\.(\d+\.\d+)$/);
  return m ? m[1] : null;
}

export function metaCookies(fbclid?: string): { fbp: string | null; fbc: string | null } {
  const fbp = cookie('_fbp');
  let fbc = cookie('_fbc');
  if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  return { fbp, fbc };
}
