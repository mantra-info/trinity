'use client';
import { useState, ViewTransition } from 'react';
import { GENERAL_HERO_VIDEO, PROJECTS, PROJECT_IDS, formatArea, heroReel, typicalPlans, type ProjectId } from '@/content/projects';
import { track } from '@/lib/client/analytics';
import { useSelection } from './SelectionProvider';
import { EnquiryForm } from './EnquiryForm';
import { HeroMedia, type HeroSlide } from './HeroMedia';
import { ArrowIcon } from './Icons';
import { FilmLink } from './Film';

export function Hero() {
  const { view } = useSelection();
  // Switching between the chooser and a project crossfades the whole hero (see ::view-transition in globals.css).
  return (
    <ViewTransition key={view ?? 'general'} enter="hero-in" exit="hero-out" default="none">
      {view ? <ProjectHero id={view} /> : <GeneralHero />}
    </ViewTransition>
  );
}

const GENERAL_SLIDES: HeroSlide[] = PROJECT_IDS.map((id) => ({
  picture: PROJECTS[id].hero.image,
  alt: PROJECTS[id].hero.image.alt,
  focus: PROJECTS[id].hero.focus,
}));

function GeneralHero() {
  const { setView, openEnquiry, bhk } = useSelection();
  // Pointing at a project card brings that building up behind the cards.
  const [hold, setHold] = useState<number | null>(null);

  return (
    <section className="hero hero--general" aria-labelledby="hero-title">
      <div className="hero-stage">
        <HeroMedia slides={GENERAL_SLIDES} hold={hold} interval={6000} video={GENERAL_HERO_VIDEO} />
        <span className="render-tag hero-stage__tag">Artist’s impression</span>
        <div className="container hero-general hero-intro">
          <p className="kicker hero-general__kicker">Trinity Builders · Kochi</p>
          <h1 id="hero-title" className="display hero-general__title">
            3 &amp; 4 BHK apartments in Kakkanad and Kundannoor
          </h1>
          <p className="lead hero-general__lead">Trinity Nova near Infopark and Trinity Lakeview near NH 66. Compare floor plans, amenities and pricing for both.</p>

          <ul className="choices" aria-label="Choose a location">
            {PROJECT_IDS.map((id, i) => {
              const p = PROJECTS[id];
              return (
                <li
                  key={id}
                  className={`choice-card choice-card--${id}${hold === i ? ' is-held' : ''}`}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setHold(i)}
                  onPointerLeave={() => setHold(null)}
                  onFocus={() => setHold(i)}
                  onBlur={() => setHold(null)}
                >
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
                  <button type="button" className="btn btn--primary choice-card__cta" onClick={() => setView(id, { scrollTo: 'top' })}>
                    Explore {p.shortName}
                    <ArrowIcon />
                  </button>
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
      </div>
    </section>
  );
}

function SizeFacts({ id }: { id: ProjectId }) {
  const p = PROJECTS[id];
  const three = typicalPlans(id, 3);
  const four = typicalPlans(id, 4);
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
  // The elevation is described once; the renders that follow only set the mood.
  const slides: HeroSlide[] = heroReel(id).map((pic, i) => ({ picture: pic, alt: i === 0 ? pic.alt : '', focus: i === 0 ? p.hero.focus : undefined }));

  const goToForm = () => {
    const el = document.getElementById('hero-form');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    (el?.querySelector('input:not([type=radio]):not([type=hidden])') as HTMLInputElement | null)?.focus({ preventScroll: true });
  };

  return (
    <section className={`hero hero--project hero--${id}`} aria-labelledby="hero-title">
      <div className="hero-stage">
        <HeroMedia slides={slides} video={p.hero.video} />
        <span className="render-tag hero-stage__tag">Artist’s impression</span>
        <div className="container hero-project hero-intro">
          <div className="hero-project__copy">
            <h1 id="hero-title">
              <span className="kicker kicker--rule">{p.hero.eyebrow}</span>
              <span className="display">{p.hero.title}</span>
            </h1>
            <SizeFacts id={id} />
          </div>
          <div className="hero-project__actions">
            <button type="button" className="btn btn--primary hero-project__primary" onClick={goToForm}>
              {p.hero.primaryCta}
            </button>
            <a className="btn btn--ghost" href="#plans">
              View floor plans
            </a>
          </div>
        </div>
      </div>

      <div className="container hero-project__band">
        <div className="hero-project__body">
          <p className="lead">{p.hero.body}</p>
          <p className="hero-project__links">
            <a href="#compare" onClick={() => track('project_compare', { ui_location: 'hero_project', bhk })}>
              Compare both projects
            </a>
            <button type="button" className="link-btn" onClick={() => setView(other.id, { scrollTo: 'top' })}>
              See {other.name}, {other.locality}
            </button>
            {p.film && <FilmLink film={p.film} project={id} uiLocation="hero_project" />}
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
