/**
 * Static HOD and Faculty Data for LBS College
 * This is used as fallback when website fetching fails
 * Data should be updated periodically from lbscek.ac.in
 */

export interface HODInfo {
    name: string;
    designation: string;
    department: string;
    deptCode: string;
    mobile?: string;
    email?: string;
    phone?: string;
}

export const HOD_DATA: Record<string, HODInfo> = {
    'cse': {
        name: 'Dr. Manoj Kumar G',
        designation: 'Professor & HOD',
        department: 'Computer Science & Engineering',
        deptCode: 'CSE',
        mobile: '8547458075',
        email: 'hod.cse@lbscek.ac.in',
        phone: '04994-250795'
    },
    'ece': {
        name: 'Dr. Bindhu K',
        designation: 'Professor & HOD',
        department: 'Electronics & Communication Engineering',
        deptCode: 'ECE',
        email: 'hod.ece@lbscek.ac.in',
        phone: '04994-250799'
    },
    'eee': {
        name: 'Dr. Jaseena K U',
        designation: 'Associate Professor & HOD',
        department: 'Electrical & Electronics Engineering',
        deptCode: 'EEE',
        email: 'hod.eee@lbscek.ac.in',
        phone: '04994-250799'
    },
    'mech': {
        name: 'Dr. Noorul Haq A',
        designation: 'Professor & HOD',
        department: 'Mechanical Engineering',
        deptCode: 'ME',
        email: 'hod.me@lbscek.ac.in',
        phone: '04994-250799'
    },
    'civil': {
        name: 'Dr. Ajesh K Abraham',
        designation: 'Associate Professor & HOD',
        department: 'Civil Engineering',
        deptCode: 'CE',
        email: 'hod.ce@lbscek.ac.in',
        phone: '04994-250799'
    }
};

// Department keyword to code mapping - use longer keywords first
const DEPT_KEYWORDS: [string, string][] = [
    // Civil - check first (longer matches)
    ['civil engineering', 'civil'],
    ['civil', 'civil'],

    // CSE/IT
    ['computer science', 'cse'],
    ['computer', 'cse'],
    ['software', 'cse'],
    ['cse', 'cse'],
    ['csc', 'cse'],

    // ECE
    ['electronics', 'ece'],
    ['communication', 'ece'],
    ['ece', 'ece'],

    // EEE  
    ['electrical', 'eee'],
    ['eee', 'eee'],

    // Mechanical - at end to avoid 'me' matching 'name'
    ['mechanical', 'mech'],
    ['mech', 'mech'],
];

/**
 * Find HOD info from query - uses word boundary matching
 */
export function findHODFromQuery(query: string): HODInfo | null {
    const q = query.toLowerCase();

    // Check each keyword (in order - longer/more specific first)
    for (const [keyword, deptCode] of DEPT_KEYWORDS) {
        // Use word boundary check to avoid 'me' matching 'name'
        const regex = new RegExp(`\\b${keyword}\\b`, 'i');
        if (regex.test(q)) {
            console.log('[HOD] Matched keyword:', keyword, '-> Dept:', deptCode);
            return HOD_DATA[deptCode] || null;
        }
    }

    return null;
}

/**
 * Format HOD info as response text
 */
export function formatHODResponse(hod: HODInfo): string {
    let response = `Name: ${hod.name}\n`;
    response += `Designation: ${hod.designation}\n`;
    response += `Department: ${hod.department}\n`;
    if (hod.email) response += `Email: ${hod.email}\n`;
    if (hod.phone) response += `Phone: ${hod.phone}`;
    if (hod.mobile) response += `\nMobile: ${hod.mobile}`;
    return response;
}

export const PRINCIPAL_INFO = {
    name: 'Dr. Sudha T',
    designation: 'Principal',
    phone: '04994-250290',
    email: 'principal@lbscek.ac.in'
};
