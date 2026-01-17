import { useCallback, useState, useEffect } from 'react';
import { Header } from './components/Header';
import { ChatInterface } from './components/ChatInterface';
import { FloatingParticles } from './components/FloatingParticles';
import { useChat } from './hooks/useChat';
import { useVoiceRecognition } from './hooks/useVoiceRecognition';
import { useTextToSpeech } from './hooks/useTextToSpeech';
import { useGeolocation } from './hooks/useGeolocation';

function App() {
  const {
    messages,
    isLoading,
    language,
    setLanguage,
    sendMessage,
    clearMessages,
  } = useChat();

  const {
    isListening,
    isProcessing: isVoiceProcessing,
    isSupported: isVoiceSupported,
    transcript,
    interimTranscript,
    toggleListening,
    resetTranscript,
  } = useVoiceRecognition(language);

  const {
    isSpeaking,
    speak,
    stop: stopSpeaking,
  } = useTextToSpeech(language);

  // Geolocation hook for live GPS position
  const {
    position,
    error: geoError,
    isLoading: geoLoading,
    isSupported: geoSupported,
    requestLocation,
  } = useGeolocation({ enableHighAccuracy: true });

  // Auto-speak preference with localStorage persistence
  const [autoSpeak, setAutoSpeak] = useState(() => {
    const saved = localStorage.getItem('lbs-v2-auto-speak');
    return saved !== null ? saved === 'true' : true;
  });

  // Request location on mount (will ask for permission)
  useEffect(() => {
    if (geoSupported && !position) {
      // Request location after a short delay to not overwhelm user
      const timer = setTimeout(() => {
        requestLocation();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [geoSupported, position, requestLocation]);

  // Save auto-speak preference
  useEffect(() => {
    localStorage.setItem('lbs-v2-auto-speak', String(autoSpeak));
  }, [autoSpeak]);

  const handleSendMessage = useCallback((content: string) => {
    sendMessage(content, position);
  }, [sendMessage, position]);

  const handleSpeak = useCallback((text: string) => {
    if (autoSpeak) {
      speak(text);
    }
  }, [speak, autoSpeak]);

  const toggleAutoSpeak = useCallback(() => {
    setAutoSpeak(prev => !prev);
  }, []);

  return (
    <div className="min-h-screen relative">
      {/* Animated background */}
      <div className="bg-gradient-animated" />
      <FloatingParticles count={25} />

      {/* Header */}
      <Header
        language={language}
        onLanguageChange={setLanguage}
        autoSpeak={autoSpeak}
        onAutoSpeakToggle={toggleAutoSpeak}
      />

      {/* Location Status Indicator */}
      {geoSupported && (
        <div className="fixed bottom-4 left-4 z-50">
          <button
            onClick={requestLocation}
            className={`flex items-center gap-2 px-3 py-2 rounded-full text-xs font-medium transition-all duration-300 ${position
              ? 'bg-green-500/20 text-green-400 border border-green-500/30'
              : geoLoading
                ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                : geoError
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--glass-border)]'
              }`}
            title={position ? `Location: ${position.latitude.toFixed(4)}, ${position.longitude.toFixed(4)}` : 'Click to enable location'}
          >
            <span className={`w-2 h-2 rounded-full ${position ? 'bg-green-400 animate-pulse' : geoLoading ? 'bg-yellow-400 animate-pulse' : 'bg-gray-400'
              }`} />
            {position ? '📍 Live Location' : geoLoading ? '📍 Getting location...' : geoError ? '📍 Location error' : '📍 Enable Location'}
          </button>
        </div>
      )}

      {/* Main Chat Interface */}
      <main>
        <ChatInterface
          messages={messages}
          isLoading={isLoading}
          language={language}
          onSendMessage={handleSendMessage}
          onClearMessages={clearMessages}
          // Voice props
          isListening={isListening}
          isVoiceProcessing={isVoiceProcessing}
          isVoiceSupported={isVoiceSupported}
          onToggleVoice={toggleListening}
          interimTranscript={interimTranscript}
          transcript={transcript}
          onResetTranscript={resetTranscript}
          // TTS props
          isSpeaking={isSpeaking}
          onSpeak={handleSpeak}
          onStopSpeaking={stopSpeaking}
          // Location props
          userPosition={position}
        />
      </main>
    </div>
  );
}

export default App;

