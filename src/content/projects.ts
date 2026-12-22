/**
 * Single source of truth for every project card, comparison row, plan, gallery,
 * enquiry option and download on the page. Edit values here only.
 *
 * Rules (from the brief):
 * - Indian English, square feet. Carpet, built-up and saleable areas stay separate.
 * - Never calculate or infer a missing area: use null.
 * - Lakeview: exact values in plan details, rounded values in the hero.
 * - Prices stay null until Trinity supplies a dated price sheet.
 * - `verified: false` items are kept for the handover but never rendered.
 */
import type { StaticImageData } from 'next/image';

import novaElevation from '@/assets/media/nova/elevation-dusk.jpg';
import novaLiving from '@/assets/media/nova/living-room.jpg';
import novaPool from '@/assets/media/nova/pool.jpg';
import novaClub from '@/assets/media/nova/club-room.jpg';
import novaGym from '@/assets/media/nova/health-club.jpg';
import novaPartyHall from '@/assets/media/nova/party-hall.jpg';
import novaPlanA from '@/assets/media/nova/plan-a.webp';
import novaPlanB from '@/assets/media/nova/plan-b.webp';
import novaPlanC from '@/assets/media/nova/plan-c.webp';
import novaPlanD from '@/assets/media/nova/plan-d.webp';
import novaTypicalFloor from '@/assets/media/nova/typical-floor.webp';
import novaLogo from '@/assets/media/brand/nova-logo.png';
import novaReraQr from '@/assets/media/brand/nova-rera-qr.png';

import lakeviewElevation from '@/assets/media/lakeview/elevation-day.jpg';
import lakeviewEntrance from '@/assets/media/lakeview/entrance.jpg';
import lakeviewLiving from '@/assets/media/lakeview/living-room.jpg';
import lakeviewPool from '@/assets/media/lakeview/pool.jpg';
import lakeviewLobby from '@/assets/media/lakeview/lobby.jpg';
import lakeviewHall from '@/assets/media/lakeview/association-hall.jpg';
import lakeview3Odd from '@/assets/media/lakeview/plan-3bhk-type-b-odd.webp';
import lakeview4Odd from '@/assets/media/lakeview/plan-4bhk-type-a-odd.webp';
import lakeview3Even from '@/assets/media/lakeview/plan-3bhk-type-b-even.webp';
import lakeview4Even from '@/assets/media/lakeview/plan-4bhk-type-a-even.webp';
import lakeviewMap from '@/assets/media/lakeview/location-map.webp';
import lakeviewLogo from '@/assets/media/brand/lakeview-logo.png';

export type ProjectId = 'nova' | 'lakeview';
export type Bhk = 3 | 4;
/** What the buyer chose in the enquiry form. */
export type EnquiryProject = ProjectId | 'both' | 'help';

export const PROJECT_IDS: readonly ProjectId[] = ['nova', 'lakeview'] as const;

export function isProjectId(value: unknown): value is ProjectId {
  return value === 'nova' || value === 'lakeview';
}

export interface Areas {
  /** sq. ft., as printed on the approved drawing. null = not supplied. */
  carpet: number | null;
  builtUp: number | null;
  balcony: number | null;
  saleable: number;
  /** true when Trinity publishes the figure as "approximately". */
  approximate: boolean;
}

export interface FloorPlan {
  id: string;
  project: ProjectId;
  /** Short name as printed on the drawing, e.g. "Plan B" or "Type B". */
  name: string;
  bhk: Bhk;
  /** Floor variant id carried into the enquiry. */
  floorVariantId: string;
  /** Human-readable floor variant, matches the drawing. */
  floorVariant: string;
  areas: Areas;
  drawing: StaticImageData;
  drawingAlt: string;
  /** Only verified plans are rendered. */
  verified: boolean;
  note?: string;
}

export interface Picture {
  id: string;
  src: StaticImageData;
  alt: string;
  caption: string;
  /** "render" = artist's impression; "photo" must carry a date. */
  kind: 'render' | 'photo';
  photoDate?: string;
  category: 'exterior' | 'living' | 'pool' | 'community';
}

export interface Registration {
  number: string;
  regulator: string;
  regulatorUrl: string;
  qr: StaticImageData | null;
}

