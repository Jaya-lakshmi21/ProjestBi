import React, { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@context/AppContext';
import Holder from '@components/global/Holder';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import html2canvas from 'html2canvas';

interface SeriesData {
  name: string;
  data: number[];
}

interface StackedBarChartProps {
  data?: number[];
  xAxisData?: string[];
  isDarkMode?: boolean;
  timeRange?: 'Daily' | 'Weekly' | 'Monthly';
  seriesData?: SeriesData[];
  seriesColors?: string[];
  showXAxisLabel?: boolean;
  xAxisLabel?: string;
  height?: string | number;
  showLegendInteractions?: boolean;
  ariaLabel?: string;
  title?: string;
  description?: string;

  // Time format functionality
  isTimeFormat?: boolean;
  timeFormat?: '12h' | '24h';
  timeInterval?: number; // minutes between time points

  // Threshold functionality props
  threshold?: number;
  thresholdLabel?: string;
  thresholdColor?: string;
  showThreshold?: boolean;

  // Multiple thresholds support
  thresholds?: Array<{
    value: number;
    label: string;
    color?: string;
  }>;

  // Header functionality props
  showHeader?: boolean;
  headerTitle?: string;
  dateRange?: string;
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
}

const StackedBarChart: React.FC<StackedBarChartProps> = React.memo(
  ({
    data = [120, 200, 150, 80, 70, 110, 130],
    xAxisData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    isDarkMode: propIsDarkMode,
    // timeRange = 'Monthly',
    seriesData = [{ name: 'Data', data }],
    seriesColors = ['#e74c3c', '#f39c12', '#3498db', '#e67e22', '#9b59b6'],
    showXAxisLabel = false,
    xAxisLabel = '',
    height = '400px',
    showLegendInteractions = true,
    ariaLabel = 'Stacked bar chart',
    title,
    description,
    // Threshold functionality props with defaults
    threshold,
    thresholdLabel = 'Threshold',
    thresholdColor = '#ff0000',
    showThreshold = true,
    thresholds,
    // Header functionality props with defaults
    showHeader = false,
    headerTitle = 'Alert Statistics',
    dateRange = '',
    availableTimeRanges = [],
    initialTimeRange = '',
    onTimeRangeChange = () => {},
    onDownload = () => {},
    showDownloadButton = true,
    showViewToggle = false,
    viewToggleOptions = ['Graph', 'Table'],
    initialViewType = 'Graph',
    onViewTypeChange = () => {},
    showTableView = false,
    isLoading = false,
    // Time format functionality with defaults
    isTimeFormat = false,
    timeFormat = '24h',
    timeInterval = 60, // 60 minutes default
  }) => {
    const { isDarkMode: contextIsDarkMode } = useApp();
    const isDarkMode = propIsDarkMode ?? contextIsDarkMode;
    const [, forceUpdate] = useState({});
    const chartRef = useRef<ReactECharts>(null);
    const downloadRef = useRef<HTMLDivElement>(null);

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

    // Helper function to get dynamic title based on selected time range
    const getDynamicTitle = useCallback(
      (timeRange: string) => {
        return headerTitle.includes('Alert Statistics')
          ? `${timeRange} ${headerTitle}`
          : `${timeRange} ${headerTitle}`;
      },
      [headerTitle]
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
              link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${selectedTimeRange.toLowerCase()}.png`;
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
                backgroundColor: isDarkMode ? '#1a1a1a' : '#ffffff',
                excludeComponents: ['toolbox', 'dataZoom', 'dataZoomInside', 'dataZoomSlider'],
              });

              // Validate the data URL
              if (!dataURL || dataURL === 'data:,') {
                throw new Error('Failed to generate PNG data');
              }

              const link = document.createElement('a');
              link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${selectedTimeRange.toLowerCase()}.png`;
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
                  backgroundColor: isDarkMode ? '#1a1a1a' : '#ffffff',
                });

                const link = document.createElement('a');
                link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}-${selectedTimeRange.toLowerCase()}.svg`;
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
          // For Excel download, call the original handler
          onDownload(selectedTimeRange, currentViewType);
        }
      },
      [onDownload, selectedTimeRange, currentViewType, headerTitle, isDarkMode, showHeader]
    );

    const getAxisColor = useCallback(
      (lightVar: string, darkVar: string) => (isDarkMode ? `var(${darkVar})` : `var(${lightVar})`),
      [isDarkMode]
    );

    const defaultColors = [
      '#e74c3c',
      '#f39c12',
      '#3498db',
      '#e67e22',
      '#9b59b6',
      'var(--color-primary)',
      'var(--color-secondary)',
      'var(--color-accent)',
      'var(--color-warning)',
      'var(--color-danger)',
    ];

    const colors = seriesColors.length ? seriesColors : defaultColors;

    // Helper function to generate time labels
    const generateTimeLabels = useCallback(() => {
      if (!isTimeFormat) return [];

      const labels: string[] = [];
      const totalMinutes = 24 * 60; // 24 hours in minutes
      const steps = Math.floor(totalMinutes / timeInterval);

      for (let i = 0; i <= steps; i++) {
        const minutes = i * timeInterval;
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;

        if (timeFormat === '24h') {
          labels.push(`${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`);
        } else {
          // 12-hour format
          const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
          const ampm = hours < 12 ? 'AM' : 'PM';
          labels.push(`${displayHours}:${mins.toString().padStart(2, '0')} ${ampm}`);
        }
      }

      return labels;
    }, [isTimeFormat, timeFormat, timeInterval]);

    // Helper function to format X-axis data based on time range
    const formatXAxisData = useCallback(() => {
      if (!xAxisData) return [];

      // If time format is enabled, use generated time labels
      if (isTimeFormat) {
        return generateTimeLabels();
      }

      switch (selectedTimeRange) {
        case 'Daily':
          return xAxisData;
        case 'Weekly':
          return xAxisData;
        case 'Monthly':
          return xAxisData;
        default:
          return xAxisData;
      }
    }, [xAxisData, selectedTimeRange, isTimeFormat, generateTimeLabels]);

    const formatTooltip = useCallback(
      (
        params: Array<{
          axisValue: string;
          color: string;
          seriesName: string;
          value: number;
        }>
      ) => {
        const date = params[0].axisValue;
        let total = 0;
        params.forEach(param => {
          total += param.value;
        });

        const tooltipContent = [
          `<div class="m-0 leading-none font-bold">${date}</div>`,
          `<div class="mt-2 mb-1 leading-none font-bold border-b border-primary-border dark:border-dark-border pb-1">
                        Total: ${total}
                    </div>`,
          ...params.map(
            param =>
              `<div class="mt-2 leading-none flex justify-between">
                                <div>
                                    <span class="inline-block mr-1.5 rounded-full w-2.5 h-2.5" style="background-color:${param.color};"></span>
                                    ${param.seriesName}:
                                </div>
                                <div class="ml-4 font-medium">${param.value}</div>
                            </div>`
          ),
        ];

        // Add threshold information if present
        if (threshold !== undefined && showThreshold) {
          const thresholdStatus = total > threshold ? 'Above' : 'Below';
          const thresholdColorClass = total > threshold ? 'text-red-600' : 'text-green-600';

          tooltipContent.push(
            `<div class="mt-3 pt-2 border-t border-primary-border dark:border-dark-border">
                            <div class="flex justify-between items-center">
                                <span class="font-medium">${thresholdLabel}:</span>
                                <span class="font-bold">${threshold}</span>
                            </div>
                            <div class="mt-1 text-sm ${thresholdColorClass} font-medium">
                                Status: ${thresholdStatus} threshold
                            </div>
                        </div>`
          );
        }

        return tooltipContent.join('');
      },
      [threshold, showThreshold, thresholdLabel]
    );

    // Calculate max value for yAxis scaling
    const calculateMaxValue = useCallback(() => {
      let maxValue = 0;

      // Calculate max value from all series data
      seriesData.forEach(series => {
        const seriesMax = Math.max(...series.data);
        if (seriesMax > maxValue) {
          maxValue = seriesMax;
        }
      });

      // Check for single threshold
      if (threshold !== undefined && showThreshold) {
        maxValue = Math.max(maxValue, threshold);
      }

      // Check for multiple thresholds
      if (thresholds && thresholds.length > 0) {
        thresholds.forEach(t => {
          maxValue = Math.max(maxValue, t.value);
        });
      }

      return maxValue * 1.1;
    }, [seriesData, threshold, showThreshold, thresholds]);

    const option = useMemo(
      () => ({
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: getAxisColor('--color-surface', '--color-primary-dark'),
          borderColor: getAxisColor('--color-primary-border', '--color-dark-border'),
          borderWidth: 1,
          borderRadius: 8,
          padding: [12, 16],
          textStyle: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: 12,
            color: getAxisColor('--color-neutral-darker', '--color-surface'),
          },
          extraCssText: 'box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);',
          formatter: formatTooltip,
        },
        legend: {
          show: seriesData.length > 1,
          data: seriesData.map(s => s.name),
          top: 10,
          type: 'scroll',
          orient: 'horizontal',
          icon: 'circle',
          itemWidth: 10,
          itemHeight: 10,
          selectedMode: showLegendInteractions,
          textStyle: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.85rem',
            color: getAxisColor('--color-neutral-darker', '--color-surface'),
          },
        },
        grid: {
          left: '0%',
          right: '3%',
          bottom: '3%',
          top: '15%',
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          data: formatXAxisData(),
          axisLabel: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.75rem',
            color: getAxisColor('--color-neutral-dark', '--color-surface'),
            rotate: isTimeFormat
              ? 0 // Time labels are usually short, no rotation needed
              : selectedTimeRange === 'Daily'
                ? 45
                : selectedTimeRange === 'Monthly'
                  ? 30
                  : 0,
            margin: 20,
            letterSpacing: '-1',
            formatter: function (value: string) {
              // Handle time format labels
              if (isTimeFormat) {
                // For time format, show the time as is (already formatted)
                return value;
              }

              // For Daily view, simplify the date format if it's YYYY format
              if (selectedTimeRange === 'Daily' && value.includes(',')) {
                const parts = value.split(',');
                return parts[0].trim();
              }
              // Truncate long labels if needed
              if (value.length > 15) {
                return value.substring(0, 12) + '...';
              }
              return value;
            },
          },
          axisTick: { show: true, alignWithLabel: true },
          axisLine: {
            show: true,
            lineStyle: {
              color: getAxisColor('--color-neutral-dark', '--color-surface'),
            },
          },
        },
        yAxis: {
          type: 'value',
          max: calculateMaxValue(),
          axisLabel: {
            formatter: (val: number) => (showXAxisLabel ? `${val} ${xAxisLabel}` : val),
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.75rem',
            color: getAxisColor('--color-neutral-dark', '--color-surface'),
            letterSpacing: '-1',
            margin: 20,
          },
          axisTick: { show: true },
          axisLine: {
            show: true,
            lineStyle: {
              color: getAxisColor('--color-neutral-dark', '--color-surface'),
            },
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
        series: seriesData.map((item, index) => {
          const seriesConfig: any = {
            name: item.name,
            type: 'bar',
            stack: 'total',
            data: item.data,
            maxBarWidth: '26px',
            itemStyle: {
              color: colors[index % colors.length],
              borderRadius: [0, 0, 0, 0],
              opacity: isDarkMode ? 0.8 : 1,
            },
            emphasis: { focus: 'series', itemStyle: { opacity: 1 } },
            showBackground: false,
          };

          // Add threshold markLines to the first series
          if (index === 0) {
            const markLineData: any[] = [];

            // Add single threshold if provided
            if (threshold !== undefined && showThreshold) {
              markLineData.push({
                yAxis: threshold,
                name: thresholdLabel,
                lineStyle: {
                  color: thresholdColor,
                  type: 'dashed',
                  width: 2,
                },
                label: {
                  formatter: thresholdLabel,
                  position: 'middle',
                  fontSize: 12,
                  color: thresholdColor,
                  fontWeight: 'bold',
                },
              });
            }

            // Add multiple thresholds if provided
            if (thresholds && thresholds.length > 0) {
              thresholds.forEach(t => {
                markLineData.push({
                  yAxis: t.value,
                  name: t.label,
                  lineStyle: {
                    color: t.color || '#ff0000',
                    type: 'dashed',
                    width: 2,
                  },
                  label: {
                    formatter: t.label,
                    position: 'middle',
                    fontSize: 12,
                    color: t.color || '#ff0000',
                    fontWeight: 'bold',
                  },
                });
              });
            }

            if (markLineData.length > 0) {
              seriesConfig.markLine = {
                silent: false,
                symbol: ['none', 'none'],
                data: markLineData,
              };
            }
          }

          return seriesConfig;
        }),
        // Add dataZoom for larger datasets
        ...(((isTimeFormat && timeInterval <= 30) || // Show dataZoom for time intervals <= 30 minutes
          (selectedTimeRange === 'Daily' && xAxisData && xAxisData.length > 15) ||
          (selectedTimeRange === 'Monthly' && xAxisData && xAxisData.length > 6)) && {
          dataZoom: [
            {
              type: 'slider',
              show: true,
              start: 0,
              end: isTimeFormat ? 50 : selectedTimeRange === 'Daily' ? 40 : 100,
              height: 20,
              bottom: 0,
            },
            {
              type: 'inside',
              start: 0,
              end: isTimeFormat ? 50 : selectedTimeRange === 'Daily' ? 40 : 100,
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
      }),
      [
        colors,
        xAxisData,
        seriesData,
        showXAxisLabel,
        xAxisLabel,
        selectedTimeRange,
        showLegendInteractions,
        isDarkMode,
        getAxisColor,
        formatTooltip,
        formatXAxisData,
        calculateMaxValue,
        threshold,
        showThreshold,
        thresholdLabel,
        thresholdColor,
        thresholds,
        isTimeFormat,
        timeFormat,
        timeInterval,
      ]
    );

    // Chart content component
    const chartContent = (
      <div className='w-full' role='img' aria-label={ariaLabel}>
        {title && <span className='sr-only'>{title}</span>}
        {description && <span className='sr-only'>{description}</span>}
        {isLoading ? (
          <ChartSkeleton height={height} />
        ) : showTableView && currentViewType === 'Table' ? (
          <div className='overflow-x-auto'>
            <table className='w-full text-sm'>
              <thead>
                <tr className='border-b border-primary-border dark:border-dark-border'>
                  <th className='text-left py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                    {isTimeFormat ? 'Time' : 'Date'}
                  </th>
                  {seriesData.map(series => (
                    <th
                      key={series.name}
                      className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'
                    >
                      {series.name}
                    </th>
                  ))}
                  <th className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {xAxisData.map((date, index) => {
                  const total = seriesData.reduce((sum, series) => sum + series.data[index], 0);
                  return (
                    <tr
                      key={date}
                      className='border-b border-primary-border dark:border-dark-border hover:bg-gray-50 dark:hover:bg-primary-dark-light'
                    >
                      <td className='py-2 px-3 text-neutral-dark dark:text-surface'>{date}</td>
                      {seriesData.map(series => (
                        <td
                          key={series.name}
                          className='text-right py-2 px-3 text-neutral-dark dark:text-surface'
                        >
                          {series.data[index]}
                        </td>
                      ))}
                      <td className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                        {total}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ReactECharts
            ref={chartRef}
            option={option}
            className='w-full'
            style={{
              height: typeof height === 'number' ? `${height}px` : height,
            }}
            opts={{ renderer: 'canvas' }}
          />
        )}
      </div>
    );

    if (!showHeader) {
      return chartContent;
    }

    return (
      <div ref={downloadRef}>
        <Holder
          title={`${getDynamicTitle(selectedTimeRange)}${dateRange ? ` (${dateRange})` : ''}`}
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

export default StackedBarChart;
