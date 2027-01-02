// Sample content used only by the template picker's "Preview" action — never persisted to a
// real WebsiteTemplate record. It lets someone compare templates before any real company
// content exists.
//
// Each template previews the kind of business it is made for (Savor a café, Wayfarer a
// hostel, Haven a co-living home, Commons a co-working space), with that business's own photos
// and text (see demoContent.ts). When the picker has services explicitly selected, the sample is
// built from those services instead — that's the only way unrelated verticals (e.g. Meeting
// Rooms) end up mixed into a preview; by default a template only shows its own kind.
import type { ServiceKind } from "./verticalProfiles";
import { serviceNameToKind } from "./serviceChoices";
import { DEMO_BUSINESSES, withFaqs, type DemoBusiness } from "./demoContent";
import { coPlaceDemoLogos } from "./coplace/coPlaceDemoLogos";
import cafePhoto from "../../../../../assets/cafe-banner.jpg";
import italianoBarista from "./italiano/head-barista.jpg";
import destinflowHero from "./destinflow/destinflow-hero.jpg";

const TEMPLATE_KIND: Record<string, ServiceKind> = {
  savor: "menu",
  tastyc: "menu",
  grandbar: "menu",
  aromatica: "menu",
  italiano: "menu",
  restobar: "menu",
  flowspace: "meeting",
  workscape: "meeting",
  wavex: "meeting",
  workhub: "meeting",
  brixspace: "meeting",
  worpace: "workspace",
  qerja: "workspace",
  cobox: "workspace",
  coplace: "workspace",
  wayfarer: "hostel",
  travigo: "hostel",
  lodge: "hostel",
  "cali-hostel": "hostel",
  orchard: "hostel",
  destinflow: "hostel",
  realty: "hostel",
  realsto: "hostel",
  flex: "meeting",
  santai: "meeting",
  space128: "meeting",
  housemarket: "hostel",
  haven: "coLiving",
  camelia: "coLiving",
  tulum: "coLiving",
  tinyhome: "coLiving",
  cabin: "coLiving",
  grindelwald: "coLiving",
  commons: "workspace",
  huddle: "meeting",
};

const OPENSTREETMAP_TEMPLATE_IDS = new Set([
  "default",
  "minimal-swiss",
  "fresh-studio",
  "warm-organic",
  "emerald-studio",
  "figma-make",
]);

const photo = (id: string, width = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=78`;
const photoValue = (id: string, width = 1000) => ({ url: photo(id, width) });
// Portrait crops centred on the face, for team photos (4:5, matching the team cards).
const faceCrop = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&crop=faces&w=700&h=875&q=78`;

// DestinFlow previews with the reference site's own mark and hero photograph so the
// template's transparent navigation and centered banner read the way they were designed.
const DESTINFLOW_ASSETS = {
  logo: "https://cdn.prod.website-files.com/646c59363e244b8b05ff0d1c/64c8f0e8ad1c8a6f73e9a4fe_destinflow-logo.svg",
  hero: destinflowHero,
};

// Travigo intentionally has its own photo direction instead of inheriting Wayfarer's
// hostel library. These images lean into tropical rooms, real traveller moments and
// local exploration so the two hostel templates remain visually distinct in previews.
const TRAVIGO_PHOTOS = {
  hero: [
    "photo-1581258601964-0e8879fdeb08",
    "photo-1740841317942-41849351b149",
    "photo-1778411602745-5db9ca798215",
  ],
  dorm: [
    "photo-1709805619372-40de3f158e83",
    "photo-1722247520369-7f1495e79245",
    "photo-1646236731457-18f0c8a6d188",
    "photo-1750271334785-4f6008035021",
  ],
  privateRoom: [
    "photo-1750271334785-4f6008035021",
    "photo-1643867144950-a2af9f6d5dc8",
    "photo-1646236731457-18f0c8a6d188",
  ],
  social: [
    "photo-1761798949068-1dfa7fbf89b8",
    "photo-1758272133417-011aebb36018",
    "photo-1764966366801-85c92e8d2bc2",
    "photo-1759108749177-f8dc6277738a",
    "photo-1758275557348-23950a3ddeae",
    "photo-1753351057455-b13182da4d03",
  ],
  explore: [
    "photo-1683049339644-3f820ec2c71c",
    "photo-1761884594876-2a6721170ff7",
    "photo-1752008427168-cc66aea75575",
    "photo-1761435763578-bddab4eb7686",
    "photo-1740841317942-41849351b149",
    "photo-1589428204722-69d25279f75a",
    "photo-1581258601964-0e8879fdeb08",
    "photo-1778411602745-5db9ca798215",
  ],
};

const hostelDemo = DEMO_BUSINESSES.hostel;
const hostelDorms = ((hostelDemo.extra as any).dorms || []) as any[];
const roomPhotos = [
  TRAVIGO_PHOTOS.dorm.slice(0, 3),
  [TRAVIGO_PHOTOS.dorm[1], TRAVIGO_PHOTOS.dorm[3], TRAVIGO_PHOTOS.social[3]],
  TRAVIGO_PHOTOS.privateRoom,
  [
    TRAVIGO_PHOTOS.privateRoom[1],
    TRAVIGO_PHOTOS.privateRoom[2],
    TRAVIGO_PHOTOS.explore[4],
  ],
];

const TRAVIGO_DEMO_BUSINESS: DemoBusiness = {
  ...hostelDemo,
  companyName: "Travigo Hostel",
  title: "Find your ideal stay",
  subTitle:
    "Design-led rooms, a social rooftop and the best of the coast just outside.",
  heroImages: TRAVIGO_PHOTOS.hero.map((id) => photo(id, 1600)),
  gallery: [
    ...TRAVIGO_PHOTOS.social,
    ...TRAVIGO_PHOTOS.explore,
    ...TRAVIGO_PHOTOS.dorm,
    ...TRAVIGO_PHOTOS.privateRoom,
  ].map((id) => photo(id, 1200)),
  aboutImages: [
    TRAVIGO_PHOTOS.social[0],
    TRAVIGO_PHOTOS.explore[2],
    TRAVIGO_PHOTOS.explore[4],
  ].map((id) => photo(id, 1000)),
  address: "House 14, Anjuna Beach Road, Goa 403509",
  page: {
    ...hostelDemo.page,
    heroHeading: "Rooms & suites",
    heroSubHeading:
      "Social dorms and calm private rooms, designed for good sleep and easy connections.",
    heroImage: photo(TRAVIGO_PHOTOS.dorm[0], 1600),
    cardImage: photo(TRAVIGO_PHOTOS.privateRoom[0], 1000),
  },
  extra: {
    ...hostelDemo.extra,
    dorms: hostelDorms.map((room, index) => ({
      ...room,
      images: (roomPhotos[index] || TRAVIGO_PHOTOS.dorm).map((id) =>
        photoValue(id),
      ),
    })),
  },
};

// Tulum has its own co-living photo set, so its preview never shares images with Haven or Camelia.
const TULUM_PHOTOS = {
  hero: [
    "photo-1721222203415-69033eaf3bd1",
    "photo-1668854084710-386c7d25f771",
    "photo-1668277280345-f3949c1b6aa2",
    "photo-1752769041878-f24e37fd6aea",
  ],
  interiors: [
    "photo-1738168279272-c08d6dd22002",
    "photo-1738168246881-40f35f8aba0a",
    "photo-1680416124510-5eae1beca412",
    "photo-1638454668466-e8dbd5462f20",
    "photo-1715985160053-d339e8b6eb94",
    "photo-1741764014072-68953e93cd48",
    "photo-1757924461488-ef9ad0670978",
    "photo-1611094016919-36b65678f3d6",
  ],
  villas: [
    "photo-1668277280358-a9b7f09c1cc5",
    "photo-1668277157922-ecd8330ea809",
    "photo-1512914890251-2f96a9b0bbe2",
    "photo-1759389964108-1940ff61db0e",
    "photo-1668277156357-3e174dff9f1a",
    "photo-1668277155898-704a26a5cfa3",
  ],
  extra: [
    "photo-1668277155756-0ebb2801f6b4",
    "photo-1668277155881-9d3bccb1683a",
    "photo-1643867144950-a2af9f6d5dc8",
    "photo-1668277156355-08d083dcfea4",
  ],
};
// Four units, four photos each: two apartments from the interiors set, two villas.
const TULUM_ROOM_PHOTOS = [
  TULUM_PHOTOS.interiors.slice(0, 4),
  TULUM_PHOTOS.interiors.slice(4, 8),
  TULUM_PHOTOS.villas.slice(0, 4),
  TULUM_PHOTOS.villas.slice(2, 6),
];
const TULUM_DEMO_VIDEO =
  "https://videos.pexels.com/video-files/4010511/4010511-hd_1920_1080_25fps.mp4";

const tulumDemo: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.coLiving;
  const rooms = ((base.extra as any).coLivingRooms || []) as any[];
  return {
    ...base,
    companyName: "Tulum Residences",
    title: "Live by the sea, slow and easy.",
    subTitle:
      "Furnished apartments steps from the beach, with a terrace, fast Wi-Fi and a concierge on call.",
    heroImages: TULUM_PHOTOS.hero.map((id) => photo(id, 1600)),
    gallery: [
      ...TULUM_PHOTOS.interiors.slice(4),
      ...TULUM_PHOTOS.villas.slice(0, 2),
      ...TULUM_PHOTOS.extra,
    ].map((id) => photo(id, 1200)),
    aboutImages: [
      TULUM_PHOTOS.villas[0],
      TULUM_PHOTOS.interiors[2],
      TULUM_PHOTOS.extra[1],
    ].map((id) => photo(id, 1000)),
    address: "Calle Playa 14, Tulum, Quintana Roo",
    // Three team members, as in the reference's team block.
    founders: [
      {
        name: "Ana Morales",
        role: "CEO",
        bio: "Ana started Tulum Residences after a decade of hosting travellers on the Yucatán coast. She still walks every new unit before a guest moves in.",
        highlights: "10 years in hospitality\nFounded Tulum Residences in 2019",
        image: faceCrop("photo-1573496359142-b8d87734a5a2"),
      },
      {
        name: "Sofia Bennett",
        role: "CFO",
        bio: "Sofia looks after the numbers and the long-term plans for each building. She is proudest of guests who return season after season.",
        highlights: "Former hotel finance lead\nChartered accountant",
        image: faceCrop("photo-1580894732444-8ecded7900cd"),
      },
      {
        name: "Lucas Ortega",
        role: "CTO",
        bio: "Lucas built the booking and check-in systems the team uses today, and keeps the apartments connected, comfortable and secure.",
        highlights:
          "Smart-building specialist\nLed three property tech launches",
        image: faceCrop("photo-1551836022-deb4988cc6c0"),
      },
    ],
    aboutTitle: "A stay made for slow days",
    aboutPageStory:
      "We started with one apartment near the beach and a simple goal: a home where guests can work, rest and wake up to the sea. Today we look after a small group of apartments and villas, each run with the same care.",
    about: [
      "Tulum Residences is a small collection of furnished apartments and villas a short walk from the beach.",
      "Every unit has a terrace, fast Wi-Fi and a concierge who can help with local plans, from cenote trips to the best place for dinner.",
    ],
    partnerHeading: "Partner with Tulum Residences",
    page: {
      ...base.page,
      heroHeading: "Units",
      heroSubHeading:
        "Apartments and villas, each with its own terrace and everything you need for a long stay.",
      heroImage: photo(TULUM_PHOTOS.villas[0], 1600),
      cardImage: photo(TULUM_PHOTOS.interiors[0], 1000),
    },
    extra: {
      ...base.extra,
      coLivingRooms: rooms.slice(0, 4).map((room, index) => ({
        ...room,
        // Named units and nightly rates, to match the hero's "price per night" line.
        title: [
          "Apartment Kaan",
          "Apartment Maktu",
          "Villa Sian",
          "Villa Tankah",
        ][index],
        area: ["340 ft", "240 ft", "420 ft", "310 ft"][index],
        // Eight lines per unit, so the list fills the same height as the photo beside it.
        features: [
          [
            "Wi-Fi",
            "Housekeeping",
            "Study desk",
            "Wardrobe",
            "Air conditioning",
            "Private terrace",
            "Kitchen",
            "Laundry",
          ],
          [
            "Smart TV",
            "Housekeeping",
            "Dining area",
            "Walk-in shower",
            "Air conditioning",
            "Private balcony",
            "Kitchen",
            "Laundry",
          ],
          [
            "Plunge pool",
            "Concierge",
            "Outdoor shower",
            "Two bedrooms",
            "Dining room",
            "Living room",
            "Kitchen",
            "Terrace",
          ],
          [
            "Rooftop deck",
            "Concierge",
            "Two bathrooms",
            "Office nook",
            "Dining room",
            "Living room",
            "Kitchen",
            "Terrace",
          ],
        ][index],
        price: ["₹4,200", "₹5,600", "₹9,800", "₹12,500"][index],
        priceUnit: "per night",
        images: TULUM_ROOM_PHOTOS[index].map((id) => photoValue(id)),
        image: photo(TULUM_ROOM_PHOTOS[index][0], 1000),
      })),
    },
  };
})();

// Grindelwald has its own forest photo set: the hero is a lake, the cabins are exteriors and the slider shows interiors.
const GRINDELWALD_PHOTOS = {
  hero: [
    "photo-1473448912268-2022ce9509d8",
    "photo-1786962904165-ec070af23a64",
    "photo-1557456170-0cf4f4d0d362",
  ],
  cabins: [
    [
      "photo-1449158743715-0a90ebb6d2d8",
      "photo-1570793005386-840846445fed",
      "photo-1518107784960-eb57c673a7ba",
      "photo-1537197518227-a36efeafd477",
    ],
    [
      "photo-1601919051950-bb9f3ffb3fee",
      "photo-1702959638073-3fa29ddb6a98",
      "photo-1772955543023-a6e99819e161",
      "photo-1759675001595-7b1e5ff997f0",
    ],
    [
      "photo-1510798831971-661eb04b3739",
      "photo-1621771674545-849014cf91fa",
      "photo-1767711384997-6804f4b54997",
      "photo-1566754844421-9bc834baf4a3",
    ],
  ],
  interiors: [
    "photo-1631630259742-c0f0b17c6c10",
    "photo-1773579089983-50348cc9abd0",
    "photo-1645242075656-e4e435b7a5f5",
    "photo-1631941392209-70cad44ecfb7",
    "photo-1697807713040-b5fb60d6f012",
    "photo-1787755144917-cbcf31e44f26",
    "photo-1761782791727-3994283faa88",
    "photo-1591825729269-caeb344f6df2",
    "photo-1726090401458-7abb00f7450c",
    "photo-1680703486830-1b5af60635d7",
  ],
  extra: [
    "photo-1786962904165-ec070af23a64",
    "photo-1557456170-0cf4f4d0d362",
    "photo-1473448912268-2022ce9509d8",
  ],
};
// Pexels "Cabin in the woods" (free to use, no attribution needed); 720p, 18 seconds.
const GRINDELWALD_DEMO_VIDEO =
  "https://videos.pexels.com/video-files/7664024/7664024-hd_1366_720_24fps.mp4";

const grindelwaldDemo: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.coLiving;
  const rooms = ((base.extra as any).coLivingRooms || []) as any[];
  return {
    ...base,
    companyName: "Cedar Ridge Cabins",
    title: "Cozy cabins in the woods.",
    subTitle:
      "Peaceful cabins among the pines, a short drive from town, with a hot tub, trails and a fire pit.",
    heroImages: GRINDELWALD_PHOTOS.hero.map((id) => photo(id, 1600)),
    gallery: [...GRINDELWALD_PHOTOS.interiors, ...GRINDELWALD_PHOTOS.extra].map(
      (id) => photo(id, 1200),
    ),
    aboutImages: [
      GRINDELWALD_PHOTOS.cabins[0][0],
      GRINDELWALD_PHOTOS.cabins[1][0],
      GRINDELWALD_PHOTOS.extra[0],
    ].map((id) => photo(id, 1000)),
    address: "Forest Road 9, Pine Ridge Valley, Himachal Pradesh",
    founders: [
      {
        name: "Maya Forrest",
        role: "Host and founder",
        bio: "Maya opened Cedar Ridge Cabins to share quiet mornings in the pines. She still greets every guest at the gate.",
        highlights:
          "12 years hosting in the mountains\nFounded Cedar Ridge Cabins in 2018",
        image: faceCrop("photo-1580489944761-15a19d654956"),
      },
      {
        name: "Ravi Menon",
        role: "Operations",
        bio: "Ravi keeps the cabins warm, stocked and ready for every arrival, and plans the trail and fire-pit schedule each week.",
        highlights:
          "Former resort operations lead\nCertified outdoor first-aid",
        image: faceCrop("photo-1507003211169-0a1dd7228f2d"),
      },
      {
        name: "Elena Brooks",
        role: "Guest experience",
        bio: "Elena designs the stay from the first enquiry to the last morning, with local guides and quiet corners for each guest.",
        highlights: "Ten years in guest services\nLocal trail guide",
        image: faceCrop("photo-1699899657680-421c2c2d5064"),
      },
    ],
    aboutTitle: "A cabin for slow days",
    aboutPageStory:
      "We started with one cabin among the pines and a simple wish: a place where guests can switch off, breathe and listen to the forest. Today we look after three cabins, each run with the same care.",
    about: [
      "Cedar Ridge Cabins is a small set of cabins among the pines, a short drive from town.",
      "Every cabin has a wood stove, a hot tub and a deck, plus trail maps and a host who can point you to the best views.",
    ],
    partnerHeading: "Partner with Cedar Ridge Cabins",
    page: {
      ...base.page,
      heroHeading: "Rooms",
      heroSubHeading:
        "Three cabins, each with its own deck, wood stove and a view of the trees.",
      heroImage: photo(GRINDELWALD_PHOTOS.cabins[2][0], 1600),
      cardImage: photo(GRINDELWALD_PHOTOS.cabins[0][0], 1000),
    },
    extra: {
      ...base.extra,
      coLivingRooms: rooms.slice(0, 3).map((room, index) => ({
        ...room,
        title: ["Cedar Cabin", "Pine Hollow", "Ridge Lodge"][index],
        description: [
          "For the times when life is too much, quit everything and enjoy the woods.",
          "A snug cabin under the trees, with a deck for morning coffee and a wood stove for the evenings.",
          "Our largest cabin, with a hot tub on the deck and views across the valley.",
        ][index],
        area: ["320 sq ft", "410 sq ft", "560 sq ft"][index],
        // Eight lines per cabin, so the list fills the same height as the photo beside it.
        features: [
          [
            "Wood stove",
            "Hot tub",
            "Private deck",
            "Fire pit",
            "Wi-Fi",
            "Kitchenette",
            "Heating",
            "Parking",
          ],
          [
            "Wood stove",
            "Reading nook",
            "Private deck",
            "Fire pit",
            "Wi-Fi",
            "Kitchenette",
            "Heating",
            "Parking",
          ],
          [
            "Hot tub",
            "Two bedrooms",
            "Panoramic deck",
            "Fire pit",
            "Wi-Fi",
            "Full kitchen",
            "Heating",
            "Parking",
          ],
        ][index],
        price: ["₹6,500", "₹8,200", "₹11,400"][index],
        priceUnit: "per night",
        images: GRINDELWALD_PHOTOS.cabins[index].map((id) => photoValue(id)),
        image: photo(GRINDELWALD_PHOTOS.cabins[index][0], 1000),
      })),
    },
  };
})();

