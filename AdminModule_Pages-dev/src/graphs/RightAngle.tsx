import React, { useMemo, useCallback, useState, useRef, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@context/AppContext';
import Holder from '@components/global/Holder';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import html2canvas from 'html2canvas';

interface RightAngleProps {
  kwh?: number; // Horizontal axis value (Active Power)
  kvarh?: number; // Vertical axis value (Reactive Power)
  kvah?: number; // Apparent Power (calculated if not provided)
  height?: string;
  isDarkMode?: boolean;
  showHeader?: boolean;
  headerTitle?: string;
  prependTimeRangeInTitle?: boolean;
  availableTimeRanges?: string[];
  initialTimeRange?: string;
  onTimeRangeChange?: (range: string) => void;
  onDownload?: (timeRange: string, viewType: string) => void;
  showDownloadButton?: boolean;

  // View toggle functionality props
  showViewToggle?: boolean;
  viewToggleOptions?: string[];
  initialViewType?: string;
  onViewTypeChange?: (viewType: string) => void;

  // Loading state
  isLoading?: boolean;

  // Styling
  kwhColor?: string; // Color for kWh line
  kvarhColor?: string; // Color for kVArh line
  kvahColor?: string; // Color for kVAh (hypotenuse) line
  textColor?: string; // Color for labels
  showOriginMarker?: boolean; // Show/hide 90° angle indicator at origin (left side)
  inverse?: boolean; // Reverse the X-axis (true: right to left, false: left to right)
  // Angle arc at right endpoint
  showRightAngleArc?: boolean; // Show/hide arc at right endpoint between kWh and kVAh
  rightAngleArcColor?: string; // Color for the arc
  showRightAngleArcLabel?: boolean; // Show/hide angle label on arc

  // Stats section
  showStatsSection?: boolean;
  statsSectionPosition?: 'right' | 'left' | 'bottom' | 'top';
}

const RightAngle: React.FC<RightAngleProps> = ({
  kwh = 100,
  kvarh = 80,
  kvah,
  height = '400px',
  isDarkMode: propIsDarkMode,
  showHeader = true,
  headerTitle = 'Right Angle Chart',
  prependTimeRangeInTitle = false,
  availableTimeRanges = [],
  initialTimeRange = '',
  onTimeRangeChange = () => {},
  onDownload = () => {},
  showDownloadButton = false,
  showViewToggle = false,
  viewToggleOptions = [],
  initialViewType = 'Graph',
  onViewTypeChange = () => {},
  isLoading = false,
  kwhColor = '#dc2626',
  kvarhColor = '#163b7c',
  kvahColor = '#22c55e',
  textColor = '#374151',
  showOriginMarker = true,
  inverse = false,
  showRightAngleArc = true,
  rightAngleArcColor = '#000000',
  showRightAngleArcLabel = true,
  showStatsSection = true,
  statsSectionPosition = 'bottom',
}) => {
  const { isDarkMode: contextIsDarkMode } = useApp();
  const [currentTimeRange, setCurrentTimeRange] = useState(initialTimeRange);
  const [currentViewType, setCurrentViewType] = useState(initialViewType);
  const downloadRef = useRef<HTMLDivElement>(null);

  const isDarkMode = propIsDarkMode ?? contextIsDarkMode;

  // Sync state with prop changes
  useEffect(() => {
    setCurrentTimeRange(initialTimeRange);
  }, [initialTimeRange]);

  useEffect(() => {
    setCurrentViewType(initialViewType);
  }, [initialViewType]);
  const handleTimeRangeChange = useCallback(
    (range: string) => {
      setCurrentTimeRange(range);
      onTimeRangeChange(range);
    },
    [onTimeRangeChange]
  );

  // Handle view type change
  const handleViewTypeChange = useCallback(
    (viewType: string) => {
      setCurrentViewType(viewType);
      onViewTypeChange(viewType);
    },
    [onViewTypeChange]
  );

  // Handle download
  const handleDownload = useCallback(
    async (format: 'png' | 'excel' = 'png') => {
      if (format === 'png' && downloadRef.current) {
        try {
          const canvas = await html2canvas(downloadRef.current, {
            backgroundColor: isDarkMode ? '#1a1a1a' : '#ffffff',
            scale: 2,
            useCORS: true,
            allowTaint: false,
            height: downloadRef.current.offsetHeight,
            width: downloadRef.current.offsetWidth,
          });

          const dataURL = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${currentTimeRange.toLowerCase() || 'right-angle-chart'}.png`;
          link.href = dataURL;
          link.style.display = 'none';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch (error) {
          console.error('PNG download failed:', error);
          alert('Download failed. Please try again.');
        }
      } else {
        onDownload(currentTimeRange, currentViewType);
      }
    },
    [currentTimeRange, currentViewType, headerTitle, isDarkMode, onDownload]
  );

  // Get dynamic axis colors based on theme
  const getAxisColor = useCallback(
    (lightVar: string, darkVar: string) => {
      if (isDarkMode) {
        return getComputedStyle(document.documentElement).getPropertyValue(darkVar) || '#e5e7eb';
      }
      return getComputedStyle(document.documentElement).getPropertyValue(lightVar) || '#6b7280';
    },
    [isDarkMode]
  );

  // Ensure non-negative values for calculations
  const safeKwh = Math.max(0, kwh);
  const safeKvarh = Math.max(0, kvarh);

  // Calculate kVAh if not provided: √(kWh² + kVArh²)
  const calculatedKvah = kvah || Math.sqrt(safeKwh * safeKwh + safeKvarh * safeKvarh);

  // Calculate power factor: kWh / kVAh
  const powerFactor = calculatedKvah > 0 ? safeKwh / calculatedKvah : 0;
  const maxKwh = Math.max(10, Math.ceil((safeKwh * 2) / 10) * 10);
  const maxKvarh = Math.max(10, Math.ceil((safeKvarh * 2) / 10) * 10);

  const kwhLineData = useMemo(
    () => [
      [0, 0], // Origin
      [safeKwh, 0], // kWh point at (kwh, 0) - X varies, Y is always 0
    ],
    [safeKwh]
  );

  // Series 2: Vertical line (kVArh) - from origin to (0, kvarh)
  const kvarhLineData = useMemo(
    () => [
      [0, 0], // Origin
      [0, safeKvarh], // kVArh point at (0, kvarh) - X is always 0, Y varies
    ],
    [safeKvarh]
  );

  // Series 3: Hypotenuse (kVAh) - from (kwh, 0) to (0, kvarh)
  const kvahLineData = useMemo(
    () => [
      [safeKwh, 0], // kWh endpoint
      [0, safeKvarh], // kVArh endpoint
    ],
    [safeKwh, safeKvarh]
  );

  const { angleArcData, arcAngleDegrees, arcLabelPosition } = useMemo(() => {
    // Arc should be at the right endpoint (kwh, 0) where kWh line meets kVAh line
    const arcRadius = Math.min(maxKwh, maxKvarh) * 0.08; // Arc radius (8% of min axis)
    const arcPoints = [];

    // Calculate angle from (kwh, 0) to (0, kvarh) - this is the kVAh line direction
    const dx = 0 - safeKwh; // Change in x
    const dy = safeKvarh - 0; // Change in y
    const targetAngle = Math.atan2(dy, dx); // Angle of kVAh line from right endpoint

    // Arc goes from 180° (pointing left along kWh) to the targetAngle (towards kVArh endpoint)
    const startAngle = Math.PI; // 180° - pointing left along kWh line
    const endAngle = targetAngle;

    // Calculate the angle in degrees (the span of the arc)
    const angleSpan = Math.abs(endAngle - startAngle);
    const angleDegrees = (angleSpan * 180) / Math.PI;

    // Calculate label position (midpoint of arc, slightly outside)
    const midAngle = (startAngle + endAngle) / 2;
    const labelRadius = arcRadius * 1.5; // 1.5x arc radius for label position
    const labelX = safeKwh + labelRadius * Math.cos(midAngle);
    const labelY = 0 + labelRadius * Math.sin(midAngle);

    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const currentAngle = startAngle + ((endAngle - startAngle) * i) / steps;
      const x = safeKwh + arcRadius * Math.cos(currentAngle); // Centered at (kwh, 0)
      const y = 0 + arcRadius * Math.sin(currentAngle);
      arcPoints.push([x, y]);
    }

    return {
      angleArcData: arcPoints,
      arcAngleDegrees: angleDegrees,
      arcLabelPosition: [labelX, labelY],
    };
  }, [safeKwh, safeKvarh, maxKwh, maxKvarh]);

  const option = useMemo(
    () => ({
      animation: true,
      animationDuration: 1500, // Longer animation for smoother transitions
      animationEasing: 'cubicOut',
      animationDelay: (idx: number) => idx * 150, // Reduced stagger for more responsive animation
      animationDelayUpdate: (idx: number) => idx * 100, // Faster update animation
      tooltip: {
        trigger: 'none',
        show: false,
      },
      grid: {
        left: inverse ? '5%' : '5%',
        right: inverse ? '5%' : '5%',
        bottom: '15%',
        top: '10%',
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        name: 'kWh',
        nameLocation: 'middle',
        nameGap: 35,
        nameTextStyle: {
          fontFamily: 'Manrope, sans-serif',
          fontSize: 14,
          fontWeight: 'bold',
          color: getAxisColor('--color-neutral-dark', '--color-surface'),
        },
        min: 0,
        max: maxKwh,
        inverse: inverse,
        axisLabel: {
          fontFamily: 'Manrope, sans-serif',
          fontSize: '0.75rem',
          color: getAxisColor('--color-neutral-dark', '--color-surface'),
          formatter: (value: number) => {
            if (value === 0) {
              return '{plain|0}';
            }
            return value.toFixed(2);
          },
          rich: {
            plain: {
              backgroundColor: 'transparent',
              borderColor: 'transparent',
              borderWidth: 0,
              padding: 0,
              borderRadius: 0,
              color: getAxisColor('--color-neutral-dark', '--color-surface'),
            },
          },
          showMinLabel: true, // Ensure 0 is always shown
          margin: 8, // Add margin to prevent label overlap
        },
        axisLine: {
          show: true,
          lineStyle: {
            color: getAxisColor('--color-neutral-dark', '--color-surface'),
            width: 2,
          },
        },
        axisTick: {
          show: true,
        },
        splitLine: {
          show: true,
          lineStyle: {
            color: getAxisColor('--color-primary-border', '--color-dark-border'),
            type: 'dashed',
            opacity: 0.15,
          },
        },
      },
      yAxis: {
        type: 'value',
        name: 'kVArh',
        nameLocation: 'middle',
        nameGap: 50,
        position: inverse ? 'right' : 'left',
        nameTextStyle: {
          fontFamily: 'Manrope, sans-serif',
          fontSize: 14,
          fontWeight: 'bold',
          color: getAxisColor('--color-neutral-dark', '--color-surface'),
        },
        min: 0,
        max: maxKvarh,
        axisLabel: {
          fontFamily: 'Manrope, sans-serif',
          fontSize: '0.75rem',
          color: getAxisColor('--color-neutral-dark', '--color-surface'),
          formatter: (value: number) => {
            if (value === 0) {
              return '{plain|0}';
            }
            return value.toFixed(2);
          },
          rich: {
            plain: {
              backgroundColor: 'transparent',
              borderColor: 'transparent',
              borderWidth: 0,
              padding: 0,
              borderRadius: 0,
              color: getAxisColor('--color-neutral-dark', '--color-surface'),
            },
          },
          showMinLabel: true, // Ensure 0 is always shown
          margin: 8, // Add margin to prevent label overlap
        },
        axisLine: {
          show: true,
          lineStyle: {
            color: getAxisColor('--color-neutral-dark', '--color-surface'),
            width: 2,
          },
        },
        axisTick: {
          show: true,
        },
        splitLine: {
          show: true,
          lineStyle: {
            color: getAxisColor('--color-primary-border', '--color-dark-border'),
            type: 'dashed',
            opacity: 0.15,
          },
        },
      },
      series: [
        // Series 1: Base line (kWh)
        {
          name: 'kWh',
          type: 'line',
          data: kwhLineData,
          lineStyle: {
            color: kwhColor,
            width: 3,
          },
          symbol: 'circle',
          symbolSize: 8,
          itemStyle: {
            color: kwhColor,
          },
          label: {
            show: true,
            formatter: (params: any) => {
              const [x, y] = params.value;
              // Don't show label at origin (0, 0)
              if (x === safeKwh && y === 0 && safeKwh > 0) {
                return `kWh: ${safeKwh.toFixed(2)}`;
              }
              return '';
            },
            fontFamily: 'Manrope, sans-serif',
            fontSize: 12,
            fontWeight: 'bold',
            color: kwhColor,
            position: 'top',
            offset: [0, -5],
            backgroundColor: isDarkMode ? 'rgba(26, 26, 26, 0.95)' : 'rgba(255, 255, 255, 0.95)',
            borderColor: kwhColor,
            borderWidth: 2,
            borderRadius: 6,
            padding: [6, 10, 6, 10],
          },
        },
        // Series 2: Vertical line (kVArh)
        {
          name: 'kVArh',
          type: 'line',
          data: kvarhLineData,
          lineStyle: {
            color: kvarhColor,
            width: 3,
          },
          symbol: 'circle',
          symbolSize: 8,
          itemStyle: {
            color: kvarhColor,
          },
          label: {
            show: true,
            formatter: (params: any) => {
              const [x, y] = params.value;
              // Don't show label at origin (0, 0)
              if (x === 0 && y === safeKvarh && safeKvarh > 0) {
                return `kVArh: ${safeKvarh.toFixed(2)}`;
              }
              return '';
            },
            fontFamily: 'Manrope, sans-serif',
            fontSize: 12,
            fontWeight: 'bold',
            color: kvarhColor,
            position: 'right',
            backgroundColor: isDarkMode ? 'rgba(26, 26, 26, 0.95)' : 'rgba(255, 255, 255, 0.95)',
            borderColor: kvarhColor,
            borderWidth: 2,
            borderRadius: 6,
            padding: [6, 10, 6, 10],
          },
        },
        // Series 3: Hypotenuse (kVAh) - Line without label
        {
          name: 'kVAh',
          type: 'line',
          data: kvahLineData,
          lineStyle: {
            color: kvahColor,
            width: 3,
            type: 'dashed',
          },
          symbol: 'none',
          label: {
            show: false, // Disable line label
          },
        },
        // Series 4: kVAh Label - Visible point with label
        {
          name: 'kVAh Label',
          type: 'scatter',
          data: [[safeKwh / 2, safeKvarh / 2]], // Position label at midpoint of the hypotenuse
          symbol: 'circle',
          symbolSize: 8,
          itemStyle: {
            color: kvahColor,
            borderColor: kvahColor,
            borderWidth: 2,
          },
          label: {
            show: true,
            formatter: () => {
              return `kVAh: ${calculatedKvah.toFixed(2)}`;
            },
            fontFamily: 'Manrope, sans-serif',
            fontSize: 14,
            fontWeight: 'bold',
            color: kvahColor,
            position: 'top',
            offset: [0, -20],
            backgroundColor: isDarkMode ? 'rgba(26, 26, 26, 0.95)' : 'rgba(255, 255, 255, 0.95)',
            borderColor: kvahColor,
            borderWidth: 2,
            borderRadius: 6,
            padding: [6, 10, 6, 10],
          },
        },
        // Series 5: Arc curve showing angle between kWh and kVAh (conditional)
        ...(showRightAngleArc
          ? [
              {
                name: 'Angle Arc',
                type: 'line',
                data: angleArcData,
                lineStyle: {
                  color: rightAngleArcColor,
                  width: 2.5,
                  type: 'solid',
                },
                symbol: 'none',
                smooth: true,
                label: {
                  show: false,
                },
              },
            ]
          : []),
        // Series 6: Arc angle label (conditional)
        ...(showRightAngleArc && showRightAngleArcLabel
          ? [
              {
                name: 'Arc Label',
                type: 'scatter',
                data: [arcLabelPosition],
                symbol: 'none',
                label: {
                  show: true,
                  formatter: () => `${arcAngleDegrees.toFixed(1)}°`,
                  fontFamily: 'Manrope, sans-serif',
                  fontSize: 12,
                  fontWeight: 'bold',
                  color: rightAngleArcColor,
                  backgroundColor: isDarkMode ? 'rgba(26, 26, 26, 0.9)' : 'rgba(255, 255, 255, 0.9)',
                  borderColor: rightAngleArcColor,
                  borderWidth: 1.5,
                  borderRadius: 4,
                  padding: [4, 8, 4, 8],
                },
              },
            ]
          : []),
        // Mark origin point with sharp 90° angle indicator
        ...(showOriginMarker
          ? [
              {
                type: 'scatter' as const,
                data: [[0, 0]],
                symbol: 'rect',
                symbolSize: 10,
                itemStyle: {
                  color: textColor,
                },
                label: {
                  show: true,
                  formatter: 'θ = 90°',
                  position: 'inside',
                  fontFamily: 'Manrope, sans-serif',
                  fontSize: 11,
                  fontWeight: 'bold',
                  color: textColor,
                  offset: [25, -25],
                },
                markLine: {
                  silent: true,
                  symbol: 'none',
                  lineStyle: {
                    color: textColor,
                    width: 2,
                    type: 'solid',
                  },
                  data: [
                    // Horizontal line for angle indicator (narrow/sharp) - shorter
                    [
                      { coord: [0, 0], symbol: 'none' },
                      { coord: [maxKwh * 0.01, 0], symbol: 'none' },
                    ],
                    // Vertical line for angle indicator (narrow/sharp)
                    [
                      { coord: [0, 0], symbol: 'none' },
                      { coord: [0, maxKvarh * 0.05], symbol: 'none' },
                    ],
                  ],
                },
                markArea: {
                  silent: true,
                  itemStyle: {
                    color: 'rgba(128, 128, 128, 0.1)',
                    borderColor: textColor,
                    borderWidth: 1.5,
                    borderType: 'solid',
                  },
                  data: [
                    [
                      {
                        coord: [0, 0],
                      },
                      {
                        coord: [maxKwh * 0.015, maxKvarh * 0.05],
                      },
                    ],
                  ],
                },
              },
            ]
          : []),
      ],
    }),
    [
      safeKwh,
      safeKvarh,
      maxKwh,
      maxKvarh,
      kwhLineData,
      kvarhLineData,
      kvahLineData,
      angleArcData,
      arcAngleDegrees,
      arcLabelPosition,
      calculatedKvah,
      kwhColor,
      kvarhColor,
      kvahColor,
      textColor,
      showOriginMarker,
      showRightAngleArc,
      rightAngleArcColor,
      showRightAngleArcLabel,
      inverse,
      getAxisColor,
      isDarkMode,
    ]
  );

  // Render chart content
  const chartContent = (
    <div
      ref={!showHeader ? downloadRef : undefined}
      className='w-full'
      role='img'
      aria-label='Right angle chart showing kWh and kVArh relationship'
    >
      {isLoading ? (
        <ChartSkeleton height={height} />
      ) : (
        <ReactECharts
          key={`right-angle-${safeKwh}-${safeKvarh}`} // Force re-render when values change for smooth animation
          option={option}
          style={{ height, width: '100%' }}
          opts={{ renderer: 'canvas' }}
        />
      )}
    </div>
  );

  // Position classes for stats section
  const getPositionClasses = () => {
    switch (statsSectionPosition) {
      case 'right':
      case 'left':
        return 'w-64 h-full overflow-y-auto p-4';
      case 'top':
        return 'mb-4 p-4';
      case 'bottom':
      default:
        return 'mt-4 p-4';
    }
  };

  const isAbsolute = statsSectionPosition === 'right' || statsSectionPosition === 'left';
  const isHorizontalLayout = statsSectionPosition === 'bottom' || statsSectionPosition === 'top';

  // Stats section for power values
  const statsSection = (
    <div
      className={`${getPositionClasses()} border border-primary-border dark:border-dark-border rounded-3xl bg-background-secondary dark:bg-primary-dark-light`}
    >
      <div className={`${isHorizontalLayout ? 'grid grid-cols-4 gap-4' : 'flex flex-col gap-3'}`}>
        {/* kWh Card */}
        <div className='bg-white dark:bg-primary-dark rounded-2xl p-4'>
          <div className='flex items-start gap-3'>
            <div className='flex-1 min-w-0'>
              <p className='text-xs text-text-secondary dark:text-text-tertiary font-light mb-1'>
                Active Power
              </p>
              <p className='text-2xl font-light text-primary-dark dark:text-primary-lightest'>
                {safeKwh.toFixed(2)} kWh
              </p>
            </div>
          </div>
        </div>

        {/* kVArh Card */}
        <div className='bg-white dark:bg-primary-dark rounded-2xl p-4'>
          <div className='flex items-start gap-3'>
            <div className='flex-1 min-w-0'>
              <p className='text-xs text-text-secondary dark:text-text-tertiary font-light mb-1'>
                Reactive Power
              </p>
              <p className='text-2xl font-light text-primary-dark dark:text-primary-lightest'>
                {safeKvarh.toFixed(2)} kVArh
              </p>
            </div>
          </div>
        </div>

        {/* kVAh Card */}
        <div className='bg-white dark:bg-primary-dark rounded-2xl p-4'>
          <div className='flex items-start gap-3'>
            <div className='flex-1 min-w-0'>
              <p className='text-xs text-text-secondary dark:text-text-tertiary font-light mb-1'>
                Apparent Power
              </p>
              <p className='text-2xl font-light text-primary-dark dark:text-primary-lightest'>
                {calculatedKvah.toFixed(2)} kVAh
              </p>
            </div>
          </div>
        </div>

        {/* Power Factor Card */}
        <div className='bg-white dark:bg-primary-dark rounded-2xl p-4'>
          <div className='flex items-start gap-3'>
            <div className='flex-1 min-w-0'>
              <p className='text-xs text-text-secondary dark:text-text-tertiary font-light mb-1'>
                Power Factor
              </p>
              <p className='text-2xl font-light text-primary-dark dark:text-primary-lightest'>
                {powerFactor.toFixed(3)}
              </p>
              <div className='mt-2 pt-2 border-t border-primary-border dark:border-dark-border'>
                <p className='text-xs text-text-tertiary dark:text-subinfo font-light'>
                  kWh / kVAh
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Wrapper for positioning stats
  const contentWithStats = showStatsSection ? (
    isAbsolute ? (
      <div className='relative flex gap-4'>
        {statsSectionPosition === 'left' && statsSection}
        <div className='flex-1'>{chartContent}</div>
        {statsSectionPosition === 'right' && statsSection}
      </div>
    ) : (
      <>
        {statsSectionPosition === 'top' && statsSection}
        {chartContent}
        {statsSectionPosition === 'bottom' && statsSection}
      </>
    )
  ) : (
    chartContent
  );

  // If no header, return chart directly
  if (!showHeader) {
    return contentWithStats;
  }

  // Return with Holder wrapper for header
  return (
    <div ref={downloadRef}>
      <Holder
        title={
          prependTimeRangeInTitle && currentTimeRange
            ? `${currentTimeRange} ${headerTitle}`
            : headerTitle
        }
        availableTimeRanges={availableTimeRanges}
        selectedTimeRange={currentTimeRange}
        handleTimeRangeChange={handleTimeRangeChange}
        hasDownload={showDownloadButton}
        onDownload={format => handleDownload(format)}
        showViewToggle={showViewToggle}
        viewToggleOptions={viewToggleOptions}
        selectedViewType={currentViewType}
        onViewTypeChange={handleViewTypeChange}
        loading={isLoading}
        contentPadding='px-4 py-4'
      >
        {contentWithStats}
      </Holder>
    </div>
  );
};

export default RightAngle;
