import React from "react";
import { PageInformationSkeleton } from "../skeletons";
import { formatTableDate } from "@/utils/dateFormat";

type LayoutType = 'row' | 'column' | 'grid';

interface PageInformationItem {
    title: string;
    value: string | number;
    span?: { col?: number; row?: number };
    align?: "start" | "center" | "end" | "between";
    gap?: string;
    statusIndicator?: boolean;
    statusType?: "ACTIVE" | "INACTIVE";
    statusColor?: "red" | "green";
    progressBar?: boolean;
    progressValue?: number;
    progressColor?: string;
    currentValue?: number;
    maxValue?: number;
    onClick?: () => void;
    clickable?: boolean;
    className?: string;
    valueIcon?: string;
    valueIconPosition?: "left" | "right";
    valueIconClassName?: string;
    valueClassName?: string;
    autoDateFormat?: boolean; // new prop for automatic date formatting
}

interface PageInformationRow {
  layout: LayoutType;
  className?: string;
  span?: { col?: number; row?: number };
  items: PageInformationItem[];
  gap?: string;
}

interface PageInformationProps {
    // Simple mode - single title/value
    title?: string;
    value?: string | number;
    layout?: "row" | "column";
    align?: "start" | "center" | "end" | "between";
    gap?: string;
    onClick?: () => void;
    clickable?: boolean;
    itemClassName?: string;
    isSectionHeader?: boolean;
    className?: string;
    rows?: PageInformationRow[];
    gridColumns?: number;
    wrapperClassName?: string;
    style?: React.CSSProperties;
    loading?: boolean;
    skeletonColor?: string;
    autoDateFormat?: boolean; // new prop for automatic date formatting
}

const getLayoutClass = (layout: LayoutType, gap?: string) => {
  const baseClass =
    layout === 'row' ? 'flex flex-row' : layout === 'column' ? 'flex flex-col' : 'grid';
  return `${baseClass} ${gap || ''}`;
};

const getAlignClass = (align?: 'start' | 'center' | 'end' | 'between') => {
  switch (align) {
    case 'start':
      return 'items-start';
    case 'center':
      return 'items-center';
    case 'end':
      return 'items-end';
    case 'between':
      return 'justify-between';
    default:
      return 'items-start';
  }
};

const getSpanClasses = (span?: { col?: number; row?: number }) => {
  if (!span) return '';
  const classes = [];
  if (span.col) classes.push(`col-span-${span.col}`);
  if (span.row) classes.push(`row-span-${span.row}`);
  return classes.join(' ');
};

const getStatusIndicatorClass = (
  statusType?: 'ACTIVE' | 'INACTIVE',
  statusColor?: 'red' | 'green'
) => {
  if (statusColor === 'red') {
    return 'w-2 h-2 bg-danger rounded-full animate-pulse';
  }
  if (statusColor === 'green') {
    return 'w-2 h-2 bg-secondary rounded-full animate-pulse';
  }
  if (statusType === 'ACTIVE') {
    return 'w-2 h-2 bg-secondary rounded-full animate-pulse';
  }
  if (statusType === 'INACTIVE') {
    return 'w-2 h-2 bg-danger rounded-full animate-pulse';
  }

  return 'w-2 h-2 bg-positive rounded-full animate-pulse';
};