// Lodge has its own rental-house photos (slider, intro cards, feature band, rooms) so it never
// previews with the hostel library Wayfarer and Travigo use.
// Lodge's own hostel-flavoured photo set — a hostel entrance, dorm bunks and hotel-style twin
// rooms — instead of the shared IMG.hostel/IMG.coliving pools other templates already draw
// from, so its preview doesn't look like a reshuffled Wayfarer/Haven.
const LODGE_PHOTOS = {
  hero: [
    "photo-1783254877023-f27a32c7e8bb",
    "photo-1776763255235-046cd40f3093",
    "photo-1762195804066-2fece9b24496",
    "photo-1789175095779-631b03bccdc8",
  ],
  // Four photos for each rental, in the order of the dorms list: 6-bed mixed, 4-bed female,
  // private double, private twin.
  rooms: [
    [
      "photo-1721299417031-de890ff33b26",
      "photo-1574716236621-87d2be17b3a3",
      "photo-1767884162402-683fdd430046",
      "photo-1781415980730-bfcf192e38bc",
    ],
    [
      "photo-1790774877815-5358d88f4c52",
      "photo-1790774881068-06250724c951",
      "photo-1790774888379-dd545dfa3343",
      "photo-1790774868320-64fd572a7aa7",
    ],
    [
      "photo-1631844820835-e698dc518bc6",
      "photo-1631844820822-caeca853b27d",
      "photo-1675409145919-277c0fc2aa7d",
      "photo-1790774868084-32fb1a98cd85",
    ],
    [
      "photo-1785486250394-868889952dcd",
      "photo-1763419161907-1e00b2f883c5",
      "photo-1781004672179-9790a9623a77",
      "photo-1744187170998-368291b6e16e",
    ],
  ],
  gallery: [
    "photo-1770991921455-f83141f4665a",
    "photo-1627024195483-145aea7809d7",
    "photo-1486591511419-0c7056604f63",
    "photo-1777113310184-140ff530f4dd",
    "photo-1785486250446-b048054c8484",
    "photo-1578608609519-8ce68e5211a4",
    "photo-1668884405041-aa8963908538",
    "photo-1558942594-0f34b1d36599",
  ],
};

const LODGE_DEMO_BUSINESS: DemoBusiness = {
  ...hostelDemo,
  companyName: "Lodge Stays",
  title: "Find a place you'll love to stay",
  subTitle:
    "Comfortable rooms, a friendly community and everything you need close by.",
  heroImages: LODGE_PHOTOS.hero.map((id) => photo(id, 1600)),
  gallery: LODGE_PHOTOS.gallery.map((id) => photo(id, 1200)),
  aboutImages: [
    LODGE_PHOTOS.gallery[0],
    LODGE_PHOTOS.gallery[2],
    LODGE_PHOTOS.gallery[4],
  ].map((id) => photo(id, 1000)),
  address: "Riverside 25, Anjuna Beach Road, Goa 403509",
  aboutTitle: "A home base for people on the move",
  aboutPageStory: "Made for comfortable, easy stays.",
  about: [
    "Lodge Stays began with a simple idea: a place to stay should feel like home from the first night.",
    "Our rooms are quiet and well kept, the shared spaces are warm and friendly, and our team is always a message away.",
  ],
  page: {
    ...hostelDemo.page,
    heroHeading: "Latest rentals",
    heroSubHeading: "Quiet rooms and shared spaces, set up for easy stays.",
    heroImage: photo(LODGE_PHOTOS.rooms[3][0], 1600),
    cardImage: photo(LODGE_PHOTOS.rooms[0][0], 1000),
  },
  extra: {
    ...hostelDemo.extra,
    dorms: hostelDorms.map((room, index) => ({
      ...room,
      images: (LODGE_PHOTOS.rooms[index] || LODGE_PHOTOS.rooms[0]).map((id) =>
        photoValue(id),
      ),
    })),
  },
};

const DESTINFLOW_DEMO_BUSINESS: DemoBusiness = {
  ...hostelDemo,
  companyName: "DestinFlow",
  companyLogo: DESTINFLOW_ASSETS.logo,
  title: "Explore With Experts",
  subTitle: "Perfect travel partner with experience.",
  cta: "Book Now",
  heroImages: [DESTINFLOW_ASSETS.hero],
  aboutTitle: "Stay well, travel further",
};

// Tastyc has a separate coffee-house photo direction so its preview never looks like Savor.
// Dark roast details, moody interiors and close-up pastry photography mirror the reference's
// cinematic coffee-house mood while keeping every image replaceable in the builder.
const TASTYC_PHOTOS = {
  hero: [
    "photo-1528605248644-14dd04022da1",
    "photo-1498804103079-a6351b050096",
    "photo-1501339847302-ac426a4a7cbb",
  ],
  interior: [
    "photo-1554118811-1e0d58224f24",
    "photo-1501339847302-ac426a4a7cbb",
    "photo-1559925393-8be0ec4767c8",
    "photo-1493857671505-72967e2e2760",
  ],
  coffee: [
    "photo-1512568400610-62da28bc8a13",
    "photo-1509042239860-f550ce710b93",
    "photo-1514432324607-a09d9b4aefdd",
    "photo-1461023058943-07fcbe16d735",
  ],
  food: [
    "photo-1555507036-ab1f4038808a",
    "photo-1567620905732-2d1ec7ab7445",
    "photo-1541519227354-08fa5d50c44d",
    "photo-1578985545062-69928b1d9587",
    "photo-1621996346565-e3dbc646d9a9",
    "photo-1513104890138-7c749659a591",
    "photo-1512621776951-a57141f2eefd",
    "photo-1568901346375-23c9450c58cd",
  ],
};

const TASTYC_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.menu;
  const menuItems = ((base.extra as any).menuItems || []) as any[];
  const menuPhotos = [...TASTYC_PHOTOS.coffee, ...TASTYC_PHOTOS.food];
  return {
    ...base,
    companyName: "Ember & Oak",
    title: "Coffee & chocolate",
    subTitle:
      "Small-batch coffee, handmade pastries and a room worth staying in.",
    cta: "Book a table",
    heroImages: TASTYC_PHOTOS.hero.map((id) => photo(id, 1800)),
    gallery: [
      ...TASTYC_PHOTOS.interior,
      ...TASTYC_PHOTOS.coffee,
      ...TASTYC_PHOTOS.food,
    ].map((id) => photo(id, 1200)),
    aboutImages: TASTYC_PHOTOS.interior
      .slice(0, 3)
      .map((id) => photo(id, 1000)),
    aboutTitle: "We invite you to visit our coffee house",
    aboutPageStory:
      "We roast in small batches, bake before sunrise and keep a table ready for people who like their coffee with a little more time.",
    about: [
      "Ember & Oak began with one espresso machine, a small oven and the belief that a coffee house should feel memorable before the first sip.",
      "Today our baristas work with carefully sourced beans, our kitchen bakes throughout the morning and every plate is made to order.",
    ],
    address: "18 Roastery Lane, Indiranagar, Bengaluru 560038",
    page: {
      ...base.page,
      heroHeading: "Coffee menu",
      heroSubHeading:
        "Espresso, slow brews, breakfast plates and pastries baked every morning.",
      heroImage: photo(TASTYC_PHOTOS.interior[1], 1800),
      cardImage: photo(TASTYC_PHOTOS.coffee[0], 1000),
    },
    extra: {
      ...base.extra,
      menuItems: menuItems.map((item, index) => ({
        ...item,
        image: photoValue(menuPhotos[index % menuPhotos.length]),
      })),
    },
  };
})();

const GRAND_BAR_PHOTOS = {
  hero: [
    "photo-1572116469696-31de0f17cc34",
    "photo-1470337458703-46ad1756a1875",
    "photo-1543007630-9710e4a00a20",
  ],
  interior: [
    "photo-1514933651103-005eec06c04b",
    "photo-1552566626-52f8b828add9",
    "photo-1527761939622-911909463c76",
    "photo-1541544741938-0af808871cc0",
  ],
  drinks: [
    "photo-1536935338788-846bb9981813",
    "photo-1513558161293-cdaf765ed2fd",
    "photo-1544145945-f90425340c7e",
    "photo-1551024709-8f23befc6f87",
    "photo-1510812431401-41d2bd2722f3",
    "photo-1560512823-829485b8bf24",
  ],
  plates: [
    "photo-1515003197210-e0cd71810b5f",
    "photo-1547592180-85f173990554",
    "photo-1551024506-0bccd828d307",
    "photo-1547592166-23ac45744acd",
    "photo-1559847844-5315695dadae",
    "photo-1504674900247-0877df9cc836",
  ],
};

const GRAND_BAR_MENU_ITEMS = [
  {
    category: "Cocktails",
    name: "Blackberry Citrus Smash",
    price: "₹850",
    description:
      "Crushed blackberries, dry gin, fresh lemon, mint and a splash of soda over pebble ice.",
    image: GRAND_BAR_PHOTOS.drinks[0],
  },
  {
    category: "Cocktails",
    name: "Garden Mojito",
    price: "₹780",
    description:
      "White rum, muddled mint, lime, cane sugar and chilled soda in a tall glass.",
    image: GRAND_BAR_PHOTOS.drinks[1],
  },
  {
    category: "Cocktails",
    name: "Blood Orange Margarita",
    price: "₹720",
    description:
      "Reposado tequila, blood orange, lime and agave, served bright with a citrus wheel.",
    image: GRAND_BAR_PHOTOS.drinks[2],
  },
  {
    category: "Cocktails",
    name: "House Cocktail Flight",
    price: "₹690",
    description:
      "Three seasonal signatures — tropical, herbaceous and berry-led — made for tasting together.",
    image: GRAND_BAR_PHOTOS.drinks[3],
  },
  {
    category: "Wine & Champagne",
    name: "Cabernet Table Pour",
    price: "₹650",
    description:
      "A generous pour of full-bodied cabernet with dark fruit, gentle oak and a smooth finish.",
    image: GRAND_BAR_PHOTOS.drinks[4],
  },
  {
    category: "Wine & Champagne",
    name: "Sunset Aperol Spritz",
    price: "₹750",
    description:
      "Aperol, sparkling wine, soda and fresh orange poured over ice.",
    image: GRAND_BAR_PHOTOS.drinks[5],
  },
  {
    category: "Desserts",
    name: "Salted Caramel Brownie",
    price: "₹420",
    description:
      "Warm chocolate brownie, vanilla ice cream, crisp wafer and salted caramel sauce.",
    image: GRAND_BAR_PHOTOS.plates[2],
  },
  {
    category: "Food & Bites",
    name: "Truffle Egg Tagliatelle",
    price: "₹480",
    description:
      "Handmade pasta, soft egg, wild mushrooms, parmesan and a touch of truffle.",
    image: GRAND_BAR_PHOTOS.plates[0],
  },
  {
    category: "Food & Bites",
    name: "Charred Salmon Grain Bowl",
    price: "₹520",
    description:
      "Grilled salmon, herb couscous, green beans, cherry tomatoes and toasted seeds.",
    image: GRAND_BAR_PHOTOS.plates[1],
  },
  {
    category: "Food & Bites",
    name: "Coastal Prawn Curry",
    price: "₹680",
    description:
      "Tiger prawns in a gently spiced coconut curry with steamed rice and fresh herbs.",
    image: GRAND_BAR_PHOTOS.plates[4],
  },
  {
    category: "Food & Bites",
    name: "Thai Beef Salad",
    price: "₹890",
    description:
      "Sliced grilled beef, crisp lettuce, red onion, toasted cashews and chilli-lime dressing.",
    image: GRAND_BAR_PHOTOS.plates[5],
  },
];

const GRAND_BAR_FAQS = [
  {
    question: "Do you take walk-ins?",
    answer:
      "We hold half the bar for walk-ins every night, but a booking guarantees your table.",
  },
  {
    question: "Is there a dress code?",
    answer: "Smart casual after 7 PM — think elevated, not formal.",
  },
  {
    question: "Can I book the bar for a private event?",
    answer:
      "Yes, we host private parties and corporate evenings. Send us a note and we'll build a menu around it.",
  },
  {
    question: "Do you have a non-alcoholic menu?",
    answer: "Absolutely — ask your server for our zero-proof cocktail list.",
  },
];

const GRAND_BAR_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.menu;
  const galleryPhotos = [
    GRAND_BAR_PHOTOS.interior[0],
    GRAND_BAR_PHOTOS.interior[1],
    GRAND_BAR_PHOTOS.drinks[2],
    GRAND_BAR_PHOTOS.drinks[0],
    GRAND_BAR_PHOTOS.plates[0],
    GRAND_BAR_PHOTOS.hero[0],
    GRAND_BAR_PHOTOS.drinks[3],
    GRAND_BAR_PHOTOS.interior[0],
    GRAND_BAR_PHOTOS.plates[1],
    GRAND_BAR_PHOTOS.drinks[4],
    GRAND_BAR_PHOTOS.interior[3],
    ...GRAND_BAR_PHOTOS.drinks.slice(1),
    ...GRAND_BAR_PHOTOS.plates.slice(2),
  ];
  return {
    ...base,
    companyName: "Grand Bar",
    title: "A Mixologist's Paradise",
    subTitle:
      "World-class cocktails, vibrant plates and an evening atmosphere worth dressing up for.",
    cta: "Book a table",
    heroImages: GRAND_BAR_PHOTOS.hero.map((id) => photo(id, 1900)),
    gallery: galleryPhotos.map((id) => photo(id, 1400)),
    aboutImages: [
      GRAND_BAR_PHOTOS.interior[0],
      GRAND_BAR_PHOTOS.interior[2],
      GRAND_BAR_PHOTOS.hero[1],
    ].map((id) => photo(id, 1200)),
    aboutTitle: "A room shaped by flavor, music and generous hospitality",
    aboutPageStory:
      "Grand Bar brings classic technique, seasonal ingredients and after-dark energy together under one roof.",
    about: [
      "We built Grand Bar for evenings that unfold slowly: a first drink at the counter, a plate shared across the table and one last round before home.",
      "Our bartenders respect the classics while the kitchen follows the seasons, keeping every visit familiar enough to relax and surprising enough to remember.",
    ],
    founders: [
      {
        name: "Maya D'Souza",
        role: "Founder & Creative Director",
        bio: "Maya shapes the room, the music and the small details that turn service into an experience.",
        image: photoValue("photo-1534528741775-53994a69daeb", 900),
      },
      {
        name: "Armaan Khanna",
        role: "Head Mixologist",
        bio: "Armaan pairs classic technique with Indian botanicals and a restless curiosity for new flavor.",
        image: photoValue("photo-1507003211169-0a1dd7228f2d", 900),
      },
    ],
    address: "42 Lavelle Road, Ashok Nagar, Bengaluru 560001",
    faqs: GRAND_BAR_FAQS,
    page: {
      ...base.page,
      name: "Our Menus",
      slug: "our-menus",
      heroHeading: "Cocktails, plates and late-night favorites",
      heroSubHeading:
        "Explore signature drinks, wine, desserts and food made for sharing.",
      homeCardHeading: "Our Menus",
      homeCardSubText: "Cocktails, wine, desserts and food made for sharing.",
      heroImage: photo(GRAND_BAR_PHOTOS.hero[2], 1900),
      cardImage: photo(GRAND_BAR_PHOTOS.drinks[0], 1100),
      faqs: GRAND_BAR_FAQS.slice(0, 2),
    },
    extra: {
      ...base.extra,
      menuItems: GRAND_BAR_MENU_ITEMS.map((item) => ({
        category: item.category,
        name: item.name,
        price: item.price,
        description: item.description,
        image: photoValue(item.image),
        dietary: "veg",
        spiceLevel: 0,
        popular: false,
        badge: "",
        features: [],
        enabled: true,
        priceUnit: "",
        featured: false,
      })),
    },
  };
})();

// Flowspace keeps a separate photo library from Huddle: warmer materials, more daylight and
// a high-end editorial direction that mirrors the reference without repeating another template.
const pexels = (id: string, width = 1600) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
const pexelsValue = (id: string, width = 1200) => ({ url: pexels(id, width) });
const FLOWSPACE_PHOTOS = {
  hero: ["3184465", "32800582", "20390771"],
  rooms: [
    "1181406",
    "3184292",
    "3184339",
    "3184360",
    "3182773",
    "2451566",
    "380769",
    "3184418",
    "3184431",
    "3184460",
    "3183197",
    "1181354",
  ],
};
const FLOWSPACE_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const rooms = ((base.extra as any).meetingRooms || []) as any[];
  return {
    ...base,
    companyName: "Lumen Rooms",
    title: "Your next meeting starts here.",
    subTitle:
      "Design-led meeting rooms with everything ready—from quick calls to full-day workshops.",
    cta: "Find your desk",
    heroImages: FLOWSPACE_PHOTOS.hero.map((id) => pexels(id, 1800)),
    gallery: [...FLOWSPACE_PHOTOS.hero, ...FLOWSPACE_PHOTOS.rooms].map((id) =>
      pexels(id, 1400),
    ),
    aboutImages: [
      FLOWSPACE_PHOTOS.hero[1],
      FLOWSPACE_PHOTOS.hero[2],
      FLOWSPACE_PHOTOS.rooms[8],
    ].map((id) => pexels(id, 1100)),
    aboutTitle: "Spaces built around better conversations",
    aboutPageStory:
      "We make finding a polished, fully equipped meeting room feel effortless.",
    about: [
      "Lumen Rooms began with one simple observation: teams do better work when the room is calm, considered and ready before they arrive.",
      "Every space combines natural light, reliable technology and thoughtful support, with clear hourly pricing and a real person on hand.",
    ],
    address: "12 Museum Road, Ashok Nagar, Bengaluru 560001",
    page: {
      ...base.page,
      heroHeading: "Rooms for work that matters",
      heroSubHeading:
        "Private, fully equipped spaces for interviews, workshops, presentations and team decisions.",
      heroImage: pexels(FLOWSPACE_PHOTOS.hero[0], 1800),
      cardImage: pexels(FLOWSPACE_PHOTOS.hero[1], 1000),
    },
    extra: {
      ...base.extra,
      meetingRooms: rooms.map((room, index) => ({
        ...room,
        images: FLOWSPACE_PHOTOS.rooms
          .slice(index * 3, index * 3 + 3)
          .map((id) => pexelsValue(id)),
      })),
    },
  };
})();

