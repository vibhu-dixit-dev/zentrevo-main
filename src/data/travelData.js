import { convertPriceAmount, DEFAULT_EXCHANGE_RATES } from '../lib/currencyUtils.js';
import cloudSnapshot from './cloudDestinationsSnapshot.js';

const initialCatalog = Array.isArray(cloudSnapshot) 
  ? cloudSnapshot 
  : (Array.isArray(cloudSnapshot?.destinations) ? cloudSnapshot.destinations : null);

export const destinations = [
  {
    id: 1,
    title: "Amalfi Coast & Positano Clifftops",
    location: "Italy",
    region: "international",
    badge: "Mediterranean",
    tagColor: "bg-amber-400 text-stone-900",
    price: "$2,450",
    duration: "7 Days / 6 Nights",
    rating: 4.95,
    reviews: 142,
    category: "Luxury Escapes",
    image: "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Amalfi Coast Positano cliffside villa and Mediterranean yacht charter for Indian travelers",
    description: "Private cliffside villa stays, chartered yacht cruises through Capri grottos, and Michelin-starred lemon grove dining.",
    highlights: ["Private Capri boat charter", "Lemon grove wine tasting", "Helicopter transfer from Naples"]
  },
  {
    id: 2,
    title: "Kyoto Zen Gardens & Bamboo Groves",
    location: "Japan",
    region: "international",
    badge: "Cultural",
    tagColor: "bg-rose-400 text-stone-900",
    price: "$3,100",
    duration: "9 Days / 8 Nights",
    rating: 4.98,
    reviews: 218,
    category: "Cultural",
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Kyoto Japan Arashiyama bamboo grove and ancient zen temple tour from India",
    description: "Sunrise meditation with temple monks, private tea ceremony masters, and exclusive ryokan onsen retreats.",
    highlights: ["Exclusive Arashiyama sunrise access", "Master kaiseki dining", "Private geisha art performance"]
  },
  {
    id: 3,
    title: "Swiss Alpine Glacier Express",
    location: "Switzerland",
    region: "international",
    badge: "Alpine Nature",
    tagColor: "bg-sky-400 text-stone-900",
    price: "$2,890",
    duration: "6 Days / 5 Nights",
    rating: 4.92,
    reviews: 96,
    category: "Alpine Nature",
    image: "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Swiss Alpine Glacier Express panoramic rail journey through St Moritz and Zermatt",
    description: "Panoramic luxury glass rail across St. Moritz and Zermatt, Matterhorn helicopter touring, and alpine chalets.",
    highlights: ["First-class Glacier Express seats", "Matterhorn summit heli-tour", "Thermal spa sanctuary access"]
  },
  {
    id: 4,
    title: "Cappadocia Hot Air Balloon Valley",
    location: "Turkey",
    region: "international",
    badge: "Trending",
    tagColor: "bg-yellow-400 text-stone-900",
    price: "$1,750",
    duration: "5 Days / 4 Nights",
    rating: 4.89,
    reviews: 310,
    category: "Trending",
    image: "https://images.unsplash.com/photo-1527838832700-5059252407fa?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Cappadocia Turkey sunrise hot air balloon flight over fairy chimneys and cave suites",
    description: "VIP sunrise basket flights over fairy chimneys, cave suite accommodations, and ancient subterranean city tours.",
    highlights: ["Private sunrise flight basket", "Luxury cave suite with heated plunge pool", "Goreme historical guide"]
  },
  {
    id: 5,
    title: "Reykjavik & Aurora Borealis Wilderness",
    location: "Iceland",
    region: "international",
    badge: "Alpine Nature",
    tagColor: "bg-emerald-400 text-stone-900",
    price: "$3,400",
    duration: "8 Days / 7 Nights",
    rating: 4.97,
    reviews: 184,
    category: "Alpine Nature",
    image: "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Reykjavik Iceland northern lights aurora borealis and glacier ice cave expedition",
    description: "Super-jeep expeditions into ice caves, private geothermal lagoon bathing, and clear-roof glass igloo nights.",
    highlights: ["Private Blue Lagoon retreat", "Glacier ice cave descent", "Northern lights glass cabin stay"]
  },
  {
    id: 6,
    title: "Uluwatu Sunset & Ubud Sanctum",
    location: "Bali",
    region: "international",
    badge: "Luxury Escapes",
    tagColor: "bg-teal-300 text-stone-900",
    price: "$1,980",
    duration: "7 Days / 6 Nights",
    rating: 4.94,
    reviews: 265,
    category: "Luxury Escapes",
    image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Ubud Bali rice terrace morning tour and Uluwatu cliffside sunset villa for Indian travelers",
    description: "Cliffside infinity villas, sound healing in sacred river valleys, and private traditional catamaran sunset sailings.",
    highlights: ["Overwater temple access", "Holistic jungle wellness sessions", "Private chef beach barbecue"]
  },
  {
    id: 7,
    title: "Udaipur Lake Palace & Mewar Royal Heritage",
    location: "Rajasthan, India",
    state: "Rajasthan",
    region: "national",
    badge: "Royal Heritage",
    tagColor: "bg-amber-500 text-stone-950",
    price: "$1,850",
    duration: "6 Days / 5 Nights",
    rating: 4.96,
    reviews: 178,
    category: "Luxury Escapes",
    image: "https://images.unsplash.com/photo-1615836245337-f5b9b2303f10?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Udaipur Lake Palace Lake Pichola royal heritage vintage car tour in Rajasthan India",
    description: "Private Lake Pichola palace stays, royal vintage car safari through the Aravalli hills, and candlelit courtyard dining.",
    highlights: ["Private solar royal boat cruise", "Palace dining with royal historian", "Aravalli vintage car tour"]
  },
  {
    id: 8,
    title: "Ladakh High Altitude & Nubra Glamping",
    location: "Ladakh, India",
    state: "Ladakh",
    region: "national",
    badge: "Alpine Nature",
    tagColor: "bg-sky-500 text-stone-950",
    price: "$2,200",
    duration: "8 Days / 7 Nights",
    rating: 4.99,
    reviews: 132,
    category: "Alpine Nature",
    image: "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Ladakh high altitude Pangong Tso and Nubra Valley luxury glamping under Himalayan stars",
    description: "Heated luxury geodesic domes under starry Himalayan skies, private monastery blessings, and double-humped camel dunes.",
    highlights: ["Luxury heated geodesic dome stay", "Private sunrise monastery puja", "Pangong Tso stargazing astronomy session"]
  },
  {
    id: 9,
    title: "Kerala Backwaters & Spice Highlands",
    location: "Kerala, India",
    state: "Kerala",
    region: "national",
    badge: "Serene Waterways",
    tagColor: "bg-emerald-500 text-stone-950",
    price: "$1,650",
    duration: "6 Days / 5 Nights",
    rating: 4.93,
    reviews: 204,
    category: "Trending",
    image: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Kerala backwaters private cedar luxury houseboat cruising and Munnar spice highlands",
    description: "Chartered cedar luxury houseboat cruising Vembanad lake, bespoke Ayurvedic doctor rejuvenations, and organic tea estates.",
    highlights: ["Exclusive private Kettuvallam cruiser", "Doctor-led Ayurvedic panchakarma", "Munnar private tea tasting"]
  },
  {
    id: 10,
    title: "Kashmir Valley & Dal Lake Cedar Houseboat",
    location: "Kashmir, India",
    state: "Jammu & Kashmir",
    region: "national",
    badge: "Cultural",
    tagColor: "bg-rose-500 text-stone-950",
    price: "$1,720",
    duration: "6 Days / 5 Nights",
    rating: 4.95,
    reviews: 167,
    category: "Cultural",
    image: "https://images.unsplash.com/photo-1598091383021-15ddea10925d?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Kashmir Dal Lake royal cedar houseboat and dawn shikara flower market tour",
    description: "Hand-carved royal pinewood houseboat suites, private dawn shikara floating market access, and Pahalgam pine valley treks.",
    highlights: ["Private heritage pinewood houseboat", "Dawn flower market shikara access", "Pahalgam meadow horseback trek"]
  }
];

