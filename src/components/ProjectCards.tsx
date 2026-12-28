'use client';
import Image from 'next/image';
import { PROJECTS, PROJECT_IDS } from '@/content/projects';
import { useSelection } from './SelectionProvider';
import { ArrowIcon } from './Icons';

/** Picture cards for the two buildings, side by side. General view only: a project view has its own hero. */
export function ProjectCards() {
  const { view, setView } = useSelection();
  if (view) return null;
  return (
    <section id="projects" className="section section--projects" aria-labelledby="projects-title">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Our projects</p>
          <h2 id="projects-title" className="h2">
            Two buildings in Kochi
          </h2>
        </div>
        <ul className="project-cards">
          {PROJECT_IDS.map((id) => {
            const p = PROJECTS[id];
            return (
              <li key={id} className={`project-card project-card--${id}`}>
                <div className="project-card__media" style={{ '--focus-d': p.hero.focus.desktop, '--focus-m': p.hero.focus.mobile } as React.CSSProperties}>
                  <Image src={p.hero.image.src} alt={p.hero.image.alt} fill sizes="(min-width: 1280px) 620px, 50vw" quality={80} />
                  <span className="render-tag">Artist’s impression</span>
                </div>
                <div className="project-card__body">
                  <h3 className="project-card__name">
                    {p.name} <span className="project-card__locality">{p.locality}</span>
                  </h3>
                  <p className="project-card__size">
                    {p.sizeLabel}
                    {p.sizeNote && <span className="size-note">{p.sizeNote}</span>}
                  </p>
                  <p className="project-card__summary">{p.cardSummary}</p>
                  <button type="button" className="btn btn--primary project-card__cta" onClick={() => setView(id, { scrollTo: 'top' })}>
                    See {p.shortName} homes <ArrowIcon />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
