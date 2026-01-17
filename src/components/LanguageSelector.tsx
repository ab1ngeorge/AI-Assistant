import type { Language } from '../types';

interface LanguageSelectorProps {
    selectedLanguage: Language;
    onLanguageChange: (language: Language) => void;
}

const languages: { code: Language; label: string; flag: string }[] = [
    { code: 'en', label: 'EN', flag: '🇬🇧' },
    { code: 'ml', label: 'മല', flag: '🇮🇳' },
    { code: 'manglish', label: 'Mng', flag: '🔤' },
];

export function LanguageSelector({ selectedLanguage, onLanguageChange }: LanguageSelectorProps) {
    return (
        <div className="flex gap-1 p-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--glass-border)]">
            {languages.map((lang) => (
                <button
                    key={lang.code}
                    onClick={() => onLanguageChange(lang.code)}
                    className={`lang-btn flex items-center gap-1.5 ${selectedLanguage === lang.code ? 'active' : ''
                        }`}
                    title={lang.code === 'en' ? 'English' : lang.code === 'ml' ? 'Malayalam' : 'Manglish'}
                >
                    <span className="text-sm">{lang.flag}</span>
                    <span className="hidden sm:inline text-xs font-medium">{lang.label}</span>
                </button>
            ))}
        </div>
    );
}
