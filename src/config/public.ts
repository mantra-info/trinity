import type { ProjectId } from '@/content/projects';

export interface MapPin {
  lat: number;
  lng: number;
}

/** Safe-to-expose settings, resolved on the server per request and passed as props. */
export interface PublicConfig {
  testMode: boolean;
  phone: { display: string; tel: string };
  /** Digits only, with country code. null hides every WhatsApp control. */
  whatsappNumber: string | null;
  salesEmail: string;
  gtmId: string | null;
  metaPixelId: string | null;
  /** Verified project pins only. null hides the map and directions. */
  pins: Record<ProjectId, MapPin | null>;
  links: { privacy: string; terms: string; disclaimer: string; disclosure: string };
}
