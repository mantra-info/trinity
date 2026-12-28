import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true, focusable: false, ...p });

export const PhoneIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 4h3.2l1.6 4-2 1.3a11 11 0 0 0 6.9 6.9l1.3-2 4 1.6V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);
export const WhatsAppIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 20l1.3-3.9A8.3 8.3 0 1 1 8.4 19z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M9 8.6c0 3 2.4 5.9 5.5 6.4l1-1.4-1.7-1-.9.8a4.6 4.6 0 0 1-2.2-2.2l.8-.9-1-1.7z" fill="currentColor" />
  </svg>
);
export const MailIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M4 7l8 6 8-6" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);
export const PlayIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);
export const ArrowIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const ChevronIcon = (p: P & { dir?: 'left' | 'right' }) => {
  const { dir = 'right', ...rest } = p;
  return (
    <svg {...base(rest)}>
      <path d={dir === 'right' ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
export const ZoomIcon = (p: P & { mode?: 'in' | 'out' }) => {
  const { mode = 'in', ...rest } = p;
  return (
    <svg {...base(rest)}>
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 16l4 4M8 11h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      {mode === 'in' && <path d="M11 8v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  );
};
export const ExpandIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
export const PinIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="12" cy="10" r="2.3" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);
export const MenuIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);
export const ChatIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 5.5h16v10H9l-5 4z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);
