import React, { useEffect, useState } from "react";
import TimeRangeSelector from "@components/global/TimeRangeSelector";
import LoadingSpinner from "@components/global/LoadingSpinner";
import { formatTableDate } from "@/utils/dateFormat";
import { useColoredSVG } from "@/utils/svgColorInjector";
import VersionManager from "@/utils/VersionController";

interface HolderProps {
  className?: string;
  height?: string | number;
  title: string;
  loading?: boolean;
  hasDownload?: boolean;
  handleDownload?: () => void;
  onDownload?: (format: "png" | "excel") => void;
  children?: React.ReactNode;
  contentPadding?: string;
  // Legacy props for backward compatibility
  DateRange?: string;
  availableTimeRanges?: string[];
  selectedTimeRange?: string;
  handleTimeRangeChange?: (range: string) => void;
  // View toggle functionality props
  showViewToggle?: boolean;
  viewToggleOptions?: string[];
  selectedViewType?: string;
  onViewTypeChange?: (viewType: string) => void;
  autoDateFormat?: boolean; // new prop for automatic date formatting
  version?: string;
}

const Holder: React.FC<HolderProps> = ({
  className,
  height,
  title,
  loading = false,
  hasDownload = false,
  handleDownload,
  onDownload,
  children,
  contentPadding = "p-4",
  DateRange,
  availableTimeRanges = [],
  selectedTimeRange,
  handleTimeRangeChange,
  showViewToggle = false,
  // viewToggleOptions = ["Graph", "Table"],
  selectedViewType = "Graph",
  onViewTypeChange,
  autoDateFormat = false,
  version: versionProp,
}) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "holder-component";
    const versionManager = VersionManager.getInstance();

    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  // Dark mode detection
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    // Check for dark mode class on document element
    const checkDarkMode = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'));
    };

    // Initial check
    checkDarkMode();

    // Watch for changes
    const observer = new MutationObserver(checkDarkMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    return () => observer.disconnect();
  }, []);

  // Icon colors based on dark mode - default gray, active blue
  const defaultIconColors = isDarkMode
    ? { fill: "#ffffff", stroke: "#ffffff" }
    : { fill: "#262626", stroke: "#262626" };

  const activeIconColors = isDarkMode
    ? { fill: "#ffffff", stroke: "#ffffff" }
    : { fill: "#163b7c", stroke: "#163b7c" };

  // Colored SVG hooks for each icon - using dynamic colors based on selection
  const { coloredSVG: graphIcon, isLoading: graphIconLoading } = useColoredSVG(
    "icons/graph-bar.svg",
    selectedViewType === "Graph" ? activeIconColors : defaultIconColors
  );
  const { coloredSVG: tableIcon, isLoading: tableIconLoading } = useColoredSVG(
    "icons/table.svg",
    selectedViewType === "Table" ? activeIconColors : defaultIconColors
  );
  const { coloredSVG: downloadIcon, isLoading: downloadIconLoading } = useColoredSVG(
    "icons/download-icon.svg",
    defaultIconColors
  );
  const { coloredSVG: pngIcon, isLoading: pngIconLoading } = useColoredSVG(
    "icons/png.svg",
    defaultIconColors
  );
  const { coloredSVG: excelIcon, isLoading: excelIconLoading } = useColoredSVG(
    "icons/excel-file.svg",
    defaultIconColors
  );
  // Handle download button click (for legacy handleDownload support)
  const handleDownloadClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (handleDownload && !onDownload) {
      handleDownload();
    }
  };

  // Handle download format selection
  const handleDownloadFormat = (format: 'png' | 'excel') => {
    if (onDownload) {
      onDownload(format);
    }
  };

  // Handle view type change
  const handleViewTypeChange = (viewType: string) => {
    if (onViewTypeChange) {
      onViewTypeChange(viewType);
    }
  };

  return (
    <div
      className={`w-full max-w-full transition-[height,opacity,transform] bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl font-manrope overflow-hidden ${className || ""}`}
      style={{ height }}
    >
      <div className="flex justify-between items-center dark:bg-primary-dark-light bg-primary-lightest p-5 border-b border-b-primary-border dark:border-dark-border overflow-visible">
        <h3 className="m-0 text-base font-normal text-main dark:text-white flex items-center gap-1">
          {title}
          {DateRange && (
            <span className="text-subinfo font-normal text-sm dark:text-subinfo">
              {autoDateFormat ? formatTableDate(DateRange) : DateRange}
            </span>
          )}
        </h3>

        <div className='flex items-center gap-2 flex-row'>
          {availableTimeRanges.length > 0 && selectedTimeRange && handleTimeRangeChange && (
            <TimeRangeSelector
              availableTimeRanges={availableTimeRanges}
              selectedTimeRange={selectedTimeRange}
              handleTimeRangeChange={handleTimeRangeChange}
            />
          )}

          {/* Individual View Buttons */}
          {showViewToggle && onViewTypeChange && (
            <>
              {/* Graph View Button */}
              <button
                onClick={() => handleViewTypeChange("Graph")}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all duration-300 border ${
                  selectedViewType === "Graph"
                    ? "bg-white dark:bg-primary-dark border-primary-border dark:border-dark-border"
                    : "bg-transparent border-transparent hover:bg-white/50 dark:hover:bg-primary-dark/50"
                }`}
                title="Graph View"
              >
                {graphIcon && !graphIconLoading ? (
                  <img
                    src={graphIcon}
                    alt="Graph View"
                    className="w-4 h-4"
                  />
                ) : (
                  <div className="w-4 h-4 bg-gray-300 dark:bg-gray-600 rounded animate-pulse" />
                )}
              </button>

              {/* Table View Button */}
              <button
                onClick={() => handleViewTypeChange("Table")}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all duration-300 border ${
                  selectedViewType === "Table"
                    ? "bg-white dark:bg-primary-dark border-primary-border dark:border-dark-border"
                    : "bg-transparent border-transparent hover:bg-white/50 dark:hover:bg-primary-dark/50"
                }`}
                title="Table View"
              >
                {tableIcon && !tableIconLoading ? (
                  <img
                    src={tableIcon}
                    alt="Table View"
                    className="w-4 h-4"
                  />
                ) : (
                  <div className="w-4 h-4 bg-gray-300 dark:bg-gray-600 rounded animate-pulse" />
                )}
              </button>
            </>
          )}

          {/* Download Button with Dropdown */}
          {hasDownload && (onDownload || handleDownload) && (
            <div className="relative group">
              <button
                onClick={handleDownloadClick}
                className="w-8 h-8 rounded-full bg-transparent group-hover:bg-white dark:group-hover:bg-primary-dark flex justify-center items-center cursor-pointer transition-all duration-300 border border-transparent group-hover:border-primary-border dark:group-hover:border-dark-border"
                title="Download"
              >
                {downloadIcon && !downloadIconLoading ? (
                  <img
                    src={downloadIcon}
                    alt="Download"
                    className="w-4 h-4 transition-all duration-300"
                  />
                ) : (
                  <div className="w-4 h-4 bg-gray-300 dark:bg-gray-600 rounded animate-pulse" />
                )}
              </button>

              {/* Download Dropdown */}
              <div className="absolute top-full right-0 mt-2 bg-white dark:bg-primary-dark rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-20 min-w-[140px]">
                <div className="py-1">
                  <button
                    className="w-full text-left px-4 py-2 text-sm text-neutral-dark dark:text-surface hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors flex items-center gap-2"
                    onClick={() => handleDownloadFormat("png")}
                  >
                    {pngIcon && !pngIconLoading ? (
                      <img
                        alt="PNG"
                        src={pngIcon}
                        className="w-4 h-4"
                      />
                    ) : (
                      <div className="w-4 h-4 bg-gray-300 dark:bg-gray-600 rounded animate-pulse" />
                    )}
                    PNG
                  </button>
                  <button
                    className="w-full text-left px-4 py-2 text-sm text-neutral-dark dark:text-surface hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors flex items-center gap-2"
                    onClick={() => handleDownloadFormat("excel")}
                  >
                    {excelIcon && !excelIconLoading ? (
                      <img
                        alt="Excel"
                        src={excelIcon}
                        className="w-4 h-4"
                      />
                    ) : (
                      <div className="w-4 h-4 bg-gray-300 dark:bg-gray-600 rounded animate-pulse" />
                    )}
                    Excel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={`${contentPadding} h-full min-w-0 max-w-full overflow-x-hidden`}>
        {loading ? <LoadingSpinner /> : children}
      </div>
    </div>
  );
};

export default Holder;
