'use client';
import { PROJECTS, PROJECT_IDS, SHARED_AMENITIES, SHARED_SPECIFICATIONS } from '@/content/projects';
import { useSelection } from './SelectionProvider';
import { ProjectTabs } from './FloorPlans';

/** Everything is on show here: buyers look for these lists, so none of it sits behind a closed row. */
export function Amenities() {
  const { view, setView } = useSelection();
  const ids = view ? [view] : PROJECT_IDS;
  const amenities = [...SHARED_AMENITIES, ...(view ? PROJECTS[view].extraAmenities : [])];
  const specifications = [...SHARED_SPECIFICATIONS, ...(view ? PROJECTS[view].extraSpecifications : [])];
  return (
    <section id="amenities" className="section section--amenities" aria-labelledby="amenities-title">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Amenities and specifications</p>
          <h2 id="amenities-title" className="h2">
            {view ? `What you get at ${PROJECTS[view].name}` : 'What you get in both buildings'}
          </h2>
          <ProjectTabs value={view} onChange={(p) => setView(p)} />
        </div>

        <div className="amenities__highlights">
          {ids.map((id) => {
            const p = PROJECTS[id];
            return (
              <div key={id} className={`highlight highlight--${id}`}>
                <h3 className="h3">{view ? 'Featured at this building' : p.name}</h3>
                <ul className="tick-list">
                  {p.amenityHighlights.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
                {(view || id === 'lakeview') && (
                  <p className="highlight__note">
                    <strong>{p.distinctive.title}.</strong> {p.distinctive.body}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="amenities__block">
          <h3 className="h3">{view ? 'All amenities' : 'Amenities in both buildings'}</h3>
          <ul className="amenity-grid">
            {amenities.map((a) => (
              <li key={a.icon}>
                <span className="amenity-grid__icon">
                  <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                    <use href={`/media/amenity-icons.svg#${a.icon}`} width="48" height="48" />
                  </svg>
                </span>
                {a.name}
              </li>
            ))}
          </ul>
        </div>

        <div className="amenities__block" id="specifications">
          <h3 className="h3">Specifications</h3>
          <dl className="specs">
            {specifications.map((s) => (
              <div key={s.title}>
                <dt>{s.title}</dt>
                <dd>{s.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
