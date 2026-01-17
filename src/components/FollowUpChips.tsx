import { generateFollowUps } from '../lib/audioUtils';

interface FollowUpChipsProps {
    query: string;
    response: string;
    onSelect: (suggestion: string) => void;
    visible: boolean;
}

/**
 * Follow-up suggestion chips that appear after AI responses
 * Shows 3 contextually relevant follow-up questions
 */
export function FollowUpChips({ query, response, onSelect, visible }: FollowUpChipsProps) {
    if (!visible || !query || !response) return null;

    const suggestions = generateFollowUps(query, response);

    return (
        <div className="flex flex-wrap gap-2 mt-3 animate-fade-in">
            {suggestions.map((suggestion, index) => (
                <button
                    key={index}
                    onClick={() => onSelect(suggestion)}
                    className="px-3 py-1.5 text-xs rounded-full 
                        bg-[var(--bg-tertiary)] hover:bg-[var(--primary-500)] 
                        text-[var(--text-secondary)] hover:text-white
                        border border-[var(--glass-border)] hover:border-[var(--primary-500)]
                        transition-all duration-200 hover:scale-105 active:scale-95
                        touch-manipulation"
                    style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                    {suggestion}
                </button>
            ))}
        </div>
    );
}