export interface Project {
  id: ProjectId;
  name: string;
  shortName: string;
  locality: string;
  neighbourhood: string;
  homes: number;
  landCents: number;
  homesPerFloor: number | null;
  logo: StaticImageData;
  /** Small-caps label for cards: homes and size. */
  sizeLabel: string;
  sizeNote?: string;
  cardSummary: string;
  hero: {
    eyebrow: string;
    title: string;
    body: string;
    primaryCta: string;
    image: Picture;
    /** CSS object-position keeping the building in frame (desktop / mobile). */
    focus: { desktop: string; mobile: string };
    /** Gallery ids shown after the elevation in the hero's slow crossfade, in order. */
    reel: string[];
    /**
     * Looping hero film (muted MP4, ideally under 8 MB). The current files are made from the renders by
     * scripts/make-hero-films.mjs; replace them with Trinity's drone or walkthrough footage when available.
     * It plays on desktop only, after the page has loaded; phones and reduced-motion visitors see the
     * render crossfade.
     */
    video?: { src: string };
  };
  landmarks: string[];
  /** One factual sentence about the neighbourhood: no distances or journey times. */
  locationSummary: string;
  /** Three landmarks shown in the location section. */
  featuredLandmarks: [string, string, string];
  locationMap: { src: StaticImageData; alt: string; caption: string } | null;
  priceAction: string;
  /** Dated price sheet; null until supplied by Trinity. */
  priceSheet: { asOf: string; note: string } | null;
  brochure: { file: string; label: string } | null;
  /** null until the registration is verified against the K-RERA certificate. */
  registration: Registration | null;
  gallery: Picture[];
  amenityHighlights: string[];
  distinctive: { title: string; body: string; image?: { src: StaticImageData; alt: string } };
  plans: FloorPlan[];
}

const ARTIST = "Artist's impression";

const nova: Project = {
  id: 'nova',
  name: 'Trinity Nova',
  shortName: 'Nova',
  locality: 'Kakkanad',
  neighbourhood: 'Kakkanad, Kochi',
  homes: 48,
  landCents: 60,
  homesPerFloor: 4,
  logo: novaLogo,
  sizeLabel: '2,030–2,742 sq. ft. saleable area',
  cardSummary: '48 homes, four apartments per residential floor.',
  hero: {
    eyebrow: 'Trinity Nova · Kakkanad, Kochi',
    title: 'Spacious 3 & 4 BHK homes near Infopark',
    body:
      'Choose from three 3 BHK layouts or a 2,742 sq. ft. 4 BHK at Trinity Nova. With four apartments on each residential floor, this 48-home community puts you close to Kakkanad’s IT parks.',
    primaryCta: 'Get Nova pricing',
    image: {
      id: 'nova-elevation',
      src: novaElevation,
      alt: 'Trinity Nova tower at dusk, lit balconies rising above a landscaped entrance',
      caption: `Trinity Nova elevation at dusk · ${ARTIST}`,
      kind: 'render',
      category: 'exterior',
    },
    focus: { desktop: '52% 40%', mobile: '50% 30%' },
    reel: ['nova-pool', 'nova-club', 'nova-living'],
    video: { src: '/media/nova.mp4' },
  },
  landmarks: ['Infopark', 'SmartCity', 'Rajagiri School of Engineering & Technology', 'Sunrise Hospital'],
  locationSummary: 'Kakkanad is Kochi’s IT corridor, home to Infopark and SmartCity.',
  featuredLandmarks: ['Infopark', 'SmartCity', 'Rajagiri School of Engineering & Technology'],
  locationMap: null,
  priceAction: 'Request Nova price list',
  priceSheet: null,
  brochure: { file: 'trinity-nova-brochure.pdf', label: 'Trinity Nova brochure (PDF, 12 MB)' },
  registration: {
    number: 'K-RERA/PRJ/ERN/218/2024',
    regulator: 'Kerala Real Estate Regulatory Authority',
    regulatorUrl: 'https://rera.kerala.gov.in/projects',
    qr: novaReraQr,
  },
  gallery: [
    {
      id: 'nova-ext',
      src: novaElevation,
      alt: 'Trinity Nova tower at dusk with its landscaped frontage',
      caption: 'Elevation at dusk',
      kind: 'render',
      category: 'exterior',
    },
    {
      id: 'nova-living',
      src: novaLiving,
      alt: 'Living room with a sectional sofa, round coffee table and planted corners',
      caption: 'Living room',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-pool',
      src: novaPool,
      alt: 'Swimming pool framed by palms and a covered lounge',
      caption: 'Swimming pool',
      kind: 'render',
      category: 'pool',
    },
    {
      id: 'nova-club',
      src: novaClub,
      alt: 'Club room with a billiards table, table tennis table and lounge seating',
      caption: 'Club room with table tennis',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'nova-gym',
      src: novaGym,
      alt: 'Health club with treadmills and strength equipment facing a garden window',
      caption: 'Health club',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'nova-party',
      src: novaPartyHall,
      alt: 'Party hall laid out with round banquet tables',
      caption: 'Party hall',
      kind: 'render',
      category: 'community',
    },
  ],
  amenityHighlights: ['Clubhouse', 'Children’s play area', 'Table tennis', 'Swimming pool and children’s pool'],
  distinctive: {
    title: 'Four homes on each residential floor',
    body:
      'Every residential floor holds just four apartments, Plans A, B, C and D, arranged around a shared core with two automatic lifts.',
    image: {
      src: novaTypicalFloor,
      alt: 'Trinity Nova typical floor plan showing four apartments around a central core',
    },
  },
  plans: [
    {
      id: 'nova-b',
      project: 'nova',
      name: 'Plan B',
      bhk: 3,
      floorVariantId: 'floors-1-12',
      floorVariant: '1st to 12th floor',
      areas: { carpet: 1340, builtUp: 1623, balcony: null, saleable: 2030, approximate: false },
      drawing: novaPlanB,
      drawingAlt: 'Trinity Nova Plan B, 3 BHK floor plan',
      verified: true,
    },
    {
      id: 'nova-a',
      project: 'nova',
      name: 'Plan A',
      bhk: 3,
      floorVariantId: 'floors-1-12',
      floorVariant: '1st to 12th floor',
      areas: { carpet: 1349, builtUp: 1632, balcony: null, saleable: 2040, approximate: false },
      drawing: novaPlanA,
      drawingAlt: 'Trinity Nova Plan A, 3 BHK floor plan',
      verified: true,
    },
    {
      id: 'nova-d',
      project: 'nova',
      name: 'Plan D',
      bhk: 3,
      floorVariantId: 'floors-1-12',
      floorVariant: '1st to 12th floor',
      areas: { carpet: 1415, builtUp: 1772, balcony: null, saleable: 2216, approximate: false },
      drawing: novaPlanD,
      drawingAlt: 'Trinity Nova Plan D, 3 BHK floor plan',
      verified: true,
    },
    {
      id: 'nova-c',
      project: 'nova',
      name: 'Plan C',
      bhk: 4,
      floorVariantId: 'floors-1-12',
      floorVariant: '1st to 12th floor',
      areas: { carpet: 1761, builtUp: 2193, balcony: null, saleable: 2742, approximate: false },
      drawing: novaPlanC,
      drawingAlt: 'Trinity Nova Plan C, 4 BHK floor plan',
      verified: true,
    },
  ],
};

