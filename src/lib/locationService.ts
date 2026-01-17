/**
 * Campus Location Service with GPS Coordinates
 * Provides distance calculations from user's current position to campus locations
 */

import { calculateDistance, formatDistance, estimateWalkingTime } from '../hooks/useGeolocation';

// GPS Coordinates for all campus locations
// These are approximate locations based on the campus layout
export interface LocationWithCoords {
    id: string;
    name: string;
    malayalamName: string;
    category: 'admin' | 'academic' | 'facility' | 'hostel' | 'sports' | 'amenity';
    description: string;
    mapsUrl: string;
    keywords: string[];
    latitude: number;
    longitude: number;
    floor?: string;
    timings?: string;
}

// LBS College Campus GPS coordinates (extracted from Google Maps URLs)
export const CAMPUS_LOCATIONS_WITH_GPS: LocationWithCoords[] = [
    // 🏛️ MAIN CAMPUS & ADMINISTRATION
    {
        id: "main-entrance",
        name: "LBS College of Engineering - Main Entrance",
        malayalamName: "LBS കോളേജ് - പ്രധാന കവാടം",
        category: "admin",
        description: "Main entrance gate with security check. Starting point for campus navigation.",
        mapsUrl: "https://maps.app.goo.gl/MgJURkMksGx7neiZ8",
        keywords: ["main", "entrance", "gate", "entry", "college", "lbs", "front", "security"],
        latitude: 12.5015,
        longitude: 75.0820,
    },
    {
        id: "academic-block",
        name: "Administrative Block",
        malayalamName: "അഡ്മിനിസ്ട്രേറ്റീവ് ബ്ലോക്ക്",
        category: "admin",
        description: "Main administrative building with Principal's office and administrative offices.",
        mapsUrl: "https://maps.app.goo.gl/2PvfbFGAkUFjFBjS6",
        keywords: ["admin", "office", "principal", "administration", "block"],
        latitude: 12.5010,
        longitude: 75.0815,
    },

    // 🎓 DEPARTMENTS
    {
        id: "cse-it-dept",
        name: "Computer Science & IT Department",
        malayalamName: "കമ്പ്യൂട്ടർ സയൻസ് & ഐടി വിഭാഗം",
        category: "academic",
        description: "CSE and IT department with programming labs, project rooms, and faculty offices.",
        mapsUrl: "https://maps.app.goo.gl/y7epqn9H51K4fBBJ8",
        keywords: ["cse", "cs", "computer", "it", "programming", "software", "coding", "department"],
        latitude: 12.5005,
        longitude: 75.0805,
    },
    {
        id: "mech-dept",
        name: "Mechanical Engineering Department",
        malayalamName: "മെക്കാനിക്കൽ എഞ്ചിനീയറിംഗ് വിഭാഗം",
        category: "academic",
        description: "Mechanical Engineering with workshops, CAD labs, and manufacturing facilities.",
        mapsUrl: "https://maps.app.goo.gl/ZpHNZt62DzfHEMWWA",
        keywords: ["mechanical", "mech", "me", "workshop", "automobile", "production", "department"],
        latitude: 12.5002,
        longitude: 75.0818,
    },
    {
        id: "ece-dept",
        name: "Electronics & Communication Department",
        malayalamName: "ഇലക്ട്രോണിക്സ് & കമ്മ്യൂണിക്കേഷൻ വിഭാഗം",
        category: "academic",
        description: "ECE department with electronics labs, communication systems, and VLSI facilities.",
        mapsUrl: "https://maps.app.goo.gl/2PvfbFGAkUFjFBjS6",
        keywords: ["ece", "electronics", "communication", "ec", "vlsi", "signal", "department"],
        latitude: 12.5008,
        longitude: 75.0812,
    },
    {
        id: "eee-dept",
        name: "Electrical & Electronics Department",
        malayalamName: "ഇലക്ട്രിക്കൽ & ഇലക്ട്രോണിക്സ് വിഭാഗം",
        category: "academic",
        description: "EEE department with power systems lab, electrical machines, and control systems.",
        mapsUrl: "https://maps.app.goo.gl/2PvfbFGAkUFjFBjS6",
        keywords: ["eee", "electrical", "power", "ee", "motors", "transformer", "department"],
        latitude: 12.5007,
        longitude: 75.0810,
    },
    {
        id: "civil-dept",
        name: "Civil Engineering Department",
        malayalamName: "സിവിൽ എഞ്ചിനീയറിംഗ് വിഭാഗം",
        category: "academic",
        description: "Civil Engineering with structural lab, survey equipment, and construction materials lab.",
        mapsUrl: "https://maps.app.goo.gl/zeqxnoZuk7fuG6iQ9",
        keywords: ["civil", "ce", "construction", "building", "survey", "structural", "department"],
        latitude: 12.4998,
        longitude: 75.0808,
    },

    // 🔬 ACADEMIC FACILITIES
    {
        id: "central-library",
        name: "Central Library",
        malayalamName: "കേന്ദ്ര ലൈബ്രറി",
        category: "facility",
        description: "Central library with 50,000+ books, journals, digital resources, and reading rooms.",
        mapsUrl: "https://maps.app.goo.gl/uNePErUh3hs4kUWP9",
        keywords: ["library", "books", "reading", "study", "journal", "reference"],
        latitude: 12.5008,
        longitude: 75.0808,
        timings: "9:00 AM - 6:00 PM (Extended till 9 PM during exams)",
    },
    {
        id: "fab-lab",
        name: "Fab Lab",
        malayalamName: "ഫാബ് ലാബ്",
        category: "facility",
        description: "Fabrication lab with 3D printers, CNC machines, laser cutters for prototyping.",
        mapsUrl: "https://maps.app.goo.gl/3rz8e5WXZ3UytSze7",
        keywords: ["fab", "lab", "fabrication", "3d", "printer", "cnc", "prototype", "maker"],
        latitude: 12.5003,
        longitude: 75.0810,
    },
    {
        id: "computer-lab",
        name: "Main Computer Lab",
        malayalamName: "കമ്പ്യൂട്ടർ ലാബ്",
        category: "facility",
        description: "Computer laboratory with 100+ systems for programming and project work.",
        mapsUrl: "https://maps.app.goo.gl/jKVxbxhyhhuu5Bk5A",
        keywords: ["computer", "lab", "pc", "programming", "systems", "internet"],
        latitude: 12.5006,
        longitude: 75.0806,
    },

    // ⚽ SPORTS & RECREATION
    {
        id: "multipurpose-sports",
        name: "Multipurpose Sports Area",
        malayalamName: "മൾട്ടിപർപ്പസ് സ്പോർട്സ് ഏരിയ",
        category: "sports",
        description: "Indoor/outdoor area for basketball, volleyball, badminton and other sports.",
        mapsUrl: "https://maps.app.goo.gl/7udrNyuqcpqFt9QdA",
        keywords: ["sports", "multipurpose", "basketball", "volleyball", "badminton", "indoor", "court", "ground"],
        latitude: 12.5018,
        longitude: 75.0825,
    },
    {
        id: "football-ground",
        name: "Football Ground",
        malayalamName: "ഫുട്ബോൾ ഗ്രൗണ്ട്",
        category: "sports",
        description: "Football ground for matches and practice. Also used for college events.",
        mapsUrl: "https://maps.app.goo.gl/Ac3hF8A5NzUYAUXX9",
        keywords: ["football", "ground", "soccer", "sevens", "7s", "play", "field", "stadium"],
        latitude: 12.5020,
        longitude: 75.0830,
    },

    // 🏠 HOSTELS
    {
        id: "mens-hostel",
        name: "Men's Hostel",
        malayalamName: "ആൺകുട്ടികളുടെ ഹോസ്റ്റൽ",
        category: "hostel",
        description: "Boys hostel with 300+ beds, mess facility, WiFi, and common rooms.",
        mapsUrl: "https://maps.app.goo.gl/LsvhTeDypf263vEB7",
        keywords: ["boys", "hostel", "men", "accommodation", "room", "stay", "mens", "mh1", "mh2"],
        latitude: 12.5022,
        longitude: 75.0818,
    },
    {
        id: "ladies-hostel",
        name: "Shahanas Hostel (Ladies)",
        malayalamName: "ഷഹനാസ് ഹോസ്റ്റൽ",
        category: "hostel",
        description: "Girls hostel with 200+ beds. 24/7 security, warden on premises.",
        mapsUrl: "https://maps.app.goo.gl/YatNVBSMh2kk34N76",
        keywords: ["girls", "hostel", "ladies", "women", "shahanas", "accommodation", "room"],
        latitude: 12.4995,
        longitude: 75.0828,
    },

    // 🍽️ AMENITIES
    {
        id: "canteen",
        name: "College Canteen",
        malayalamName: "കോളേജ് കാന്റീൻ",
        category: "amenity",
        description: "Main canteen with breakfast, lunch, snacks at subsidized rates.",
        mapsUrl: "https://maps.app.goo.gl/rCmEM7mRmDZ5aGzx8",
        keywords: ["canteen", "food", "eat", "lunch", "breakfast", "snack", "tea", "coffee", "mess", "hungry"],
        latitude: 12.5000,
        longitude: 75.0820,
        timings: "8:00 AM - 6:00 PM",
    },
    {
        id: "malloc-cafe",
        name: "Malloc Cafe",
        malayalamName: "മാലോക് കഫേ",
        category: "amenity",
        description: "Popular student hangout and cafe for snacks and discussions.",
        mapsUrl: "https://maps.app.goo.gl/YSNeu8quVya8Q2rG7",
        keywords: ["malloc", "cafe", "hangout", "coffee", "snacks", "chill", "friends"],
        latitude: 12.5012,
        longitude: 75.0812,
    },
    {
        id: "sbi-atm",
        name: "SBI ATM",
        malayalamName: "SBI ATM",
        category: "amenity",
        description: "State Bank of India ATM for cash withdrawals.",
        mapsUrl: "https://maps.app.goo.gl/Bjvi4taHV9gabc3bA",
        keywords: ["atm", "sbi", "bank", "cash", "money", "withdraw"],
        latitude: 12.5013,
        longitude: 75.0817,
    },
    {
        id: "coop-society",
        name: "Co-Operative Society Store",
        malayalamName: "സഹകരണ സംഘം",
        category: "amenity",
        description: "Student store with stationery, lab records, drawing sheets, and essentials.",
        mapsUrl: "https://maps.app.goo.gl/vZdwXwC62odZn53G7",
        keywords: ["coop", "cooperative", "store", "shop", "stationery", "record", "book"],
        latitude: 12.5011,
        longitude: 75.0814,
    },
    {
        id: "reprographic-centre",
        name: "Reprographic Centre",
        malayalamName: "റിപ്രോഗ്രാഫിക് സെന്റർ",
        category: "facility",
        description: "Photocopying, printing, and document services.",
        mapsUrl: "https://maps.app.goo.gl/FZ72xAAczEwk2mgi7",
        keywords: ["xerox", "photocopy", "print", "reprographic", "copy", "document"],
        latitude: 12.5009,
        longitude: 75.0813,
    },
    {
        id: "bus-garage",
        name: "Bus Garage / Transport Area",
        malayalamName: "ബസ് ഗാരേജ്",
        category: "facility",
        description: "College bus parking and transport services.",
        mapsUrl: "https://maps.app.goo.gl/9WUemftWwmGohsRW8",
        keywords: ["bus", "garage", "transport", "parking", "vehicle"],
        latitude: 12.5025,
        longitude: 75.0815,
    },
    {
        id: "electrical-control",
        name: "Electrical Control Room",
        malayalamName: "ഇലക്ട്രിക്കൽ കൺട്രോൾ റൂം",
        category: "facility",
        description: "Main electrical control and power distribution room.",
        mapsUrl: "https://maps.app.goo.gl/NdGXX3SKfzGHnFnq8",
        keywords: ["electrical", "control", "power", "electricity", "switch"],
        latitude: 12.5004,
        longitude: 75.0816,
    },
    {
        id: "l-block",
        name: "L-Block",
        malayalamName: "എൽ-ബ്ലോക്ക്",
        category: "academic",
        description: "L-Block academic building with classrooms and labs.",
        mapsUrl: "https://maps.app.goo.gl/zeqxnoZuk7fuG6iQ9",
        keywords: ["l-block", "lblock", "block", "building", "classroom"],
        latitude: 12.4997,
        longitude: 75.0805,
    },
];

