import { useState, useCallback, useRef } from 'react';
import type { Language } from '../types';

interface SarvamSTTState {
    isRecording: boolean;
    isProcessing: boolean;
    transcript: string;
    detectedLanguage: Language | null;
    error: string | null;
}

interface SarvamSTTResponse {
    transcript: string;
    language_code?: string;
}

// Map Sarvam language codes to app language types
const mapLanguageCode = (code: string | undefined): Language => {
    if (!code) return 'manglish';

    const codeMap: Record<string, Language> = {
        'ml-IN': 'ml',
        'ml': 'ml',
        'en-IN': 'en',
        'en-US': 'en',
        'en': 'en',
        'hi-IN': 'manglish',
    };

    return codeMap[code] || 'manglish';
};

/**
 * Detect if we're on iOS Safari
 */
const isIOSSafari = (): boolean => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS/.test(ua);
    return isIOS && isSafari;
};

/**
 * Detect if we're on Android
 */
const isAndroid = (): boolean => {
    if (typeof navigator === 'undefined') return false;
    return /Android/i.test(navigator.userAgent);
};

/**
 * Get the best supported MIME type for audio recording
 * iOS Safari: audio/mp4 or audio/wav
 * Android/Chrome: audio/webm;codecs=opus
 */
const getBestMimeType = (): string => {
    if (typeof MediaRecorder === 'undefined') return '';

    // Priority order for different platforms
    const mimeTypes = isIOSSafari()
        ? ['audio/mp4', 'audio/aac', 'audio/wav', 'audio/webm'] // iOS prefers mp4
        : ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/wav'];

    for (const type of mimeTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
            return type;
        }
    }

    // Fallback - let browser decide
    return '';
};

/**
 * Sarvam AI Speech-to-Text Hook
 * Records audio and transcribes using Sarvam AI's saarika:v2.5 model
 * Supports Malayalam, Manglish, and English with auto language detection
 * 
 * Optimized for iOS Safari, Android Chrome, and desktop browsers
 */
