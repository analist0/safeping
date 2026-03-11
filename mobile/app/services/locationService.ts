/**
 * Location Service for SafePing Mobile App
 * Handles location permissions and geolocation.
 */

import * as Location from 'expo-location';

export interface LocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
}

/**
 * Request location permissions
 */
export async function requestLocationPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
}

/**
 * Get current location
 */
export async function getCurrentLocation(): Promise<LocationData | null> {
  try {
    // Check permission first
    const hasPermission = await requestLocationPermission();
    if (!hasPermission) {
      console.warn('Location permission denied');
      return null;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracy: location.coords.accuracy ?? undefined,
      altitude: location.coords.altitude ?? undefined,
      heading: location.coords.heading ?? undefined,
      speed: location.coords.speed ?? undefined,
    };
  } catch (error) {
    console.error('Error getting location:', error);
    return null;
  }
}

/**
 * Get location as "lat,lng" string
 */
export async function getLocationString(): Promise<string | null> {
  const location = await getCurrentLocation();
  if (location) {
    return `${location.latitude},${location.longitude}`;
  }
  return null;
}

/**
 * Watch location changes
 */
export async function watchLocation(
  callback: (location: LocationData) => void,
  options: Location.LocationOptions = {
    accuracy: Location.Accuracy.High,
    timeInterval: 5000,
    distanceInterval: 10,
  }
): Promise<Location.LocationSubscription> {
  const subscription = await Location.watchPositionAsync(options, (location) => {
    callback({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracy: location.coords.accuracy ?? undefined,
      altitude: location.coords.altitude ?? undefined,
      heading: location.coords.heading ?? undefined,
      speed: location.coords.speed ?? undefined,
    });
  });
  return subscription;
}

/**
 * Reverse geocode - get address from coordinates
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<Location.LocationGeocodedAddress | null> {
  try {
    const addresses = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });
    return addresses[0] || null;
  } catch (error) {
    console.error('Error reverse geocoding:', error);
    return null;
  }
}

/**
 * Geocode - get coordinates from address
 */
export async function geocode(address: string): Promise<LocationData | null> {
  try {
    const locations = await Location.geocodeAsync(address);
    if (locations.length > 0) {
      return {
        latitude: locations[0].latitude,
        longitude: locations[0].longitude,
      };
    }
    return null;
  } catch (error) {
    console.error('Error geocoding:', error);
    return null;
  }
}

export default {
  requestLocationPermission,
  getCurrentLocation,
  getLocationString,
  watchLocation,
  reverseGeocode,
  geocode,
};
