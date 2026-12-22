'use client';
import { useEffect } from 'react';

/** Top-level blocks of each section; each rises into place the first time it scrolls into view. */
const TARGETS = '.section > .container > *';

/**
 * Progressive enhancement only: without JavaScript, or with reduced motion, everything is simply shown.
 * Blocks already on screen are never hidden, and blocks holding a form are left alone so fields
 * never move while someone is typing.
 */
export function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-revealed');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );

    const seen = new WeakSet<Element>();
    const scan = () => {
      const fold = window.innerHeight;
      const bySection = new Map<Element, number>();
      document.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.querySelector('form') || el.getBoundingClientRect().top < fold) return;
        // Blocks in the same section follow one another by a beat.
        const section = el.closest('.section')!;
        const n = bySection.get(section) ?? 0;
        bySection.set(section, n + 1);
        el.style.setProperty('--reveal-delay', `${Math.min(n, 3) * 90}ms`);
        el.classList.add('reveal');
        io.observe(el);
      });
    };

    scan();
    // Sections re-render when the visitor switches project; pick up the new blocks.
    let queued = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(scan);
    });
    const main = document.getElementById('main');
    if (main) mo.observe(main, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(queued);
    };
  }, []);

  return null;
}