// Workscape uses a bright, architectural photo direction with clean timber, plants and daylight.
// These images are intentionally separate from Flowspace and the other meeting-room templates.
const WORKSCAPE_PHOTOS = {
  hero: [
    "photo-1521737711867-e3b97375f902",
    "photo-1497366754035-f200968a6e72",
    "photo-1524758631624-e2822e304c36",
  ],
  rooms: [
    "photo-1497215842964-222b430dc094",
    "photo-1517502884422-41eaead166d4",
    "photo-1556761175-b413da4baf72",
    "photo-1497366216548-37526070297c",
    "photo-1568992687947-868a62a9f521",
    "photo-1600508774634-4e11d34730e2",
    "photo-1521737711867-e3b97375f902",
    "photo-1551836022-d5d88e9218df",
    "photo-1556761175-4b46a572b786",
    "photo-1504384308090-c894fdcc538d",
    "photo-1542744173-8e7e53415bb0",
    "photo-1552664730-d307ca884978",
  ],
};
const WORKSCAPE_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const rooms = ((base.extra as any).meetingRooms || []) as any[];
  return {
    ...base,
    companyName: "Atrium Rooms",
    title: "Work Better, Together",
    subTitle:
      "Bright, fully equipped meeting rooms for teams that value calm thinking and useful conversations.",
    cta: "Book Room",
    heroImages: WORKSCAPE_PHOTOS.hero.map((id) => photo(id, 1900)),
    gallery: [...WORKSCAPE_PHOTOS.hero, ...WORKSCAPE_PHOTOS.rooms].map((id) =>
      photo(id, 1450),
    ),
    aboutImages: [
      WORKSCAPE_PHOTOS.hero[1],
      WORKSCAPE_PHOTOS.rooms[6],
      WORKSCAPE_PHOTOS.rooms[9],
    ].map((id) => photo(id, 1200)),
    aboutTitle: "About Atrium Rooms",
    aboutPageStory:
      "Atrium Rooms brings flexible meeting spaces, reliable technology and thoughtful hospitality together in one calm place.",
    about: [
      "We believe the room affects the work. Natural light, practical layouts and a team that prepares everything before you arrive make better meetings possible.",
      "From a private interview to a thirty-person workshop, every space can flex around the people and purpose in it.",
    ],
    founders: [
      {
        name: "Rhea Kapoor",
        role: "Founder & Space Director",
        bio: "Rhea designs adaptable rooms that make collaboration feel natural.",
        image: photoValue("photo-1494790108377-be9c29b29330", 900),
      },
      {
        name: "Karan Rao",
        role: "Guest Experience Lead",
        bio: "Karan and his team make sure every meeting starts ready and runs smoothly.",
        image: photoValue("photo-1500648767791-00dcc994a43e", 900),
      },
    ],
    address: "27 Residency Road, Ashok Nagar, Bengaluru 560025",
    page: {
      ...base.page,
      heroHeading: "Work in Workscape",
      heroSubHeading:
        "Flexible rooms for interviews, workshops, presentations and team decisions.",
      heroImage: photo(WORKSCAPE_PHOTOS.hero[0], 1900),
      cardImage: photo(WORKSCAPE_PHOTOS.hero[1], 1100),
    },
    extra: {
      ...base.extra,
      meetingRooms: rooms.map((room, index) => ({
        ...room,
        images: WORKSCAPE_PHOTOS.rooms
          .slice(index * 3, index * 3 + 3)
          .map((id) => photoValue(id)),
      })),
    },
  };
})();

// WaveX previews with a warm, editorial daylight photo set and coral-led tone, distinct from
// Workscape's architectural library. No reference-site CDN is used — every image is replaceable.
const WAVEX_PHOTOS = {
  hero: [
    "photo-1524758631624-e2822e304c36",
    "photo-1497366754035-f200968a6e72",
    "photo-1521737711867-e3b97375f902",
  ],
  rooms: [
    "photo-1497215842964-222b430dc094",
    "photo-1517502884422-41eaead166d4",
    "photo-1556761175-b413da4baf72",
    "photo-1497366216548-37526070297c",
    "photo-1568992687947-868a62a9f521",
    "photo-1600508774634-4e11d34730e2",
    "photo-1551836022-d5d88e9218df",
    "photo-1556761175-4b46a572b786",
    "photo-1504384308090-c894fdcc538d",
    "photo-1542744173-8e7e53415bb0",
    "photo-1552664730-d307ca884978",
    "photo-1522071820081-009f0129c71c",
  ],
};
const WAVEX_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const rooms = ((base.extra as any).meetingRooms || []) as any[];
  return {
    ...base,
    companyName: "WaveX Rooms",
    title: "Your future workspace awaits you",
    subTitle:
      "Bright, thoughtfully designed rooms for focused meetings, workshops and everyday work.",
    cta: "Book a room",
    heroImages: WAVEX_PHOTOS.hero.map((id) => photo(id, 1900)),
    gallery: [...WAVEX_PHOTOS.hero, ...WAVEX_PHOTOS.rooms].map((id) =>
      photo(id, 1450),
    ),
    aboutImages: [
      WAVEX_PHOTOS.hero[1],
      WAVEX_PHOTOS.rooms[2],
      WAVEX_PHOTOS.rooms[6],
    ].map((id) => photo(id, 1200)),
    aboutTitle: "A homegrown meeting space in Jaipur",
    aboutPageStory:
      "WaveX Rooms brings bright, fully furnished meeting spaces and a welcoming professional community together in Jaipur.",
    about: [
      "WaveX Rooms started with a simple idea: a meeting room should feel calm, bright and ready before you arrive.",
      "Our spaces mix natural light, modern decor and quiet corners with practical technology, so focused work and good conversations both have room to happen.",
    ],
    founders: [
      {
        name: "Riya Malhotra",
        role: "Founder & Space Director",
        bio: "Riya designed WaveX Rooms around the way people actually meet, think and work together.",
        image: photoValue("photo-1494790108377-be9c29b29330", 900),
      },
      {
        name: "Kabir Sharma",
        role: "Community Lead",
        bio: "Kabir looks after the rooms, the members and the small details that make every visit easy.",
        image: photoValue("photo-1500648767791-00dcc994a43e", 900),
      },
      {
        name: "Ananya Mehta",
        role: "Experience Manager",
        bio: "Ananya makes sure every guest finds the right room and feels at home from the moment they arrive.",
        image: photoValue("photo-1544005313-94ddf0286df2", 900),
      },
    ],
    address:
      "Airport Plaza, Plot No. 15, 1st & 2nd floor, Tonk Rd, next to Cocoon Hospital, Jaipur, Rajasthan 302016",
    contactPersonName: "WaveX Rooms team",
    contactPersonRole: "Bookings",
    page: {
      ...base.page,
      heroHeading: "Our Space & memberships",
      heroSubHeading:
        "Pick the setup that fits your day, from a single desk to a private room for the whole team.",
      heroImage: photo(WAVEX_PHOTOS.hero[0], 1900),
      cardImage: photo(WAVEX_PHOTOS.hero[1], 1100),
    },
    extra: {
      ...base.extra,
      meetingRooms: rooms.map((room, index) => ({
        ...room,
        images: WAVEX_PHOTOS.rooms
          .slice(index * 3, index * 3 + 3)
          .map((id) => photoValue(id)),
      })),
    },
  };
})();

// WorkHub previews with a bright, modern office photo set and blue-led corporate tone,
// distinct from the architectural Workscape and people-first Brixspace libraries.
const WORKHUB_PHOTOS = {
  hero: [
    "photo-1524758631624-e2822e304c36",
    "photo-1497366811353-6870744d04b2",
    "photo-1600508774634-4e11d34730e2",
  ],
  rooms: [
    "photo-1497366216548-37526070297c",
    "photo-1497366754035-f200968a6e72",
    "photo-1556761175-b413da4baf72",
    "photo-1568992687947-868a62a9f521",
    "photo-1521737711867-e3b97375f902",
    "photo-1552664730-d307ca884978",
    "photo-1517502884422-41eaead166d4",
    "photo-1551836022-d5d88e9218df",
    "photo-1556761175-4b46a572b786",
    "photo-1504384308090-c894fdcc538d",
    "photo-1542744173-8e7e53415bb0",
    "photo-1522071820081-009f0129c71c",
  ],
};
const WORKHUB_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const rooms = ((base.extra as any).meetingRooms || []) as any[];
  return {
    ...base,
    companyName: "Northline Rooms",
    title: "Curate your office space with Northline Rooms",
    subTitle: "Empowering professionals with innovative workspaces",
    cta: "Book a Room",
    heroImages: WORKHUB_PHOTOS.hero.map((id) => photo(id, 1900)),
    gallery: [...WORKHUB_PHOTOS.hero, ...WORKHUB_PHOTOS.rooms].map((id) =>
      photo(id, 1450),
    ),
    aboutImages: [
      WORKHUB_PHOTOS.hero[1],
      WORKHUB_PHOTOS.rooms[2],
      WORKHUB_PHOTOS.rooms[7],
    ].map((id) => photo(id, 1200)),
    aboutTitle: "About Northline Rooms",
    aboutPageStory:
      "Northline Rooms brings together flexible layouts, reliable technology and a calm welcome, so every meeting has the best chance of succeeding.",
    about: [
      "We believe great work starts with the right setting. Daylight, practical furniture and a team that prepares everything in advance make conversations easier.",
      "From a quick interview to a full-day workshop, each room can be arranged around the people in it and the outcome they need.",
    ],
    founders: [
      {
        name: "Maya Menon",
        role: "Founder & Space Director",
        bio: "Maya designs rooms that make collaboration feel effortless.",
        image: photoValue("photo-1494790108377-be9c29b29330", 900),
      },
      {
        name: "Arjun Rao",
        role: "Guest Experience Lead",
        bio: "Arjun makes sure every booking starts ready and runs smoothly.",
        image: photoValue("photo-1500648767791-00dcc994a43e", 900),
      },
    ],
    address: "18 Richmond Road, Bangalore 560025",
    settings: {
      ...base.settings,
      logoCarousel: {
        enabled: true,
        title: "Trusted by Leading Companies",
        logos: coPlaceDemoLogos,
      },
    },
    page: {
      ...base.page,
      heroHeading: "Work in Northline Rooms",
      heroSubHeading:
        "Meeting rooms for interviews, workshops, presentations and team decisions.",
      heroImage: photo(WORKHUB_PHOTOS.hero[0], 1900),
      cardImage: photo(WORKHUB_PHOTOS.hero[1], 1100),
    },
    extra: {
      ...base.extra,
      meetingRooms: rooms.map((room, index) => ({
        ...room,
        images: WORKHUB_PHOTOS.rooms
          .slice(index * 3, index * 3 + 3)
          .map((id) => photoValue(id)),
      })),
    },
  };
})();

// Brixspace uses a people-first, green-accented photo set that is separate from the
// architectural Workscape and warm Flowspace meeting-room libraries.
const BRIXSPACE_PHOTOS = {
  hero: [
    "photo-1521737711867-e3b97375f902",
    "photo-1552664730-d307ca884978",
    "photo-1522071820081-009f0129c71c",
  ],
  rooms: [
    "photo-1497366811353-6870744d04b2",
    "photo-1497366754035-f200968a6e72",
    "photo-1497366216548-37526070297c",
    "photo-1524758631624-e2822e304c36",
    "photo-1497215728101-856f4ea42174",
    "photo-1505409859467-3a796fd5798e",
    "photo-1517245386807-bb43f82c33c4",
    "photo-1556761175-b413da4baf72",
    "photo-1556761175-4b46a572b786",
    "photo-1556761175-5973dc0f32e7",
    "photo-1497366412874-3415097a27e7",
    "photo-1522202176988-66273c2fd55f",
    "photo-1524178232363-1fb2b075b655",
    "photo-1542744173-8e7e53415bb0",
    "photo-1551836022-d5d88e9218df",
    "photo-1568992687947-868a62a9f521",
    "photo-1600508774634-4e11d34730e2",
    "photo-1504384308090-c894fdcc538d",
    "photo-1552664730-d307ca884978",
    "photo-1521737711867-e3b97375f902",
    "photo-1517502884422-41eaead166d4",
    "photo-1524758631624-e2822e304c36",
    "photo-1497215842964-222b430dc094",
    "photo-1551836022-d5d88e9218df",
    "photo-1542744173-8e7e53415bb0",
  ],
};
const BRIXSPACE_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const rooms = ((base.extra as any).meetingRooms || []) as any[];
  const names = [
    "Focus Room",
    "Huddle Studio",
    "Strategy Suite",
    "Boardroom",
    "Training Loft",
  ];
  const descriptions = [
    "A calm two-to-four person room for interviews, one-to-ones and focused decisions.",
    "A bright team room with a screen and whiteboard for quick workshops and weekly syncs.",
    "A flexible collaboration suite for planning sessions, client reviews and project kick-offs.",
    "A polished boardroom with dependable video conferencing for important presentations.",
    "An adaptable studio for training days, facilitated workshops and larger team sessions.",
  ];
  return {
    ...base,
    companyName: "Brix Rooms",
    title: "Connect, Collaborate, Grow Together",
    subTitle:
      "Thoughtful meeting rooms, reliable technology and hospitality that helps every conversation move forward.",
    cta: "Book Space",
    heroImages: BRIXSPACE_PHOTOS.hero.map((id) => photo(id, 2000)),
    gallery: [...BRIXSPACE_PHOTOS.hero, ...BRIXSPACE_PHOTOS.rooms].map((id) =>
      photo(id, 1500),
    ),
    aboutImages: [
      BRIXSPACE_PHOTOS.hero[1],
      BRIXSPACE_PHOTOS.rooms[7],
      BRIXSPACE_PHOTOS.rooms[12],
    ].map((id) => photo(id, 1300)),
    aboutTitle: "A better room for work that matters",
    aboutPageStory:
      "Brix Rooms makes it easier for teams to gather, focus and make progress in spaces that feel considered from the moment they arrive.",
    about: [
      "We believe useful work starts with the right environment: calm, comfortable and ready before the first guest walks in.",
      "Our team combines flexible layouts, reliable technology and genuine hospitality so every meeting can stay focused on its purpose.",
    ],
    founders: [
      {
        name: "Anika Shah",
        role: "Founder & Space Director",
        bio: "Anika designs rooms around the way people actually meet, think and decide.",
        image: photoValue("photo-1494790108377-be9c29b29330", 900),
      },
      {
        name: "Rohan Mehta",
        role: "Guest Experience Lead",
        bio: "Rohan makes sure every room, screen and coffee is ready before the team arrives.",
        image: photoValue("photo-1500648767791-00dcc994a43e", 900),
      },
      {
        name: "Maya Iyer",
        role: "Community & Partnerships",
        bio: "Maya connects Brix Rooms with facilitators, local teams and growing businesses.",
        image: photoValue("photo-1534528741775-53994a69daeb", 900),
      },
    ],
    address: "42 Residency Road, Ashok Nagar, Bengaluru 560025",
    page: {
      ...base.page,
      heroHeading: "Meeting spaces built for momentum",
      heroSubHeading:
        "Choose a focused room, flexible studio or polished boardroom and make it yours for the hour.",
      heroImage: photo(BRIXSPACE_PHOTOS.hero[0], 1900),
      cardImage: photo(BRIXSPACE_PHOTOS.hero[1], 1100),
    },
    extra: {
      ...base.extra,
      meetingRooms: rooms
        .slice(0, 5)
        .map((room, index) => ({
          ...room,
          title: names[index],
          description: descriptions[index],
          price: ["650", "950", "1,400", "2,200", "3,200"][index],
          priceUnit: "hour",
          capacity: [4, 8, 12, 16, 30][index],
          images: BRIXSPACE_PHOTOS.rooms
            .slice(index * 5, index * 5 + 5)
            .map((id) => photoValue(id)),
        })),
    },
  };
})();

// Worpace uses a distinct, natural-light editorial photo direction rather than Commons' bento imagery.
const worpacePhoto = (id: string, width = 1600) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
const worpaceValue = (id: string, width = 1200) => ({
  url: worpacePhoto(id, width),
});
const WORPACE_PHOTOS = {
  hero: ["36631703", "7534224", "5825371"],
  spaces: [
    "26966416",
    "15465916",
    "18513001",
    "33393712",
    "1170412",
    "1181396",
    "31709069",
    "29284287",
    "1181345",
    "3760093",
    "2608517",
    "3184431",
  ],
};
const WORPACE_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.workspace;
  const items = (base.pageItems || []) as any[];
  return {
    ...base,
    companyName: "Northline Works",
    title: "CREATIVE WORKSPACE",
    subTitle:
      "Flexible desks, private offices and a useful community for people building what comes next.",
    cta: "Get Started",
    heroImages: WORPACE_PHOTOS.hero.map((id) => worpacePhoto(id, 1900)),
    gallery: [...WORPACE_PHOTOS.hero, ...WORPACE_PHOTOS.spaces].map((id) =>
      worpacePhoto(id, 1450),
    ),
    aboutImages: [
      WORPACE_PHOTOS.spaces[6],
      WORPACE_PHOTOS.spaces[2],
      WORPACE_PHOTOS.spaces[7],
    ].map((id) => worpacePhoto(id, 1200)),
    aboutTitle: "Where productivity meets comfort",
    aboutPageStory:
      "Northline Works brings focused desks, private rooms and an open community together under one carefully run roof.",
    founders: [
      {
        name: "Mira Shah",
        role: "Founder & Workplace Director",
        bio: "Mira shapes calm, useful spaces where independent people and growing teams can do their best work.",
        image: worpaceValue("3769021", 900),
      },
      {
        name: "Arjun Mehta",
        role: "Community Lead",
        bio: "Arjun connects members, hosts thoughtful events and makes every new arrival feel at home.",
        image: worpaceValue("2379004", 900),
      },
    ],
    address: "18 Residency Road, Ashok Nagar, Bengaluru 560025",
    page: {
      ...base.page,
      heroHeading: "Workspace options that fit you",
      heroSubHeading:
        "Choose a desk, office or team suite and shape it around the way you work.",
      heroImage: worpacePhoto(WORPACE_PHOTOS.hero[0], 1900),
      cardImage: worpacePhoto(WORPACE_PHOTOS.hero[1], 1100),
    },
    pageItems: items.map((item, index) => ({
      ...item,
      images: WORPACE_PHOTOS.spaces
        .slice(index * 2, index * 2 + 3)
        .map((id) => worpaceValue(id)),
    })),
  };
})();

