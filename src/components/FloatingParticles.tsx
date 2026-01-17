import { useMemo } from 'react';

interface FloatingParticlesProps {
    count?: number;
}

export function FloatingParticles({ count = 20 }: FloatingParticlesProps) {
    const particles = useMemo(() => {
        return Array.from({ length: count }, (_, i) => ({
            id: i,
            left: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 20}s`,
            animationDuration: `${15 + Math.random() * 15}s`,
            size: `${4 + Math.random() * 4}px`,
            opacity: 0.3 + Math.random() * 0.4,
        }));
    }, [count]);

    return (
        <div className="particles-container">
            {particles.map((particle) => (
                <div
                    key={particle.id}
                    className="particle"
                    style={{
                        left: particle.left,
                        width: particle.size,
                        height: particle.size,
                        animationDelay: particle.animationDelay,
                        animationDuration: particle.animationDuration,
                        opacity: particle.opacity,
                    }}
                />
            ))}
        </div>
    );
}
