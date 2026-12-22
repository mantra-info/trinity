# Launch checklist: Trinity Nova and Trinity Lakeview landing page

Status on 18 December 2026: built and tested in **test mode**. The page is not public. It sends `noindex`, and enquiries stay on the server.
Nothing below has been published, and no prospects have been contacted.

Each item names who must supply it and where it goes once supplied.

## Needed from Trinity before launch

| # | Item | Why it blocks launch | Where it goes |
|---|------|----------------------|---------------|
| 1 | **Verified map pins** for Trinity Nova and Trinity Lakeview (the site entrance) | Both trinitybuild.com project pages link to the **corporate office** pin (10.016385, 76.303), and the Nova page's map embed shows "Trinity Accord". So the page shows no map and no Directions link. The server rejects the corporate pin automatically. | `NOVA_MAP_PIN`, `LAKEVIEW_MAP_PIN` as `lat,lng` |
| 2 | **Campaign phone and WhatsApp number** | +91 98460 11111 is used for both. The WhatsApp number comes from trinitybuild.com's chat widget. Confirm it is staffed for campaign enquiries. | `CAMPAIGN_PHONE`, `WHATSAPP_NUMBER` |
| 3 | **Lakeview K-RERA registration**, checked against the certificate on rera.kerala.gov.in, plus its official QR | An internal reference exists but is unverified. Until it is verified, Lakeview shows no registration block. **Do not publish it from internal notes.** | `registration` in `src/content/projects.ts` (Lakeview), QR in `src/assets/media/brand/` |
| 4 | **Approved Lakeview brochure PDF** | No approved file was found. Lakeview visitors get "Request brochure", which is logged and sent to the CRM. | `storage/brochures/`, `brochure` in projects.ts |
| 5 | **High-resolution Lakeview elevation** (at least 2,400 px wide) | The only official file is 1,024 × 533. The hero now shows it full screen, where it looks soft on large desktops. | `assets-source/` → `npm run images` |
| 6 | **Price sheet decision** (none is shown now) | Prices are deliberately unset. Each "price list" action collects an enquiry. If Trinity wants prices published, supply an approved, dated sheet. | `priceSheet` in projects.ts |
| 7 | **Legal-approved disclosures and privacy text** | The footer and form currently link to trinitybuild.com's privacy, terms, disclaimer and disclosure pages. The short statements in `src/content/site.ts` need legal sign-off. | `PRIVACY_URL` etc., `src/content/site.ts` |
| 8 | **Lakeview even-floor plans** (2nd, 4th … 12th floors: 2,451.05 and 3,218.70 sq. ft.) | They appear on trinitybuild.com but not in the brief, so they are hidden. Confirm whether to show them. | set `verified: true` on `lakeview-3-even` / `lakeview-4-even` |
| 9 | **Lakeview built-up areas** | Not printed on the drawings, so the page says "Not stated on the drawing" and never estimates them. | `areas.builtUp` in projects.ts |
| 10 | **Brand red** | Sampled from the logo as #EC2222. Buttons use a deeper #C0191E so white text meets contrast (4.5:1). Confirm or supply the brand value. | `--red` / `--red-ink` in `src/app/globals.css` |
| 11 | **Hero footage** (optional): a muted drone or walkthrough loop per project, MP4, 1,920 px wide, ideally under 8 MB | The hero films now in place are made from the official renders (slow camera moves and dissolves). Real footage would make the hero more convincing. | replace `public/media/nova.mp4`, `lakeview.mp4`, `trinity-homes.mp4` |
| 12 | **Official reversed logo** (light lettering for dark backgrounds) | The transparent header uses `trinity-logo-reverse.png`, derived from the standard logo by recolouring the black lettering to ivory and keeping the red mark. Replace it with the brand file if one exists. | `src/assets/media/brand/trinity-logo-reverse.png` |

## Needed from Trinity's CRM and marketing teams