export const valuePillars = [
  {
    number: "01",
    title: "Customer First Service",
    description: "Every itinerary is tailored around your personal pace with 24/7 dedicated concierge on the ground.",
    tag: "VIP Care"
  },
  {
    number: "02",
    title: "Authentic Cultural Depth",
    description: "Bypass tourist traps with privileged access to private heritage sites, masters, and indigenous guides.",
    tag: "Handpicked"
  },
  {
    number: "03",
    title: "Expert Local Guides",
    description: "Native storytellers, art historians, and certified wilderness experts who elevate every milestone.",
    tag: "Certified"
  }
];

export const statistics = [
  { value: "1-on-1", label: "Dedicated Planner", detail: "One WhatsApp Chat" },
  { value: "24h", label: "Custom Itinerary Quotes", detail: "Tailored to Your Budget" },
  { value: "100%", label: "Transparent Pricing", detail: "In ₹, No Hidden Surprises" },
  { value: "Step-by-Step", label: "Visa Guidance", detail: "Document Support & Vouchers" }
];

export const partnerLogos = [
  { name: "Curated Stays", tag: "Boutique & Heritage" },
  { name: "Private Transfers", tag: "Door-to-Door Fleets" },
  { name: "Visa Guidance", tag: "Document Assistance" },
  { name: "WhatsApp Concierge", tag: "Active 7 Days a Week" },
  { name: "Custom Trips", tag: "Planned for You" },
  { name: "Clear Prices", tag: "Zero Hidden Fees" }
];