const PageInformation: React.FC<PageInformationProps> = ({
    // Simple mode props
    title,
    value,
    layout = "column",
    align = "start",
    gap = "gap-1",
    onClick,
    clickable,
    itemClassName,
    isSectionHeader,
    className,
    rows,
    gridColumns,
    wrapperClassName = "",
    style = {},
    loading = false,
    skeletonColor,
    autoDateFormat = false,
}) => {
  // Show skeleton when loading
  if (loading) {
    // Grid mode skeleton - show multiple skeletons based on rows
    if (rows && rows.length > 0) {
      return (
        <div className={`w-full h-full ${wrapperClassName}`} style={style}>
          <div className='grid gap-4 auto-rows-auto'>
            {rows.map((row, rowIndex) => {
              const isRowLayout = row.layout === 'row';
              const isGridLayout = row.layout === 'grid';

              let rowContainerClass = '';
              if (isRowLayout) {
                const gridClass = gridColumns ? `grid-cols-${gridColumns}` : 'grid-cols-6';
                rowContainerClass = `grid ${gridClass} gap-4 items-start ${row.gap || ''}`;
              } else if (isGridLayout) {
                const gridClass = gridColumns ? `grid-cols-${gridColumns}` : 'grid-cols-auto';
                rowContainerClass = `grid ${gridClass} gap-4 ${row.gap || ''}`;
              } else {
                rowContainerClass = `flex flex-col gap-4 ${row.gap || ''}`;
              }

              return (
                <div key={rowIndex} className={`${rowContainerClass} ${row.className || ''}`}>
                  {row.items.map((_, itemIndex) => (
                    <PageInformationSkeleton key={itemIndex} color={skeletonColor} />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Simple mode skeleton
    return (
      <div className={`w-full h-full ${wrapperClassName}`} style={style}>
        <PageInformationSkeleton color={skeletonColor} />
      </div>
    );
  }

  // Simple mode - single title/value
  if (title && value && !rows) {
    const layoutClass = getLayoutClass(layout, gap);
    const alignClass = getAlignClass(align);

        return (
            <div className={`w-full h-full ${wrapperClassName}`} style={style}>
                <div
                    className={`${layoutClass} ${alignClass} ${
                        itemClassName || ""
                    }`}
                    onClick={onClick}
                    style={{ cursor: clickable ? "pointer" : "default" }}
                >
                    <div className="text-sm font-medium text-primary-lightest dark:text-primary-lightest">
                        {title}
                    </div>
                    <div className="text-base text-primary-lightest dark:text-primary-lightest">
                        {autoDateFormat ? formatTableDate(value) : value}
                    </div>
                </div>
            </div>
        );
    }

  // Section header mode
  if (isSectionHeader) {
    return (
      <div className={`w-full h-full ${wrapperClassName}`} style={style}>
        <div className={`${className || 'text-sm font-medium text-primary-lightest'}`}>{title}</div>
      </div>
    );
  }

  // Grid mode - multiple rows and items
  if (rows) {
    return (
      <div className={`w-full h-full ${wrapperClassName}`} style={style}>
        <div className='grid gap-4 auto-rows-auto'>
          {rows.map((row, rowIndex) => {
            // Handle different row layouts properly
            const isRowLayout = row.layout === 'row';
            const isGridLayout = row.layout === 'grid';

            // Determine row container classes based on layout
            let rowContainerClass = '';
            if (isRowLayout) {
              // For row layout, use CSS Grid to maintain consistent column alignment
              const gridClass = gridColumns ? `grid-cols-${gridColumns}` : 'grid-cols-6';
              rowContainerClass = `grid ${gridClass} gap-4 items-start ${row.gap || ''}`;
            } else if (isGridLayout) {
              const gridClass = gridColumns ? `grid-cols-${gridColumns}` : 'grid-cols-auto';
              rowContainerClass = `grid ${gridClass} gap-4 ${row.gap || ''}`;
            } else {
              rowContainerClass = `flex flex-col gap-4 ${row.gap || ''}`;
            }

            const rowSpanClasses = getSpanClasses(row.span);

            return (
              <div
                key={rowIndex}
                className={`${rowContainerClass} ${rowSpanClasses} ${row.className || ''}`}
              >
                {row.items.map((item, itemIndex) => {
                  const itemSpanClasses = getSpanClasses(item.span);
                  const itemGap = item.gap || 'gap-1';

                  // Handle empty items (with no title or empty title) as spacers
                  if (!item.title || item.title.trim() === '') {
                    return <div key={itemIndex} className='w-full'></div>;
                  }

                  return (
                    <div
                      key={itemIndex}
                      className={`flex flex-col ${itemGap} items-start w-full ${itemSpanClasses} ${
                        item.className || ''
                      }`}
                      onClick={item.onClick}
                      style={{
                        cursor: item.clickable ? 'pointer' : 'default',
                      }}
                    >
                      <div className='text-lg font-bold text-text-primary whitespace-nowrap overflow-hidden text-ellipsis min-h-[1.75rem]'>
                        {item.title}
                      </div>
                      <div className='flex items-center gap-2 w-full min-h-[1.5rem]'>
                        {item.statusIndicator && !item.progressBar && (
                          <div
                            className={getStatusIndicatorClass(item.statusType, item.statusColor)}
                          ></div>
                        )}

                                                {/* Value with optional icon - valueClassName affects both icon and text */}
                                                <div
                                                    className={`flex items-center gap-2 ${
                                                        item.valueClassName ||
                                                        item.valueIcon
                                                            ? "px-2 py-1 rounded"
                                                            : ""
                                                    } ${
                                                        item.valueClassName ||
                                                        ""
                                                    }`}
                                                >
                                                    {/* Value icon on the left */}
                                                    {item.valueIcon &&
                                                        item.valueIconPosition !==
                                                            "right" && (
                                                            <img
                                                                src={
                                                                    item.valueIcon
                                                                }
                                                                alt=""
                                                                className={
                                                                    item.valueIconClassName ||
                                                                    "h-5 w-5"
                                                                }
                                                            />
                                                        )}

                                                    <div className="text-md text-text-secondary flex-shrink-0 w-fit">
                                                        {item.autoDateFormat ? formatTableDate(item.value) : item.value}
                                                    </div>

                          {/* Value icon on the right */}
                          {item.valueIcon && item.valueIconPosition === 'right' && (
                            <img
                              src={item.valueIcon}
                              alt=''
                              className={item.valueIconClassName || 'h-5 w-5'}
                            />
                          )}
                        </div>

                        {item.progressBar && (
                          <div className='relative w-20 h-4 bg-gray-200 dark:bg-gray-700 rounded-md overflow-hidden border border-gray-400 dark:border-gray-500 shadow-inner flex-shrink-0'>
                            {(() => {
                              // Calculate progress percentage
                              let progressPercentage = 0;
                              if (item.progressValue !== undefined) {
                                // Use provided progressValue directly
                                progressPercentage = item.progressValue;
                              } else if (
                                item.currentValue !== undefined &&
                                item.maxValue !== undefined
                              ) {
                                // Calculate percentage from currentValue and maxValue
                                progressPercentage = Math.min(
                                  100,
                                  Math.max(0, (item.currentValue / item.maxValue) * 100)
                                );
                              }

                              return (
                                <>
                                  <div
                                    className={`h-full transition-all duration-700 ease-out ${
                                      item.progressColor ||
                                      'bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700'
                                    } relative`}
                                    style={{
                                      width: `${progressPercentage}%`,
                                    }}
                                  >
                                    {/* Progress bar shine effect */}
                                  </div>
                                  <div className='absolute inset-0 flex items-center justify-center'>
                                    <span className='text-xs font-bold text-gray-900 dark:text-white bg-white dark:bg-gray-800 bg-opacity-95 dark:bg-opacity-95 px-2 py-0.5 dark:border-gray-600 shadow-sm'>
                                      {Math.round(progressPercentage)}%
                                    </span>
                                  </div>
                                  <div className='absolute w-full inset-0 bg-gradient-to-t from-transparent via-white to-transparent opacity-20'></div>
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
};

export default PageInformation;
