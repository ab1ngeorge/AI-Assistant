/**
 * Intent Detection for Natural Language Queries
 * Determines whether a query is about:
 * - PERSON: HOD, faculty, staff, principal names
 * - LOCATION: Where something is, distance, directions
 * - INFO: Fees, admission, placements, etc.
 */

export type QueryIntent = 'person' | 'location' | 'info' | 'greeting' | 'unknown';

// Person-related keywords (HIGH PRIORITY)
const PERSON_KEYWORDS = [
    // English
    'hod', 'head of department', 'head of the department',
    'professor', 'prof', 'faculty', 'teacher', 'staff', 'sir', 'madam', 'mam',
    'principal', 'director', 'dean', 'warden',
    'name', 'who is', 'who\'s', 'who are',
    'contact', 'email', 'phone', 'mobile', 'number',
    // Manglish
    'aaranu', 'aaru', 'ara', 'peru', 'pera', 'aru', 'inte peru', 'inte name',
    'aara', 'aar', 'sir inte', 'teacher inte',
    // Malayalam
    'ആര്', 'ആരാണ്', 'പേര്', 'പേരെന്ത', 'ആരാ', 'ടീച്ചർ'
];

// Location/distance keywords
const LOCATION_KEYWORDS = [
    // English
    'where', 'where is', 'where\'s', 'location', 'direction', 'directions',
    'how far', 'distance', 'near', 'nearest', 'close', 'closest',
    'walk', 'reach', 'get to', 'way to', 'how do i get', 'take me',
    'navigate', 'map', 'route',
    // Manglish
    'evide', 'evidey', 'evidanu', 'ethra doore', 'ethra duram',
    'engane pokum', 'engane ponam', 'vazhi', 'aduthu', 'aduthulla',
    // Malayalam
    'എവിടെ', 'എവിടെയാണ്', 'എത്ര ദൂരം', 'എങ്ങനെ പോകും', 'വഴി'
];

// Info/general keywords
const INFO_KEYWORDS = [
    'fee', 'fees', 'admission', 'apply', 'eligibility', 'placement', 'placements',
    'salary', 'package', 'hostel', 'accommodation', 'syllabus', 'course', 'branch',
    'scholarship', 'keam', 'rank', 'cutoff', 'bus', 'timing', 'time'
];

// Greeting patterns
const GREETING_PATTERNS = [
    'hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening',
    'namaste', 'namaskaram', 'hai', 'helo', 'ഹലോ', 'നമസ്കാരം'
];

/**
 * Main intent detection function
 * Uses weighted scoring to determine the most likely intent
 */
export function detectIntent(query: string): QueryIntent {
    const queryLower = query.toLowerCase().trim();

    // Check greetings first (exact or start match)
    if (GREETING_PATTERNS.some(g => queryLower === g || queryLower.startsWith(g + ' '))) {
        return 'greeting';
    }

    // Calculate scores for each intent
    let personScore = 0;
    let locationScore = 0;
    let infoScore = 0;

    // Person keywords check
    for (const keyword of PERSON_KEYWORDS) {
        if (queryLower.includes(keyword)) {
            personScore += keyword.length > 3 ? 3 : 2; // Longer keywords get higher score
        }
    }

    // Location keywords check
    for (const keyword of LOCATION_KEYWORDS) {
        if (queryLower.includes(keyword)) {
            locationScore += keyword.length > 4 ? 3 : 2;
        }
    }

    // Info keywords check  
    for (const keyword of INFO_KEYWORDS) {
        if (queryLower.includes(keyword)) {
            infoScore += 2;
        }
    }

    // Special cases: If query contains BOTH department/cse AND person keywords, prioritize person
    const hasDepartmentMention = /cse|ece|eee|mech|civil|department|dept/.test(queryLower);
    const hasPersonWord = personScore > 0;

    if (hasDepartmentMention && hasPersonWord) {
        personScore += 5; // Boost person score when asking about department + person
    }

    // Return highest scoring intent
    const maxScore = Math.max(personScore, locationScore, infoScore);

    if (maxScore === 0) {
        return 'unknown';
    }

    if (personScore === maxScore) {
        return 'person';
    }
    if (locationScore === maxScore) {
        return 'location';
    }
    if (infoScore === maxScore) {
        return 'info';
    }

    return 'unknown';
}

/**
 * Extract department from query
 */
export function extractDepartment(query: string): string | null {
    const queryLower = query.toLowerCase();

    const departmentMappings: Record<string, string[]> = {
        'cse': ['cse', 'cs', 'computer science', 'computer', 'software', 'it', 'information technology'],
        'ece': ['ece', 'ec', 'electronics', 'communication', 'electronics and communication'],
        'eee': ['eee', 'ee', 'electrical', 'electronics and electrical'],
        'me': ['me', 'mech', 'mechanical', 'automobile'],
        'ce': ['ce', 'civil', 'construction'],
    };

    for (const [dept, keywords] of Object.entries(departmentMappings)) {
        if (keywords.some(kw => queryLower.includes(kw))) {
            return dept;
        }
    }

    return null;
}

/**
 * Check if the query is specifically asking about a person
 */
export function isPersonQuery(query: string): boolean {
    return detectIntent(query) === 'person';
}

/**
 * Check if the query is specifically about location/distance
 */
export function isLocationIntent(query: string): boolean {
    return detectIntent(query) === 'location';
}

/**
 * Get relevant URL for person queries
 */
export function getPersonQueryUrl(query: string): string {
    const dept = extractDepartment(query);

    const deptUrls: Record<string, string> = {
        'cse': 'https://lbscek.ac.in/computer-science-engineering-2/',
        'ece': 'https://lbscek.ac.in/electronics-communication-engineering/',
        'eee': 'https://lbscek.ac.in/electrical-electronics-engineering/',
        'me': 'https://lbscek.ac.in/mechanical-engineering/',
        'ce': 'https://lbscek.ac.in/civil-engineering/',
    };

    if (dept && deptUrls[dept]) {
        return deptUrls[dept];
    }

    // If asking about principal
    if (query.toLowerCase().includes('principal')) {
        return 'https://lbscek.ac.in/principal/';
    }

    // Default to homepage
    return 'https://lbscek.ac.in/';
}
