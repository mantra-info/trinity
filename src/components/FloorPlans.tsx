'use client';
import Image from 'next/image';
import { useState } from 'react';
import { PROJECTS, PROJECT_IDS, findPlan, formatArea, visiblePlans, type FloorPlan, type ProjectId } from '@/content/projects';
import { track } from '@/lib/client/analytics';
import { useSelection } from './SelectionProvider';
import { BhkSwitch } from './BhkSwitch';
import { PlanViewer } from './PlanViewer';
import { BrochureButton } from './Brochure';
import { WhatsAppButton } from './Contact';
import { ExpandIcon } from './Icons';

function AreaTable({ plan }: { plan: FloorPlan }) {
  const a = plan.areas;
  const rows: [string, number | null][] = [
    ['Saleable area', a.saleable],
    ['Carpet area', a.carpet],
    ['Built-up area', a.builtUp],
    ['Balcony area', a.balcony],
    ...(a.openTerrace ? [['Open terrace', a.openTerrace] as [string, number]] : []),
  ];
  return (
    <dl className="areas">
      {rows.map(([label, v]) => (
          <div key={label} className={v === null ? 'areas__row is-empty' : 'areas__row'}>
            <dt>{label}</dt>
            <dd>{v === null ? 'Not stated on the drawing' : `${a.approximate && label === 'Saleable area' ? 'Approx. ' : ''}${formatArea(v)} sq. ft.`}</dd>
          </div>
        ))}
      <div className="areas__row">
        <dt>Floors</dt>
        <dd>{plan.floorVariant}</dd>
      </div>
    </dl>
  );
}