// Qerja uses a crisp, people-first photo direction with brighter communal spaces and teal/yellow branding.
const qerjaPhoto = (id: string, width = 1600) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
const qerjaValue = (id: string, width = 1200) => ({
  url: qerjaPhoto(id, width),
});
const QERJA_PHOTOS = {
  hero: ["3182759", "3183190", "3182827"],
  spaces: [
    "3182812",
    "3184416",
    "3182811",
    "3182765",
    "3182826",
    "3182833",
    "3184287",
    "3205570",
    "3768904",
    "3861958",
    "4348404",
    "7654118",
  ],
};
const QERJA_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.workspace;
  const items = (base.pageItems || []) as any[];
  return {
    ...base,
    companyName: "Qerja",
    title: "We’re the Perfect Working Space for You",
    subTitle:
      "Thoughtfully designed workspaces, useful services and a community that helps every workday flow better.",
    cta: "Learn more",
    heroImages: QERJA_PHOTOS.hero.map((id) => qerjaPhoto(id, 1900)),
    gallery: [...QERJA_PHOTOS.hero, ...QERJA_PHOTOS.spaces].map((id) =>
      qerjaPhoto(id, 1450),
    ),
    aboutImages: [
      QERJA_PHOTOS.spaces[1],
      QERJA_PHOTOS.spaces[5],
      QERJA_PHOTOS.spaces[8],
    ].map((id) => qerjaPhoto(id, 1200)),
    aboutTitle: "We help businesses feel at home while they grow",
    aboutPageStory:
      "Qerja Collective combines practical workspaces, thoughtful hospitality and an active professional community in one bright, welcoming place.",
    about: [
      "We designed Qerja for people who want the freedom of flexible work without giving up the energy and support of a shared workplace.",
      "Every desk, room and service is shaped around useful workdays: comfortable, reliable and ready to change as your team changes.",
    ],
    founders: [
      {
        name: "Aanya Mehta",
        role: "Founder & Community Director",
        bio: "Aanya builds useful spaces and the connections that make them feel alive.",
        image: qerjaValue("6893942", 900),
      },
      {
        name: "Dev Malhotra",
        role: "Workspace Experience Lead",
        bio: "Dev makes sure every member and guest has what they need for a productive day.",
        image: qerjaValue("4348404", 900),
      },
      {
        name: "Maya Rao",
        role: "Partnerships Lead",
        bio: "Maya brings teams, local businesses and the wider creative community together.",
        image: qerjaValue("774909", 900),
      },
    ],
    address: "42 Residency Road, Ashok Nagar, Bengaluru 560025",
    page: {
      ...base.page,
      heroHeading: "Find Your Ideal Workspace",
      heroSubHeading:
        "Choose a flexible desk, private office or team suite and make the workday your own.",
      heroImage: qerjaPhoto(QERJA_PHOTOS.hero[0], 1900),
      cardImage: qerjaPhoto(QERJA_PHOTOS.hero[1], 1100),
    },
    pageItems: items.map((item, index) => ({
      ...item,
      images: QERJA_PHOTOS.spaces
        .slice(index * 2, index * 2 + 3)
        .map((id) => qerjaValue(id)),
    })),
  };
})();

// Cobox uses a bright, architectural photo direction with glass, daylight and
// open-plan work areas so its preview reads as a modern co-working brand.
const COBOX_PHOTOS = {
  hero: [
    "photo-1497366754035-f200968a6e72",
    "photo-1497366811353-6870744d04b2",
    "photo-1524758631624-e2822e304c36",
  ],
  spaces: [
    "photo-1521737711867-e3b97375f902",
    "photo-1522071820081-009f0129c71c",
    "photo-1497215728101-856f4ea42174",
    "photo-1531973576160-7125cd663d86",
    "photo-1556761175-b413da4baf72",
    "photo-1497366216548-37526070297c",
    "photo-1504384308090-c894fdcc538d",
    "photo-1542744173-8e7e53415bb0",
    "photo-1519389950473-47ba0277781c",
    "photo-1527192491265-7e15c55b1ed2",
    "photo-1497366858526-0766cadbe8fa",
    "photo-1517245386807-bb43f82c33c4",
  ],
  faces: [
    "photo-1494790108377-be9c29b29330",
    "photo-1500648767791-00dcc994a43e",
    "photo-1534528741775-53994a69daeb",
    "photo-1507003211169-0a1dd7228f2d",
  ],
};
const COBOX_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.workspace;
  const items = (base.pageItems || []) as any[];
  return {
    ...base,
    companyName: "Cobox",
    title: "Flexible co-working spaces tailored to your needs",
    subTitle:
      "Discover modern, inspiring and fully equipped workspaces designed to fuel creativity, collaboration and growth.",
    cta: "Book a trial visit",
    heroImages: COBOX_PHOTOS.hero.map((id) => photo(id, 1900)),
    gallery: [...COBOX_PHOTOS.hero, ...COBOX_PHOTOS.spaces].map((id) =>
      photo(id, 1450),
    ),
    aboutImages: [
      COBOX_PHOTOS.spaces[1],
      COBOX_PHOTOS.spaces[4],
      COBOX_PHOTOS.spaces[7],
    ].map((id) => photo(id, 1200)),
    aboutTitle: "A workspace built around the way you work",
    aboutPageStory:
      "Cobox brings bright, flexible workspaces and a genuinely useful community together under one roof.",
    about: [
      "Cobox began with a simple brief: make a workspace that feels as good as it works. Calm rooms, reliable technology and people who look out for each other.",
      "Today freelancers, startups and established teams share the same floors, with quiet zones, meeting rooms, a sunlit lounge and a kitchen that never runs out of good coffee.",
    ],
    founders: [
      {
        name: "Rhea Kapoor",
        role: "Founder & Community Director",
        bio: "Rhea builds spaces that make it easier to do good work and meet good people.",
        highlights: "Community and hospitality",
        image: photo(COBOX_PHOTOS.faces[0], 700),
      },
      {
        name: "Arjun Nair",
        role: "Head of Workspace Operations",
        bio: "Arjun makes sure every room, desk and service is ready before you are.",
        highlights: "Workspace operations",
        image: photo(COBOX_PHOTOS.faces[1], 700),
      },
      {
        name: "Neha Bhat",
        role: "Partnerships Lead",
        bio: "Neha connects members with the people and businesses that help them grow.",
        highlights: "Partnerships",
        image: photo(COBOX_PHOTOS.faces[2], 700),
      },
    ],
    address: "4th Floor, Riverside Plaza, MG Road, Bengaluru 560001",
    page: {
      ...base.page,
      name: "Co-working",
      slug: "co-working",
      heroHeading: "Workspace solutions built for your team",
      heroSubHeading:
        "Choose a flexible desk, private office or team suite and make the workday your own.",
      heroImage: photo(COBOX_PHOTOS.hero[0], 1900),
      cardImage: photo(COBOX_PHOTOS.hero[1], 1100),
    },
    pageItems: items.map((item, index) => ({
      ...item,
      images: COBOX_PHOTOS.spaces
        .slice(index * 2, index * 2 + 3)
        .map((id) => photoValue(id)),
    })),
  };
})();

// Cali Hostel has its own sun-washed, people-first photo library so it never
// repeats the room imagery or travel tone of Wayfarer, Travigo or Lodge.
const caliPhoto = (id: string, width = 1600) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
const caliValue = (id: string, width = 1200) => ({ url: caliPhoto(id, width) });
const CALI_HOSTEL_PHOTOS = {
  hero: ["4907181", "5158948", "7969104"],
  rooms: [
    "5137980",
    "7969098",
    "4907181",
    "7969104",
    "4907199",
    "4907207",
    "4907208",
    "4907229",
    "4907175",
    "5158948",
    "4907190",
    "4907236",
    "4907235",
    "4907429",
    "5158945",
    "7969106",
    "7969099",
    "4907179",
    "4907183",
    "4907617",
  ],
  life: [
    "5158948",
    "4907175",
    "4907179",
    "4907183",
    "4907617",
    "7969106",
    "7969099",
    "7969104",
    "4907207",
    "4907199",
    "4907181",
    "4907229",
  ],
};
const CALI_HOSTEL_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.hostel;
  const rooms = ((base.extra as any).dorms || []) as any[];
  const roomNames = [
    "Sunset Social Dorm",
    "The Quiet Six",
    "Women’s Garden Dorm",
    "Private Hideaway",
  ];
  const roomCopy = [
    "An airy mixed dorm with privacy curtains, reading lights and room for easy conversation before the day begins.",
    "Six calm bunks, generous lockers and a quieter position in the house for travellers who take sleep seriously.",
    "A light-filled women-only dorm beside the garden, with ensuite access and thoughtful personal storage.",
    "A warm private room for two with a queen bed, its own bathroom and all the energy of the hostel just downstairs.",
  ];
  return {
    ...base,
    companyName: "Marea House",
    title: "Come for the coast. Stay for the people.",
    subTitle:
      "Social rooms, deep sleep and good stories in the middle of everything.",
    cta: "Find Your Bed",
    heroImages: CALI_HOSTEL_PHOTOS.hero.map((id) => caliPhoto(id, 2000)),
    gallery: [...CALI_HOSTEL_PHOTOS.life, ...CALI_HOSTEL_PHOTOS.rooms].map(
      (id) => caliPhoto(id, 1500),
    ),
    aboutImages: [
      CALI_HOSTEL_PHOTOS.life[0],
      CALI_HOSTEL_PHOTOS.life[4],
      CALI_HOSTEL_PHOTOS.life[6],
    ].map((id) => caliPhoto(id, 1300)),
    address: "18 Palm Grove Road, Anjuna, Goa 403509",
    aboutTitle: "A house made for crossing paths",
    aboutPageStory:
      "Marea House began with a simple idea: travelling alone should never feel lonely. We turned a sun-washed old house into a relaxed base for people who want proper rest, honest local tips and new company when they want it.",
    about: [
      "Our rooms are designed for sleep first—solid bunks, privacy curtains, quiet corners and space for your things.",
      "Downstairs, the long table, garden and rooftop make it easy to meet without forcing the moment. Join in, head out, or take the afternoon for yourself.",
    ],
    founders: [
      {
        name: "Nina D'Souza",
        role: "Founder & Host",
        bio: "Nina built Marea as the hostel she always hoped to find on the road: warm, useful and full of local character.",
        image: caliValue("3763188", 900),
      },
      {
        name: "Kabir Menon",
        role: "House & Experience Lead",
        bio: "Kabir knows every beach bus, late-night food stop and sunrise route worth taking.",
        image: caliValue("2379004", 900),
      },
      {
        name: "Lena Costa",
        role: "Community Host",
        bio: "Lena runs the shared table, walking plans and the little rituals that turn arrivals into friendships.",
        image: caliValue("733872", 900),
      },
    ],
    page: {
      ...base.page,
      heroHeading: "Beds made for real rest",
      heroSubHeading:
        "Social dorms, quiet bunks and a private room—each with thoughtful details and no hotel stiffness.",
      heroImage: caliPhoto(CALI_HOSTEL_PHOTOS.rooms[0], 1900),
      cardImage: caliPhoto(CALI_HOSTEL_PHOTOS.rooms[4], 1200),
    },
    extra: {
      ...base.extra,
      // roomKind/genderPolicy/capacity/bedType/bathroom drive the listing chips (see
      // buildChips in serviceAdapter.ts) — set explicitly per room instead of inheriting
      // the base hostel's values, which belonged to differently-named rooms at these indexes
      // and produced chips that contradicted these rooms' own names and descriptions.
      dorms: rooms.slice(0, 4).map((room, index) => ({
        ...room,
        title: roomNames[index],
        description: roomCopy[index],
        price: ["850", "1,050", "1,150", "3,200"][index],
        priceUnit: "night",
        badge: index === 0 ? "Most social" : index === 2 ? "Women only" : "",
        images: CALI_HOSTEL_PHOTOS.rooms
          .slice(index * 5, index * 5 + 5)
          .map((id) => caliValue(id)),
        features: [
          "Privacy curtain",
          "Personal reading light",
          "Lockable storage",
          "Fast Wi-Fi",
          index === 3 ? "Private bathroom" : "Hot shared showers",
          "Fresh linen",
        ],
        roomKind: index === 3 ? "private" : "dorm",
        genderPolicy: index === 2 ? "female" : "mixed",
        capacity: [6, 6, 4, 2][index],
        bedType: index === 3 ? "queen" : "bunk",
        bathroom: index === 2 || index === 3 ? "ensuite" : "shared",
      })),
    },
  };
})();

// Orchard takes its visual cues from a calm residential editorial: generous interiors, warm
// neutrals and real shared spaces rather than party-hostel imagery.
const ORCHARD_PHOTOS = {
  hero: [
    "photo-1774186184495-dc059ef40c75",
    "photo-1657040899606-b22f17a6afd5",
    "photo-1632119289059-793dd347950f",
  ],
  rooms: [
    "photo-1727706572437-4fcda0cbd66f",
    "photo-1611892440504-42a792e24d32",
    "photo-1635247049915-dff57098ea0f",
    "photo-1630827807282-6be2a754361d",
    "photo-1632119289059-793dd347950f",
    "photo-1679939153964-2b9bd027f6e3",
  ],
  spaces: [
    "photo-1651407825801-eec2dcbd86bd",
    "photo-1615876234886-fd9a39fda97f",
    "photo-1579609702289-ecbad32c2cf6",
    "photo-1721614664523-5e0d3fc786d0",
    "photo-1516197067152-381321bc78e1",
    "photo-1764006195843-e6f9a5781500",
  ],
  neighbourhood: [
    "photo-1521335751419-603f61523713",
    "photo-1464198016405-33fd4527b89d",
    "photo-1539635278303-d4002c07eae3",
  ],
};

const ORCHARD_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.hostel;
  const rooms = ((base.extra as any).dorms || []) as any[];
  const roomNames = [
    "The Orchard Studio",
    "The Garden Room",
    "The Courtyard Twin",
    "The Resident Suite",
  ];
  const roomCopy = [
    "A light-filled studio with a calm palette, a proper desk and everything you need for a longer stay.",
    "A generous room overlooking the garden, with soft linens and a quiet corner for slow mornings.",
    "Two comfortable beds, thoughtful storage and an easy, social feel in the heart of the house.",
    "Our most spacious option, with a separate sitting area and the best light in the building.",
  ];
  return {
    ...base,
    companyName: "Orchard House",
    title: "Designed for distinction. Built for belonging.",
    subTitle:
      "Considered rooms, generous shared spaces and a neighbourhood that feels like yours from day one.",
    cta: "Schedule a Tour",
    heroImages: ORCHARD_PHOTOS.hero.map((id) => photo(id, 2000)),
    gallery: [
      ...ORCHARD_PHOTOS.spaces,
      ...ORCHARD_PHOTOS.rooms,
      ...ORCHARD_PHOTOS.neighbourhood,
    ].map((id) => photo(id, 1500)),
    aboutImages: [
      ORCHARD_PHOTOS.spaces[0],
      ORCHARD_PHOTOS.spaces[2],
      ORCHARD_PHOTOS.rooms[1],
    ].map((id) => photo(id, 1300)),
    address: "18 Orchard Lane, Indiranagar, Bengaluru 560038",
    aboutTitle: "A considered home in the middle of it all",
    aboutPageStory:
      "Orchard House began with a simple idea: a place to stay should feel as thoughtful as a place to live. We took a quiet lane-side building, gave it warm materials and honest finishes, and filled it with the spaces that make everyday life easier.",
    about: [
      "The rooms are calm, comfortable and full of practical details—good light, proper storage and beds made for real rest.",
      "Downstairs, the lounge, garden kitchen and rooftop give you room to work, cook, meet people or simply take an afternoon for yourself.",
    ],
    team: base.team.map((member) => {
      if (member.title === "Kabir") return { ...member, image: faceCrop("photo-1758525589507-1d64a20415ac") };
      if (member.title === "Anjali") return { ...member, image: faceCrop("photo-1573496799515-eebbb63814f2") };
      return member;
    }),
    testimonials: [
      ...base.testimonials,
      {
        name: "Meera K.",
        jobPosition: "Guest",
        rating: 4,
        image: "",
        testimony: "I had enough space to work during the day and usually ended up chatting with someone in the kitchen after dinner.",
      },
    ],
    founders: [
      {
        name: "Ananya Rao",
        role: "Founder & Host",
        bio: "Ananya designed Orchard around the things she always looked for in a long stay: quiet, light and a good kitchen.",
        highlights: "Local design · Slow mornings",
        image: faceCrop("photo-1573497019236-17f8177b81e8"),
      },
      {
        name: "Dev Menon",
        role: "House Manager",
        bio: "Dev knows every coffee stop, grocery run and shortcut in the neighbourhood, and is happy to share them.",
        highlights: "Neighbourhood guide · Always helpful",
        image: faceCrop("photo-1576558656222-ba66febe3dec"),
      },
    ],
    page: {
      ...base.page,
      heroHeading: "Rooms designed for real life",
      heroSubHeading:
        "Studios, twins and suites with warm interiors, practical storage and the same attention to detail throughout.",
      heroImage: photo(ORCHARD_PHOTOS.rooms[0], 1900),
      cardImage: photo(ORCHARD_PHOTOS.spaces[0], 1200),
    },
    extra: {
      ...base.extra,
      dorms: rooms.slice(0, 4).map((room, index) => ({
        ...room,
        title: roomNames[index],
        description: roomCopy[index],
        price: ["3,200", "3,800", "2,650", "5,400"][index],
        priceUnit: "night",
        badge: index === 3 ? "Most spacious" : index === 0 ? "Popular" : "",
        images: [0, 1, 2, 3].map((offset) =>
          photoValue(
            ORCHARD_PHOTOS.rooms[
              (index * 2 + offset) % ORCHARD_PHOTOS.rooms.length
            ],
            1200,
          ),
        ),
        features: [
          "Quality linen",
          "Fast Wi-Fi",
          "Personal storage",
          "Reading light",
          "Weekly housekeeping",
          index === 3 ? "Separate sitting area" : "Shared kitchen access",
        ],
        roomKind: index >= 2 ? "private" : "dorm",
        genderPolicy: "mixed",
        capacity: [1, 1, 2, 2][index],
        bedType: index === 2 ? "twin" : "queen",
        bathroom: index === 3 ? "ensuite" : "shared",
      })),
    },
  };
})();

