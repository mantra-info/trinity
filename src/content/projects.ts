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
import novaGate from '@/assets/media/nova/gate.jpg';
import novaFoyer from '@/assets/media/nova/foyer.jpg';
import novaTvWall from '@/assets/media/nova/tv-wall.jpg';
import novaDining from '@/assets/media/nova/dining.jpg';
import novaKitchen from '@/assets/media/nova/kitchen.jpg';
import novaMasterBedroom from '@/assets/media/nova/master-bedroom.jpg';
import novaBedroomGreen from '@/assets/media/nova/bedroom-green.jpg';
import novaBedroomCane from '@/assets/media/nova/bedroom-cane.jpg';
import novaStudy from '@/assets/media/nova/study.jpg';
import novaReception from '@/assets/media/nova/reception.jpg';
import novaLobby from '@/assets/media/nova/lobby-lounge.jpg';
import novaPlanA from '@/assets/media/nova/plan-a.webp';
import novaPlanB from '@/assets/media/nova/plan-b.webp';
import novaPlanC from '@/assets/media/nova/plan-c.webp';
import novaPlanD from '@/assets/media/nova/plan-d.webp';
import novaTypicalFloor from '@/assets/media/nova/typical-floor.webp';
import novaFloorUpperGround from '@/assets/media/nova/floor-upper-ground.webp';
import novaFloorMiddleGround from '@/assets/media/nova/floor-middle-ground.webp';
import novaFloorLowerGround from '@/assets/media/nova/floor-lower-ground.webp';
import novaLogo from '@/assets/media/brand/nova-logo.png';
import novaReraQr from '@/assets/media/brand/nova-rera-qr.png';

import lakeviewElevation from '@/assets/media/lakeview/elevation-day.jpg';
import lakeviewEntrance from '@/assets/media/lakeview/entrance.jpg';
import lakeviewLiving from '@/assets/media/lakeview/living-room.jpg';
import lakeviewPool from '@/assets/media/lakeview/pool.jpg';
import lakeviewLobby from '@/assets/media/lakeview/lobby.jpg';
import lakeviewHall from '@/assets/media/lakeview/association-hall.jpg';
import lakeviewHallTables from '@/assets/media/lakeview/association-hall-tables.jpg';
import lakeviewDropOff from '@/assets/media/lakeview/drop-off.jpg';
import lakeviewEntryGarden from '@/assets/media/lakeview/entry-garden.jpg';
import lakeviewTvLounge from '@/assets/media/lakeview/tv-lounge.jpg';
import lakeviewKitchen from '@/assets/media/lakeview/kitchen.jpg';
import lakeviewBedroom from '@/assets/media/lakeview/master-bedroom.jpg';
import lakeviewSofa from '@/assets/media/lakeview/living-sofa.jpg';
import lakeviewDining from '@/assets/media/lakeview/dining.jpg';
import lakeviewBedroomLeather from '@/assets/media/lakeview/bedroom-leather.jpg';
import lakeviewLiftLobby from '@/assets/media/lakeview/lift-lobby.jpg';
import lakeviewGym from '@/assets/media/lakeview/health-club.jpg';
import lakeview3Odd from '@/assets/media/lakeview/plan-3bhk-type-b-odd.webp';
import lakeview4Odd from '@/assets/media/lakeview/plan-4bhk-type-a-odd.webp';
import lakeview3Even from '@/assets/media/lakeview/plan-3bhk-type-b-even.webp';
import lakeview4Even from '@/assets/media/lakeview/plan-4bhk-type-a-even.webp';
import lakeview3First from '@/assets/media/lakeview/plan-3bhk-type-b-first.webp';
import lakeview4First from '@/assets/media/lakeview/plan-4bhk-type-a-first.webp';
import lakeviewFloorBasement from '@/assets/media/lakeview/floor-basement.webp';
import lakeviewFloorGround from '@/assets/media/lakeview/floor-ground.webp';
import lakeviewFloorFirst from '@/assets/media/lakeview/floor-first.webp';
import lakeviewFloorEven from '@/assets/media/lakeview/floor-even.webp';
import lakeviewFloorOdd from '@/assets/media/lakeview/floor-odd.webp';
import lakeviewFloor15 from '@/assets/media/lakeview/floor-15.webp';
import lakeviewFloorTerrace from '@/assets/media/lakeview/floor-terrace.webp';
import lakeviewMap from '@/assets/media/lakeview/location-map.webp';
import lakeviewLogo from '@/assets/media/brand/lakeview-logo.png';
import lakeviewReraQr from '@/assets/media/brand/lakeview-rera-qr.png';

