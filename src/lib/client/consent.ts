'use client';

export interface ConsentState {
  analytics: boolean;
  ads: boolean;
  decided: boolean;
}

const KEY = 'trinity:consent:v1';
const listeners = new Set<(c: ConsentState) => void>();
const DEFAULT: ConsentState = { analytics: false, ads: false, decided: false };

export function readConsent(): ConsentState {
  if (typeof window === 'undefined') return DEFAULT;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const c = JSON.parse(raw) as Partial<ConsentState>;
      return { analytics: c.analytics === true, ads: c.ads === true, decided: true };
    }
  } catch {
    /* ignore */
  }
  return DEFAULT;
}

export function writeConsent(analytics: boolean, ads: boolean): ConsentState {
  const c: ConsentState = { analytics, ads, decided: true };
  try {
    localStorage.setItem(KEY, JSON.stringify({ analytics, ads, at: new Date().toISOString() }));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l(c));
  return c;
}

export function onConsentChange(fn: (c: ConsentState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
