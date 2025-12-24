// Google Maps Configuration
export const GOOGLE_MAPS_CONFIG = {
  // Default center coordinates (Manila, Philippines)
  DEFAULT_CENTER: {
    lat: 14.5995,
    lng: 120.9842,
  },

  // Default zoom level
  DEFAULT_ZOOM: 12,

  // Map type options
  MAP_TYPES: {
    ROADMAP: 'roadmap',
    SATELLITE: 'satellite',
    HYBRID: 'hybrid',
    TERRAIN: 'terrain',
  },

  // Animation options
  ANIMATIONS: {
    BOUNCE: 1,
    DROP: 2,
  },

  // Default map options
  DEFAULT_MAP_OPTIONS: {
    streetViewControl: false,
    mapTypeControl: true,
    fullscreenControl: true,
    zoomControl: true,
    scrollwheel: true,
    draggable: true,
    clickableIcons: true,
    styles: [
      {
        featureType: 'poi',
        elementType: 'labels',
        stylers: [{ visibility: 'off' }],
      },
    ],
  },

  // Common locations (you can customize these)
  COMMON_LOCATIONS: {
    MANILA: { lat: 14.5995, lng: 120.9842, name: 'Manila' },
    CEBU: { lat: 10.3157, lng: 123.8854, name: 'Cebu' },
    DAVAO: { lat: 7.1907, lng: 125.4553, name: 'Davao' },
    BAGUIO: { lat: 16.4023, lng: 120.596, name: 'Baguio' },
    QUEZON_CITY: { lat: 14.676, lng: 121.0437, name: 'Quezon City' },
    CALOOCAN: { lat: 14.6546, lng: 120.9842, name: 'Caloocan' },
    LAS_PINAS: { lat: 14.4446, lng: 120.9934, name: 'Las Piñas' },
    MAKATI: { lat: 14.5547, lng: 121.0244, name: 'Makati' },
    MUNTINLUPA: { lat: 14.4081, lng: 121.0405, name: 'Muntinlupa' },
    PARANAQUE: { lat: 14.4791, lng: 121.0198, name: 'Parañaque' },
    PASIG: { lat: 14.5764, lng: 121.0851, name: 'Pasig' },
    SAN_JUAN: { lat: 14.6019, lng: 121.0355, name: 'San Juan' },
    TATAG: { lat: 14.5183, lng: 121.0505, name: 'Taguig' },
    VALENZUELA: { lat: 14.6969, lng: 120.9842, name: 'Valenzuela' },
    PASAY: { lat: 14.5378, lng: 121.0014, name: 'Pasay' },
    MARIKINA: { lat: 14.6507, lng: 121.1029, name: 'Marikina' },
    NAVOTAS: { lat: 14.6546, lng: 120.9436, name: 'Navotas' },
    MALABON: { lat: 14.6626, lng: 120.9565, name: 'Malabon' },
    PATEROS: { lat: 14.5407, lng: 121.0694, name: 'Pateros' },
  },
};

// Helper function to get location by name
export const getLocationByName = (name: string) => {
  const upperName = name.toUpperCase().replace(/\s+/g, '_');
  return GOOGLE_MAPS_CONFIG.COMMON_LOCATIONS[
    upperName as keyof typeof GOOGLE_MAPS_CONFIG.COMMON_LOCATIONS
  ];
};

// Helper function to get all location names
export const getAllLocationNames = () => {
  return Object.values(GOOGLE_MAPS_CONFIG.COMMON_LOCATIONS).map(loc => loc.name);
};

// Helper function to validate coordinates
export const isValidCoordinates = (lat: number, lng: number): boolean => {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
};

// Helper function to calculate distance between two points (Haversine formula)
export const calculateDistance = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};
