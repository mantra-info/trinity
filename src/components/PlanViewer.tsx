'use client';
import Image, { type StaticImageData } from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloseButton, Modal } from './Modal';
import { ExpandIcon, ZoomIcon } from './Icons';

const MIN = 1;
const MAX = 5;

/** Full-screen drawing viewer with zoom (buttons, wheel, pinch, double-tap, keys) and pan. */
export function PlanViewer({
  open,
  onClose,
  title,
  subtitle,
  src,
  alt,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  src: StaticImageData;
  alt: string;
}) {
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const dialogBody = useRef<HTMLDivElement>(null);
  const [fsAvailable, setFsAvailable] = useState(false);

  useEffect(() => setFsAvailable(typeof document !== 'undefined' && !!document.fullscreenEnabled), []);

  const clamp = useCallback((s: number, p: { x: number; y: number }) => {
    const el = stage.current;
    if (!el || s <= 1) return { x: 0, y: 0 };
    const maxX = ((s - 1) * el.clientWidth) / 2;
    const maxY = ((s - 1) * el.clientHeight) / 2;
    return { x: Math.max(-maxX, Math.min(maxX, p.x)), y: Math.max(-maxY, Math.min(maxY, p.y)) };
  }, []);

  const sRef = useRef(1);
  const pRef = useRef({ x: 0, y: 0 });
  const apply = useCallback((s: number, p: { x: number; y: number }) => {
    sRef.current = s;
    pRef.current = p;
    setScale(s);
    setPos(p);
  }, []);
  const panTo = useCallback((p: { x: number; y: number }) => apply(sRef.current, clamp(sRef.current, p)), [apply, clamp]);

  const zoomTo = useCallback(
    (next: number, origin?: { x: number; y: number }) => {
      const prev = sRef.current;
      const p = pRef.current;
      const s = Math.max(MIN, Math.min(MAX, next));
      let target = { x: (p.x * s) / prev, y: (p.y * s) / prev };
      if (origin && stage.current) {
        const r = stage.current.getBoundingClientRect();
        const ox = origin.x - r.left - r.width / 2;
        const oy = origin.y - r.top - r.height / 2;
        target = { x: ox - ((ox - p.x) * s) / prev, y: oy - ((oy - p.y) * s) / prev };
      }
      apply(s, clamp(s, target));
    },
    [apply, clamp],
  );

  useEffect(() => {
    if (open) apply(1, { x: 0, y: 0 });
  }, [open, src, apply]);

  const onKey = (e: React.KeyboardEvent) => {
    const step = 60;
    if (e.key === '+' || e.key === '=') zoomTo(scale * 1.4);
    else if (e.key === '-') zoomTo(scale / 1.4);
    else if (e.key === '0') zoomTo(1);
    else if (e.key.startsWith('Arrow') && scale > 1) {
      e.preventDefault();
      const d = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key] ?? [0, 0];
      panTo({ x: pRef.current.x + d[0], y: pRef.current.y + d[1] });
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="plan-viewer-title" className="modal--viewer">
      <div className="viewer" ref={dialogBody}>
        <div className="viewer__bar">
          <div>
            <h2 id="plan-viewer-title" className="viewer__title">
              {title}
            </h2>
            {subtitle && <p className="viewer__sub">{subtitle}</p>}
          </div>
          <div className="viewer__tools" role="toolbar" aria-label="Zoom">
            <button type="button" className="icon-btn" onClick={() => zoomTo(scale / 1.4)} disabled={scale <= MIN} aria-label="Zoom out">
              <ZoomIcon mode="out" />
            </button>
            <output className="viewer__level" aria-live="polite">
              {Math.round(scale * 100)}%
            </output>
            <button type="button" className="icon-btn" onClick={() => zoomTo(scale * 1.4)} disabled={scale >= MAX} aria-label="Zoom in">
              <ZoomIcon mode="in" />
            </button>
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => zoomTo(1)} disabled={scale === 1}>
              Reset
            </button>
            {fsAvailable && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Full screen"
                onClick={() => (document.fullscreenElement ? document.exitFullscreen() : dialogBody.current?.requestFullscreen?.())}
              >
                <ExpandIcon />
              </button>
            )}
            <CloseButton onClick={onClose} />
          </div>
        </div>
        <div
          className={`viewer__stage${scale > 1 ? ' is-zoomed' : ''}`}
          ref={stage}
          tabIndex={0}
          role="img"
          aria-label={`${alt}. Use plus and minus to zoom and arrow keys to move.`}
          onKeyDown={onKey}
          onWheel={(e) => zoomTo(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), { x: e.clientX, y: e.clientY })}
          onDoubleClick={(e) => zoomTo(scale > 1 ? 1 : 2.5, { x: e.clientX, y: e.clientY })}
          onPointerDown={(e) => {
            (e.target as Element).setPointerCapture?.(e.pointerId);
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointers.current.size === 2) {
              const [a, b] = [...pointers.current.values()];
              pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), scale };
              drag.current = null;
            } else {
              drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
            }
          }}
          onPointerMove={(e) => {
            if (!pointers.current.has(e.pointerId)) return;
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinch.current && pointers.current.size === 2) {
              const [a, b] = [...pointers.current.values()];
              const d = Math.hypot(a.x - b.x, a.y - b.y);
              zoomTo(pinch.current.scale * (d / pinch.current.d), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
            } else if (drag.current && scale > 1) {
              panTo({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y });
            }
          }}
          onPointerUp={(e) => {
            pointers.current.delete(e.pointerId);
            if (pointers.current.size < 2) pinch.current = null;
            if (pointers.current.size === 0) drag.current = null;
          }}
          onPointerCancel={(e) => {
            pointers.current.delete(e.pointerId);
            pinch.current = null;
            drag.current = null;
          }}
        >
          <div className="viewer__canvas" style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})` }}>
            <Image src={src} alt="" fill sizes="100vw" quality={90} style={{ objectFit: 'contain' }} draggable={false} />
          </div>
        </div>
        <p className="viewer__hint">Pinch, scroll or double-tap to zoom. Drag to move around the drawing.</p>
      </div>
    </Modal>
  );
}
