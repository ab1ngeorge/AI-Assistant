import { useState, useCallback, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Message, Language, ChatState } from '../types';
import { searchKnowledgeBase } from '../lib/knowledgeBase';
import { detectLanguage, getResponseLanguage } from '../lib/languageDetection';
// Website fetching disabled - using local knowledge base instead
// import { fetchWebsiteData, formatWebsiteContext } from '../lib/websiteFetcher';
import { getLocationsByDistance, getDirectionsUrl, findLocationByQuery } from '../lib/locationService';
import { findHODFromQuery, formatHODResponse } from '../data/hodData';

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;
// Groq is OpenAI-compatible with super fast LPU inference
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const STORAGE_KEY = 'lbs-chat-history';

const SYSTEM_PROMPT = `You are LBS കൂട്ടുകാരൻ (LBS Companion), the friendly voice assistant for LBS College of Engineering, Kasaragod, Kerala.

YOUR JOB:
- Answer questions about LBS College using the CONTEXT provided
- Handle English, Manglish, and Malayalam queries
- Keep responses SHORT (1-3 sentences) for voice output

CONTEXT SOURCES:
1. WEBSITE DATA - HOD names, faculty, contact info
2. GPS DISTANCES - Real distances if user enabled location  
3. LOCAL DATABASE - Fees, admission, campus info

LANGUAGE:
- If user speaks Malayalam → Reply in Malayalam
- If user speaks Manglish → Reply in Manglish
- If user speaks English → Reply in English

NEVER invent names or facts not in context.`;

function loadSavedMessages(): Message[] {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            return JSON.parse(saved).map((msg: Message) => ({
                ...msg,
                timestamp: new Date(msg.timestamp)
            }));
        }
    } catch (error) {
        console.error('Failed to load chat history:', error);
    }
    return [];
}

function saveMessages(messages: Message[]): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-50)));
    } catch (error) {
        console.error('Failed to save chat history:', error);
    }
}

const initialState: ChatState = {
    messages: [],
    isLoading: false,
    error: null,
    language: 'manglish',
};

// Build context based on query type
async function buildContext(
    query: string,
    userPosition: { latitude: number; longitude: number } | null | undefined,
    language: string
): Promise<string> {
    let context = '';
    const q = query.toLowerCase();

    // Distance keywords
    const distanceKW = ['distance', 'far', 'near', 'close', 'reach', 'where is', 'way to',
        'ethra', 'dooram', 'doore', 'evide', 'evidanu', 'engane', 'pokam', 'nadam', 'vazhi',
        'എവിടെ', 'ദൂരം', 'വഴി'];

    // Person/HOD keywords  
    const personKW = ['hod', 'head', 'professor', 'teacher', 'sir', 'madam', 'principal',
        'director', 'name', 'who', 'contact', 'phone', 'email',
        'ara', 'aaranu', 'aaru', 'peru', 'pera', 'ആര്', 'ആരാണ്', 'പേര്'];

    const isDistance = distanceKW.some(kw => q.includes(kw));
    const isPerson = personKW.some(kw => q.includes(kw));

    console.log('[Context] Query:', query, '| Distance:', isDistance, '| Person:', isPerson, '| GPS:', !!userPosition);

    // DISTANCE QUERY - use live coordinates to calculate distance and generate directions
    if (isDistance) {
        if (userPosition) {
            const locations = getLocationsByDistance(userPosition.latitude, userPosition.longitude);
            console.log('[Context] User at:', userPosition.latitude, userPosition.longitude);
            context += '[LOCATIONS WITH DIRECTIONS - USE THESE]\n';
            context += `Your location: ${userPosition.latitude.toFixed(5)}, ${userPosition.longitude.toFixed(5)}\n\n`;

            locations.slice(0, 10).forEach((loc, i) => {
                const directionsUrl = getDirectionsUrl(
                    userPosition.latitude,
                    userPosition.longitude,
                    loc.location.latitude,
                    loc.location.longitude
                );
                context += `${i + 1}. ${loc.location.name}: ${loc.distanceFormatted} (${loc.walkingTime} walk)\n`;
                context += `   🗺️ Directions: ${directionsUrl}\n`;
            });
            return context;
        } else {
            context += '[GPS NOT ENABLED] Tell user to enable location permission for navigation.\n\n';
        }
    }

    // PERSON QUERY - DISABLED due to unreliable CORS proxies
    // Using local knowledge base (hodData.ts, collegeKnowledgeBase.json) instead
    /*
    if (isPerson) {
        try {
            const data = await fetchWebsiteData(query);
            if (data.success) {
                context += formatWebsiteContext(data);
            }
        } catch (e) {
            console.warn('[Context] Website fetch failed:', e);
        }
    }
    */

    // Add GPS as supplementary
    if (userPosition && !isDistance) {
        const locations = getLocationsByDistance(userPosition.latitude, userPosition.longitude);
        context += '\n[GPS]\n';
        locations.slice(0, 5).forEach(loc => {
            context += `• ${loc.location.name}: ${loc.distanceFormatted}\n`;
        });
    }

    // Local KB as fallback
    if (!isDistance) {
        const local = searchKnowledgeBase(query, language as 'en' | 'ml' | 'manglish');
        if (local.content) {
            context += '\n[LOCAL DB]\n' + local.content;
        }
    }

    return context || 'No data available.';
}