export type ProjectId = 'nova' | 'lakeview';
export type Bhk = 3 | 4;
/** What the buyer chose in the enquiry form. */
export type EnquiryProject = ProjectId | 'both' | 'help';

export const PROJECT_IDS: readonly ProjectId[] = ['nova', 'lakeview'] as const;

export function isProjectId(value: unknown): value is ProjectId {
  return value === 'nova' || value === 'lakeview';
}

export interface Areas {
  /** sq. ft., as printed on the approved drawing or supplied by Trinity (Nova's balconies). null = not supplied. */
  carpet: number | null;
  builtUp: number | null;
  balcony: number | null;
  /** Only on homes whose drawing prints an open terrace; not part of the saleable area. */
  openTerrace?: number;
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
  /** Short floor label, set where one plan name covers several floor variants. */
  floorLabel?: string;
  areas: Areas;
  drawing: StaticImageData;
  drawingAlt: string;
  /** Only verified plans are rendered. */
  verified: boolean;
  note?: string;
}

/** A whole-floor drawing: what is on each level of the building. */
export interface FloorLayout {
  id: string;
  title: string;
  body: string;
  drawing: StaticImageData;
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

/**
 * One video in up to two encodings, both made by scripts/make-videos.mjs (or make-hero-films.mjs).
 * Browsers that can decode AV1 take the smaller `av1` file; every other browser plays `h264`.
 */
export interface VideoFile {
  h264: string;
  av1?: string;
}

/** A film the visitor chooses to watch in a full-screen player. */
export interface Film {
  title: string;
  /** Running time as shown on the play button, e.g. "1:11". */
  duration: string;
  /** Set when the film has no soundtrack, so the page never promises sound. */
  silent?: boolean;
  /** Still shown before playback (public path, 16:9). */
  poster: string;
  video: VideoFile;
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
     * Looping hero film (muted, ideally under 8 MB). Lakeview's is cut from Trinity's own footage by
     * scripts/make-videos.mjs; Nova's is made from the renders by scripts/make-nova-film.mjs until
     * Trinity supplies Nova footage. It plays on desktop only, after the page has loaded; phones and
     * reduced-motion visitors see the render crossfade.
     */
    video?: VideoFile;
  };
  /** Trinity's film of the project, offered in the gallery and the hero. null when none is supplied. */
  film: Film | null;
  landmarks: string[];
  /** One factual sentence about the neighbourhood: no distances or journey times. */
  locationSummary: string;
  /** Three landmarks shown in the location section. */
  featuredLandmarks: [string, string, string];
  /** Places, schools, shops and hospitals named on Trinity's project page or in its brochure. */
  alsoNearby?: string[];
  locationMap: { src: StaticImageData; alt: string; caption: string } | null;
  priceAction: string;
  /** Dated price sheet; null until supplied by Trinity. */
  priceSheet: { asOf: string; note: string } | null;
  brochure: { file: string; label: string } | null;
  /** null until the registration is verified against the K-RERA certificate. */
  registration: Registration | null;
  gallery: Picture[];
  amenityHighlights: string[];
  /** Amenities of this project beyond SHARED_AMENITIES. */
  extraAmenities: Amenity[];
  /** Specifications published for this project beyond SHARED_SPECIFICATIONS. */
  extraSpecifications: SpecItem[];
  distinctive: { title: string; body: string };
  /** The first plan of each BHK is the typical one quoted in the hero. */
  plans: FloorPlan[];
  /** Whole-floor drawings, top of the building first. */
  floorLayouts: FloorLayout[];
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
  cardSummary: '48 homes near Infopark, four apartments per residential floor.',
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
    video: { h264: '/media/nova.mp4', av1: '/media/nova.av1.mp4' },
  },
  film: {
    title: 'The Nova film',
    duration: '0:34',
    silent: true,
    poster: '/media/films/nova-film.jpg',
    video: { h264: '/media/films/nova-film.mp4', av1: '/media/films/nova-film.av1.mp4' },
  },
  landmarks: ['Infopark', 'SmartCity', 'Rajagiri School of Engineering & Technology', 'Sunrise Hospital', 'Collectorate'],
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
      id: 'nova-gate',
      src: novaGate,
      alt: 'Entrance gate with the Nova name on a stone panel and a paved driveway lined with planting',
      caption: 'Entrance gate',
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
      id: 'nova-foyer',
      src: novaFoyer,
      alt: 'Foyer with patterned floor tiles, textured wall panels, a floating timber bench and tall plants',
      caption: 'Foyer',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-tv-wall',
      src: novaTvWall,
      alt: 'Living room wall with a mounted television, cane-fronted console and timber storage',
      caption: 'Living room, TV wall',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-dining',
      src: novaDining,
      alt: 'Timber dining table on a woven rug beside an open kitchen with a breakfast counter',
      caption: 'Dining',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-kitchen',
      src: novaKitchen,
      alt: 'Kitchen with timber cabinets, black counter tops and built-in ovens',
      caption: 'Kitchen',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-master-bedroom',
      src: novaMasterBedroom,
      alt: 'Bedroom with a timber bed, pendant lights and full-height curtained windows',
      caption: 'Bedroom with timber bed',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-bedroom-green',
      src: novaBedroomGreen,
      alt: 'Bedroom with sage green cane-fronted wardrobes, globe pendant lights and a small desk',
      caption: 'Bedroom with green wardrobes',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-bedroom-cane',
      src: novaBedroomCane,
      alt: 'Bedroom with cream cane-fronted wardrobes and botanical wall panels above the bed',
      caption: 'Bedroom with cane wardrobes',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'nova-study',
      src: novaStudy,
      alt: 'Bedroom study corner with a long desk, two chairs and open shelves beside a window',
      caption: 'Study corner',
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
    {
      id: 'nova-reception',
      src: novaReception,
      alt: 'Reception with marble-clad desks, a fluted wall carrying the Trinity Nova name and timber panelling',
      caption: 'Reception',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'nova-lobby',
      src: novaLobby,
      alt: 'Lobby lounge with cream sofas, spherical pendant lights and timber-panelled walls',
      caption: 'Lobby lounge',
      kind: 'render',
      category: 'community',
    },
  ],
  amenityHighlights: ['Clubhouse', 'Children’s play area', 'Table tennis', 'Swimming pool and children’s pool'],
  extraAmenities: [
    { name: 'Clubhouse', icon: 'clubhouse', group: 'leisure' },
    { name: 'Children’s play area', icon: 'play-area', group: 'leisure' },
    { name: 'Table tennis', icon: 'table-tennis', group: 'leisure' },
    { name: 'Centralised gas supply', icon: 'gas', group: 'utilities' },
  ],
  extraSpecifications: [{ title: 'Foundation', icon: 'foundation', group: 'building', body: 'Pile foundation.' }],
  distinctive: {
    title: 'Four homes on each residential floor',
    body:
      'Every residential floor holds just four apartments, Plans A, B, C and D, arranged around a shared core with two automatic lifts.',
  },
  plans: [
    {
      id: 'nova-b',
      project: 'nova',
      name: 'Plan B',
      bhk: 3,
      floorVariantId: 'floors-1-12',
      floorVariant: '1st to 12th floor',
      areas: { carpet: 1340, builtUp: 1623, balcony: 162, saleable: 2030, approximate: false },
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
      areas: { carpet: 1349, builtUp: 1632, balcony: 160, saleable: 2040, approximate: false },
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
      areas: { carpet: 1415, builtUp: 1772, balcony: 229, saleable: 2216, approximate: false },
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
      areas: { carpet: 1761, builtUp: 2193, balcony: 265, saleable: 2742, approximate: false },
      drawing: novaPlanC,
      drawingAlt: 'Trinity Nova Plan C, 4 BHK floor plan',
      verified: true,
    },
  ],
  floorLayouts: [
    { id: 'floors-1-12', title: '1st to 12th floors', body: 'Three 3 BHK and one 4 BHK around a shared core with two lifts', drawing: novaTypicalFloor },
    { id: 'upper-ground', title: 'Upper ground floor', body: 'Main lobby, swimming pool, children’s pool, party hall, club room, gym and children’s play room', drawing: novaFloorUpperGround },
    { id: 'middle-ground', title: 'Middle ground floor', body: 'Car and two-wheeler parking, and drivers’ room', drawing: novaFloorMiddleGround },
    { id: 'lower-ground', title: 'Lower ground floor', body: 'Car and two-wheeler parking', drawing: novaFloorLowerGround },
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
  homesPerFloor: 2,
  logo: lakeviewLogo,
  sizeLabel: 'Approx. 2,378 and 3,102 sq. ft. saleable area',
  sizeNote: 'Areas vary by floor',
  cardSummary: '28 homes near Crowne Plaza and NH 66. Typical saleable areas of approximately 2,378 sq. ft. and 3,102 sq. ft.',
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
    // The elevation is square: desktop shows its top 60% (roof down to the lower floors), phones its full height.
    focus: { desktop: '50% 2%', mobile: '50% 50%' },
    reel: ['lakeview-entrance', 'lakeview-pool', 'lakeview-lobby'],
    video: { h264: '/media/lakeview.mp4', av1: '/media/lakeview.av1.mp4' },
  },
  film: {
    title: 'The Lakeview film',
    duration: '1:11',
    poster: '/media/films/lakeview-film.jpg',
    video: { h264: '/media/films/lakeview-film.mp4', av1: '/media/films/lakeview-film.av1.mp4' },
  },
  landmarks: ['Crowne Plaza Kochi', 'NH 66', 'Vyttila Mobility Hub', 'Forum Mall', 'Lakeshore Hospital'],
  locationSummary: 'Kundannoor sits on NH 66, beside Crowne Plaza Kochi.',
  featuredLandmarks: ['Crowne Plaza Kochi', 'NH 66', 'Vyttila Mobility Hub'],
  alsoNearby: [
    'Le Méridien Kochi',
    'Maradu',
    'Thevara',
    'Thrippunithura',
    'Forum Mall',
    'Nucleus Mall',
    'Lakeshore Hospital',
    'P.S. Mission Hospital',
    'Gregorian Public School',
    'The Choice School',
    'Sacred Heart College',
  ],
  locationMap: {
    src: lakeviewMap,
    alt: 'Illustrated location map placing Trinity Lakeview beside NH 66 near Crowne Plaza Kochi',
    caption: 'Location map published by Trinity Builders. Not to scale.',
  },
  priceAction: 'Request Lakeview price list',
  priceSheet: null,
  brochure: { file: 'trinity-lakeview-brochure.pdf', label: 'Trinity Lakeview brochure (PDF, 14 MB)' },
  // Verified against the K-RERA certificate (23 Dec 2026). The QR is Trinity's official Lakeview artwork.
  registration: {
    number: 'K-RERA/PRJ/ERN/165/2026',
    regulator: 'Kerala Real Estate Regulatory Authority',
    regulatorUrl: 'https://rera.kerala.gov.in/projects',
    qr: lakeviewReraQr,
  },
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
      alt: 'Lakeview entrance gate beside a timber-clad wall carrying the Lakeview name in gold script',
      caption: 'Entrance',
      kind: 'render',
      category: 'exterior',
    },
    {
      id: 'lakeview-drop-off',
      src: lakeviewDropOff,
      alt: 'Covered drop-off at the building entrance, with a car pulled up beside glazed doors',
      caption: 'Covered drop-off',
      kind: 'render',
      category: 'exterior',
    },
    {
      id: 'lakeview-garden',
      src: lakeviewEntryGarden,
      alt: 'Open-air walkway on a timber deck, lined with flowering planters',
      caption: 'Entry garden',
      kind: 'render',
      category: 'exterior',
    },
    {
      id: 'lakeview-living',
      src: lakeviewLiving,
      alt: 'Living and dining room opening onto a balcony through full-height sliding doors',
      caption: 'Living and dining',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'lakeview-sofa',
      src: lakeviewSofa,
      alt: 'Living room with a low modular sofa, green armchair and a sculptural ribbon light',
      caption: 'Living room',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'lakeview-dining',
      src: lakeviewDining,
      alt: 'Six-seat dining table with a marble top in front of a fluted timber wall',
      caption: 'Dining',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'lakeview-lounge',
      src: lakeviewTvLounge,
      alt: 'Family lounge with a wall-mounted television, open timber shelving and a marble-topped console',
      caption: 'Family lounge',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'lakeview-kitchen',
      src: lakeviewKitchen,
      alt: 'Kitchen with a marble breakfast counter, bar stools and a glazed utility area',
      caption: 'Kitchen',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'lakeview-bedroom',
      src: lakeviewBedroom,
      alt: 'Master bedroom with a slatted headboard wall and sliding doors to a balcony',
      caption: 'Master bedroom',
      kind: 'render',
      category: 'living',
    },
    {
      id: 'lakeview-bedroom-leather',
      src: lakeviewBedroomLeather,
      alt: 'Bedroom with a leather bench at the foot of the bed, pendant lights and a large framed artwork',
      caption: 'Bedroom with leather bench',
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
      alt: 'Entrance lobby with a reception desk, lounge seating and an indoor garden behind glass',
      caption: 'Entrance lobby',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'lakeview-lift-lobby',
      src: lakeviewLiftLobby,
      alt: 'Lift lobby with stone-clad walls and a window onto a garden',
      caption: 'Lift lobby',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'lakeview-gym',
      src: lakeviewGym,
      alt: 'Health club with cardio machines facing glazed walls and a planted terrace',
      caption: 'Health club',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'lakeview-hall',
      src: lakeviewHall,
      alt: 'Association hall with rows of upholstered chairs and timber-panelled walls',
      caption: 'Association hall',
      kind: 'render',
      category: 'community',
    },
    {
      id: 'lakeview-hall-tables',
      src: lakeviewHallTables,
      alt: 'Round tables in the association hall beside windows onto planted terraces',
      caption: 'Association hall, table seating',
      kind: 'render',
      category: 'community',
    },
  ],
  amenityHighlights: [
    'Swimming pool and children’s pool on the terrace',
    'Health club on the 15th floor',
    'Party hall',
    'Planted balconies on the façade',
    'Solar panels',
  ],
  extraAmenities: [
    { name: 'Solar panels', icon: 'solar', group: 'utilities' },
    { name: 'Terrace garden', icon: 'terrace-garden', group: 'leisure' },
    { name: 'Piped gas supply', icon: 'gas', group: 'utilities' },
  ],
  extraSpecifications: [],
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
      floorLabel: 'Odd floors, 3 to 13',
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
      floorLabel: 'Odd floors, 3 to 13',
      areas: { carpet: 2012.77, builtUp: null, balcony: 226.18, saleable: 3101.64, approximate: true },
      drawing: lakeview4Odd,
      drawingAlt: 'Trinity Lakeview Type A, 4 BHK typical floor plan',
      verified: true,
      note: 'Areas vary by floor.',
    },
    // Even-floor and first-floor drawings, as published on trinitybuild.com/projects/trinity-lakeview/.
    {
      id: 'lakeview-3-even',
      project: 'lakeview',
      name: 'Type B',
      bhk: 3,
      floorVariantId: 'typical-2-4-6-8-10-12-14',
      floorVariant: 'Typical floor: 2nd, 4th, 6th, 8th, 10th, 12th and 14th',
      floorLabel: 'Even floors, 2 to 14',
      areas: { carpet: 1527.17, builtUp: null, balcony: 277.72, saleable: 2451.05, approximate: true },
      drawing: lakeview3Even,
      drawingAlt: 'Trinity Lakeview Type B, 3 BHK even-floor plan with a larger entry garden',
      verified: true,
      note: 'Areas vary by floor.',
    },
    {
      id: 'lakeview-4-even',
      project: 'lakeview',
      name: 'Type A',
      bhk: 4,
      floorVariantId: 'typical-2-4-6-8-10-12-14',
      floorVariant: 'Typical floor: 2nd, 4th, 6th, 8th, 10th, 12th and 14th',
      floorLabel: 'Even floors, 2 to 14',
      areas: { carpet: 2019.65, builtUp: null, balcony: 363.69, saleable: 3218.7, approximate: true },
      drawing: lakeview4Even,
      drawingAlt: 'Trinity Lakeview Type A, 4 BHK even-floor plan with a larger entry garden',
      verified: true,
      note: 'Areas vary by floor.',
    },
    {
      id: 'lakeview-3-first',
      project: 'lakeview',
      name: 'Type B',
      bhk: 3,
      floorVariantId: 'floor-1',
      floorVariant: '1st floor',
      floorLabel: '1st floor, open terrace',
      areas: { carpet: 1527.17, builtUp: null, balcony: 277.72, openTerrace: 937.2, saleable: 2451.05, approximate: true },
      drawing: lakeview3First,
      drawingAlt: 'Trinity Lakeview Type B, 3 BHK first-floor plan with open terraces on two sides',
      verified: true,
      note: 'The drawing lists the open terrace separately from the saleable area.',
    },
    {
      id: 'lakeview-4-first',
      project: 'lakeview',
      name: 'Type A',
      bhk: 4,
      floorVariantId: 'floor-1',
      floorVariant: '1st floor',
      floorLabel: '1st floor, open terrace',
      areas: { carpet: 2019.65, builtUp: null, balcony: 363.69, openTerrace: 1057.71, saleable: 3218.7, approximate: true },
      drawing: lakeview4First,
      drawingAlt: 'Trinity Lakeview Type A, 4 BHK first-floor plan with open terraces around the home',
      verified: true,
      note: 'The drawing lists the open terrace separately from the saleable area.',
    },
  ],
  floorLayouts: [
    { id: 'terrace', title: 'Terrace', body: 'Swimming pool, children’s pool, pool deck and terrace garden', drawing: lakeviewFloorTerrace },
    { id: 'floor-15', title: '15th floor', body: 'Gym, hall and terrace gardens', drawing: lakeviewFloor15 },
    { id: 'floors-odd', title: '3rd to 13th floors, odd', body: 'One 4 BHK and one 3 BHK on each floor', drawing: lakeviewFloorOdd },
    { id: 'floors-even', title: '2nd to 14th floors, even', body: 'One 4 BHK and one 3 BHK, with larger entry gardens', drawing: lakeviewFloorEven },
    { id: 'floor-1', title: '1st floor', body: 'One 4 BHK and one 3 BHK, both with open terraces', drawing: lakeviewFloorFirst },
    { id: 'ground', title: 'Ground floor', body: 'Lobby and reception, car parking and security cabin', drawing: lakeviewFloorGround },
    { id: 'basement', title: 'Basement', body: 'Car parking and drivers’ room', drawing: lakeviewFloorBasement },
  ],
};

