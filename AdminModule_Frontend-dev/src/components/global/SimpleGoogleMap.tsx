import React, { useEffect, useRef, useState } from 'react';

// Extend Window interface for Google Maps
declare global {
  interface Window {
    google: typeof google;
  }
}

type ExtendedMapOptions = google.maps.MapOptions & {
  gestureHandling?: 'cooperative' | 'greedy' | 'none' | 'auto';
};

interface SimpleGoogleMapProps {
  apiKey: string;
  center?: { lat: number; lng: number };
  zoom?: number;
  markerPosition?: { lat: number; lng: number };
  markers?: Array<{
    id?: string;
    position: { lat: number; lng: number };
    title?: string;
    infoContent?: string;
    color?: string;
  }>;
  mapOptions?: ExtendedMapOptions;
  style?: React.CSSProperties;
  onMarkerClick?: (marker: any) => void;
  showStats?: boolean;
  statsData?: Array<{
    label: string;
    count: number;
    color: string;
  }>;
}

const SimpleGoogleMap: React.FC<SimpleGoogleMapProps> = ({
  apiKey,
  center = { lat: 17.4667, lng: 78.4154 },
  zoom = 13,
  markerPosition,
  markers = [],
  mapOptions = {} as ExtendedMapOptions,
  style = { width: '100%', height: '400px' },
  onMarkerClick,
  showStats = false,
  statsData = [],
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [markerRefs, setMarkerRefs] = useState<google.maps.Marker[]>([]);
  const [infoWindow, setInfoWindow] = useState<google.maps.InfoWindow | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the Google Maps JavaScript API
  useEffect(() => {
    if (loaded) return;

    if (!apiKey) {
      setError('Google Maps API key is required');
      return;
    }

    const loadGoogleMapsAPI = () => {
      // Check if script already exists
      const existingScript = document.querySelector('script[src*="maps.googleapis.com"]');
      if (existingScript) {
        setLoaded(true);
        return;
      }

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google && window.google.maps) {
          setLoaded(true);
          setError(null);
        } else {
          setError('Google Maps API failed to load');
        }
      };
      script.onerror = () => {
        console.error('Failed to load Google Maps API');
        setError('Failed to load Google Maps API. Please check your API key.');
      };
      document.head.appendChild(script);
    };

    if (!window.google || !window.google.maps) {
      loadGoogleMapsAPI();
    } else {
      // Google Maps already loaded
      setLoaded(true);
      setError(null);
    }
  }, [apiKey, loaded]);

  // Initialize map
  useEffect(() => {
    if (!loaded || !mapRef.current || !window.google || !window.google.maps) {
      console.log('Map initialization skipped:', {
        loaded,
        hasRef: !!mapRef.current,
        hasGoogle: !!window.google,
      });
      return;
    }

    try {
      const newMap = new window.google.maps.Map(mapRef.current, {
        center,
        zoom,
        mapTypeControl: true,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
        ...mapOptions,
      });

      setMap(newMap);
      console.log('✅ Google Map initialized successfully');
    } catch (err) {
      console.error('❌ Error initializing Google Map:', err);
      setError('Failed to initialize map. Please check your API key and browser console.');
    }

    return () => {
      setMap(null);
    };
  }, [loaded, center, zoom, mapOptions]);

  // Create info window
  useEffect(() => {
    if (!loaded || !window.google) return;

    const infoWin = new window.google.maps.InfoWindow();
    setInfoWindow(infoWin);

    return () => {
      if (infoWin) {
        infoWin.close();
      }
    };
  }, [loaded]);

  // Handle markers
  useEffect(() => {
    if (!map || !loaded || !window.google) return;

    // Clear existing markers
    markerRefs.forEach(marker => {
      marker.setMap(null);
    });
    const newMarkers: google.maps.Marker[] = [];

    // Add markers from markers array
    const markersToAdd =
      markers.length > 0 ? markers : markerPosition ? [{ position: markerPosition }] : [];

    markersToAdd.forEach((markerData, index) => {
      const markerColor = markerData.color || '#163b7c';

      const marker = new window.google.maps.Marker({
        position: markerData.position,
        map,
        title: markerData.title || `Location ${index + 1}`,
        animation: window.google.maps.Animation.DROP,
        icon: {
          url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
              <path fill="${markerColor}" stroke="#FFFFFF" stroke-width="2" d="M16 2C9.373 2 4 7.373 4 14c0 8 12 16 12 16s12-8 12-16c0-6.627-5.373-12-12-12z"/>
              <circle fill="#FFFFFF" cx="16" cy="14" r="6"/>
            </svg>
          `)}`,
          scaledSize: new window.google.maps.Size(32, 32),
          anchor: new window.google.maps.Point(16, 32),
        },
      });

      // Add click listener for info window
      if (markerData.infoContent && infoWindow) {
        marker.addListener('click', () => {
          infoWindow.setContent(markerData.infoContent ?? '');
          infoWindow.open({
            map,
            anchor: marker,
          });
          if (onMarkerClick) {
            onMarkerClick(markerData);
          }
        });
      } else if (onMarkerClick) {
        marker.addListener('click', () => {
          onMarkerClick(markerData);
        });
      }

      newMarkers.push(marker);
    });

    setMarkerRefs(newMarkers);

    return () => {
      newMarkers.forEach(marker => {
        marker.setMap(null);
      });
    };
  }, [map, loaded, markers, markerPosition, infoWindow, onMarkerClick]);

  // Show error message if API key is missing or loading failed
  if (error || !apiKey) {
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f5f5f5',
          border: '2px dashed #ccc',
          borderRadius: '8px',
        }}
      >
        <div style={{ textAlign: 'center', padding: '20px' }}>
          <p style={{ color: '#666', marginBottom: '8px', fontWeight: '500' }}>
            {error || 'Google Maps API Key Required'}
          </p>
          <p style={{ color: '#999', fontSize: '12px' }}>
            Please configure VITE_GOOGLE_MAPS_API_KEY in your .env file
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {!loaded && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            zIndex: 1,
          }}
        >
          <p style={{ color: '#666' }}>Loading map...</p>
        </div>
      )}
      <div ref={mapRef} style={style} />
      {showStats && statsData.length > 0 && loaded && (
        <div
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            zIndex: 1000,
            backgroundColor: 'white',
            padding: '12px',
            borderRadius: '8px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}
        >
          {statsData.map((stat, index) => (
            <div
              key={index}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: index < statsData.length - 1 ? '8px' : '0',
              }}
            >
              <div
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  backgroundColor: stat.color,
                }}
              />
              <span style={{ fontSize: '14px', color: '#333' }}>
                {stat.label}: {stat.count}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SimpleGoogleMap;
