import React, { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@context/AppContext';
import Holder from '@components/global/Holder';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import Table from '@components/global/Table';
import type { TableData, Column } from '@components/global/Table';
import { exportChartData } from '@utils/excelExport';
import html2canvas from 'html2canvas';

interface GaugeChartProps {
  value?: number;
  maxValue?: number;
  minValue?: number;
  unit?: string;
  title?: string;
  centerLabel?: string; // Label to show above the value in center
  primaryColor?: string; // Filled arc & pointer color
  secondaryColor?: string; // Unfilled arc color
  isDarkMode?: boolean;
  height?: string | number;
  ariaLabel?: string;
  description?: string;
  enableAnimation?: boolean;
  animationDuration?: number;
  animationInterval?: number; // For auto-updating demo

  // Gauge styling
  outerRadius?: number;
  innerRadius?: number;
  pointerInnerRadius?: number;
  insidePanelRadius?: number;
  gaugeColors?: {
    panelShadow?: string;
    centerFill?: string;
    textColor?: string;
    pointerColor?: string;
  };

  // Custom panel image (currently not implemented)
  // panelImageURL?: string;

  // Header functionality props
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
  showTableView?: boolean;

  // Loading state
  isLoading?: boolean;

  // Value change callback
  onValueChange?: (value: number) => void;
}

const GaugeChart: React.FC<GaugeChartProps> = React.memo(
  ({
    value = 75,
    maxValue = 200,
    minValue = 0,
    unit = '%',
    title = 'Gauge Chart',
    centerLabel = '', // Default empty label
    primaryColor,
    secondaryColor,
    isDarkMode: propIsDarkMode,
    height = '400px',
    ariaLabel = 'Gauge chart',
    description,
    enableAnimation = true,
    animationDuration = 1000,
    animationInterval = 0, // 0 means no auto-update

    // Gauge styling with defaults
    outerRadius = 200,
    innerRadius = 170,
    pointerInnerRadius = 40,
    insidePanelRadius = 140,
    gaugeColors = {
      panelShadow: 'rgba(76,107,167,0.4)',
      centerFill: '#fff',
      textColor: 'rgb(0,50,190)',
      pointerColor: '#666',
    },

    // Custom panel image - you'll need to provide this or use a default
    // panelImageURL = '', // We'll handle this gracefully - removed as not used

    // Header functionality props with defaults
    showHeader = false,
    headerTitle = 'Gauge Metrics',
    prependTimeRangeInTitle = true,
    availableTimeRanges = [],
    initialTimeRange = '',
    onTimeRangeChange = () => {},
    showDownloadButton = true,
    showViewToggle = false,
    viewToggleOptions = ['Graph', 'Table'],
    initialViewType = 'Graph',
    onViewTypeChange = () => {},
    showTableView = false,

    isLoading = false,
    onValueChange = () => {},
  }) => {
    const { isDarkMode: contextIsDarkMode } = useApp();
    const isDarkMode = propIsDarkMode ?? contextIsDarkMode;
    const [, forceUpdate] = useState({});
    const chartRef = useRef<ReactECharts>(null);
    const downloadRef = useRef<HTMLDivElement>(null);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    // Internal state for time range and view type
    const [selectedTimeRange, setSelectedTimeRange] = useState(initialTimeRange);
    const [currentViewType, setCurrentViewType] = useState(initialViewType);
    const [currentValue, setCurrentValue] = useState(value);

    // Listen for custom events from fallback context
    useEffect(() => {
      const handleThemeChange = () => {
        forceUpdate({});
      };

      window.addEventListener('themeChanged', handleThemeChange);

      return () => {
        window.removeEventListener('themeChanged', handleThemeChange);
      };
    }, []);

    // Handle auto-updating demo
    useEffect(() => {
      if (animationInterval > 0) {
        intervalRef.current = setInterval(() => {
          const newValue = Math.round(Math.random() * maxValue);
          setCurrentValue(newValue);
          onValueChange(newValue);
        }, animationInterval);

        return () => {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
          }
        };
      }
    }, [animationInterval, maxValue, onValueChange]);

    // Update current value when prop changes
    useEffect(() => {
      setCurrentValue(value);
    }, [value]);

    // Sync internal state with external prop changes
    useEffect(() => {
      setSelectedTimeRange(initialTimeRange);
    }, [initialTimeRange]);

    // Resolve CSS variables reliably (especially for canvas renderer)
    const getCssVar = useCallback((varName: string, fallback: string = ''): string => {
      try {
        const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
        return val || fallback;
      } catch {
        return fallback;
      }
    }, []);

    // Adjust colors for dark mode
    const getGaugeColors = useCallback(() => {
      if (isDarkMode) {
        return {
          panelShadow: gaugeColors.panelShadow || 'rgba(255,255,255,0.1)',
          centerFill: gaugeColors.centerFill || 'var(--color-primary-dark)',
          textColor: gaugeColors.textColor || 'var(--color-surface)',
          pointerColor: gaugeColors.pointerColor || 'var(--color-primary)',
        };
      }
      return {
        panelShadow: gaugeColors.panelShadow || 'rgba(76,107,167,0.4)',
        centerFill: gaugeColors.centerFill || '#fff',
        textColor: gaugeColors.textColor || 'rgb(0,50,190)',
        pointerColor: gaugeColors.pointerColor || '#666',
      };
    }, [isDarkMode, gaugeColors]);

    // Helper function to get dynamic title based on selected time range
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

    // Handle time range change
    const handleTimeRangeChange = useCallback(
      (range: string) => {
        setSelectedTimeRange(range);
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
        if (format === 'png') {
          if (showHeader && downloadRef.current) {
            try {
              // Use html2canvas when header is shown to capture everything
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
          } else if (chartRef.current) {
            try {
              const chartInstance = chartRef.current.getEchartsInstance();
              const dataURL = chartInstance.getDataURL({
                type: 'png',
                pixelRatio: 2,
                backgroundColor: isDarkMode ? '#1a1a1a' : '#ffffff',
                excludeComponents: ['toolbox', 'dataZoom'],
              });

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
          }
        } else if (format === 'excel') {
          try {
            const fileName = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${selectedTimeRange.toLowerCase() || 'gauge'}`;
            const xAxisData = ['Current Value'];
            const seriesData = [{ name: 'Value', data: [currentValue] }];
            exportChartData(xAxisData, seriesData, fileName);
          } catch (error) {
            console.error('Excel download failed:', error);
            alert('Excel download failed. Please try again.');
          }
        }
      },
      [selectedTimeRange, headerTitle, currentValue, isDarkMode, showHeader]
    );

    // Custom render functions for the gauge
    const renderItem = useCallback(
      (params: any, api: any) => {
        const colors = getGaugeColors();
        const valOnRadian = api.value(1);
        const clampedVal = Math.max(0, Math.min(valOnRadian, maxValue));
        const valueRatio = maxValue > 0 ? clampedVal / maxValue : 0;
        // Compute end angle from ratio (0..2π), clockwise negative as before
        const endRadian = valueRatio * Math.PI * 2;

        const convertToPolarPoint = (radius: number, radian: number) => [
          Math.cos(radian) * radius + params.coordSys.cx,
          -Math.sin(radian) * radius + params.coordSys.cy,
        ];

        const makePionterPoints = (angle: number) => [
          convertToPolarPoint(outerRadius, angle),
          convertToPolarPoint(outerRadius, angle + Math.PI * 0.03),
          convertToPolarPoint(pointerInnerRadius, angle),
        ];

        const makeText = (valOnRadian: number) => {
          if (valOnRadian < -10) {
            console.warn('Illegal gauge value:', valOnRadian);
          }
          const safeVal = Math.max(0, Math.min(valOnRadian, maxValue));
          const percentage = ((safeVal / maxValue) * 100).toFixed(0);
          return unit === '%' ? `${percentage}%` : `${valOnRadian}${unit}`;
        };

        // Resolve final colors (props override theme)
        const fillPrimary = primaryColor || getCssVar('--color-primary', '#163b7c');
        const fillSecondary = secondaryColor || getCssVar('--color-secondary', '#55b56c');

        return {
          type: 'group',
          children: [
            // Gauge background arc
            {
              type: 'arc',
              shape: {
                cx: params.coordSys.cx,
                cy: params.coordSys.cy,
                r: outerRadius,
                r0: innerRadius,
                startAngle: 0,
                endAngle: Math.PI * 2,
              },
              style: {
                // Unfilled portion uses secondary color
                fill: fillSecondary,
                stroke: fillSecondary,
                lineWidth: 1,
              },
            },
            // Gauge fill arc
            {
              type: 'arc',
              shape: {
                cx: params.coordSys.cx,
                cy: params.coordSys.cy,
                r: outerRadius,
                r0: innerRadius,
                startAngle: 0,
                endAngle: -endRadian,
                // Animate only on updates (no initial enterFrom)
                transition: 'endAngle',
              },
              style: {
                // Filled portion uses primary color
                fill: fillPrimary,
                shadowBlur: 0,
              },
            },
            // Pointer
            {
              type: 'polygon',
              shape: {
                points: makePionterPoints(endRadian),
              },
              style: {
                fill: fillPrimary,
                shadowBlur: 0,
              },
              silent: true,
            },
            // Center circle
            {
              type: 'circle',
              shape: {
                cx: params.coordSys.cx,
                cy: params.coordSys.cy,
                r: insidePanelRadius,
              },
              style: {
                fill: colors.centerFill,
                shadowBlur: 25,
                shadowOffsetX: 0,
                shadowOffsetY: 0,
                shadowColor: colors.panelShadow,
              },
            },
            // Center label text (if provided)
            ...(centerLabel
              ? [
                  {
                    type: 'text',
                    style: {
                      text: centerLabel,
                      fontSize: 16,
                      fontWeight: 600,
                      fontFamily: 'Manrope, sans-serif',
                      x: params.coordSys.cx,
                      y: params.coordSys.cy - 25, // Position above the value
                      fill: colors.textColor,
                      align: 'center',
                      verticalAlign: 'middle',
                      opacity: 0.8,
                    },
                  },
                ]
              : []),
            // Value text
            {
              type: 'text',
              extra: {
                valOnRadian: valOnRadian,
                transition: 'valOnRadian',
                enterFrom: { valOnRadian: 0 },
              },
              style: {
                text: makeText(valOnRadian),
                fontSize: centerLabel ? 40 : 50, // Smaller if label is present
                fontWeight: 700,
                fontFamily: 'Manrope, sans-serif',
                x: params.coordSys.cx,
                y: centerLabel ? params.coordSys.cy + 10 : params.coordSys.cy, // Position below label if present
                fill: colors.textColor,
                align: 'center',
                verticalAlign: 'middle',
                enterFrom: { opacity: 0 },
              },
              during: function (apiDuring: any) {
                apiDuring.setStyle('text', makeText(apiDuring.getExtra('valOnRadian')));
              },
            },
          ],
        };
      },
      [
        outerRadius,
        innerRadius,
        pointerInnerRadius,
        insidePanelRadius,
        maxValue,
        unit,
        centerLabel,
        isDarkMode,
        getGaugeColors,
      ]
    );

    const option = useMemo(
      () => ({
        // Disable default startup animation. Keep short update animation only.
        animationEasing: 'linear',
        animationDuration: 0,
        animationDurationUpdate: 250,
        animationEasingUpdate: 'quarticInOut',
        dataset: {
          source: [[1, currentValue]],
        },
        tooltip: {
          show: true,
          formatter: () => {
            const percentage = ((currentValue / maxValue) * 100).toFixed(1);
            return `Current: ${currentValue}${unit}<br/>Progress: ${percentage}%`;
          },
          backgroundColor: isDarkMode ? 'var(--color-primary-dark)' : 'var(--color-surface)',
          borderColor: isDarkMode ? 'var(--color-dark-border)' : 'var(--color-primary-border)',
          textStyle: {
            color: isDarkMode ? 'var(--color-surface)' : 'var(--color-neutral-darker)',
            fontFamily: 'Manrope, sans-serif',
          },
        },
        angleAxis: {
          type: 'value',
          startAngle: 0,
          show: false,
          min: minValue,
          max: maxValue,
        },
        radiusAxis: {
          type: 'value',
          show: false,
        },
        polar: {},
        series: [
          {
            type: 'custom',
            coordinateSystem: 'polar',
            renderItem: renderItem,
          },
        ],
      }),
      [
        currentValue,
        maxValue,
        minValue,
        unit,
        isDarkMode,
        enableAnimation,
        animationDuration,
        renderItem,
      ]
    );

    // Prepare table data
    const tableData = useMemo((): TableData[] => {
      const percentage = ((currentValue / maxValue) * 100).toFixed(1);
      return [
        {
          sNo: 1,
          metric: centerLabel || 'Current Value',
          value: currentValue,
          unit: unit,
          percentage: `${percentage}%`,
          maxValue: maxValue,
        },
      ];
    }, [currentValue, maxValue, unit, centerLabel]);

    const tableColumns = useMemo((): Column[] => {
      return [
        { key: 'sNo', label: 'S.No' },
        { key: 'metric', label: 'Metric' },
        {
          key: 'value',
          label: 'Value',
          render: value => (
            <span className='text-right block font-medium'>
              {value}
              {tableData.find(row => row.value === value)?.unit}
            </span>
          ),
        },
        {
          key: 'percentage',
          label: 'Progress',
          render: value => <span className='text-right block'>{value}</span>,
        },
        {
          key: 'maxValue',
          label: 'Max Value',
          render: value => (
            <span className='text-right block'>
              {value}
              {unit}
            </span>
          ),
        },
      ];
    }, [tableData, unit]);

    // Chart content component
    const chartContent = (
      <div className='w-full' role='img' aria-label={ariaLabel}>
        {title && <span className='sr-only'>{title}</span>}
        {description && <span className='sr-only'>{description}</span>}
        {isLoading ? (
          <ChartSkeleton height={height} />
        ) : showTableView && currentViewType === 'Table' ? (
          <Table
            data={tableData}
            columns={tableColumns}
            sortable={true}
            searchable={false}
            pagination={false}
            showActions={false}
            emptyMessage='No data available'
            className='!border-none !rounded-none !bg-transparent'
          />
        ) : (
          <div
            className='relative w-full flex items-center justify-center'
            style={{ height: typeof height === 'number' ? `${height}px` : height }}
          >
            <ReactECharts
              ref={chartRef}
              option={option}
              className='w-full h-full'
              opts={{ renderer: 'canvas' }}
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
        >
          {chartContent}
        </Holder>
      </div>
    );
  }
);

export default GaugeChart;
