'use client';
import Image from 'next/image';
import type { ReactNode } from 'react';
import {
  AMENITY_GROUPS,
  PROJECTS,
  PROJECT_IDS,
  SHARED_AMENITIES,
  SHARED_SPECIFICATIONS,
  SPEC_GROUPS,
  type Amenity,
  type ProjectId,
} from '@/content/projects';
import { useSelection } from './SelectionProvider';
import { ProjectTabs } from './FloorPlans';

function SpriteIcon({ id }: { id: string }) {
  return (
    <svg className="sprite-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <use href={`/media/amenity-icons.svg#${id}`} width="48" height="48" />
    </svg>
  );
}

/** One row of the ledger: the group's name on the left, its items on the right. */
function Group({ title, accent, children }: { title: string; accent?: ProjectId; children: ReactNode }) {
  return (
    <div className={`ledger__row${accent ? ` accent--${accent}` : ''}`}>
      <h4 className="ledger__title">{title}</h4>
      {children}
    </div>
  );
}

function AmenityList({ items }: { items: Amenity[] }) {
  return (
    <ul className="amenity-grid">
      {items.map((a) => (
        <li key={a.icon}>
          <SpriteIcon id={a.icon} />
          {a.name}
        </li>
      ))}
    </ul>
  );
}

function Feature({ id, single }: { id: ProjectId; single: boolean }) {
  const p = PROJECTS[id];
  const picture = p.gallery.find((g) => g.category === 'pool')!;
  return (
    <div className={`feature accent--${id}${single ? ' feature--single' : ''}`}>
      <figure className="feature__media">
        <Image src={picture.src} alt={picture.alt} fill sizes={single ? '(min-width: 1024px) 740px, 100vw' : '(min-width: 768px) 50vw, 100vw'} quality={75} />
        <figcaption className="render-tag">Artist’s impression</figcaption>
      </figure>
      <div className="feature__copy">
        <h3 className="h3">{single ? 'Featured at this building' : p.name}</h3>
        <ul className="feature__list">
          {p.amenityHighlights.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        {single && (
          <p className="feature__note">
            <strong>{p.distinctive.title}.</strong> {p.distinctive.body}
          </p>
        )}
      </div>
    </div>
  );
}

/** Everything is on show here: buyers look for these lists, so none of it sits behind a closed row. */
export function Amenities() {
  const { view, setView } = useSelection();
  const ids = view ? [view] : PROJECT_IDS;
  const amenities = [...SHARED_AMENITIES, ...(view ? PROJECTS[view].extraAmenities : [])];
  const specifications = [...SHARED_SPECIFICATIONS, ...(view ? PROJECTS[view].extraSpecifications : [])];
  return (
    <section id="amenities" className={`section section--amenities${view ? ` accent--${view}` : ''}`} aria-labelledby="amenities-title">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Amenities and specifications</p>
          <h2 id="amenities-title" className="h2">
            {view ? `What you get at ${PROJECTS[view].name}` : 'What you get in both buildings'}
          </h2>
          <ProjectTabs value={view} onChange={(p) => setView(p)} />
        </div>

        <div className="features">
          {ids.map((id) => (
            <Feature key={id} id={id} single={!!view} />
          ))}
        </div>

        <div className="ledger">
          <h3 className="ledger__heading">{view ? 'All amenities' : 'Amenities in both buildings'}</h3>
          {AMENITY_GROUPS.map((g) => (
            <Group key={g.id} title={g.title}>
              <AmenityList items={amenities.filter((a) => a.group === g.id)} />
            </Group>
          ))}
          {!view &&
            PROJECT_IDS.map((id) => (
              <Group key={id} title={`Also at ${PROJECTS[id].name}`} accent={id}>
                <AmenityList items={PROJECTS[id].extraAmenities} />
              </Group>
            ))}
        </div>

        <div className="ledger" id="specifications">
          <h3 className="ledger__heading">Specifications</h3>
          {SPEC_GROUPS.map((g) => (
            <Group key={g.id} title={g.title}>
              <dl className="specs">
                {specifications
                  .filter((s) => s.group === g.id)
                  .map((s) => (
                    <div key={s.title}>
                      <dt>
                        <SpriteIcon id={s.icon} />
                        {s.title}
                      </dt>
                      <dd>{(view && s.bodyFor?.[view]) || s.body}</dd>
                    </div>
                  ))}
              </dl>
            </Group>
          ))}
        </div>
      </div>
    </section>
  );
}