const REALTY_PHOTOS = {
  hero: ["photo-1618221195710-dd6b41faaea6", "photo-1616486338812-3dadae4b4ace", "photo-1615529182904-14819c35db37", "photo-1618219908412-a29a1bb7b86e"],
  shared: [
    "photo-1764006195843-e6f9a5781500",
    "photo-1615873968403-89e068629265",
    "photo-1516197067152-381321bc78e1",
    "photo-1616046229478-9901c5536a45",
    "photo-1774280898104-d329acaae7b7",
    "photo-1618220179428-22790b461013",
    "photo-1556911220-bff31c812dba",
    "photo-1598928506311-c55ded91a20c",
    "photo-1493663284031-b7e3aefcae8e",
  ],
  sixBed: ["photo-1722247520369-7f1495e79245", "photo-1555854877-bab0e564b8d5", "photo-1718711621245-9c18514277cc"],
  fourBed: ["photo-1718711621245-9c18514277cc", "photo-1722247520369-7f1495e79245", "photo-1643867144950-a2af9f6d5dc8"],
  garden: ["photo-1615874959474-d609969a20ed", "photo-1618220179428-22790b461013", "photo-1643867144950-a2af9f6d5dc8"],
  corner: ["photo-1616594039964-ae9021a400a0", "photo-1586023492125-27b2c045efd7", "photo-1618219908412-a29a1bb7b86e"],
  loft: ["photo-1727706572437-4fcda0cbd66f", "photo-1773423391716-04e278b07b1b", "photo-1643867144950-a2af9f6d5dc8"],
  studio: ["photo-1617325247661-675ab4b64ae2", "photo-1635247049915-dff57098ea0f", "photo-1493663284031-b7e3aefcae8e"],
};

const REALTY_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.hostel;
  const room = (photos: string[], details: Record<string, unknown>) => ({
    enabled: true,
    priceUnit: "per night",
    images: photos.map((id) => photoValue(id, 1300)),
    ...details,
  });
  return {
    ...base,
    companyName: "Common House",
    title: "Find a room you'll look forward to coming back to",
    subTitle:
      "Shared dorms and private rooms in a bright, well-kept house. Come for a weekend or settle in for a month, with good company whenever you want it.",
    heroImages: REALTY_PHOTOS.hero.map((id) => photo(id, 1600)),
    gallery: [...REALTY_PHOTOS.shared, ...REALTY_PHOTOS.hero.slice(1)].map((id) => photo(id, 1300)),
    aboutImages: [REALTY_PHOTOS.shared[7], REALTY_PHOTOS.shared[0], REALTY_PHOTOS.shared[1]].map((id) => photo(id, 1500)),
    address: "14 Lake View Road, Indiranagar, Bengaluru 560038",
    aboutTitle: "A house that runs on good company",
    about: [
      "Common House is a hostel for people who like their own space and enjoy finding a full table downstairs.",
      "We keep the rooms calm, the kitchen stocked and the living room open late. Some guests stay two nights, others stay two months, and most of them leave with somebody's phone number.",
    ],
    aboutPageStory:
      "We took over a quiet corner building in 2018 with six beds and one long dining table. The table is still here. Around it we have added dorms, private rooms, a proper kitchen and a rooftop for slow evenings.",
    aboutPageTeamHeading: "Our team",
    page: {
      ...base.page,
      heroHeading: "Find your room",
      heroSubHeading: "Compare our dorms and private rooms, then send us your dates. We'll confirm availability and hold your bed.",
      heroImage: "",
      cardImage: photo(REALTY_PHOTOS.garden[0], 1200),
    },
    extra: {
      ...base.extra,
      dorms: [
        room(REALTY_PHOTOS.garden, { title: "The Garden Room", price: "₹2,400", badge: "Popular", roomKind: "private", bathroom: "ensuite", description: "A soft green double with plants on every shelf, a queen bed and its own bathroom. It faces the garden, so mornings are quiet.", features: ["Queen bed", "Desk", "Garden view", "Fast Wi-Fi"] }),
        room(REALTY_PHOTOS.sixBed, { title: "Six-bed Shared Dorm", price: "₹650", badge: "Best value", capacity: 6, roomKind: "dorm", bedType: "bunk", genderPolicy: "mixed", bathroom: "shared", description: "Bright bunks with fresh linen, a drawer each and good light from two sides. The easiest way to meet everyone in the house.", features: ["Locker", "Reading light", "Fast Wi-Fi"] }),
        room(REALTY_PHOTOS.corner, { title: "The Corner King", price: "₹3,600", roomKind: "private", bathroom: "ensuite", description: "Our largest room, with a king bed, full-length curtains and a sitting corner by the window.", features: ["King bed", "Balcony", "Desk", "Fast Wi-Fi"] }),
        room(REALTY_PHOTOS.fourBed, { title: "Four-bed Women's Dorm", price: "₹750", capacity: 4, roomKind: "dorm", bedType: "bunk", genderPolicy: "female", bathroom: "ensuite", description: "A calm room for four women with a reading chair, a shared bookshelf and a private bathroom.", features: ["Locker", "Reading light", "Reading corner", "Fast Wi-Fi"] }),
        room(REALTY_PHOTOS.loft, { title: "The Loft Twin", price: "₹2,100", capacity: 2, roomKind: "private", bedType: "single", bathroom: "shared", description: "Two beds under a timber ceiling, with a writing desk and a skylight. A good fit for friends travelling together.", features: ["Twin beds", "Desk", "Fast Wi-Fi"] }),
        room(REALTY_PHOTOS.studio, { title: "The Quiet Studio", price: "₹2,900", roomKind: "private", bathroom: "ensuite", description: "A pale, uncluttered studio at the back of the house for longer stays, with a low platform bed and room to work.", features: ["Queen bed", "Desk", "Weekly housekeeping", "Fast Wi-Fi"] }),
      ],
    },
  };
})();

const REALSTO_PHOTOS = {
  hero: ["photo-1600585154340-be6161a56a0c", "photo-1529156069898-49953e39b3ac", "photo-1517457373958-b7bdd4587205"],
  house: [
    "photo-1600566753086-00f18fb6b3ea",
    "photo-1600210492486-724fe5c67fb0",
    "photo-1522708323590-d24dbb6b0267",
    "photo-1600566753190-17f0baa2a6c3",
    "photo-1580587771525-78b9dba3b914",
    "photo-1568605114967-8130f3a36994",
    "photo-1523240795612-9a054b0db644",
    "photo-1600585154526-990dced4db0d",
    "photo-1564013799919-ab600027ffc6",
  ],
  about: ["photo-1600047509807-ba8f99d2cdde", "photo-1600596542815-ffad4c1539a9", "photo-1512917774080-9991f1c4c750"],
  queen: ["photo-1609766857041-ed402ea8069a", "photo-1600210492486-724fe5c67fb0", "photo-1522708323590-d24dbb6b0267"],
  timber: ["photo-1520277739336-7bf67edfa768", "photo-1555854877-bab0e564b8d5", "photo-1523240795612-9a054b0db644"],
  king: ["photo-1540518614846-7eded433c457", "photo-1631049307264-da0ec9d70304", "photo-1600566753086-00f18fb6b3ea"],
  city: ["photo-1555854877-bab0e564b8d5", "photo-1520277739336-7bf67edfa768", "photo-1600210492486-724fe5c67fb0"],
  twin: ["photo-1623625434462-e5e42318ae49", "photo-1522708323590-d24dbb6b0267", "photo-1600566753086-00f18fb6b3ea"],
  white: ["photo-1595526114035-0d45ed16cfbf", "photo-1600607687644-c7171b42498f", "photo-1522708323590-d24dbb6b0267"],
};

const REALSTO_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.hostel;
  const room = (photos: string[], details: Record<string, unknown>) => ({
    enabled: true,
    priceUnit: "per night",
    images: photos.map((id) => photoValue(id, 1300)),
    ...details,
  });
  return {
    ...base,
    companyName: "Duskline",
    title: "Your home base for the best week of the trip",
    openingHours: DEMO_BUSINESSES.menu.openingHours,
    subTitle: "Dorms and private rooms in a modern house with a garden, ten minutes from the old town.",
    heroImages: REALSTO_PHOTOS.hero.map((id) => photo(id, 1800)),
    gallery: REALSTO_PHOTOS.house.map((id) => photo(id, 1300)),
    aboutImages: REALSTO_PHOTOS.about.map((id) => photo(id, 1500)),
    address: "18 Assagao Road, Goa 403507",
    aboutTitle: "A modern house with an old habit of making friends",
    about: [
      "Duskline is a small hostel with big windows, a long garden and a kitchen that is rarely empty.",
      "We keep it to a handful of rooms so the house never feels crowded. There is space to work in the morning, a hammock for the afternoon and usually somebody lighting the grill by seven.",
    ],
    aboutPageStory:
      "Two friends took over a quiet house at the edge of town in 2019 and put six bunks in the front room. The bunks are still there. The house around them now has private rooms, a garden and a proper kitchen.",
    aboutPageMission: "To give travellers a comfortable bed, a fair price and an easy way to meet the people around them.",
    aboutPageValues: "Keep it clean. Keep it honest. Learn people's names. Leave the garden light on for whoever is coming home late.",
    aboutPageTeamHeading: "The people who run the house",
    page: {
      ...base.page,
      heroHeading: "Find your room at Duskline",
      heroSubHeading: "Compare our dorms and private rooms, then send us your dates. We'll confirm availability and hold your bed.",
      heroImage: "",
      cardImage: photo(REALSTO_PHOTOS.queen[0], 1200),
    },
    extra: {
      ...base.extra,
      dorms: [
        room(REALSTO_PHOTOS.queen, { title: "The Garden Queen", price: "₹2,600", badge: "Popular", roomKind: "private", bathroom: "ensuite", description: "A queen bed under tall windows, with a reading lamp on each side and its own bathroom. It looks out over the garden, so mornings are quiet.", features: ["Queen bed", "Garden view", "Desk", "Fast Wi-Fi"] }),
        room(REALSTO_PHOTOS.timber, { title: "The Timber Dorm", price: "₹750", badge: "Best value", capacity: 6, roomKind: "dorm", bedType: "bunk", genderPolicy: "mixed", bathroom: "shared", description: "Six solid timber bunks with curtains, a shelf and a reading light each. Dark, cool and easy to sleep in.", features: ["Privacy curtain", "Locker", "Reading light", "Fast Wi-Fi"] }),
        room(REALSTO_PHOTOS.king, { title: "The Sunset King", price: "₹3,400", roomKind: "private", bathroom: "ensuite", description: "Our largest room, with a king bed, a big west-facing window and room to spread out.", features: ["King bed", "Balcony", "Desk", "Fast Wi-Fi"] }),
        room(REALSTO_PHOTOS.city, { title: "The Women's Dorm", price: "₹850", capacity: 4, roomKind: "dorm", bedType: "bunk", genderPolicy: "female", bathroom: "ensuite", description: "A bright room for four women with a window seat, lockers and a private bathroom.", features: ["Locker", "Window seat", "Reading light", "Fast Wi-Fi"] }),
        room(REALSTO_PHOTOS.twin, { title: "The Friends Twin", price: "₹1,900", capacity: 2, roomKind: "private", bedType: "single", bathroom: "shared", description: "Two single beds and air conditioning, made for friends travelling together.", features: ["Twin beds", "Air conditioning", "Fast Wi-Fi"] }),
        room(REALSTO_PHOTOS.white, { title: "The White Room", price: "₹2,900", roomKind: "private", bathroom: "ensuite", description: "A pale, calm double at the back of the house, with a chair by the window and enough quiet to get work done.", features: ["Queen bed", "Desk", "Weekly housekeeping", "Fast Wi-Fi"] }),
      ],
    },
  };
})();

const HOUSEMARKET_PHOTOS = {
  hero: ["photo-1797675304803-d80f402e7275", "photo-1797675185074-b3973aa9f1c8", "photo-1657215223750-c4988d4a2635"],
  house: ["photo-1798664891500-96f4ceccecf6", "photo-1797677019067-2a393ebda6b0", "photo-1798733290418-639d73be78ea", "photo-1797675444906-576f68c85335", "photo-1798664890705-379e236ef928", "photo-1797675304878-47707e00f83c", "photo-1785899598657-3ac9ee405358", "photo-1797677018550-1fec34614db9", "photo-1548659979-53d6a343b767", "photo-1784223042072-69cd9e864860", "photo-1797676862903-5e9a14628f8f", "photo-1729536106107-7b346c448f53"],
  about: ["photo-1797675184797-d78867b4908f", "photo-1798664890602-ff9e773c9e8f", "photo-1797677019056-69c8ac09914e"],
  list: "photo-1797675304788-797d8fa878e2",
  ridge: ["photo-1621626806480-53591486f446", "photo-1797675304878-47707e00f83c", "photo-1797675305961-dc27d1d573a8"],
  log: ["photo-1798735411561-cade137e7ee6", "photo-1667064123490-ea4a2914d475", "photo-1798664891500-96f4ceccecf6"],
  aframe: ["photo-1653668427979-55fa1f214477", "photo-1758983065583-9cea714214f9", "photo-1797675444906-576f68c85335"],
  attic: ["photo-1664369210144-90e51ddbbc30", "photo-1740446568302-0eca27e820b5"],
  women: ["photo-1667064123490-ea4a2914d475", "photo-1797398155414-8045fa81250b", "photo-1797677019067-2a393ebda6b0"],
  pine: ["photo-1642187387172-3864b9468e52", "photo-1776791196126-64e3f768169a"],
  meadow: ["photo-1774627868171-0a08bcc8d9ca", "photo-1794413636758-dfc5cf8aa227", "photo-1797676862903-5e9a14628f8f"],
};

const HOUSEMARKET_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.hostel;
  const room = (photos: string[], details: Record<string, unknown>) => ({
    enabled: true,
    priceUnit: "per night",
    images: photos.map((id) => photoValue(id, 1300)),
    ...details,
  });
  return {
    ...base,
    companyName: "Larch House",
    title: "Wake up where the mountains begin",
    subTitle: "Bunks and private rooms in a timber lodge above Old Manali, with a fire in the lounge and trails from the door.",
    openingHours: DEMO_BUSINESSES.menu.openingHours,
    heroImages: HOUSEMARKET_PHOTOS.hero.map((id) => photo(id, 2000)),
    gallery: HOUSEMARKET_PHOTOS.house.map((id) => photo(id, 1300)),
    aboutImages: HOUSEMARKET_PHOTOS.about.map((id) => photo(id, 1500)),
    address: "Goshal Road, Old Manali 175131, Himachal Pradesh",
    aboutTitle: "A timber house that stays warm until the last guest is in",
    about: [
      "Larch House has seven rooms, one long table and a stove that is lit by four every afternoon. Come for the walking and stay for the evenings.",
      "We kept the house small on purpose. You will know most people's names by dinner, and there is always somebody who has just done the walk you are thinking about.",
    ],
    aboutPageStory:
      "The house was a fruit store until 2018. We kept the larch boards and the big windows, added bunks, hot showers and a proper kitchen, and opened the door that winter.",
    aboutPageMission: "To give people who love the mountains a warm bed, a good breakfast and honest advice about the weather.",
    aboutPageValues: "Keep the fire going. Share what we know. Buy from the village. Leave the path as we found it.",
    aboutPageTeamHeading: "The people who keep the fire going",
    partnerHeading: "Work with Larch House",
    partnerContent: "We work with mountain guides, drivers, growers and makers from the valley.\nIf you offer something our guests would love, tell us about it.",
    founders: base.founders.map((founder, index) => ({
      ...founder,
      ...[
        { bio: "Mira spent ten winters guiding in the Kullu valley before turning a fruit store into the house she always wanted to come back to.", highlights: "Ten winters as a trekking guide\nOpened Larch House in 2018" },
        { bio: "Jonas came for a two-week walk and never left. He looks after the stove, the trail board and the pancakes.", highlights: "Rebuilt the house by hand\nKnows every path in the valley" },
      ][index],
    })),
    team: base.team.map((person) => ({ ...person, description: person.description.replace("Bar and rooftop", "Kitchen and fire") })),
    testimonials: base.testimonials.map((review, index) => ({
      ...review,
      testimony:
        [
          "I came for two nights and stayed for six. Everyone ends up by the stove, and the dorm was spotless.",
          "Best value in the valley. Big lockers, proper reading lights and a long table where everybody eats together.",
          "The women's dorm was calm and safe, and the view from my bunk was worth the whole trip.",
          "Fast Wi-Fi, a quiet corner by the window and a walk before my first call. It ticks every box.",
        ][index] || review.testimony,
    })),
    page: {
      ...base.page,
      heroHeading: "Find the room that suits your trip",
      heroSubHeading: "Search by type, must-haves or budget. Send us your dates and we will hold your bed while we confirm.",
      heroImage: photo(HOUSEMARKET_PHOTOS.list, 2000),
      cardImage: photo(HOUSEMARKET_PHOTOS.ridge[0], 1200),
    },
    extra: {
      ...base.extra,
      dorms: [
        room(HOUSEMARKET_PHOTOS.ridge, { title: "The Ridge Room", price: "₹3,200", badge: "Popular", roomKind: "private", bathroom: "ensuite", description: "Our biggest room, with a queen bed, glass on two sides and a balcony that catches the first sun.", features: ["Mountain view", "Balcony", "Queen bed", "Wi-Fi"] }),
        room(HOUSEMARKET_PHOTOS.aframe, { title: "The A-Frame", price: "₹3,800", badge: "Top floor", popular: true, roomKind: "private", bathroom: "ensuite", description: "A king bed right under the roof beams. Quiet, warm and a little bit grand.", features: ["King bed", "Mountain view", "Desk", "Wi-Fi"] }),
        room(HOUSEMARKET_PHOTOS.log, { title: "The Log Dorm", price: "₹850", badge: "Best value", capacity: 6, roomKind: "dorm", bedType: "bunk", genderPolicy: "mixed", bathroom: "shared", description: "Six solid bunks, a big table and hooks for wet jackets. This is where most trips get planned.", features: ["Locker", "Reading light", "Big table", "Wi-Fi"] }),
        room(HOUSEMARKET_PHOTOS.women, { title: "The Larch Dorm", price: "₹950", capacity: 4, roomKind: "dorm", bedType: "bunk", genderPolicy: "female", bathroom: "ensuite", description: "Four bunks for women, with a tall window that frames the peak across the valley.", features: ["Mountain view", "Locker", "Reading light", "Wi-Fi"] }),
        room(HOUSEMARKET_PHOTOS.attic, { title: "The Attic Twin", price: "₹1,800", capacity: 2, roomKind: "private", bedType: "single", bathroom: "shared", description: "Two single beds under the slope of the roof, with patchwork covers and a soft lamp.", features: ["Twin beds", "Reading light", "Wi-Fi"] }),
        room(HOUSEMARKET_PHOTOS.pine, { title: "The Pine Double", price: "₹2,400", roomKind: "private", bathroom: "ensuite", description: "A snug double between two pine windows. Good in summer, even better in snow.", features: ["Queen bed", "Desk", "Wi-Fi"] }),
        room(HOUSEMARKET_PHOTOS.meadow, { title: "The Meadow Room", price: "₹2,100", roomKind: "private", bathroom: "shared", description: "White walls, a low bed and a corner window over the meadow. The calmest room in the house.", features: ["Mountain view", "Queen bed", "Wi-Fi"] }),
      ],
    },
  };
})();

