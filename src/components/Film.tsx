'use client';
import Image from 'next/image';
import { useState } from 'react';
import type { Film as FilmData, ProjectId } from '@/content/projects';
import { track } from '@/lib/client/analytics';
import { CloseButton, Modal } from './Modal';
import { PlayIcon } from './Icons';
import { VideoSources } from './VideoSources';

interface Props {
  film: FilmData;
  /** The project the film belongs to; leave out for the Trinity brand film. */
  project?: ProjectId;
  uiLocation: string;
}

function useFilm({ film, project, uiLocation }: Props) {
  const [open, setOpen] = useState(false);
  const play = () => {
    setOpen(true);
    track('film_play', { project, ui_location: uiLocation, file_name: film.video.h264.split('/').pop() });
  };
  const player = open ? <FilmPlayer film={film} onClose={() => setOpen(false)} /> : null;
  return { play, player };
}

/** Poster with a play button. The film only downloads once the visitor presses play. */
export function FilmCard(props: Props) {
  const { film } = props;
  const { play, player } = useFilm(props);
  return (
    <figure className="film">
      <button type="button" className="film__btn" onClick={play} aria-label={`Play ${film.title} (${film.duration}, ${film.silent ? 'no sound' : 'with sound'})`}>
        <Image src={film.poster} alt="" fill sizes="(min-width: 1280px) 1200px, 100vw" quality={80} />
        <span className="film__play" aria-hidden="true">
          <PlayIcon width={28} height={28} />
        </span>
      </button>
      <figcaption className="film__caption">
        <strong>{film.title}</strong> · {film.duration} · {film.silent ? 'no sound' : 'with sound'}
      </figcaption>
      {player}
    </figure>
  );
}

/** Text link that opens the same player, for places without room for the poster. */
export function FilmLink(props: Props) {
  const { play, player } = useFilm(props);
  return (
    <>
      <button type="button" className="link-btn film-link" onClick={play}>
        <PlayIcon width={14} height={14} /> Watch the film ({props.film.duration})
      </button>
      {player}
    </>
  );
}

function FilmPlayer({ film, onClose }: { film: FilmData; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} labelledBy="film-title" className="modal--lightbox">
      <div className="lightbox">
        <div className="lightbox__top">
          <p id="film-title" className="lightbox__count">
            {film.title}
          </p>
          <CloseButton onClick={onClose} />
        </div>
        <div className="film-player">
          {/* Opened by a click, so browsers allow it to start with sound; the controls cover the rest. */}
          <video controls autoPlay playsInline preload="auto" poster={film.poster}>
            <VideoSources video={film.video} />
          </video>
        </div>
      </div>
    </Modal>
  );
}