export const PROJECTS: Record<ProjectId, Project> = { nova, lakeview };

/** Film behind the general (choose a location) hero: both buildings and their amenities. */
export const GENERAL_HERO_VIDEO: VideoFile = { h264: '/media/trinity-homes.mp4' };

/** Trinity's brand film ("Ideas for Living"), offered on the general view. */
export const GENERAL_FILM: Film = {
  title: 'Ideas for Living: the Trinity film',
  duration: '1:32',
  poster: '/media/films/trinity-film.jpg',
  video: { h264: '/media/films/trinity-film.mp4', av1: '/media/films/trinity-film.av1.mp4' },
};

/** The hero's render sequence: the elevation first, then the reel pictures that exist in the gallery. */
export function heroReel(projectId: ProjectId): Picture[] {
  const p = PROJECTS[projectId];
  const extra = p.hero.reel.map((id) => p.gallery.find((g) => g.id === id)).filter((g): g is Picture => !!g);
  return [p.hero.image, ...extra];
}

export type AmenityGroup = 'leisure' | 'access' | 'security' | 'utilities';

/** Group headings, in page order. */
export const AMENITY_GROUPS: { id: AmenityGroup; title: string }[] = [
  { id: 'leisure', title: 'Leisure and wellness' },
  { id: 'access', title: 'Parking and access' },
  { id: 'security', title: 'Security' },
  { id: 'utilities', title: 'Utilities' },
];