export function useSarvamSTT() {
    const [state, setState] = useState<SarvamSTTState>({
        isRecording: false,
        isProcessing: false,
        transcript: '',
        detectedLanguage: null,
        error: null,
    });

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const streamRef = useRef<MediaStream | null>(null);

    /**
     * Check if STT is supported on this device
     */
    const checkSupport = useCallback((): boolean => {
        if (typeof navigator === 'undefined') return false;
        if (!('mediaDevices' in navigator)) return false;
        if (typeof MediaRecorder === 'undefined') return false;
        return true;
    }, []);

    /**
     * Start recording audio from microphone
     */
    const startRecording = useCallback(async () => {
        try {
            // Reset state
            setState(prev => ({
                ...prev,
                isRecording: true,
                transcript: '',
                detectedLanguage: null,
                error: null,
            }));
            audioChunksRef.current = [];

            const platform = isIOSSafari() ? 'iOS Safari' : isAndroid() ? 'Android' : 'Desktop';
            console.log('[SarvamSTT] Platform detected:', platform);

            // Request microphone access with mobile-optimized constraints
            // iOS Safari has issues with specific sampleRate, so we use flexible constraints
            const audioConstraints: MediaTrackConstraints = isIOSSafari()
                ? {
                    // iOS Safari: minimal constraints for best compatibility
                    echoCancellation: true,
                    noiseSuppression: true,
                }
                : {
                    // Android/Desktop: can be more specific
                    channelCount: 1,
                    sampleRate: { ideal: 16000 },
                    echoCancellation: true,
                    noiseSuppression: true,
                };

            console.log('[SarvamSTT] Requesting microphone with constraints:', audioConstraints);

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: audioConstraints
            });
            streamRef.current = stream;

            // Get best MIME type for this platform
            const mimeType = getBestMimeType();
            console.log('[SarvamSTT] Using MIME type:', mimeType || 'browser default');

            // Create MediaRecorder with platform-specific options
            const recorderOptions: MediaRecorderOptions = {};
            if (mimeType) {
                recorderOptions.mimeType = mimeType;
            }

            // iOS Safari works better with higher bitrate
            if (isIOSSafari()) {
                recorderOptions.audioBitsPerSecond = 128000;
            }

            const mediaRecorder = new MediaRecorder(stream, recorderOptions);
            mediaRecorderRef.current = mediaRecorder;

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                    console.log('[SarvamSTT] Chunk received:', event.data.size, 'bytes');
                }
            };

            mediaRecorder.onerror = (event) => {
                console.error('[SarvamSTT] MediaRecorder error:', event);
                setState(prev => ({
                    ...prev,
                    isRecording: false,
                    error: 'Recording failed. Please try again.',
                }));
            };

            // Start recording
            // iOS Safari: request data more frequently to avoid buffer issues
            const timeslice = isIOSSafari() ? 250 : 100;
            mediaRecorder.start(timeslice);
            console.log('[SarvamSTT] Recording started (timeslice:', timeslice, 'ms)');

        } catch (error: unknown) {
            console.error('[SarvamSTT] Failed to start recording:', error);

            let errorMessage = 'Microphone access denied.';
            if (error instanceof Error) {
                if (error.name === 'NotAllowedError') {
                    errorMessage = 'Please allow microphone access in your browser settings.';
                } else if (error.name === 'NotFoundError') {
                    errorMessage = 'No microphone found on this device.';
                } else if (error.name === 'NotSupportedError') {
                    errorMessage = 'Audio recording not supported on this browser.';
                } else if (error.name === 'OverconstrainedError') {
                    // Retry with simpler constraints
                    console.log('[SarvamSTT] Retrying with fallback constraints...');
                    try {
                        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                        streamRef.current = stream;
                        const mediaRecorder = new MediaRecorder(stream);
                        mediaRecorderRef.current = mediaRecorder;
                        mediaRecorder.ondataavailable = (e) => {
                            if (e.data.size > 0) audioChunksRef.current.push(e.data);
                        };
                        mediaRecorder.start(100);
                        console.log('[SarvamSTT] Recording started with fallback');
                        return;
                    } catch (fallbackError) {
                        errorMessage = 'Could not access microphone.';
                    }
                }
            }

            setState(prev => ({
                ...prev,
                isRecording: false,
                error: errorMessage,
            }));
        }
    }, []);

    /**
     * Stop recording and send audio to Sarvam AI for transcription
     */
    const stopRecording = useCallback(async (): Promise<{ transcript: string; language: Language } | null> => {
        return new Promise((resolve) => {
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
                setState(prev => ({ ...prev, isRecording: false }));
                resolve(null);
                return;
            }

            const mediaRecorder = mediaRecorderRef.current;

            mediaRecorder.onstop = async () => {
                console.log('[SarvamSTT] Recording stopped, processing...');
                setState(prev => ({ ...prev, isRecording: false, isProcessing: true }));

                // Stop all tracks (important for mobile to release microphone)
                if (streamRef.current) {
                    streamRef.current.getTracks().forEach(track => {
                        track.stop();
                        console.log('[SarvamSTT] Track stopped:', track.kind);
                    });
                    streamRef.current = null;
                }

                // Create audio blob
                const mimeType = mediaRecorder.mimeType || 'audio/webm';
                const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });

                console.log('[SarvamSTT] Audio blob:', audioBlob.size, 'bytes,', mimeType);

                // Minimum audio size check (roughly 0.5 second of audio)
                if (audioBlob.size < 500) {
                    console.warn('[SarvamSTT] Audio too short');
                    setState(prev => ({
                        ...prev,
                        isProcessing: false,
                        error: 'Recording too short. Please speak longer.',
                    }));
                    resolve(null);
                    return;
                }

                // Send to Sarvam AI
                try {
                    const result = await transcribeWithSarvam(audioBlob);

                    if (result && result.transcript) {
                        const detectedLang = mapLanguageCode(result.language_code);
                        console.log('[SarvamSTT] ✅ Transcript:', result.transcript);
                        console.log('[SarvamSTT] ✅ Language:', result.language_code, '→', detectedLang);

                        setState(prev => ({
                            ...prev,
                            isProcessing: false,
                            transcript: result.transcript,
                            detectedLanguage: detectedLang,
                        }));

                        resolve({ transcript: result.transcript, language: detectedLang });
                    } else {
                        console.warn('[SarvamSTT] Empty transcript');
                        setState(prev => ({
                            ...prev,
                            isProcessing: false,
                            error: 'Could not understand. Please speak clearly.',
                        }));
                        resolve(null);
                    }
                } catch (error) {
                    console.error('[SarvamSTT] Transcription failed:', error);
                    setState(prev => ({
                        ...prev,
                        isProcessing: false,
                        error: 'Transcription failed. Check your connection.',
                    }));
                    resolve(null);
                }
            };

            // Request final data before stopping (important for iOS)
            if (mediaRecorder.state === 'recording') {
                mediaRecorder.requestData();
            }
            mediaRecorder.stop();
        });
    }, []);

    /**
     * Cancel recording without transcribing
     */
    const cancelRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        audioChunksRef.current = [];
        setState(prev => ({
            ...prev,
            isRecording: false,
            isProcessing: false,
        }));
    }, []);

    /**
     * Reset transcript
     */
    const resetTranscript = useCallback(() => {
        setState(prev => ({
            ...prev,
            transcript: '',
            detectedLanguage: null,
            error: null,
        }));
    }, []);

    return {
        ...state,
        startRecording,
        stopRecording,
        cancelRecording,
        resetTranscript,
        isSupported: checkSupport(),
        isIOSSafari: isIOSSafari(),
        isAndroid: isAndroid(),
    };
}

