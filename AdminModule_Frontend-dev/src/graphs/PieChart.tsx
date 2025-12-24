import React, {
    useMemo,
    useCallback,
    useState,
    useEffect,
    useRef,
} from "react";
import ReactECharts from "echarts-for-react";
import { useApp } from "@context/AppContext";
import Holder from "@components/global/Holder";
import ChartSkeleton from "@components/skeletons/ChartSkeleton";
import Table from "@components/global/Table";
import type { TableData, Column } from "@components/global/Table";
import { exportChartData, exportMeterStatusData } from "@utils/excelExport";
import html2canvas from "html2canvas";

interface PieChartProps {
    title?: string;
    data?: Array<{ value: number; name: string; unit?: string; meterNumbers?: string[] }>;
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
    showViewToggle?: boolean;
    viewToggleOptions?: string[];
    initialViewType?: string;
    onViewTypeChange?: (viewType: string) => void;
    showTableView?: boolean;
    showStatsSection?: boolean;
    showStatsLabels?: boolean;
    valueUnit?: string;
    valueUnit1?: string;
    valueUnit2?: string;
    showPlural?: boolean;
    Avg?: boolean;
    useDynamicColors?: boolean;
    colorPalette?: "brand" | "status" | "custom";
    customLabels?: {
        communicating?: string;
        nonCommunicating?: string;
        [key: string]: string | undefined;
    };
    showAverageLabel?: boolean;
    averageLabelText?: string;
    tooltipFormatter?: string;
    tooltipTitle?: string;
    showTopColorLabels?: boolean;
    donutChart?: boolean;
    enableStrictMemoization?: boolean; // Only for Device Maintenance module to prevent flickering
    holderClassName?: string;
    holderContentPadding?: string;
    chartContainerClassName?: string;
}