export interface NearbyLocation {
    location: LocationWithCoords;
    distanceMeters: number;
    distanceFormatted: string;
    walkingTime: string;
}

/**
 * Get all locations sorted by distance from user's current position
 */
export function getLocationsByDistance(
    userLat: number,
    userLon: number
): NearbyLocation[] {
    return CAMPUS_LOCATIONS_WITH_GPS.map(location => {
        const distance = calculateDistance(
            userLat, userLon,
            location.latitude, location.longitude
        );
        return {
            location,
            distanceMeters: distance,
            distanceFormatted: formatDistance(distance),
            walkingTime: estimateWalkingTime(distance),
        };
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/**
 * Find nearest location of a specific type/category
 */
export function findNearestByCategory(
    userLat: number,
    userLon: number,
    category: string
): NearbyLocation | null {
    const categoryLower = category.toLowerCase();

    // Map natural language to categories
    const categoryMappings: Record<string, string[]> = {
        'hostel': ['hostel'],
        'food': ['amenity'],
        'canteen': ['amenity'],
        'sports': ['sports'],
        'ground': ['sports'],
        'library': ['facility'],
        'lab': ['facility'],
        'department': ['academic'],
        'class': ['academic'],
        'office': ['admin'],
    };

    let matchingLocations = CAMPUS_LOCATIONS_WITH_GPS;

    // Filter by category mapping
    for (const [key, categories] of Object.entries(categoryMappings)) {
        if (categoryLower.includes(key)) {
            matchingLocations = CAMPUS_LOCATIONS_WITH_GPS.filter(
                loc => categories.includes(loc.category)
            );
            break;
        }
    }

    // Also filter by keywords
    matchingLocations = matchingLocations.filter(loc =>
        loc.keywords.some(kw => categoryLower.includes(kw)) ||
        loc.name.toLowerCase().includes(categoryLower) ||
        loc.category === categoryLower
    );

    if (matchingLocations.length === 0) {
        matchingLocations = CAMPUS_LOCATIONS_WITH_GPS;
    }

    const sorted = matchingLocations.map(location => {
        const distance = calculateDistance(
            userLat, userLon,
            location.latitude, location.longitude
        );
        return {
            location,
            distanceMeters: distance,
            distanceFormatted: formatDistance(distance),
            walkingTime: estimateWalkingTime(distance),
        };
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);

    return sorted[0] || null;
}

/**
 * Find a specific location by name/keyword
 */
export function findLocationByQuery(query: string): LocationWithCoords | null {
    const queryLower = query.toLowerCase();

    for (const location of CAMPUS_LOCATIONS_WITH_GPS) {
        if (location.keywords.some(kw => queryLower.includes(kw))) {
            return location;
        }
        if (location.name.toLowerCase().includes(queryLower)) {
            return location;
        }
    }

    return null;
}

/**
 * Calculate distance to a specific location
 */
export function getDistanceToLocation(
    userLat: number,
    userLon: number,
    locationQuery: string
): NearbyLocation | null {
    const location = findLocationByQuery(locationQuery);

    if (!location) return null;

    const distance = calculateDistance(
        userLat, userLon,
        location.latitude, location.longitude
    );

    return {
        location,
        distanceMeters: distance,
        distanceFormatted: formatDistance(distance),
        walkingTime: estimateWalkingTime(distance),
    };
}

/**
 * Check if query is asking about distance/location
 */
export function isDistanceQuery(query: string): boolean {
    const distanceKeywords = [
        'how far', 'distance', 'near', 'nearest', 'close', 'closest',
        'how long', 'walk', 'reach', 'get to', 'way to',
        'ethra doore', 'ethra duram', 'aduthu', 'aduthulla',
        'എത്ര ദൂരം', 'അടുത്ത്', 'എങ്ങനെ പോകും',
        'where is', 'evide', 'എവിടെ'
    ];

    const queryLower = query.toLowerCase();
    return distanceKeywords.some(kw => queryLower.includes(kw));
}

/**
 * Generate Google Maps directions URL from user location to destination
 * This creates a direct route link that opens in Google Maps
 */
export function getDirectionsUrl(
    userLat: number,
    userLon: number,
    destLat: number,
    destLon: number
): string {
    // Google Maps directions URL format: origin to destination
    return `https://www.google.com/maps/dir/${userLat},${userLon}/${destLat},${destLon}`;
}

/**
 * Format location info with distance and LIVE directions link
 * Uses user's current GPS position to calculate distance and generate navigation URL
 */
export function formatLocationResponseWithNav(
    nearby: NearbyLocation,
    userLat: number,
    userLon: number,
    language: 'en' | 'ml' | 'manglish' = 'en'
): string {
    const { location, distanceFormatted, walkingTime } = nearby;
    const directionsUrl = getDirectionsUrl(userLat, userLon, location.latitude, location.longitude);

    if (language === 'ml') {
        return `${location.malayalamName} നിങ്ങളിൽ നിന്ന് ${distanceFormatted} അകലെയാണ്.\nനടന്ന് ഏകദേശം ${walkingTime} എടുക്കും.\n\n🗺️ Route: ${directionsUrl}`;
    } else if (language === 'manglish') {
        return `${location.name} ningalil ninnu ${distanceFormatted} akaleyanu. Nadannu approximately ${walkingTime} edukum.\n\n🗺️ Route: ${directionsUrl}`;
    } else {
        return `${location.name} is ${distanceFormatted} from you (${walkingTime} walk).\n\n🗺️ Get Directions: ${directionsUrl}`;
    }
}

/**
 * Format location info with distance for chat response - includes Maps link for navigation
 */
export function formatLocationResponse(
    nearby: NearbyLocation,
    language: 'en' | 'ml' | 'manglish' = 'en'
): string {
    const { location, distanceFormatted, walkingTime } = nearby;

    if (language === 'ml') {
        return `${location.malayalamName} നിങ്ങളിൽ നിന്ന് ${distanceFormatted} അകലെയാണ്.\nനടന്ന് ഏകദേശം ${walkingTime} എടുക്കും.\n\n📍 Navigate: ${location.mapsUrl}`;
    } else if (language === 'manglish') {
        return `${location.name} ningalil ninnu ${distanceFormatted} akaleyanu. Nadannu approximately ${walkingTime} edukum.\n\n📍 Navigate: ${location.mapsUrl}`;
    } else {
        return `${location.name} is ${distanceFormatted} from you (${walkingTime} walk).\n\n📍 Navigate: ${location.mapsUrl}`;
    }
}

