# Handover: Trinity Homes landing page (`/homes`)

**Internal document.** It contains unverified references that must not be published. The `docs/` folder is never served by the site.

## 1. Run it

Requirements: Node.js 22.13 or later (built and tested on Node 24). The lead store uses the built-in `node:sqlite`.

```bash
npm ci
cp .env.example .env.local          # fill in secrets; leave CRM_WEBHOOK_URL empty to stay in test mode
npm run build && npm start          # http://localhost:3140/homes
npm run dev                         # development, same port
```

Tests:

```bash
npx playwright install chromium webkit   # once; desktop tests also use installed Google Chrome
npm test                                  # unit: validation, messages, analytics privacy
npm run test:e2e                          # 102 browser tests on Chrome desktop, Android Chrome, iPhone WebKit
node scripts/measure-vitals.mjs           # LCP / CLS / INP on throttled mobile (server must be running)
node scripts/capture-previews.mjs         # screenshots into docs/previews
```

The e2e suite starts its own server on port 3150 with a throwaway database (`storage/test-data`). Its third-party requests are blocked.

## 2. Structure

| Path | What it is |
|---|---|
| `src/content/projects.ts` | **The single data source** for both projects: hero copy, plans and areas, amenities, specifications, landmarks, registration, gallery. Everything on the page, the FAQ, CRM payloads and WhatsApp messages comes from here. |
| `src/content/site.ts` | Company name, address and disclosure sentences |
| `src/config/server.ts` | All environment settings. Secrets stay here (`server-only`); `publicConfig()` is the only part sent to the browser. |
| `src/app/homes/page.tsx` | The page. It reads `?project=` on the server, so the correct hero is in the first HTML. |
| `src/components/` | Sections (Hero, Compare, FloorPlans + PlanViewer, Gallery, Sections, EnquiryForm, Overlays for dialogs, consent and tags). `HeroMedia` is the full-screen hero background; `ScrollReveal` handles the section entrances. |
| `src/lib/lead-schema.ts` | Enquiry validation, shared by browser and server |
| `src/lib/server/` | Lead store (SQLite), outbox delivery, request checks, brochure access |
| `src/app/api/` | `leads`, `brochure/[project]`, `brochure-request`, `crm/status`, `outbox/run`, `admin/offline-conversions` |
| `assets-source/` | Original official images and footage (not committed, not served). Trinity's films are in `assets-source/video/`. |
| `src/assets/media/` | Optimised copies produced by `npm run images`. Next.js serves AVIF/WebP at the right size. |
| `public/media/` | Hero loops and films (`films/`), produced by `scripts/make-videos.mjs` and `scripts/make-hero-films.mjs` |
| `storage/brochures/` | Approved PDFs, served only to visitors with an enquiry reference |
| `storage/data/` | Lead database and test CRM inbox (not committed) |

## 3. Editing content

- **Areas and plans:** edit `plans` in `projects.ts`.
  - Areas are in sq. ft. exactly as printed on Trinity's drawings.
  - Set `approximate: true` where the source says areas vary by floor.
  - Leave a value `null` when the drawing does not state it. The page then says "Not stated on the drawing"; never estimate.
  - Plans with `verified: false` are kept in the data but never rendered or accepted by the API.
- **Images:**
  - Use only official renders and drawings.
  - Put the original in `assets-source/`, add it to `scripts/optimise-images.mjs`, run `npm run images`, then reference it in `projects.ts`.
  - Every render is labelled "Artist’s impression" automatically.
  - Never use photographed paper, handwritten notes, glare photos or another project's material.
