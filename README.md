# Trinity Homes: Nova and Lakeview landing page

One responsive landing page at `/homes` for Trinity Builders and Developers: Trinity Nova (Kakkanad) and Trinity Lakeview (Kundannoor). Next.js 16 + TypeScript.

Entry variants on the same route:
- `/homes`: general
- `/homes?project=nova`
- `/homes?project=lakeview`
- `/homes#compare`

```bash
npm ci && cp .env.example .env.local
npm run build && npm start      # http://localhost:3140/homes  (test mode until a CRM is configured)
npm test && npm run test:e2e
```

| Document | For |
|---|---|
| [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md) | Outstanding client inputs, go-live steps, measured performance |
| [docs/HANDOVER.md](docs/HANDOVER.md) | Setup, structure, editing project data, lead handling, CRM payload, hosting |
| [docs/TRACKING.md](docs/TRACKING.md) | Event map, GTM / GA4 / Meta / CAPI setup, offline conversions, cost per qualified lead |
| [.env.example](.env.example) | Every integration setting, without secrets |
| [docs/previews/](docs/previews/) | Tested screenshots at 360, 390, 768, 1,440 and 1,920 px (Chrome) and 390 px (WebKit) |

Project data lives in [src/content/projects.ts](src/content/projects.ts).

Not for public deployment until Trinity approves launch.