const FLEX_PHOTOS = {
  hero: ["photo-1790213317822-af247272f213", "photo-1774803685883-6767138dd892", "photo-1798620550188-13baad2c3d02"],
  house: ["photo-1657978837873-5a6938c382ec", "photo-1771154136777-44bc715a3bba", "photo-1631249073981-35567d93a0d1", "photo-1766802981831-8baf453bb1ee", "photo-1797611881474-7612662602eb", "photo-1714974528693-f77f6fcc56af", "photo-1798620550188-13baad2c3d02", "photo-1758691737543-09a1b2b715fa", "photo-1754847567948-6edcc3e03544", "photo-1686100510540-4c29a46de6e9", "photo-1594125675297-a8dee22b0350", "photo-1765371512971-9d4da531d004"],
  about: ["photo-1771154136777-44bc715a3bba", "photo-1611095790444-1dfa35e37b52", "photo-1622675363311-3e1904dc1885"],
  nook: ["photo-1594125675297-a8dee22b0350", "photo-1798665241341-79c59826dd55", "photo-1754847567948-6edcc3e03544"],
  terrace: ["photo-1560264401-b76ed96f3134", "photo-1797611881474-7612662602eb", "photo-1631249073981-35567d93a0d1"],
  studio: ["photo-1709000724284-c38463263d59", "photo-1700241956197-0b13f96fd69e", "photo-1631249073981-35567d93a0d1"],
  orchard: ["photo-1687945727613-a4d06cc41024", "photo-1622675363311-3e1904dc1885", "photo-1754847567948-6edcc3e03544"],
  walnut: ["photo-1794415287131-2b8bbb5e06b5", "photo-1794415286919-b9178fea600f", "photo-1568992688065-536aad8a12f6"],
  panelled: ["photo-1649211612005-6f7728fecbd0", "photo-1774803685883-6767138dd892", "photo-1798620550188-13baad2c3d02"],
  hall: ["photo-1686100511314-7d4a52987f2f", "photo-1798273830140-6e9679388d39", "photo-1632835221568-8f6e715f7c54"],
};

const FLEX_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const room = (photos: string[], details: Record<string, unknown>) => ({
    enabled: true,
    priceUnit: "per hour",
    images: photos.map((id) => photoValue(id, 1300)),
    ...details,
  });
  return {
    ...base,
    companyName: "Alder & Row",
    title: "Great meetings start with the right room",
    subTitle: "Seven characterful rooms in a restored townhouse. Take one for an hour, or keep it for the day.",
    heroImages: FLEX_PHOTOS.hero.map((id) => photo(id, 2000)),
    gallery: FLEX_PHOTOS.house.map((id) => photo(id, 1300)),
    aboutImages: FLEX_PHOTOS.about.map((id) => photo(id, 1500)),
    address: "14 Lavelle Road, Bengaluru 560001",
    aboutTitle: "A townhouse made for good meetings",
    about: [
      "Alder & Row is a set of meeting rooms in an old townhouse near the park. Every room has its own colour, its own furniture and a proper door, so you can choose the one that suits the conversation you need to have.",
      "Book for an hour or take the whole day. We set the table, test the screen and put the kettle on before you arrive, then leave you to it.",
    ],
    aboutPageStory:
      "The house was a printing office for sixty years. We kept the timber floors and the tall windows, put in quiet air conditioning and good chairs, and opened the first three rooms in 2018.",
    aboutPageMission: "To give people a calm, well-kept place to meet, at a price that is easy to understand.",
    aboutPageValues: "Start on time. Keep the coffee hot. Fix small problems before anyone notices them.",
    aboutPageTeamHeading: "The people who look after the house",
    founders: base.founders.map((founder) => ({ ...founder, highlights: "12 years in consulting\nOpened Alder & Row in 2018" })),
    page: {
      ...base.page,
      heroHeading: "Meeting rooms at Alder & Row",
      heroSubHeading: "Tell us how many people are coming and when. We'll show the rooms that fit and confirm your booking the same day.",
      heroImage: "",
      cardImage: photo(FLEX_PHOTOS.orchard[0], 1200),
      inclusions: ["high-speed-internet", "tea-coffee", "receptionist", "it-support", "air-condition", "housekeeping", "car-bike-bus", "secure", "cafeteria", "events"],
    },
    extra: {
      ...base.extra,
      meetingRooms: [
        room(FLEX_PHOTOS.nook, { title: "The Printer's Nook", price: "₹550", capacity: 2, description: "A quiet corner room with two good chairs and a small table. People book it for interviews, coaching and the calls they would rather not take at a desk.", features: ["Wi-Fi", "Tea & coffee", "Natural light"] }),
        room(FLEX_PHOTOS.terrace, { title: "The Terrace Room", price: "₹750", capacity: 4, badge: "Popular", description: "Four chairs around a round table, with tall windows on two sides. It gets the best of the morning light.", features: ["Wi-Fi", "Tea & coffee", "Natural light", "Whiteboard"] }),
        room(FLEX_PHOTOS.studio, { title: "The Ochre Studio", price: "₹1,100", capacity: 8, description: "A warm, relaxed room for team days. The table seats eight and there is a whole wall to write on.", features: ["Wi-Fi", "Tea & coffee", "Whiteboard", "Projector"] }),
        room(FLEX_PHOTOS.orchard, { title: "The Orchard Room", price: "₹1,300", capacity: 10, badge: "New", description: "A long table beside a bright yellow wall, with room to walk about. A cheerful place to plan the next three months.", features: ["Wi-Fi", "Tea & coffee", "Video conferencing", "Whiteboard"] }),
        room(FLEX_PHOTOS.walnut, { title: "The Walnut Boardroom", price: "₹1,900", capacity: 14, description: "Our classic boardroom, with a walnut table, a camera that follows the speaker and lunch served in the room if you would like it.", features: ["Wi-Fi", "Tea & coffee", "Video conferencing", "Catering on request"] }),
        room(FLEX_PHOTOS.panelled, { title: "The Panelled Room", price: "₹2,600", capacity: 20, description: "Dark panelling, a chandelier and a table for twenty. Used for annual meetings, tastings and the occasional very good dinner.", features: ["Wi-Fi", "Tea & coffee", "Projector", "Catering on request"] }),
        room(FLEX_PHOTOS.hall, { title: "The Long Hall", price: "₹3,800", capacity: 40, description: "The full width of the house, with movable seating for talks, training and launches.", features: ["Wi-Fi", "Tea & coffee", "Projector", "Sound system", "Catering on request"] }),
      ],
    },
  };
})();

const SANTAI_PHOTOS = {
  hero: ["photo-1765371513492-264506c3ad09", "photo-1797611881478-a9173959a021", "photo-1764810815228-b7f9432eec5c"],
  house: ["photo-1797611586520-64c55b3dd1c9", "photo-1766330977451-de1b64b5e641", "photo-1512972972907-6d71529c5e92", "photo-1769738468486-3de85d2dc6b2", "photo-1685602730160-433a00abe668", "photo-1553487164-47dd19cf0a72", "photo-1770816307670-5c33373d8cfc", "photo-1644554331498-727654d97793", "photo-1797608750137-8f5d6cb5d5f9"],
  about: ["photo-1797605772651-278668c7aca8", "photo-1766330977451-de1b64b5e641", "photo-1584993809420-a2e3f7948e07"],
  pod: ["photo-1797611881478-a9173959a021", "photo-1797611881486-d0018c897d56", "photo-1797612457155-5e97c1d75726"],
  corner: ["photo-1765371514288-56aea621fbb1", "photo-1765371513492-264506c3ad09", "photo-1765371514743-45bd8e6c0a28"],
  lounge: ["photo-1786259533762-e3f3bdcfe45d", "photo-1758990274400-2db2c6260cb1", "photo-1759691554837-be93ac47760b"],
  timber: ["photo-1764810815228-b7f9432eec5c", "photo-1766802981801-4b4a9a1d8f1c", "photo-1765371512992-843e6a92d7e6"],
  green: ["photo-1638786246810-39870f0e77d9", "photo-1462826303086-329426d1aef5"],
  skyline: ["photo-1431540015161-0bf868a2d407", "photo-1745920770891-b46fc1799646"],
  workshop: ["photo-1772751541531-e084e8f56630", "photo-1553487164-47dd19cf0a72", "photo-1685602805987-043a1d78f28c"],
};

const SANTAI_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const room = (photos: string[], details: Record<string, unknown>) => ({
    enabled: true,
    priceUnit: "per hour",
    images: photos.map((id) => photoValue(id, 1300)),
    ...details,
  });
  return {
    ...base,
    companyName: "Mellow Rooms",
    title: "Mellow Rooms",
    subTitle: "Quiet meeting rooms by the hour",
    heroImages: SANTAI_PHOTOS.hero.map((id) => photo(id, 1300)),
    gallery: SANTAI_PHOTOS.house.map((id) => photo(id, 1300)),
    aboutImages: SANTAI_PHOTOS.about.map((id) => photo(id, 1700)),
    address: "7 Rest House Crescent, Bengaluru 560001",
    aboutTitle: "Meetings, without the rush",
    about: [
      "We opened Mellow Rooms because most meetings happen in places nobody would choose to sit in. Ours have daylight, soft floors, good chairs and doors that close properly. Come for an hour or stay until dinner.",
      "There are seven rooms on two floors, from a pod for two to a workshop for thirty. Each one is set before you arrive, and there is always someone downstairs if you need a hand.",
    ],
    aboutPageStory:
      "The building was a furniture workshop until 2016. We kept the timber, planted a tree in the middle of the ground floor and built the first three rooms around it.",
    aboutPageMission: "To give every conversation a calm place to happen, for a price you can see before you ask.",
    aboutPageValues: "Set the room early. Keep the noise out. Say yes to small requests.",
    aboutPageTeamHeading: "The people downstairs",
    founders: base.founders.map((founder) => ({ ...founder, highlights: "Ten years designing workplaces\nOpened Mellow Rooms in 2017" })),
    page: {
      ...base.page,
      heroHeading: "Seven quiet rooms",
      heroSubHeading: "Pick a size, look at the photos and send a request. We confirm the same working day.",
      heroImage: "",
      cardImage: photo(SANTAI_PHOTOS.timber[0], 1200),
      inclusions: ["high-speed-internet", "tea-coffee", "receptionist", "it-support", "air-condition", "housekeeping", "car-bike-bus", "secure"],
    },
    extra: {
      ...base.extra,
      meetingRooms: [
        room(SANTAI_PHOTOS.pod, { title: "The Pod", price: "₹450", capacity: 2, badge: "Popular", description: "A soundproof glass pod with two seats, made for interviews and long calls.", features: ["Wi-Fi", "Soundproof", "Power at the seat"] }),
        room(SANTAI_PHOTOS.corner, { title: "The Corner Table", price: "₹700", capacity: 4, description: "A round table, fresh flowers and a sliding timber door between you and everyone else.", features: ["Wi-Fi", "Tea & coffee", "Screen"] }),
        room(SANTAI_PHOTOS.lounge, { title: "The Lounge", price: "₹850", capacity: 6, description: "Armchairs instead of a table, for the talks that go better without one.", features: ["Wi-Fi", "Tea & coffee", "Natural light"] }),
        room(SANTAI_PHOTOS.timber, { title: "The Timber Room", price: "₹1,200", capacity: 8, badge: "New", description: "Warm wood on every wall, a long oval table and a screen that connects first time.", features: ["Wi-Fi", "Video conferencing", "Tea & coffee"] }),
        room(SANTAI_PHOTOS.green, { title: "The Green Room", price: "₹1,350", capacity: 10, description: "A farmhouse table behind frosted glass, with botanical prints for company.", features: ["Wi-Fi", "Whiteboard", "Catering on request"] }),
        room(SANTAI_PHOTOS.skyline, { title: "The Skyline Room", price: "₹2,400", capacity: 16, description: "Windows on three sides and a table for sixteen. Best booked for the late afternoon.", features: ["Wi-Fi", "Video conferencing", "Catering on request"] }),
        room(SANTAI_PHOTOS.workshop, { title: "The Workshop", price: "₹3,200", capacity: 30, description: "An open, pale room with stools and benches you can move wherever you like.", features: ["Wi-Fi", "Projector", "Movable seating"] }),
      ],
    },
  };
})();

const SPACE128_PHOTOS = {
  hero: ["photo-1571624436279-b272aff752b5", "photo-1765728614529-4749706523d9", "photo-1790213306585-0b1417e681a0"],
  house: ["photo-1586936893354-362ad6ae47ba", "photo-1543892607-04657ef3a279", "photo-1594235046256-90e5572fd5f9", "photo-1631247869033-a8b88c0be391", "photo-1771147372627-7fffe86cf00b", "photo-1776039230119-6e69e241512d", "photo-1623652554515-91c833e3080e", "photo-1625250564384-a46e5eb9d89c", "photo-1637665599155-abfcf9fc3f78"],
  about: ["photo-1553632168-eb4237620881", "photo-1564808868420-8aff5890528b"],
  booth: ["photo-1594235045856-a6315f0c4083", "photo-1594235046256-90e5572fd5f9"],
  studio: ["photo-1758711516684-e7a87556015e", "photo-1620325867502-221cfb5faa5f"],
  lounge: ["photo-1765728614529-4749706523d9", "photo-1625250564384-a46e5eb9d89c"],
  round: ["photo-1571624436279-b272aff752b5", "photo-1771147372634-976f022c0033", "photo-1771147372627-7fffe86cf00b"],
  black: ["photo-1794415287161-30edac5974c6", "photo-1656646424292-cf207f3f1749"],
  board: ["photo-1790213306585-0b1417e681a0", "photo-1582653291997-079a1c04e5a1", "photo-1740933084056-078fac872bff"],
  hall: ["photo-1766476210492-824c8a4b79b2", "photo-1777326587610-1ddcce610a5c"],
};

const SPACE128_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.meeting;
  const room = (photos: string[], details: Record<string, unknown>) => ({
    enabled: true,
    priceUnit: "per hour",
    images: photos.map((id) => photoValue(id, 1300)),
    ...details,
  });
  return {
    ...base,
    companyName: "Square One",
    title: "Meet, decide and get on with your day",
    subTitle:
      "has seven meeting rooms in the middle of the city. Take a booth for one call or the whole hall for a launch. Every room is set, tested and ready ten minutes before you are.",
    heroImages: SPACE128_PHOTOS.hero.map((id) => photo(id, 2000)),
    gallery: SPACE128_PHOTOS.house.map((id) => photo(id, 1300)),
    aboutImages: SPACE128_PHOTOS.about.map((id) => photo(id, 1700)),
    address: "128 Residency Road, Bengaluru 560025",
    aboutTitle: "A plain idea, done properly",
    about: [
      "Square One began with a simple complaint: too many meetings lose their first fifteen minutes to cables, missing chairs and closed doors. So we built rooms where none of that happens.",
      "There are seven rooms on two floors. The tables are the right size, the screens connect first time, and the person at the desk knows your name and how you take your coffee.",
    ],
    aboutPageStory:
      "We opened in 2019 on the ground floor of an old print works, with two rooms and one kettle. The rest of the building followed, a room at a time.",
    aboutPageMission: "To give every team a room that works from the first minute, at a price they can see before they book.",
    aboutPageValues: "Test it before the guest does. Say the price out loud. Tidy up as if we were next in.",
    aboutPageTeamHeading: "The people at the desk",
    founders: base.founders.map((founder) => ({ ...founder, highlights: "Fourteen years running events\nOpened Square One in 2019" })),
    page: {
      ...base.page,
      heroHeading: "Seven rooms, one building",
      heroSubHeading: "Choose by size, compare the details and send a request. You will have an answer the same day.",
      heroImage: "",
      cardImage: photo(SPACE128_PHOTOS.round[0], 1200),
      inclusions: ["high-speed-internet", "tea-coffee", "receptionist", "it-support", "air-condition", "housekeeping", "car-bike-bus", "secure"],
    },
    extra: {
      ...base.extra,
      meetingRooms: [
        room(SPACE128_PHOTOS.round, { title: "The Orange Room", price: "₹1,200", capacity: 8, badge: "Popular", description: "Our best-known room, with a big round table and eight chairs you will not want to leave.", features: ["Wi-Fi", "Video conferencing", "Tea & coffee"] }),
        room(SPACE128_PHOTOS.booth, { title: "The Booth", price: "₹400", capacity: 2, description: "A glass box for two. Close the door and the office outside goes quiet.", features: ["Wi-Fi", "Soundproof", "Power at the seat"] }),
        room(SPACE128_PHOTOS.studio, { title: "The Studio", price: "₹900", capacity: 6, description: "Bright and informal, with pens, paper and a wall to stick things on.", features: ["Wi-Fi", "Whiteboard", "Tea & coffee"] }),
        room(SPACE128_PHOTOS.lounge, { title: "The Lounge", price: "₹750", capacity: 4, badge: "New", description: "Sofas, low tables and tall windows, for a talk that should not feel like a meeting.", features: ["Wi-Fi", "Natural light", "Tea & coffee"] }),
        room(SPACE128_PHOTOS.black, { title: "The Black Table", price: "₹1,600", capacity: 10, description: "A serious table for serious conversations, with a door that locks.", features: ["Wi-Fi", "Screen", "Catering on request"] }),
        room(SPACE128_PHOTOS.board, { title: "The Boardroom", price: "₹2,400", capacity: 16, description: "Leather chairs, a long walnut table and a camera that follows whoever is speaking.", features: ["Wi-Fi", "Video conferencing", "Catering on request"] }),
        room(SPACE128_PHOTOS.hall, { title: "The Hall", price: "₹4,500", capacity: 60, description: "A high timber ceiling and room for sixty. Made for training days, talks and launches.", features: ["Wi-Fi", "Projector", "Sound system"] }),
      ],
    },
  };
})();

const AROMATICA_PHOTOS = {
  hero: [
    "photo-1528605248644-14dd04022da1",
    "photo-1447933601403-0c6688de566e",
    "photo-1501339847302-ac426a4a7cbb",
  ],
  roast: [
    "photo-1511081692775-05d0f180a065",
    "photo-1461988091159-192b6df7054f",
    "photo-1495474472287-4d71bcdd2085",
  ],
  drinks: [
    "photo-1512568400610-62da28bc8a13",
    "photo-1498804103079-a6351b050096",
    "photo-1509042239860-f550ce710b93",
    "photo-1517701604599-bb29b565090c",
  ],
  cafe: [
    "photo-1459755486867-b55449bb39ff",
    "photo-1554118811-1e0d58224f24",
    "photo-1521017432531-fbd92d768814",
    "photo-1511537190424-bbbab87ac5eb",
  ],
};

