'use client';
import { useEffect, useRef } from 'react';
import { useSelection } from './SelectionProvider';
import { useLeadRef } from './Brochure';

const DELAY_MS = 30_000;
const SEEN_KEY = 'trinity:timed-enquiry';

function seen(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** True while a pop-up would interrupt: another dialog or menu is open, or the visitor is filling in a form. */
function busy(): boolean {
  if (document.hidden || document.querySelector('dialog[open], header [aria-expanded="true"]')) return true;
  if (document.activeElement?.matches('input, select, textarea')) return true;
  return [...document.querySelectorAll<HTMLInputElement>('form.enquiry input:not([type="radio"]):not([type="checkbox"])')].some((i) => i.value.trim() !== '');
}

/**
 * Opens the short enquiry form once per visit, 30 seconds after arrival. Skipped for
 * visitors who have already enquired or opened the form themselves.
 */
export function TimedEnquiry() {
  const { enquiry, openEnquiry, view, bhk, bhkChosen, planId } = useSelection();
  const leadRef = useLeadRef();
  const open = useRef(() => {});
  open.current = () =>
    openEnquiry({ intent: 'pricing', project: view ?? 'help', bhk: bhkChosen ? bhk : null, planId, formLocation: 'timed_popup', compact: true });

  // Any opening of the form, by the visitor or by the timer, counts as this visit's one showing.
  useEffect(() => {
    if (enquiry) markSeen();
  }, [enquiry]);

  const enquired = useRef(false);
  enquired.current = !!leadRef;
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - start < DELAY_MS) return;
      if (enquired.current || seen()) return clearInterval(timer);
      if (busy()) return; // try again in a second
      clearInterval(timer);
      open.current();
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return null;
}
