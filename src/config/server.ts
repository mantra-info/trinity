import 'server-only';
import type { ProjectId } from '@/content/projects';
import type { PublicConfig, MapPin } from './public';

/**
 * All integration settings come from environment variables (see .env.example).
 * Credentials never leave the server; only `publicConfig()` is sent to the browser.
 */

function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== '' ? v.trim() : undefined;
}

function parsePin(name: string): MapPin | null {
  const raw = env(name);
  if (!raw) return null;
  const [lat, lng] = raw.split(',').map((s) => Number(s.trim()));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < 8 || lat > 13 || lng < 74 || lng > 78) return null; // must be inside Kerala
  // Guard against the corporate office pin (Edappally) being used for a project.
  if (Math.abs(lat - 10.016385) < 0.002 && Math.abs(lng - 76.303) < 0.002) return null;
  return { lat, lng };
}

function digits(value: string | undefined): string | undefined {
  const d = value?.replace(/\D/g, '');
  return d && d.length >= 10 ? d : undefined;
}

export const serverConfig = {
  siteUrl: env('SITE_URL') ?? 'http://localhost:3140',
  dataDir: env('DATA_DIR') ?? 'storage/data',
  brochureDir: env('BROCHURE_DIR') ?? 'storage/brochures',
  leadSecret: env('LEAD_HASH_SECRET') ?? 'dev-only-not-secret',
  crm: {
    webhookUrl: env('CRM_WEBHOOK_URL'),
    webhookSecret: env('CRM_WEBHOOK_SECRET'),
    /** Shared secret Trinity's CRM uses to post stage updates to /api/crm/status. */
    inboundSecret: env('CRM_INBOUND_SECRET'),
  },
  meta: {
    pixelId: env('META_PIXEL_ID'),
    capiToken: env('META_CAPI_TOKEN'),
    testEventCode: env('META_TEST_EVENT_CODE'),
  },
  ga4: {
    measurementId: env('GA4_MEASUREMENT_ID'),
    apiSecret: env('GA4_API_SECRET'),
  },
  cronSecret: env('CRON_SECRET'),
  adminToken: env('ADMIN_TOKEN'),
  rateLimit: {
    perIpPer10Min: Number(env('RATE_LIMIT_IP_10MIN') ?? 6),
    perIpPerDay: Number(env('RATE_LIMIT_IP_DAY') ?? 30),
    perPhonePerHour: Number(env('RATE_LIMIT_PHONE_HOUR') ?? 5),
  },
} as const;

/** Test mode until a live CRM destination is configured. */
export function isTestMode(): boolean {
  return !serverConfig.crm.webhookUrl || env('FORCE_TEST_MODE') === 'true';
}

export function publicConfig(): PublicConfig {
  const pins: Record<ProjectId, MapPin | null> = {
    nova: parsePin('NOVA_MAP_PIN'),
    lakeview: parsePin('LAKEVIEW_MAP_PIN'),
  };
  const phone = env('CAMPAIGN_PHONE') ?? '+91 98460 11111';
  return {
    testMode: isTestMode(),
    phone: { display: phone, tel: `+${digits(phone) ?? '919846011111'}` },
    whatsappNumber: digits(env('WHATSAPP_NUMBER')) ?? null,
    salesEmail: env('SALES_EMAIL') ?? 'sales@trinitybuild.com',
    gtmId: env('GTM_ID') ?? null,
    metaPixelId: serverConfig.meta.pixelId ?? null,
    pins,
    links: {
      privacy: env('PRIVACY_URL') ?? 'https://trinitybuild.com/privacy-policy/',
      terms: env('TERMS_URL') ?? 'https://trinitybuild.com/terms-and-conditions/',
      disclaimer: env('DISCLAIMER_URL') ?? 'https://trinitybuild.com/disclaimer/',
      disclosure: env('DISCLOSURE_URL') ?? 'https://trinitybuild.com/disclosure/',
    },
  };
}
