import { LanguageSelector } from './LanguageSelector';
import type { Language } from '../types';
import { GraduationCap, Sparkles, Volume2, VolumeX, Sun, Moon } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface HeaderProps {
    language: Language;
    onLanguageChange: (language: Language) => void;
    autoSpeak?: boolean;
    onAutoSpeakToggle?: () => void;
}

export function Header({ language, onLanguageChange, autoSpeak = true, onAutoSpeakToggle }: HeaderProps) {
    const { theme, toggleTheme } = useTheme();

    return (
        <header className="glass-card sticky top-0 z-50 px-4 sm:px-6 py-4">
            <div className="max-w-4xl mx-auto flex items-center justify-between">
                {/* Logo and Title */}
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 via-accent-purple to-accent-pink flex items-center justify-center shadow-lg shadow-primary-500/25">
                            <GraduationCap className="w-7 h-7 text-white" />
                        </div>
                        <Sparkles className="w-4 h-4 text-yellow-400 absolute -top-1 -right-1 animate-pulse" />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold gradient-text-animated">
                            LBS കൂട്ടുകാരൻ
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] hidden sm:block">
                            Your 24/7 Campus Guide ✨
                        </p>
                    </div>
                </div>

                {/* Right Side Controls */}
                <div className="flex items-center gap-2 sm:gap-3">
                    {/* Theme Toggle */}
                    <button
                        onClick={toggleTheme}
                        className="theme-toggle"
                        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    >
                        {theme === 'dark' ? (
                            <Sun className="w-5 h-5 theme-toggle-icon" />
                        ) : (
                            <Moon className="w-5 h-5 theme-toggle-icon" />
                        )}
                    </button>

                    {/* Auto-speak Toggle */}
                    {onAutoSpeakToggle && (
                        <button
                            onClick={onAutoSpeakToggle}
                            className={`btn-icon ${autoSpeak ? 'active' : ''}`}
                            title={autoSpeak ? 'Auto-speak ON' : 'Auto-speak OFF'}
                            aria-label={autoSpeak ? 'Turn off auto-speak' : 'Turn on auto-speak'}
                        >
                            {autoSpeak ? (
                                <Volume2 className="w-5 h-5" />
                            ) : (
                                <VolumeX className="w-5 h-5" />
                            )}
                        </button>
                    )}

                    {/* Language Selector */}
                    <LanguageSelector
                        selectedLanguage={language}
                        onLanguageChange={onLanguageChange}
                    />
                </div>
            </div>
        </header>
    );
}
