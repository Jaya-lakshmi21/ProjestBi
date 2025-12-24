import Holder from '@components/global/Holder';
import Modal from '@components/global/Modal';
import type { Column, TableData } from '@components/global/Table';
import Table from '@components/global/Table';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import { useApp } from '@context/AppContext';
import {
  formatDateWithOrdinal as dateFormatWithOrdinal,
  formatDateForTooltip,
} from '@utils/dateFormat';
import { exportChartData } from '@utils/excelExport';
import ReactECharts from 'echarts-for-react';
import html2canvas from 'html2canvas';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface SeriesData {
  name: string;
  data: number[];
  clickableData?: Array<{
    date: string;
    value: number;
    seriesName: string;
    timeRange: string;
  }>;
}

interface BarChartProps {
  data?: number[];
  xAxisData?: string[];
  isDarkMode?: boolean;
  timeRange?: 'Daily' | 'Monthly';
  seriesData?: SeriesData[];
  seriesColors?: string[];
  // Daily and Monthly data props
  dailyData?: { xAxisData: string[]; seriesData: SeriesData[] };
  monthlyData?: { xAxisData: string[]; seriesData: SeriesData[] };
  showXAxisLabel?: boolean;
  xAxisLabel?: string;
  yAxisUnit?: string;
  height?: string | number;
  showLegendInteractions?: boolean;
  ariaLabel?: string;
  title?: string;
  description?: string;
  // Header functionality props
  showHeader?: boolean;
  headerTitle?: string;
  prependTimeRangeInTitle?: boolean;
  showDateRangeInTitle?: boolean;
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
  searchable?: boolean;
  // Bar click functionality
  onBarClick?: (data: {
    date: string;
    value: number;
    seriesName: string;
    timeRange: string;
  }) => void;
  isLoading?: boolean;
  showTimeRangeInTooltip?: boolean;
  tooltipDateFormat?: 'default' | 'ordinal' | 'tooltip';
  customTooltipFormatter?: (params: any) => string;
  showLegendWithPercentage?: boolean;
  holderClassName?: string;
  holderContentPadding?: string;
}