const AROMATICA_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.menu;
  const items = [
    {
      category: "Espresso bar",
      name: "Honey Cortado",
      price: "₹240",
      description:
        "Double espresso, warm textured milk and a touch of wildflower honey.",
      image: AROMATICA_PHOTOS.drinks[0],
      badge: "House favourite",
    },
    {
      category: "Espresso bar",
      name: "Orange Blossom Latte",
      price: "₹280",
      description:
        "Silky milk, house espresso and fragrant orange blossom syrup.",
      image: AROMATICA_PHOTOS.drinks[1],
      badge: "Seasonal",
    },
    {
      category: "Slow coffee",
      name: "Ethiopia Guji Pour",
      price: "₹320",
      description:
        "A floral single origin with notes of peach, bergamot and cocoa nib.",
      image: AROMATICA_PHOTOS.drinks[2],
      badge: "Single origin",
    },
    {
      category: "Slow coffee",
      name: "Roastery Cold Brew",
      price: "₹260",
      description:
        "Eighteen-hour cold brew, bright and clean with a chocolate finish.",
      image: AROMATICA_PHOTOS.drinks[3],
      badge: "All day",
    },
    {
      category: "Roasted beans",
      name: "Morning Ritual Blend",
      price: "₹720",
      description:
        "Caramel, roasted almond and orange zest. Balanced for espresso or moka pot.",
      image: AROMATICA_PHOTOS.roast[0],
      badge: "250 g",
    },
    {
      category: "Roasted beans",
      name: "Monsoon Estate",
      price: "₹780",
      description:
        "A rich Indian single estate coffee with spice, cacao and a round body.",
      image: AROMATICA_PHOTOS.roast[1],
      badge: "250 g",
    },
    {
      category: "Roasted beans",
      name: "Sunday Filter",
      price: "₹690",
      description:
        "Soft stone fruit, panela sweetness and a tea-like finish for filter brewing.",
      image: AROMATICA_PHOTOS.roast[2],
      badge: "250 g",
    },
  ];
  const toMenuItem = (item: any, index: number) => ({
    ...item,
    enabled: true,
    dietary: "vegan",
    spiceLevel: 0,
    popular: index < 2,
    featured: index < 4,
    priceUnit: "",
    images: [
      item.image,
      AROMATICA_PHOTOS.cafe[index % AROMATICA_PHOTOS.cafe.length],
    ].map((id) => photoValue(id)),
    image: photo(item.image, 1200),
  });
  return {
    ...base,
    companyName: "Emberline Coffee Roasters",
    title: "Coffee, transformed by fire and patience",
    subTitle:
      "Traceable beans, small-batch roasting and an open coffee bar in the heart of Bengaluru.",
    heroImages: AROMATICA_PHOTOS.hero.map((id) => photo(id, 1900)),
    gallery: [
      ...AROMATICA_PHOTOS.cafe,
      ...AROMATICA_PHOTOS.roast,
      ...AROMATICA_PHOTOS.drinks,
      ...AROMATICA_PHOTOS.hero,
    ].map((id) => photo(id, 1300)),
    aboutImages: [
      AROMATICA_PHOTOS.roast[0],
      AROMATICA_PHOTOS.cafe[0],
      AROMATICA_PHOTOS.cafe[3],
    ].map((id) => photo(id, 1200)),
    aboutTitle: "A roastery built around flavour",
    aboutPageStory:
      "Emberline began with a sample roaster, a borrowed table and weekly cuppings for friends. We now roast every batch in view of the café, still guided by taste rather than volume.",
    aboutPageMission:
      "To make exceptional, traceable coffee approachable — from the farmer who grew it to the guest drinking it.",
    aboutPageValues:
      "Buy thoughtfully. Roast transparently. Brew precisely. Welcome generously.",
    partnerHeading: "Build a better coffee programme",
    partnerContent:
      "We supply offices, restaurants and independent cafés with freshly roasted coffee, training and practical equipment support.",
    address: "18 Museum Road, Ashok Nagar, Bengaluru 560025",
    page: {
      ...base.page,
      heroHeading: "Coffee roasted for clarity",
      heroSubHeading:
        "Espresso, slow coffee and fresh retail beans — each selected and roasted in small batches.",
      heroImage: photo(AROMATICA_PHOTOS.hero[1], 1900),
      cardImage: photo(AROMATICA_PHOTOS.drinks[0], 1100),
    },
    extra: {
      ...base.extra,
      menuItems: items.map(toMenuItem),
    },
  };
})();

const RESTOBAR_DEMO_BUSINESS: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.menu;
  const hero = [
    "photo-1517248135467-4c7edcad34c4",
    "photo-1528605248644-14dd04022da1",
    "photo-1504674900247-0877df9cc836",
    "photo-1551024506-0bccd828d307",
  ];
  const room = [
    "photo-1552566626-52f8b828add9",
    "photo-1514933651103-005eec06c04b",
    "photo-1515003197210-e0cd71810b5f",
  ];
  const menu = [
    ["Starters", "Burrata & tomatoes", "$13", "Ripe tomatoes, basil oil and a slice of toasted sourdough.", "photo-1547592180-85f173990554"],
    ["Starters", "Roasted squash salad", "$11", "Roasted squash, greens and toasted seeds with lemon dressing.", "photo-1512621776951-a57141f2eefd"],
    ["Starters", "Soup of the day", "$9", "Ask the kitchen what is simmering today. Served with bread.", "photo-1547592166-23ac45744acd"],
    ["Mains", "Wild mushroom pasta", "$19", "Fresh pasta tossed with mushrooms, thyme and parmesan.", "photo-1473093295043-cdd812d0e601"],
    ["Mains", "Grilled market fish", "$24", "Market fish with seasonal greens and herb butter.", "photo-1519708227418-c8fd9a32b7a2"],
    ["Mains", "Roast vegetable bowl", "$16", "Roasted vegetables with grains, herbs and a bright tahini dressing.", "photo-1504674900247-0877df9cc836"],
    ["Desserts", "Chocolate tart", "$9", "Dark chocolate, crisp pastry and a spoonful of cream.", "photo-1551024506-0bccd828d307"],
    ["Desserts", "Vanilla panna cotta", "$8", "Vanilla cream set softly, topped with seasonal fruit.", "photo-1488477181946-6428a0291777"],
    ["Drinks", "Citrus spritz", "$8", "Orange, lemon and soda served over ice.", "photo-1544145945-f90425340c7e"],
    ["Drinks", "Flat white", "$5", "A double espresso with silky steamed milk.", "photo-1509042239860-f550ce710b93"],
  ];
  return {
    ...base,
    companyName: "Restobar",
    title: "Seasonal cooking, shared around the table.",
    subTitle: "An all-day café and bistro for plates worth passing around, a good drink, and time with friends.",
    cta: "See our menu",
    heroImages: hero.map((id) => photo(id, 1920)),
    gallery: [...room.map((id) => photo(id, 1300)), cafePhoto, ...hero.map((id) => photo(id, 1300))],
    aboutImages: [room[0], room[2]].map((id) => photo(id, 1200)),
    aboutTitle: "A neighborhood table",
    aboutPageStory: "Restobar began with a simple idea: a neighborhood café should make it easy to slow down and share a good meal.",
    aboutPageMission: "We build our menus around the season and keep a table ready for everyday celebrations.",
    about: [
      "Our café serves breakfast, lunch and dinner with a menu that changes with the seasons.",
      "Come in for a quick bite, settle into a booth for dinner, or order something sweet to share.",
    ],
    address: "12 Museum Road, Bengaluru 560001",
    page: {
      ...base.page,
      homeCardHeading: "Restobar menu",
      homeCardSubText: "Seasonal plates, house desserts and drinks.",
      heroHeading: "From the Restobar kitchen",
      heroSubHeading: "Something to start, a plate to share, and a good reason to stay for dessert.",
      heroImage: photo(hero[2], 1800),
      cardImage: photo(room[2], 1100),
    },
    extra: {
      ...base.extra,
      menuItems: menu.map(([category, name, price, description, image]) => ({
        category, name, price, description, image: photoValue(image), enabled: true,
      })),
    },
  };
})();

const italianoDemo: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.menu;
  const room = "photo-1517248135467-4c7edcad34c4";
  const pasta = "photo-1473093295043-cdd812d0e601";
  const table = "photo-1528605248644-14dd04022da1";
  const pizza = "photo-1574071318508-1cdbab80d002";
  const coffee = "photo-1509042239860-f550ce710b93";
  const dessert = "photo-1488477181946-6428a0291777";
  const menu = [
    ["From the kitchen", "Tagliatelle ai funghi", "$18", "Ribbon pasta, roasted mushrooms, thyme and parmesan.", pasta],
    ["From the kitchen", "Margherita", "$15", "Tomato, mozzarella and basil on a blistered crust.", pizza],
    ["From the kitchen", "Tomato & burrata", "$12", "Creamy burrata, ripe tomatoes, and grilled bread.", "photo-1547592180-85f173990554"],
    ["Dolci", "Vanilla panna cotta", "$8", "Soft vanilla cream with seasonal fruit.", dessert],
    ["Coffee", "Cappuccino", "$5", "Espresso topped with steamed milk and foam.", coffee],
  ];
  return {
    ...base,
    companyName: "Italiano",
    title: "Italiano Ristorante",
    subTitle: "Fresh pasta, good coffee, and a warm welcome at our Italian table.",
    cta: "Learn more",
    heroImages: [room, pasta, table].map((id) => photo(id, 1920)),
    gallery: [pasta, pizza, room, table, coffee, dessert].map((id) => photo(id, 1200)),
    aboutImages: [table, pasta, room].map((id) => photo(id, 1300)),
    aboutTitle: "Our story",
    aboutPageStory: "Italiano began with a family table and recipes passed from one kitchen to the next.",
    aboutPageMission: "We roll our pasta by hand and build our menu around what is in season.",
    aboutPageValues: "Come for a quick espresso or make an evening of it. There is always room at our table.",
    about: ["A neighborhood café and dining room serving the Italian dishes we grew up with."],
    team: base.team.map((member) => member.title === "Rhea" ? { ...member, image: italianoBarista } : member),
    founders: [
      { name: "Elena Rossi", role: "Head chef", bio: "Elena brings the pasta and sauces she learned to make at home to the Italiano kitchen.", highlights: "", image: faceCrop("photo-1573497019236-17f8177b81e8") },
    ],
    testimonials: [
      { name: "Sofia M.", jobPosition: "Guest", rating: 5, image: "", testimony: "We shared the mushroom pasta and stayed for another coffee. It felt like an evening at a friend's table." },
      { name: "Daniel P.", jobPosition: "Guest", rating: 5, image: "", testimony: "The pizza came out crisp and hot, and the team made room for us on a busy evening." },
      { name: "Maya R.", jobPosition: "Guest", rating: 4, image: "", testimony: "We stopped in for lunch and shared the burrata. The tomatoes were excellent, and the staff gave us time to enjoy the meal." },
      { name: "Nina S.", jobPosition: "Guest", rating: 5, image: "", testimony: "The hand-cut tagliatelle was my favorite. I’d come back just for that and an espresso." },
      { name: "Luca B.", jobPosition: "Guest", rating: 5, image: "", testimony: "We brought friends for dinner, and there was something for everyone. The panna cotta was the first plate we finished." },
      { name: "Asha K.", jobPosition: "Guest", rating: 4, image: "", testimony: "It was lively on Saturday, but our server was attentive and the Margherita was worth the wait." },
    ],
    address: "12 Museum Road, Bengaluru 560001",
    page: {
      ...base.page,
      homeCardHeading: "Italiano menu",
      homeCardSubText: "Fresh pasta, pizza, coffee and dolci.",
      heroHeading: "Our menu",
      heroSubHeading: "Explore the dishes and drinks served at Italiano.",
      heroImage: photo(pasta, 1800),
      cardImage: photo(pizza, 1100),
    },
    extra: {
      ...base.extra,
      menuItems: menu.map(([category, name, price, description, image]) => ({
        category, name, price, description, image: photoValue(image), enabled: true,
      })),
    },
  };
})();

const tinyHomeDemo: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.coLiving;
  const interior = photo("photo-1628394029749-ea3dcce4caa6", 1800);
  const nook = photo("photo-1543806053-7f9ac02e6631", 1050);
  const cabin = photo("photo-1510798831971-661eb04b3739", 1500);
  const kitchen = photo("photo-1586753701871-07e025659129", 1350);
  const patio = photo("photo-1600607687939-ce8a6c25118c", 1100);
  const woodland = photo("photo-1503278501277-e50457741130", 1100);
  const cafe = photo("photo-1501339847302-ac426a4a7cbb", 1100);
  const outdoors = photo("photo-1440492248262-6895f9da82fc", 1100);
  return {
    ...base,
    companyName: "Tiny Home",
    title: "A little closer to nature",
    subTitle: "Leave the city behind for a furnished cabin, slow mornings, and trails just beyond the door.",
    cta: "Book a stay",
    heroImages: [interior, cabin, kitchen],
    gallery: [patio, nook, kitchen, cabin, woodland, cafe, outdoors],
    aboutImages: [nook, cabin, interior],
    aboutTitle: "A small home with room to slow down.",
    aboutPageStory: "We set up these small cabins for people who want more time outdoors and a comfortable place to come back to.",
    aboutPageMission: "Give guests an easy place to settle in, cook for themselves, and explore the area at their own pace.",
    aboutPageValues: "Simple spaces, quiet evenings, and a warm welcome.",
    about: [
      "Make coffee in your own kitchen, read on the porch, or take a walk before breakfast. Each cabin has what you need for a few nights or a longer stay.",
      "The cabins share an outdoor gathering area, with room for both company and quiet.",
    ],
    testimonials: [
      { name: "Maya Chen", jobPosition: "Weekend guest", rating: 5, image: "", testimony: "We spent most mornings on the porch and had everything we needed to cook dinner after a day outside." },
      { name: "Leo Martin", jobPosition: "Long-stay guest", rating: 5, image: "", testimony: "A quiet cabin with a comfortable bed and a good spot to work when I needed it." },
      { name: "Sofia Patel", jobPosition: "Weekend guest", rating: 4, image: "", testimony: "The kitchen had everything we needed, and we could walk straight to the trails after breakfast." },
    ],
    address: "Main Street, Catskill, NY 12414",
    inclusions: ["fast-internet", "housekeeping"],
    partnerHeading: "Partner with Tiny Home",
    partnerContent: "Tell us about your retreat, relocation, or extended-stay plans.",
    page: {
      ...base.page,
      homeCardHeading: "Cabin stays",
      homeCardSubText: "Furnished cabins with private kitchens and outdoor space.",
      heroHeading: "Explore our tiny homes",
      heroSubHeading: "Choose a cabin that suits the way you want to stay.",
      heroImage: cabin,
      cardImage: interior,
      inclusions: ["fast-internet", "housekeeping"],
    },
    extra: {
      ...base.extra,
      coLivingRooms: [
        { title: "Woodland Cabin", price: "$125", priceUnit: "per night", description: "A furnished hideaway for two with a private kitchenette, a reading nook, and a covered porch.", images: [interior, nook, patio].map((url) => ({ url })), occupancy: "double", bathroom: "ensuite", furnished: true, featured: true, enabled: true, features: ["Private kitchenette", "Covered porch", "Reading nook", "Wi-Fi"] },
        { title: "Meadow Cabin", price: "$145", priceUnit: "per night", description: "A cabin with a full kitchen and an outdoor table for long lunches.", images: [cabin, kitchen].map((url) => ({ url })), occupancy: "double", bathroom: "ensuite", furnished: true, enabled: true, features: ["Full kitchen", "Outdoor dining", "Wi-Fi"] },
      ],
    },
    settings: {
      ...base.settings,
      stayPolicy: { checkInTime: "15:00", checkOutTime: "11:00", houseRules: ["Quiet hours after 10 PM", "No smoking indoors"] },
      tourBooking: { enabled: false },
    },
  };
})();

