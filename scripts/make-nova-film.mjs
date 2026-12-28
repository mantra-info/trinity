#!/usr/bin/env node
/**
 * Trinity Nova film, made only from Trinity's own renders (extracted from the official Nova brochure into
 * assets-source/nova/brochure/, not committed). Nothing in the pictures is generated or redrawn:
 * some rooms are projected onto a simple 3D box so the camera can really move forward (only where that keeps
 * straight edges straight; the other shots use a plain push or pan), clouds drift, and the
 * pool water ripples. Every frame is drawn in order (not recorded live), so no frame is ever dropped.
 *
 * Usage: node scripts/make-nova-film.mjs [film|loop] [--stills]
 *   film      (default) titles, "Artist's impression" label, K-RERA end card: 1080p, silent
 *   loop      the same shots without words, last shot dissolving into the first, for behind the hero text
 *   --stills  only save one frame from the middle of each shot, for checking
 * Output: assets-source/video/previews/ (not served). Titles repeat facts from src/content/projects.ts.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import ffmpegPath from 'ffmpeg-static';

const SRC = 'assets-source/nova/brochure/';
const OUT = 'assets-source/video/previews/';
const FPS = 30;
const FADE = 0.8;

/**
 * All positions are fractions of the picture. view: [centre x, centre y, width] at the start and end.
 * box: vanishing point and back wall [vpx, vpy, left, right, top, bottom] of the room; cam: camera
 * [sideways, up, forward] at the start and end (forward 1 = the distance to the back wall).
 * still: polygons the drifting sky must not move. water: polygon that ripples.
 */
const SHOTS = [
  { file: 'elevation-day', sec: 5.6, view: [[0.5, 0.72, 0.66], [0.5, 0.578, 1]], sky: 0.03,
    still: [[[0.33, 0.31], [0.53, 0.31], [0.65, 0.42], [0.7, 0.72], [0.7, 1], [0.27, 1], [0.27, 0.78], [0.33, 0.76]], [[0, 0.86], [1, 0.84], [1, 1], [0, 1]]],
    title: 'Trinity Nova', sub: 'Kakkanad, Kochi', big: true },
  { file: 'gate', sec: 4.1, view: [[0.5, 0.5, 1], [0.53, 0.54, 0.86]], title: '48 homes on 60 cents', sub: 'In the neighbourhood of Infopark and SmartCity' },
  { file: 'reception', sec: 4.1, view: [[0.5, 0.5, 1], [0.488, 0.53, 0.86]], title: 'Four homes on each floor', sub: 'Every residential floor, around a shared core with two lifts' },
  { file: 'living', sec: 4.4, view: [[0.5, 0.55, 0.96], [0.5, 0.55, 0.96]], box: [0.5, 0.52, 0.3, 0.69, 0.29, 0.7], cam: [[-0.018, 0, 0.01], [0.018, 0, 0.08]], title: '3 & 4 BHK homes', sub: '2,030 to 2,742 sq. ft. saleable area' },
  { file: 'dining', sec: 3.6, view: [[0.45, 0.57, 0.86], [0.5, 0.56, 0.96]] },
  { file: 'pool', sec: 4.4, view: [[0.5, 0.5, 0.97], [0.5, 0.5, 0.97]], box: [0.3, 0.45, 0.15, 0.46, -3, 0.52], cam: [[-0.012, 0, 0], [0.012, 0, 0.07]],
    water: [[0.18, 0.54], [0.45, 0.54], [1, 0.74], [1, 1.05], [-0.05, 1.05], [-0.05, 0.9]], title: 'Swimming pool and children’s pool' },
  { file: 'club-room', sec: 3.9, view: [[0.455, 0.52, 0.9], [0.53, 0.52, 0.88]], title: 'Clubhouse with table tennis' },
  { file: 'health-club', sec: 3.5, view: [[0.392, 0.57, 0.78], [0.42, 0.59, 0.69]], title: 'Health club' },
  { file: 'elevation-dusk', sec: 6.4, view: [[0.5, 0.5, 1], [0.47, 0.5, 0.88]], sky: -0.035, glow: true,
    still: [[[0.27, 0.12], [0.46, 0.12], [0.62, 0.26], [0.66, 0.6], [0.66, 1], [0.21, 1], [0.21, 0.69], [0.27, 0.67]], [[0, 0.79], [1, 0.79], [1, 1], [0, 1]], [[0.88, 0.55], [1, 0.55], [1, 1], [0.88, 1]]], end: true },
];

const args = process.argv.slice(2);
const loop = args.includes('loop');
const stills = args.includes('--stills');
fs.mkdirSync(OUT, { recursive: true });
const uri = (f, type) => `data:image/${type};base64,${fs.readFileSync(f).toString('base64')}`;

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('page:', m.text()));
await page.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Manrope:wght@500;600&display=block">`, { waitUntil: 'networkidle' });