export const testimonials = [
  {
    quote: "Leveraging Zentrevo for our Mediterranean & Kyoto expedition was the single smoothest travel experience of our lives. The seamless private transfers, curated guides, and cliffside properties felt like a dream.",
    author: "Kathleen Smith",
    role: "Senior Director, Global Arts Foundation",
    location: "San Francisco, CA",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
    rating: 5
  },
  {
    quote: "From the hot air balloon in Cappadocia to the private glacier train in Switzerland, every detail was orchestrated with surgical precision and boundless warmth.",
    author: "Julian Vance",
    role: "Architectural Designer & Photographer",
    location: "Zurich, Switzerland",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80",
    rating: 5
  }
];

export const blogArticles = [
  {
    id: 1,
    slug: "remote-destinations",
    title: "Remote Destinations and Hidden Hideaways in 2026",
    category: "Adventure & Seclusion",
    date: "October 18, 2026",
    readTime: "4 min read",
    author: {
      name: "Elena Rostova",
      role: "Private Expedition Curator",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"
    },
    destination: "Nubra Valley, Ladakh",
    excerpt: "Why the discerning voyager is bypassing crowded capitals in favor of high-altitude solitude and wind-sculpted silence.",
    image: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Nubra Valley Ladakh remote high altitude solitude and wind-sculpted silence",
    pullQuote: "True luxury today is not what you possess, but the absolute stillness you can summon around yourself.",
    content: [
      "As high-speed connectivity penetrates the furthest corners of the globe, true silence has emerged as the supreme luxury. For the 2026 voyager, the traditional luxury circuit of bustling grand hotels is being willingly traded for cloistered valley estates, private desert encampments, and private-access monasteries where time decelerates.",
      "In the high reaches of Ladakh's Nubra Valley, our guests awake not to sirens or alerts, but to the gentle clinking of prayer wheels and the crisp aroma of cedar incense. The altitude demands a meditative physical pacing, stripping away the artificial urgency of urban existence.",
      "Our expedition architects work directly with local families to secure access to ancient caravan tracks and hidden apricot orchards. Here, private dining unfolds under unfiltered constellations, serenaded only by the distant murmur of glacial streams."
    ],
    highlights: [
      "Private stargazing sessions with nomadic astronomers using research-grade optics.",
      "Access to 14th-century monastery archives normally closed to the public.",
      "Handcrafted heated luxury geodesic domes with panoramic Himalayan views."
    ]
  },
  {
    id: 2,
    slug: "art-of-slow-travel",
    title: "The Art of Slow Travel: Why 14 Days in One Valley Beats 5 Countries",
    category: "Culture & Philosophy",
    date: "October 12, 2026",
    readTime: "6 min read",
    author: {
      name: "Marco Bellini",
      role: "Mediterranean Specialist",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80"
    },
    destination: "Amalfi Coast & Ravello",
    excerpt: "Resist the modern compulsion to collect airport stamps. A deep fortnight in Ravello transforms an ordinary vacation into living art.",
    image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Ravello Amalfi Coast cliffside garden and Mediterranean slow travel view",
    pullQuote: "You do not truly arrive in Italy until the baker knows how you take your espresso in the morning.",
    content: [
      "The checklist itinerary is the antithesis of joy. Rushing from Venice to Florence to Rome in seven days yields thousands of hurried photos, but leaves the soul untended and exhausted. Slow travel is our passionate corrective.",
      "When you anchor yourself for two uninterrupted weeks in a clifftop villa above Ravello, the rhythm of the Mediterranean begins to permeate your nervous system. You begin to understand the cadence of the afternoon siesta, the subtle microclimates that give local lemons their legendary sweetness, and the multi-generational pride of family-run olive groves.",
      "Our bespoke itineraries are intentionally sparse by design: one transcendent morning encounter, followed by hours of unstructured reverie. Whether sketching the sapphire Tyrrhenian Sea from a private pergola or lingering over a four-hour lunch with the estate's winemaker, slow travel restores our human capacity for wonder."
    ],
    highlights: [
      "Unrestricted access to a private cliffside botanical garden dating to 1884.",
      "Private vintage wooden Riva boat charters to secluded grottos accessible only from the sea.",
      "Curated multi-course lunches paired with vintages from ungrafted pre-phylloxera vines."
    ]
  },
  {
    id: 3,
    slug: "kyoto-ceramicists",
    title: "Behind the Scenes with Master Ceramicists in Kyoto",
    category: "Artisan Heritage",
    date: "September 29, 2026",
    readTime: "5 min read",
    author: {
      name: "Kenji Takahashi",
      role: "Kyoto Cultural Liaison",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80"
    },
    destination: "Kyoto & Nara",
    excerpt: "Inside the secluded, sawdust-strewn ateliers where sixteenth-generation Raku masters shape tea bowls for the imperial tradition.",
    image: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Kyoto master ceramicist handcrafting Raku tea bowl in traditional Japanese atelier",
    pullQuote: "In the Japanese aesthetic of wabi-sabi, imperfection is not an oversight—it is the very threshold where beauty enters.",
    content: [
      "Tucked behind cedar lattices along the narrow canals of Higashiyama, a discreet wooden door slides open to reveal a world that has scarcely changed in four centuries. Here, a sixteenth-generation artisan kneads clay dug from the riverbed two miles away and aged in subterranean vaults for three decades.",
      "Through Zentrevo's exclusive diplomatic relationships, our guests are granted privileged entry into these sacred studio sanctums. There are no gift shops, no tourist queues, and no staged demonstrations—only the raw, poetic reality of mastery earned over six decades of singular devotion.",
      "Over bowls of hand-whisked ceremonial matcha, the master explains the concept of wabi-sabi: the reverence for asymmetry, texture, and organic weathering. Guests are invited to observe the firing process where kiln temperatures exceed 1,200 degrees Celsius, witnessing the miraculous transformation of mineral glaze into living porcelain."
    ],
    highlights: [
      "Private after-hours audience with a designated Japanese Living National Treasure.",
      "Hands-on private shaping session using 30-year-aged Kyoto clay.",
      "Exclusive evening tea ceremony conducted in a private 17th-century Zen temple sub-pavilion."
    ]
  },
  {
    id: 4,
    slug: "alpine-sanctuaries",
    title: "Alpine Sanctuaries: Silence and Starlight in the Engadin Valley",
    category: "Wellness Sanctuary",
    date: "September 14, 2026",
    readTime: "5 min read",
    author: {
      name: "Clara Beauchamp",
      role: "High-Altitude Retreat Advisor",
      avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80"
    },
    destination: "Swiss Alps & St. Moritz",
    excerpt: "How pristine glacial air, thermal mountain springs, and larch forest bathing rejuvenate the modern mind.",
    image: "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Swiss Alps Engadin valley glacial mountain springs and luxury wellness retreat",
    pullQuote: "High in the Engadin, the air is so pure and luminous it tastes like chilled crystal.",
    content: [
      "Centuries before luxury wellness resorts existed, European philosophers and poets traveled to the high Engadin valley to recover their vitality. The secret lies in what locals call the 'champagne climate'—a crisp, high-altitude luminescence that instantly clears cognitive fog.",
      "Our alpine retreats combine centuries-old Swiss mineral thermal bathing with contemporary biometric restorative therapies. Guests start their mornings with private guided mindful walks through gold-burnished larch forests, breathing in therapeutic terpenes proven to lower cortisol levels.",
      "As dusk descends, private outdoor granite pools fed by geothermal mountain aquifers offer uninterrupted views of jagged granite peaks illuminated by the moon. Paired with private chef tastings of alpine herbs and artisanal cheeses, it is a restoration of body and spirit."
    ],
    highlights: [
      "Private-charter helicopter drop-offs to untouched backcountry glacier trails.",
      "Exclusive night access to cliffside natural mineral thermal baths.",
      "Individualized breathwork and alpine recovery sessions guided by Olympic training physicians."
    ]
  },
  {
    id: 5,
    slug: "mewar-royal-kitchens",
    title: "The Secret Royal Kitchens of Mewar: Culinary Secrets of Udaipur",
    category: "Culinary Expeditions",
    date: "August 28, 2026",
    readTime: "6 min read",
    author: {
      name: "Vikramaditya Rathore",
      role: "Heritage Gastronomy Lead",
      avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80"
    },
    destination: "Udaipur & Lake Pichola",
    excerpt: "Unlocking forgotten royal recipes, slow-fired earthen pot curries, and private dining on marble terraces floating above Lake Pichola.",
    image: "https://images.unsplash.com/photo-1566552881560-0be862a7c445?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Udaipur Lake Pichola royal Mewar palace kitchens and heritage island dining",
    pullQuote: "In royal Mewar, cooking was never merely dining; it was an alchemy of courtly honor and herbal medicine.",
    content: [
      "Behind the intricate hand-carved jharokhas of Udaipur’s palace walls lie culinary traditions that were once state secrets. Royal khansamas (master court chefs) passed down recipes entirely through spoken verse, guarding family ratios of hand-ground spices and smoked saffron.",
      "Zentrevo guests are invited behind the velvet ropes into private palace courtyards where third-generation royal chefs demonstrate the delicate art of slow-cooking over fragrant dhungar charcoal. Rare spices sourced from micro-growers in the Aravalli hills are tempered in copper cauldrons with clarifying artisanal ghee.",
      "As sunset washes Lake Pichola in tones of molten rose gold, dinner is served aboard a royal ceremonial barge gliding across the rippling waters, illuminated by hundreds of floating oil lamps."
    ],
    highlights: [
      "Private kitchen masterclass with the royal family's head culinary archivist.",
      "Four-course candlelit dinner hosted on an 18th-century private marble island pavilion.",
      "Sommelier-led pairing of regional royal elixirs, single malts, and heritage sherbets."
    ]
  },
  {
    id: 6,
    slug: "serengeti-safari",
    title: "The Great Migration by Starlight: Twilight Safaris in the Serengeti",
    category: "Wildlife & Conservation",
    date: "August 10, 2026",
    readTime: "5 min read",
    author: {
      name: "Amara Ndebele",
      role: "Wildlife Ethologist & Safari Director",
      avatar: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=200&q=80"
    },
    destination: "Serengeti & Mara River",
    excerpt: "Witnessing the primordial pulse of 1.5 million animals from whisper-quiet electric Land Cruisers under the Southern Cross.",
    image: "https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=720&q=75",
    imageAlt: "Serengeti Mara River twilight wildlife safari and great migration drive under starlight",
    pullQuote: "To feel the earth tremor beneath your boots as thousands of hooves thunder past is to remember your place in the universe.",
    content: [
      "Most travelers experience the African savanna under the blazing midday sun. But the true magic of the wild awakens when the horizon swallows the sun and a profound indigo stillness washes over the plains.",
      "Using custom-engineered, whisper-quiet electric safari vehicles equipped with military-grade infrared thermal imaging, Zentrevo guests track lion prides and elusive leopards without disturbing their natural hunting rhythms. There is no engine drone, no exhaust fumes—only the raw acoustics of the African night.",
      "We pair our wildlife expeditions with active conservation support. Guests participate alongside senior veterinary teams in wildlife telemetry tracking, observing firsthand how luxury tourism directly finances anti-poaching initiatives and habitat restoration."
    ],
    highlights: [
      "Silent electric vehicle night drives guided by veteran Maasai naturalists.",
      "Dawn hot-air balloon drift over the Mara River with champagne breakfast on landing.",
      "Direct engagement with anti-poaching rangers and private conservancy leaders."
    ]
  },
  {
    id: 7,
    slug: "machu-picchu",
    title: "Machu Picchu Travel Guide: Inca Trail, Tickets, and the Best Time to Visit Peru's Lost City in the Clouds",
    category: "Adventure & Seclusion",
    date: "November 16, 2026",
    readTime: "8 min read",
    author: {
      name: "Elena Rostova",
      role: "Private Expedition Curator",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"
    },
    destination: "Machu Picchu, Sacred Valley, and Cusco, Peru (Aguas Calientes, Ollantaytambo, and the Inca Trail)",
    excerpt: "A practical guide to Peru's most famous site, covering tickets, the Inca Trail, altitude, the best time to go, and how to plan a calm, well-timed visit.",
    image: "https://images.unsplash.com/photo-1587595431973-160d0d94add1?auto=format&fit=crop&w=1200&q=80",
    imageAlt: "Inca citadel of Machu Picchu in Peru with stone terraces and Huayna Picchu",
    pullQuote: "Machu Picchu is not a ruin you look at. It is a mountain you are invited to stand inside.",
    content: [
      "Machu Picchu sits in cloud forest at 2,430 meters above sea level, framed between two steep granite peaks—Huayna Picchu and Machu Picchu Mountain—above the Urubamba River. The site was built around 1450 under Inca emperor Pachacuti and abandoned roughly a century later during the Spanish conquest.",
      "The most important logistical rule for visiting Machu Picchu is that circuits and tickets are strictly regulated. The Peruvian Ministry of Culture requires booking permits months in advance, especially for the Classic Inca Trail and Circuit 2 (the classic postcard view). Our private curators coordinate circuit permits, Belmond Hiram Bingham luxury train reservations from Poroy or Ollantaytambo, and private Quechua-speaking historian guides.",
      "Acclimatization in Cusco (3,400m) or the lower-altitude Sacred Valley (2,870m) is essential before ascending to the citadel. Staying at least two nights in the Sacred Valley allows your body to adjust naturally while exploring Maras salt pans and Moray circular agricultural terraces.",
      "Early morning mist lifts around 7:30 AM to reveal the ancient granite ashlar stonework. Standing among the terraces as dawn illuminates the Intihuatana sundial stone and Temple of the Sun is an experience that transcends ordinary travel."
    ],
    highlights: [
      "Guaranteed Circuit 1 or Circuit 2 panoramic citadel access with private historian.",
      "Belmond Hiram Bingham luxury vintage train journey through the Urubamba gorge.",
      "Acclimatization stay at private Sacred Valley luxury hacienda with organic Andean gastronomy."
    ]
  }
];

