import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { Stage, Layer, Circle, Text, Group, Rect, Arc } from 'react-konva';
import Holder from '@components/global/Holder';
import Table from '@components/global/Table';
import type { Column } from '@components/global/Table';

interface CapacityItem {
  capacity: number; // 0-100 percentage
  centerLabel: string;
  filledColor?: string; // Color for filled portion
  unfilledColor?: string; // Color for unfilled portion
  label?: string;
  date?: string;
}

interface CapacityGaugeProps {
  // Multi-capacity support
  capacities?: CapacityItem[];
  // Single capacity support (for backward compatibility)
  capacity?: number; // 0-100 percentage
  centerLabel?: string;
  // Common styling
  size?: number;
  strokeWidth?: number;
  filledColor?: string; // Default color for filled portion
  unfilledColor?: string; // Default color for unfilled portion
  textColor?: string;
  showPercentage?: boolean;
  // Font size props
  centerLabelFontSize?: number;
  percentageFontSize?: number;
  // Layout control
  gridColumns?: number; // Number of columns in grid (1, 2, 3, 4, etc.)
  gap?: string; // Gap between gauges (e.g., "gap-4", "gap-8")
  justifyContent?: 'center' | 'start' | 'end' | 'between' | 'around' | 'evenly';
  // Header functionality props
  showHeader?: boolean;
  headerTitle?: string;
  showDownloadButton?: boolean;
  onDownload?: (format: 'png' | 'excel') => void;
  // Time range functionality (matching PieChart)
  prependTimeRangeInTitle?: boolean;
  availableTimeRanges?: string[];
  initialTimeRange?: string;
  onTimeRangeChange?: (range: string) => void;
  // View toggle functionality (matching PieChart)
  showViewToggle?: boolean;
  viewToggleOptions?: string[];
  initialViewType?: string;
  onViewTypeChange?: (viewType: string) => void;
  showTableView?: boolean;
  // Interactive features
  onClick?: (capacity: number, label: string) => void;
  enableHover?: boolean;
  // Loading state
  isLoading?: boolean;
  // Animation
  enableAnimation?: boolean;
  animationDuration?: number;
  // Additional props for consistency
  className?: string;
  ariaLabel?: string;
  description?: string;
}

