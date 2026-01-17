interface WaveformVisualizerProps {
    isActive: boolean;
    barCount?: number;
}

export function WaveformVisualizer({ isActive, barCount = 9 }: WaveformVisualizerProps) {
    if (!isActive) return null;

    return (
        <div className="waveform-container">
            {Array.from({ length: barCount }, (_, i) => (
                <div
                    key={i}
                    className="waveform-bar"
                    style={{
                        animationDelay: `${i * 0.1}s`,
                    }}
                />
            ))}
        </div>
    );
}
