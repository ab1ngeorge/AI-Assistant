/**
 * Live Website Data Fetcher for LBS College Website (lbscek.ac.in)
 * Fetches real-time information using CORS proxy
 */

// CORS proxies to bypass browser restrictions (tried in order)
const CORS_PROXIES = [
    'https://corsproxy.io/?',
    'https://api.allorigins.win/raw?url=',
    'https://cors-anywhere.herokuapp.com/',
];

// URL mapping for different query types - includes variations and common typos
const URL_MAPPING: Record<string, string> = {
    // CSE / IT
    'cse': 'https://lbscek.ac.in/computer-science-engineering-2/',
    'csc': 'https://lbscek.ac.in/computer-science-engineering-2/', // common typo
    'cs': 'https://lbscek.ac.in/computer-science-engineering-2/',
    'computer science': 'https://lbscek.ac.in/computer-science-engineering-2/',
    'computer': 'https://lbscek.ac.in/computer-science-engineering-2/',
    'it': 'https://lbscek.ac.in/computer-science-engineering-2/',
    'software': 'https://lbscek.ac.in/computer-science-engineering-2/',

    // Mechanical
    'mechanical': 'https://lbscek.ac.in/mechanical-engineering/',
    'mech': 'https://lbscek.ac.in/mechanical-engineering/',
    'me': 'https://lbscek.ac.in/mechanical-engineering/',
    'automobile': 'https://lbscek.ac.in/mechanical-engineering/',

    // ECE
    'ece': 'https://lbscek.ac.in/electronics-communication-engineering/',
    'ec': 'https://lbscek.ac.in/electronics-communication-engineering/',
    'electronics': 'https://lbscek.ac.in/electronics-communication-engineering/',
    'communication': 'https://lbscek.ac.in/electronics-communication-engineering/',

    // EEE
    'eee': 'https://lbscek.ac.in/electrical-electronics-engineering/',
    'ee': 'https://lbscek.ac.in/electrical-electronics-engineering/',
    'electrical': 'https://lbscek.ac.in/electrical-electronics-engineering/',

    // Civil
    'civil': 'https://lbscek.ac.in/civil-engineering/',
    'ce': 'https://lbscek.ac.in/civil-engineering/',
    'construction': 'https://lbscek.ac.in/civil-engineering/',

    // Others
    'principal': 'https://lbscek.ac.in/principal/',
    'director': 'https://lbscek.ac.in/director/',
    'admission': 'https://lbscek.ac.in/admission-procedure/',
    'fee': 'https://lbscek.ac.in/fee-structure/',
    'fees': 'https://lbscek.ac.in/fee-structure/',
    'placement': 'https://lbscek.ac.in/career-guidance-placement-unit-cgpu/',
    'contact': 'https://lbscek.ac.in/contact-2/',
};

// Cache to avoid repeated fetches
const fetchCache: Map<string, { data: string; timestamp: number }> = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Determine which URL to fetch based on query - prioritizes MOST SPECIFIC match
 */
export function getRelevantUrls(query: string): string[] {
    const queryLower = query.toLowerCase();

    // Find all matching keywords with their lengths (longer = more specific)
    const matches: { keyword: string; url: string; length: number }[] = [];

    for (const [keyword, url] of Object.entries(URL_MAPPING)) {
        if (queryLower.includes(keyword)) {
            matches.push({ keyword, url, length: keyword.length });
        }
    }

    if (matches.length === 0) return [];

    // Sort by keyword length (longest/most specific first)
    matches.sort((a, b) => b.length - a.length);

    // Return unique URLs, prioritizing most specific match
    const seen = new Set<string>();
    const result: string[] = [];

    for (const match of matches) {
        if (!seen.has(match.url)) {
            seen.add(match.url);
            result.push(match.url);
            if (result.length >= 1) break; // Only return 1 URL to avoid confusion
        }
    }

    console.log('[WebsiteFetcher] Query:', queryLower, '| Best match:', matches[0]?.keyword, '| URL:', result[0]);

    return result;
}

/**
 * Clean HTML and extract text content
 */
function cleanHtml(html: string): string {
    let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
    text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    text = text.replace(/<[^>]+>/g, ' ');
    text = text.replace(/&nbsp;/g, ' ');
    text = text.replace(/&amp;/g, '&');
    text = text.replace(/\s+/g, ' ').trim();
    return text;
}

/**
 * Extract structured HOD/faculty data
 */
