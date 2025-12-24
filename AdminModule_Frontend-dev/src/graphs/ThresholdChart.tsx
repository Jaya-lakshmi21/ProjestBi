import React, { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@context/AppContext';
import Holder from '@components/global/Holder';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import html2canvas from 'html2canvas';
// Note: You may need to adjust this import path based on your project structure
// If you have a formatDateMonth function, uncomment and adjust the path:
// import { formatDateMonth } from '../../../utils/globalUtils';

interface SeriesData {
  name: string;
  data: number[];
  type?: string;
  [key: string]: any;
}

interface ThresholdChartProps {
  data?: number[];
  series?: SeriesData[];
  threshold?: number;
  ratingKVA?: number;
  title?: string;
  xAxisData?: string[];
  yAxisLabel?: string;
  seriesName?: string;
  chartType?: 'line' | 'bar';
  chartOptions?: any;
  seriesColors?: string[];
  height?: string | number;
  className?: string;

  // Enhanced threshold functionality (matching StackedBarChart)
  thresholdLabel?: string;
  thresholdColor?: string;
  showThreshold?: boolean;

  // Multiple thresholds support (matching StackedBarChart)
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

const ThresholdChart: React.FC<ThresholdChartProps> = React.memo(
  ({
    data,
    series,
    threshold,
    ratingKVA,
    title = 'Chart',
    xAxisData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    yAxisLabel = '{value}',
    seriesName = 'Data',
    chartType = 'line',
    chartOptions = {},
    seriesColors = ['#163b7c', '#029447', '#dc272c', '#ed8c22'],
    height = '430px',
    className = '',

    // Enhanced threshold functionality with defaults (matching StackedBarChart)
    thresholdLabel = 'Threshold',
    thresholdColor = '#ff0000',
    showThreshold = true,
    thresholds,

    // Header functionality props with defaults
    showHeader = true,
    headerTitle = 'Threshold Chart',
    dateRange = '',
    availableTimeRanges = ['Daily', 'Monthly', 'Yearly'],
    initialTimeRange = 'Daily',
    onTimeRangeChange = () => {},
    onDownload = () => {},
    showDownloadButton = true,
    showViewToggle = false,
    viewToggleOptions = ['Graph', 'Table'],
    initialViewType = 'Graph',
    onViewTypeChange = () => {},
    showTableView = false,
    isLoading = false,
  }) => {
    const { isDarkMode } = useApp();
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
        return headerTitle.includes('Chart')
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

    const formatDateRange = useCallback(() => {
      if (!xAxisData || xAxisData.length === 0) return '';
      const firstDate = xAxisData[0];
      const lastDate = xAxisData[xAxisData.length - 1];
      return ` (${firstDate} - ${lastDate})`;
    }, [xAxisData]);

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

        // Add threshold information if present (matching StackedBarChart)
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

    // Calculate max value for yAxis scaling (matching StackedBarChart)
    const calculateMaxValue = useCallback(() => {
      let maxValue = 0;

      // Calculate max value from all series data
      if (data) {
        maxValue = Math.max(...data);
      } else if (series && series.length > 0) {
        series.forEach(s => {
          const seriesMax = Math.max(...s.data);
          if (seriesMax > maxValue) {
            maxValue = seriesMax;
          }
        });
      }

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
    }, [data, series, threshold, showThreshold, thresholds]);

    const option = useMemo(() => {
      let maxValue = 0;
      let maxValueIndex = -1;

      if (data) {
        maxValue = Math.max(...data);
        maxValueIndex = data.indexOf(maxValue);
      } else if (series && series.length > 0) {
        series.forEach(s => {
          const seriesMax = Math.max(...s.data);
          if (seriesMax > maxValue) {
            maxValue = seriesMax;
          }
        });
      }

      // Use the enhanced calculation
      const yAxisMax = calculateMaxValue();

      const percentage = threshold ? ((maxValue / threshold) * 100).toFixed(2) : 0;

      // const thresholdLabelText = `Transform Capacity (${ratingKVA}kVA) - ${threshold}kVAh/day`;

      let seriesData: any[] = [];

      if (series) {
        seriesData = series.map((item, index) => {
          const seriesItem: any = {
            itemStyle: {
              color: seriesColors[index % seriesColors.length],
            },
            ...item,
            name: item.name || 'Series',
            type: item.type || chartType,
            data: item.data,
          };

          // Add threshold markLines to the first series (matching StackedBarChart)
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
              seriesItem.markLine = {
                silent: false,
                symbol: ['none', 'none'],
                data: markLineData,
              };
            }
          }

          return seriesItem;
        });
      } else if (data) {
        const itemStyles = data.map((_val, idx) => {
          if (idx === maxValueIndex) {
            return {
              color: '#ff9800',
            };
          }
          return null;
        });

        seriesData = [
          {
            name: seriesName,
            type: chartType,
            data: data.map((val, idx) => ({
              value: val,
              itemStyle: itemStyles[idx],
              label:
                idx === maxValueIndex
                  ? {
                      show: true,
                      position: 'top',
                      formatter: `${percentage}%`,
                      fontWeight: 'bold',
                      color: '#ff5722',
                      fontSize: 14,
                      backgroundColor: 'rgba(255, 255, 255, 0.7)',
                      padding: [3, 5],
                      borderRadius: 3,
                    }
                  : undefined,
            })),
            label: {
              show: false,
              distance: 5,
            },
            markLine: (() => {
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

              return markLineData.length > 0
                ? {
                    silent: false,
                    symbol: ['none', 'none'],
                    data: markLineData,
                  }
                : undefined;
            })(),
            markPoint: {
              data: [
                {
                  type: 'max',
                  name: 'Max',
                  itemStyle: {
                    color: '#dc272c',
                  },
                  label: {
                    formatter: function (params: any) {
                      return `Max: ${params.value}\n(${percentage}%)`;
                    },
                    color: '#fff',
                    backgroundColor: '#dc272c',
                    padding: [4, 8],
                    borderRadius: 4,
                  },
                },
              ],
            },
          },
        ];
      }

      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: {
            type: chartType === 'bar' ? 'shadow' : 'line',
          },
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
          data: seriesData.map(item => item.name),
          top: 10,
          textStyle: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.85rem',
            color: getAxisColor('--color-neutral-darker', '--color-surface'),
          },
          type: 'scroll',
          orient: 'horizontal',
          icon: 'circle',
          itemWidth: 10,
          itemHeight: 10,
        },
        grid: {
          left: '0%',
          right: '3%',
          bottom: '10%',
          top: seriesData.length > 1 ? '15%' : '5%',
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          boundaryGap: chartType === 'bar',
          data: xAxisData.map(date => {
            try {
              // Simple date formatting - you can replace this with your actual formatDateMonth function
              return typeof date === 'string' ? date : String(date);
            } catch (e) {
              console.error('Error formatting date:', date, e);
              return date;
            }
          }),
          axisLabel: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.75rem',
            color: getAxisColor('--color-neutral-dark', '--color-surface'),
            rotate: 45,
            margin: 20,
            letterSpacing: '-1',
          },
          axisTick: {
            show: true,
            alignWithLabel: true,
          },
          axisLine: {
            show: true,
            lineStyle: {
              color: getAxisColor('--color-neutral-dark', '--color-surface'),
            },
          },
        },
        yAxis: {
          type: 'value',
          max: yAxisMax,
          axisLabel: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.75rem',
            color: getAxisColor('--color-neutral-dark', '--color-surface'),
            formatter: yAxisLabel,
            letterSpacing: '-1',
            margin: 20,
          },
          axisTick: {
            show: true,
          },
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
        series: seriesData,
        ...chartOptions,
      };
    }, [
      data,
      series,
      threshold,
      thresholds,
      showThreshold,
      thresholdLabel,
      thresholdColor,
      ratingKVA,
      seriesName,
      chartType,
      chartOptions,
      seriesColors,
      xAxisData,
      yAxisLabel,
      isDarkMode,
      getAxisColor,
      formatTooltip,
      calculateMaxValue,
    ]);

    // Chart content component
    const chartContent = (
      <div className='w-full' role='img' aria-label={`${title} chart`}>
        {title && <span className='sr-only'>{title}</span>}
        {isLoading ? (
          <ChartSkeleton height={height} />
        ) : showTableView && currentViewType === 'Table' ? (
          <div className='overflow-x-auto'>
            <table className='w-full text-sm'>
              <thead>
                <tr className='border-b border-primary-border dark:border-dark-border'>
                  <th className='text-left py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                    Date
                  </th>
                  {series ? (
                    series.map(seriesItem => (
                      <th
                        key={seriesItem.name}
                        className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'
                      >
                        {seriesItem.name}
                      </th>
                    ))
                  ) : (
                    <th className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                      {seriesName}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {xAxisData.map((date, index) => (
                  <tr
                    key={date}
                    className='border-b border-primary-border dark:border-dark-border hover:bg-gray-50 dark:hover:bg-primary-dark-light'
                  >
                    <td className='py-2 px-3 text-neutral-dark dark:text-surface'>
                      {typeof date === 'string' ? date : String(date)}
                    </td>
                    {series ? (
                      series.map(seriesItem => (
                        <td
                          key={seriesItem.name}
                          className='text-right py-2 px-3 text-neutral-dark dark:text-surface'
                        >
                          {seriesItem.data[index]}
                        </td>
                      ))
                    ) : (
                      <td className='text-right py-2 px-3 text-neutral-dark dark:text-surface'>
                        {data?.[index]}
                      </td>
                    )}
                  </tr>
                ))}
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
          title={`${getDynamicTitle(selectedTimeRange)}${dateRange ? ` (${dateRange})` : formatDateRange()}`}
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
  }
);

export default ThresholdChart;
