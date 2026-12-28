'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { GENERAL_FILM, PROJECTS, PROJECT_IDS, type Picture, type ProjectId } from '@/content/projects';
import { FilmCard } from './Film';
import { useSelection } from './SelectionProvider';
import { CloseButton, Modal } from './Modal';
import { ChevronIcon } from './Icons';
import { ProjectTabs } from './FloorPlans';

interface Item extends Picture {
  project: ProjectId;
}

function itemsFor(view: ProjectId | null): Item[] {
  if (view) return PROJECTS[view].gallery.map((g) => ({ ...g, project: view }));
  // General view: one exterior, living room, pool and community space from each building.
  const pick = (id: ProjectId) =>
    (['exterior', 'living', 'pool', 'community'] as const)
      .map((c) => PROJECTS[id].gallery.find((g) => g.category === c))
      .filter(Boolean)
      .map((g) => ({ ...(g as Picture), project: id }));
  return PROJECT_IDS.flatMap(pick);
}

function label(item: Item) {
  return item.kind === 'render' ? 'Artist’s impression' : `Site photograph, ${item.photoDate}`;
}

export function Gallery() {
  const { view, setView } = useSelection();
  const items = itemsFor(view);
  // The project's own film, or Trinity's brand film on the general view.
  const film = view ? PROJECTS[view].film : GENERAL_FILM;
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="gallery" className="section section--gallery" aria-labelledby="gallery-title">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Gallery</p>
          <h2 id="gallery-title" className="h2">
            {view ? `Inside ${PROJECTS[view].name}` : 'Inside both buildings'}
          </h2>
          <ProjectTabs value={view} onChange={(p) => setView(p)} />
        </div>

        {film && <FilmCard key={film.video.h264} film={film} project={view ?? undefined} uiLocation="gallery" />}

        <ul className={`gallery gallery--${items.length > 6 ? 'many' : 'six'}`}>
          {items.map((item, i) => (
            <li key={item.id} className="gallery__item">
              <button type="button" className="gallery__btn" onClick={() => setOpen(i)} aria-label={`View larger: ${item.caption}, ${PROJECTS[item.project].name}`}>
                <Image src={item.src} alt={item.alt} fill sizes={i === 0 ? '(min-width: 1024px) 640px, 100vw' : '(min-width: 1024px) 320px, 50vw'} quality={75} />
              </button>
              <p className="gallery__caption">
                {item.caption}
                {!view && <span> · {PROJECTS[item.project].shortName}</span>}
                <span className="gallery__tag"> · {label(item)}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      {open !== null && <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Lightbox({ items, index, onIndex, onClose }: { items: Item[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const item = items[index];
  const start = useRef<{ x: number; y: number } | null>(null);
  const prev = () => onIndex((index - 1 + items.length) % items.length);
  const next = () => onIndex((index + 1) % items.length);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Modal open onClose={onClose} labelledBy="lightbox-caption" className="modal--lightbox">
      <div className="lightbox">
        <div className="lightbox__top">
          <p className="lightbox__count" aria-live="polite">
            {index + 1} of {items.length}
          </p>
          <CloseButton onClick={onClose} />
        </div>
        <div
          className="lightbox__stage"
          onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={(e) => {
            if (!start.current) return;
            const dx = e.clientX - start.current.x;
            const dy = e.clientY - start.current.y;
            start.current = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? next : prev)();
          }}
        >
          <Image key={item.id} src={item.src} alt={item.alt} fill sizes="100vw" quality={80} style={{ objectFit: 'contain' }} draggable={false} />
        </div>
        <div className="lightbox__bar">
          <button type="button" className="icon-btn icon-btn--light" onClick={prev} aria-label="Previous image">
            <ChevronIcon dir="left" />
          </button>
          <p id="lightbox-caption" className="lightbox__caption">
            {item.caption} · {PROJECTS[item.project].name} <span>· {label(item)}</span>
          </p>
          <button type="button" className="icon-btn icon-btn--light" onClick={next} aria-label="Next image">
            <ChevronIcon dir="right" />
          </button>
        </div>
      </div>
    </Modal>
  );
}