export const STORAGE_KEY_DESTINATIONS = 'zentrevo_custom_destinations';
const CLOUD_SYNC_FLAG_KEY = 'zentrevo_cloud_catalog_synced';

export const getActiveDestinations = () => {
  const fallback = initialCatalog && initialCatalog.length > 0 ? initialCatalog : destinations;
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = localStorage.getItem(STORAGE_KEY_DESTINATIONS);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Unable to load active destinations from localStorage:', e);
  }
  return fallback;
};

/**
 * Fetches the authoritative itinerary catalog from Supabase cloud (/api/destinations)
 * and synchronizes localStorage + live UI listeners across the application.
 */
export const syncDestinationsFromCloud = async () => {
  if (typeof window === 'undefined') {
    return { synced: false, destinations };
  }
  try {
    const res = await fetch('/api/destinations', { cache: 'no-store' });
    if (!res.ok) {
      return { synced: false, destinations: getActiveDestinations() };
    }
    const data = await res.json();
    if (!data?.success || !data?.cloudConfigured) {
      return { synced: false, destinations: getActiveDestinations() };
    }

    if (data.customized && Array.isArray(data.destinations) && data.destinations.length > 0) {
      const serialized = JSON.stringify(data.destinations);
      const current = localStorage.getItem(STORAGE_KEY_DESTINATIONS);
      localStorage.setItem(CLOUD_SYNC_FLAG_KEY, 'true');

      if (current !== serialized) {
        localStorage.setItem(STORAGE_KEY_DESTINATIONS, serialized);
        window.dispatchEvent(new Event('zentrevo_destinations_updated'));
      }
      return {
        synced: true,
        customized: true,
        source: data.source,
        destinations: data.destinations
      };
    }

    // Cloud is in clean default state
    if (localStorage.getItem(CLOUD_SYNC_FLAG_KEY) === 'true' && localStorage.getItem(STORAGE_KEY_DESTINATIONS)) {
      localStorage.removeItem(STORAGE_KEY_DESTINATIONS);
      localStorage.removeItem(CLOUD_SYNC_FLAG_KEY);
      window.dispatchEvent(new Event('zentrevo_destinations_updated'));
    }

    return {
      synced: true,
      customized: false,
      source: data.source,
      destinations: getActiveDestinations()
    };
  } catch (e) {
    console.warn('Cloud catalog sync notice:', e?.message || e);
    return { synced: false, destinations: getActiveDestinations() };
  }
};