const cabinDemo: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.coLiving;
  const cdn = "https://cdn.prod.website-files.com/66fef51bb2a32743f5bfff90/";
  const cmsCdn = "https://cdn.prod.website-files.com/66fef51bb2a32743f5bfff97/";
  const ref = (file: string) => cdn + file;
  const cmsRef = (file: string) => cmsCdn + file;
  // Reference photographs — the Bg-Row/Bg-third/Work_bg/Blog_bg/Insta-bg assets
  // are near-white layout masks and must not be used as card imagery.
  const exterior = ref("66fef51bb2a32743f5bfffe9_clay-banks-UEhjiKh63Ek-unsplash.jpg");
  const discovery1 = ref("66fef51bb2a32743f5c00045_clay-banks-Kdmx7BVKfBI-unsplash.jpg");
  const discovery2 = ref("66fef51bb2a32743f5c00049_clay-banks-haJdK-oucKg-unsplash.jpg");
  const discovery3 = ref("66fef51bb2a32743f5c00044_clay-banks-su9IJ9K_f2I-unsplash.jpg");
  const amenity1 = ref("66fef51bb2a32743f5c0004c_clay-banks-D-KyoOIZtmM-unsplash.jpg");
  const amenity2 = ref("66fef51bb2a32743f5c000d0_clay-banks-KjkZqlBayFc-unsplash.jpg");
  const amenity3 = ref("66fef51bb2a32743f5c00096_clay-banks-6LSKem6Fkt4-unsplash.jpg");
  const cabin1 = cmsRef("66fef51bb2a32743f5c00015_3d-rendering-wooden-house%20(1).jpg");
  const cabin2 = cmsRef("66fef51bb2a32743f5c00014_3d-rendering-wooden-house%20(2).jpg");
  const cabin3 = cmsRef("66fef51bb2a32743f5bfff9a_3d-rendering-wooden-house%20(3).jpg");
  const slider1 = ref("66fef51bb2a32743f5c000d4_Slider_1.jpg");
  const slider2 = ref("66fef51bb2a32743f5c000da_Slider_2.jpg");
  const insta1 = ref("66fef51bb2a32743f5c000a6_Insta-1.jpg");
  const insta2 = ref("66fef51bb2a32743f5c000a7_Insta-2.jpg");
  const insta3 = ref("66fef51bb2a32743f5c000a5_Insta-3.jpg");
  const rooms = [
    { title: "Woodland Studio", price: "$1,250", priceUnit: "per month", description: "A furnished studio for independent living, with a private kitchenette and a quiet view of the trees.", images: [cabin1, discovery1, exterior].map((url) => ({ url })), occupancy: "single", bathroom: "ensuite", furnished: true, featured: true, enabled: true, features: ["Private kitchenette", "Wi-Fi", "Ensuite bathroom", "Garden access"] },
    { title: "Garden Room", price: "$950", priceUnit: "per month", description: "Your own peaceful room, with a shared kitchen, welcoming common spaces, and a garden to enjoy.", images: [discovery2, discovery3, amenity2].map((url) => ({ url })), occupancy: "single", bathroom: "shared", furnished: true, enabled: true, features: ["Furnished room", "Shared kitchen", "Housekeeping", "Wi-Fi"] },
    { title: "Forest Cabin", price: "$1,650", priceUnit: "per month", description: "A home for two with a private kitchen, a covered porch, and access to our community spaces.", images: [amenity1, amenity3, cabin2].map((url) => ({ url })), occupancy: "double", bathroom: "ensuite", furnished: true, enabled: true, features: ["Private kitchen", "Covered porch", "Wi-Fi", "Community spaces"] },
  ];
  return {
    ...base,
    companyName: "Cabin",
    title: "Escape",
    subTitle: "Find your place among the trees. Furnished homes, shared moments, and space to breathe.",
    cta: "Book a stay",
    heroImages: [exterior, slider1, slider2],
    gallery: [discovery1, discovery2, discovery3, amenity1, cabin1, slider2, cabin3, insta1, insta2, insta3],
    aboutImages: [discovery1, discovery3, amenity1],
    aboutTitle: "A place to slow down, settle in, and feel a little closer to nature.",
    about: ["Make room for slow mornings, new friendships, and a home that feels like yours from the first day.", "Our furnished homes bring private space and shared living together, with nature on your doorstep."],
    aboutPageStory: "Cabin grew from a simple idea. Create comfortable homes where people can live independently, find community, and enjoy more time outside.",
    aboutPageMission: "Make settling into a new home feel simple, thoughtful, and welcoming.",
    aboutPageValues: "Respect for shared spaces, care for our surroundings, and a warm welcome for every resident.",
    partnerHeading: "Grow with Cabin",
    partnerContent: "Tell us about your property or community idea. We welcome thoughtful partnerships that bring people and places together.",
    address: "Main Street, Catskill, NY 12414",
    testimonials: [
      { name: "Maya Chen", jobPosition: "Resident", rating: 5, image: "", testimony: "Having my own space and a friendly community nearby made moving here feel easy. The quiet mornings are my favourite part." },
      { name: "Leo Martin", jobPosition: "Resident", rating: 5, image: "", testimony: "A comfortable home, a proper place to work, and a garden to switch off in. I settled in much faster than I expected." },
      { name: "Sofia Patel", jobPosition: "Resident", rating: 4, image: "", testimony: "I could get a full day of work done and still make it out for an evening walk. The balance felt right from the first week." },
      { name: "Noah Williams", jobPosition: "Resident", rating: 5, image: "", testimony: "Cooking with the other residents made the shared kitchen feel like home. I always had my own room to retreat to afterward." },
      { name: "Priya Shah", jobPosition: "Resident", rating: 5, image: "", testimony: "Moving in was easy because the room was already furnished. I spent my first Saturday on the porch with coffee and a book." },
      { name: "Elena García", jobPosition: "Resident", rating: 4, image: "", testimony: "The garden became my favourite spot after work, and the team was quick to answer my questions about settling in." },
    ],
    faqs: [
      { question: "What is included in my stay?", answer: "Each home is furnished. The room listing shows its amenities and shared facilities. Ask our team about utilities and services before confirming your stay." },
      { question: "Can I arrange a viewing?", answer: "Yes. Send us your preferred dates through the stay enquiry form and our team will help arrange a visit." },
      { question: "How long can I stay?", answer: "Tell us your planned move-in date and length of stay. We will share the available homes and current terms." },
      { question: "Where are you located?", answer: "Our homes are in Catskill, New York, close to woodland walks and local cafés. Contact us for directions." },
    ],
    page: { ...base.page, homeCardHeading: "Cabin homes", homeCardSubText: "Thoughtfully furnished homes, close to nature.", heroHeading: "Find your home", heroSubHeading: "Private rooms, studios, and cabins with a community to come home to.", heroImage: exterior, cardImage: amenity1 },
    extra: { ...base.extra, coLivingRooms: rooms },
    settings: { ...base.settings, tourBooking: { enabled: false }, stayPolicy: { checkInTime: "15:00", checkOutTime: "11:00", houseRules: ["Quiet hours after 10 PM", "No smoking indoors", "Leave shared spaces ready for the next resident"] } },
  };
})();

const coPlaceDemo: DemoBusiness = (() => {
  const base = DEMO_BUSINESSES.workspace;
  const shared = "photo-1524758631624-e2822e304c36";
  const office = "photo-1497366754035-f200968a6e72";
  const meeting = "photo-1497366811353-6870744d04b2";
  const lounge = "photo-1521737711867-e3b97375f902";
  const team = "photo-1522071820081-009f0129c71c";
  const workspaces = [
    { name: "Private Offices", cost: "$450", priceUnit: "per month", description: "A furnished office with a door you can close and space to make your own.", seats: 4, features: ["Fast Wi-Fi", "Ergonomic seating", "Lockable office"], images: [office, shared].map((id) => photoValue(id)) },
    { name: "Meeting Rooms", cost: "$35", priceUnit: "per hour", description: "A ready-to-use room for workshops, calls, and team meetings.", seats: 8, features: ["Display screen", "Whiteboard", "Video calls"], images: [meeting, office].map((id) => photoValue(id)) },
    { name: "Shared Desks", cost: "$24", priceUnit: "per day", description: "A flexible desk in a bright shared space with a quiet corner nearby.", seats: 1, features: ["Fast Wi-Fi", "Shared lounge", "Kitchen access"], images: [shared, lounge].map((id) => photoValue(id)) },
  ];
  return {
    ...base,
    companyName: "CoPlace",
    title: "Work better in spaces designed to inspire",
    subTitle: "Flexible coworking for focused days and team sessions. Find a desk, private office, or meeting room that fits.",
    cta: "Book a tour",
    heroImages: [lounge, shared, office].map((id) => photo(id, 1600)),
    gallery: [
      shared,
      meeting,
      office,
      team,
      lounge,
      "photo-1497215728101-856f4ea42174",
      "photo-1531973576160-7125cd663d86",
      "photo-1497366216548-37526070297c",
      "photo-1504384308090-c894fdcc538d",
      "photo-1542744173-8e7e53415bb0",
      "photo-1497366858526-0766cadbe8fa",
      "photo-1517245386807-bb43f82c33c4",
    ].map((id) => photo(id, 1250)),
    aboutImages: [team, shared, office].map((id) => photo(id, 1200)),
    aboutTitle: "Designed for collaboration, built for focus",
    aboutPageStory: "CoPlace started with a shared table and the idea that good work needs room for both conversation and quiet.",
    aboutPageMission: "Make a productive workday easier with spaces people can use when they need them.",
    aboutPageTeamHeading: "The people behind your best workdays",
    about: ["Work alongside other people, with room to concentrate when you need it. We offer flexible desks, private offices, and meeting rooms under one roof."],
    founders: [
      { name: "Mira Rao", role: "Community lead", bio: "Mira helps members settle in and find the right workspace.", highlights: "", image: faceCrop("photo-1573497019236-17f8177b81e8") },
      { name: "Arjun Shah", role: "Workspace operations", bio: "Arjun looks after the rooms, desks, and day-to-day setup.", highlights: "", image: faceCrop("photo-1500648767791-00dcc994a43e") },
      { name: "Leena Patel", role: "Member experience", bio: "Leena helps teams plan visits and find a membership that fits.", highlights: "", image: faceCrop("photo-1580489944761-15a19d654956") },
    ],
    address: "100 Residency Road, Bengaluru 560025",
    partnerHeading: "Partner with CoPlace",
    partnerContent: "Tell us how we can support your team, community, or event.",
    page: {
      ...base.page,
      heroHeading: "Explore CoPlace workspaces",
      heroSubHeading: "Find a desk, private office, or meeting room that fits your workday.",
      homeCardHeading: "Coworking spaces",
      homeCardSubText: "Flexible desks, equipped meeting rooms, and furnished offices.",
      heroImage: photo(shared, 1700),
      cardImage: photo(office, 1000),
    },
    pageItems: workspaces.map((item) => ({ ...item, enabled: true })),
  };
})();

const demoBusinessFor = (
  kind: ServiceKind,
  themeVariant: string,
): DemoBusiness => {
  if (themeVariant === "tinyhome" && kind === "coLiving") return tinyHomeDemo;
  if (themeVariant === "cabin" && kind === "coLiving") return cabinDemo;
  if (themeVariant === "italiano" && kind === "menu") return italianoDemo;
  if (themeVariant === "restobar" && kind === "menu") return RESTOBAR_DEMO_BUSINESS;
  if (themeVariant === "tastyc" && kind === "menu") return TASTYC_DEMO_BUSINESS;
  if (themeVariant === "grandbar" && kind === "menu")
    return GRAND_BAR_DEMO_BUSINESS;
  if (themeVariant === "aromatica" && kind === "menu")
    return AROMATICA_DEMO_BUSINESS;
  if (themeVariant === "flowspace" && kind === "meeting")
    return FLOWSPACE_DEMO_BUSINESS;
  if (themeVariant === "workscape" && kind === "meeting")
    return WORKSCAPE_DEMO_BUSINESS;
  if (themeVariant === "wavex" && kind === "meeting")
    return WAVEX_DEMO_BUSINESS;
  if (themeVariant === "workhub" && kind === "meeting")
    return WORKHUB_DEMO_BUSINESS;
  if (themeVariant === "brixspace" && kind === "meeting")
    return BRIXSPACE_DEMO_BUSINESS;
  if (themeVariant === "flex" && kind === "meeting") return FLEX_DEMO_BUSINESS;
  if (themeVariant === "santai" && kind === "meeting") return SANTAI_DEMO_BUSINESS;
  if (themeVariant === "space128" && kind === "meeting") return SPACE128_DEMO_BUSINESS;
  if (themeVariant === "worpace" && kind === "workspace")
    return WORPACE_DEMO_BUSINESS;
  if (themeVariant === "qerja" && kind === "workspace")
    return QERJA_DEMO_BUSINESS;
  if (themeVariant === "coplace" && kind === "workspace") return coPlaceDemo;
  if (themeVariant === "cobox" && kind === "workspace")
    return COBOX_DEMO_BUSINESS;
  if (themeVariant === "travigo" && kind === "hostel")
    return TRAVIGO_DEMO_BUSINESS;
  if (themeVariant === "lodge" && kind === "hostel") return LODGE_DEMO_BUSINESS;
  if (themeVariant === "destinflow" && kind === "hostel")
    return DESTINFLOW_DEMO_BUSINESS;
  if (themeVariant === "realty" && kind === "hostel")
    return REALTY_DEMO_BUSINESS;
  if (themeVariant === "realsto" && kind === "hostel")
    return REALSTO_DEMO_BUSINESS;
  if (themeVariant === "housemarket" && kind === "hostel")
    return HOUSEMARKET_DEMO_BUSINESS;
  if (themeVariant === "cali-hostel" && kind === "hostel")
    return CALI_HOSTEL_DEMO_BUSINESS;
  if (themeVariant === "orchard" && kind === "hostel")
    return ORCHARD_DEMO_BUSINESS;
  if (themeVariant === "tulum" && kind === "coLiving") return tulumDemo;
  if (themeVariant === "grindelwald" && kind === "coLiving")
    return grindelwaldDemo;
  return DEMO_BUSINESSES[kind];
};

/** The kind of business a template is previewed with when no services are chosen. */
export const defaultKindForTemplate = (themeVariant: string): ServiceKind =>
  TEMPLATE_KIND[themeVariant] || "workspace";

// Pexels "Video of a House Interior" (free to use, no attribution needed); 2K file, 21 seconds.
const CAMELIA_DEMO_VIDEO =
  "https://videos.pexels.com/video-files/7578546/7578546-uhd_2560_1440_30fps.mp4";
// Pexels "Mixologist Preparing Cocktail at Trendy Bar"; full-HD landscape footage
// keeps the demo hero cinematic instead of forcing a portrait crop on desktop.
const GRAND_BAR_DEMO_VIDEO =
  "https://videos.pexels.com/video-files/33462637/14237457_1920_1080_24fps.mp4";
// Pexels "Barista Crafting Latte Art in Coffee Shop"; used only by the Aromatica demo preview.
const AROMATICA_DEMO_VIDEO =
  "https://www.pexels.com/download/video/30090157/";

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

const pageFor = (kind: ServiceKind, business: DemoBusiness, slug: string) => ({
  name: business.page.name,
  slug,
  enabled: true,
  heroHeading: business.page.heroHeading,
  heroSubHeading: business.page.heroSubHeading,
  heroImages: [business.page.heroImage],
  homeCardHeading: business.page.homeCardHeading,
  homeCardSubText: business.page.homeCardSubText,
  homeCardImage: { url: business.page.cardImage },
  leadEnabled: true,
  faqs: withFaqs(business.page.faqs),
  inclusions: business.page.inclusions.map((key) => ({ key, enabled: true })),
  subProducts: kind === "workspace" ? business.pageItems || [] : [],
});

export const buildDemoPreviewDraft = (
  themeVariant: string,
  serviceNames: string[] = [],
  currency = "",
) => {
  const main = defaultKindForTemplate(themeVariant);
  // Only the services explicitly picked in the picker widen this beyond the template's own kind
  // — otherwise a co-living template like Camelia would preview with meeting-room/cafe/hostel
  // content bolted on by default, which reads as broken rather than "multi-service".
  const kinds: ServiceKind[] = serviceNames.length
    ? serviceNames.map(serviceNameToKind)
    : [main];
  const primary = demoBusinessFor(kinds[0], themeVariant);

  const pages = kinds.map((kind, index) => {
    const business = demoBusinessFor(kind, themeVariant);
    // Keep pages distinct when the same kind is picked twice.
    const slug =
      index > 0 && kinds.indexOf(kind) !== index
        ? `${business.page.slug}-${index + 1}`
        : business.page.slug;
    return pageFor(kind, business, slug);
  });

  // Data lists and settings from every chosen service, so a multi-service business previews fully.
  const extra = kinds.reduce<Record<string, unknown>>(
    (acc, kind) => ({ ...demoBusinessFor(kind, themeVariant).extra, ...acc }),
    {},
  );
  const settings = kinds.reduce<Record<string, unknown>>(
    (acc, kind) => ({
      ...(demoBusinessFor(kind, themeVariant).settings || {}),
      ...acc,
    }),
    {},
  );
  const handle = slugOf(primary.companyName);

  return {
    searchKey: "demo-preview",
    companyId: "demo",
    workspaceId: "",
    // The demo business quotes prices in the currency of whoever is previewing
    // it (their workspace's Unit Settings), which is what their own site will
    // show. Blank when no currency is known — a bare number beats a wrong symbol.
    currency,
    themeVariant,
    // Camelia's hero plays a looping video when one is linked (see the builder's "Hero Video URL").
    // The sample clip is a placeholder for previews only; a real site sets its own link.
    heroVideoUrl:
      themeVariant === "camelia"
        ? CAMELIA_DEMO_VIDEO
        : themeVariant === "tulum"
          ? TULUM_DEMO_VIDEO
          : themeVariant === "grindelwald"
            ? GRINDELWALD_DEMO_VIDEO
            : themeVariant === "grandbar"
              ? GRAND_BAR_DEMO_VIDEO
              : themeVariant === "aromatica"
                ? AROMATICA_DEMO_VIDEO
                : "",
    styleConfig: {},
    sectionOverrides: {},
    vertical: primary.vertical,
    companyName: primary.companyName,
    companyLogo: primary.companyLogo || "",
    registeredCompanyName: `${primary.companyName} Pvt Ltd`,
    copyrightText: `© ${primary.companyName}`,
    title: primary.title,
    subTitle: primary.subTitle,
    CTAButtonText: primary.cta,
    ctaText: primary.cta,
    heroImages: primary.heroImages,
    gallery: primary.gallery.map((url) => ({ url, enabled: true })),
    galleryTitle: "Gallery",
    about: primary.about.map((text) => ({ text })),
    aboutTitle: primary.aboutTitle,
    aboutPageStory: primary.aboutPageStory,
    aboutPageMission: primary.aboutPageMission,
    aboutPageValues: primary.aboutPageValues,
    aboutPageTeamHeading: primary.aboutPageTeamHeading,
    aboutPageImages: primary.aboutImages.map((url) => ({ url })),
    aboutPageImageCards: primary.team.map((member) => ({
      ...member,
      enabled: true,
    })),
    // Tulum always shows its own three team members, whichever services were picked.
    founders:
      themeVariant === "tulum"
        ? tulumDemo.founders
        : themeVariant === "grindelwald"
          ? grindelwaldDemo.founders
          : primary.founders,
    testimonials: primary.testimonials,
    testimonialsEnableWriteReview: true,
    testimonialsHomePreviewCount: 3,
    faqs: withFaqs(primary.faqs),
    inclusions: primary.inclusions.map((key) => ({ key, enabled: true })),
    partnerPageHeading: primary.partnerHeading,
    partnerPageContent: primary.partnerContent,
    productTitle: "What we do",
    contactTitle: "Come say hello",
    email: `hello@${handle}.com`,
    phone: "+91 98765 43210",
    address: primary.address,
    mapUrl: OPENSTREETMAP_TEMPLATE_IDS.has(themeVariant)
      ? "https://www.openstreetmap.org/export/embed.html?bbox=77.58%2C12.96%2C77.65%2C12.99&layer=mapnik"
      : `https://www.google.com/maps?q=${encodeURIComponent(primary.address)}&output=embed`,
    contactPersonName: primary.contactPersonName,
    contactPersonRole: primary.contactPersonRole,
    contactPersonEmail: `${primary.contactPersonName.split(" ")[0].toLowerCase()}@${handle}.com`,
    contactPersonPhone: "+91 98765 00000",
    contactEnableInquiryForm: true,
    openingHours: primary.openingHours,
    socials: {
      instagram: { enabled: true, link: `https://instagram.com/${handle}` },
      facebook: { enabled: true, link: `https://facebook.com/${handle}` },
      twitter: { enabled: false, link: "" },
      linkedin: { enabled: false, link: "" },
      whatsapp: { enabled: true, link: "919876543210" },
    },
    logoCarousel: { enabled: false, title: "", logos: [] },
    tourBooking: { enabled: true },
    // The older templates list a business's offerings from `products`.
    products:
      kinds[0] === "workspace"
        ? (primary.pageItems || []).map((item: any) => ({
            name: item.name,
            slug: slugOf(item.name),
            description: item.description,
            images: item.images,
          }))
        : [],
    ...extra,
    ...settings,
    productDropdownPages: pages,
    productPages: pages,
  };
};