export function FloorPlans() {
  const { view, bhk, planId, setBhk, setView, selectPlan, openEnquiry } = useSelection();
  const [viewer, setViewer] = useState<{ src: FloorPlan['drawing']; title: string; subtitle?: string; alt: string } | null>(null);

  // Every home plan is always listed; the bedroom switch only picks which one is open.
  const allPlans = view ? visiblePlans(view) : [];
  const plans = allPlans.filter((p) => p.bhk === bhk);
  const explicit = findPlan(planId);
  const shown = view ? (explicit && explicit.project === view && explicit.bhk === bhk ? explicit : plans[0] ?? null) : null;

  const choose = (plan: FloorPlan) => {
    selectPlan(plan);
    track('floor_plan_view', { project: plan.project, plan_id: plan.id, bhk: plan.bhk, floor_variant: plan.floorVariantId, ui_location: 'plan_selector' });
  };

  const openDrawing = (plan: FloorPlan) => {
    track('floor_plan_view', { project: plan.project, plan_id: plan.id, bhk: plan.bhk, floor_variant: plan.floorVariantId, ui_location: 'drawing_open' });
    setViewer({
      src: plan.drawing,
      alt: plan.drawingAlt,
      title: `${PROJECTS[plan.project].name} · ${plan.name} · ${plan.bhk} BHK`,
      subtitle: `${plan.areas.approximate ? 'Approx. ' : ''}${formatArea(plan.areas.saleable)} sq. ft. saleable · ${plan.floorVariant}`,
    });
  };

  return (
    <section id="plans" className="section section--plans" aria-labelledby="plans-title">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Explore a floor plan</p>
          <h2 id="plans-title" className="h2">
            {view ? `${PROJECTS[view].name} floor plans` : 'Choose a project to open its floor plans'}
          </h2>
          <div className="plans__filters">
            <ProjectTabs value={view} onChange={(p) => setView(p)} />
            {view && <BhkSwitch value={bhk} onChange={(b) => setBhk(b, 'plans')} label="Floor plans" />}
          </div>
        </div>

        {!view && (
          <div className="plan-grid">
            {PROJECT_IDS.map((id) => (
              <div key={id} className={`plan-group plan-group--${id}`}>
                <h3 className="plan-group__title">
                  {PROJECTS[id].name} <span>· {PROJECTS[id].locality}</span>
                </h3>
                <ul className="plan-cards">
                  {visiblePlans(id).map((pl) => (
                    <li key={pl.id}>
                      <button type="button" className="plan-card" onClick={() => choose(pl)}>
                        <span className="plan-card__thumb">
                          <Image src={pl.drawing} alt="" fill sizes="(min-width: 1024px) 280px, 45vw" quality={70} />
                        </span>
                        <span className="plan-card__name">
                          {pl.name} · {pl.bhk} BHK
                        </span>
                        {pl.floorLabel && <span className="plan-card__area">{pl.floorLabel}</span>}
                        <span className="plan-card__area">
                          {pl.areas.approximate ? 'Approx. ' : ''}
                          {formatArea(pl.areas.saleable)} sq. ft. saleable
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {view && shown && (
          <div className="plan-explorer">
            <div className="plan-explorer__list" role="group" aria-label={`Home plans at ${PROJECTS[view].name}`}>
              {allPlans.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  aria-pressed={pl.id === shown.id}
                  className="plan-option"
                  onClick={() => choose(pl)}
                >
                  <span className="plan-option__name">
                    {pl.name} · {pl.bhk} BHK
                  </span>
                  {pl.floorLabel && <span className="plan-option__area">{pl.floorLabel}</span>}
                  <span className="plan-option__area">
                    {pl.areas.approximate ? 'Approx. ' : ''}
                    {formatArea(pl.areas.saleable)} sq. ft. saleable
                  </span>
                </button>
              ))}
              {plans.length === 1 && view === 'nova' && bhk === 4 && <p className="muted plan-explorer__note">Plan C is the only 4 BHK layout at Nova.</p>}
              {view === 'lakeview' && <p className="muted plan-explorer__note">Areas vary by floor. Even-floor homes have larger entry gardens; first-floor homes also have open terraces.</p>}
            </div>

            <figure className="plan-explorer__drawing">
              <button type="button" className="plan-explorer__open" onClick={() => openDrawing(shown)} aria-label={`Open ${shown.name} drawing full screen with zoom`}>
                <Image key={shown.id} src={shown.drawing} alt={shown.drawingAlt} fill sizes="(min-width: 1024px) 760px, 100vw" quality={90} />
                <span className="plan-explorer__zoom">
                  <ExpandIcon /> Zoom and full screen
                </span>
              </button>
              <figcaption className="visually-hidden">{shown.drawingAlt}</figcaption>
            </figure>

            <div className="plan-explorer__details">
              <p className="kicker">{PROJECTS[view].name}</p>
              <h3 className="h3">
                {shown.name} · {shown.bhk} BHK
              </h3>
              <AreaTable plan={shown} />
              {shown.note && <p className="size-note">{shown.note}</p>}
              <div className="plan-explorer__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--block"
                  onClick={() => openEnquiry({ intent: 'pricing', project: shown.project, bhk: shown.bhk, planId: shown.id, formLocation: 'floor_plan' })}
                >
                  Request price for this plan
                </button>
                <BrochureButton project={view} uiLocation="floor_plan" />
                <WhatsAppButton uiLocation="floor_plan" className="btn btn--quiet" />
              </div>
            </div>
          </div>
        )}

        {(view ? [view] : PROJECT_IDS).filter((id) => PROJECTS[id].floorLayouts.length > 0).map((id) => (
          <div key={id} className={`floor-layouts floor-layouts--${id}`}>
            <h3 className="h3">{PROJECTS[id].name}, floor by floor</h3>
            <ul className="floor-layouts__list">
              {PROJECTS[id].floorLayouts.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    className="floor-layout"
                    onClick={() => setViewer({ src: l.drawing, alt: `${PROJECTS[id].name} ${l.title} layout: ${l.body}`, title: `${PROJECTS[id].name} · ${l.title}`, subtitle: l.body })}
                  >
                    <span className="floor-layout__thumb">
                      <Image src={l.drawing} alt="" fill sizes="(min-width: 1024px) 420px, 90vw" quality={80} />
                    </span>
                    <span className="floor-layout__title">{l.title}</span>
                    <span className="floor-layout__body">{l.body}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {viewer && <PlanViewer open onClose={() => setViewer(null)} {...viewer} />}
    </section>
  );
}

export function ProjectTabs({ value, onChange }: { value: ProjectId | null; onChange: (p: ProjectId) => void }) {
  return (
    <div className="project-tabs" role="group" aria-label="Project">
      {PROJECT_IDS.map((id) => (
        <button key={id} type="button" aria-pressed={value === id} className={`project-tab project-tab--${id}`} onClick={() => onChange(id)}>
          <span className="project-tab__name">{PROJECTS[id].shortName}</span>
          <span className="project-tab__loc">{PROJECTS[id].locality}</span>
        </button>
      ))}
    </div>
  );
}
