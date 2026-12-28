'use client';
import Image from 'next/image';
import { useState } from 'react';
import { PROJECTS, PROJECT_IDS, formatArea, typicalPlans, visiblePlans, type ProjectId } from '@/content/projects';
import { COMPANY, DISCLOSURES } from '@/content/site';
import { useSelection } from './SelectionProvider';
import { EnquiryForm } from './EnquiryForm';
import { PhoneLink, WhatsAppButton } from './Contact';
import { PinIcon, MailIcon } from './Icons';
import { ProjectTabs } from './FloorPlans';

// ---------- Location ----------

function Directions({ id }: { id: ProjectId }) {
  const { config } = useSelection();
  const [showMap, setShowMap] = useState(false);
  const pin = config.pins[id];
  if (!pin) return null; // only a verified project pin is ever shown
  const q = `${pin.lat},${pin.lng}`;
  return (
    <div className="directions">
      <a className="btn btn--ghost" href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noopener">
        <PinIcon /> Get directions
      </a>
      {!showMap ? (
        <button type="button" className="link-btn" onClick={() => setShowMap(true)}>
          Show map
        </button>
      ) : (
        <iframe
          className="directions__map"
          title={`Map showing ${PROJECTS[id].name}`}
          src={`https://maps.google.com/maps?q=${q}&z=15&output=embed`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}
    </div>
  );
}

function Place({ id, large }: { id: ProjectId; large?: boolean }) {
  const p = PROJECTS[id];
  return (
    <div className={`place place--${id}${large ? ' place--large' : ''}`}>
      <div className="place__text">
        <p className="kicker kicker--rule">{p.name}</p>
        <h3 className="h3">{p.neighbourhood}</h3>
        {(!large || p.locationMap) && <p className="place__also">{p.locationSummary}</p>}
        <ul className="landmarks">
          {p.featuredLandmarks.map((l) => (
            <li key={l}>
              <PinIcon /> {l}
            </li>
          ))}
        </ul>
        {large && p.alsoNearby && <p className="place__also">Also nearby: {p.alsoNearby.join(', ')}.</p>}
        <Directions id={id} />
      </div>
      {large && !p.locationMap && (
        <div className="place__aside">
          <p className="place__summary">{p.locationSummary}</p>
          {p.landmarks.length > p.featuredLandmarks.length && (
            <p className="place__also">Also nearby: {p.landmarks.filter((l) => !p.featuredLandmarks.includes(l)).join(', ')}.</p>
          )}
        </div>
      )}
      {large && p.locationMap && (
        <figure className="place__map">
          <Image src={p.locationMap.src} alt={p.locationMap.alt} sizes="(min-width: 1024px) 520px, 100vw" quality={80} loading="lazy" />
          <figcaption>{p.locationMap.caption}</figcaption>
        </figure>
      )}
    </div>
  );
}

export function Location() {
  const { view, setView } = useSelection();
  return (
    <section id="location" className="section section--location" aria-labelledby="location-title">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Location</p>
          <h2 id="location-title" className="h2">
            {view ? `${PROJECTS[view].locality}, Kochi` : 'Two neighbourhoods, two kinds of convenience'}
          </h2>
          <ProjectTabs value={view} onChange={(p) => setView(p)} />
        </div>
        {view ? (
          <Place id={view} large />
        ) : (
          <div className="places">
            {PROJECT_IDS.map((id) => (
              <Place key={id} id={id} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- About ----------

export function About() {
  const registered = PROJECT_IDS.filter((id) => PROJECTS[id].registration);
  return (
    <section id="about" className="section section--about" aria-labelledby="about-title">
      <div className="container about">
        <div className="about__intro">
          <p className="kicker">About Trinity</p>
          <h2 id="about-title" className="h2">
            Trinity Builders has been developing homes in Kerala since 2005.
          </h2>
        </div>
        {registered.length > 0 && (
          <div className="registrations">
            {registered.map((id) => {
              const r = PROJECTS[id].registration!;
              return (
                <div key={id} className={`registration registration--${id}`}>
                  <p className="registration__project">{PROJECTS[id].name}</p>
                  <p className="registration__number">
                    K-RERA registration <strong>{r.number}</strong>
                  </p>
                  <p>
                    <a href={r.regulatorUrl} target="_blank" rel="noopener">
                      {r.regulator}
                    </a>
                  </p>
                  {r.qr && (
                    <div className="registration__qr">
                      <Image src={r.qr} alt={`K-RERA registration ${r.number} with QR code`} sizes="320px" quality={90} loading="lazy" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- FAQ ----------

function faqItems(): { q: string; a: React.ReactNode }[] {
  const nova3 = visiblePlans('nova', 3);
  const lake3 = typicalPlans('lakeview', 3);
  return [
    {
      q: 'How do the 3 BHK plans compare?',
      a: (
        <>
          <p>
            Trinity Nova has three 3 BHK layouts:{' '}
            {nova3.map((p, i) => (
              <span key={p.id}>
                {p.name} at {formatArea(p.areas.saleable)} sq. ft. saleable ({formatArea(p.areas.carpet)} sq. ft. carpet)
                {i < nova3.length - 2 ? ', ' : i === nova3.length - 2 ? ' and ' : '.'}
              </span>
            ))}
          </p>
          <p>
            {lake3.map((p) => (
              <span key={p.id}>
                Trinity Lakeview’s typical-floor 3 BHK ({p.name}) has approximately {formatArea(p.areas.saleable)} sq. ft. of saleable area and {formatArea(p.areas.carpet)} sq. ft. of carpet area, as printed on its drawing. Areas vary by floor: the even-floor and first-floor plans are larger.
              </span>
            ))}
          </p>
        </>
      ),
    },
    {
      q: 'Which project is closer to Infopark?',
      a: (
        <p>
          Trinity Nova. It is in Kakkanad, the neighbourhood that is home to Infopark and SmartCity. Trinity Lakeview is in Kundannoor, beside Crowne Plaza Kochi and NH 66, close to the Vyttila Mobility Hub.
        </p>
      ),
    },
    {
      q: 'What does saleable area mean?',
      a: (
        <p>
          Saleable area is the apartment’s built-up area plus a proportionate share of common areas such as lobbies, staircases, lifts and amenity spaces. Carpet area is the usable floor area inside the apartment’s walls. Where a drawing does not state a figure, we leave it blank rather than estimate it. Your agreement for sale states the carpet area of your specific apartment.
        </p>
      ),
    },
    {
      q: 'How do I get a current price?',
      a: (
        <p>
          Prices depend on the plan, floor and applicable charges, so they are not published on this page. Request the price list for a project or a specific plan and Trinity’s sales team will share the current quote and available floors.
        </p>
      ),
    },
    {
      q: 'How do I arrange a visit?',
      a: (
        <p>
          Use “Request a site visit” below. Choose the project and a preferred date and time in India time. This records your preference; Trinity’s sales team will contact you to confirm the appointment.
        </p>
      ),
    },
  ];
}

export function Faq() {
  return (
    <section id="faq" className="section section--faq" aria-labelledby="faq-title">
      <div className="container faq">
        <div>
          <p className="kicker">Questions</p>
          <h2 id="faq-title" className="h2">
            Before you visit
          </h2>
        </div>
        <div className="faq__list">
          {faqItems().map((item) => (
            <details key={item.q} className="disclosure disclosure--faq">
              <summary>
                <span>{item.q}</span>
              </summary>
              <div className="faq__answer">{item.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Visit request ----------

export function VisitSection() {
  const { view } = useSelection();
  return (
    <section id="enquire" className="section section--visit" aria-labelledby="visit-title">
      <div className="container visit">
        <div className="visit__intro">
          <p className="kicker">Visit</p>
          <h2 id="visit-title" className="h2">
            Request a site visit
          </h2>
          <p>Tell us when suits you. The sales team confirms every appointment by phone, and can share the current price list for the plan you choose.</p>
          <div className="visit__channels">
            <PhoneLink uiLocation="visit_section" className="btn btn--ghost" />
            <WhatsAppButton uiLocation="visit_section" className="btn btn--ghost" />
          </div>
        </div>
        <div className="visit__form">
          <EnquiryForm
            formLocation="visit_section"
            syncWithSelection
            headingId="visit-form-title"
            defaults={{ intent: 'visit', project: view ?? 'help', bhk: null, planId: null }}
          />
        </div>
      </div>
    </section>
  );
}

// ---------- Footer ----------

export function Footer() {
  const { config } = useSelection();
  const registered = PROJECT_IDS.filter((id) => PROJECTS[id].registration);
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div>
          <p className="site-footer__name">{COMPANY.name}</p>
          <p>{COMPANY.unitOf}</p>
          <address>{COMPANY.address}</address>
        </div>
        <div className="site-footer__contact">
          <PhoneLink uiLocation="footer" />
          <a href={`mailto:${config.salesEmail}`}>
            <MailIcon /> <span>{config.salesEmail}</span>
          </a>
        </div>
        <nav aria-label="Legal" className="site-footer__links">
          <a href={config.links.privacy} target="_blank" rel="noopener">
            Privacy policy
          </a>
          <a href={config.links.terms} target="_blank" rel="noopener">
            Terms and conditions
          </a>
          <a href={config.links.disclaimer} target="_blank" rel="noopener">
            Disclaimer
          </a>
          <a href={config.links.disclosure} target="_blank" rel="noopener">
            Disclosures
          </a>
          <button type="button" className="link-btn" onClick={() => window.dispatchEvent(new Event('trinity:consent-open'))}>
            Cookie settings
          </button>
        </nav>
      </div>
      <div className="container site-footer__legal">
        {registered.map((id) => (
          <p key={id}>
            {PROJECTS[id].name}: K-RERA registration {PROJECTS[id].registration!.number}, {PROJECTS[id].registration!.regulator} (
            <a href={PROJECTS[id].registration!.regulatorUrl} target="_blank" rel="noopener">
              rera.kerala.gov.in
            </a>
            ).
          </p>
        ))}
        {DISCLOSURES.map((d) => (
          <p key={d}>{d}</p>
        ))}
        <p>© {new Date().getFullYear()} Trinity Builders and Developers.</p>
      </div>
    </footer>
  );
}
