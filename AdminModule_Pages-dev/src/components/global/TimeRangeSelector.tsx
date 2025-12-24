import React, { useRef, useEffect, useState } from "react";
import { formatTableDate } from "@/utils/dateFormat";

interface TimeRangeSelectorProps {
  availableTimeRanges: string[];
  selectedTimeRange: string;
  handleTimeRangeChange: (range: string) => void;
  timeRangeLabels?: Record<string, string>;
  autoDateFormat?: boolean;
  className?: string;
}

const TimeRangeSelector: React.FC<TimeRangeSelectorProps> = ({
  availableTimeRanges,
  selectedTimeRange,
  handleTimeRangeChange,
  timeRangeLabels = {},
  autoDateFormat = false,
  className = '',
}) => {
  const [dimensions, setDimensions] = useState<{ width: number; left: number }>({
    width: 0,
    left: 0,
  });

  const selectedRef = useRef<HTMLSpanElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateDimensions = () => {
    if (selectedRef.current && containerRef.current) {
      const selectedElement = selectedRef.current;
      setDimensions({
        width: selectedElement.offsetWidth,
        left: selectedElement.offsetLeft,
      });
    }
  };

  useEffect(() => {
    updateDimensions();
    const resizeObserver = new ResizeObserver(() => updateDimensions());
    if (containerRef.current) resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, [selectedTimeRange]);

  if (!availableTimeRanges || availableTimeRanges.length === 0) return null;

  const getDisplayLabel = (range: string): string => {
    const label = timeRangeLabels[range] || range;
    return autoDateFormat ? formatTableDate(label) : label;
  };

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className={`inline-flex relative bg-white dark:bg-primary-dark rounded-full p-1 ${className}`}
    >
      {/* Animated background for active item */}
      <div
        className="absolute rounded-full transition-all duration-300 ease-in-out bg-primary dark:bg-blue-500 shadow-md"
        style={{
          width: `${dimensions.width}px`,
          height: "calc(100% - 8px)",
          transform: `translateX(${dimensions.left - 4}px)`,
          margin: "4px",
          top: 0,
          left: 0,
          opacity: dimensions.width > 0 ? 1 : 0,
        }}
      />

      {availableTimeRanges.map((range) => {
        const isActive = selectedTimeRange === range;
        return (
          <span
            ref={isActive ? selectedRef : null}
            key={range}
            onClick={(e) => {
              e.stopPropagation();
              handleTimeRangeChange(range);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onFocus={(e) => e.stopPropagation()}
            className={`relative z-10 px-4 py-1.5 text-sm font-medium rounded-full cursor-pointer select-none transition-all duration-300 
              ${
                isActive
                  ? "text-white"
                  : "text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white"
              }`}
          >
            {getDisplayLabel(range)}
          </span>
        );
      })}
    </div>
  );
};

export default TimeRangeSelector;
