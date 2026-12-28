'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import logo from '@/assets/media/brand/trinity-logo.png';
import logoReverse from '@/assets/media/brand/trinity-logo-reverse.png';
import { track } from '@/lib/client/analytics';
import { useSelection } from './SelectionProvider';
import { PhoneLink, WhatsAppButton } from './Contact';
import { ChatIcon, MenuIcon, PhoneIcon } from './Icons';

const NAV = [
  { href: '#compare', label: 'Projects' },
  { href: '#plans', label: 'Floor Plans' },
  { href: '#amenities', label: 'Amenities' },
  { href: '#location', label: 'Location' },
];

export function Header() {
  const { openEnquiry, view, bhk, config } = useSelection();
  const [menu, setMenu] = useState(false);
  // Transparent over the hero until the page scrolls; solid ivory after that.
  const [over, setOver] = useState(true);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setOver(window.scrollY < 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    const onDoc = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDoc);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDoc);
    };
  }, [menu]);

  const visit = () => openEnquiry({ intent: 'visit', project: view ?? 'help', formLocation: 'header' });
  const onNav = (href: string) => {
    setMenu(false);
    if (href === '#compare') track('project_compare', { ui_location: 'header_nav', bhk });
  };

  return (
    <header className={`site-header${over && !menu ? ' site-header--over' : ''}`} style={{ viewTransitionName: 'site-header' }}>
      {config.testMode && (
        <div className="test-banner" role="note">
          Test mode: enquiries are stored on this server and are not sent to Trinity’s sales team.
        </div>
      )}
      <div className="container site-header__inner">
        <a href="#top" className="site-header__logo" aria-label="Trinity Builders, back to top">
          <Image className="site-header__logo-default" src={logo} alt="Trinity Builders" height={44} width={Math.round((44 * logo.width) / logo.height)} loading="eager" sizes="90px" />
          <Image className="site-header__logo-reverse" src={logoReverse} alt="" height={44} width={Math.round((44 * logoReverse.width) / logoReverse.height)} preload sizes="90px" />
        </a>
        <nav className="site-header__nav" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => onNav(n.href)}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="site-header__actions">
          <PhoneLink uiLocation="header" className="site-header__phone" />
          <button type="button" className="btn btn--primary btn--sm site-header__visit" onClick={visit}>
            Request a site visit
          </button>
          <div className="site-header__menu" ref={menuRef}>
            <button type="button" className="icon-btn" aria-expanded={menu} aria-controls="mobile-nav" aria-label="Menu" onClick={() => setMenu((m) => !m)}>
              <MenuIcon />
            </button>
            <div id="mobile-nav" className="mobile-nav" hidden={!menu}>
              <nav aria-label="Main">
                {NAV.map((n) => (
                  <a key={n.href} href={n.href} onClick={() => onNav(n.href)}>
                    {n.label}
                  </a>
                ))}
                <PhoneLink uiLocation="mobile_menu" />
                <button
                  type="button"
                  className="btn btn--primary btn--block"
                  onClick={() => {
                    setMenu(false);
                    visit();
                  }}
                >
                  Request a site visit
                </button>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

export function MobileBar() {
  const { openEnquiry, view, config } = useSelection();
  return (
    <div className="mobile-bar" role="region" aria-label="Quick contact">
      <PhoneLink uiLocation="mobile_bar" className="mobile-bar__btn">
        <PhoneIcon /> <span>Call</span>
      </PhoneLink>
      {config.whatsappNumber && <WhatsAppButton uiLocation="mobile_bar" className="mobile-bar__btn" />}
      <button type="button" className="mobile-bar__btn mobile-bar__btn--primary" onClick={() => openEnquiry({ intent: 'pricing', project: view ?? 'help', formLocation: 'mobile_bar' })}>
        <ChatIcon /> <span>Enquire</span>
      </button>
    </div>
  );
}