const CapacityGauge: React.FC<CapacityGaugeProps> = ({
  capacities,
  capacity = 40,
  size = 200,
  strokeWidth = 20,
  filledColor = '#059669', // Green for filled portion (value)
  unfilledColor = '#e5e7eb', // Light gray for unfilaled portion (non-value)
  textColor = '#374151',
  showPercentage = true,
  centerLabel = 'Capacity',
  // Font size props with defaults
  centerLabelFontSize = 16,
  percentageFontSize = 24,
  // Layout control with defaults
  gridColumns = 2,
  gap = 'gap-8',
  justifyContent = 'center',
  // Header functionality props with defaults
  showHeader = false,
  headerTitle = 'Capacity Gauge',
  showDownloadButton = false,
  // onDownload = () => {},
  // Time range functionality (matching PieChart)
  prependTimeRangeInTitle = true,
  availableTimeRanges = [],
  initialTimeRange = '',
  onTimeRangeChange = () => {},
  // View toggle functionality (matching PieChart)
  showViewToggle = false,
  viewToggleOptions = ['Graph', 'Table'],
  initialViewType = 'Graph',
  onViewTypeChange = () => {},
  showTableView = false,
  // Interactive features
  onClick,
  enableHover = true,
  isLoading = false,
  // Animation
  enableAnimation = true,
  animationDuration = 2000,
  // Additional props
  className,
  ariaLabel = 'capacity gauge',
  description,
}) => {
  // Normalize data - support both single and multiple capacities
  const normalizedCapacities: CapacityItem[] = useMemo(() => {
    if (capacities && capacities.length > 0) {
      return capacities.map(item => ({
        capacity: item.capacity,
        centerLabel: item.centerLabel,
        filledColor: item.filledColor || filledColor,
        unfilledColor: item.unfilledColor || unfilledColor,
        label: item.label,
        date: item.date || '',
      }));
    }
    return [
      {
        capacity,
        centerLabel,
        filledColor,
        unfilledColor,
        label: undefined,
      },
    ];
  }, [capacities, capacity, centerLabel, filledColor, unfilledColor]);

  const isMultipleCapacities = normalizedCapacities.length > 1;

  // Internal state for time range and view type (matching PieChart)
  const [selectedTimeRange, setSelectedTimeRange] = useState(initialTimeRange);
  const [currentViewType, setCurrentViewType] = useState(initialViewType);
  const downloadRef = useRef<HTMLDivElement>(null);

  const centerX = size / 2;
  const centerY = size / 2;
  const radius = (size - strokeWidth) / 2;

  // Dynamic centering calculation with improved accuracy
  const getTextCenterOffset = (text: string, fontSize: number) => {
    const avgCharWidth = fontSize * 0.55; // Slightly more conservative for better centering
    const textWidth = text.length * avgCharWidth;
    const textHeight = fontSize;

    // Additional adjustment for specific characters that are wider/narrower
    let widthAdjustment = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '%' || char === 'W' || char === 'M') {
        widthAdjustment += fontSize * 0.1; // Wider characters
      } else if (char === 'i' || char === 'l' || char === 't') {
        widthAdjustment -= fontSize * 0.05; // Narrower characters
      }
    }

    return {
      offsetX: (textWidth + widthAdjustment) / 2,
      offsetY: textHeight / 2,
    };
  };

  // Animation state for multiple capacities
  const [animatedCapacities, setAnimatedCapacities] = useState<number[]>(
    normalizedCapacities.map(() => 0)
  );
  const animationRef = useRef<number | undefined>(undefined);

  // Animation effect for multiple capacities
  useEffect(() => {
    if (enableAnimation) {
      // Clear any existing animation
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }

      // Start animation from 0 to target capacities
      const startTime = Date.now();
      const startValues = normalizedCapacities.map(() => 0);
      const endValues = normalizedCapacities.map(item => item.capacity);

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / animationDuration, 1);

        // Easing function (ease-out)
        const easeOut = 1 - Math.pow(1 - progress, 3);

        const currentValues = startValues.map(
          (start, index) => start + (endValues[index] - start) * easeOut
        );
        setAnimatedCapacities(currentValues);

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animate);
        }
      };

      animate();
    } else {
      setAnimatedCapacities(normalizedCapacities.map(item => item.capacity));
    }

    // Cleanup
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [normalizedCapacities, enableAnimation, animationDuration]);

  // Sync internal state with external prop changes (matching PieChart)
  useEffect(() => {
    setSelectedTimeRange(initialTimeRange);
  }, [initialTimeRange]);

  // Helper function to get dynamic title based on selected time range (matching PieChart)
  const getDynamicTitle = useCallback(
    (timeRange: string) => {
      if (!prependTimeRangeInTitle) {
        return headerTitle;
      }

      const titleLower = headerTitle.toLowerCase();
      const timeRangeLower = timeRange.toLowerCase();

      if (titleLower.includes(timeRangeLower)) {
        return headerTitle;
      } else {
        return `${timeRange} ${headerTitle}`;
      }
    },
    [headerTitle, prependTimeRangeInTitle]
  );

  // Handle time range change (matching PieChart)
  const handleTimeRangeChange = useCallback(
    (range: string) => {
      setSelectedTimeRange(range);
      onTimeRangeChange(range);
    },
    [onTimeRangeChange]
  );

  // Handle view type change (matching PieChart)
  const handleViewTypeChange = useCallback(
    (viewType: string) => {
      setCurrentViewType(viewType);
      onViewTypeChange(viewType);
    },
    [onViewTypeChange]
  );

  // Enhanced download functionality (matching PieChart)
  const handleDownload = useCallback(
    async (format: 'png' | 'excel' = 'png') => {
      if (format === 'png' && downloadRef.current) {
        try {
          // Use html2canvas for PNG download (matching PieChart approach)
          const { default: html2canvas } = await import('html2canvas');
          const canvas = await html2canvas(downloadRef.current, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            allowTaint: false,
            height: downloadRef.current.offsetHeight,
            width: downloadRef.current.offsetWidth,
          });

          const dataURL = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${selectedTimeRange.toLowerCase() || 'gauge'}.png`;
          link.href = dataURL;
          link.style.display = 'none';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch (error) {
          console.error('PNG download failed:', error);
          alert('Download failed. Please try again.');
        }
      } else if (format === 'excel') {
        try {
          // Download as Excel - prepare data for export (matching PieChart approach)
          const { exportChartData } = await import('@utils/excelExport');
          const fileName = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${selectedTimeRange.toLowerCase() || 'gauge'}`;
          const xAxisData = normalizedCapacities.map(item => item.centerLabel);
          const seriesData = [
            {
              name: 'Capacity',
              data: normalizedCapacities.map(item => item.capacity),
            },
          ];
          exportChartData(xAxisData, seriesData, fileName);
        } catch (error) {
          console.error('Excel download failed:', error);
          alert('Excel download failed. Please try again.');
        }
      }
    },
    [selectedTimeRange, headerTitle, normalizedCapacities]
  );

  // Prepare table data for Table view (matching PieChart)
  const tableData = useMemo(() => {
    return normalizedCapacities.map((item, index) => {
      const currentCap = enableAnimation ? animatedCapacities[index] : item.capacity;
      return {
        sNo: index + 1,
        label: item.centerLabel,
        capacity: item.capacity,
        percentage: `${Math.round(currentCap)}%`,
        status: currentCap >= 80 ? 'High Load' : currentCap >= 50 ? 'Medium Load' : 'Low Load',
      };
    });
  }, [normalizedCapacities, animatedCapacities, enableAnimation]);

  const tableColumns = useMemo((): Column[] => {
    return [
      { key: 'sNo', label: 'S.No' },
      { key: 'label', label: 'Label' },
      {
        key: 'capacity',
        label: 'Capacity',
        render: value => <span className='text-right block'>{value}%</span>,
      },
      {
        key: 'percentage',
        label: 'Percentage',
        render: value => <span className='text-right block'>{value}</span>,
      },
      { key: 'status', label: 'Status' },
    ];
  }, []);

  const SingleGauge: React.FC<{
    capacityItem: CapacityItem;
    animatedCapacity: number;
  }> = ({ capacityItem, animatedCapacity }) => {
    const [hovered, setHovered] = useState(false);
    const [tooltip, setTooltip] = useState<{ x: number; y: number; visible: boolean }>({
      x: 0,
      y: 0,
      visible: false,
    });

    const handleMouseEnter = useCallback((e: any) => {
      if (enableHover) {
        setHovered(true);
        const stage = e.target.getStage();
        const pointerPosition = stage.getPointerPosition();
        setTooltip({
          x: pointerPosition.x,
          y: pointerPosition.y - 30,
          visible: true,
        });
      }
    }, []);

    const handleMouseLeave = useCallback(() => {
      setHovered(false);
      setTooltip(prev => ({ ...prev, visible: false }));
    }, []);

    const handleMouseMove = useCallback(
      (e: any) => {
        if (enableHover && hovered) {
          const stage = e.target.getStage();
          const pointerPosition = stage.getPointerPosition();
          setTooltip({
            x: pointerPosition.x,
            y: pointerPosition.y - 30,
            visible: true,
          });
        }
      },
      [hovered]
    );

    const handleClick = useCallback(() => {
      if (onClick) {
        onClick(capacityItem.capacity, capacityItem.centerLabel);
      }
    }, [capacityItem]);

    const currentCapacity = enableAnimation ? animatedCapacity : capacityItem.capacity;

    return (
      <div className='flex flex-col items-center justify-center'>
        <Stage
          width={size}
          height={size}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onMouseMove={handleMouseMove}
          onClick={handleClick}
          style={{ cursor: onClick ? 'pointer' : 'default' }}
        >
          <Layer>
            {/* Background ring (full circle in unfilled color) */}
            <Circle
              x={centerX}
              y={centerY}
              radius={radius}
              stroke={capacityItem.unfilledColor}
              strokeWidth={strokeWidth}
              fill='transparent'
            />

            {/* Progress arc (filled portion) using Arc component */}
            {currentCapacity > 0 && (
              <Arc
                x={centerX}
                y={centerY}
                innerRadius={radius - strokeWidth / 2}
                outerRadius={radius + strokeWidth / 2}
                angle={(currentCapacity / 100) * 360}
                rotation={-90} // Start from top
                fill={capacityItem.filledColor}
                opacity={hovered ? 0.8 : 1}
              />
            )}

            {/* Center text - dynamically centered */}
            <Text
              x={centerX}
              y={centerY - 15}
              text={capacityItem.centerLabel}
              fontSize={centerLabelFontSize}
              fontFamily='Manrope, sans-serif'
              fill={textColor}
              align='center'
              verticalAlign='middle'
              offsetX={getTextCenterOffset(capacityItem.centerLabel, centerLabelFontSize).offsetX}
              offsetY={getTextCenterOffset(capacityItem.centerLabel, centerLabelFontSize).offsetY}
            />

            {/* Percentage text - dynamically centered with gap */}
            {showPercentage && (
              <Text
                x={centerX}
                y={centerY + 15}
                text={`${Math.round(currentCapacity)}%`}
                fontSize={percentageFontSize}
                fontFamily='Manrope, sans-serif'
                fontWeight='bold'
                fill={capacityItem.filledColor}
                align='center'
                verticalAlign='middle'
                offsetX={
                  getTextCenterOffset(`${Math.round(currentCapacity)}%`, percentageFontSize).offsetX
                }
                offsetY={
                  getTextCenterOffset(`${Math.round(currentCapacity)}%`, percentageFontSize).offsetY
                }
              />
            )}

            {/* Tooltip */}
            {tooltip.visible && enableHover && (
              <Group>
                <Rect
                  x={tooltip.x - 60}
                  y={tooltip.y - 25}
                  width={120}
                  height={50}
                  fill='white'
                  stroke='black'
                  strokeWidth={1}
                  cornerRadius={8}
                  shadowColor='black'
                  shadowBlur={10}
                  shadowOffset={{ x: 0, y: 2 }}
                />
                <Text
                  x={tooltip.x}
                  y={tooltip.y - 15}
                  text={`${capacityItem.centerLabel}: ${Math.round(currentCapacity)}%`}
                  fontSize={12}
                  fontFamily='Manrope, sans-serif'
                  fill='black'
                  align='center'
                  verticalAlign='middle'
                  offsetX={60}
                  offsetY={6}
                />
                <Text
                  x={tooltip.x}
                  y={tooltip.y}
                  text={`Status: ${currentCapacity >= 80 ? 'High Load' : currentCapacity >= 50 ? 'Medium Load' : 'Low Load'}`}
                  fontSize={10}
                  fontFamily='Manrope, sans-serif'
                  fill='black'
                  align='center'
                  verticalAlign='middle'
                  offsetX={60}
                  offsetY={5}
                />
              </Group>
            )}
          </Layer>
        </Stage>

        {capacityItem.label && (
          <p className='mt-2 text-center font-medium text-gray-700'>{capacityItem.label}</p>
        )}
        {capacityItem.date && (
          <p className='text-center text-sm text-gray-500 mt-1'>{capacityItem.date}</p>
        )}
      </div>
    );
  };

  // Chart content component (matching PieChart structure)
  const chartContent = (
    <div
      ref={!showHeader ? downloadRef : undefined}
      className='w-full'
      role='img'
      aria-label={ariaLabel}
    >
      {description && <span className='sr-only'>{description}</span>}
      {isLoading ? (
        <div className='flex items-center justify-center h-64'>
          <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-primary'></div>
        </div>
      ) : showTableView && currentViewType === 'Table' ? (
        <div className='w-full'>
          <Table
            data={tableData}
            columns={tableColumns}
            onRowClick={
              onClick
                ? row => {
                    onClick(Number(row.capacity), String(row.label));
                  }
                : undefined
            }
            sortable={true}
            searchable={true}
            pagination={false}
            showActions={false}
            emptyMessage='No data available'
            className='!border-none !rounded-none !bg-transparent'
          />
        </div>
      ) : isMultipleCapacities ? (
        <div className={`flex items-center justify-${justifyContent} w-full p-4`}>
          <div
            className={`grid ${gap} max-w-fit mx-auto`}
            style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }}
          >
            {normalizedCapacities.map((item, index) => (
              <SingleGauge
                key={index}
                capacityItem={item}
                animatedCapacity={animatedCapacities[index]}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className='flex items-center justify-center p-4'>
          <SingleGauge
            capacityItem={normalizedCapacities[0]}
            animatedCapacity={animatedCapacities[0]}
          />
        </div>
      )}
    </div>
  );

  if (!showHeader) {
    return chartContent;
  }

  return (
    <div ref={downloadRef}>
      <Holder
        title={getDynamicTitle(selectedTimeRange)}
        showViewToggle={showViewToggle}
        viewToggleOptions={viewToggleOptions}
        selectedViewType={currentViewType}
        onViewTypeChange={handleViewTypeChange}
        availableTimeRanges={availableTimeRanges}
        selectedTimeRange={selectedTimeRange}
        handleTimeRangeChange={handleTimeRangeChange}
        hasDownload={showDownloadButton}
        onDownload={format => handleDownload(format)}
        loading={isLoading}
        contentPadding='px-4 py-4'
        className={className}
      >
        {chartContent}
      </Holder>
    </div>
  );
};

export default CapacityGauge;