- **Hero:**
  - Each project hero opens on its elevation, then crossfades through the gallery pictures listed in `hero.reel` (by gallery id).
  - Each hero also has a looping film in `public/media/`, set by `hero.video` and `GENERAL_HERO_VIDEO` in projects.ts.
    - `lakeview.mp4` / `lakeview.av1.mp4` is Trinity's own footage: 11 seconds from the end of the brand film (the tower, a sunset aerial over the lake, a daytime aerial), cropped clear of the logo and K-RERA block burned into the film's corners. Made by `node scripts/make-videos.mjs lakeview-hero`.
    - `nova.mp4` / `nova.av1.mp4` is made only from the renders in Trinity's Nova brochure: `node scripts/make-nova-film.mjs loop`, then `node scripts/make-videos.mjs nova-hero`. Nothing in it is AI-generated.
    - `trinity-homes.mp4` is made from the official renders by `node scripts/make-hero-films.mjs` (Chrome records it in real time: about 20 seconds). Re-run it after changing renders.
  - The film plays on desktop only, after the page has loaded, and never for Save-Data or reduced-motion visitors. Phones keep the render crossfade, which costs no extra download.
  - On the general view, pointing at a project in the strip fades the film out and brings that building up.
- **Films:**
  - `film` on a project (Nova, Lakeview) and `GENERAL_FILM` (Trinity's brand film, "Ideas for Living") appear as a poster card at the top of the gallery; project films also have a "Watch the film" link in the hero. Nova's (titles, K-RERA end card, no sound, marked `silent`) comes from `node scripts/make-nova-film.mjs film`, then `node scripts/make-videos.mjs nova-film`. Play opens a full-screen player with sound. Nothing downloads until play is pressed.
  - Sources: `assets-source/video/lakeview-film.mp4` (71 s promo) and `trinity-brand-film.mp4` (92 s), as Trinity sent them on WhatsApp on 22 Dec 2026. A third clip was a 720p copy of the Lakeview film and is not used.
  - `node scripts/make-videos.mjs` rebuilds every video and poster; add `--check` to print VMAF scores.
- **Video encoding:**
  - Every video is published twice: AV1 (`.av1.mp4`), which browsers that can decode it pick first, and H.264 (`.mp4`), which plays everywhere (`src/components/VideoSources.tsx`).
  - Quality levels were chosen by VMAF, a perceptual score from 0 to 100, measured against the source; 95+ is indistinguishable at normal viewing distance. The hero loop scores 97.1 in both encodings (H.264 CRF 20, AV1 CRF 26): 7.3 MB and 4.9 MB.
  - The films are full 1080p with AAC 192 kbps stereo sound (H.264 CRF 20, AV1 CRF 28), on faster presets because this ffmpeg build's AV1 encoder has no ARM speed-ups.
  - ffmpeg comes from the `ffmpeg-static` dev dependency; no system install is needed.
- **Prices:** `priceSheet` is `null` for both projects, and price actions collect an enquiry instead. Do not infer prices from banners or handwriting.
- **Brochure:** put the approved PDF in `storage/brochures/` and set `brochure` on the project. Until then the page offers "Request brochure".
- **Registration:**
  - Set `registration` only after checking the certificate on rera.kerala.gov.in.
  - The Nova registration (K-RERA/PRJ/ERN/218/2024) matches the official brochure and QR.
  - The Lakeview registration (K-RERA/PRJ/ERN/165/2026) was confirmed as verified on 23 Dec 2026 and is shown with Trinity's official QR. Trinity's Lakeview films also carry it in the top-right corner.
- **Contact details, pins, legal links:** environment variables, see `.env.example`.

## 4. Data status

| Item | Status | Source |
|---|---|---|
| Nova plans B, A, D, C: carpet, built-up, saleable | Shown, exact | Brief; matches the official Nova brochure |
| Nova balcony areas: A 160, B 162, C 265, D 229 | Shown, exact | Trinity's WhatsApp message, received 30 Dec 2026, which lists each beside its plan's carpet area; not printed on the drawings |
| Nova typical floor plan | Shown | Official brochure |
| Nova K-RERA/PRJ/ERN/218/2024 + QR | Shown | Official brochure and trinitybuild.com |
| Lakeview Type B 3 BHK, Type A 4 BHK on typical floors (3rd, 5th … 13th): 2,378.13 / 3,101.64 saleable | Shown as approximate, "areas vary by floor" | Brief; matches trinitybuild.com odd-floor drawings |
| Lakeview even-floor variants: 2,451.05 / 3,218.70 | Shown as approximate | trinitybuild.com drawings, 28 Dec 2026 |
| Lakeview first-floor homes: same areas, plus open terraces of 937.20 / 1,057.71 | Shown; the terrace is listed separately | trinitybuild.com drawings, 28 Dec 2026 |
| Lakeview whole-floor layouts (basement to terrace) | Shown | trinitybuild.com drawings, 28 Dec 2026 |
| Lakeview extra amenities, specifications and nearby places | Shown | trinitybuild.com project page, 28 Dec 2026 |
| "24 Hours Power" (Nova brochure, trinitybuild.com) | Shown as "Round-the-clock power backup" | Reworded because apartment backup is limited to 1,500 W; the limit is stated under Specifications |
| Lakeview built-up area | Not stated | Not printed on the drawings |
| Lakeview K-RERA/PRJ/ERN/165/2026 + QR | Shown (verified 23 Dec 2026) | Brief, trinitybuild.com QR, Trinity's films and official QR artwork |
| Nova renders | Shown: 17 | trinitybuild.com and the images embedded in the Nova brochure PDF. The brochure's balcony, play-area and EV pictures are stock photos and are **not used** |
| Lakeview renders | Shown: 14 high-resolution stills, plus 3 brochure renders (living room, dining, bedroom) | Lakeview brochure PDF and Trinity's HQ stills of 23 Nov 2026; they replace the earlier web-sized renders, which showed an older design |
| Map pins for both projects | **Not set** | trinitybuild.com uses the corporate office pin for both |
| Nova location details on trinitybuild.com | **Not used** | Its map embed shows "Trinity Accord" and its distance list belongs to another project; its brochure link opens the UpTown PDF. Report this to Trinity's web team. |

## 5. How an enquiry is handled

1. **Browser checks the form.** It validates the fields, then posts to `/api/leads` with an idempotency key (one per form attempt) and attribution:
   - first-touch UTMs and click IDs
   - campaign project
   - project on screen
   - consent
   - GA client ID and `_fbp` / `_fbc` only if consented
2. **Server rejects bad requests:**
   - other origins (403)
   - bodies over 16 KB (413)
   - honeypot fills (400)
   - invalid fields (422 with field messages)
   - rate limits: per IP per 10 minutes and per day, per phone per hour (429)
3. **Server recognises repeats:**
   - A repeated idempotency key returns the original lead (200).
   - The same phone, project, action and plan within 10 minutes is merged into the existing lead (200, logged as `duplicate_submission`).
4. **The lead is committed** to SQLite (WAL, `synchronous=FULL`), together with an outbox row for the CRM (and Meta CAPI, with consent), in **one transaction**. Only then does the server answer `201` with the lead reference `TRN-XXXXX-XXXXX`.
5. **Delivery happens after the response is sent.**
   - Failures retry after 1, 5, 15, 60, 180, 360, 720 and 1,440 minutes.
   - After that a row is marked `dead`. It is **never deleted**; fix the cause and run `npm run worker -- --replay-dead`.
   - Schedule `npm run worker` (or a cron `POST /api/outbox/run` with `Authorization: Bearer $CRON_SECRET`) every minute.
6. **If saving fails** (database down, network down), the visitor sees an error; when their connection is down, it also gives the phone number. Their values stay in the form, and no conversion fires. A retry with the same key cannot create a second lead.

**Test mode** is on while `CRM_WEBHOOK_URL` is empty (or `FORCE_TEST_MODE=true`).
- A banner and a form badge say so.
- Leads are written to `$DATA_DIR/test-crm-inbox.jsonl` and flagged `test`.
- Test leads are excluded from conversion exports unless `includeTest=1`.

### CRM webhook

`POST $CRM_WEBHOOK_URL`, JSON, headers:
- `idempotency-key`
- `x-trinity-timestamp`
- `x-trinity-signature: sha256=<hex HMAC-SHA256 of "<timestamp>.<raw body>" with CRM_WEBHOOK_SECRET>`

Reject requests older than 5 minutes, and treat a repeated `idempotency-key` as already received. Any 2xx counts as delivered. Any other response, or a 10-second timeout, is retried on the schedule above. After the last retry the delivery is marked dead and logged for review.

```json
{
  "type": "enquiry.created",
  "test": false,
  "lead_id": "TRN-7K2QX-9M4PD",
  "created_at": "2026-12-18T05:12:09.123Z",
  "contact": { "name": "…", "phone": "+9198…", "phone_country": "IN", "email": null, "preferred_channel": "whatsapp", "marketing_consent": false },
  "enquiry": {
    "action": "pricing", "project": "lakeview", "project_name": "Trinity Lakeview", "bhk": 4,
    "plan_id": "lakeview-4-typical", "plan_name": "Type A (4 BHK)", "floor_variant_id": "typical-3-5-7-9-11-13",
    "floor_variant": "…", "saleable_area_sqft": 3101.64, "visit_preference": null
  },
  "attribution": {
    "campaign_project": "nova", "viewed_project": "lakeview", "form_location": "compare",
    "landing_path": "/homes?project=nova", "landed_at": "…", "utm_source": "google", "gclid": "…"
  }
}
```

- `enquiry.project` is what the visitor asked about: `nova`, `lakeview`, `both` or `help`.
- `attribution.campaign_project` is the project in the ad link they arrived on.
- For visits, `visit_preference` is `{date, time, timezone: "Asia/Kolkata"}`. It is a preference; sales confirms the slot.
- A later brochure request sends `{"type": "brochure.requested", "lead_id", "project"}`.

Stage updates from the CRM back to the page: see `docs/TRACKING.md`.

## 6. Hosting

- The site needs a **Node.js server with persistent disk**, such as a VM, a container with a volume, or a Node host with disks. Run `npm run build`, then `npm start` behind HTTPS.
- **Serverless hosting** (no persistent disk) needs `src/lib/server/db.ts` swapped for Postgres:
  - Keep the same `getDb` / `transaction` interface; the SQL is standard apart from `json_extract`.
  - `UPDATE … RETURNING` works in both.
- Back up `DATA_DIR` daily. It holds personal data, so restrict access to it.
- Indexing stays off until `SITE_PUBLIC=true`: `X-Robots-Tag: noindex` and a disallow-all `robots.txt`.
- Security headers, a same-origin check on all writes, and constant-time secret comparison are already in place.
- The admin, cron and CRM tokens are accepted only in the `Authorization` header.

## 7. Accessibility and behaviour notes

- Every control is reachable by keyboard and has a visible focus style.
- Dialogs are native `<dialog>` and return focus on close.
- Form errors appear as a linked summary and inline messages.
- The phone country picker is a searchable combobox.
- Touch targets are at least 44 px.
- Scroll padding keeps focused fields clear of the sticky header and the mobile action bar.
- Motion:
  - On load, the hero headline unveils, then the facts and actions follow.
  - The hero renders crossfade slowly with a gentle push-in. They pause off screen and in background tabs.
  - Section blocks rise into place the first time they scroll into view. Blocks already on screen and blocks holding a form are never hidden.
  - Switching between the general view and a project crossfades the hero (React `<ViewTransition>`). Browsers without View Transitions simply swap it.
  - The header is transparent over the hero and turns solid once the page scrolls or the menu opens.
- Reduced-motion preferences turn off smooth scrolling, the hero crossfade and push-in, the section entrances and the view transition.
- URL state:
  - `?project=` changes add a history entry, so Back returns to the previous project.
  - `bhk` and `plan` replace the current entry.
  - Campaign parameters are always kept.
- The map loads only on request and only for a verified pin.
