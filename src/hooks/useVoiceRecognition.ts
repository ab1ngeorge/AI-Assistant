import { useState, useCallback, useEffect, useRef } from 'react';
import type { Language } from '../types';
import { useSarvamSTT } from './useSarvamSTT';

interface VoiceRecognitionState {
    isListening: boolean;
    isSupported: boolean;
    transcript: string;
    interimTranscript: string;
    error: string | null;
    currentLang: string;
    usingSarvam: boolean;
}

interface SpeechRecognitionEvent {
    resultIndex: number;
    results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent {
    error: string;
    message?: string;
}

// Language codes for Web Speech API (fallback)
const LANGUAGE_CODES: Record<string, string[]> = {
    'ml': ['ml-IN', 'ml'],
    'en': ['en-IN', 'en-US'],
    'manglish': ['en-IN'],
    'auto': ['en-IN'],
};

/**
 * Voice Recognition Hook
 * Primary: Sarvam AI STT (better Malayalam support)
 * Fallback: Web Speech API
 */
export function useVoiceRecognition(language: Language | 'auto' = 'auto') {
    const [state, setState] = useState<VoiceRecognitionState>({
        isListening: false,
        isSupported: false,
        transcript: '',
        interimTranscript: '',
        error: null,
        currentLang: 'en-IN',
        usingSarvam: false,
    });

    // Sarvam STT hook
    const sarvamSTT = useSarvamSTT();

    // Web Speech API refs (fallback)
    const recognitionRef = useRef<SpeechRecognition | null>(null);
    const restartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const useSarvamRef = useRef<boolean>(true); // Track if using Sarvam

    // Check if Sarvam API key is configured
    const hasSarvamKey = Boolean(import.meta.env.VITE_SARVAM_API_KEY);

    // Get the best language code for Web Speech API
    const getLanguageCode = useCallback((lang: Language | 'auto'): string => {
        const codes = LANGUAGE_CODES[lang] || LANGUAGE_CODES['auto'];
        return codes[0];
    }, []);

    // Setup Web Speech API as fallback
    useEffect(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const webSpeechSupported = !!SpeechRecognition;
        const sarvamSupported = sarvamSTT.isSupported && hasSarvamKey;

        setState(prev => ({
            ...prev,
            isSupported: sarvamSupported || webSpeechSupported,
            usingSarvam: sarvamSupported,
        }));

        // Determine which system to use
        useSarvamRef.current = sarvamSupported;
        console.log('[Voice] Using Sarvam STT:', sarvamSupported, '| Web Speech available:', webSpeechSupported);

        if (!SpeechRecognition) {
            console.warn('[Voice] Web Speech API not supported');
            return;
        }

        // Setup Web Speech API for fallback
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;
        recognition.lang = getLanguageCode(language);

        recognition.onstart = () => {
            console.log('[Voice-WebSpeech] Started');
            setState(prev => ({
                ...prev,
                isListening: true,
                error: null,
                currentLang: recognition.lang
            }));
        };

        recognition.onend = () => {
            console.log('[Voice-WebSpeech] Stopped');
            setState(prev => ({ ...prev, isListening: false }));
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
            console.error('[Voice-WebSpeech] Error:', event.error);

            let errorMessage = '';
            switch (event.error) {
                case 'no-speech':
                    if (state.isListening) {
                        restartTimeoutRef.current = setTimeout(() => {
                            try { recognition.start(); } catch (e) { /* ignore */ }
                        }, 100);
                    }
                    return;
                case 'aborted':
                    return;
                case 'audio-capture':
                    errorMessage = 'Microphone not found.';
                    break;
                case 'not-allowed':
                    errorMessage = 'Microphone access denied.';
                    break;
                case 'network':
                    errorMessage = 'Network error.';
                    break;
                default:
                    errorMessage = `Voice error: ${event.error}`;
            }

            setState(prev => ({ ...prev, error: errorMessage, isListening: false }));
        };

        recognition.onresult = (event: SpeechRecognitionEvent) => {
            let interimTranscript = '';
            let finalTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                const transcript = result[0].transcript;

                if (result.isFinal) {
                    finalTranscript += transcript + ' ';
                } else {
                    interimTranscript += transcript;
                }
            }

            setState(prev => ({
                ...prev,
                transcript: finalTranscript
                    ? (prev.transcript + finalTranscript).trim()
                    : prev.transcript,
                interimTranscript,
            }));
        };

        recognitionRef.current = recognition;

        return () => {
            if (restartTimeoutRef.current) clearTimeout(restartTimeoutRef.current);
            if (recognitionRef.current) recognitionRef.current.abort();
        };
    }, [language, getLanguageCode, sarvamSTT.isSupported, hasSarvamKey]);

    // Update Web Speech language dynamically
    useEffect(() => {
        if (recognitionRef.current) {
            recognitionRef.current.lang = getLanguageCode(language);
        }
    }, [language, getLanguageCode]);

    /**
     * Start listening - uses Sarvam STT or Web Speech API
     */
    const startListening = useCallback(() => {
        setState(prev => ({ ...prev, transcript: '', interimTranscript: '', error: null }));

        if (useSarvamRef.current && sarvamSTT.isSupported) {
            // Use Sarvam STT
            console.log('[Voice] Starting Sarvam STT...');
            setState(prev => ({ ...prev, isListening: true, usingSarvam: true }));
            sarvamSTT.startRecording();
        } else if (recognitionRef.current) {
            // Fallback to Web Speech API
            console.log('[Voice] Starting Web Speech API...');
            setState(prev => ({ ...prev, usingSarvam: false }));
            try {
                recognitionRef.current.start();
            } catch (error) {
                console.error('[Voice] Failed to start:', error);
                setState(prev => ({ ...prev, error: 'Failed to start voice input' }));
            }
        }
    }, [sarvamSTT]);

    /**
     * Stop listening and get transcript
     */
    const stopListening = useCallback(async () => {
        if (restartTimeoutRef.current) {
            clearTimeout(restartTimeoutRef.current);
        }

        if (state.usingSarvam && sarvamSTT.isRecording) {
            // Stop Sarvam STT and get transcript
            console.log('[Voice] Stopping Sarvam STT...');
            const result = await sarvamSTT.stopRecording();

            if (result) {
                console.log('[Voice] Sarvam transcript:', result.transcript);
                setState(prev => ({
                    ...prev,
                    isListening: false,
                    transcript: result.transcript,
                    interimTranscript: '',
                }));
            } else {
                // Sarvam failed, transcript might be empty
                setState(prev => ({
                    ...prev,
                    isListening: false,
                    error: sarvamSTT.error || 'Transcription failed',
                }));
            }
        } else if (recognitionRef.current && state.isListening) {
            // Stop Web Speech API
            console.log('[Voice] Stopping Web Speech API...');
            recognitionRef.current.stop();
        }
    }, [state.usingSarvam, state.isListening, sarvamSTT]);

    /**
     * Toggle listening state
     */
    const toggleListening = useCallback(async () => {
        if (state.isListening || sarvamSTT.isRecording) {
            await stopListening();
        } else {
            startListening();
        }
    }, [state.isListening, sarvamSTT.isRecording, startListening, stopListening]);

    /**
     * Reset transcript
     */
    const resetTranscript = useCallback(() => {
        setState(prev => ({ ...prev, transcript: '', interimTranscript: '' }));
        sarvamSTT.resetTranscript();
    }, [sarvamSTT]);

    /**
     * Set voice language
     */
    const setVoiceLanguage = useCallback((lang: Language | 'auto') => {
        if (recognitionRef.current) {
            recognitionRef.current.lang = getLanguageCode(lang);
            setState(prev => ({ ...prev, currentLang: getLanguageCode(lang) }));
        }
    }, [getLanguageCode]);

    // Sync Sarvam processing state
    const isListening = state.isListening || sarvamSTT.isRecording;
    const isProcessing = sarvamSTT.isProcessing;

    return {
        isListening,
        isProcessing,
        isSupported: state.isSupported,
        transcript: state.transcript || sarvamSTT.transcript,
        interimTranscript: state.interimTranscript,
        error: state.error || sarvamSTT.error,
        currentLang: state.currentLang,
        usingSarvam: state.usingSarvam,
        detectedLanguage: sarvamSTT.detectedLanguage,
        startListening,
        stopListening,
        toggleListening,
        resetTranscript,
        setVoiceLanguage,
    };
}

// TypeScript declarations for SpeechRecognition
declare global {
    interface SpeechRecognition extends EventTarget {
        continuous: boolean;
        interimResults: boolean;
        maxAlternatives: number;
        lang: string;
        onstart: (() => void) | null;
        onend: (() => void) | null;
        onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
        onresult: ((event: SpeechRecognitionEvent) => void) | null;
        start(): void;
        stop(): void;
        abort(): void;
    }

    interface SpeechRecognitionConstructor {
        new(): SpeechRecognition;
    }

    interface Window {
        SpeechRecognition: SpeechRecognitionConstructor;
        webkitSpeechRecognition: SpeechRecognitionConstructor;
    }
}

export { };