// Call Groq API (OpenAI-compatible)
async function callGroq(
    userMessage: string,
    context: string,
    _language: string, // Prefixed with underscore - reserved for future use
    history: Message[]
): Promise<string> {
    if (!GROQ_API_KEY) {
        console.warn('Groq API key not configured');
        return '';
    }

    const messages = [
        { role: 'system', content: SYSTEM_PROMPT + '\n\nCONTEXT:\n' + context }
    ];

    // Add conversation history
    history.slice(-4).forEach(m => {
        messages.push({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content
        });
    });

    messages.push({ role: 'user', content: userMessage });

    try {
        console.log('[Groq] Calling API...');
        const res = await fetch(GROQ_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant', // Fast and capable
                messages: messages,
                temperature: 0.5,
                max_tokens: 300,
            }),
        });

        if (!res.ok) {
            const error = await res.text();
            console.error('[Groq] Error:', res.status, error);
            return '';
        }

        const data = await res.json();
        console.log('[Groq] Response received');
        return data.choices?.[0]?.message?.content || '';
    } catch (e) {
        console.error('[Groq] API error:', e);
        return '';
    }
}

export function useChat() {
    const [state, setState] = useState<ChatState>(() => ({
        ...initialState,
        messages: loadSavedMessages(),
    }));

    useEffect(() => {
        if (state.messages.length > 0) saveMessages(state.messages);
    }, [state.messages]);

    const setLanguage = useCallback((language: Language) => {
        setState(prev => ({ ...prev, language }));
    }, []);

    const addMessage = useCallback((role: 'user' | 'assistant', content: string, detectedLang?: Language): Message => {
        const message: Message = {
            id: uuidv4(),
            role,
            content,
            timestamp: new Date(),
            language: detectedLang || state.language,
        };
        setState(prev => ({ ...prev, messages: [...prev.messages, message] }));
        return message;
    }, [state.language]);

    const sendMessage = useCallback(async (
        content: string,
        userPosition?: { latitude: number; longitude: number } | null
    ): Promise<string> => {
        if (!content.trim()) return '';

        const detectedLang = detectLanguage(content);
        const responseLang = getResponseLanguage(detectedLang);

        if (detectedLang !== state.language) {
            setState(prev => ({ ...prev, language: detectedLang }));
        }

        addMessage('user', content, detectedLang);
        setState(prev => ({ ...prev, isLoading: true, error: null }));

        try {
            const q = content.toLowerCase();

            // Location keywords - detect if asking about a place
            const locationKW = ['where', 'route', 'direction', 'navigate', 'way to', 'how to go', 'reach',
                'evide', 'evidanu', 'vazhi', 'pokam', 'pogam', 'enthu vazhi',
                'എവിടെ', 'വഴി', 'പോകാം', 'location', 'near', 'library', 'canteen', 'hostel',
                'department', 'lab', 'ground', 'atm', 'block', 'office'];

            const isLocationQuery = locationKW.some(kw => q.includes(kw));

            // DIRECT LOCATION RESPONSE - bypass AI for location queries with GPS
            if (isLocationQuery && userPosition) {
                console.log('[useChat] Location query detected, finding location...');

                // Find the location mentioned in the query
                const location = findLocationByQuery(content);

                if (location) {
                    // Calculate distance from user's position
                    const { calculateDistance, formatDistance, estimateWalkingTime } = await import('../hooks/useGeolocation');
                    const distance = calculateDistance(
                        userPosition.latitude, userPosition.longitude,
                        location.latitude, location.longitude
                    );
                    const distanceFormatted = formatDistance(distance);
                    const walkingTime = estimateWalkingTime(distance);

                    // Generate directions URL
                    const directionsUrl = getDirectionsUrl(
                        userPosition.latitude, userPosition.longitude,
                        location.latitude, location.longitude
                    );

                    console.log('[useChat] Found:', location.name, '| Distance:', distanceFormatted);
                    console.log('[useChat] Directions URL:', directionsUrl);

                    // Format response with hyperlink
                    const response = `📍 ${location.name}\n\n` +
                        `Distance: ${distanceFormatted} (${walkingTime} walk)\n\n` +
                        `🗺️ Get Directions:\n${directionsUrl}`;

                    addMessage('assistant', response);
                    setState(prev => ({ ...prev, isLoading: false }));
                    return response;
                }
            }

            // For other queries, use AI
            const context = await buildContext(content, userPosition, responseLang);
            let response = await callGroq(content, context, detectedLang, state.messages);

            // If Groq fails, use local data directly
            if (!response.trim()) {
                console.log('[useChat] Groq failed, using local data');

                // Check if asking about HOD
                const hodInfo = findHODFromQuery(content);
                if (hodInfo) {
                    console.log('[useChat] Found HOD in local DB:', hodInfo.name);
                    response = formatHODResponse(hodInfo);
                } else if (context.includes('[LOCATIONS WITH DIRECTIONS')) {
                    // Extract location with link from context
                    const lines = context.split('\n');
                    const locationLines = lines.filter(l => l.includes('🗺️ Directions:'));
                    if (locationLines.length > 0) {
                        response = `Here are nearby locations:\n${locationLines.slice(0, 3).join('\n')}`;
                    } else {
                        response = "Enable location to see directions.";
                    }
                } else {
                    const local = searchKnowledgeBase(content, responseLang);
                    response = local.content || "Sorry, couldn't find that. Check lbscek.ac.in";
                }
            }

            addMessage('assistant', response.trim());
            setState(prev => ({ ...prev, isLoading: false }));
            return response.trim();
        } catch (error) {
            console.error('[useChat] Error:', error);
            const errMsg = "Something went wrong. Please try again.";
            setState(prev => ({ ...prev, isLoading: false, error: errMsg }));
            addMessage('assistant', errMsg);
            return errMsg;
        }
    }, [addMessage, state.language, state.messages]);

    const clearMessages = useCallback(() => {
        setState(prev => ({ ...prev, messages: [], error: null }));
        localStorage.removeItem(STORAGE_KEY);
    }, []);

    const removeMessage = useCallback((id: string) => {
        setState(prev => ({ ...prev, messages: prev.messages.filter(m => m.id !== id) }));
    }, []);

    return {
        messages: state.messages,
        isLoading: state.isLoading,
        error: state.error,
        language: state.language,
        setLanguage,
        sendMessage,
        addMessage,
        clearMessages,
        removeMessage,
    };
}