export const saveActiveDestinations = async (newDestinations) => {
  if (typeof window === 'undefined') return { localSaved: false, cloudSaved: false };

  // Cloud-first: never leave admin-only local edits that public visitors cannot see.
  try {
    const res = await fetch('/api/destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destinations: newDestinations })
    });
    const data = await res.json().catch(() => ({}));
    if (!(res.ok && data.success)) {
      return { localSaved: false, cloudSaved: false, message: data.message || 'Cloud save failed' };
    }
    try {
      localStorage.setItem(STORAGE_KEY_DESTINATIONS, JSON.stringify(newDestinations));
      localStorage.setItem(CLOUD_SYNC_FLAG_KEY, 'true');
      window.dispatchEvent(new Event('zentrevo_destinations_updated'));
    } catch (e) {
      console.error('Failed to mirror destinations to local cache after cloud save:', e);
    }
    return { localSaved: true, cloudSaved: true, source: data.source };
  } catch (e) {
    console.warn('Cloud destinations save failed:', e?.message || e);
    return { localSaved: false, cloudSaved: false, message: e?.message };
  }
};

export const resetActiveDestinations = async () => {
  if (typeof window === 'undefined') return { localReset: false, cloudReset: false };

  try {
    const res = await fetch('/api/destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' })
    });
    const data = await res.json().catch(() => ({}));
    const cloudReset = !!(res.ok && data.success);
    if (cloudReset) {
      try {
        localStorage.removeItem(STORAGE_KEY_DESTINATIONS);
        localStorage.removeItem(CLOUD_SYNC_FLAG_KEY);
        window.dispatchEvent(new Event('zentrevo_destinations_updated'));
      } catch (e) {
        console.error('Failed to clear local destinations after cloud reset:', e);
      }
    }
    return { localReset: cloudReset, cloudReset, source: data.source };
  } catch (e) {
    return { localReset: false, cloudReset: false, message: e?.message };
  }
};

