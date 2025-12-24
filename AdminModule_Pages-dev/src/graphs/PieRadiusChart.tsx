import React, {
    useMemo,
    useCallback,
    useState,
    useRef,
    useEffect,
} from "react";
import ReactECharts from "echarts-for-react";
import { useApp } from "@context/AppContext";
import Holder from "@components/global/Holder";
import ChartSkeleton from "@components/skeletons/ChartSkeleton";
import html2canvas from "html2canvas";

interface PieRadiusChartProps {
    title?: string;
    data?: Array<{ value: number; name: string }>;
    colors?: string[];
    isDarkMode?: boolean;
    width?: string | number;
    height?: string | number;
    autoSize?: boolean;
    ariaLabel?: string;
    description?: string;
    enableAnimation?: boolean;
    showNoDataMessage?: boolean;
    onClick?: (segmentName?: string) => void;
    className?: string;
    isLoading?: boolean;
    enableHover?: boolean;
    showHeader?: boolean;
    headerTitle?: string;
    prependTimeRangeInTitle?: boolean;
    availableTimeRanges?: string[];
    initialTimeRange?: string;
    onTimeRangeChange?: (range: string) => void;
    onDownload?: () => void;
    showDownloadButton?: boolean;
    seriesName?: string;
    tooltipFormatter?: string | ((params: any) => string);
}

