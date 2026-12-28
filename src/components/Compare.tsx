'use client';
import { PROJECTS, PROJECT_IDS, formatArea, visiblePlans, type Bhk, type FloorPlan, type ProjectId } from '@/content/projects';
import { useSelection } from './SelectionProvider';
import { BhkSwitch } from './BhkSwitch';

function areaList(plans: FloorPlan[], key: 'carpet' | 'builtUp' | 'balcony' | 'saleable'): string | null {
  const values = plans.map((p) => p.areas[key]);
  if (values.every((v) => v === null)) return null;
  const approx = plans.some((p) => p.areas.approximate) && key === 'saleable' ? 'Approx. ' : '';
  return approx + values.map((v) => (v === null ? '—' : formatArea(v))).join(' / ') + ' sq. ft.';
}

export function Compare() {
  const { bhk, setBhk, openEnquiry, setView } = useSelection();

  // Floor variants that share every compared area (Lakeview's 1st and even floors) are listed once.
  const cols = PROJECT_IDS.map((id) => ({
    id,
    p: PROJECTS[id],
    plans: visiblePlans(id, bhk).filter((pl, i, all) => all.findIndex((o) => o.name === pl.name && o.areas.saleable === pl.areas.saleable && o.areas.carpet === pl.areas.carpet) === i),
  }));
  const notStated = <span className="muted">Not stated on the drawing</span>;

  const rows: { label: string; cell: (c: (typeof cols)[number]) => React.ReactNode }[] = [
    { label: 'Neighbourhood', cell: (c) => c.p.neighbourhood },
    {
      label: 'Development',
      cell: (c) => `${c.p.homes} homes on ${c.p.landCents} cents${c.p.homesPerFloor ? `, ${c.p.homesPerFloor} per residential floor` : ''}`,
    },
    {
      label: `${bhk} BHK layouts`,
      cell: (c) => (c.plans.length ? [...new Set(c.plans.map((pl) => pl.name))].join(', ') : 'Not offered'),
    },
    {
      label: 'Saleable area',
      cell: (c) => (
        <>
          {areaList(c.plans, 'saleable') ?? notStated}
          {c.id === 'lakeview' && <span className="size-note">Odd floors / even and 1st floors</span>}
        </>
      ),
    },
    { label: 'Carpet area', cell: (c) => areaList(c.plans, 'carpet') ?? notStated },
    { label: 'Built-up area', cell: (c) => areaList(c.plans, 'builtUp') ?? notStated },
    { label: 'Balcony area', cell: (c) => areaList(c.plans, 'balcony') ?? notStated },
    { label: 'Nearby', cell: (c) => c.p.landmarks.join(', ') },
  ];

  const price = (id: ProjectId) =>
    openEnquiry({ intent: 'pricing', project: id, bhk: bhk as Bhk, planId: null, formLocation: 'compare' });

  return (
    <section id="compare" className="section section--compare" aria-labelledby="compare-title">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Compare homes</p>
          <h2 id="compare-title" className="h2">
            Nova and Lakeview, like for like
          </h2>
          <BhkSwitch value={bhk} onChange={(b) => setBhk(b, 'compare')} label="Compare" />
        </div>

        <div className="compare" aria-live="polite">
          <table className="compare__table">
            <caption className="visually-hidden">{bhk} BHK homes at Trinity Nova and Trinity Lakeview. All areas in square feet.</caption>
            <thead>
              <tr>
                <td />
                {cols.map((c) => (
                  <th key={c.id} scope="col" className={`compare__head compare__head--${c.id}`}>
                    <span className="compare__name">{c.p.name}</span>
                    <span className="compare__loc">{c.p.locality}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  {cols.map((c) => (
                    <td key={c.id} data-project={c.p.shortName}>
                      {r.cell(c)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="compare__actions">
                <th scope="row">Price</th>
                {cols.map((c) => (
                  <td key={c.id} data-project={c.p.shortName}>
                    <button type="button" className="btn btn--primary btn--block" onClick={() => price(c.id)}>
                      {c.p.priceAction}
                    </button>
                    <button type="button" className="link-btn compare__plans" onClick={() => setView(c.id, { scrollTo: 'plans' })}>
                      View {c.p.shortName} floor plans
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="footnote">
          Areas are taken from Trinity’s approved drawings. Saleable area includes a proportionate share of common areas; carpet area is the usable floor area inside the apartment walls.
        </p>
      </div>
    </section>
  );
}