export const getDestinationPrice = (destinationName, extraTrips = []) => {
  if (!destinationName || destinationName === 'Select Destination') return 2500;
  
  const clean = destinationName.toLowerCase().trim();
  if (clean.includes('journal') || clean.includes('newsletter')) return 0;
  
  // 1. Check in extra custom trips or active destinations or defaults
  const activeTrips = typeof window !== 'undefined' ? getActiveDestinations() : destinations;
  const allTrips = [...extraTrips, ...activeTrips, ...destinations];
  const matched = allTrips.find(t => {
    if (!t) return false;
    const titleMatch = t.title && (t.title.toLowerCase().includes(clean) || clean.includes(t.title.toLowerCase()));
    const locMatch = t.location && (clean.includes(t.location.toLowerCase()) || t.location.toLowerCase().includes(clean));
    return titleMatch || locMatch;
  });

  if (matched && matched.price) {
    if (typeof matched.price === 'number') return matched.price;
    let inrRate = DEFAULT_EXCHANGE_RATES.INR;
    try {
      const cachedForex = typeof window !== 'undefined' ? localStorage.getItem('zentrevo_forex_cache') : null;
      if (cachedForex) {
        const parsedRate = JSON.parse(cachedForex)?.rate;
        if (parsedRate > 0) inrRate = parsedRate;
      }
    } catch {}
    const usdNum = convertPriceAmount(
      matched.price,
      'USD',
      { ...DEFAULT_EXCHANGE_RATES, INR: inrRate },
      'USD'
    );
    if (usdNum > 0) return usdNum >= 1 ? Math.round(usdNum) : Number(usdNum.toFixed(2));
  }

  // 2. Keyword fallback matching
  if (clean.includes('kashmir')) return 1720;
  if (clean.includes('amalfi') || clean.includes('italy')) return 2450;
  if (clean.includes('kyoto') || clean.includes('japan')) return 3100;
  if (clean.includes('swiss') || clean.includes('alps') || clean.includes('switzerland')) return 2890;
  if (clean.includes('cappadocia') || clean.includes('turkey')) return 1750;
  if (clean.includes('reykjavik') || clean.includes('iceland') || clean.includes('aurora')) return 3400;
  if (clean.includes('bali') || clean.includes('ubud') || clean.includes('uluwatu')) return 1980;
  if (clean.includes('udaipur') || clean.includes('mewar')) return 1850;
  if (clean.includes('ladakh') || clean.includes('nubra')) return 2200;
  if (clean.includes('kerala')) return 1650;

  return 2500; // Default bespoke voyage baseline
};

