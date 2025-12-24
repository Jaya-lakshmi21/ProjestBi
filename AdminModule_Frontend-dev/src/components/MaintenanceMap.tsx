import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import SimpleGoogleMap from '@/components/global/SimpleGoogleMap';

// Fix for default marker icons in Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MaintenanceMapProps {
  apiKey?: string;
  center?: { lat: number; lng: number };
  zoom?: number;
  entityLabel?: string;
  markers?: Array<{
    id?: string;
    position: { lat: number; lng: number };
    title?: string;
    status?: string;
    issueType?: string;
    modemNumber?: string;
    feeders?: number;
    lastComm?: string;
    tamperAlert?: {
      type: string;
      description: string;
      time: string;
    };
  }>;
}

const MaintenanceMap: React.FC<MaintenanceMapProps> = ({
  apiKey,
  center = { lat: 17.4678, lng: 78.3779 }, // Center between Hafeezpet and Madhapur
  zoom = 13,
  entityLabel = 'Modem',
  markers = [],
}) => {
  const inactiveModems = markers.filter(m => m.status === 'Non-Communicating').length;
  const activeModems = markers.filter(m => m.status === 'Communicating').length;
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const assetLabel = entityLabel || 'Modem';

  // If API key exists, use SimpleGoogleMap (best experience)
  if (apiKey && apiKey.trim() !== '') {
    return (
      <div style={{ height: '500px', width: '100%', position: 'relative', minHeight: '500px' }}>
        {/* Stats Overlay */}
        <div
          style={{
            position: 'absolute',
            top: '16px',
            right: '0px',
            zIndex: 10,
            backgroundColor: 'white',
            padding: '12px',
            borderRadius: '8px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: inactiveModems > 0 || activeModems > 0 ? '8px' : '0',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                backgroundColor: '#dc272c',
              }}
            />
            <span style={{ fontSize: '14px', color: '#333' }}>
              In-Active Modems: {inactiveModems}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                backgroundColor: '#163b7c',
              }}
            />
            <span style={{ fontSize: '14px', color: '#333' }}>Active Modems: {activeModems}</span>
          </div>
        </div>

        <SimpleGoogleMap
          apiKey={apiKey}
          center={center}
          zoom={zoom}
          markers={markers.map(m => ({
            id: m.id,
            position: m.position,
            title: m.title || 'Location',
            infoContent: `
              <div style="
                padding: 16px;
                min-width: 280px;
                max-width: 320px;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              ">
                <div style="margin-bottom: 12px;">
                  <div style="font-size: 12px; color: #666; margin-bottom: 4px;">${assetLabel} Number:</div>
                  <div style="font-size: 14px; font-weight: 600; color: #163b7c;">${m.modemNumber || 'N/A'}</div>
                </div>

                <div style="margin-bottom: 12px;">
                  <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Feeders:</div>
                  <div style="font-size: 14px; color: #333;">${m.feeders || 0}</div>
                </div>

                <div style="margin-bottom: 12px;">
                  <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Last Comm:</div>
                  <div style="font-size: 14px; color: #333;">${m.lastComm || 'N/A'}</div>
                </div>

                ${
                  m.tamperAlert
                    ? `
                  <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 16px 0;" />
                  <div style="margin-bottom: 8px;">
                    <div style="font-size: 14px; font-weight: 600; color: #dc272c; margin-bottom: 8px;">Tamper Alert</div>
                  </div>
                  <div style="margin-bottom: 8px;">
                    <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Type:</div>
                    <div style="font-size: 14px; color: #333;">${m.tamperAlert.type}</div>
                  </div>
                  <div style="margin-bottom: 8px;">
                    <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Tamper Description:</div>
                    <div style="font-size: 14px; color: #333;">"${m.tamperAlert.description}"</div>
                  </div>
                  <div>
                    <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Time:</div>
                    <div style="font-size: 14px; color: #333;">${m.tamperAlert.time}</div>
                  </div>
                `
                    : ''
                }
              </div>
            `,
            color: m.status === 'Communicating' ? '#163b7c' : '#dc272c',
          }))}
          style={{ width: '100%', height: '100%' }}
          mapOptions={{
            mapTypeControl: true,
            streetViewControl: false,
            fullscreenControl: true,
            zoomControl: true,
            gestureHandling: 'greedy',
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
          }}
        />
      </div>
    );
  }

  // Use Leaflet with OpenStreetMap (works without API key, markers stay accurate)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Initialize map
    const map = L.map(mapContainerRef.current, {
      center: [center.lat, center.lng],
      zoom: zoom,
      zoomControl: true,
      attributionControl: false,
    });

    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update map center and zoom
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setView([center.lat, center.lng], zoom);
    }
  }, [center.lat, center.lng, zoom]);

  // Add/update markers
  useEffect(() => {
    if (!mapRef.current) return;

    // Remove existing markers
    markersRef.current.forEach(marker => {
      mapRef.current?.removeLayer(marker);
    });
    markersRef.current = [];

    // Create custom icon for each marker
    markers.forEach(marker => {
      const color = marker.status === 'Communicating' ? '#163b7c' : '#dc272c';
      const markerId = `marker-${marker.id || Math.random()}`;

      // Create custom SVG icon with hover support
      const svgIcon = L.divIcon({
        className: 'custom-marker',
        html: `
          <div id="${markerId}" style="
            width: 32px;
            height: 60px;
            position: relative;
            cursor: pointer;
          ">
            <div class="marker-icon" style="
              width: 32px;
              height: 40px;
              position: relative;
            ">
              <svg width="32" height="40" viewBox="0 0 32 40" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">
                <path d="M16 0C7.163 0 0 7.163 0 16c0 8 16 24 16 24s16-16 16-24C32 7.163 24.837 0 16 0z" fill="${color}"/>
                <circle cx="16" cy="16" r="8" fill="white"/>
              </svg>
            </div>
            <div class="marker-label" style="
              position: absolute;
              top: 42px;
              left: 50%;
              transform: translateX(-50%);
              background: white;
              padding: 4px 8px;
              border-radius: 4px;
              font-size: 11px;
              font-weight: 600;
              white-space: nowrap;
              box-shadow: 0 2px 6px rgba(0,0,0,0.2);
              color: #333;
              border: 1px solid rgba(0,0,0,0.1);
              cursor: pointer;
            ">${marker.title || 'Location'}</div>
          </div>
        `,
        iconSize: [32, 60],
        iconAnchor: [16, 60],
      });

      const leafletMarker = L.marker([marker.position.lat, marker.position.lng], {
        icon: svgIcon,
      }).addTo(mapRef.current!);

      // Create hover popup with detailed information
      const popupContent = `
        <div style="
          padding: 16px;
          min-width: 280px;
          max-width: 320px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        ">
          <div style="margin-bottom: 12px;">
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">${assetLabel} Number:</div>
            <div style="font-size: 14px; font-weight: 600; color: #163b7c;">${marker.modemNumber || 'N/A'}</div>
          </div>

          <div style="margin-bottom: 12px;">
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Feeders:</div>
            <div style="font-size: 14px; color: #333;">${marker.feeders || 0}</div>
          </div>

          <div style="margin-bottom: 12px;">
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Last Comm:</div>
            <div style="font-size: 14px; color: #333;">${marker.lastComm || 'N/A'}</div>
          </div>

          ${
            marker.tamperAlert
              ? `
            <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 16px 0;" />
            <div style="margin-bottom: 8px;">
              <div style="font-size: 14px; font-weight: 600; color: #dc272c; margin-bottom: 8px;">Tamper Alert</div>
            </div>
            <div style="margin-bottom: 8px;">
              <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Type:</div>
              <div style="font-size: 14px; color: #333;">${marker.tamperAlert.type}</div>
            </div>
            <div style="margin-bottom: 8px;">
              <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Tamper Description:</div>
              <div style="font-size: 14px; color: #333;">"${marker.tamperAlert.description}"</div>
            </div>
            <div>
              <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Time:</div>
              <div style="font-size: 14px; color: #333;">${marker.tamperAlert.time}</div>
            </div>
          `
              : ''
          }
        </div>
      `;

      // Create custom popup
      const popup = L.popup({
        className: 'custom-popup',
        maxWidth: 320,
      }).setContent(popupContent);

      leafletMarker.bindPopup(popup);

      // Hover interactions for smooth open/close behaviour
      let hoverTimeout: NodeJS.Timeout | null = null;

      const openPopup = () => {
        if (hoverTimeout) clearTimeout(hoverTimeout);
        leafletMarker.openPopup();
      };

      const scheduleClose = () => {
        if (hoverTimeout) clearTimeout(hoverTimeout);
        hoverTimeout = setTimeout(() => {
          leafletMarker.closePopup();
        }, 200);
      };

      leafletMarker.on('mouseover', openPopup);
      leafletMarker.on('mouseout', scheduleClose);
      leafletMarker.on('popupopen', (event: L.PopupEvent) => {
        const popupEl = event.popup.getElement();
        if (!popupEl) return;

        const handlePopupEnter = () => {
          if (hoverTimeout) clearTimeout(hoverTimeout);
        };

        const handlePopupLeave = () => {
          scheduleClose();
        };

        popupEl.addEventListener('mouseenter', handlePopupEnter);
        popupEl.addEventListener('mouseleave', handlePopupLeave);
      });

      markersRef.current.push(leafletMarker);
    });
  }, [markers]);

  return (
    <div
      style={{
        height: '500px',
        width: '100%',
        position: 'relative',
        minHeight: '500px',
        marginTop: '-1px',
      }}
    >
      {/* Stats Overlay */}
      <div
        style={{
          position: 'absolute',
          top: '16px',
          right: '0px',
          zIndex: 10,
          backgroundColor: 'white',
          padding: '12px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: inactiveModems > 0 || activeModems > 0 ? '8px' : '0',
          }}
        >
          <div
            style={{
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              backgroundColor: '#dc272c',
            }}
          />
          <span style={{ fontSize: '14px', color: '#333' }}>
            In-Active Modems: {inactiveModems}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div
            style={{
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              backgroundColor: '#163b7c',
            }}
          />
          <span style={{ fontSize: '14px', color: '#333' }}>Active Modems: {activeModems}</span>
        </div>
      </div>

      {/* Leaflet Map Container */}
      <div
        ref={mapContainerRef}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '0 0 24px 24px',
          zIndex: 1,
        }}
      />

      {/* Custom CSS for popup styling with smooth animations */}
      <style>{`
        .leaflet-control-attribution {
          display: none !important;
        }
        .custom-popup .leaflet-popup-content-wrapper {
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          padding: 0;
          transform-origin: bottom center;
          animation: popupScaleIn 0.25s ease forwards;
        }
        .custom-popup .leaflet-popup-content {
          margin: 0;
          line-height: 1.5;
        }
        .custom-popup .leaflet-popup-tip {
          background: white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          animation: popupTipFadeIn 0.3s ease-out;
        }
        .custom-marker {
          cursor: pointer !important;
          transition: transform 0.2s ease;
        }
        .custom-marker:hover {
          transform: scale(1.1);
          z-index: 1000 !important;
        }
        .custom-marker > div {
          pointer-events: auto !important;
        }
        .custom-marker .marker-icon,
        .custom-marker .marker-label {
          pointer-events: auto !important;
        }
        .custom-marker:hover .marker-icon svg {
          filter: drop-shadow(0 4px 8px rgba(0,0,0,0.4));
          transition: filter 0.2s ease;
        }
        .leaflet-marker-icon {
          pointer-events: auto !important;
        }
        @keyframes popupTipFadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes popupScaleIn {
          from {
            opacity: 0;
            transform: scale(0.94) translateY(-4px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default MaintenanceMap;