/**
 * Send audio to Sarvam AI Speech-to-Text API
 */
async function transcribeWithSarvam(audioBlob: Blob): Promise<SarvamSTTResponse | null> {
    const apiKey = import.meta.env.VITE_SARVAM_API_KEY;

    if (!apiKey) {
        console.error('[SarvamSTT] API key not configured');
        throw new Error('Sarvam API key not configured');
    }

    const formData = new FormData();

    // Get the base MIME type without codec info
    // Sarvam accepts 'audio/webm' but NOT 'audio/webm;codecs=opus'
    const originalMime = audioBlob.type.toLowerCase();

    // Strip codec suffix (e.g., 'audio/webm;codecs=opus' -> 'audio/webm')
    const baseMime = originalMime.split(';')[0].trim();

    // Determine file extension
    let ext = 'webm';
    if (baseMime.includes('mp4') || baseMime.includes('m4a')) {
        ext = 'm4a';
    } else if (baseMime.includes('wav')) {
        ext = 'wav';
    } else if (baseMime.includes('ogg')) {
        ext = 'ogg';
    } else if (baseMime.includes('aac')) {
        ext = 'aac';
    } else if (baseMime.includes('webm')) {
        ext = 'webm';
    }

    // Create a new blob with the clean MIME type (without codec suffix)
    // This fixes the "Invalid file type: audio/webm;codecs=opus" error
    const cleanBlob = new Blob([audioBlob], { type: baseMime });

    formData.append('file', cleanBlob, `recording.${ext}`);
    formData.append('model', 'saarika:v2.5');
    formData.append('language_code', 'unknown'); // Auto-detect language

    console.log('[SarvamSTT] 📤 Sending to Sarvam AI...');
    console.log('[SarvamSTT] File:', `recording.${ext}`, '| Original:', originalMime, '| Clean:', baseMime, '| Size:', audioBlob.size);

    const response = await fetch('https://api.sarvam.ai/speech-to-text', {
        method: 'POST',
        headers: {
            'api-subscription-key': apiKey,
        },
        body: formData,
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('[SarvamSTT] ❌ API error:', response.status, errorText);
        throw new Error(`Sarvam API error: ${response.status}`);
    }

    const data = await response.json();
    console.log('[SarvamSTT] 📥 Response:', data);

    return {
        transcript: data.transcript || '',
        language_code: data.language_code,
    };
}
