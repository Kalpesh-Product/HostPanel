import type { ComponentType } from "react";
import ClassicTemplate from "../ClassicTemplate";
import MinimalSwissTemplate from "./MinimalSwissTemplate";
import FreshStudioTemplate from "./FreshStudioTemplate";
import WarmOrganicTemplate from "./WarmOrganicTemplate";
import EmeraldStudioTemplate from "./EmeraldStudioTemplate";
import SavorTemplate from "./savor/SavorTemplate";
import WayfarerTemplate from "./wayfarer/WayfarerTemplate";
import HavenTemplate from "./haven/HavenTemplate";
import CameliaTemplate from "./camelia/CameliaTemplate";
import CommonsTemplate from "./commons/CommonsTemplate";
import HuddleTemplate from "./huddle/HuddleTemplate";
import TravigoTemplate from "./travigo/TravigoTemplate";
import TulumTemplate from "./tulum/TulumTemplate";
import TinyHomeTemplate from "./tinyhome/TinyHomeTemplate";
import CabinTemplate from "./cabin/CabinTemplate";
import GrindelwaldTemplate from "./grindelwald/GrindelwaldTemplate";
import LodgeTemplate from "./lodge/LodgeTemplate";
import CaliHostelTemplate from "./caliHostel/CaliHostelTemplate";
import OrchardTemplate from "./orchard/OrchardTemplate";
import RealtyTemplate from "./realty/RealtyTemplate";
import RealstoTemplate from "./realsto/RealstoTemplate";
import FlexTemplate from "./flex/FlexTemplate";
import SantaiTemplate from "./santai/SantaiTemplate";
import Space128Template from "./space128/Space128Template";
import HouseMarketTemplate from "./housemarket/HouseMarketTemplate";
import DestinflowTemplate from "./destinflow/DestinflowTemplate";
import TastycTemplate from "./tastyc/TastycTemplate";
import GrandBarTemplate from "./grandbar/GrandBarTemplate";
import AromaticaTemplate from "./aromatica/AromaticaTemplate";
import ItalianoTemplate from "./italiano/ItalianoTemplate";
import RestobarTemplate from "./restobar/RestobarTemplate";
import FlowspaceTemplate from "./flowspace/FlowspaceTemplate";
import WorpaceTemplate from "./worpace/WorpaceTemplate";
import WorkscapeTemplate from "./workscape/WorkscapeTemplate";
import WaveXTemplate from "./wavex/WaveXTemplate";
import WorkhubTemplate from "./workhub/WorkhubTemplate";
import BrixspaceTemplate from "./brixspace/BrixspaceTemplate";
import QerjaTemplate from "./qerja/QerjaTemplate";
import CoboxTemplate from "./cobox/CoboxTemplate";
import CoPlaceTemplate from "./coplace/CoPlaceTemplate";
import type { ServiceKind } from "./verticalProfiles";

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  component: ComponentType;
  // Lightweight CSS-based thumbnail swatch (no real screenshot asset yet) —
  // used by the template picker card, not the rendered site itself.
  swatch: { bg: string; fg: string; accent: string; font: string };
  /** If true, the template is still available for rendering but hidden from the picker UI. */
  hidden?: boolean;
  /**
   * Service kinds this template is recommended for. Purely a suggestion — every template
   * can render every kind of service; the picker just sorts and badges by this.
   */
  recommendedFor?: ServiceKind[];
  /**
   * True when the template can take table reservations / bookings for every service
   * (rich lead forms). The builder then leaves lead capture on for cafe pages too.
   */
  supportsBooking?: boolean;
  /** True when the template renders the "Trusted By" logos (draft.logoCarousel). */
  supportsLogoCarousel?: boolean;
}

export const DEFAULT_TEMPLATE_ID = "default";

