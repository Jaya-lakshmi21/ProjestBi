import Holder from '@components/global/Holder';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import { useApp } from '@context/AppContext';
import ReactECharts from 'echarts-for-react';
import html2canvas from 'html2canvas';
import React, { useCallback, useEffect, useRef, useState } from 'react';

interface LineChartProps {
  title?: string;
  data?: any[];
  xAxisData?: string[];
  showXAxisLabel?: boolean;
  yAxisLabel?: string;
  yAxisFormatter?: (value: number) => string;
  tooltipLabel?: string;
  showTooltipTimestamp?: boolean;
  height?: string | number;
  isLoading?: boolean;
  isDarkMode?: boolean;
  // Download functionality props
  showDownloadButton?: boolean;
  onDownload?: (format: 'png' | 'excel') => void;

  showHeader?: boolean;
  headerTitle?: string;
  dateRange?: string;
  availableTimeRanges?: string[];
  initialTimeRange?: string;
  onTimeRangeChange?: (range: string) => void;

  // Time format configuration
  timeFormat?: '15min' | 'hourly' | 'daily' | 'monthly' | 'yearly';
  customTimeRanges?: string[];

  // Time format functionality (similar to StackedBarChart)
  isTimeFormat?: boolean;
  timeInterval?: number; // minutes between time points

  // View toggle functionality props
  showViewToggle?: boolean;
  viewToggleOptions?: string[];
  initialViewType?: string;
  onViewTypeChange?: (viewType: string) => void;
  showTableView?: boolean;

  // Click functionality
  onPointClick?: (dataIndex: number) => void;

  // Multiple series support
  seriesData?: Array<{
    name: string;
    data: any[];
    color?: string;
  }>;
  showLegend?: boolean;
  forceShowLegend?: boolean; // Force show legend even for single series

  // Navigation arrows functionality
  showNavigationArrows?: boolean;
  onNavigateLeft?: () => void;
  onNavigateRight?: () => void;
  disableLeftArrow?: boolean;
  disableRightArrow?: boolean;
  navigationLabel?: string; // Optional label to show current navigation state (e.g., "kWh", "1/3")

  // Multiple datasets for navigation (e.g., different days/periods)
  datasets?: Array<{
    label: string; // e.g., "2024-01-15", "Monday", "kWh"
    data: any[];
    xAxisData?: string[];
    seriesData?: Array<{
      name: string;
      data: any[];
      color?: string;
    }>;
  }>;
  initialDatasetIndex?: number;
  onDatasetChange?: (index: number, dataset: any) => void;
  
  // Holder styling props
  holderClassName?: string;
  holderContentPadding?: string;
}

