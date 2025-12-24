import React, { useRef, useCallback, useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@context/AppContext';
import Holder from '@components/global/Holder';
import ChartSkeleton from '@components/skeletons/ChartSkeleton';
import html2canvas from 'html2canvas';

interface RadarChartProps {
  title?: string;
  indicator?: Array<{ name: string; max: number }>;
  data?: Array<{ value: number[]; name: string }>;
  height?: string | number;
  isLoading?: boolean;
  isDarkMode?: boolean;
  // Download functionality props
  showDownloadButton?: boolean;
  onDownload?: (format: 'png' | 'excel') => void;

  // Header functionality props
  showHeader?: boolean;
  headerTitle?: string;
  dateRange?: string;
  availableTimeRanges?: string[];
  initialTimeRange?: string;
  onTimeRangeChange?: (range: string) => void;

  // View toggle functionality props
  showViewToggle?: boolean;
  viewToggleOptions?: string[];
  initialViewType?: string;
  onViewTypeChange?: (viewType: string) => void;
  showTableView?: boolean;
}

const RadarChart: React.FC<RadarChartProps> = ({
  title = 'Radar Chart',
  indicator = [
    { name: 'Sales', max: 6500 },
    { name: 'Administration', max: 16000 },
    { name: 'Information Technology', max: 30000 },
    { name: 'Customer Support', max: 38000 },
    { name: 'Development', max: 52000 },
    { name: 'Marketing', max: 25000 },
  ],
  data = [
    {
      value: [4200, 3000, 20000, 35000, 50000, 18000],
      name: 'Allocated Budget',
    },
    {
      value: [5000, 14000, 28000, 26000, 42000, 21000],
      name: 'Actual Spending',
    },
  ],
  height = '400px',
  isLoading = false,
  isDarkMode: propIsDarkMode = false,
  showDownloadButton = false,
  onDownload = () => {},

  // Header functionality props with defaults
  showHeader = false,
  headerTitle = 'Radar Chart',
  dateRange = '',
  availableTimeRanges = [],
  initialTimeRange = '',
  onTimeRangeChange = () => {},

  // View toggle functionality props with defaults
  showViewToggle = false,
  viewToggleOptions = ['Graph', 'Table'],
  initialViewType = 'Graph',
  onViewTypeChange = () => {},
  showTableView = false,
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

  // Sync internal state with external prop changes
  useEffect(() => {
    setSelectedTimeRange(initialTimeRange);
  }, [initialTimeRange]);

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
            link.download = `${headerTitle.replace(/\s+/g, '-').toLowerCase()}.png`;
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

  // Helper function to get dynamic title based on selected time range
  const getDynamicTitle = useCallback(
    (timeRange: string) => {
      if (dateRange) {
        return `${headerTitle} (${dateRange})`;
      }
      return headerTitle.includes('Chart')
        ? `${timeRange} ${headerTitle}`
        : `${timeRange} ${headerTitle}`;
    },
    [headerTitle, dateRange]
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

  const option = {
    title: {
      text: title,
      left: 'center',
      textStyle: {
        fontFamily: 'Manrope, sans-serif',
      },
    },
    tooltip: {
      textStyle: {
        fontFamily: 'Manrope, sans-serif',
      },
    },
    legend: {
      data: data.map(item => item.name),
      bottom: 0,
      textStyle: {
        fontFamily: 'Manrope, sans-serif',
      },
    },
    radar: {
      indicator: indicator,
      axisName: {
        fontFamily: 'Manrope, sans-serif',
        fontSize: '0.75rem',
        color: isDarkMode ? 'var(--color-surface)' : 'var(--color-neutral-dark)',
      },
      axisLabel: {
        fontFamily: 'Manrope, sans-serif',
        fontSize: '0.7rem',
        color: isDarkMode ? 'var(--color-surface)' : 'var(--color-neutral-dark)',
      },
      splitLine: {
        lineStyle: {
          color: isDarkMode ? 'var(--color-dark-border)' : 'var(--color-primary-border)',
          type: 'dashed',
          opacity: 0.15,
        },
      },
      splitArea: {
        show: true,
        areaStyle: {
          color: isDarkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
        },
      },
    },
    series: [
      {
        name: 'Budget vs spending',
        type: 'radar',
        data: data,
      },
    ],
  };

  // Chart content component
  const chartContent = (
    <div className='w-full h-full' role='img' aria-label='Radar chart'>
      {title && <span className='sr-only'>{title}</span>}
      {isLoading ? (
        <ChartSkeleton height={height} />
      ) : showTableView && currentViewType === 'Table' ? (
        <div className='overflow-x-auto rounded-3xl border border-primary-border dark:border-dark-border'>
          <table className='w-full text-sm'>
            <thead>
              <tr className='border-b border-primary-border dark:border-dark-border'>
                <th className='text-left py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                  Series
                </th>
                {indicator.map(ind => (
                  <th
                    key={ind.name}
                    className='text-right py-2 px-3 text-neutral-dark dark:text-surface font-medium'
                  >
                    {ind.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((series, index) => (
                <tr
                  key={series.name || index}
                  className='border-b border-primary-border dark:border-dark-border hover:bg-gray-50 dark:hover:bg-primary-dark-light'
                >
                  <td className='py-2 px-3 text-neutral-dark dark:text-surface font-medium'>
                    {series.name}
                  </td>
                  {series.value.map((value, valueIndex) => (
                    <td
                      key={valueIndex}
                      className='text-right py-2 px-3 text-neutral-dark dark:text-surface'
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className='w-full h-full relative'>
          {showDownloadButton && !showHeader && (
            <div className='absolute top-2 right-2 z-10'>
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
            </div>
          )}
          <ReactECharts
            ref={chartRef}
            option={option}
            style={{ height: height, width: '100%' }}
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
        title={getDynamicTitle(selectedTimeRange || 'Current')}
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
};

export default RadarChart;
