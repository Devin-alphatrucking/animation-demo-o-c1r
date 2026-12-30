/**
 * Ahmedabad localities used for searching and for detecting the area named in an address.
 * `aliases` are alternative spellings seen in addresses. Order matters for detection:
 * longer / more specific names are tried first (e.g. "South Bopal" before "Bopal").
 */
export type Zone = "west" | "east" | "north" | "south" | "central" | "industrial";

export interface Area {
  id: string;
  name: string;
  zone: Zone;
  priority?: boolean;
  aliases?: string[];
}

export const AREAS: Area[] = [
  // Priority areas
  { id: "south-bopal", name: "South Bopal", zone: "west", priority: true, aliases: ["s. bopal", "s bopal", "south-bopal"] },
  { id: "bopal", name: "Bopal", zone: "west", priority: true },
  { id: "ambli", name: "Ambli", zone: "west", priority: true, aliases: ["ambali"] },
  { id: "ghuma", name: "Ghuma", zone: "west", priority: true, aliases: ["ghuma gam"] },

  // West
  { id: "shela", name: "Shela", zone: "west" },
  { id: "sanand", name: "Sanand", zone: "west" },
  { id: "satellite", name: "Satellite", zone: "west" },
  { id: "vastrapur", name: "Vastrapur", zone: "west" },
  { id: "bodakdev", name: "Bodakdev", zone: "west" },
  { id: "thaltej", name: "Thaltej", zone: "west" },
  { id: "prahlad-nagar", name: "Prahlad Nagar", zone: "west", aliases: ["prahladnagar"] },
  { id: "sg-highway", name: "SG Highway", zone: "west", aliases: ["s.g. highway", "s g highway", "sarkhej gandhinagar highway", "s.g.highway"] },
  { id: "science-city", name: "Science City", zone: "west" },
  { id: "sola", name: "Sola", zone: "west" },
  { id: "gota", name: "Gota", zone: "west" },
  { id: "ghatlodia", name: "Ghatlodia", zone: "west" },
  { id: "memnagar", name: "Memnagar", zone: "west" },
  { id: "gurukul", name: "Gurukul", zone: "west" },
  { id: "jodhpur", name: "Jodhpur", zone: "west", aliases: ["jodhpur gam", "jodhpur cross road"] },
  { id: "vejalpur", name: "Vejalpur", zone: "west" },
  { id: "makarba", name: "Makarba", zone: "west" },
  { id: "sarkhej", name: "Sarkhej", zone: "west" },
  { id: "juhapura", name: "Juhapura", zone: "west" },
  { id: "navrangpura", name: "Navrangpura", zone: "west" },
  { id: "naranpura", name: "Naranpura", zone: "west" },
  { id: "ellisbridge", name: "Ellisbridge", zone: "west", aliases: ["ellis bridge"] },
  { id: "paldi", name: "Paldi", zone: "west" },
  { id: "vasna", name: "Vasna", zone: "west" },
  { id: "ambawadi", name: "Ambawadi", zone: "west" },
  { id: "ashram-road", name: "Ashram Road", zone: "west" },
  { id: "usmanpura", name: "Usmanpura", zone: "west" },
  { id: "nava-vadaj", name: "Nava Vadaj", zone: "west", aliases: ["navavadaj", "vadaj"] },
  { id: "ranip", name: "Ranip", zone: "west" },

  // North
  { id: "chandkheda", name: "Chandkheda", zone: "north" },
  { id: "motera", name: "Motera", zone: "north" },
  { id: "sabarmati", name: "Sabarmati", zone: "north" },
  { id: "tragad", name: "Tragad", zone: "north" },

  // Central / old city
  { id: "shahibaug", name: "Shahibaug", zone: "central", aliases: ["shahibag"] },
  { id: "asarwa", name: "Asarwa", zone: "central" },
  { id: "kalupur", name: "Kalupur", zone: "central" },
  { id: "relief-road", name: "Relief Road", zone: "central" },
  { id: "lal-darwaja", name: "Lal Darwaja", zone: "central", aliases: ["lal darwaza"] },
  { id: "jamalpur", name: "Jamalpur", zone: "central" },
  { id: "khadia", name: "Khadia", zone: "central" },
  { id: "dariyapur", name: "Dariyapur", zone: "central" },

  // East
  { id: "naroda", name: "Naroda", zone: "east" },
  { id: "nikol", name: "Nikol", zone: "east" },
  { id: "bapunagar", name: "Bapunagar", zone: "east" },
  { id: "saraspur", name: "Saraspur", zone: "east" },
  { id: "rakhial", name: "Rakhial", zone: "east" },
  { id: "amraiwadi", name: "Amraiwadi", zone: "east" },
  { id: "khokhra", name: "Khokhra", zone: "east" },
  { id: "hatkeshwar", name: "Hatkeshwar", zone: "east" },
  { id: "vastral", name: "Vastral", zone: "east" },
  { id: "ramol", name: "Ramol", zone: "east" },
  { id: "krishnanagar", name: "Krishnanagar", zone: "east", aliases: ["krishna nagar"] },
  { id: "thakkarbapa-nagar", name: "Thakkarbapa Nagar", zone: "east", aliases: ["thakkar bapa nagar"] },

  // South
  { id: "maninagar", name: "Maninagar", zone: "south" },
  { id: "isanpur", name: "Isanpur", zone: "south" },
  { id: "ghodasar", name: "Ghodasar", zone: "south" },
  { id: "narol", name: "Narol", zone: "south" },
  { id: "lambha", name: "Lambha", zone: "south" },
  { id: "danilimda", name: "Danilimda", zone: "south" },
  { id: "behrampura", name: "Behrampura", zone: "south" },
  { id: "chandola", name: "Chandola", zone: "south" },

  // Industrial
  { id: "vatva-gidc", name: "Vatva GIDC", zone: "industrial", aliases: ["vatva", "g.i.d.c. vatva", "gidc vatva"] },
  { id: "odhav-gidc", name: "Odhav GIDC", zone: "industrial", aliases: ["odhav", "gidc odhav", "g.i.d.c. odhav"] },
  { id: "naroda-gidc", name: "Naroda GIDC", zone: "industrial", aliases: ["gidc naroda", "naroda g.i.d.c.", "g.i.d.c. naroda"] },
  { id: "changodar", name: "Changodar", zone: "industrial", aliases: ["changodar gidc"] },
  { id: "sanand-gidc", name: "Sanand GIDC", zone: "industrial", aliases: ["gidc sanand"] },
  { id: "kathwada-gidc", name: "Kathwada GIDC", zone: "industrial", aliases: ["kathwada"] },
  { id: "aslali", name: "Aslali", zone: "industrial" },
];