const LineChart: React.FC<LineChartProps> = ({
  title = '',
  data = [150, 230, 224, 218, 135, 147, 260],
  xAxisData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  showXAxisLabel = true,
  yAxisLabel = '',
  yAxisFormatter,
  tooltipLabel = '',
  showTooltipTimestamp = false,
  height = '100%',
  isLoading = false,
  isDarkMode: propIsDarkMode = false,
  showDownloadButton = false,
  onDownload = () => {},

  // Header functionality props with defaults
  showHeader = false,
  headerTitle = '',
  dateRange = '',
  availableTimeRanges = [],
  initialTimeRange = '',
  onTimeRangeChange = () => {},

  // Time format configuration with defaults
  timeFormat = 'daily',
  customTimeRanges = [],

  // Time format functionality with defaults
  isTimeFormat = false,
  timeInterval = 15, // 15 minutes default

  // View toggle functionality props with defaults
  showViewToggle = false,
  viewToggleOptions = ['Graph', 'Table'],
  initialViewType = 'Graph',
  onViewTypeChange = () => {},
  showTableView = false,

  // Click functionality with defaults
  onPointClick = () => {},

  // Multiple series support with defaults
  seriesData = [],
  showLegend = false,
  forceShowLegend = false,

  // Navigation arrows with defaults
  showNavigationArrows = false,
  onNavigateLeft = () => {},
  onNavigateRight = () => {},
  disableLeftArrow = false,
  disableRightArrow = false,
  navigationLabel = '',

  // Multiple datasets with defaults
  datasets = [],
  initialDatasetIndex = 0,
  onDatasetChange = () => {},
  
  // Holder styling props with defaults
  holderClassName,
  holderContentPadding = 'px-4 py-4',
}) => {
  const { isDarkMode: contextIsDarkMode } = useApp();
  const isDarkMode = propIsDarkMode ?? contextIsDarkMode;
  const [, forceUpdate] = useState({});
  const chartRef = useRef<ReactECharts>(null);
  const downloadRef = useRef<HTMLDivElement>(null);

  // State for managing dataset navigation
  const [currentDatasetIndex, setCurrentDatasetIndex] = useState(initialDatasetIndex);
  const hasMultipleDatasets = datasets && datasets.length > 0;

  // Get current dataset
  const getCurrentDataset = useCallback(() => {
    if (hasMultipleDatasets && datasets[currentDatasetIndex]) {
      return datasets[currentDatasetIndex];
    }
    return null;
  }, [datasets, currentDatasetIndex, hasMultipleDatasets]);

  const currentDataset = getCurrentDataset();

  // Determine the actual data, xAxisData, and seriesData to use
  const actualData = hasMultipleDatasets && currentDataset ? currentDataset.data : data;
  const actualXAxisData =
    hasMultipleDatasets && currentDataset?.xAxisData ? currentDataset.xAxisData : xAxisData;
  const actualSeriesData =
    hasMultipleDatasets && currentDataset?.seriesData ? currentDataset.seriesData : seriesData;
  const actualNavigationLabel =
    hasMultipleDatasets && currentDataset ? currentDataset.label : navigationLabel;

  // Calculate arrow disabled states for dataset navigation
  const isLeftDisabled = hasMultipleDatasets ? currentDatasetIndex === 0 : disableLeftArrow;
  const isRightDisabled = hasMultipleDatasets
    ? currentDatasetIndex === datasets.length - 1
    : disableRightArrow;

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

  // Internal state for time range and view type
  const [selectedTimeRange, setSelectedTimeRange] = useState(initialTimeRange);
  const [currentViewType, setCurrentViewType] = useState(initialViewType);

  // Generate time ranges based on time format
  const generateTimeRanges = useCallback((format: string) => {
    const now = new Date();
    const ranges: string[] = [];

    switch (format) {
      case '15min':
        // Generate 15-minute intervals for the last 24 hours
        for (let i = 0; i < 96; i++) {
          // 24 hours * 4 (15min intervals)
          const time = new Date(now.getTime() - i * 15 * 60 * 1000);
          const hours = time.getHours().toString().padStart(2, '0');
          const minutes = time.getMinutes().toString().padStart(2, '0');
          ranges.push(`${hours}:${minutes}`);
        }
        break;
      case 'hourly':
        // Generate hourly intervals for the last 24 hours
        for (let i = 0; i < 24; i++) {
          const time = new Date(now.getTime() - i * 60 * 60 * 1000);
          const hours = time.getHours().toString().padStart(2, '0');
          ranges.push(`${hours}:00`);
        }
        break;
      case 'daily':
        // Generate daily intervals for the last 30 days
        for (let i = 0; i < 30; i++) {
          const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
          ranges.push(date.toISOString().split('T')[0]);
        }
        break;
      case 'monthly':
        // Generate monthly intervals for the last 12 months
        for (let i = 0; i < 12; i++) {
          const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
          ranges.push(date.toISOString().substring(0, 7)); // YYYY-MM format
        }
        break;
      case 'yearly':
        // Generate yearly intervals for the last 10 years
        for (let i = 0; i < 10; i++) {
          const year = now.getFullYear() - i;
          ranges.push(year.toString());
        }
        break;
      default:
        ranges.push(
          'Today',
          'Yesterday',
          'Last 7 days',
          'Last 30 days',
          'Last 3 months',
          'Last year'
        );
    }
    return ranges;
  }, []);

  // Get available time ranges based on format
  const getAvailableTimeRanges = useCallback(() => {
    if (customTimeRanges.length > 0) {
      return customTimeRanges;
    }
    return generateTimeRanges(timeFormat);
  }, [timeFormat, customTimeRanges, generateTimeRanges]);

  // Helper function to generate time labels (similar to StackedBarChart)
  const generateTimeLabels = useCallback(() => {
    if (!isTimeFormat) return [];

    const labels: string[] = [];
    const totalMinutes = 24 * 60; // 24 hours in minutes
    const steps = Math.floor(totalMinutes / timeInterval);

    for (let i = 0; i <= steps; i++) {
      const minutes = i * timeInterval;
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      labels.push(`${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`);
    }

    return labels;
  }, [isTimeFormat, timeInterval]);

  // Helper function to format X-axis data based on time format
  const formatXAxisData = useCallback(() => {
    const dataToUse = actualXAxisData;
    if (!dataToUse) return [];

    // If time format is enabled, use generated time labels
    if (isTimeFormat) {
      return generateTimeLabels();
    }

    return dataToUse;
  }, [actualXAxisData, isTimeFormat, generateTimeLabels]);

  // Sync internal state with external prop changes (only when actually different)
  useEffect(() => {
    if (initialTimeRange !== selectedTimeRange) {
      setSelectedTimeRange(initialTimeRange);
    }
  }, [initialTimeRange, selectedTimeRange]);

  // Sync dataset index with external changes
  useEffect(() => {
    setCurrentDatasetIndex(initialDatasetIndex);
  }, [initialDatasetIndex]);

  // Navigation handlers
  const handleNavigateLeftInternal = useCallback(() => {
    if (hasMultipleDatasets && currentDatasetIndex > 0) {
      const newIndex = currentDatasetIndex - 1;
      setCurrentDatasetIndex(newIndex);
      onDatasetChange(newIndex, datasets[newIndex]);
    }
    // Also call the external handler if provided
    onNavigateLeft();
  }, [currentDatasetIndex, datasets, hasMultipleDatasets, onNavigateLeft, onDatasetChange]);

  const handleNavigateRightInternal = useCallback(() => {
    if (hasMultipleDatasets && currentDatasetIndex < datasets.length - 1) {
      const newIndex = currentDatasetIndex + 1;
      setCurrentDatasetIndex(newIndex);
      onDatasetChange(newIndex, datasets[newIndex]);
    }
    // Also call the external handler if provided
    onNavigateRight();
  }, [currentDatasetIndex, datasets, hasMultipleDatasets, onNavigateRight, onDatasetChange]);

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
            link.download = `${headerTitle || ''.replace(/\s+/g, '-').toLowerCase()}.png`;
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
            // Download as PNG (chart only, no header)
            const chartInstance = chartRef.current.getEchartsInstance();

            // First try with canvas renderer for better PNG support
            const dataURL = chartInstance.getDataURL({
              type: 'png',
              pixelRatio: 2,
              backgroundColor: '#ffffff',
              excludeComponents: ['toolbox', 'dataZoom', 'dataZoomInside', 'dataZoomSlider'],
            });

            // Validate the data URL
            if (!dataURL || dataURL === 'data:,') {
              throw new Error('Failed to generate PNG data');
            }

            const link = document.createElement('a');
            link.download = `${title.replace(/\s+/g, '-').toLowerCase()}.png`;
            link.href = dataURL;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          } catch (error) {
            console.error('PNG download failed:', error);
            // Fallback: try to download as SVG instead
            try {
              const chartInstance = chartRef.current.getEchartsInstance();
              const svgDataURL = chartInstance.getDataURL({
                type: 'svg',
                backgroundColor: '#ffffff',
              });

              const link = document.createElement('a');
              link.download = `${title.replace(/\s+/g, '-').toLowerCase()}.svg`;
              link.href = svgDataURL;
              link.style.display = 'none';
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);

              alert('PNG conversion failed. Downloaded as SVG instead.');
            } catch (svgError) {
              console.error('SVG download also failed:', svgError);
              alert('Download failed. Please try again.');
            }
          }
        }
      } else if (format === 'excel') {
        // For Excel download, call the parent handler
        onDownload(format);
      }
    },
    [title, headerTitle, onDownload, showHeader, isDarkMode]
  );

  // Helper function to get static title
  const getStaticTitle = useCallback(() => {
    if (dateRange) {
      return `${headerTitle} (${dateRange})`;
    }
    return headerTitle;
  }, [headerTitle, dateRange]);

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

  // Helper function to format timestamp without seconds
  const formatTimestamp = useCallback((timestamp: string) => {
    // If it's a time format like "14:30:45", remove seconds
    if (timestamp.includes(':') && timestamp.split(':').length === 3) {
      const timeParts = timestamp.split(':');
      const hours = parseInt(timeParts[0]);
      const minutes = timeParts[1];

      // Convert to 12-hour format
      const hour12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
      const ampm = hours >= 12 ? 'PM' : 'AM';

      return `${hour12.toString().padStart(2, '0')}:${minutes} ${ampm}`;
    }

    // If it's already in 12-hour format with seconds, remove seconds
    if (timestamp.includes(':') && (timestamp.includes('AM') || timestamp.includes('PM'))) {
      const timePart = timestamp.split(' ')[0]; // Get "14:30:45"
      const timeWithoutSeconds = timePart.substring(0, timePart.lastIndexOf(':')); // Get "14:30"

      // Convert to 12-hour format if needed
      const timeParts = timeWithoutSeconds.split(':');
      const hours = parseInt(timeParts[0]);
      const minutes = timeParts[1];

      const hour12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
      const ampm = hours >= 12 ? 'PM' : 'AM';

      return `${hour12.toString().padStart(2, '0')}:${minutes} ${ampm}`;
    }
    return timestamp;
  }, []);

  const option = {
    title: {
      // text: title,
      // left: 'center',
      // textStyle: {
      //     fontFamily: 'Manrope, sans-serif',
      // },
      show: false,
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross',
        crossStyle: {
          color: isDarkMode ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.3)',
        },
      },
      textStyle: {
        fontFamily: 'Manrope, sans-serif',
        fontSize: '0.875rem',
      },
      padding: [10, 14],
      backgroundColor: isDarkMode ? 'rgba(26, 26, 26, 0.98)' : 'rgba(255, 255, 255, 0.98)',
      borderColor: isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
      borderWidth: 1,
      shadowBlur: 10,
      shadowColor: 'rgba(0, 0, 0, 0.2)',
      formatter: function (params: any) {
        if (!params || (Array.isArray(params) && params.length === 0)) {
          return '';
        }

        // Ensure params is an array
        const paramsArray = Array.isArray(params) ? params : [params];

        // Get timestamp from the first param
        const firstParam = paramsArray[0];
        const timestamp =
          showTooltipTimestamp && actualXAxisData && actualXAxisData[firstParam.dataIndex]
            ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid ${isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'};font-size:0.75rem;font-weight:500;color:${isDarkMode ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)'};text-align:center;">Time: ${formatTimestamp(
                actualXAxisData[firstParam.dataIndex]
              )}</div>`
            : '';

        // Build series lines with color indicators for ALL series
        const seriesLines = paramsArray
          .filter((param: any) => param.value !== null && param.value !== undefined)
          .map((param: any) => {
            // Get the actual color from param.color (this contains the series color)
            const seriesColor = param.color || (isDarkMode ? '#3498db' : '#2563eb');
            const colorIndicator = `<span style="display:inline-block;margin-right:8px;border-radius:50%;width:12px;height:12px;background-color:${seriesColor};box-shadow:0 0 0 2px ${isDarkMode ? 'rgba(26,26,26,0.9)' : 'rgba(255,255,255,0.9)'}, 0 0 4px rgba(0,0,0,0.2);"></span>`;
            const seriesName = param.seriesName || tooltipLabel || '';
            const value = param.value;

            return `<div style="display:flex;align-items:center;justify-content:space-between;margin:6px 0;line-height:1.6;">
                            <div style="display:flex;align-items:center;">
                                ${colorIndicator}
                                <span style="color:${isDarkMode ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)'};font-weight:500;">${seriesName}</span>
                            </div>
                            <span style="margin-left:16px;color:${isDarkMode ? '#fff' : '#000'};font-weight:600;">${value}</span>
                        </div>`;
          })
          .join('');

        return `<div style="min-width:180px;">${seriesLines}${timestamp}</div>`;
      },
    },
    legend: {
      show: forceShowLegend || (showLegend && actualSeriesData.length > 1),
      top: '5%',
      textStyle: {
        fontFamily: 'Manrope, sans-serif',
        fontSize: '0.85rem',
        color: isDarkMode ? 'var(--color-surface)' : 'var(--color-neutral-darker)',
      },
    },
    grid: {
      left: '0%',
      right: '3%',
      bottom: '3%',
      top: forceShowLegend || (showLegend && actualSeriesData.length > 1) ? '20%' : '15%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: formatXAxisData(),
      axisLabel: {
        show: showXAxisLabel,
        fontFamily: 'Manrope, sans-serif',
        fontSize: '0.75rem',
        color: isDarkMode ? 'var(--color-surface)' : 'var(--color-neutral-dark)',
        rotate: isTimeFormat ? 0 : 45,
        margin: 20,
        formatter: function (value: string) {
          if (isTimeFormat) {
            return value;
          }
          if (value.length > 15) {
            return value.substring(0, 12) + '...';
          }
          return value;
        },
      },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        fontFamily: 'Manrope, sans-serif',
        fontSize: '0.75rem',
        color: isDarkMode ? 'var(--color-surface)' : 'var(--color-neutral-dark)',
        formatter: yAxisFormatter
          ? yAxisFormatter
          : yAxisLabel
          ? function (value: number) {
              return `${yAxisLabel} ${value}`;
            }
          : undefined,
      },
      splitLine: {
        show: true,
        lineStyle: {
          color: isDarkMode ? 'var(--color-dark-border)' : 'var(--color-primary-border)',
          type: 'dashed',
          opacity: 0.15,
        },
      },
    },
    series:
      actualSeriesData && actualSeriesData.length > 0
        ? actualSeriesData.map(series => ({
            name: series.name,
            data: series.data && series.data.length > 0 ? series.data : [0],
            type: 'line',
            smooth: true,
            itemStyle: {
              color: series.color || (isDarkMode ? '#3498db' : '#2563eb'),
            },
            lineStyle: {
              color: series.color || (isDarkMode ? '#3498db' : '#2563eb'),
              width: 2,
            },
            symbol: 'circle',
            symbolSize: 6,
            showSymbol: true,
            emphasis: {
              focus: 'series',
              itemStyle: {
                color: series.color || (isDarkMode ? '#5dade2' : '#3b82f6'),
                borderColor: '#fff',
                borderWidth: 2,
                shadowBlur: 10,
                shadowColor: series.color
                  ? `${series.color}80`
                  : isDarkMode
                    ? 'rgba(52, 152, 219, 0.5)'
                    : 'rgba(37, 99, 235, 0.5)',
              },
              symbolSize: 12,
            },
          }))
        : [
            {
              name: title || 'Line Data',
              data: actualData && actualData.length > 0 ? actualData : [0],
              type: 'line',
              smooth: true,
              itemStyle: {
                color: isDarkMode ? '#3498db' : '#2563eb',
              },
              lineStyle: {
                color: isDarkMode ? '#3498db' : '#2563eb',
                width: 2,
              },
              symbol: 'circle',
              symbolSize: 6,
              showSymbol: true,
              emphasis: {
                focus: 'series',
                itemStyle: {
                  color: isDarkMode ? '#5dade2' : '#3b82f6',
                  borderColor: '#fff',
                  borderWidth: 2,
                  shadowBlur: 10,
                  shadowColor: isDarkMode ? 'rgba(52, 152, 219, 0.5)' : 'rgba(37, 99, 235, 0.5)',
                },
                symbolSize: 12,
              },
            },
          ],
    ...(isTimeFormat &&
      timeInterval <= 30 && {
        dataZoom: [
          {
            type: 'slider',
            show: true,
            start: 0,
            end: 100,
            height: 20,
            bottom: 0,
          },
          {
            type: 'inside',
            start: 0,
            end: 100,
          },
        ],
        grid: {
          left: '0%',
          right: '3%',
          bottom: '10%',
          top: '15%',
          containLabel: true,
        },
      }),
  };

  // Chart content component
  const chartContent = (
    <div className='w-full' style={{ height: height || '100%' }} role='img' aria-label='Line chart'>
      {title && <span className='sr-only'>{title}</span>}
      {isLoading ? (
        <ChartSkeleton height={height} />
      ) : showTableView && currentViewType === 'Table' ? (
        <div className='overflow-x-auto rounded-3xl border border-primary-border dark:border-dark-border'>
          <table className='w-full text-sm'>
            <thead>
              <tr className='border-b border-primary-border dark:border-dark-border'>
                <th className='text-left py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                  Index
                </th>
                <th className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                  X-Axis
                </th>
                <th className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {actualData.map((value, index) => (
                <tr
                  key={index}
                  className='border-b border-primary-border dark:border-dark-border hover:bg-gray-50 dark:hover:bg-primary-dark-light'
                >
                  <td className='py-2 px-3 text-neutral-dark dark:text-surface'>{index + 1}</td>
                  <td className='text-right py-2 px-3 text-neutral-dark dark:text-surface'>
                    {actualXAxisData[index] || `Point ${index + 1}`}
                  </td>
                  <td className='text-right py-2 px-3 text-neutral-dark dark:text-surface'>
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className='w-full relative' style={{ height: '100%' }}>
          {/* Top right controls container */}
          {(showDownloadButton || showNavigationArrows) && !showHeader && (
            <div className='absolute top-2 right-2 z-10 flex items-center gap-2'>
              {/* Navigation arrows */}
              {showNavigationArrows && (
                <div className='flex items-center gap-2 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-full px-2 py-1'>
                  {/* Left arrow */}
                  <button
                    className={`w-7 h-7 rounded-full flex justify-center items-center transition-colors ${
                      isLeftDisabled
                        ? 'opacity-40 cursor-not-allowed'
                        : 'hover:bg-primary-lightest dark:hover:bg-primary-dark-light'
                    }`}
                    aria-label='Navigate left'
                    type='button'
                    onClick={handleNavigateLeftInternal}
                    disabled={isLeftDisabled}
                  >
                    <svg
                      width='16'
                      height='16'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      className='text-neutral-dark dark:text-surface'
                    >
                      <polyline points='15 18 9 12 15 6'></polyline>
                    </svg>
                  </button>

                  {/* Navigation label (optional) */}
                  {actualNavigationLabel && (
                    <span className='text-sm font-medium text-neutral-dark dark:text-surface px-2'>
                      {actualNavigationLabel}
                    </span>
                  )}

                  {/* Right arrow */}
                  <button
                    className={`w-7 h-7 rounded-full flex justify-center items-center transition-colors ${
                      isRightDisabled
                        ? 'opacity-40 cursor-not-allowed'
                        : 'hover:bg-primary-lightest dark:hover:bg-primary-dark-light'
                    }`}
                    aria-label='Navigate right'
                    type='button'
                    onClick={handleNavigateRightInternal}
                    disabled={isRightDisabled}
                  >
                    <svg
                      width='16'
                      height='16'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      className='text-neutral-dark dark:text-surface'
                    >
                      <polyline points='9 18 15 12 9 6'></polyline>
                    </svg>
                  </button>
                </div>
              )}

              {/* Download button */}
              {showDownloadButton && (
                <div className='relative group'>
                  <button
                    className='w-8 h-8 rounded-full bg-white dark:bg-primary-dark flex justify-center items-center border border-primary-border dark:border-dark-border hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors'
                    aria-label='Download chart'
                    type='button'
                  >
                    <img
                      alt='Download chart'
                      src='icons/download-icon.svg'
                      className='w-4 h-4 [filter:var(--icon-color)]'
                    />
                  </button>

                  {/* Download dropdown */}
                  <div className='absolute right-0 top-full mt-1 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10 min-w-[140px]'>
                    <div className='py-1'>
                      <button
                        className='w-full text-left px-4 py-2 text-sm text-neutral-dark dark:text-surface hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors flex items-center gap-2'
                        onClick={() => handleDownload('png')}
                      >
                        <img
                          alt='PNG'
                          src='icons/image-icon.svg'
                          className='w-4 h-4 [filter:var(--icon-color)]'
                        />
                        PNG
                      </button>
                      <button
                        className='w-full text-left px-4 py-2 text-sm text-neutral-dark dark:text-surface hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors flex items-center gap-2'
                        onClick={() => handleDownload('excel')}
                      >
                        <img
                          alt='Excel'
                          src='icons/excel-icon.svg'
                          className='w-4 h-4 [filter:var(--icon-color)]'
                        />
                        Excel
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          <ReactECharts
            ref={chartRef}
            option={option}
            style={{ height: height || '100%', width: '100%' }}
            opts={{ renderer: 'canvas' }}
            onEvents={{
              click: (params: any) => {
                if (params.componentType === 'series') {
                  onPointClick(params.dataIndex);
                }
              },
            }}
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
        title={getStaticTitle() || ''}
        showViewToggle={showViewToggle}
        viewToggleOptions={viewToggleOptions}
        selectedViewType={currentViewType}
        onViewTypeChange={handleViewTypeChange}
        availableTimeRanges={
          availableTimeRanges.length > 0 ? availableTimeRanges : getAvailableTimeRanges()
        }
        selectedTimeRange={selectedTimeRange}
        handleTimeRangeChange={handleTimeRangeChange}
        hasDownload={showDownloadButton}
        onDownload={format => handleDownload(format)}
        loading={isLoading}
        contentPadding={holderContentPadding}
        className={holderClassName}
      >
        {chartContent}
      </Holder>
    </div>
  );
};

LineChart.displayName = 'LineChart';

// Custom comparison function to prevent unnecessary re-renders
export default React.memo(LineChart, (prevProps, nextProps) => {
  // Compare arrays by reference (they should be stable due to useMemo)
  const xAxisDataEqual = prevProps.xAxisData === nextProps.xAxisData;
  const seriesDataEqual = prevProps.seriesData === nextProps.seriesData;
  
  // Compare other critical props
  const otherPropsEqual = (
    prevProps.initialTimeRange === nextProps.initialTimeRange &&
    prevProps.isLoading === nextProps.isLoading &&
    prevProps.height === nextProps.height &&
    prevProps.headerTitle === nextProps.headerTitle
  );
  
  // Return true if props are equal (don't re-render), false if different (re-render)
  return xAxisDataEqual && seriesDataEqual && otherPropsEqual;
});
