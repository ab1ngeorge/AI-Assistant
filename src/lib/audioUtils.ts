/**
 * Audio utilities for voice assistant
 * - Silence detection for auto-stop
 * - Audio cues (start/stop sounds)
 * - Haptic feedback
 */

// Audio context for sound effects
let audioContext: AudioContext | null = null;

/**
 * Get or create AudioContext (lazy initialization)
 */
function getAudioContext(): AudioContext {
    if (!audioContext) {
        audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContext;
}

/**
 * Play a beep sound for recording start/stop
 * @param type 'start' or 'stop'
 */
export function playAudioCue(type: 'start' | 'stop' | 'error'): void {
    try {
        const ctx = getAudioContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        // Different sounds for different actions
        switch (type) {
            case 'start':
                // Rising tone - recording started
                oscillator.frequency.setValueAtTime(440, ctx.currentTime);
                oscillator.frequency.linearRampToValueAtTime(880, ctx.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
                gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);
                break;
            case 'stop':
                // Falling tone - recording stopped
                oscillator.frequency.setValueAtTime(880, ctx.currentTime);
                oscillator.frequency.linearRampToValueAtTime(440, ctx.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
                gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);
                break;
            case 'error':
                // Low buzz - error
                oscillator.frequency.setValueAtTime(220, ctx.currentTime);
                oscillator.type = 'sawtooth';
                gainNode.gain.setValueAtTime(0.2, ctx.currentTime);
                gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.2);
                break;
        }

        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + 0.2);
    } catch (e) {
        // Audio not available, ignore
        console.log('[Audio] Audio cue failed:', e);
    }
}

/**
 * Trigger haptic feedback (mobile devices)
 * @param type 'light' | 'medium' | 'heavy'
 */
export function triggerHaptic(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;

    try {
        switch (type) {
            case 'light':
                navigator.vibrate(10);
                break;
            case 'medium':
                navigator.vibrate(25);
                break;
            case 'heavy':
                navigator.vibrate([50, 30, 50]);
                break;
        }
    } catch (e) {
        // Haptic not available
    }
}

/**
 * Silence detector class for auto-stopping recording
 */
export class SilenceDetector {
    private audioContext: AudioContext | null = null;
    private analyser: AnalyserNode | null = null;
    private source: MediaStreamAudioSourceNode | null = null;
    private silenceTimeout: ReturnType<typeof setTimeout> | null = null;
    private checkInterval: ReturnType<typeof setInterval> | null = null;
    private onSilenceCallback: (() => void) | null = null;
    private silenceThreshold: number;
    private silenceDuration: number;
    private lastSoundTime: number = Date.now();

    /**
     * @param silenceThreshold - Volume level below which is considered silence (0-255)
     * @param silenceDuration - How long silence must last before triggering callback (ms)
     */
    constructor(silenceThreshold: number = 15, silenceDuration: number = 2500) {
        this.silenceThreshold = silenceThreshold;
        this.silenceDuration = silenceDuration;
    }

    /**
     * Start monitoring audio stream for silence
     */
    start(stream: MediaStream, onSilence: () => void): void {
        this.onSilenceCallback = onSilence;
        this.lastSoundTime = Date.now();

        try {
            this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;

            this.source = this.audioContext.createMediaStreamSource(stream);
            this.source.connect(this.analyser);

            // Check audio levels every 100ms
            this.checkInterval = setInterval(() => this.checkAudioLevel(), 100);

            console.log('[SilenceDetector] Started monitoring');
        } catch (e) {
            console.error('[SilenceDetector] Failed to start:', e);
        }
    }

    /**
     * Check current audio level
     */
    private checkAudioLevel(): void {
        if (!this.analyser) return;

        const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(dataArray);

        // Calculate average volume
        const average = dataArray.reduce((sum, val) => sum + val, 0) / dataArray.length;

        if (average > this.silenceThreshold) {
            // Sound detected
            this.lastSoundTime = Date.now();
        } else {
            // Silence - check if duration exceeded
            const silenceTime = Date.now() - this.lastSoundTime;
            if (silenceTime >= this.silenceDuration && this.onSilenceCallback) {
                console.log('[SilenceDetector] Silence detected, auto-stopping');
                this.onSilenceCallback();
                this.stop();
            }
        }
    }

    /**
     * Get current audio level (0-100)
     */
    getLevel(): number {
        if (!this.analyser) return 0;

        const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((sum, val) => sum + val, 0) / dataArray.length;

        return Math.min(100, Math.round((average / 128) * 100));
    }

    /**
     * Stop monitoring
     */
    stop(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
        if (this.silenceTimeout) {
            clearTimeout(this.silenceTimeout);
            this.silenceTimeout = null;
        }
        if (this.source) {
            this.source.disconnect();
            this.source = null;
        }
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close().catch(() => { });
            this.audioContext = null;
        }
        this.analyser = null;
        console.log('[SilenceDetector] Stopped');
    }
}

/**
 * Generate suggested follow-up questions based on the query
 */
export function generateFollowUps(query: string, response: string): string[] {
    const q = query.toLowerCase();
    const suggestions: string[] = [];

    // Fee related
    if (q.includes('fee') || q.includes('cost') || response.includes('fee')) {
        suggestions.push('Payment options?', 'Scholarship available?', 'Hostel fees?');
    }
    // Admission related
    else if (q.includes('admission') || q.includes('apply') || q.includes('eligibility')) {
        suggestions.push('Required documents?', 'Last date to apply?', 'KEAM cutoff?');
    }
    // Placement related
    else if (q.includes('placement') || q.includes('job') || q.includes('company')) {
        suggestions.push('Average package?', 'Top recruiters?', 'Internship options?');
    }
    // HOD/Faculty related
    else if (q.includes('hod') || q.includes('faculty') || q.includes('professor')) {
        suggestions.push('Contact number?', 'Office hours?', 'Department labs?');
    }
    // Department related
    else if (q.includes('cse') || q.includes('ece') || q.includes('mechanical') || q.includes('civil')) {
        suggestions.push('Faculty list?', 'Labs available?', 'Specializations?');
    }
    // Hostel related
    else if (q.includes('hostel') || q.includes('accommodation')) {
        suggestions.push('Room facilities?', 'Mess timings?', 'Wifi available?');
    }
    // Location related
    else if (q.includes('where') || q.includes('location') || q.includes('direction')) {
        suggestions.push('Nearest bus stop?', 'Cafeteria location?', 'Parking area?');
    }
    // Default suggestions
    else {
        suggestions.push('Courses offered?', 'Campus facilities?', 'Contact info?');
    }

    return suggestions.slice(0, 3);
}