function PieChartComponent({
    title = '',
    data = [
      { value: 1048, name: 'Search Engine' },
      { value: 735, name: 'Direct' },
      { value: 580, name: 'Email' },
      { value: 484, name: 'Union Ads' },
      { value: 300, name: 'Video Ads' },
    ],
    colors,
    isDarkMode: propIsDarkMode,
    width: propWidth,
    height: propHeight = '400px',
    autoSize = false,
    ariaLabel = 'pie chart',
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
    showViewToggle = false,
    viewToggleOptions = ['Graph', 'Table'],
    initialViewType = 'Graph',
    onViewTypeChange = () => {},
    showTableView = false,
    showStatsSection = false,
    showStatsLabels = true,
    valueUnit = '',
    valueUnit1 = '',
    valueUnit2 = '',
    showPlural = false,
    Avg = false,
    useDynamicColors = true,
    colorPalette = 'brand',
    customLabels = {},
    showAverageLabel = false,
    averageLabelText = 'Average',
    tooltipFormatter = '{b}: {c} ({d}%)',
    tooltipTitle,
    showTopColorLabels = false,
    donutChart = false,
    enableStrictMemoization = false, // Only for Device Maintenance module
    holderClassName,
    holderContentPadding = 'px-4 py-4',
    chartContainerClassName = '',
  }: PieChartProps) {
    const { isDarkMode: contextIsDarkMode } = useApp();
    const isDarkMode = propIsDarkMode ?? contextIsDarkMode;
    const [, forceUpdate] = useState({});
    const chartRef = useRef<ReactECharts>(null);
    const downloadRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({
      width: typeof propWidth === 'number' ? propWidth : 400,
      height: typeof propHeight === 'number' ? propHeight : 400,
    });
    const width = propWidth ?? (autoSize ? dimensions.width : undefined);
    const height = propHeight ?? (autoSize ? dimensions.height : '400px');
    const containerWidth = typeof width === 'number' ? width : autoSize ? dimensions.width : 400;
    const containerHeight =
      typeof height === 'number'
        ? height
        : typeof height === 'string' && height.includes('px')
          ? parseInt(height)
          : autoSize
            ? dimensions.height
            : 400;
    const minDimension = Math.min(containerWidth, containerHeight);
    const baseFontSize = Math.max(10, Math.min(14, minDimension / 30));
    const titleFontSize = Math.max(14, Math.min(18, minDimension / 25));
    const labelFontSize = Math.max(10, Math.min(12, minDimension / 35));
    const pieRadius = donutChart 
      ? ['40%', '75%'] 
      : (showStatsSection ? '45%' : '55%');
    const pieCenter = showStatsSection ? ['35%', '50%'] : ['50%', '50%'];
    const [selectedTimeRange, setSelectedTimeRange] = useState(initialTimeRange);
    const [currentViewType, setCurrentViewType] = useState(initialViewType);
    useEffect(() => {
      if (!autoSize || !containerRef.current) return;

      const updateDimensions = () => {
        if (containerRef.current) {
          const { offsetWidth, offsetHeight } = containerRef.current;
          setDimensions({
            width: offsetWidth || 400,
            height: offsetHeight || 400,
          });
        }
      };

      // Initial measurement
      updateDimensions();

      const resizeObserver = new ResizeObserver(updateDimensions);
      resizeObserver.observe(containerRef.current);

      return () => {
        resizeObserver.disconnect();
      };
    }, [autoSize]);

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

    // Sync internal state with external prop changes
    useEffect(() => {
      setSelectedTimeRange(initialTimeRange);
    }, [initialTimeRange]);

    const getAxisColor = useCallback(
      (lightVar: string, darkVar: string) => {
        const lightColor = lightVar ? `var(${lightVar})` : '#ffffff';
        const darkColor = darkVar ? `var(${darkVar})` : '#1a1a1a';
        return isDarkMode ? darkColor : lightColor;
      },
      [isDarkMode]
    );

    // Enhanced color palette system
    const getColorPalette = useCallback((palette: string, dataLength: number) => {
      const brandColors = [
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
        '#7C3AED', // Violet
        '#DB2777', // Pink
        '#059669', // Teal
        '#CA8A04', // Yellow
        '#DC2626', // Rose
      ];

      const statusColors = [
        '#55b56c', // Success/Communicating
        '#dc272c', // Error/Non-Communicating
        '#ed8c22', // Warning
        '#163B7C', // Info
        '#029447', // Positive
        '#5B21B6', // Secondary
      ];

      const customColors = [
        '#163B7C',
        '#55b56c',
        '#dc272c',
        '#ed8c22',
        '#029447',
        '#5B21B6',
        '#059669',
        '#DC2626',
        '#EA580C',
        '#0891B2',
        '#7C3AED',
        '#DB2777',
        '#CA8A04',
        '#DC2626',
        '#059669',
      ];

      let selectedPalette = brandColors;
      if (palette === 'status') selectedPalette = statusColors;
      if (palette === 'custom') selectedPalette = customColors;

      // Return colors based on data length, cycling through palette if needed
      return Array.from(
        { length: dataLength },
        (_, index) => selectedPalette[index % selectedPalette.length]
      );
    }, []);

    // Generate dynamic colors based on data length and palette
    const dynamicColors = useMemo(() => {
      if (colors && colors.length > 0) {
        // Use provided colors, cycling if needed
        return Array.from({ length: data.length }, (_, index) => colors[index % colors.length]);
      }

      if (useDynamicColors) {
        return getColorPalette(colorPalette, data.length);
      }

      // Fallback to default colors (blue and red)
      return ['#163B7C', '#dc272c'];
    }, [colors, data.length, useDynamicColors, colorPalette, getColorPalette]);

    const defaultColors = dynamicColors;

    // Apply custom labels to data
    const processedData = useMemo(() => {
      return data.map((item) => {
        const customLabel =
          customLabels[item.name.toLowerCase()] || customLabels[item.name] || item.name;
        return {
          ...item,
          name: customLabel,
        };
      });
    }, [data, customLabels]);

    // Calculate average if needed
    const averageValue = useMemo(() => {
      if ((!showAverageLabel && !Avg) || data.length === 0) return null;
      const total = data.reduce((sum, d) => sum + d.value, 0);
      return total / data.length;
    }, [data, showAverageLabel, Avg]);

    // Helper function to get dynamic title based on selected time range
    const getDynamicTitle = useCallback(
      (timeRange: string) => {
        if (!prependTimeRangeInTitle) {
          // Don't prepend time range, just return title
          return headerTitle;
        }

        // Check if the title already contains the time range to avoid duplication
        const titleLower = headerTitle.toLowerCase();
        const timeRangeLower = timeRange.toLowerCase();

        if (titleLower.includes(timeRangeLower)) {
          // Title already contains the time range
          return headerTitle;
        } else {
          // Title doesn't contain time range, prepend it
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
        if (format === 'png' && downloadRef.current) {
          try {
            // Use html2canvas for PNG download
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
                } else if (format === "excel") {
                    // Check if this is meter status data with meterNumbers
                    console.log("🔍 [PieChart] Excel download requested, checking data:", data);
                    const hasMeterNumbers = data.some(item => item.meterNumbers && item.meterNumbers.length > 0);
                    console.log("🔍 [PieChart] Has meter numbers:", hasMeterNumbers);
                    
                    if (hasMeterNumbers) {
                        // Use custom meter status export directly
                        console.log("🔍 [PieChart] Using meter status export for data with meterNumbers");
                        try {
                            const fileName = `${headerTitle
                                .replace(/\s+/g, "-")
                                .toLowerCase()}-${
                                selectedTimeRange.toLowerCase() || "meter-status"
                            }`;
                            exportMeterStatusData(data, fileName);
                        } catch (error) {
                            console.error("Meter status export failed:", error);
                            alert("Meter status export failed. Please try again.");
                        }
                    } else {
                        // Use standard chart export
                        try {
                            const fileName = `${headerTitle
                                .replace(/\s+/g, "-")
                                .toLowerCase()}-${
                                selectedTimeRange.toLowerCase() || "chart"
                            }`;
                            const xAxisData = data.map((item) => item.name);
                            const seriesData = [
                                {
                                    name: "Value",
                                    data: data.map((item) => item.value),
                                },
                            ];
                            exportChartData(xAxisData, seriesData, fileName);
                        } catch (error) {
                            console.error("Excel download failed:", error);
                            alert("Excel download failed. Please try again.");
                        }
                    }
                }
            },
            [selectedTimeRange, headerTitle, data, isDarkMode]
        );

    const option = useMemo(
      () => ({
        title: {
          text: title,
          left: 'center',
          textStyle: {
            color: getAxisColor('--color-neutral-darker', '--color-surface'),
            fontSize: titleFontSize,
            fontWeight: 600,
            fontFamily: 'Manrope, sans-serif',
          },
        },
        tooltip: enableHover
          ? {
              trigger: 'item',
              backgroundColor: getAxisColor('--color-surface', '--color-primary-dark'),
              borderColor: getAxisColor('--color-primary-border', '--color-dark-border'),
              borderWidth: 1,
              borderRadius: 8,
              padding: [12, 16],
              textStyle: {
                fontFamily: 'Manrope, sans-serif',
                fontSize: baseFontSize,
                color: getAxisColor('--color-neutral-darker', '--color-surface'),
              },
              extraCssText: 'box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);',
              formatter: tooltipFormatter,
            }
          : { show: false },
        legend: { show: false },
        color: defaultColors,
        series: [
          {
            name: tooltipTitle,
            type: 'pie',
            radius: pieRadius,
            center: pieCenter,
            data: processedData,
            label: {
              show: true,
              fontSize: labelFontSize,
              fontFamily: 'Manrope, sans-serif',
              formatter: donutChart 
                ? (params: any) => {
                    // For donut charts, format as "Name: X%"
                    const percent = params.percent ? params.percent.toFixed(0) : '0';
                    return `${params.name}: ${percent}%`;
                  }
                : '{b}: {d}%',
              position: 'outside',
              distanceToLabelLine: 5,
              backgroundColor: donutChart ? 'transparent' : 'rgba(255, 255, 255, 0.8)',
              borderRadius: 4,
              padding: donutChart ? [2, 4] : [4, 8],
              // For donut charts, use callback to match segment color
              // For regular pie charts, use default color
              color: donutChart 
                ? (params: any) => params.color // Match segment color dynamically
                : getAxisColor('--color-neutral-darker', '--color-surface'),
            },
            labelLine: {
              show: true,
              length: donutChart ? 20 : 15,
              length2: donutChart ? 15 : 10,
              lineStyle: {
                color: donutChart 
                  ? undefined // ECharts will use segment color automatically for label lines
                  : getAxisColor('--color-neutral-light', '--color-dark-border'),
                width: 1,
              },
            },
            itemStyle: {
              borderRadius: 4,
              borderColor: getAxisColor('--color-surface', '--color-primary-dark'),
              borderWidth: 2,
              opacity: 1,
            },
            emphasis: enableHover
              ? {
                  itemStyle: {
                    shadowBlur: 4,
                    shadowOffsetX: 0,
                    shadowOffsetY: 0,
                    shadowColor: isDarkMode ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)',
                    scale: true,
                    scaleSize: 1.02,
                  },
                  label: {
                    show: true,
                    fontSize: 13,
                    fontWeight: '600',
                    fontFamily: 'Manrope, sans-serif',
                    backgroundColor: 'rgba(255, 255, 255, 0.9)',
                    color: getAxisColor('--color-neutral-darker', '--color-surface'),
                  },
                  labelLine: {
                    lineStyle: {
                      width: 2,
                      color: getAxisColor('--color-neutral-darker', '--color-surface'),
                    },
                  },
                }
              : {
                  itemStyle: {
                    scale: false,
                    shadowBlur: 0,
                    shadowOffsetX: 0,
                    shadowOffsetY: 0,
                  },
                  label: { show: true },
                },
          },
        ],
        animation: enableAnimation,
      }),
      [
        title,
        processedData,
        defaultColors,
        isDarkMode,
        enableAnimation,
        getAxisColor,
        enableHover,
        titleFontSize,
        baseFontSize,
        labelFontSize,
        pieRadius,
        pieCenter,
        tooltipFormatter,
        tooltipTitle,
        donutChart,
      ]
    );

    // Prepare table data and columns for Table component
    const tableData = useMemo((): TableData[] => {
      return processedData.map((item, index) => {
        const total = processedData.reduce((sum, d) => sum + d.value, 0);
        const percentage = ((item.value / total) * 100).toFixed(1);

        return {
          sNo: index + 1,
          name: item.name,
          value: item.value,
          percentage: `${percentage}%`,
          unit: item.unit || valueUnit || '',
        };
      });
    }, [processedData, valueUnit]);

    const tableColumns = useMemo((): Column[] => {
      return [
        { key: 'sNo', label: 'S.No' },
        { key: 'name', label: 'Category' },
        {
          key: 'value',
          label: 'Value',
          render: value => (
            <span className='text-right block'>
              {value}
              {tableData.find(row => row.value === value)?.unit
                ? ` ${tableData.find(row => row.value === value)?.unit}`
                : ''}
            </span>
          ),
        },
        {
          key: 'percentage',
          label: 'Percentage',
          render: value => <span className='text-right block'>{value}</span>,
        },
      ];
    }, [tableData]);

    // Chart content component
    const chartContent = (
      <div
        ref={autoSize ? containerRef : !showHeader ? downloadRef : undefined}
        className={autoSize ? 'w-full h-full' : 'w-full'}
        role='img'
        aria-label={ariaLabel}
      >
        <div ref={!autoSize ? undefined : !showHeader ? downloadRef : undefined} className='w-full'>
          {title && <span className='sr-only'>{title}</span>}
          {description && <span className='sr-only'>{description}</span>}

          {/* Top Color Labels */}
          {showTopColorLabels && processedData.length > 0 && (
            <div className='flex flex-wrap items-center justify-center gap-4 mb-4 px-4'>
              {processedData.map((item, index) => (
                <div
                  key={index}
                  className='flex items-center gap-2'
                  onClick={() => onClick?.(item.name)}
                  style={{
                    cursor: onClick ? 'pointer' : 'default',
                  }}
                >
                  <div
                    className='w-3 h-3 rounded-full flex-shrink-0'
                    style={{
                      backgroundColor: defaultColors[index % defaultColors.length],
                    }}
                  />
                  <span className='text-sm font-medium text-neutral-darker dark:text-surface whitespace-nowrap'>
                    {item.name}
                  </span>
                </div>
              ))}
            </div>
          )}
          {isLoading ? (
            <ChartSkeleton height={height} />
          ) : showTableView && currentViewType === 'Table' ? (
            <Table
              data={tableData}
              columns={tableColumns}
              onRowClick={
                onClick
                  ? row => {
                      onClick(String(row.name));
                    }
                  : undefined
              }
              sortable={true}
              searchable={true}
              pagination={true}
              showActions={false}
              emptyMessage='No data available'
              className='!border-none !rounded-none !bg-transparent'
            />
          ) : (
            <div
              className={`relative w-full rounded-3xl overflow-hidden ${
                autoSize ? 'h-full' : ''
              } ${chartContainerClassName}`}
              style={{
                width:
                  !autoSize && width
                    ? typeof width === 'number'
                      ? `${width}px`
                      : width
                    : undefined,
                height: !autoSize ? (typeof height === 'number' ? `${height}px` : height) : '100%',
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
                }}
                notMerge={!enableStrictMemoization}
                lazyUpdate={enableStrictMemoization}
              />

              {showStatsSection && (
                <div className='absolute top-4 right-4 w-fit z-10'>
                  <div className='bg-primary-lightest dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg p-4 shadow-lg'>
                    {processedData.map((item, index) => {
                      const totalValue = processedData.reduce((sum, d) => sum + d.value, 0);
                      return (
                        <div
                          key={index}
                          className='flex items-center justify-between py-2 gap-4'
                          onClick={() => onClick?.(item.name)}
                          style={{
                            cursor: onClick ? 'pointer' : 'default',
                          }}
                        >
                          <div className='flex items-center gap-3'>
                            <div
                              className='w-3 h-3 rounded-full flex-shrink-0'
                              style={{
                                backgroundColor: defaultColors[index % defaultColors.length],
                              }}
                            />
                            <div className='flex flex-col'>
                              {showStatsLabels && (
                                <span className='text-xs text-neutral-dark dark:text-neutral-light'>
                                  {item.name}
                                </span>
                              )}
                              <span className='text-sm font-semibold flex gap-1 items-center text-neutral-darker dark:text-surface'>
                                {item.value}
                                <span className='text-xs font-normal'>
                                  {item.unit ||
                                    (index === 0
                                      ? valueUnit1
                                      : index === 1
                                        ? valueUnit2
                                        : valueUnit)}
                                  {showPlural && item.value > 1 ? '' : ''}
                                </span>
                              </span>
                            </div>
                          </div>
                          <span className='text-sm font-medium text-neutral-darker dark:text-surface'>
                            {((item.value / totalValue) * 100).toFixed(1)}%
                          </span>
                        </div>
                      );
                    })}

                    {/* Average Label */}
                    {showAverageLabel && averageValue !== null && (
                      <div className='border-t border-primary-border dark:border-dark-border pt-2 mt-2'>
                        <div className='flex items-center justify-between'>
                          <span className='text-sm font-semibold text-primary dark:text-primary-light'>
                            {averageLabelText}:
                          </span>
                          <span className='text-sm font-medium text-neutral-darker dark:text-surface'>
                            {averageValue.toFixed(1)}
                            {valueUnit && ` ${valueUnit}`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Avg prop - Simple average display */}
                    {Avg && averageValue !== null && (
                      <div className='border-t border-primary-border dark:border-dark-border pt-2 mt-2'>
                        <div className='flex items-center justify-between'>
                          <span className='text-sm font-semibold text-primary dark:text-primary-light'>
                            Avg:
                          </span>
                          <span className='text-sm font-medium text-neutral-darker dark:text-surface'>
                            {averageValue.toFixed(1)}
                            {valueUnit && ` ${valueUnit}`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );

    // No data content
    const noDataContent = (
      <div
        className='w-full flex items-center justify-center rounded-lg'
        style={{
          backgroundColor: getAxisColor('', ''),
          height: typeof height === 'number' ? `${height}px` : height,
          minHeight: typeof height === 'number' ? `${height}px` : height,
        }}
        role='img'
        aria-label={ariaLabel}
      >
        <div className='text-center'>
          <p className='text-secondary dark:text-surface text-sm'>No data available</p>
        </div>
      </div>
    );

    // If no data and showing no data message
    if (showNoDataMessage && (!data || data.length === 0)) {
      if (!showHeader) {
        return noDataContent;
      }

      // Wrap in Holder if showHeader is true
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
            contentPadding={holderContentPadding}
            className={holderClassName || className}
          >
            {noDataContent}
          </Holder>
        </div>
      );
    }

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
          contentPadding={holderContentPadding}
          className={holderClassName || `${className || ''} w-full max-w-full transition-[height,opacity,transform] bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-t-3xl font-manrope overflow-hidden`} //  !border-0 [&>div:first-child]:!border-b-0 [&>div:first-child]:border-b-transparent
        >
          {chartContent}
        </Holder>
      </div>
    );
}

PieChartComponent.displayName = 'PieChart';

// Helper function to deep compare data arrays
const deepCompareData = (prev: PieChartProps['data'], next: PieChartProps['data']): boolean => {
  if (prev === next) return true;
  if (!prev || !next) return false;
  if (prev.length !== next.length) return false;
  
  for (let i = 0; i < prev.length; i++) {
    if (
      prev[i].name !== next[i].name ||
      prev[i].value !== next[i].value ||
      prev[i].unit !== next[i].unit
    ) {
      return false;
    }
  }
  
  return true;
};

// Custom comparison function to prevent unnecessary re-renders (only for Device Maintenance)
const PieChart = React.memo(PieChartComponent, (prevProps: PieChartProps, nextProps: PieChartProps) => {
  // Only apply strict memoization if enableStrictMemoization is true (Device Maintenance module)
  if (prevProps.enableStrictMemoization && nextProps.enableStrictMemoization) {
    // Deep compare data array to handle cases where reference changes but content is same
    const dataEqual = deepCompareData(prevProps.data, nextProps.data);
    
    // Compare other critical props
    const otherPropsEqual = (
      prevProps.isLoading === nextProps.isLoading &&
      prevProps.height === nextProps.height &&
      prevProps.headerTitle === nextProps.headerTitle &&
      JSON.stringify(prevProps.availableTimeRanges) === JSON.stringify(nextProps.availableTimeRanges) &&
      prevProps.initialTimeRange === nextProps.initialTimeRange &&
      prevProps.donutChart === nextProps.donutChart &&
      prevProps.tooltipFormatter === nextProps.tooltipFormatter &&
      prevProps.useDynamicColors === nextProps.useDynamicColors &&
      prevProps.colorPalette === nextProps.colorPalette &&
      prevProps.enableAnimation === nextProps.enableAnimation
    );
    
    // Return true if props are equal (don't re-render), false if different (re-render)
    return dataEqual && otherPropsEqual;
  }
  
  // For other modules, perform shallow comparison (default React.memo behavior)
  // Check if all props are equal using shallow comparison
  const keys = Object.keys(prevProps) as Array<keyof PieChartProps>;
  return keys.every(key => prevProps[key] === nextProps[key]);
});

export default PieChart;
