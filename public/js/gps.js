/**
 * AttendX GPS Helper
 * Wraps the Geolocation API with proper error handling.
 */

const GPS_CONFIG = {
  enableHighAccuracy: true,
  timeout: 12000,        // 12 seconds
  maximumAge: 30000,     // Cache location for 30 seconds
};

/**
 * Gets the current GPS position.
 * @returns {Promise<{latitude: number, longitude: number, accuracy: number}>}
 */
async function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this device.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude:  position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy:  Math.round(position.coords.accuracy),
        });
      },
      (error) => {
        let message;
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message = 'Location access denied. Please enable location permissions in your browser settings.';
            break;
          case error.POSITION_UNAVAILABLE:
            message = 'Your location is currently unavailable. Please try again.';
            break;
          case error.TIMEOUT:
            message = 'Location request timed out. Please try again in a moment.';
            break;
          default:
            message = 'Failed to get location. Please try again.';
        }
        reject(new Error(message));
      },
      GPS_CONFIG
    );
  });
}

/**
 * Calculates the distance between two GPS coordinates using the Haversine formula.
 * @param {number} lat1
 * @param {number} lon1
 * @param {number} lat2
 * @param {number} lon2
 * @returns {number} Distance in meters
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in metres
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