const STORAGE_KEY_BLOGS = 'zentrevo_active_blogs';
const CLOUD_SYNC_BLOGS_KEY = 'zentrevo_blogs_cloud_synced';

export const getActiveBlogArticles = () => {
  if (typeof window === 'undefined') return blogArticles;
  try {
    const stored = localStorage.getItem(STORAGE_KEY_BLOGS);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Unable to load active blog articles from localStorage:', e);
  }
  return blogArticles;
};

export const syncBlogArticlesFromCloud = async () => {
  if (typeof window === 'undefined') {
    return { synced: false, articles: blogArticles };
  }
  try {
    const res = await fetch('/api/blogs', { cache: 'no-store' });
    if (!res.ok) {
      return { synced: false, articles: getActiveBlogArticles() };
    }
    const data = await res.json();
    if (!data?.success) {
      return { synced: false, articles: getActiveBlogArticles() };
    }

    if (data.customized && Array.isArray(data.articles) && data.articles.length > 0) {
      const serialized = JSON.stringify(data.articles);
      const current = localStorage.getItem(STORAGE_KEY_BLOGS);
      localStorage.setItem(CLOUD_SYNC_BLOGS_KEY, 'true');

      if (current !== serialized) {
        localStorage.setItem(STORAGE_KEY_BLOGS, serialized);
        window.dispatchEvent(new CustomEvent('zentrevo_blogs_updated', { detail: data.articles }));
      }
      return {
        synced: true,
        customized: true,
        source: data.source,
        articles: data.articles
      };
    }

    // Cloud is in clean default state
    if (localStorage.getItem(CLOUD_SYNC_BLOGS_KEY) === 'true' && localStorage.getItem(STORAGE_KEY_BLOGS)) {
      localStorage.removeItem(STORAGE_KEY_BLOGS);
      localStorage.removeItem(CLOUD_SYNC_BLOGS_KEY);
      window.dispatchEvent(new CustomEvent('zentrevo_blogs_updated', { detail: blogArticles }));
    }

    return {
      synced: true,
      customized: false,
      source: data.source,
      articles: getActiveBlogArticles()
    };
  } catch (e) {
    console.warn('Cloud blogs sync notice:', e?.message || e);
    return { synced: false, articles: getActiveBlogArticles() };
  }
};