| # | Item | Where it goes |
|---|------|---------------|
| 13 | CRM webhook URL and signing secret (see the payload in `docs/HANDOVER.md`). Setting the URL switches off test mode. | `CRM_WEBHOOK_URL`, `CRM_WEBHOOK_SECRET` |
| 14 | CRM → page stage updates (qualified lead, site visit completed, booking) and a shared secret | `CRM_INBOUND_SECRET`; the CRM posts to `/api/crm/status` |
| 15 | GTM container ID, with the tags in `docs/TRACKING.md` set up and published | `GTM_ID` |
| 16 | Meta Pixel ID and Conversions API token (test with `META_TEST_EVENT_CODE` first, then remove it) | `META_PIXEL_ID`, `META_CAPI_TOKEN` |
| 17 | GA4 Measurement Protocol API secret, for CRM stages | `GA4_MEASUREMENT_ID`, `GA4_API_SECRET` |
| 18 | Google Ads offline conversion actions named `generate_lead`, `qualified_lead`, `site_visit_completed`, `booking` | Imported from `/api/admin/offline-conversions` |

## Hosting and go-live (developer)

- [ ] Host on a server with **persistent disk**, or swap the store for Postgres (see `docs/HANDOVER.md`). Back up `DATA_DIR` daily.
- [ ] Set every secret in `.env.example` (`LEAD_HASH_SECRET`, `CRON_SECRET`, `ADMIN_TOKEN`, `CRM_INBOUND_SECRET`) to a fresh random value.
- [ ] Schedule `npm run worker` every minute, or have a cron call `POST /api/outbox/run`.
- [ ] Do a staging run with the real CRM in `FORCE_TEST_MODE=true`, then send one internal test lead without test mode and confirm it reaches the CRM.
- [ ] Re-run `npm test` and `npm run test:e2e` against the production build.
- [ ] Measure Core Web Vitals on the live host (lab results below were from a local server).
- [ ] **After approval only:** set `SITE_PUBLIC=true` to allow indexing, then start ads.

## Already verified in test mode

- Five entry variants: general, `?project=nova`, `?project=lakeview`, `#compare`, and an unknown project falling back to general. The right hero is server-rendered on first paint.
- Project switching, history, campaign parameters, BHK kept, old-project plan cleared, and a Nova ad visitor enquiring about Lakeview keeps Nova as the campaign project.
- Enquiries:
  - saved before success is shown
  - idempotent on a double tap
  - merged on repeats
  - rate-limited
  - shown as an honest failure (values kept) when the server or network is down
  - delivered to the test CRM inbox
- Brochure: the Nova PDF is released only with a valid enquiry reference; Lakeview gets the request flow.
- Consent: no tags before a choice; GTM and the Pixel only after consent.
- No personal data in URLs or the dataLayer.
- 360 / 390 / 768 / 1,440 / 1,920 px: no sideways scroll, 44 px touch targets, and focused fields never hidden under the header or bottom bar.

Test runs: 102 Playwright tests (Chrome desktop, Chrome on Android emulation, WebKit iPhone) and 13 unit tests, all passing.

Known test flake: in one of five full runs, the WebKit test "email becomes required only when it is the chosen delivery method" failed once. It did not recur in 5 targeted repeats, 3 WebKit-only runs or 2 further full runs. The failing run's output was not kept, so the cause is unknown. Watch for it in CI; if it recurs, the trace in `test-results/` will show the step.

## Measured performance (lab, local server)

Profile: 412 × 915 mobile, Slow 4G (150 ms RTT, 1.6 Mbps), 4× CPU slowdown, cold cache, median of 3 runs (`node scripts/measure-vitals.mjs`).

| Variant | LCP (target ≤ 2.5 s) | CLS (target ≤ 0.1) | INP (target ≤ 200 ms) |
|---|---|---|---|
| `/homes` | 1.32 s | 0.004 | 48 ms |
| `?project=nova` | 1.32 s | 0.001 | 48 ms |
| `?project=lakeview` | 1.44 s | 0.001 | 48 ms |

Measured after the full-screen hero was added (22 December 2026). The LCP element is now the hero render on every variant. The later renders in each hero's sequence load only after the page's `load` event, so they do not compete with it.

These are lab results from a local server, so they include no CDN or real network distance. Confirm them on the production host and in field data (CrUX / GA4 Web Vitals) after launch.
