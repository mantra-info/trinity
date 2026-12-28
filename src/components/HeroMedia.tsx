'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { Picture, VideoFile } from '@/content/projects';
import { VideoSources } from './VideoSources';

export interface HeroSlide {
  picture: Picture;
  /** Spoken description. Leave empty for slides that only set the mood. */
  alt: string;
  focus?: { desktop: string; mobile: string };
}

interface Props {
  slides: HeroSlide[];
  /** Slide to show while the visitor points at something; pauses the cycle and fades the film out. */
  hold?: number | null;
  video?: VideoFile;
  /** Time each render stays on screen, in ms. */
  interval?: number;
  sizes?: string;
}

/**
 * Full-bleed cinematic background: a slow crossfade between renders with a gentle push-in,
 * or a muted looping film on desktop when one is supplied.
 * Only the first render loads with the page. The rest mount after `load`, so they never compete
 * with the first paint. Motion stops for reduced-motion visitors, off-screen and in hidden tabs.
 */
export function HeroMedia({ slides, hold = null, video, interval = 6500, sizes = '100vw' }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const loaded = useRef(new Set<number>([0]));
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [armed, setArmed] = useState(false);
  const [motion, setMotion] = useState(false);
  const [running, setRunning] = useState(true);
  const [playVideo, setPlayVideo] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const shown = hold ?? index;

  // Arm the later slides once the page has loaded (and only when motion is welcome).
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMotion(!reduced);
    if (reduced) return;
    let timer = 0;
    const arm = () => {
      timer = window.setTimeout(() => setArmed(true), 900);
    };
    if (document.readyState === 'complete') arm();
    else window.addEventListener('load', arm, { once: true });
    return () => {
      window.removeEventListener('load', arm);
      window.clearTimeout(timer);
    };
  }, []);

  // Pointing at a project shows it at once, motion or not.
  useEffect(() => {
    if (hold == null) return;
    setArmed(true);
    setIndex(hold);
  }, [hold]);

  // Remember the outgoing slide so its push-in keeps running while it fades out.
  const last = useRef(shown);
  useEffect(() => {
    if (last.current === shown) return;
    setLeaving(last.current);
    last.current = shown;
  }, [shown]);

  // Pause everything when the hero is off screen or the tab is hidden.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let onScreen = true;
    const update = () => setRunning(onScreen && document.visibilityState === 'visible');
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  // Advance to the next render that has finished loading.
  useEffect(() => {
    if (!armed || !motion || !running || hold != null || videoOn || slides.length < 2) return;
    const timer = window.setTimeout(() => {
      setIndex((i) => {
        for (let k = 1; k < slides.length; k++) {
          const n = (i + k) % slides.length;
          if (loaded.current.has(n)) return n;
        }
        return i;
      });
    }, interval);
    return () => window.clearTimeout(timer);
  }, [armed, motion, running, hold, videoOn, index, interval, slides.length]);

  // The film: desktop only, never on Save-Data, never for reduced motion.
  useEffect(() => {
    if (!video || !armed || !motion) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (window.matchMedia('(min-width: 1024px)').matches && !saveData) setPlayVideo(true);
  }, [video, armed, motion]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (running) v.play().catch(() => {});
    else v.pause();
  }, [running, playVideo]);

  return (
    <div ref={root} className={`hero-media${running && motion ? '' : ' is-paused'}`}>
      {slides.map((s, i) => {
        if (i > 0 && !armed) return null;
        const state = i === shown ? ' is-active' : i === leaving ? ' is-leaving' : '';
        return (
          <div
            key={s.picture.id}
            className={`hero-media__slide${state}`}
            style={{ ['--focus-d' as string]: s.focus?.desktop ?? '50% 50%', ['--focus-m' as string]: s.focus?.mobile ?? '50% 50%' }}
          >
            <Image
              src={s.picture.src}
              alt={s.alt}
              fill
              sizes={sizes}
              quality={80}
              loading="eager"
              fetchPriority={i === 0 ? 'high' : 'low'}
              onLoad={() => loaded.current.add(i)}
            />
          </div>
        );
      })}
      {playVideo && video && (
        <video
          key={video.h264}
          ref={videoRef}
          className={`hero-media__video${videoOn && hold == null ? ' is-on' : ''}`}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setVideoOn(true)}
        >
          <VideoSources video={video} />
        </video>
      )}
    </div>
  );
}