// Keyed by the `themeVariant` value stored on WebsiteTemplate documents.
// Any themeVariant not present here falls back to DEFAULT_TEMPLATE_ID.
export const TEMPLATE_REGISTRY: Record<string, TemplateDefinition> = {
  [DEFAULT_TEMPLATE_ID]: {
    id: DEFAULT_TEMPLATE_ID,
    supportsLogoCarousel: true,
    name: "Classic",
    description: "The original WoNo layout — clean, spacious, corporate.",
    component: ClassicTemplate,
    swatch: {
      bg: "#e9e9e9",
      fg: "#1f1f1f",
      accent: "#3b82f6",
      font: "'Poppins', sans-serif",
    },
  },
  "minimal-swiss": {
    id: "minimal-swiss",
    supportsLogoCarousel: true,
    name: "Minimal Swiss",
    description:
      "Whitespace-heavy, hairline dividers, monochrome + one accent color.",
    component: MinimalSwissTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#000000",
      accent: "#D7263D",
      font: "'Inter', sans-serif",
    },
    hidden: true,
  },
  "fresh-studio": {
    id: "fresh-studio",
    supportsLogoCarousel: true,
    name: "Fresh Studio",
    description:
      "Clean, structured, and accessible — near-black text on white with a fresh green accent, pill buttons.",
    component: FreshStudioTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#0e0e0e",
      accent: "#D94B4B",
      font: "'Proxima Nova', sans-serif",
    },
  },
  savor: {
    id: "savor",
    name: "Savor",
    description:
      "Photo-first and menu-led — category browsing, filters and a built-in reservation flow. Made for cafés, works for any service.",
    component: SavorTemplate,
    swatch: {
      bg: "#fff7ed",
      fg: "#2a1a12",
      accent: "#e4572e",
      font: "'Bricolage Grotesque', sans-serif",
    },
    recommendedFor: ["menu"],
    supportsBooking: true,
  },
  tastyc: {
    id: "tastyc",
    name: "Tastyc",
    description:
      "Dark editorial coffee-house style — full-screen roast photography, elegant serif type, menu lists, reservations, working hours and gallery storytelling.",
    component: TastycTemplate,
    swatch: {
      bg: "#06191b",
      fg: "#fffdf8",
      accent: "#cf7736",
      font: "'Playfair Display', Georgia, serif",
    },
    recommendedFor: ["menu"],
    supportsBooking: true,
  },
  grandbar: {
    id: "grandbar",
    name: "Grand Bar",
    description:
      "Nocturnal cocktail-bar design — centered seal, oversized serif typography, arched photography, menu discovery, location storytelling and polished reservations.",
    component: GrandBarTemplate,
    swatch: {
      bg: "#0b1b22",
      fg: "#f2eee7",
      accent: "#aa8867",
      font: "'Cormorant Garamond', Georgia, serif",
    },
    recommendedFor: ["menu"],
    supportsBooking: true,
  },
  aromatica: {
    id: "aromatica",
    name: "Aromatica",
    description:
      "Bright editorial coffee-roastery design — oversized typography, amber accents, roast storytelling, product-led menus and polished reservations.",
    component: AromaticaTemplate,
    swatch: {
      bg: "#f4f0e8",
      fg: "#11111b",
      accent: "#e9a542",
      font: "'Manrope', sans-serif",
    },
    recommendedFor: ["menu"],
    supportsBooking: true,
  },
  italiano: {
    id: "italiano",
    name: "Italiano",
    description: "A dark Italian café template with a cinematic carousel, editorial story, and table reservations.",
    component: ItalianoTemplate,
    swatch: { bg: "#131211", fg: "#f5f0e9", accent: "#d4ae74", font: "'Cormorant Garamond', serif" },
    recommendedFor: ["menu"],
    supportsBooking: true,
  },
  restobar: {
    id: "restobar",
    name: "Restobar",
    description: "A dark café and bistro theme with a four-panel photo hero, category menus, and table reservations.",
    component: RestobarTemplate,
    swatch: {
      bg: "#101519",
      fg: "#f5f0e9",
      accent: "#c29a77",
      font: "'Playfair Display', Georgia, serif",
    },
    recommendedFor: ["menu"],
    supportsBooking: true,
  },
  wayfarer: {
    id: "wayfarer",
    name: "Wayfarer",
    description:
      "Booking-led — a search bar in the hero, results-style stay lists with filters and a sticky booking card. Made for hostels, works for any service.",
    component: WayfarerTemplate,
    swatch: {
      bg: "#f3fbfa",
      fg: "#0c2a2e",
      accent: "#f26b3a",
      font: "'Sora', sans-serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  travigo: {
    id: "travigo",
    name: "Travigo",
    description:
      "Editorial travel style — oversized typography, circular destination photography, room-led browsing and direct hostel booking.",
    component: TravigoTemplate,
    swatch: {
      bg: "#f5f3ed",
      fg: "#111111",
      accent: "#d8ff48",
      font: "'Manrope', sans-serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  cabin: {
    id: "cabin",
    name: "Cabin",
    description: "Cabin CMS-inspired co-living design: a full-bleed photo hero with rotating serif words, a tilted photo collage, rounded image grids, dark pricing band and stay enquiries.",
    component: CabinTemplate,
    swatch: { bg: "#efefef", fg: "#1f1f1f", accent: "#eeac3f", font: "'Nyghtserif', serif" },
    recommendedFor: ["coLiving"],
    supportsBooking: true,
  },
  tinyhome: {
    id: "tinyhome",
    name: "Tiny Home",
    description: "A minimalist cabin theme with a full-bleed photo hero, a compact stays catalog, and an enquiry form.",
    component: TinyHomeTemplate,
    swatch: { bg: "#ffffff", fg: "#272724", accent: "#353932", font: "'Spinnaker', sans-serif" },
    recommendedFor: ["coLiving"],
    supportsBooking: true,
  },
  tulum: {
    id: "tulum",
    name: "Tulum",
    description:
      "Quiet editorial co-living style: a full-bleed video hero with a nightly price, serif headings, sage bands, unit rows and pricing cards. Made for co-living and workation stays, works for any service.",
    component: TulumTemplate,
    swatch: {
      bg: "#f1f1ed",
      fg: "#4f5a53",
      accent: "#8a968f",
      font: "'Cormorant Upright', serif",
    },
    recommendedFor: ["coLiving", "workation"],
    supportsBooking: true,
  },
  grindelwald: {
    id: "grindelwald",
    name: "Grindelwald",
    description:
      "Forest-retreat style: a deep green hero with a round photo and dashed neon rings, a pale intro with stats, a parallax photo, room cards, a photo slider and a closing band. Made for co-living and cabin stays, works for any service.",
    component: GrindelwaldTemplate,
    swatch: {
      bg: "#f8f8f8",
      fg: "#1b3936",
      accent: "#75ff69",
      font: "'Bodoni Moda', serif",
    },
    recommendedFor: ["coLiving", "workation"],
    supportsBooking: true,
  },
  lodge: {
    id: "lodge",
    name: "Lodge",
    description:
      "Rental-house style: a full-bleed photo slider, pill-shaped amenity chips, rolling counters and a dark guest-quote band. Made for hostels and short rentals, works for any service.",
    component: LodgeTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#1c1f21",
      accent: "#7fa388",
      font: "'Inter', sans-serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  "cali-hostel": {
    id: "cali-hostel",
    name: "Cali Hostel",
    description:
      "Cinematic social-hostel style — floating pill navigation, immersive photography, editorial room rows, sticky story scenes and a playful hostel-stamp loader.",
    component: CaliHostelTemplate,
    swatch: {
      bg: "#f2eadb",
      fg: "#171711",
      accent: "#e86d43",
      font: "'Instrument Serif', Georgia, serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  orchard: {
    id: "orchard",
    name: "Orchard Living",
    description:
      "Residential-editorial hostel style — oversized Outfit type, warm off-white canvas, roomy amenity galleries, floor-plan cards and a calm tour request. Inspired by Orchard Living, works for any service.",
    component: OrchardTemplate,
    swatch: {
      bg: "#fafaf9",
      fg: "#353b41",
      accent: "#9aa88f",
      font: "'Outfit', ui-sans-serif, sans-serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  destinflow: {
    id: "destinflow",
    name: "DestinFlow",
    description:
      "Editorial hostel style — a centered photographic hero, square dark buttons, pale-blue facilities and a dark gallery strip. Inspired by DestinFlow, works for any service.",
    component: DestinflowTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#666b73",
      accent: "#3ba7da",
      font: "'Cormorant Garamond', Georgia, serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  realty: {
    id: "realty",
    name: "Realty",
    description:
      "Bright, photo-led hostel style: a bento photo hero, soft grey cards, pill buttons and a room list guests can filter. Inspired by Realty, works for any service.",
    component: RealtyTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#2c2c2c",
      accent: "#2c2c2c",
      font: "'Plus Jakarta Sans', sans-serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  realsto: {
    id: "realsto",
    name: "Realsto",
    description:
      "Calm navy and lavender hostel style: a wide photo hero with a room finder, large room cards, rolling figures and steps over a photo. Inspired by Realsto, works for any service.",
    component: RealstoTemplate,
    swatch: {
      bg: "#fdfdfd",
      fg: "#030303",
      accent: "#1a2767",
      font: "'Urbanist', sans-serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  flex: {
    id: "flex",
    name: "Flex",
    description:
      "Elegant meeting room style: a light serif over a dark photo, clay bands, a mustard quote panel and a room search that fills in the booking form. Inspired by Flex by Grosvenor, works for any service.",
    component: FlexTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#111111",
      accent: "#dd7659",
      font: "'Newsreader', serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  santai: {
    id: "santai",
    name: "Santai",
    description:
      "Calm black and white style: very round photos sliding past a large centred name, soft gradient cards, a room picker and booking steps that fly off a pile as you scroll. Inspired by Santai Space, works for any service.",
    component: SantaiTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#0d0d0d",
      accent: "#eccbbb",
      font: "'Inter Tight', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  space128: {
    id: "space128",
    name: "Space 128",
    description:
      "Bold orange, black and sand style built from squares: photos that assemble tile by tile, black name tabs, a highlighted sentence and a price list that works out the total for the hours you need. Inspired by Coworking 128, works for any service.",
    component: Space128Template,
    swatch: {
      bg: "#ffffff",
      fg: "#0b0b0b",
      accent: "#ff8000",
      font: "'Albert Sans', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  housemarket: {
    id: "housemarket",
    name: "HouseMarket",
    description:
      "Clean white and charcoal style with wide rounded photos: a search pill that narrows rooms by type, must-haves and budget, white fact cards on every photo, steps that change the picture and lights that come on as you scroll. Inspired by HouseMarket, works for any service.",
    component: HouseMarketTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#212121",
      accent: "#212121",
      font: "'Manrope', sans-serif",
    },
    recommendedFor: ["hostel"],
    supportsBooking: true,
  },
  haven: {
    id: "haven",
    name: "Haven",
    description:
      "Residence-led — arch-framed photos, room cards with a side-by-side compare view and a visit form on the home page. Made for co-living and workation stays, works for any service.",
    component: HavenTemplate,
    swatch: {
      bg: "#f4f1ea",
      fg: "#26312b",
      accent: "#5b7f6a",
      font: "'Fraunces', Georgia, serif",
    },
    recommendedFor: ["coLiving", "workation"],
    supportsBooking: true,
  },
  camelia: {
    id: "camelia",
    name: "Camelia",
    description:
      "Boutique-resort style — a plain top bar (not a floating pill), a full-bleed hero and a bold geometric sans paired with a light editorial serif. A calmer, quieter alternative to Haven. Made for co-living and workation stays, works for any service.",
    component: CameliaTemplate,
    swatch: {
      bg: "#f6f3ec",
      fg: "#2b2a26",
      accent: "#8a9a86",
      font: "'Poppins', ui-sans-serif, sans-serif",
    },
    recommendedFor: ["coLiving", "workation"],
    supportsBooking: true,
  },
  commons: {
    id: "commons",
    supportsLogoCarousel: true,
    name: "Commons",
    description:
      "Co-working style — a bold headline over a bento grid, an interactive space explorer and a visit form on the home page. Enquiry-led, no plan tables. Made for co-working, works for any service.",
    component: CommonsTemplate,
    swatch: {
      bg: "#f6f7f9",
      fg: "#0b1f3a",
      accent: "#ffc21a",
      font: "'Plus Jakarta Sans', sans-serif",
    },
    recommendedFor: ["workspace"],
    supportsBooking: true,
  },
  huddle: {
    id: "huddle",
    supportsLogoCarousel: true,
    name: "Huddle",
    description:
      "Booking-led — a date, time and duration panel on the home page that filters the rooms, room rows with hourly rates and a rate table. Made for meeting rooms, works for any service.",
    component: HuddleTemplate,
    swatch: {
      bg: "#f5f6f8",
      fg: "#14161a",
      accent: "#3b6cf0",
      font: "'Sora', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  flowspace: {
    id: "flowspace",
    name: "Flowspace",
    description:
      "Warm editorial meeting-room design — oversized typography, cinematic room photography, lime accents, flowing space discovery and booking-led pages.",
    component: FlowspaceTemplate,
    swatch: {
      bg: "#f2efe6",
      fg: "#10110f",
      accent: "#d9ff4f",
      font: "'Inter', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  workscape: {
    id: "workscape",
    name: "Workscape",
    description:
      "Bright editorial meeting-space design — modular photography, oversized offset headings, flexible room discovery and a polished booking flow.",
    component: WorkscapeTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#20201f",
      accent: "#a99d93",
      font: "'Inter', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  wavex: {
    id: "wavex",
    name: "WaveX Rooms",
    description:
      "Warm editorial meeting-room design — coral accents, natural-light photography, community storytelling and a friendly booking flow.",
    component: WaveXTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#2b2b2f",
      accent: "#ed4e36",
      font: "'Inter', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  workhub: {
    id: "workhub",
    supportsLogoCarousel: true,
    name: "WorkHub",
    description:
      "Polished corporate meeting-space design — blue accents, modular service cards, location storytelling, member proof and a focused enquiry flow.",
    component: WorkhubTemplate,
    swatch: {
      bg: "#f0f2fb",
      fg: "#242839",
      accent: "#285fe2",
      font: "'Outfit', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  brixspace: {
    id: "brixspace",
    name: "Brixspace",
    description:
      "Community-led meeting-space design — cinematic rounded photography, interactive facilities, room discovery, location storytelling and polished booking flows.",
    component: BrixspaceTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#101211",
      accent: "#078b52",
      font: "'DM Sans', sans-serif",
    },
    recommendedFor: ["meeting"],
    supportsBooking: true,
  },
  worpace: {
    id: "worpace",
    name: "Worpace",
    description:
      "High-contrast editorial co-working design — oversized typography, warm workspace photography, reservation-led hero, space discovery, community proof and refined motion.",
    component: WorpaceTemplate,
    swatch: {
      bg: "#f7f7e8",
      fg: "#11110f",
      accent: "#11110f",
      font: "'Inter', sans-serif",
    },
    recommendedFor: ["workspace"],
    supportsBooking: true,
  },
  qerja: {
    id: "qerja",
    name: "Qerja",
    description:
      "Confident modern coworking design — deep teal, bright yellow accents, image-led storytelling, flexible space discovery, community proof and polished enquiry flows.",
    component: QerjaTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#003f3a",
      accent: "#f3c441",
      font: "'Manrope', sans-serif",
    },
    recommendedFor: ["workspace"],
    supportsBooking: true,
  },
  coplace: {
    id: "coplace",
    supportsLogoCarousel: true,
    name: "CoPlace",
    description: "A mint-accented coworking template with a circular photo hero, workspace plans, and tour enquiries.",
    component: CoPlaceTemplate,
    swatch: { bg: "#edf8fa", fg: "#10292d", accent: "#28c49a", font: "'Raleway', sans-serif" },
    recommendedFor: ["workspace"],
    supportsBooking: true,
  },
  cobox: {
    id: "cobox",
    name: "Cobox",
    description:
      "Bright co-working design — a floating navigation bar, oversized teal hero, lime accents, workspace storytelling, pricing plans and polished reservation flows.",
    component: CoboxTemplate,
    swatch: {
      bg: "#ffffff",
      fg: "#102b32",
      accent: "#dff39e",
      font: "'Sora', sans-serif",
    },
    recommendedFor: ["workspace"],
    supportsBooking: true,
  },
  "warm-organic": {
    id: "warm-organic",
    supportsLogoCarousel: true,
    name: "Warm Organic",
    description:
      "Serif headings, blob-cropped imagery, rust/forest/sand palette, soft rounded cards.",
    component: WarmOrganicTemplate,
    swatch: {
      bg: "#F1E6D3",
      fg: "#2B211A",
      accent: "#B85C38",
      font: "Georgia, serif",
    },
  },
  "emerald-studio": {
    id: "emerald-studio",
    supportsLogoCarousel: true,
    name: "Emerald Studio",
    description:
      "Light steel-blue canvas, frosted panels, white accents and Fraunces serif headings — calm, clean and modern.",
    component: EmeraldStudioTemplate,
    swatch: {
      bg: "#4a6b96",
      fg: "#ffffff",
      accent: "#dbeafe",
      font: "'Fraunces', Georgia, serif",
    },
  },
  // Backward-compatible renderer alias for previews saved before the rename.
  "figma-make": {
    id: "figma-make",
    supportsLogoCarousel: true,
    name: "Emerald Studio",
    description:
      "Light steel-blue canvas, frosted panels, white accents and Fraunces serif headings — calm, clean and modern.",
    component: EmeraldStudioTemplate,
    swatch: {
      bg: "#4a6b96",
      fg: "#ffffff",
      accent: "#dbeafe",
      font: "'Fraunces', Georgia, serif",
    },
    hidden: true,
  },
};

/** Picker-visible template ids recommended for any of the given service kinds, in order. */
export const getRecommendedTemplateIds = (kinds: ServiceKind[]): string[] => {
  const ids: string[] = [];
  kinds.forEach((kind) => {
    Object.values(TEMPLATE_REGISTRY).forEach((template) => {
      if (
        !template.hidden &&
        template.recommendedFor?.includes(kind) &&
        !ids.includes(template.id)
      )
        ids.push(template.id);
    });
  });
  return ids;
};

export const resolveTemplate = (
  themeVariant?: string | null,
): TemplateDefinition => {
  const key = String(themeVariant || "").trim();
  return TEMPLATE_REGISTRY[key] || TEMPLATE_REGISTRY[DEFAULT_TEMPLATE_ID];
};