const total = await page.evaluate(async ({ shots, FADE, loop, logo, rera }) => {
  const W = 1920, H = 1080;
  const fonts = await Promise.all([document.fonts.load('500 90px "Cormorant Garamond"'), document.fonts.load('500 30px Manrope')]);
  if (fonts.some((f) => !f.length)) throw new Error('fonts did not load');
  const load = (src) => new Promise((ok, no) => Object.assign(new Image(), { onload() { ok(this); }, onerror: no, src }));
  const glc = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const gl = glc.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
    out vec2 s; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); s=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; in vec2 s; out vec4 o;
    uniform sampler2D img, mask; uniform vec3 view, cam; uniform vec2 vp; uniform vec4 box; uniform float ar, time, sky, glow; uniform bool room;
    // Units: picture widths, on both axes. ar = picture height / width.
    void main(){
      vec2 p=vec2(view.x,view.y*ar)+(s-.5)*vec2(view.z,view.z*${H / W});
      if(room){
        vec2 v=vec2(vp.x,vp.y*ar), d=p-v;
        float l=box.x-v.x, r=box.y-v.x, t=box.z*ar-v.y, b=box.w*ar-v.y;
        float tx=d.x>0.?(r-cam.x)/max(d.x,1e-5):(l-cam.x)/min(d.x,-1e-5);
        float ty=d.y>0.?(b-cam.y)/max(d.y,1e-5):(t-cam.y)/min(d.y,-1e-5);
        float z=min(1.-cam.z,min(tx,ty));
        p=v+(cam.xy+d*z)/(z+cam.z);
      }
      vec2 uv=vec2(p.x,p.y/ar);
      vec4 m=texture(mask,uv);
      uv.x+=sky*(1.-m.r);
      if(m.g>0.){
        float near=clamp((uv.y-.5)*2.,0.,1.), q=1./(near+.12);
        vec2 w=vec2(sin(uv.x*46.*q*.5+time*1.7+sin(uv.y*60.*q*.4-time*1.1)),sin(uv.y*95.*q*.5-time*2.1+sin(uv.x*30.+time*.9)));
        uv+=w*m.g*near*vec2(.0035,.0045);
      }
      vec3 c=texture(img,uv,-.6).rgb;
      if(glow>0.){ float warm=smoothstep(.1,.35,c.r-c.b)*smoothstep(.45,.8,c.r)*m.r; c*=1.+warm*glow; }
      o=vec4(c,1);
    }`));
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr); gl.viewport(0, 0, W, H);
  const U = (n) => gl.getUniformLocation(pr, n);
  const tex = (src, mip) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE);
    return t;
  };
  let start = 0;
  for (const s of shots) {
    const im = await load(s.url);
    s.ar = im.height / im.width; s.tex = tex(im, true);
    const m = Object.assign(document.createElement('canvas'), { width: 1024, height: Math.round(1024 * s.ar) }), x = m.getContext('2d');
    const poly = (pts) => { x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a * m.width, b * m.height)); x.fill(); };
    x.fillStyle = '#000'; x.fillRect(0, 0, m.width, m.height); x.globalCompositeOperation = 'lighter';
    // Red: held still. A wide feather outside the building, solid on it.
    if (s.still) for (const blur of [90, 60, 30, 0]) { x.filter = blur ? `blur(${blur}px)` : 'none'; x.fillStyle = '#f00'; s.still.forEach(poly); }
    if (s.water) { x.filter = 'blur(7px)'; x.fillStyle = '#0f0'; poly(s.water); }
    s.mask = tex(m, false); s.start = start; start += s.sec - FADE;
  }
  const T = loop ? start : start + FADE;
  const logoIm = await load(logo), reraIm = await load(rera);
  // The brochure stores the logo as a white-on-black mask: use its brightness as opacity.
  const lg = Object.assign(document.createElement('canvas'), { width: logoIm.width, height: logoIm.height }), lx = lg.getContext('2d');
  lx.drawImage(logoIm, 0, 0); const px = lx.getImageData(0, 0, lg.width, lg.height); let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
  for (let i = 0; i < px.data.length; i += 4) { const a = px.data[i]; px.data.set([255, 255, 255, a], i); if (a > 60) { const X = (i / 4) % lg.width, Y = (i / 4 / lg.width) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } }
  lx.putImageData(px, 0, 0);

  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { alpha: false });
  const cl = (v) => Math.min(1, Math.max(0, v)), smooth = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
  // Constant speed with softened ends, so dissolves join two moving pictures.
  const glide = (v) => 0.75 * cl(v) + 0.25 * smooth(v);
  const mix = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
  const picture = (s, t, alpha) => {
    const p = glide(t / s.sec);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.mask);
    gl.uniform1i(U('img'), 0); gl.uniform1i(U('mask'), 1);
    gl.uniform3fv(U('view'), mix(...s.view, s.box ? p : smooth(t / s.sec) * 0.5 + p * 0.5));
    gl.uniform1i(U('room'), s.box ? 1 : 0);
    if (s.box) { gl.uniform2f(U('vp'), s.box[0], s.box[1]); gl.uniform4f(U('box'), ...s.box.slice(2)); gl.uniform3fv(U('cam'), mix(...s.cam, p)); }
    gl.uniform1f(U('ar'), s.ar); gl.uniform1f(U('time'), t); gl.uniform1f(U('sky'), (s.sky ?? 0) * (p - 0.5)); gl.uniform1f(U('glow'), s.glow ? 0.35 * smooth(t / 3) : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    g.globalAlpha = alpha; g.drawImage(glc, 0, 0); g.globalAlpha = 1;
  };
  const words = (s, t) => {
    const a = smooth((t - 0.7) / 0.7) * (1 - smooth((t - (s.sec - 1.3)) / 0.5));
    if (!s.title || a <= 0) return;
    const y = 930 + 14 * (1 - smooth((t - 0.7) / 0.9)), size = s.big ? 132 : 74;
    g.save(); g.globalAlpha = a;
    const sh = g.createLinearGradient(0, 640, 0, H); sh.addColorStop(0, 'rgba(12,18,22,0)'); sh.addColorStop(1, 'rgba(12,18,22,.72)'); g.fillStyle = sh; g.fillRect(0, 640, W, H - 640);
    g.fillStyle = '#c9a25e'; g.fillRect(110, y - size * 0.95 - (s.sub ? 48 : 0), 64, 3);
    g.fillStyle = '#fbf8f1'; g.font = `500 ${size}px "Cormorant Garamond"`; g.fillText(s.title, 106, y - (s.sub ? 48 : 0));
    if (s.sub) { g.font = '500 30px Manrope'; g.fillText(s.sub, 110, y + 8); }
    g.restore();
  };
  const endCard = (s, t) => {
    const a = smooth((t - 1.8) / 0.9); if (a <= 0) return;
    g.save(); g.globalAlpha = a * 0.62; g.fillStyle = '#0c1216'; g.fillRect(0, 0, W, H); g.globalAlpha = a;
    const lw = 430, lh = (lw * (y1 - y0)) / (x1 - x0); g.drawImage(lg, x0, y0, x1 - x0, y1 - y0, (W - lw) / 2, 190, lw, lh);
    g.textAlign = 'center'; g.fillStyle = '#fbf8f1'; g.font = '500 54px "Cormorant Garamond"'; g.fillText('3 & 4 BHK homes in Kakkanad, Kochi', W / 2, 190 + lh + 96);
    const rw = 640, rh = (rw * reraIm.height) / reraIm.width; g.fillStyle = '#fff'; g.fillRect((W - rw) / 2 - 24, 780, rw + 48, rh + 32); g.drawImage(reraIm, (W - rw) / 2, 796, rw, rh);
    g.restore();
  };
  window.frame = (t) => {
    const on = shots.map((s) => ({ s, t: loop && s === shots[0] && t > s.sec ? t - T : t - s.start })).filter(({ s, t: k }) => k >= 0 && k < s.sec);
    // In the loop the first shot returns under the last one's dissolve; its own opening fade is skipped at t = 0.
    if (loop && t >= T - 0) return null;
    const last = shots[shots.length - 1];
    if (loop && t < FADE) { picture(last, t + T - last.start, 1); picture(shots[0], t, smooth(t / FADE)); }
    else on.forEach(({ s, t: k }, i) => picture(s, k, i ? smooth(k / FADE) : 1));
    if (!loop) {
      on.forEach(({ s, t: k }) => { words(s, k); if (s.end) endCard(s, k); });
      g.save(); g.globalAlpha = 0.9; g.textAlign = 'right'; g.font = '500 22px Manrope'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 8; g.fillText('Artist’s impression', W - 48, H - 36); g.restore();
      const black = Math.max(1 - smooth(t / 0.6), smooth((t - (T - 0.6)) / 0.6)); if (black > 0) { g.globalAlpha = black; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    }
    return c.toDataURL('image/jpeg', 0.96).slice(23);
  };
  window.middles = shots.map((s) => s.start + s.sec * (s.end ? 0.75 : 0.5));
  return T;
}, { shots: SHOTS.map((s) => ({ ...s, url: uri(`${SRC}${s.file}.jpg`, 'jpeg') })), FADE, loop, logo: uri(`${SRC}logo-mask.jpg`, 'jpeg'), rera: uri('assets-source/brand/Trinity-Nova-RERA-Number-scaled.webp', 'webp') });

const grab = async (t) => Buffer.from(await page.evaluate((k) => window.frame(k), t), 'base64');
const name = loop ? 'nova-loop' : 'nova-film';
if (stills) {
  const at = await page.evaluate(() => window.middles);
  for (const [i, t] of at.entries()) fs.writeFileSync(`${OUT}${name}-still-${i + 1}.jpg`, await grab(t));
} else {
  const ff = spawn(ffmpegPath, ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', `${OUT}${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(total * FPS);
  for (let i = 0; i < n; i++) if (!ff.stdin.write(await grab(Math.min(i / FPS, total - 1e-4)))) await once(ff.stdin, 'drain');
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  if (code) throw new Error(`ffmpeg exited with ${code}`);
  console.log(`${OUT}${name}.mp4: ${total.toFixed(1)} s, ${(fs.statSync(`${OUT}${name}.mp4`).size / 1e6).toFixed(1)} MB`);
}
await browser.close();