export interface Amenity {
  group: AmenityGroup;
  name: string;
  /** Symbol id in public/media/amenity-icons.svg (the icons used on trinitybuild.com). */
  icon: string;
}

export const SHARED_AMENITIES: Amenity[] = [
  { name: 'Swimming pool and children’s pool', icon: 'pool', group: 'leisure' },
  { name: 'Health club', icon: 'health-club', group: 'leisure' },
  { name: 'Party hall', icon: 'party-hall', group: 'leisure' },
  { name: 'Covered parking', icon: 'covered-parking', group: 'access' },
  { name: 'Visitor parking', icon: 'visitor-parking', group: 'access' },
  { name: 'EV charging spots', icon: 'ev-charging', group: 'access' },
  { name: 'Accessible entry', icon: 'accessible', group: 'access' },
  { name: 'Round-the-clock security', icon: 'security', group: 'security' },
  { name: 'Rainwater harvesting', icon: 'rainwater', group: 'utilities' },
  { name: 'Video door phone in every apartment', icon: 'video-door-phone', group: 'security' },
  { name: 'Intercom in every apartment', icon: 'intercom', group: 'security' },
  { name: 'Round-the-clock water supply', icon: 'water', group: 'utilities' },
  // The backup limit inside apartments is stated under Specifications.
  { name: 'Round-the-clock power backup', icon: 'power', group: 'utilities' },
  { name: 'Drivers’ room', icon: 'drivers-room', group: 'access' },
];

