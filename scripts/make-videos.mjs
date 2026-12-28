#!/usr/bin/env node
/**
 * Builds the site's videos from Trinity's footage in assets-source/video/ (not committed):
 *
 *   public/media/lakeview{.mp4,.av1.mp4}             Lakeview hero loop: muted, 11 s, 1600×900
 *   public/media/nova{.mp4,.av1.mp4}                 Nova hero loop: muted, 33 s, 1600×900
 *   public/media/films/nova-film{.mp4,.av1.mp4,.jpg}       Nova film with titles, 1080p, silent, poster
 *   public/media/films/lakeview-film{.mp4,.av1.mp4,.jpg}   Lakeview promo film, 1080p with sound, poster
 *   public/media/films/trinity-film{.mp4,.av1.mp4,.jpg}    Trinity brand film, 1080p with sound, poster
 *
 * Usage: node scripts/make-videos.mjs [job …] [--check]
 *   job      lakeview-hero, nova-hero, nova-film, lakeview-film, trinity-film (default: all)
 *   --check  also print the VMAF score of each output against its source (0–100; 95+ is
 *            indistinguishable from the source at normal viewing distance)
 *
 * Every file is made twice: AV1 (about 40% smaller, for browsers that decode it) and H.264 (plays
 * everywhere). The quality settings were chosen by VMAF, so both look the same as the source:
 * see docs/HANDOVER.md. The full films use faster presets (same quality, files ~5–10% larger): the
 * slowest ones would take over half an hour, as this ffmpeg build's AV1 encoder has no ARM speed-ups.
 * ffmpeg comes from the ffmpeg-static dev dependency.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';

const SRC = 'assets-source/video';
const OUT = 'public/media';

const H264 = (crf, preset = 'veryslow') => ['-c:v', 'libx264', '-preset', preset, '-tune', 'film', '-crf', String(crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p'];
const AV1 = (crf, preset) => ['-c:v', 'libsvtav1', '-preset', String(preset), '-crf', String(crf), '-pix_fmt', 'yuv420p'];
const AUDIO = ['-c:a', 'aac', '-b:a', '192k'];
const WEB = ['-movflags', '+faststart'];

/**
 * Lakeview hero loop, cut from the end of the brand film (70.6–80.3 s: the tower in sunshine, a sunset
 * aerial over the lake, a daytime aerial). The film burns a logo into the top-left corner and the K-RERA
 * block into the top-right; each shot is cropped clear of both. The 30 fps frames play at 24 fps (every
 * frame kept, the camera moves run 20% slower), and the last second dissolves into the first so the
 * loop has no seam.
 */
const HERO_FILTER = [
  // Frame numbers at 30 fps; shot boundaries are the film's own cuts (72.73 s and 77.13 s).
  '[0:v]trim=start_frame=2118:end_frame=2182,setpts=PTS-STARTPTS,crop=1344:756:208:0,scale=1600:900:flags=lanczos,setsar=1[a]',
  '[0:v]trim=start_frame=2182:end_frame=2314,setpts=PTS-STARTPTS,crop=1508:848:206:232,scale=1600:900:flags=lanczos,setsar=1[b]',
  '[0:v]trim=start_frame=2314:end_frame=2409,setpts=PTS-STARTPTS,crop=1508:848:206:232,scale=1600:900:flags=lanczos,setsar=1[c]',
  '[a][b][c]concat=n=3:v=1:a=0,setpts=N/24/TB,fps=24,split[m0][h0]',
  '[m0]trim=start_frame=24,setpts=PTS-STARTPTS[main]',
  '[h0]trim=end_frame=24,setpts=PTS-STARTPTS[head]',
  // 291 frames in all: the 267 after the first second, ending in a 1 s dissolve into the first 24.
  '[main][head]xfade=transition=fade:duration=1:offset=10.125,format=yuv420p[out]',
].join(';');

