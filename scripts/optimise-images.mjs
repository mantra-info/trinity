// Produces web-ready masters in src/assets/media from the approved originals in
// assets-source/. next/image then serves responsive AVIF/WebP variants from these.
// Usage: npm run images            (all)   ·   npm run images -- lakeview/pool  (outputs matching a filter)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'assets-source';
const OUT = 'src/assets/media';

/** [source, output, maxWidth, options] */
const jobs = [
  // Brand
  ['brand/Trinity-Logo.webp', 'brand/trinity-logo.png', 600, { trim: true, png: true }],
  ['brand/Trinity-NOVA-Logo-Black.webp', 'brand/nova-logo.png', 520, { trim: true, png: true }],
  ['brand/Logo-in-Black-PNG-scaled.png', 'brand/lakeview-logo.png', 900, { trim: true, png: true }],
  ['brand/Trinity-Nova-RERA-Number-scaled.webp', 'brand/nova-rera-qr.png', 1200, { png: true }],
  ['brand/lake-view-rera-qrcode-black.png', 'brand/lakeview-rera-qr.png', 1200, { trim: true, png: true }],

  // Trinity Nova (artist's impressions)
  ['nova/Trinity-Nova-1.webp', 'nova/elevation-dusk.jpg', 1600],
  ['nova/Trinity-Nova-2.webp', 'nova/pool-deck.jpg', 1600],
  ['nova/Trinity-Nova-5.webp', 'nova/pool.jpg', 1600],
  ['nova/Trinity-Nova-CLUB-ROOM-2.webp', 'nova/club-room.jpg', 1600],
  ['nova/Trinity-Nova-GYM-1.webp', 'nova/health-club.jpg', 1600],
  ['nova/brochure-p22-living.jpg', 'nova/living-room.jpg', 1600],
  ['nova/brochure-p37-party-hall.jpg', 'nova/party-hall.jpg', 2000],
  // Renders embedded in Trinity's Nova brochure PDF
  ['nova/brochure/gate.jpg', 'nova/gate.jpg', 2000],
  ['nova/brochure/foyer.jpg', 'nova/foyer.jpg', 2000],
  ['nova/brochure/tv-wall.jpg', 'nova/tv-wall.jpg', 2000],
  ['nova/brochure/dining.jpg', 'nova/dining.jpg', 2000],
  ['nova/brochure/kitchen.jpg', 'nova/kitchen.jpg', 2000],
  ['nova/brochure/master-bedroom.jpg', 'nova/master-bedroom.jpg', 2000],
  ['nova/brochure/bedroom-green.jpg', 'nova/bedroom-green.jpg', 2000],
  ['nova/brochure/bedroom-cane.jpg', 'nova/bedroom-cane.jpg', 2000],
  ['nova/brochure/study.jpg', 'nova/study.jpg', 2000],
  ['nova/brochure/reception.jpg', 'nova/reception.jpg', 2000],
  ['nova/brochure/lobby-lounge.jpg', 'nova/lobby-lounge.jpg', 2000],
  ['nova/PLAN-A-Trnity-Nova.webp', 'nova/plan-a.webp', 1600, { webp: true }],
  ['nova/FLAT-B-Trinity-Nova.webp', 'nova/plan-b.webp', 1600, { webp: true }],
  ['nova/FLAT-C-Trinity-Nova.webp', 'nova/plan-c.webp', 1600, { webp: true }],
  ['nova/FLAT-D-Trinity-Nova.webp', 'nova/plan-d.webp', 1600, { webp: true }],
  ['nova/TYPICAL-FLOOR-LAYOUT-Trinity-Nova.webp', 'nova/typical-floor.webp', 1600, { webp: true }],
  // From trinitybuild.com/projects/trinity-nova/ (downloaded 28 Dec 2026)
  ['nova/Trinity-Nova-Upper-Ground-Floor-Plan.webp', 'nova/floor-upper-ground.webp', 1600, { webp: true }],
  ['nova/Trinity-Nova-Middle-Ground-Floor-Plan.webp', 'nova/floor-middle-ground.webp', 1600, { webp: true }],
  ['nova/Trinity-Nova-Lower-Ground-Floor-Plan.webp', 'nova/floor-lower-ground.webp', 1600, { webp: true }],

  // Trinity Lakeview (artist's impressions): Trinity's high-resolution stills of 23 Nov 2026 (5000 px,
  // 16-bit PNG; the elevation is 8000 px square). They replace the earlier web-sized renders, which showed
  // an older design (e.g. the "TRINITY LAKE VIEW" gate sign). Masters are 2400 px, the largest size
  // next.config.ts serves.
  ['lakeview/hq/Elevation hq out.png', 'lakeview/elevation-day.jpg', 2400],
  ['lakeview/hq/Gate out.png', 'lakeview/entrance.jpg', 2400],
  ['lakeview/hq/Lobby hq out.png', 'lakeview/drop-off.jpg', 2400],
  ['lakeview/hq/Entry garden out.jpg', 'lakeview/entry-garden.jpg', 2400],
  ['lakeview/hq/Living out.png', 'lakeview/living-room.jpg', 2400],
  ['lakeview/hq/Dining out.png', 'lakeview/tv-lounge.jpg', 2400],
  ['lakeview/hq/Kitchen out.png', 'lakeview/kitchen.jpg', 2400],
  ['lakeview/hq/m bedroom hq out.png', 'lakeview/master-bedroom.jpg', 2400],
  ['lakeview/hq/Pool hq out.png', 'lakeview/pool.jpg', 2400],
  ['lakeview/hq/LOBBY CAM1 HQ OUT.png', 'lakeview/lobby.jpg', 2400],
  ['lakeview/hq/LOBBY CAM2 HQ OUT.png', 'lakeview/lift-lobby.jpg', 2400],
  ['lakeview/hq/gym cam out.png', 'lakeview/health-club.jpg', 2400],
  ['lakeview/hq/Association Hall cam 1 Out.png', 'lakeview/association-hall.jpg', 2400],
  ['lakeview/hq/Association Hall cam 2 Out.png', 'lakeview/association-hall-tables.jpg', 2400],
  // Renders in Trinity's Lakeview brochure PDF, cropped clear of the glass text panel on each page
  ['lakeview/brochure/living.jpg', 'lakeview/living-sofa.jpg', 2400, { crop: { left: 0, top: 0, width: 1105, height: 1080 } }],
  ['lakeview/brochure/bedroom.jpg', 'lakeview/bedroom-leather.jpg', 2400, { crop: { left: 0, top: 0, width: 1105, height: 1080 } }],
  ['lakeview/brochure/dining.jpg', 'lakeview/dining.jpg', 2400, { crop: { left: 520, top: 0, width: 1400, height: 1080 } }],
  ['lakeview/TYPE-B1-3BHK-1-1-scaled.png', 'lakeview/plan-3bhk-type-b-odd.webp', 2400, { webp: true }],
  ['lakeview/TYPE-A1-4BHK-1-1.png', 'lakeview/plan-4bhk-type-a-odd.webp', 2400, { webp: true }],
  ['lakeview/TYPE-B-3BHK-1-1-scaled.png', 'lakeview/plan-3bhk-type-b-even.webp', 2400, { webp: true }],
  ['lakeview/TYPE-A-4BHK-1-1-scaled.png', 'lakeview/plan-4bhk-type-a-even.webp', 2400, { webp: true }],
  ['lakeview/FIRST-FLOOR-B-1-1-scaled.png', 'lakeview/plan-3bhk-type-b-first.webp', 2400, { webp: true }],
  ['lakeview/FIRST-FLOOR-A-1-scaled.png', 'lakeview/plan-4bhk-type-a-first.webp', 2400, { webp: true }],
  // Whole-floor layouts from trinitybuild.com/projects/trinity-lakeview/ (downloaded 28 Dec 2026)
  ['lakeview/BASEMENT-FLOOR-1-1-scaled.png', 'lakeview/floor-basement.webp', 2400, { webp: true }],
  ['lakeview/GROUND-FLOOR-PLAN-1-1-scaled.png', 'lakeview/floor-ground.webp', 2400, { webp: true }],
  ['lakeview/FIRST-FLOOR-1-scaled.png', 'lakeview/floor-first.webp', 2400, { webp: true }],
  ['lakeview/TYPICAL-2-4-6-10-12-14TH-FLOOR-scaled.png', 'lakeview/floor-even.webp', 2400, { webp: true }],
  ['lakeview/TYPICAL-3-5-7-9-11-13TH-FLOOR-1-scaled.png', 'lakeview/floor-odd.webp', 2400, { webp: true }],
  ['lakeview/15TH-FLOOR-1-1-scaled.png', 'lakeview/floor-15.webp', 2400, { webp: true }],
  ['lakeview/TERRACE-1-scaled.png', 'lakeview/floor-terrace.webp', 2400, { webp: true }],
  ['lakeview/map.png', 'lakeview/location-map.webp', 1200, { webp: true }],
];

// Only the jobs whose output path contains one of the arguments, e.g. `npm run images -- lakeview/`.
const only = process.argv.slice(2);
for (const [src, out, maxWidth, opts = {}] of jobs.filter(([, out]) => !only.length || only.some((s) => out.includes(s)))) {
  const input = path.join(SRC, src);
  const output = path.join(OUT, out);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  // 16-bit sources are reduced to 8-bit sRGB on output.
  let img = sharp(input).rotate().toColourspace('srgb');
  if (opts.crop) img = img.extract(opts.crop);
  if (opts.trim) img = img.trim();
  img = img.resize({ width: maxWidth, withoutEnlargement: true });
  img = opts.png
    ? img.png({ compressionLevel: 9, palette: false })
    : opts.webp
    ? img.flatten({ background: '#ffffff' }).webp({ quality: 90, smartSubsample: true })
    : img.flatten({ background: '#ffffff' }).jpeg({ quality: 86, mozjpeg: true, progressive: true });
  const info = await img.toFile(output);
  console.log(`${out.padEnd(40)} ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)} KB`);
}
