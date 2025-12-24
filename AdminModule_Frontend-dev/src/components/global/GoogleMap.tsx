import React, { useEffect, useRef, useState, useMemo } from 'react';
import Holder from '@components/global/Holder';

interface Marker {
  position: google.maps.LatLngLiteral;
  title?: string;
  infoContent?: string;
  id?: string;
  idLabel?: string;
  latestAlert?: string;
  dtrId?: string;
  feeders?: number;
  lastComm?: string;
  alertType?: string;
  tamperDescription?: string;
  alertTime?: string;
}

interface GoogleMapProps {
  apiKey: string;
  center?: google.maps.LatLngLiteral;
  zoom?: number;
  markers?: Marker[];
  libraries?: string[];
  mapOptions?: google.maps.MapOptions;
  className?: string;
  style?: React.CSSProperties;
  onReady?: (map: google.maps.Map, googleMaps: any) => void;
  onClick?: (event: google.maps.MapMouseEvent) => void;
  onIdle?: () => void;
  title: string;
  hasDownload?: boolean;
  handleDownload?: () => void;
  onDownload?: (format: 'png' | 'excel') => void;
  loading?: boolean;
  holderHeight?: string | number;
  holderClassName?: string;
  contentPadding?: string;
  showStatsSection?: boolean;
  onMarkerIdClick?: (id: string) => void;
  alertMarkerColor?: string;
  normalMarkerColor?: string;
}

