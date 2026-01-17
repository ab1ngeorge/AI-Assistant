import { Mic, Square, Loader2 } from 'lucide-react';
import { WaveformVisualizer } from './WaveformVisualizer';
import { playAudioCue, triggerHaptic } from '../lib/audioUtils';
import { useCallback } from 'react';

interface VoiceButtonProps {
    isListening: boolean;
    isProcessing?: boolean;
    isSupported: boolean;
    isLoading: boolean;
    onClick: () => void;
    onAutoStop?: () => void;
    interimTranscript?: string;
    audioLevel?: number;
}

export function VoiceButton({
    isListening,
    isProcessing = false,
    isSupported,
    isLoading,
    onClick,
    interimTranscript,
    audioLevel = 0,
}: VoiceButtonProps) {
    // Combined loading state: chat loading OR processing voice
    const isBusy = isLoading || isProcessing;

    // Handle button click with audio cues and haptics
    const handleClick = useCallback(() => {
        if (isBusy) return;

        // Haptic feedback
        triggerHaptic(isListening ? 'medium' : 'light');

        // Audio cue
        if (!isListening) {
            playAudioCue('start');
        } else {
            playAudioCue('stop');
        }

        onClick();
    }, [isBusy, isListening, onClick]);

    if (!isSupported) {
        return (
            <div className="flex flex-col items-center gap-2">
                <button
                    disabled
                    className="voice-btn opacity-50 cursor-not-allowed"
                    title="Voice input not supported in this browser"
                >
                    <Mic className="w-8 h-8" />
                </button>
                <p className="text-xs text-[var(--text-muted)]">Voice not supported</p>
            </div>
        );
    }

    // Determine button state
    const getButtonState = () => {
        if (isProcessing) return 'processing';
        if (isLoading) return 'loading';
        if (isListening) return 'listening';
        return 'idle';
    };

    const buttonState = getButtonState();

    // Status text
    const getStatusText = () => {
        switch (buttonState) {
            case 'processing':
                return '🔄 Processing...';
            case 'loading':
                return '⏳ Getting response...';
            case 'listening':
                return interimTranscript ? `"${interimTranscript}"` : '🎤 Listening... Tap to stop';
            default:
                return '🎤 Tap to speak';
        }
    };

    // Dynamic ring size based on audio level
    const ringScale = 1 + (audioLevel / 100) * 0.3;

    return (
        <div className="flex flex-col items-center gap-3">
            <div className="relative">
                {/* Pulse rings when listening - dynamic based on audio level */}
                {isListening && !isProcessing && (
                    <>
                        <div
                            className="voice-btn-ring"
                            style={{
                                animationDelay: '0s',
                                transform: `scale(${ringScale})`,
                            }}
                        />
                        <div
                            className="voice-btn-ring"
                            style={{
                                animationDelay: '0.3s',
                                transform: `scale(${ringScale * 0.9})`,
                            }}
                        />
                        <div
                            className="voice-btn-ring"
                            style={{
                                animationDelay: '0.6s',
                                transform: `scale(${ringScale * 0.8})`,
                            }}
                        />
                    </>
                )}

                {/* Main button */}
                <button
                    onClick={handleClick}
                    disabled={isBusy}
                    className={`voice-btn ${isListening ? 'listening' : ''} ${isBusy ? 'opacity-70' : ''} 
                        active:scale-95 transition-transform touch-manipulation`}
                    aria-label={isListening ? 'Stop listening' : 'Start voice input'}
                    style={{
                        // Larger touch target for mobile (minimum 44px, we use 80px)
                        minWidth: '80px',
                        minHeight: '80px',
                        WebkitTapHighlightColor: 'transparent',
                    }}
                >
                    {isProcessing || isLoading ? (
                        <Loader2 className="w-8 h-8 animate-spin" />
                    ) : isListening ? (
                        <Square className="w-6 h-6" fill="currentColor" />
                    ) : (
                        <Mic className="w-8 h-8" />
                    )}
                </button>
            </div>

            {/* Waveform visualizer */}
            {isListening && !isProcessing && (
                <WaveformVisualizer isActive={isListening} />
            )}

            {/* Status text */}
            <p className={`text-sm text-center max-w-xs px-4 transition-all ${isListening ? 'text-[var(--primary-400)] font-medium' : 'text-[var(--text-muted)]'
                }`}>
                {getStatusText()}
            </p>

            {/* Listening tips with auto-stop hint */}
            {isListening && !isProcessing && (
                <p className="text-xs text-[var(--text-muted)] animate-pulse">
                    🤫 Auto-stops after 2.5s silence
                </p>
            )}
        </div>
    );
}