export const saveActiveBlogArticles = async (newArticles) => {
  if (typeof window === 'undefined') return { localSaved: false, cloudSaved: false };

  // Cloud-first: journal edits must reach every public visitor, not just this browser.
  try {
    const res = await fetch('/api/blogs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articles: newArticles })
    });
    const data = await res.json().catch(() => ({}));
    if (!(res.ok && data.success)) {
      return { localSaved: false, cloudSaved: false, message: data.message || 'Cloud save failed' };
    }
    try {
      localStorage.setItem(STORAGE_KEY_BLOGS, JSON.stringify(newArticles));
      localStorage.setItem(CLOUD_SYNC_BLOGS_KEY, 'true');
      window.dispatchEvent(new CustomEvent('zentrevo_blogs_updated', { detail: newArticles }));
    } catch (e) {
      console.error('Failed to mirror blogs to local cache after cloud save:', e);
    }
    return { localSaved: true, cloudSaved: true, source: data.source };
  } catch (e) {
    console.warn('Cloud blogs save failed:', e?.message || e);
    return { localSaved: false, cloudSaved: false, message: e?.message };
  }
};

export const resetActiveBlogArticles = async () => {
  try {
    const res = await fetch('/api/blogs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' })
    });
    const data = await res.json().catch(() => ({}));
    const cloudReset = !!(res.ok && data.success);
    if (cloudReset && typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_KEY_BLOGS);
        localStorage.removeItem(CLOUD_SYNC_BLOGS_KEY);
        window.dispatchEvent(new CustomEvent('zentrevo_blogs_updated', { detail: blogArticles }));
      } catch {}
    }
    return { localReset: cloudReset, cloudReset, source: data.source };
  } catch (e) {
    return { localReset: false, cloudReset: false, message: e?.message };
  }
};