const lakeview: Project = {
  id: 'lakeview',
  name: 'Trinity Lakeview',
  shortName: 'Lakeview',
  locality: 'Kundannoor',
  neighbourhood: 'Kundannoor, Kochi',
  homes: 28,
  landCents: 42,
  homesPerFloor: null,
  logo: lakeviewLogo,
  sizeLabel: 'Approx. 2,378 and 3,102 sq. ft. saleable area',
  sizeNote: 'Areas vary by floor',
  cardSummary: '28 homes near Crowne Plaza. Typical saleable areas of approximately 2,378 sq. ft. and 3,102 sq. ft.',
  hero: {
    eyebrow: 'Trinity Lakeview · Kundannoor, Kochi',
    title: '3 & 4 BHK homes near Crowne Plaza, Kundannoor',
    body:
      'Explore a 28-home community with easy access to NH 66. Compare a 3 BHK with approximately 2,378 sq. ft. of saleable area and a 4 BHK with approximately 3,102 sq. ft. on typical floors.',
    primaryCta: 'Get Lakeview pricing',
    image: {
      id: 'lakeview-elevation',
      src: lakeviewElevation,
      alt: 'Trinity Lakeview tower in daylight, its balconies planted with greenery from base to roof',
      caption: `Trinity Lakeview façade with planted balconies · ${ARTIST}`,
      kind: 'render',
      category: 'exterior',
    },
    focus: { desktop: '48% 50%', mobile: '48% 50%' },
    reel: ['lakeview-entrance', 'lakeview-pool', 'lakeview-lobby'],
    video: { src: '/media/lakeview.mp4' },
  },
  landmarks: ['Crowne Plaza Kochi', 'NH 66', 'Vyttila Mobility Hub', 'Forum Mall', 'Lakeshore Hospital'],
  locationSummary: 'Kundannoor sits on NH 66, beside Crowne Plaza Kochi.',
  featuredLandmarks: ['Crowne Plaza Kochi', 'NH 66', 'Vyttila Mobility Hub'],
  locationMap: {
    src: lakeviewMap,
    alt: 'Illustrated location map placing Trinity Lakeview beside NH 66 near Crowne Plaza Kochi',
    caption: 'Location map published by Trinity Builders. Not to scale.',
  },
  priceAction: 'Request Lakeview price list',
  priceSheet: null,
  brochure: null,
  // Pending direct certificate verification. See docs/HANDOVER.md. Do not publish until verified.
  registration: null,
  gallery: [
    {
      id: 'lakeview-ext',
      src: lakeviewElevation,
      alt: 'Trinity Lakeview in daylight with planted balconies on every level',
      caption: 'Daylight façade with planted balconies',
      kind: 'render',
      category: 'exterior',
    },
    {
      id: 'lakeview-entrance',
      src: lakeviewEntrance,
      alt: 'Lakeview entrance gate with the project name in brass letters',
      caption: 'Entrance',
      kind: 'render',
      category: 'exterior',
    },
    {
      id: 'lakeview-living',
      src: lakeviewLiving,
      alt: 'Living room with a long sofa, timber coffee table and media wall',
      caption: 'Living room',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'lakeview-pool',
      src: lakeviewPool,
      alt: 'Covered pool terrace with loungers at sunset',
      caption: 'Swimming pool',
      kind: 'render',
      category: 'pool',
    },
    {
      id: 'lakeview-lobby',
      src: lakeviewLobby,
      alt: 'Entrance lobby with a reception desk and glazed doors',
      caption: 'Entrance lobby',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'lakeview-hall',
      src: lakeviewHall,
      alt: 'Association hall with rows of upholstered chairs',
      caption: 'Association hall',
      kind: 'render',
      category: 'community',
    },
  ],
  amenityHighlights: ['Planted balconies on the façade', 'Swimming pool', 'Health club', 'Party hall', 'Solar panels'],
  distinctive: {
    title: 'A façade planted from base to roof',
    body:
      'The approved elevation sets planted balconies along every level, giving the 28 homes a green, layered frontage.',
  },
  plans: [
    {
      id: 'lakeview-3-typical',
      project: 'lakeview',
      name: 'Type B',
      bhk: 3,
      floorVariantId: 'typical-3-5-7-9-11-13',
      floorVariant: 'Typical floor: 3rd, 5th, 7th, 9th, 11th and 13th',
      areas: { carpet: 1523.72, builtUp: null, balcony: 175.85, saleable: 2378.13, approximate: true },
      drawing: lakeview3Odd,
      drawingAlt: 'Trinity Lakeview Type B, 3 BHK typical floor plan',
      verified: true,
      note: 'Areas vary by floor.',
    },
    {
      id: 'lakeview-4-typical',
      project: 'lakeview',
      name: 'Type A',
      bhk: 4,
      floorVariantId: 'typical-3-5-7-9-11-13',
      floorVariant: 'Typical floor: 3rd, 5th, 7th, 9th, 11th and 13th',
      areas: { carpet: 2012.77, builtUp: null, balcony: 226.18, saleable: 3101.64, approximate: true },
      drawing: lakeview4Odd,
      drawingAlt: 'Trinity Lakeview Type A, 4 BHK typical floor plan',
      verified: true,
      note: 'Areas vary by floor.',
    },
    // Alternate-floor drawings published on trinitybuild.com. Hidden until Trinity confirms them.
    {
      id: 'lakeview-3-even',
      project: 'lakeview',
      name: 'Type B',
      bhk: 3,
      floorVariantId: 'typical-2-4-6-8-10-12-14',
      floorVariant: '2nd, 4th, 6th, 8th, 10th, 12th and 14th floor',
      areas: { carpet: 1527.17, builtUp: null, balcony: 277.72, saleable: 2451.05, approximate: true },
      drawing: lakeview3Even,
      drawingAlt: 'Trinity Lakeview Type B, 3 BHK even-floor plan',
      verified: false,
    },
    {
      id: 'lakeview-4-even',
      project: 'lakeview',
      name: 'Type A',
      bhk: 4,
      floorVariantId: 'typical-2-4-6-8-10-12-14',
      floorVariant: '2nd, 4th, 6th, 8th, 10th, 12th and 14th floor',
      areas: { carpet: 2019.65, builtUp: null, balcony: 363.69, saleable: 3218.7, approximate: true },
      drawing: lakeview4Even,
      drawingAlt: 'Trinity Lakeview Type A, 4 BHK even-floor plan',
      verified: false,
    },
  ],
};

