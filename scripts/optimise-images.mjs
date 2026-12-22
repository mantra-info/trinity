// Produces web-ready masters in src/assets/media from the approved originals in
// assets-source/. next/image then serves responsive AVIF/WebP variants from these.
// Usage: npm run images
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

  // Trinity Nova (artist's impressions)
  ['nova/Trinity-Nova-1.webp', 'nova/elevation-dusk.jpg', 1600],
  ['nova/Trinity-Nova-2.webp', 'nova/pool-deck.jpg', 1600],
  ['nova/Trinity-Nova-5.webp', 'nova/pool.jpg', 1600],
  ['nova/Trinity-Nova-CLUB-ROOM-2.webp', 'nova/club-room.jpg', 1600],
  ['nova/Trinity-Nova-GYM-1.webp', 'nova/health-club.jpg', 1600],
  ['nova/brochure-p22-living.jpg', 'nova/living-room.jpg', 1600],
  ['nova/brochure-p37-party-hall.jpg', 'nova/party-hall.jpg', 2000],
  ['nova/PLAN-A-Trnity-Nova.webp', 'nova/plan-a.webp', 1600, { webp: true }],
  ['nova/FLAT-B-Trinity-Nova.webp', 'nova/plan-b.webp', 1600, { webp: true }],
  ['nova/FLAT-C-Trinity-Nova.webp', 'nova/plan-c.webp', 1600, { webp: true }],
  ['nova/FLAT-D-Trinity-Nova.webp', 'nova/plan-d.webp', 1600, { webp: true }],
  ['nova/TYPICAL-FLOOR-LAYOUT-Trinity-Nova.webp', 'nova/typical-floor.webp', 1600, { webp: true }],

  // Trinity Lakeview (artist's impressions)
  ['lakeview/1024X533-for-website.jpg.jpeg', 'lakeview/elevation-day.jpg', 1024],
  ['lakeview/Gate-out.jpg-1.jpeg', 'lakeview/entrance.jpg', 2000],
  ['lakeview/Living-Room-2-out.jpg.jpeg', 'lakeview/living-room.jpg', 2000],
  ['lakeview/Pool-out.jpg.jpeg', 'lakeview/pool.jpg', 2000],
  ['lakeview/LOBBY-CAM1-out.jpg.jpeg', 'lakeview/lobby.jpg', 1920],
  ['lakeview/Association-Hall-cam-1-out.jpg.jpeg', 'lakeview/association-hall.jpg', 2000],
  ['lakeview/TYPE-B1-3BHK-1-1-scaled.png', 'lakeview/plan-3bhk-type-b-odd.webp', 2400, { webp: true }],
  ['lakeview/TYPE-A1-4BHK-1-1.png', 'lakeview/plan-4bhk-type-a-odd.webp', 2400, { webp: true }],
  ['lakeview/TYPE-B-3BHK-1-1-scaled.png', 'lakeview/plan-3bhk-type-b-even.webp', 2400, { webp: true }],
  ['lakeview/TYPE-A-4BHK-1-1-scaled.png', 'lakeview/plan-4bhk-type-a-even.webp', 2400, { webp: true }],
  ['lakeview/map.png', 'lakeview/location-map.webp', 1200, { webp: true }],
];

for (const [src, out, maxWidth, opts = {}] of jobs) {
  const input = path.join(SRC, src);
  const output = path.join(OUT, out);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  let img = sharp(input).rotate();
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
