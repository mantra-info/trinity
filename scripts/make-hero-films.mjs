#!/usr/bin/env node
/**
 * Renders the hero films from Trinity's official renders: slow camera moves (push-in, pull-out, pans)
 * joined by dissolves, as a seamless loop. Output: public/media/<film>.mp4 (H.264, no audio).
 *
 * Usage: node scripts/make-hero-films.mjs [film …]      (default: every film below)
 *
 * Chrome records the canvas in real time (MediaRecorder, H.264), so each film takes as long to make as
 * it lasts. Replace these with real drone or walkthrough footage when Trinity supplies it: drop the
 * file in public/media/ under the same name, or point hero.video at it in src/content/projects.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const MEDIA = 'src/assets/media';
const OUT = 'public/media';

// fx / fy: the point to keep in frame (fraction of the picture). move: the camera move for that shot.
const FILMS = {
  'trinity-homes': [
    { file: 'nova/elevation-dusk.jpg', fx: 0.52, fy: 0.4, move: 'push' },
    { file: 'lakeview/elevation-day.jpg', fx: 0.48, fy: 0.5, move: 'panL' },
    { file: 'nova/pool.jpg', fx: 0.5, fy: 0.55, move: 'pull' },
    { file: 'lakeview/entrance.jpg', fx: 0.5, fy: 0.5, move: 'panR' },
  ],
  nova: [
    { file: 'nova/elevation-dusk.jpg', fx: 0.52, fy: 0.4, move: 'push' },
    { file: 'nova/pool.jpg', fx: 0.5, fy: 0.55, move: 'panR' },
    { file: 'nova/club-room.jpg', fx: 0.5, fy: 0.5, move: 'pull' },
    { file: 'nova/living-room.jpg', fx: 0.5, fy: 0.5, move: 'panL' },
  ],
  lakeview: [
    { file: 'lakeview/elevation-day.jpg', fx: 0.48, fy: 0.5, move: 'push' },
    { file: 'lakeview/entrance.jpg', fx: 0.5, fy: 0.5, move: 'panR' },
    { file: 'lakeview/pool.jpg', fx: 0.5, fy: 0.55, move: 'pull' },
    { file: 'lakeview/lobby.jpg', fx: 0.5, fy: 0.5, move: 'panL' },
  ],
};

const SETTINGS = { W: 1600, H: 900, fps: 30, shotSec: 4.5, fadeSec: 1.3, bitrate: 2_400_000, mime: 'video/mp4;codecs=avc1.640028' };

async function renderFilm(page, shots, settings) {
  return page.evaluate(async ({ shots, W, H, fps, shotSec, fadeSec, bitrate, mime }) => {
    const MOVES = {
      push: (p) => ({ s: 1.02 + 0.1 * p, x: 0, y: 0 }),
      pull: (p) => ({ s: 1.12 - 0.1 * p, x: 0, y: 0 }),
      panR: (p) => ({ s: 1.14, x: -0.035 + 0.07 * p, y: 0 }),
      panL: (p) => ({ s: 1.14, x: 0.035 - 0.07 * p, y: 0 }),
    };
    const imgs = await Promise.all(
      shots.map((s) => new Promise((res, rej) => Object.assign(new Image(), { onload() { res(this); }, onerror: rej, src: s.url }))),
    );
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    document.body.append(c);
    const ctx = c.getContext('2d', { alpha: false });
    ctx.imageSmoothingQuality = 'high';
    const N = shots.length;
    const T = N * shotSec;
    const D = shotSec + fadeSec; // each shot is on screen for its own time plus the dissolve into it
    const ease = (a) => a * a * (3 - 2 * a);

    const draw = (k, p, alpha) => {
      const img = imgs[k];
      const m = MOVES[shots[k].move](Math.min(1, Math.max(0, p)));
      const sc = Math.max(W / img.width, H / img.height) * m.s;
      const w = img.width * sc;
      const h = img.height * sc;
      const x = Math.min(0, Math.max(W - w, W / 2 - shots[k].fx * w + m.x * W));
      const y = Math.min(0, Math.max(H - h, H / 2 - shots[k].fy * h + m.y * H));
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, x, y, w, h);
      ctx.globalAlpha = 1;
    };
    // Shot i starts dissolving in at i*shotSec - fadeSec. Shot 0's start wraps to the end, so the loop is seamless.
    const frame = (t) => {
      const i = Math.floor(t / shotSec) % N;
      draw(i, (t - (i * shotSec - fadeSec)) / D, 1);
      const next = (i + 1) * shotSec - fadeSec;
      if (t > next) draw((i + 1) % N, (t - next) / D, ease((t - next) / fadeSec));
    };

    const rec = new MediaRecorder(c.captureStream(fps), { mimeType: mime, videoBitsPerSecond: bitrate });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    frame(0);
    rec.start();
    const t0 = performance.now();
    let frames = 0;
    await new Promise((done) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        if (t >= T) return done();
        frame(t);
        frames++;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    const blob = new Blob(chunks, { type: 'video/mp4' });
    const b64 = await new Promise((r) => Object.assign(new FileReader(), { onload() { r(this.result.split(',')[1]); } }).readAsDataURL(blob));
    return { b64, frames, seconds: T };
  }, { shots, ...settings });
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FILMS);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' }); // Chrome, not Chromium: H.264 needs the proprietary codecs
for (const name of names) {
  const shots = FILMS[name].map((s) => {
    const file = path.join(MEDIA, s.file);
    return { ...s, url: `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}` };
  });
  const page = await browser.newPage();
  const { b64, frames, seconds } = await renderFilm(page, shots, SETTINGS);
  const out = path.join(OUT, `${name}.mp4`);
  fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  console.log(`${out}: ${seconds}s, ${frames} frames drawn (${(frames / seconds).toFixed(0)} fps), ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
  await page.close();
}
await browser.close();