const JOBS = {
  'lakeview-hero': {
    source: 'trinity-brand-film.mp4',
    out: 'lakeview',
    hero: true,
    h264: [...H264(20), '-g', '48', '-an'],
    av1: [...AV1(26, 4), '-g', '48', '-an'],
  },
  // Both Nova videos come from scripts/make-nova-film.mjs (run `film` and `loop` first).
  'nova-hero': {
    source: 'previews/nova-loop.mp4',
    out: 'nova',
    size: '1600:900', // the source is 1080p; quality is compared at this size
    h264: ['-vf', 'scale=1600:900:flags=lanczos', ...H264(26.5, 'slow'), '-g', '60', '-an'],
    av1: ['-vf', 'scale=1600:900:flags=lanczos', ...AV1(34, 6), '-g', '60', '-an'],
  },
  'nova-film': {
    source: 'previews/nova-film.mp4',
    out: 'films/nova-film',
    poster: 3, // the tower with the "Trinity Nova" title
    h264: [...H264(21, 'slow'), '-g', '60', '-an'],
    av1: [...AV1(29, 6), '-g', '60', '-an'],
  },
  'lakeview-film': {
    source: 'lakeview-film.mp4',
    out: 'films/lakeview-film',
    poster: 12, // "Introducing the Lakeview at Kundanur" over the elevation at golden hour
    h264: [...H264(20, 'slow'), '-g', '60', ...AUDIO],
    av1: [...AV1(28, 8), '-g', '60', ...AUDIO],
  },
  'trinity-film': {
    source: 'trinity-brand-film.mp4',
    out: 'films/trinity-film',
    poster: 61.5, // a boy holding up the Trinity "Ideas for Living" card
    h264: [...H264(20, 'slow'), '-g', '60', ...AUDIO],
    av1: [...AV1(28, 8), '-g', '60', ...AUDIO],
  },
};

const ff = (args) => execFileSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const mb = (file) => `${(fs.statSync(file).size / 1e6).toFixed(1)} MB`;

function vmaf(file, reference, size) {
  const log = path.join(os.tmpdir(), `vmaf-${process.pid}.json`);
  const lavfi = `[0:v]setpts=PTS-STARTPTS[d];[1:v]setpts=PTS-STARTPTS${size ? `,scale=${size}:flags=lanczos` : ''}[r];[d][r]libvmaf=n_subsample=5:n_threads=${os.cpus().length}:log_fmt=json:log_path=${log}`;
  ff(['-i', file, '-i', reference, '-lavfi', lavfi, '-f', 'null', '-']);
  const score = JSON.parse(fs.readFileSync(log, 'utf8')).pooled_metrics.vmaf.mean;
  fs.rmSync(log);
  return score.toFixed(1);
}

const args = process.argv.slice(2);
const check = args.includes('--check');
const names = args.filter((a) => !a.startsWith('--'));
for (const name of names) if (!JOBS[name]) throw new Error(`Unknown job "${name}". Jobs: ${Object.keys(JOBS).join(', ')}`);

for (const name of names.length ? names : Object.keys(JOBS)) {
  const job = JOBS[name];
  const source = path.join(SRC, job.source);
  const out = path.join(OUT, job.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const t0 = Date.now();

  // The hero is cut and cropped once into a lossless master, so both encodings start from the same frames.
  let master = source;
  if (job.hero) {
    master = path.join(os.tmpdir(), `${name}-${process.pid}-lossless.mp4`);
    ff(['-i', source, '-filter_complex', HERO_FILTER, '-map', '[out]', '-c:v', 'libx264', '-qp', '0', '-preset', 'ultrafast', master]);
  }

  ff(['-i', master, ...job.h264, ...WEB, `${out}.mp4`]);
  ff(['-i', master, ...job.av1, ...WEB, `${out}.av1.mp4`]);
  if (job.poster != null) {
    ff(['-ss', String(job.poster), '-i', source, '-frames:v', '1', '-vf', 'scale=1600:-2:flags=lanczos', '-q:v', '3', `${out}.jpg`]);
  }

  let line = `${name}: ${mb(source)} source → H.264 ${mb(`${out}.mp4`)}, AV1 ${mb(`${out}.av1.mp4`)}`;
  if (check) line += ` · VMAF H.264 ${vmaf(`${out}.mp4`, master, job.size)}, AV1 ${vmaf(`${out}.av1.mp4`, master, job.size)}`;
  console.log(`${line} (${Math.round((Date.now() - t0) / 1000)} s)`);
  if (job.hero) fs.rmSync(master);
}