export const PRIORITY_AREAS = AREAS.filter((a) => a.priority);
export const AREA_BY_ID = new Map(AREAS.map((a) => [a.id, a]));
export const AREA_BY_NAME = new Map(AREAS.map((a) => [a.name.toLowerCase(), a]));

/** Rough bounding box of greater Ahmedabad (incl. Bopal/Ghuma/Shela and the GIDC estates). */
export const AHMEDABAD_BOUNDS = {
  low: { latitude: 22.88, longitude: 72.38 },
  high: { latitude: 23.17, longitude: 72.75 },
};

export function isInAhmedabadBounds(lat?: number | null, lng?: number | null): boolean {
  if (lat == null || lng == null) return false;
  return (
    lat >= AHMEDABAD_BOUNDS.low.latitude &&
    lat <= AHMEDABAD_BOUNDS.high.latitude &&
    lng >= AHMEDABAD_BOUNDS.low.longitude &&
    lng <= AHMEDABAD_BOUNDS.high.longitude
  );
}

/** Industrial estates match before their parent locality ("Naroda GIDC" before "Naroda"). */
const DETECTION_ORDER = (() => {
  const terms: { term: string; area: Area }[] = [];
  for (const a of AREAS) {
    terms.push({ term: a.name.toLowerCase(), area: a });
    for (const al of a.aliases ?? []) terms.push({ term: al.toLowerCase(), area: a });
  }
  return terms.sort((x, y) => y.term.length - x.term.length);
})();

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Returns the area named in an address, or null. Only what the address says counts:
 * nothing is guessed from the search query.
 */
export function detectArea(address?: string | null): Area | null {
  if (!address) return null;
  const text = ` ${address.toLowerCase().replace(/[,\n]+/g, " , ")} `;
  for (const { term, area } of DETECTION_ORDER) {
    const re = new RegExp(`(^|[^a-z])${escapeRe(term)}([^a-z]|$)`);
    if (re.test(text)) return area;
  }
  return null;
}
