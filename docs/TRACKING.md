# Tracking event map

The page pushes events to `window.dataLayer`, and GTM forwards them to GA4 and Google Ads. The Meta Pixel `Lead` is fired from code. The server sends the same lead to Meta's Conversions API and sends CRM stages to GA4 and Meta.

**Privacy rules built into the code**

- Only whitelisted parameters reach the dataLayer (`src/lib/client/analytics.ts`), and values that look like a phone number or email are dropped.
- Names, phones and emails never appear in URLs, the dataLayer, the Pixel or GA4.
- Nothing loads before the visitor chooses. GTM loads only after analytics **or** advertising consent. The Meta Pixel loads only after advertising consent.
- Google Consent Mode v2 starts with everything denied, then updates to the visitor's choice. "Cookie settings" in the footer reopens the choice.

## Browser events (dataLayer)

| Event | Fires when | Parameters |
|---|---|---|
| `project_view` | A project hero is shown, on landing (`?project=`) or after switching. Once per project per page view. | `project` |
| `project_compare` | Visitor lands on `#compare`, clicks "Compare both projects" (hero, header), or changes the 3/4 BHK filter in the comparison | `ui_location` (`landing_hash`, `hero`, `hero_project`, `header_nav`, `bhk_filter`), `bhk` |
| `floor_plan_view` | A plan is selected, or its drawing is opened full screen | `project`, `plan_id`, `bhk`, `floor_variant`, `ui_location` (`plan_selector`, `drawing_open`) |
| `phone_click` | Any `tel:` link is tapped | `project` (or `general`), `ui_location` |
| `whatsapp_click` | "Open WhatsApp" is pressed in the message preview. The message is never sent automatically. | `project`, `bhk`, `plan_id`, `ui_location` |
| `brochure_download` | The approved PDF link is opened after an enquiry | `project`, `ui_location`, `file_name` |
| `film_play` | Play is pressed on a film (the Nova or Lakeview film, or the Trinity brand film on the general view) | `project` (absent for the brand film), `ui_location` (`gallery`, `hero_project`), `file_name` |
| `generate_lead` | **Primary conversion.** The server has saved a new enquiry. Fires once per lead ID, never on a failed submission, never for a duplicate. | `event_id` = `lead_id` (`TRN-XXXXX-XXXXX`), `enquiry_project` (`nova` / `lakeview` / `both` / `help`), `campaign_project` (the project in the ad link, kept separately), `project` (hero on screen), `bhk`, `plan_id`, `floor_variant`, `lead_action` (`pricing` / `visit` / `brochure`), `form_location`, `test_mode` |
| `site_visit_request` | Alongside `generate_lead` when the action is a site visit | Same as `generate_lead`, with `event_id` = `<lead_id>:visit` |

With advertising consent, the code also fires Meta `fbq('track', 'Lead', {project, bhk}, {eventID: lead_id})`.

`test_mode: true` marks enquiries made while no CRM is connected. Exclude these in GA4 and Ads (see below).

## Server events

| Event | Sent when | Destination | Deduplication |
|---|---|---|---|
| Meta `Lead` (CAPI) | Enquiry saved, visitor gave advertising consent | Meta Conversions API | `event_id` = lead ID = the Pixel's `eventID` |
| `qualified_lead` | CRM posts this stage to `/api/crm/status` | GA4 Measurement Protocol (with analytics consent and a GA client ID), Meta CAPI `QualifiedLead` (with ads consent) | Recorded once per lead; `event_id` = `<lead_id>:qualified_lead` |
| `site_visit_completed` | CRM posts this stage | GA4 MP, Meta CAPI `SiteVisitCompleted` | as above |
| `booking` | CRM posts this stage | GA4 MP, Meta CAPI `Booking` | as above |
| Offline conversions | Download from `/api/admin/offline-conversions?format=google_ads` | Google Ads offline conversion import | Order ID = lead ID (or `<lead_id>:<stage>`) |

Server events use a durable outbox with retries, so a Meta or GA4 outage does not lose them. Meta stage events match on the visitor's own `_fbp` / `_fbc` cookies from the enquiry. The phone and email are never sent to ad platforms.

### CRM stage webhook

```http
POST /api/crm/status
Authorization: Bearer <CRM_INBOUND_SECRET>
Content-Type: application/json

{ "lead_id": "TRN-7K2QX-9M4PD", "stage": "qualified_lead", "occurred_at": "2027-01-04T10:30:00+05:30" }
```

`stage` is one of `qualified_lead`, `site_visit_completed` or `booking`. Repeats are acknowledged and ignored.

## GTM setup

1. **Consent:** the page sets Consent Mode v2 itself, so do not add a CMP template. Turn on the built-in consent checks for each tag: GA4 needs `analytics_storage`; Ads needs `ad_storage`.
2. **Triggers:** one Custom Event trigger per event above. Use a regex trigger for the whole set: `^(project_view|project_compare|floor_plan_view|phone_click|whatsapp_click|brochure_download|film_play|generate_lead|site_visit_request)$`.
3. **Variables:** Data Layer Variables for each parameter listed above.
4. **GA4:**
   - a Google tag with your measurement ID (same ID as `GA4_MEASUREMENT_ID`)
   - a GA4 Event tag per event, passing its parameters
   - mark `generate_lead`, `site_visit_request` and the server-sent `qualified_lead`, `site_visit_completed` and `booking` as key events
   - register the parameters as custom dimensions
5. **Google Ads:**
   - a Conversion tag on `generate_lead`, with **Transaction ID = `{{DLV event_id}}`** to prevent double counting
   - Conversion Linker
   - optionally a secondary conversion on `site_visit_request`
6. **Meta:** do **not** add a Meta Lead tag in GTM. The page already fires it with the matching `eventID`, and a second tag would double count.
7. **Exclude test leads:** add a trigger exception (or GA4 filter) where `test_mode` equals `true`.

## Reporting cost per qualified lead

- **Google Ads:**
  - Create offline conversion actions `qualified_lead`, `site_visit_completed` and `booking`, then schedule or upload `GET /api/admin/offline-conversions?format=google_ads` (header `Authorization: Bearer <ADMIN_TOKEN>`).
  - Each row carries the GCLID, GBRAID or WBRAID captured on landing.
  - Optimise bidding toward `qualified_lead` once there is enough volume.
- **Meta:** use custom conversions on `QualifiedLead`, `SiteVisitCompleted` and `Booking` (sent by CAPI) for cost per qualified lead in Ads Manager.
- **Per project:**
  - `campaign_project` is the project the ad promoted; `enquiry_project` is the project the visitor asked about.
  - Report both. A Nova ad that produces Lakeview enquiries should be credited to the Nova campaign.
  - The `?format=report` CSV gives one row per lead and stage, with UTMs, both project fields and no contact details.
- **Campaign links:** use `?project=nova` or `?project=lakeview` plus the usual `utm_*` parameters. First-touch UTMs and click IDs are stored with the lead and survive project switches.