const BarChart: React.FC<BarChartProps> = React.memo(
  ({
    data = [120, 200, 150, 80, 70, 110, 130],
    xAxisData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    isDarkMode: propIsDarkMode,
    timeRange = 'Daily',
    seriesData = [{ name: 'Data', data }],
    seriesColors = ['var(--color-primary)'],
    dailyData,
    monthlyData,
    showXAxisLabel = false,
    xAxisLabel = '',
    yAxisUnit = '',
    height = '400px',
    showLegendInteractions = true,
    ariaLabel = 'Bar chart',
    title,
    description,
    // Header functionality props with defaults
    showHeader = false,
    headerTitle = 'Metrics',
    searchable = true,
    prependTimeRangeInTitle = true,
    showDateRangeInTitle = true,
    availableTimeRanges = ['Daily', 'Monthly'],
    initialTimeRange = 'Daily',
    onTimeRangeChange = () => {},
    // onDownload = () => {},
    showDownloadButton = true,
    showViewToggle = false,
    viewToggleOptions = ['Graph', 'Table'],
    initialViewType = 'Graph',
    onViewTypeChange = () => {},
    showTableView = false,
    // tableColumns = [],
    onBarClick,
    isLoading = false,
    showTimeRangeInTooltip = true,
    tooltipDateFormat = 'default',
    customTooltipFormatter,
    showLegendWithPercentage = false,
    holderClassName,
    holderContentPadding = 'px-4 py-4',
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

    // Modal state for bar click
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalData, setModalData] = useState<{
      date: string;
      value: number;
      seriesName: string;
      timeRange: string;
    } | null>(null);

    // Sync internal state with external prop changes
    useEffect(() => {
      setSelectedTimeRange(initialTimeRange);
    }, [initialTimeRange]);

    // Helper function to format date with ordinal suffix (e.g., "Aug 29th, 2025")
    const formatDateWithOrdinal = useCallback((dateStr: string) => {
      return dateFormatWithOrdinal(dateStr);
    }, []);

    // Determine which data to use based on selected time range
    const currentData = useMemo(() => {
      if (selectedTimeRange === 'Daily' && dailyData) {
        return dailyData;
      } else if (selectedTimeRange === 'Monthly' && monthlyData) {
        return monthlyData;
      }
      // Fallback to original props
      return {
        xAxisData,
        seriesData,
      };
    }, [selectedTimeRange, dailyData, monthlyData, xAxisData, seriesData]);

    // Helper function to generate date range for display based on actual data
    const getDateRange = useCallback(
      (timeRange: string) => {
        if (currentData.xAxisData && currentData.xAxisData.length > 0) {
          // Use actual data range from backend - display as-is
          const firstDate = currentData.xAxisData[0];
          const lastDate = currentData.xAxisData[currentData.xAxisData.length - 1];
          return `${firstDate} - ${lastDate}`;
        }

        // Fallback to calculated range if no data available
        const now = new Date();
        if (timeRange === 'Daily') {
          const startDate = new Date(now);
          startDate.setDate(now.getDate() - 59);
          const formatDate = (date: Date) => {
            return date.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
          };
          return `${formatDate(startDate)} - ${formatDate(now)}`;
        } else if (timeRange === 'Monthly') {
          const startDate = new Date(now);
          startDate.setMonth(now.getMonth() - 11);
          const formatMonth = (date: Date) => {
            return date.toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            });
          };
          return `${formatMonth(startDate)} - ${formatMonth(now)}`;
        }

        return '';
      },
      [currentData]
    );

    // Helper function to get dynamic title based on selected time range
    const getDynamicTitle = useCallback(
      (timeRange: string) => {
        const dateRange = getDateRange(timeRange);
        const dateRangeSuffix = showDateRangeInTitle && dateRange ? ` (${dateRange})` : '';

        if (!prependTimeRangeInTitle) {
          // Don't prepend time range, just add date range if enabled
          return `${headerTitle}${dateRangeSuffix}`;
        }

        // Check if the title already contains the time range to avoid duplication
        const titleLower = headerTitle.toLowerCase();
        const timeRangeLower = timeRange.toLowerCase();

        if (titleLower.includes(timeRangeLower)) {
          // Title already contains the time range, just add date range if enabled
          return `${headerTitle}${dateRangeSuffix}`;
        } else {
          // Title doesn't contain time range, prepend it
          return `${timeRange} ${headerTitle}${dateRangeSuffix}`;
        }
      },
      [headerTitle, getDateRange, prependTimeRangeInTitle, showDateRangeInTitle]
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
              link.download = `${headerTitle
                .replace(/\s+/g, '-')
                .toLowerCase()}-${selectedTimeRange.toLowerCase()}.png`;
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
              link.download = `${headerTitle
                .replace(/\s+/g, '-')
                .toLowerCase()}-${selectedTimeRange.toLowerCase()}.png`;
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
                link.download = `${headerTitle
                  .replace(/\s+/g, '-')
                  .toLowerCase()}-${selectedTimeRange.toLowerCase()}.svg`;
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
          // Download as Excel
          const fileName = `${headerTitle
            .replace(/\s+/g, '-')
            .toLowerCase()}-${selectedTimeRange.toLowerCase()}`;
          exportChartData(currentData.xAxisData, currentData.seriesData, fileName);
        }

        // Note: We don't call the onDownload callback here anymore to prevent double downloads
        // The Holder component handles the download functionality through its own callback system
      },
      [selectedTimeRange, currentViewType, headerTitle, currentData, isDarkMode, showHeader]
    );

    // Handle bar click
    const handleBarClick = useCallback(
      (params: any) => {
        if (params.dataIndex !== undefined) {
          // Check if we have clickable data for this series
          const seriesIndex = params.seriesIndex || 0;
          const series = currentData.seriesData[seriesIndex];

          let clickData: {
            date: string;
            value: number;
            seriesName: string;
            timeRange: string;
          };

          if (series?.clickableData && series.clickableData[params.dataIndex]) {
            // Use the clickable data if available
            const clickableItem = series.clickableData[params.dataIndex];
            clickData = {
              date: formatDateWithOrdinal(clickableItem.date),
              value: clickableItem.value,
              seriesName: clickableItem.seriesName,
              timeRange: clickableItem.timeRange,
            };
          } else {
            // Fallback to the original behavior
            const rawDate = currentData.xAxisData[params.dataIndex];
            const value = params.value;
            const seriesName = params.seriesName;

            clickData = {
              date: formatDateWithOrdinal(rawDate),
              value,
              seriesName,
              timeRange: selectedTimeRange,
            };
          }

          // If external callback is provided, use it instead of internal modal
          if (onBarClick) {
            onBarClick(clickData);
          } else {
            // Open internal modal only if no external callback
            setModalData(clickData);
            setIsModalOpen(true);
          }
        }
      },
      [onBarClick, currentData, selectedTimeRange, formatDateWithOrdinal]
    );

    const getAxisColor = useCallback(
      (lightVar: string, darkVar: string) => (isDarkMode ? `var(${darkVar})` : `var(${lightVar})`),
      [isDarkMode]
    );

    const defaultColors = [
      'var(--color-primary)', // #163b7c (blue)
      'var(--color-secondary)', // #55b56c (green)
      'var(--color-accent)',
      'var(--color-warning)',
      'var(--color-danger)',
      'var(--color-neutral)',
      'var(--color-primary-light)',
      'var(--color-secondary-light)',
      'var(--color-warning-alt)',
      'var(--color-danger-alt)',
    ];

    const colors = seriesColors.length ? seriesColors : defaultColors;

    // Get the brand green color for hover effect
    const brandGreenColor = useMemo(() => {
      if (typeof window !== 'undefined') {
        const root = document.documentElement;
        const computedColor = getComputedStyle(root).getPropertyValue('--color-secondary').trim();
        return computedColor || '#55b56c';
      }
      return '#55b56c';
    }, []);

    const formatTooltip = useCallback(
      (
        params: Array<{
          axisValue: string;
          color: string;
          seriesName: string;
          value: number;
        }>
      ) => {
        if (customTooltipFormatter) {
          return customTooltipFormatter(params);
        }

        const rawDate = params[0].axisValue;

        // Format date based on the selected format
        let formattedDate: string;
        switch (tooltipDateFormat) {
          case 'ordinal':
            formattedDate = dateFormatWithOrdinal(rawDate);
            break;
          case 'tooltip':
            formattedDate = formatDateForTooltip(rawDate);
            break;
          default:
            // For default, use the tooltip format to ensure year is shown
            formattedDate = formatDateForTooltip(rawDate);
            break;
        }
        const tooltipContent = [];
        if (showTimeRangeInTooltip) {
          tooltipContent.push(
            `<div style="display: flex; justify-content: space-between; align-items: center; margin: 0; line-height: 1; min-width: 200px;">
                            <span>${formattedDate}</span>
                            <span style="font-weight: bold; color: #55b56c;">${selectedTimeRange}</span>
                        </div>`
          );
        } else {
          tooltipContent.push(
            `<div style="margin: 0; line-height: 1;">
                            <span>${formattedDate}</span>
                        </div>`
          );
        }

        // Second line: Value with green dot
        tooltipContent.push(
          ...params.map(
            param =>
              `<div style="margin-top: 10px; line-height: 1;">
                <span style="display: inline-block; margin-right: 6px; border-radius: 50%; width: 10px; height: 10px; background-color: #55b56c;"></span>
                ${param.value}${yAxisUnit ? ` ${yAxisUnit}` : ''}
              </div>`
          )
        );

        return tooltipContent.join('');
      },
      [
        yAxisUnit,
        brandGreenColor,
        selectedTimeRange,
        showTimeRangeInTooltip,
        tooltipDateFormat,
        customTooltipFormatter,
      ]
    );

    const option = useMemo(
      () => ({
        animation: true,
        animationDuration: 1000,
        animationEasing: 'cubicOut',
        animationDelay: (idx: number) => idx * 50,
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
          extraCssText: '',
          formatter: formatTooltip,
        },
        legend: {
          show: showLegendWithPercentage || currentData.seriesData.length > 1,
          data: currentData.seriesData.map(s => s.name),
          top: 10,
          bottom: 'auto',
          type: 'scroll',
          orient: 'horizontal',
          icon: 'circle',
          itemWidth: 10,
          itemHeight: 10,
          itemGap: 15,
          selectedMode: showLegendInteractions,
          textStyle: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.85rem',
            color: getAxisColor('--color-neutral-darker', '--color-surface'),
          },
          formatter: showLegendWithPercentage
            ? (name: string) => {
                const series = currentData.seriesData.find(s => s.name === name);
                if (!series || !series.data || series.data.length === 0) return name;
                
                // Calculate total for this series
                const total = series.data.reduce((sum: number, val: number) => sum + (typeof val === 'number' ? val : 0), 0);
                
                // Calculate total across all series for percentage
                const allSeriesTotal = currentData.seriesData.reduce((sum, s) => {
                  const seriesTotal = s.data.reduce((s: number, v: number) => s + (typeof v === 'number' ? v : 0), 0);
                  return sum + seriesTotal;
                }, 0);
                
                const percentage = allSeriesTotal > 0 ? ((total / allSeriesTotal) * 100).toFixed(1) : '0.0';
                return `${name}: ${percentage}%`;
              }
            : undefined,
        },
        grid: {
          left: '0%',
          right: '0.1%',
          bottom: '0%',
          top: '20%',
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          data: currentData.xAxisData,
          axisLabel: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: '0.75rem',
            color: getAxisColor('--color-neutral-dark', '--color-surface'),
            rotate: timeRange === 'Daily' ? 45 : timeRange === 'Monthly' ? 30 : 0,
            margin: 20,
            letterSpacing: '-1',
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
          axisLabel: {
            formatter: (val: number) => {
              // Format large numbers with 'k' suffix (e.g., 20000 -> 20k)
              const formatNumber = (num: number): string => {
                if (num >= 1000) {
                  const thousands = num / 1000;
                  // If it's a whole number, don't show decimals
                  if (thousands % 1 === 0) {
                    return `${thousands}k`;
                  }
                  // Otherwise, show one decimal place if needed
                  return `${thousands.toFixed(1)}k`;
                }
                return num.toString();
              };

              if (yAxisUnit) {
                return `${formatNumber(val)} ${yAxisUnit}`;
              }
              if (showXAxisLabel) {
                return `${formatNumber(val)} ${xAxisLabel}`;
              }
              return formatNumber(val);
            },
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
        series: currentData.seriesData.map((item, index) => ({
          name: item.name,
          type: 'bar',
          data: item.data || [],
          maxBarWidth: '26px',
          barGap: '10%',
          barCategoryGap: '10%',
          itemStyle: {
            color: colors[index % colors.length],
            borderRadius: 0,
            opacity: isDarkMode ? 0.8 : 1,
          },
          emphasis: {
            focus: 'series',
            itemStyle: {
              color: brandGreenColor, // Brand green on hover
              opacity: 1,
              shadowBlur: 10,
              shadowColor: 'rgba(85, 181, 108, 0.5)',
            },
          },
          showBackground: true,
          backgroundStyle: {
            color: '#f0fdf4', // Light green background
            opacity: isDarkMode ? 0.1 : 0.5,
          },
        })),
      }),
      [
        colors,
        currentData,
        showXAxisLabel,
        xAxisLabel,
        yAxisUnit,
        selectedTimeRange,
        showLegendInteractions,
        isDarkMode,
        getAxisColor,
        formatTooltip,
        brandGreenColor,
      ]
    );

    // Prepare table data and columns for Table component
    const tableData = useMemo((): TableData[] => {
      return currentData.xAxisData.map((date, index) => {
        const rowData: TableData = {
          date: date,
          sNo: index + 1,
        };

        // Add each series data as a column
        currentData.seriesData.forEach(series => {
          rowData[series.name] = series.data[index];
        });

        return rowData;
      });
    }, [currentData]);

    const tableColumns = useMemo((): Column[] => {
      const columns: Column[] = [
        { key: 'sNo', label: 'S.No' },
        { key: 'date', label: 'Date' },
      ];

      // Add columns for each series
      currentData.seriesData.forEach(series => {
        columns.push({
          key: series.name,
          label: series.name,
          render: value => (
            <span className='text-left block'>
              {value}
              {yAxisUnit ? ` ${yAxisUnit}` : ''}
            </span>
          ),
        });
      });

      return columns;
    }, [currentData, yAxisUnit]);
    // Chart content component
    const chartContent = (
      <div className='w-full' role='img' aria-label={ariaLabel}>
        {title && <span className='sr-only'>{title}</span>}
        {description && <span className='sr-only'>{description}</span>}
        {isLoading ? (
          <div
            className='w-full block'
            style={{
              height: typeof height === 'number' ? `${height}px` : height,
              minHeight: typeof height === 'number' ? `${height}px` : height,
              maxHeight: typeof height === 'number' ? `${height}px` : height,
            }}
          >
            <ChartSkeleton height={height} />
          </div>
        ) : showTableView && currentViewType === 'Table' ? (
          <Table
            data={tableData}
            columns={tableColumns}
            onRowClick={row => {
              // Get the first series for the click callback (or handle differently if needed)
              const firstSeries = currentData.seriesData[0];
              if (firstSeries) {
                const clickData = {
                  date: formatDateWithOrdinal(String(row.date)),
                  value: Number(row[firstSeries.name]),
                  seriesName: firstSeries.name,
                  timeRange: selectedTimeRange,
                };

                // If external callback is provided, use it instead of internal modal
                if (onBarClick) {
                  onBarClick(clickData);
                } else {
                  // Open internal modal only if no external callback
                  setModalData(clickData);
                  setIsModalOpen(true);
                }
              }
            }}
            sortable={true}
            searchable={searchable}
            pagination={true}
            showActions={false}
            emptyMessage='No data available'
            className='!border-none !rounded-none !bg-transparent'
          />
        ) : (
          <ReactECharts
            ref={chartRef}
            option={option}
            className='w-full'
            style={{
              height: typeof height === 'number' ? `${height}px` : height,
            }}
            opts={{ renderer: 'canvas' }}
            onEvents={{
              click: handleBarClick,
            }}
          />
        )}
      </div>
    );

    if (!showHeader) {
      return (
        <>
          {chartContent}
          <Modal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            title='Bar Details'
            size='sm'
            centered={true}
          >
            {modalData && (
              <div className='space-y-4'>
                <div className='flex flex-col space-y-2'>
                  <div className='flex justify-between items-center'>
                    <span className='text-neutral-dark dark:text-neutral-light font-medium'>
                      Date:
                    </span>
                    <span className='text-text-primary dark:text-white font-semibold'>
                      {modalData.date}
                    </span>
                  </div>
                  <div className='flex justify-between items-center'>
                    <span className='text-neutral-dark dark:text-neutral-light font-medium'>
                      Time Range:
                    </span>
                    <span className='text-text-primary dark:text-white font-semibold'>
                      {modalData.timeRange}
                    </span>
                  </div>
                  <div className='flex justify-between items-center'>
                    <span className='text-neutral-dark dark:text-neutral-light font-medium'>
                      Value:
                    </span>
                    <span className='text-secondary font-bold text-lg'>
                      {modalData.value}
                      {yAxisUnit ? ` ${yAxisUnit}` : ''}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </Modal>
        </>
      );
    }

    return (
      <>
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
            contentPadding={holderContentPadding}
            className={holderClassName}
          >
            {chartContent}
          </Holder>
        </div>
      </>
    );
  }
);

export default BarChart;
