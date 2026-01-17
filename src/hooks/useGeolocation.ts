/**
 * Live Geolocation Hook
 * Gets user's current GPS position and provides distance calculation utilities
 */

import { useState, useEffect, useCallback } from 'react';

export interface GeoPosition {
    latitude: number;
    longitude: number;
    accuracy: number;
    timestamp: number;
}

export interface GeolocationState {
    position: GeoPosition | null;
    error: string | null;
    isLoading: boolean;
    isSupported: boolean;
}

// LBS College coordinates (approximate center)
export const LBS_COLLEGE_CENTER = {
    latitude: 12.5012,
    longitude: 74.9914,
};

/**
 * Haversine formula to calculate distance between two GPS coordinates
 * Returns distance in meters
 */
export function calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const R = 6371000; // Earth's radius in meters
    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
}

/**
 * Format distance for display
 */
export function formatDistance(meters: number): string {
    if (meters < 100) {
        return `${Math.round(meters)} meters`;
    } else if (meters < 1000) {
        return `${Math.round(meters / 10) * 10} meters`;
    } else {
        return `${(meters / 1000).toFixed(1)} km`;
    }
}

/**
 * Estimate walking time based on average walking speed (5 km/h)
 */
export function estimateWalkingTime(meters: number): string {
    const walkingSpeedMps = 1.4; // ~5 km/h in meters per second
    const seconds = meters / walkingSpeedMps;

    if (seconds < 60) {
        return 'less than a minute';
    } else if (seconds < 3600) {
        const minutes = Math.round(seconds / 60);
        return `${minutes} minute${minutes > 1 ? 's' : ''}`;
    } else {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.round((seconds % 3600) / 60);
        return `${hours} hour${hours > 1 ? 's' : ''} ${minutes} min`;
    }
}

/**
 * Hook to get and track user's live GPS location
 */
export function useGeolocation(options?: {
    enableHighAccuracy?: boolean;
    watchPosition?: boolean;
    timeout?: number;
}): GeolocationState & {
    requestLocation: () => void;
    clearWatch: () => void;
} {
    const [state, setState] = useState<GeolocationState>({
        position: null,
        error: null,
        isLoading: false,
        isSupported: typeof navigator !== 'undefined' && 'geolocation' in navigator,
    });

    const [watchId, setWatchId] = useState<number | null>(null);

    const handleSuccess = useCallback((position: GeolocationPosition) => {
        setState(prev => ({
            ...prev,
            position: {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy,
                timestamp: position.timestamp,
            },
            error: null,
            isLoading: false,
        }));
    }, []);

    const handleError = useCallback((error: GeolocationPositionError) => {
        let errorMessage = 'Unable to get location';
        switch (error.code) {
            case error.PERMISSION_DENIED:
                errorMessage = 'Location permission denied. Please enable location access.';
                break;
            case error.POSITION_UNAVAILABLE:
                errorMessage = 'Location information unavailable.';
                break;
            case error.TIMEOUT:
                errorMessage = 'Location request timed out.';
                break;
        }
        setState(prev => ({
            ...prev,
            error: errorMessage,
            isLoading: false,
        }));
    }, []);

    const requestLocation = useCallback(() => {
        if (!state.isSupported) {
            setState(prev => ({
                ...prev,
                error: 'Geolocation is not supported by your browser.',
            }));
            return;
        }

        setState(prev => ({ ...prev, isLoading: true, error: null }));

        const geoOptions: PositionOptions = {
            enableHighAccuracy: options?.enableHighAccuracy ?? true,
            timeout: options?.timeout ?? 10000,
            maximumAge: 0,
        };

        if (options?.watchPosition) {
            const id = navigator.geolocation.watchPosition(
                handleSuccess,
                handleError,
                geoOptions
            );
            setWatchId(id);
        } else {
            navigator.geolocation.getCurrentPosition(
                handleSuccess,
                handleError,
                geoOptions
            );
        }
    }, [state.isSupported, options, handleSuccess, handleError]);

    const clearWatch = useCallback(() => {
        if (watchId !== null) {
            navigator.geolocation.clearWatch(watchId);
            setWatchId(null);
        }
    }, [watchId]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (watchId !== null) {
                navigator.geolocation.clearWatch(watchId);
            }
        };
    }, [watchId]);

    return {
        ...state,
        requestLocation,
        clearWatch,
    };
}
