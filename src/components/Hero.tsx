'use client';
import Image from 'next/image';
import { PROJECTS, PROJECT_IDS, formatArea, visiblePlans, type ProjectId } from '@/content/projects';
import { track } from '@/lib/client/analytics';
import { useSelection } from './SelectionProvider';
import { EnquiryForm } from './EnquiryForm';
import { ArrowIcon } from './Icons';

export function Hero() {
  const { view } = useSelection();
  return view ? <ProjectHero id={view} key={view} /> : <GeneralHero />;
}

function GeneralHero() {
  const { setView, openEnquiry, bhk } = useSelection();
  return (
    <section className="hero hero--general" aria-labelledby="hero-title">
      <div className="container hero-general">
        <p className="kicker hero-general__kicker">Trinity Builders · Kochi</p>
        <h1 id="hero-title" className="display hero-general__title">
          3 &amp; 4 BHK apartments in Kakkanad and Kundannoor
        </h1>
        <p className="lead hero-general__lead">
          Compare four floor plans at Trinity Nova near Infopark with the larger typical layouts at Trinity Lakeview near NH 66. Choose a location to see floor plans, amenities and pricing options.
        </p>

        <ul className="choices" aria-label="Choose a location">
          {PROJECT_IDS.map((id) => {
            const p = PROJECTS[id];
            return (
              <li key={id} className={`choice-card choice-card--${id}`}>
                <div className="choice-card__media">
                  <Image
                    src={p.hero.image.src}
                    alt={p.hero.image.alt}
                    fill
                    sizes="(min-width: 1024px) 620px, 50vw"
                    loading="eager"
                    fetchPriority="high"
                    quality={80}
                    style={{ objectPosition: p.hero.focus.mobile }}
                  />
                  <span className="render-tag">Artist’s impression</span>
                </div>
                <div className="choice-card__body">
                  <h2 className="choice-card__name">
                    {p.name}
                    <span className="choice-card__locality">
                      <span className="choice-card__sep">, </span>
                      {p.locality}
                    </span>
                  </h2>
                  <p className="choice-card__size">
                    {p.sizeLabel}
                    {p.sizeNote && <span className="size-note">{p.sizeNote}</span>}
                  </p>
                  <p className="choice-card__summary">{p.cardSummary}</p>
                  <button type="button" className="btn btn--primary choice-card__cta" onClick={() => setView(id, { scrollTo: 'top' })}>
                    Explore {p.shortName}
                    <ArrowIcon />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="hero-general__actions">
          <a className="btn btn--ghost" href="#compare" onClick={() => track('project_compare', { ui_location: 'hero', bhk })}>
            Compare floor plans
          </a>
          <button type="button" className="btn btn--quiet" onClick={() => openEnquiry({ intent: 'pricing', project: 'help', formLocation: 'hero_help_me_choose' })}>
            Help me choose
          </button>
        </div>
      </div>
    </section>
  );
}

function SizeFacts({ id }: { id: ProjectId }) {
  const p = PROJECTS[id];
  const three = visiblePlans(id, 3);
  const four = visiblePlans(id, 4);
  const fmt = (plans: typeof three) =>
    plans.length === 0 ? null : (plans[0].areas.approximate ? 'approx. ' : '') + plans.map((pl) => formatArea(Math.round(pl.areas.saleable))).join(' / ') + ' sq. ft.';
  return (
    <div className="size-facts">
      <dl>
        {three.length > 0 && (
          <div>
            <dt>{three.length > 1 ? `3 BHK · ${three.length} layouts` : '3 BHK'}</dt>
            <dd>{fmt(three)}</dd>
          </div>
        )}
        {four.length > 0 && (
          <div>
            <dt>4 BHK</dt>
            <dd>{fmt(four)}</dd>
          </div>
        )}
      </dl>
      <p className="size-facts__note">
        {id === 'lakeview' ? 'Saleable area on typical floors' : 'Saleable area'}
        {p.sizeNote && <span className="size-note">{p.sizeNote}</span>}
      </p>
    </div>
  );
}

function ProjectHero({ id }: { id: ProjectId }) {
  const { setView, bhk } = useSelection();
  const p = PROJECTS[id];
  const other = PROJECTS[id === 'nova' ? 'lakeview' : 'nova'];

  const goToForm = () => {
    const el = document.getElementById('hero-form');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    (el?.querySelector('input:not([type=radio]):not([type=hidden])') as HTMLInputElement | null)?.focus({ preventScroll: true });
  };

  return (
    <section className={`hero hero--project hero--${id}`} aria-labelledby="hero-title">
      <div className="container hero-project">
        <div className="hero-project__copy">
          <h1 id="hero-title">
            <span className="kicker kicker--rule">{p.hero.eyebrow}</span>
            <span className="display">{p.hero.title}</span>
          </h1>
          <SizeFacts id={id} />
        </div>

        <figure className="hero-project__media" style={{ ['--focus-d' as string]: p.hero.focus.desktop, ['--focus-m' as string]: p.hero.focus.mobile }}>
          <Image
            src={p.hero.image.src}
            alt={p.hero.image.alt}
            fill
            sizes="(min-width: 1024px) 720px, 100vw"
            loading="eager"
            fetchPriority="high"
            quality={80}
          />
          <figcaption className="render-tag">Artist’s impression</figcaption>
        </figure>

        <div className="hero-project__actions">
          <button type="button" className="btn btn--primary hero-project__primary" onClick={goToForm}>
            {p.hero.primaryCta}
          </button>
          <a className="btn btn--ghost" href="#plans">
            View floor plans
          </a>
        </div>

        <div className="hero-project__body">
          <p className="lead">{p.hero.body}</p>
          <p className="hero-project__links">
            <a href="#compare" onClick={() => track('project_compare', { ui_location: 'hero_project', bhk })}>
              Compare both projects
            </a>
            <button type="button" className="link-btn" onClick={() => setView(other.id, { scrollTo: 'top' })}>
              See {other.name}, {other.locality}
            </button>
          </p>
        </div>

        <div className="hero-project__form" id="hero-form">
          <EnquiryForm
            variant="compact"
            formLocation="hero"
            syncWithSelection
            headingId="hero-form-title"
            title={p.priceAction}
            defaults={{ intent: 'pricing', project: id, bhk: null, planId: null }}
          />
        </div>
      </div>
    </section>
  );
}