export const PROJECTS: Record<ProjectId, Project> = { nova, lakeview };

/** Film behind the general (choose a location) hero: both buildings and their amenities. */
export const GENERAL_HERO_VIDEO = { src: '/media/trinity-homes.mp4' };

/** The hero's render sequence: the elevation first, then the reel pictures that exist in the gallery. */
export function heroReel(projectId: ProjectId): Picture[] {
  const p = PROJECTS[projectId];
  const extra = p.hero.reel.map((id) => p.gallery.find((g) => g.id === id)).filter((g): g is Picture => !!g);
  return [p.hero.image, ...extra];
}

export const SHARED_AMENITIES = [
  'Swimming pool and children’s pool',
  'Health club',
  'Party hall',
  'Covered parking',
  'Visitor parking',
  'EV charging',
  'Accessible entry',
  'Round-the-clock security',
  'Rainwater harvesting',
  'Video door phone in every apartment',
] as const;

export interface SpecItem {
  title: string;
  body: string;
}

/** From the supplied Nova brochure and the Lakeview specification sheet. */
export const SHARED_SPECIFICATIONS: SpecItem[] = [
  { title: 'Lifts', body: 'Two automatic lifts.' },
  {
    title: 'Flooring',
    body:
      'Vitrified tiles in living, dining, kitchen and bedrooms. Anti-skid tiles in bathrooms. Vitrified or ceramic tiles for balconies and the work area.',
  },
  {
    title: 'Gas',
    body: 'Provision for piped gas (Nova: centralised gas supply system; Lakeview: piped gas system).',
  },
  {
    title: 'Backup power',
    body:
      'Generator backup for common lights, pumps and lifts. Inside each apartment, backup is limited to 1,500 W in total: the combined load of everything running on backup at the same time.',
  },
  {
    title: 'Structure',
    body:
      'RCC framed structure designed for earthquake resistance (Zone III), with cement solid block masonry plastered in cement mortar.',
  },
  {
    title: 'Kitchen',
    body: 'Granite counter top and stainless-steel sink with drain board, supplied at site.',
  },
  {
    title: 'Bathrooms',
    body: 'Concealed plumbing with SCH 40 pipes, white washbasins, European closets and chromium-plated fittings.',
  },
  {
    title: 'Doors and windows',
    body:
      'Engineered frames with a veneered flush main door, laminate or moulded internal doors and water-resistant bathroom doors. UPVC or powder-coated aluminium sliding windows with MS grills.',
  },
  {
    title: 'Electrical',
    body:
      'Three-phase supply, concealed wiring in PVC conduits with ELCB and MCB protection, modular switches and a charging point in each car park.',
  },
  {
    title: 'Water',
    body: 'Drinking water at the kitchen sink, underground sump and overhead tank, with a separate water meter for each apartment.',
  },
  { title: 'Safety', body: 'Fire-fighting arrangements as per the prevailing rules of the Kerala Fire and Rescue Department. Intercom and video door phone for each apartment.' },
];

// ---------- helpers ----------

export function visiblePlans(projectId: ProjectId, bhk?: Bhk): FloorPlan[] {
  return PROJECTS[projectId].plans.filter((p) => p.verified && (bhk ? p.bhk === bhk : true));
}

export function findPlan(planId: string | null | undefined): FloorPlan | null {
  if (!planId) return null;
  for (const id of PROJECT_IDS) {
    const plan = PROJECTS[id].plans.find((p) => p.id === planId && p.verified);
    if (plan) return plan;
  }
  return null;
}

const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** 2378.13 → "2,378.13"; Indian grouping is identical below 1 lakh. */
export function formatArea(value: number | null): string | null {
  return value === null ? null : nf.format(value);
}

export function planLabel(plan: FloorPlan): string {
  return `${plan.name} · ${plan.bhk} BHK`;
}

export function enquiryProjectLabel(value: EnquiryProject): string {
  switch (value) {
    case 'nova':
      return 'Trinity Nova';
    case 'lakeview':
      return 'Trinity Lakeview';
    case 'both':
      return 'Both projects';
    case 'help':
      return 'Help me choose';
  }
}