const PieRadiusChart: React.FC<PieRadiusChartProps> = React.memo(
  ({
    title = '',
    data = [],
    colors,
    isDarkMode: propIsDarkMode,
    width: propWidth,
    height: propHeight = '400px',
    autoSize = false,
    ariaLabel = 'pie radius chart',
    description,
    enableAnimation = process.env.NODE_ENV === 'production',
    showNoDataMessage = true,
    onClick,
    className,
    isLoading = false,
    enableHover = true,
    showHeader = false,
    headerTitle = 'Chart',
    prependTimeRangeInTitle = true,
    availableTimeRanges = [],
    initialTimeRange = '',
    onTimeRangeChange = () => {},
    showDownloadButton = true,
    seriesName = 'Access From',
    tooltipFormatter,
  }) => {
    const { isDarkMode: contextIsDarkMode } = useApp();
    const isDarkMode = propIsDarkMode ?? contextIsDarkMode;
    const chartRef = useRef<ReactECharts>(null);
    const downloadRef = useRef<HTMLDivElement>(null);
    const [selectedTimeRange, setSelectedTimeRange] = useState(initialTimeRange);
    const height = propHeight ?? '400px';

    // Helper function to get theme colors
    const getAxisColor = useCallback(
      (lightColor: string, darkColor: string) => {
        return isDarkMode ? darkColor : lightColor;
      },
      [isDarkMode]
    );

    // Default colors if not provided
    const defaultColors = useMemo(() => {
      if (colors && colors.length > 0) {
        return colors;
      }
      return [
        '#163B7C', // Primary blue
        '#dc272c', // Danger red
        '#55b56c', // Secondary green
        '#ed8c22', // Warning orange
        '#029447', // Success green
        '#5B21B6', // Purple
        '#059669', // Emerald
        '#DC2626', // Red
        '#EA580C', // Orange
        '#0891B2', // Cyan
      ];
    }, [colors]);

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

            const dataURL = canvas.toDataURL("image/png");
            const link = document.createElement("a");
            link.download = `${headerTitle
              .replace(/\s+/g, "-")
              .toLowerCase()}-${
              selectedTimeRange.toLowerCase() || "chart"
            }.png`;
            link.href = dataURL;
            link.style.display = "none";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          } catch (error) {
            console.error("PNG download failed:", error);
            alert("Download failed. Please try again.");
          }
        }
      },
      [selectedTimeRange, headerTitle, isDarkMode]
    );

    // ECharts option configuration
    const resolvedTooltipFormatter = useMemo(() => {
      if (typeof tooltipFormatter === 'function') {
        return tooltipFormatter;
      }
      if (typeof tooltipFormatter === 'string' && tooltipFormatter.trim().length > 0) {
        return tooltipFormatter;
      }
      return (params: any) => {
        const value = params.value || 0;
        const percentValue = params.percent ?? 0;
        const formattedValue = value.toLocaleString();
        const formattedPercent =
          typeof percentValue === 'number' ? percentValue.toFixed(2) : percentValue;
        const marker =
          params.marker ??
          `<span style="display:inline-block;margin-right:6px;width:10px;height:10px;border-radius:50%;background-color:${params.color};"></span>`;
        return `<span style="display:inline-flex;align-items:center;gap:6px;">${marker}<span>Meters: ${formattedValue} (${formattedPercent}%)</span></span>`;
      };
    }, [tooltipFormatter]);

    // Calculate total value for center label
    const totalValue = useMemo(() => {
      if (!data || data.length === 0) return 0;
      return data.reduce((sum: number, item: any) => {
        return sum + (item && item.value ? Number(item.value) : 0);
      }, 0);
    }, [data]);

    const formattedTotalValue = useMemo(() => {
      return totalValue.toLocaleString();
    }, [totalValue]);

    const updateCenterLabel = useCallback(
      (value: number | null) => {
        const chartInstance = chartRef.current?.getEchartsInstance();
        if (!chartInstance) return;

        const displayValue = value ?? totalValue;
        chartInstance.setOption(
          {
            graphic: [
              {
                id: 'center-value-label',
                style: {
                  text: displayValue.toLocaleString(),
                },
              },
            ],
          },
          false
        );
      },
      [totalValue]
    );

    useEffect(() => {
      updateCenterLabel(null);
    }, [updateCenterLabel]);

    const handleSliceMouseOver = useCallback(
      (params: any) => {
        if (params?.componentType !== 'series') return;
        const numericValue =
          typeof params.value === 'number' ? params.value : Number(params.value) || 0;
        updateCenterLabel(numericValue);
      },
      [updateCenterLabel]
    );

    const handleSliceMouseOut = useCallback(() => {
      updateCenterLabel(null);
    }, [updateCenterLabel]);

    const option = useMemo(
      () => ({
        tooltip: enableHover
          ? {
              trigger: 'item',
              backgroundColor: isDarkMode ? '#1a1a1a' : '#ffffff',
              borderColor: getAxisColor('--color-primary-border', '--color-dark-border'),
              borderWidth: 1,
              borderRadius: 0,
              padding: [12, 16],
              textStyle: {
                fontFamily: 'Manrope, sans-serif',
                fontSize: 14,
                color: isDarkMode ? '#ffffff' : '#1a1a1a',
                lineHeight: 20,
              },
              extraCssText: `border:var(--color-primary-border) !important; background-color: ${isDarkMode ? '#1a1a1a' : '#ffffff'} !important; box-shadow: 0 4px 12px ${isDarkMode ? 'rgba(0, 0, 0, 0.3)' : 'rgba(0, 0, 0, 0.1)'};`,
              formatter: resolvedTooltipFormatter,
            }
          : { show: false },
        legend: {
          show: true,
          top: '5%',
          left: 'center',
          icon: 'circle',
          formatter: function(name: string) {
            // Access data from closure
            const dataArray = data;
            if (!dataArray || dataArray.length === 0) return name;
            
            const dataItem = dataArray.find((item: any) => item && item.name === name);
            if (dataItem && dataItem.value !== undefined) {
              // Calculate total and percentage
              const total = dataArray.reduce((sum: number, item: any) => {
                return sum + (item && item.value ? Number(item.value) : 0);
              }, 0);
              
              const value = Number(dataItem.value);
              const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : '0.0';
              return `${name}: ${value.toLocaleString()} (${percentage}%)`;
            }
            return name;
          },
          textStyle: {
            color: getAxisColor('--color-neutral-darker', '--color-surface'),
            fontFamily: 'Manrope, sans-serif',
            fontSize: 12,
            fontWeight: 'normal',
          },
          itemWidth: 10,
          itemHeight: 10,
          itemGap: 15,
          type: 'scroll',
          orient: 'horizontal',
          selectedMode: false,
        },
        color: defaultColors,
        graphic: [
          {
            id: 'center-value-label',
            type: 'text',
            left: 'center',
            top: 'middle',
            silent: true,
            style: {
              text: formattedTotalValue,
              fontSize: 36,
              fontWeight: 'bold',
              fontFamily: 'Manrope, sans-serif',
              fill: getAxisColor('#0f172a', '#f5f5f5'),
              align: 'center',
              verticalAlign: 'middle',
              lineHeight: 42,
            },
          },
        ],
        series: [
          {
            name: seriesName,
            type: 'pie',
            radius: ['40%', '70%'], // Donut chart - segments stay within center
            center: ['50%', '50%'], // Center the chart
            avoidLabelOverlap: false,
            itemStyle: {
              borderRadius: 0,
              borderColor: '#fff',
              borderWidth: 2,
            },
            label: {
              show: false,
            },
            emphasis: {
              label: {
                show: false,
              },
              itemStyle: {
                shadowBlur: 10,
                shadowOffsetX: 0,
                shadowOffsetY: 0,
                shadowColor: 'rgba(0, 0, 0, 0.5)',
              },
            },
            labelLine: {
              show: false,
            },
            data: data,
          },
        ],
        animation: enableAnimation,
      }),
      [
        data,
        defaultColors,
        isDarkMode,
        enableAnimation,
        getAxisColor,
        enableHover,
        seriesName,
        resolvedTooltipFormatter,
        totalValue,
        formattedTotalValue,
      ]
    );

    // Chart content component
    const chartContent = (
      <div
        ref={!showHeader ? downloadRef : undefined}
        className='w-full'
        role='img'
        aria-label={ariaLabel}
      >
        {title && <span className='sr-only'>{title}</span>}
        {description && <span className='sr-only'>{description}</span>}

        {isLoading ? (
          <ChartSkeleton height={height} />
        ) : data.length === 0 && showNoDataMessage ? (
          <div className='flex items-center justify-center h-full min-h-[200px]'>
            <p className='text-gray-500 dark:text-gray-400'>No data available</p>
          </div>
        ) : (
          <div
            className={`relative w-full rounded-3xl dark:border-dark-border overflow-hidden ${
              autoSize ? 'h-full' : ''
            }`}
            style={{
              width:
                !autoSize && propWidth
                  ? typeof propWidth === 'number'
                    ? `${propWidth}px`
                    : propWidth
                  : undefined,
              height: !autoSize ? (typeof propHeight === 'number' ? `${propHeight}px` : propHeight) : '100%',
            }}
          >
            <ReactECharts
              ref={chartRef}
              option={option}
              className='w-full h-full'
              style={{ height: '100%', width: '100%' }}
              opts={{
                renderer: 'svg',
                height: 'auto',
                width: 'auto',
              }}
              onEvents={{
                click: (params: any) => onClick?.(params.name),
                mouseover: handleSliceMouseOver,
                mouseout: handleSliceMouseOut,
                globalout: handleSliceMouseOut,
                highlight: (params: any) => {
                  // Prevent legend hover from affecting pie chart
                  if (params && params.componentType === 'legend') {
                    if (chartRef.current) {
                      const chartInstance = chartRef.current.getEchartsInstance();
                      // Immediately downplay to prevent highlighting
                      setTimeout(() => {
                        chartInstance.dispatchAction({
                          type: 'downplay',
                          dataIndex: 'all'
                        });
                      }, 0);
                    }
                  }
                },
              }}
              notMerge={true}
              lazyUpdate={true}
            />
          </div>
        )}
      </div>
    );

    if (!showHeader) {
      return chartContent;
    }

    return (
      <div ref={downloadRef} >
        <Holder
          title={getDynamicTitle(selectedTimeRange)}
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

PieRadiusChart.displayName = 'PieRadiusChart';

export default PieRadiusChart;