export default function GoogleMap({
  apiKey,
  center = { lat: 28.6139, lng: 77.209 },
  zoom = 12,
  markers = [],
  libraries = [],
  mapOptions = {},
  className,
  style,
  onReady,
  onClick,
  onIdle,
  title,
  hasDownload = false,
  handleDownload,
  onDownload,
  loading = false,
  holderHeight,
  holderClassName,
  contentPadding = 'p-4',
  showStatsSection = false,
  onMarkerIdClick,
  alertMarkerColor = '#dc272c',
  normalMarkerColor = '#163b7c',
}: GoogleMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRefs = useRef<google.maps.Marker[]>([]);
  const listenersRef = useRef<google.maps.MapsEventListener[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const loadedKeyRef = useRef<string | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  // ---- Script loader (singleton per src) ----
  const loadGoogleMaps = (key: string, libs: string[] = []): Promise<any> => {
    if (typeof window === 'undefined') return Promise.resolve(null);
    if (window.google && window.google.maps) return Promise.resolve(window.google);

    const src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}` +
      (libs.length ? `&libraries=${libs.join(',')}` : '') +
      `&v=weekly`;

    (window as any).__gmapsScriptPromises = (window as any).__gmapsScriptPromises || {};
    if (!(window as any).__gmapsScriptPromises[src]) {
      (window as any).__gmapsScriptPromises[src] = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve(window.google);
        script.onerror = () => reject(new Error('Failed to load Google Maps JS API script.'));
        document.head.appendChild(script);
      });
    }
    return (window as any).__gmapsScriptPromises[src];
  };
  // ---- Initialize map once the script is loaded ----
  useEffect(() => {
    let cancelled = false;
    if (!apiKey) return;

    setIsMapReady(false);

    loadGoogleMaps(apiKey, libraries)
      .then(google => {
        if (cancelled || !google || !containerRef.current) return;
        if (!mapRef.current) {
          mapRef.current = new google.maps.Map(containerRef.current, {
            center,
            zoom,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            ...mapOptions,
          });

          // Shared info window for markers (without close button)
          infoWindowRef.current = new google.maps.InfoWindow({
            disableAutoPan: false,
          });

          // Hide the close button via CSS
          const style = document.createElement('style');
          style.textContent = `
            .gm-ui-hover-effect {
              display: none !important;
            }
          `;
          document.head.appendChild(style);

          // Wire events
          if (onClick && mapRef.current) {
            listenersRef.current.push(
              mapRef.current.addListener('click', (e: google.maps.MapMouseEvent) => onClick(e))
            );
          }
          if (onIdle && mapRef.current) {
            listenersRef.current.push(mapRef.current.addListener('idle', () => onIdle()));
          }

          if (onReady && mapRef.current) onReady(mapRef.current, google);
        }

        loadedKeyRef.current = apiKey;
        setIsMapReady(true);
      })
      .catch(err => {
        console.error(err);
        setIsMapReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey, libraries]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google?.maps || !isMapReady) return;

    const currentCenter = map.getCenter();
    if (
      !currentCenter ||
      Math.abs(currentCenter.lat() - center.lat) > 1e-9 ||
      Math.abs(currentCenter.lng() - center.lng) > 1e-9
    ) {
      map.setCenter(center);
    }
    if (map.getZoom() !== zoom) {
      map.setZoom(zoom);
    }
  }, [center, zoom, isMapReady]);

  // ---- Update map options (shallow apply) ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google?.maps || !isMapReady) return;
    if (mapOptions && Object.keys(mapOptions).length) {
      map.setOptions({ ...mapOptions });
    }
  }, [mapOptions, isMapReady]);

  // ---- Render markers whenever markers prop changes or map becomes ready ----
  useEffect(() => {
    const google = window.google;
    const map = mapRef.current;
    if (!google?.maps || !map || !isMapReady) return;

    // Clear old markers
    markerRefs.current.forEach(m => m.setMap(null));
    markerRefs.current = [];

    markers.forEach(m => {
      // Get marker color based on latest alert
      const markerColor = m.latestAlert ? alertMarkerColor : normalMarkerColor;

      const marker = new google.maps.Marker({
        position: m.position,
        title: m.title,
        map,
        icon: {
          url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
              <path fill="${markerColor}" stroke="#FFFFFF" stroke-width="2" d="M16 2C9.373 2 4 7.373 4 14c0 8 12 16 12 16s12-8 12-16c0-6.627-5.373-12-12-12z"/>
              <circle fill="#FFFFFF" cx="16" cy="14" r="6"/>
            </svg>
          `)}`,
          scaledSize: new google.maps.Size(32, 32),
          anchor: new google.maps.Point(16, 32),
        },
      });

      // Optional info window on hover
      const markerId = m.id || m.dtrId; // Support both new 'id' and legacy 'dtrId'
      const markerIdLabel = m.idLabel || 'DTR ID'; // Default label if not provided

      if (m.infoContent || markerId || m.feeders || m.lastComm || m.alertType) {
        let isHoveringMarker = false;
        let isHoveringInfoWindow = false;
        let closeTimeout: NodeJS.Timeout | null = null;

        const showInfoWindow = () => {
          let content = '';

          // Build structured content
          if (markerId || m.feeders || m.lastComm || m.alertType) {
            content = `
              <div id="info-window-content-${
                markerId || 'marker'
              }" style="padding: 12px; min-width: 250px; font-family: Arial, sans-serif;">
                ${
                  markerId
                    ? `<div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                      <span style="font-weight: 600; color: #333; font-size: 14px;">${markerIdLabel}:</span>
                      ${
                        onMarkerIdClick
                          ? `<a
                          href="javascript:void(0);"
                          id="marker-link-${markerId}"
                          style="color: #1a73e8; text-decoration: none; font-weight: 500; cursor: pointer; border-bottom: 1px solid transparent; transition: border-color 0.2s; font-size: 14px;"
                          onmouseover="this.style.borderBottom='1px solid #1a73e8'"
                          onmouseout="this.style.borderBottom='1px solid transparent'"
                        >
                          ${markerId}
                        </a>`
                          : `<span style="color: #1a73e8; font-weight: 500; font-size: 14px;">${markerId}</span>`
                      }
                    </div>`
                    : ''
                }
                ${
                  m.feeders !== undefined
                    ? `<div style="margin-bottom: 6px;">
                      <span style="font-weight: 600; color: #555; font-size: 13px;">Feeders:</span>
                      <span style="color: #333; margin-left: 4px; font-size: 13px;">${m.feeders}</span>
                    </div>`
                    : ''
                }
                ${
                  m.lastComm
                    ? `<div style="margin-bottom: 6px;">
                      <span style="font-weight: 600; color: #555; font-size: 13px;">Last Comm:</span>
                      <span style="color: #333; margin-left: 4px; font-size: 13px;">${m.lastComm}</span>
                    </div>`
                    : ''
                }
                ${
                  m.latestAlert || m.alertType
                    ? `<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #e0e0e0;">
                      <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;"></span>
                        <span style="font-weight: 700; color: #d32f2f; font-size: 13px;">${
                          m.latestAlert || 'Alert'
                        }</span>
                      </div>
                      ${
                        m.alertType
                          ? `<div style="margin-bottom: 6px;">
                          <span style="font-weight: 600; color: #555; font-size: 13px;">Type:</span>
                          <span style="color: #333; margin-left: 4px; font-size: 13px;">${m.alertType}</span>
                        </div>`
                          : ''
                      }
                      ${
                        m.tamperDescription
                          ? `<div style="margin-bottom: 6px;">
                          <span style="font-weight: 600; color: #555; font-size: 13px;">Tamper Description:</span>
                          <span style="color: #333; margin-left: 4px; font-size: 13px;">"${m.tamperDescription}"</span>
                        </div>`
                          : ''
                      }
                      ${
                        m.alertTime
                          ? `<div style="margin-bottom: 4px;">
                          <span style="font-weight: 600; color: #555; font-size: 13px;">Time:</span>
                          <span style="color: #333; margin-left: 4px; font-size: 13px;">${m.alertTime}</span>
                        </div>`
                          : ''
                      }
                    </div>`
                    : ''
                }
                ${
                  m.infoContent
                    ? `<div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #e0e0e0; font-size: 13px;">${m.infoContent}</div>`
                    : ''
                }
              </div>
            `;
          } else {
            content = m.infoContent || '';
          }

          infoWindowRef.current?.setContent(content);
          infoWindowRef.current?.open({ anchor: marker, map });

          // Add click listener to ID link after InfoWindow is rendered
          if (markerId && onMarkerIdClick) {
            setTimeout(() => {
              const markerLink = document.getElementById(`marker-link-${markerId}`);
              if (markerLink) {
                markerLink.addEventListener('click', e => {
                  e.preventDefault();
                  e.stopPropagation();
                  onMarkerIdClick(markerId);
                });
              }

              // Add hover listeners to info window content to keep it open
              const infoWindowContent = document.getElementById(
                `info-window-content-${markerId || 'marker'}`
              );
              if (infoWindowContent) {
                const parentDiv = infoWindowContent.parentElement?.parentElement?.parentElement;
                if (parentDiv) {
                  parentDiv.addEventListener('mouseenter', () => {
                    isHoveringInfoWindow = true;
                    if (closeTimeout) {
                      clearTimeout(closeTimeout);
                      closeTimeout = null;
                    }
                  });
                  parentDiv.addEventListener('mouseleave', () => {
                    isHoveringInfoWindow = false;
                    closeTimeout = setTimeout(() => {
                      if (!isHoveringMarker && !isHoveringInfoWindow) {
                        infoWindowRef.current?.close();
                      }
                    }, 100);
                  });
                }
              }
            }, 0);
          }
        };

        const scheduleClose = () => {
          closeTimeout = setTimeout(() => {
            if (!isHoveringMarker && !isHoveringInfoWindow) {
              infoWindowRef.current?.close();
            }
          }, 100);
        };

        marker.addListener('mouseover', () => {
          isHoveringMarker = true;
          if (closeTimeout) {
            clearTimeout(closeTimeout);
            closeTimeout = null;
          }
          showInfoWindow();
        });

        marker.addListener('mouseout', () => {
          isHoveringMarker = false;
          scheduleClose();
        });
      }

      markerRefs.current.push(marker);
    });

    return () => {
      markerRefs.current.forEach(m => m.setMap(null));
      markerRefs.current = [];
    };
  }, [markers, isMapReady, alertMarkerColor, normalMarkerColor, onMarkerIdClick]);

  useEffect(() => {
    return () => {
      listenersRef.current.forEach(l => l.remove && l.remove());
      listenersRef.current = [];
    };
  }, []);

  // ---- Calculate alert statistics for stats section ----
  const alertStats = useMemo(() => {
    if (!showStatsSection || markers.length === 0) return [];

    // Count markers with alerts vs without alerts
    let alertCount = 0;
    let noAlertCount = 0;

    markers.forEach(marker => {
      if (marker.latestAlert) {
        alertCount++;
      } else {
        noAlertCount++;
      }
    });

    // Return both categories: Active Alerts and Normal (always show both)
    return [
      {
        alertType: 'Active Alerts',
        count: alertCount,
        color: alertMarkerColor,
      },
      {
        alertType: 'Normal',
        count: noAlertCount,
        color: normalMarkerColor,
      },
    ];
  }, [markers, showStatsSection, alertMarkerColor, normalMarkerColor]);

  return (
    <Holder
      title={title}
      hasDownload={hasDownload}
      handleDownload={handleDownload}
      onDownload={onDownload}
      loading={loading}
      height={holderHeight}
      className={holderClassName}
      contentPadding={contentPadding}
    >
      <div className='relative w-full h-full'>
        {!apiKey ? (
          <div className='flex flex-col items-center justify-center h-full min-h-[400px] bg-gray-50 dark:bg-gray-800 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600'>
            <div className='text-center p-6 max-w-md'>
              <div className='mb-4'>
                <svg
                  className='w-16 h-16 mx-auto text-gray-400'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7'
                  />
                </svg>
              </div>
              <p className='text-gray-700 dark:text-gray-300 mb-2 font-semibold text-lg'>
                Google Maps API Key Required
              </p>
              <p className='text-sm text-gray-600 dark:text-gray-400 mb-4'>
                To display the interactive map, please configure your API key:
              </p>
              <div className='bg-white dark:bg-gray-700 p-4 rounded-lg text-left mb-4'>
                <p className='text-xs font-mono text-gray-800 dark:text-gray-200 mb-2'>
                  1. Create a file:{' '}
                  <code className='bg-gray-100 dark:bg-gray-600 px-2 py-1 rounded'>.env</code> in{' '}
                  <code className='bg-gray-100 dark:bg-gray-600 px-2 py-1 rounded'>
                    AdminModule_Frontend
                  </code>
                </p>
                <p className='text-xs font-mono text-gray-800 dark:text-gray-200 mb-2'>
                  2. Add this line:
                </p>
                <code className='block bg-gray-100 dark:bg-gray-600 px-3 py-2 rounded text-xs text-gray-800 dark:text-gray-200'>
                  VITE_GOOGLE_MAPS_API_KEY=your_api_key_here
                </code>
                <p className='text-xs text-gray-600 dark:text-gray-400 mt-3'>
                  3. Get your API key from:{' '}
                  <a
                    href='https://console.cloud.google.com/google/maps-apis'
                    target='_blank'
                    rel='noopener noreferrer'
                    className='text-blue-600 dark:text-blue-400 underline'
                  >
                    Google Cloud Console
                  </a>
                </p>
                <p className='text-xs text-gray-600 dark:text-gray-400 mt-1'>
                  4. Enable "Maps JavaScript API" in your project
                </p>
                <p className='text-xs text-gray-600 dark:text-gray-400 mt-1'>
                  5. Restart your development server
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            className={className}
            style={{ height: '400px', width: '100%', minHeight: '400px', ...style }}
            aria-label='Google Map'
            role='region'
          />
        )}

        {/* Stats Section Overlay */}
        {showStatsSection && alertStats.length > 0 && (
          <div className='absolute top-4 right-4 z-10'>
            <div className='bg-primary-lightest dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg p-4 shadow-lg'>
              <div className='flex flex-col gap-3'>
                {alertStats.map((stat, index) => (
                  <div key={index} className='flex items-center gap-3'>
                    <div
                      className='w-3 h-3 rounded-full flex-shrink-0'
                      style={{
                        backgroundColor: stat.color,
                      }}
                    />
                    <div className='flex items-center gap-2'>
                      <span className='text-sm font-medium text-neutral-darker dark:text-surface'>
                        {stat.alertType}:
                      </span>
                      <span className='text-sm font-semibold text-neutral-darker dark:text-surface'>
                        {stat.count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Holder>
  );
}