export type SpecGroup = 'building' | 'home' | 'services';

/** Group headings, in page order. */
export const SPEC_GROUPS: { id: SpecGroup; title: string }[] = [
  { id: 'building', title: 'The building' },
  { id: 'home', title: 'Inside your home' },
  { id: 'services', title: 'Services and connections' },
];

export interface SpecItem {
  group: SpecGroup;
  /** Wording for one building's own view, where the general wording names both. */
  bodyFor?: Record<ProjectId, string>;
  title: string;
  /** Symbol id in public/media/amenity-icons.svg. */
  icon: string;
  body: string;
}

/** From the supplied Nova brochure and the Lakeview specification sheet. */
export const SHARED_SPECIFICATIONS: SpecItem[] = [
  { title: 'Lifts', icon: 'lift', group: 'building', body: 'Two automatic lifts.' },
  {
    title: 'Flooring',
    icon: 'flooring',
group: 'home',
    body:
      'Vitrified tiles in living, dining, kitchen and bedrooms. Anti-skid tiles in bathrooms. Vitrified or ceramic tiles for balconies and the work area.',
  },
  {
    title: 'Gas',
    icon: 'gas',
group: 'services',
    body: 'Provision for piped gas (Nova: centralised gas supply system; Lakeview: piped gas system).',
    bodyFor: { nova: 'Provision for a centralised gas supply system.', lakeview: 'Provision for a piped gas system.' },
  },
  {
    title: 'Backup power',
    icon: 'generator',
group: 'building',
    body:
      'Generator backup for common lights, pumps and lifts. Inside each apartment, backup is limited to 1,500 W in total: the combined load of everything running on backup at the same time.',
  },
  {
    title: 'Structure',
    icon: 'structure',
group: 'building',
    body:
      'RCC framed structure designed for earthquake resistance (Zone III), with cement solid block masonry plastered in cement mortar.',
  },
  {
    title: 'Kitchen',
    icon: 'kitchen',
group: 'home',
    body: 'Granite counter top and stainless-steel sink with drain board, supplied at site. The kitchen and work area come without RCC slabs or steel frames.',
  },
  {
    title: 'Bathrooms',
    icon: 'bathroom',
group: 'home',
    body: 'Concealed plumbing with SCH 40 pipes, white washbasins, European closets and chromium-plated fittings.',
  },
  {
    title: 'Doors and windows',
    icon: 'doors-windows',
group: 'home',
    body:
      'Engineered frames with a veneered flush main door, laminate or moulded internal doors and water-resistant bathroom doors. UPVC or powder-coated aluminium sliding windows with MS grills.',
  },
  {
    title: 'Electrical',
    icon: 'power',
group: 'services',
    body:
      'Three-phase supply, concealed wiring in PVC conduits with ELCB and MCB protection, modular switches and a charging point in each car park.',
  },
  {
    title: 'Water',
    icon: 'water',
group: 'services',
    body: 'Drinking water at the kitchen sink, underground sump and overhead tank, with a separate water meter for each apartment.',
  },
  {
    title: 'Painting',
    icon: 'painting',
group: 'home',
    body: 'Two coats of interior emulsion over putty on internal walls. Weather-shield paint on external walls.',
  },
  { title: 'TV and internet', icon: 'tv', group: 'services', body: 'TV and internet provision in the living room and master bedroom.' },
  { title: 'Telephone', icon: 'telephone', group: 'services', body: 'Connection points in the living room and master bedroom.' },
  { title: 'Intercom', icon: 'intercom', group: 'services', body: 'Connects security, the common areas and the apartments.' },
  { title: 'Video door phone', icon: 'video-door-phone', group: 'services', body: 'One for each apartment.' },
  {
    title: 'Fire safety',
    icon: 'fire-safety',
group: 'building',
    body: 'Fire-fighting arrangements as per the prevailing rules of the Kerala Fire and Rescue Department.',
  },
];

// ---------- helpers ----------

export function visiblePlans(projectId: ProjectId, bhk?: Bhk): FloorPlan[] {
  return PROJECTS[projectId].plans.filter((p) => p.verified && (bhk ? p.bhk === bhk : true));
}

/** The plans quoted as headline sizes: every layout on the project's typical floor. */
export function typicalPlans(projectId: ProjectId, bhk: Bhk): FloorPlan[] {
  const plans = visiblePlans(projectId, bhk);
  return plans.filter((p) => p.floorVariantId === plans[0].floorVariantId);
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