function extractStructuredData(html: string): Record<string, string> {
    const data: Record<string, string> = {};
    const text = cleanHtml(html);

    console.log('[WebsiteFetcher] Text length:', text.length);

    // Try multiple HOD patterns (flexible matching)
    const hodPatterns = [
        /HOD\s+(?:Dr\.?|Prof\.?)\s*([A-Za-z\s\.]+?)(?:\s+Professor|\s+Mobile|\s+Ph)/i,
        /HOD\s+([A-Za-z\s\.]+?)(?:\s+Professor|\s+Mobile)/i,
        /Head of Department[:\s]+(?:Dr\.?|Prof\.?)\s*([A-Za-z\s\.]+)/i,
    ];

    for (const pattern of hodPatterns) {
        const match = text.match(pattern);
        if (match && match[1]) {
            data['HOD Name'] = match[1].trim().replace(/\s+/g, ' ');
            console.log('[WebsiteFetcher] Found HOD:', data['HOD Name']);
            break;
        }
    }

    // Mobile number - look for 10 digit Indian numbers
    const mobileMatch = text.match(/Mobile\s*:?\s*([\d\s]{10,})/i);
    if (mobileMatch) {
        data['HOD Mobile'] = mobileMatch[1].replace(/\s/g, '').trim();
        console.log('[WebsiteFetcher] Found Mobile:', data['HOD Mobile']);
    }

    // Email - look for any lbscek.ac.in email
    const emailMatch = text.match(/([a-zA-Z0-9._]+@lbscek\.ac\.in)/i);
    if (emailMatch) {
        data['HOD Email'] = emailMatch[1].trim();
        console.log('[WebsiteFetcher] Found Email:', data['HOD Email']);
    }

    return data;
}

/**
 * Fetch with CORS proxy and timeout
 * Each proxy gets its own timeout to prevent early abort
 */
async function fetchWithProxy(url: string, timeout: number = 12000): Promise<string> {
    // Check cache first
    const cached = fetchCache.get(url);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
        console.log('[WebsiteFetcher] Using cached data for:', url);
        return cached.data;
    }

    // Try each proxy with its own timeout
    for (const proxy of CORS_PROXIES) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        try {
            const proxyUrl = proxy + encodeURIComponent(url);

            const response = await fetch(proxyUrl, {
                signal: controller.signal,
                headers: { 'Accept': 'text/html' }
            });

            clearTimeout(timeoutId);

            if (response.ok) {
                const html = await response.text();
                // Cache the result
                fetchCache.set(url, { data: html, timestamp: Date.now() });
                console.log('[WebsiteFetcher] ✅ Fetched via:', proxy);
                return html;
            }
        } catch (e) {
            clearTimeout(timeoutId);
            // Only log if not an abort (timeout is expected behavior)
            if ((e as Error).name !== 'AbortError') {
                console.warn('[WebsiteFetcher] Proxy error:', proxy);
            }
        }
    }

    throw new Error('All proxies failed');
}

/**
 * Fetch live data from college website
 */
export async function fetchWebsiteData(query: string): Promise<{
    content: string;
    structured: Record<string, string>;
    sourceUrl: string;
    success: boolean;
}> {
    const urls = getRelevantUrls(query);

    if (urls.length === 0) {
        return { content: '', structured: {}, sourceUrl: '', success: false };
    }

    let allContent = '';
    let allStructured: Record<string, string> = {};
    let sourceUrl = urls[0];

    for (const url of urls) {
        try {
            console.log(`[WebsiteFetcher] Fetching: ${url}`);
            const html = await fetchWithProxy(url);

            const textContent = cleanHtml(html);
            allContent += `\n[From ${url}]:\n${textContent.slice(0, 2000)}\n`;

            const structured = extractStructuredData(html);
            allStructured = { ...allStructured, ...structured };
            sourceUrl = url;

            console.log('[WebsiteFetcher] Extracted:', structured);
        } catch (error) {
            console.warn(`[WebsiteFetcher] Failed to fetch ${url}:`, error);
        }
    }

    return {
        content: allContent.slice(0, 4000),
        structured: allStructured,
        sourceUrl,
        success: allContent.length > 100 || Object.keys(allStructured).length > 0
    };
}

/**
 * Format website context for AI
 */
export function formatWebsiteContext(data: {
    content: string;
    structured: Record<string, string>;
    sourceUrl: string;
}): string {
    let context = `[LIVE DATA from ${data.sourceUrl}]\n\n`;

    if (Object.keys(data.structured).length > 0) {
        context += "EXTRACTED DATA:\n";
        for (const [key, value] of Object.entries(data.structured)) {
            // Use key: value format that fallback can parse
            context += `${key}: ${value}\n`;
        }
        context += "\n";
    }

    if (data.content) {
        context += "RAW CONTENT:\n" + data.content.slice(0, 1500);
    }

    return context;
}

/**
 * Check if should fetch from website
 * DISABLED: CORS proxies are unreliable. Using local knowledge base instead.
 * The local data in collegeKnowledgeBase.json and hodData.ts is comprehensive.
 */
export function shouldFetchFromWebsite(_query: string): boolean {
    // Website fetching disabled - rely on local knowledge base
    // Uncomment below to re-enable if you set up a proper backend proxy
    return false;

    /*
    const queryLower = query.toLowerCase();
    const keywords = [
        'hod', 'head', 'professor', 'faculty', 'teacher', 'staff', 'sir', 'madam',
        'principal', 'director', 'name', 'who',
        'fee', 'fees', 'admission',
        'placement', 'contact', 'phone', 'email',
        'department', 'course'
    ];
    return keywords.some(kw => queryLower.includes(kw));
    */
}
