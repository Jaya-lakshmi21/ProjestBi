import PropTypes from "prop-types";
import Button from "@components/global/Button";
import Dropdown from "@components/global/Dropdown";
import FilterButton from "@components/global/FilterButton";
import debounce from "lodash/debounce";
import { useState, useMemo, useEffect } from "react";
import type { ReactNode, CSSProperties } from "react";
import TableSkeleton from "@components/skeletons/TableSkeleton";
import { useNavigate } from "react-router-dom";
import TimeRangeSelector from "@components/global/TimeRangeSelector";
import { formatTableDate } from "@utils/dateFormat";
import { exportToExcel, formatTableDataForExport } from "@utils/excelExport";
import VersionManager from "@/utils/VersionController";

export interface TableData {
  [key: string]: string | number | boolean | null | undefined;
}

export interface Column {
  key: string;
  label: string;
  render?: (
    value: string | number | boolean | null | undefined,
    row: TableData
  ) => ReactNode;
  priorityBadge?: boolean; // New prop for automatic priority badge rendering
  statusIndicator?: {
    activeColor?: string;
    inactiveColor?: string;
  }; // New prop for automatic status indicator rendering
  isActive?: (value: string | number | boolean | null | undefined) => boolean; // New prop to determine if value is active
  align?: 'left' | 'center' | 'right'; // New prop for column alignment
  spacing?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | string; // New prop for column spacing/padding
  compact?: boolean | 'tight' | 'normal' | 'loose'; // New prop for quick spacing presets (overrides spacing if provided)
  autoDateFormat?: boolean; // New prop to automatically format date values to "Oct 23, 2025 12:00 PM" format
  icon?: string; // New prop for column icon
  iconPosition?: 'left' | 'right'; // New prop for icon position relative to text
  iconSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | string; // New prop for icon size
  iconClassName?: string; // New prop for custom icon styling
  abbreviate?: boolean; // New prop to show only first and last letter of the data
  abbreviateClassName?: string; // New prop for custom styling of abbreviated text
  className?: string; // New prop for custom styling of column cells
  valueClassName?: string; // New prop for custom styling of cell values
  sticky?: 'left' | 'right';
  stickyOffset?: number;
  width?: number;
}

interface Action {
  label: string;
  onClick: (row: TableData) => void;
  icon: string;
}

interface ServerPagination {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  limit: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface TableProps {
  data: TableData[];
  columns?: Column[];
  actions?: Action[];
  sortable?: boolean;
  searchable?: boolean;
  pagination?: boolean;
  rowsPerPageOptions?: number[];
  initialRowsPerPage?: number;
  onRowClick?: (row: TableData) => void;
  onEdit?: (row: TableData) => void;
  onDelete?: (row: TableData) => void;
  onView?: (row: TableData) => void;
  onPayment?: (row: TableData) => void;
  onInactive?: (row: TableData) => void;
  loading?: boolean;
  emptyMessage?: string;
  serverPagination?: ServerPagination;
  onPageChange?: (page: number, limit: number) => void;
  showSkeletonActionButtons?: boolean;
  onSearch?: (value: string) => void;
  text?: string;
  showActions?: boolean;
  selectable?: boolean;
  selectedRows?: string[];
  onSelectionChange?: (selectedIds: string[]) => void;
  rowWrapper?: React.ComponentType<{
    row: TableData;
    index: number;
    children: ReactNode;
  }>;
  // Title functionality props
  showHeader?: boolean;
  headerTitle?: string;
  dateRange?: string;
  headerClassName?: string; // Custom className for header styling
  // Time range selector props
  availableTimeRanges?: string[];
  selectedTimeRange?: string;
  onTimeRangeChange?: (range: string) => void;
  timeRangeLabels?: Record<string, string>; // New prop for customizable time range labels
  className?: string; // Add className prop
  // Horizontal scroll props
  enableHorizontalScroll?: boolean; // New prop to enable horizontal scrolling
  minColumnWidth?: number; // New prop for minimum column width
  // Status change props
  statusOptions?: Array<{value: string; label: string}>; // Options for status dropdown
  onStatusSubmit?: (selectedIds: string[], status: string) => void; // Handler for status change submit
  statusDropdownPlaceholder?: string; // Placeholder text for status dropdown
  // Filter props
  showFilterDropdowns?: boolean;
  statusFilterOptions?: Array<{value: string; label: string}>;
  timeFilterOptions?: Array<{value: string; label: string}>;
  eventFilterOptions?: Array<{value: string; label: string}>;
  customFilterOptions?: Array<{key: string; label: string; options: Array<{value: string; label: string}>}>;
  statusFilter?: string;
  timeFilter?: string;
  eventFilter?: string;
  customFilter?: Record<string, string>;
  onStatusFilterChange?: (value: string) => void;
  onTimeFilterChange?: (value: string) => void;
  onEventFilterChange?: (value: string) => void;
  onCustomFilterChange?: (key: string, value: string) => void;
  onClearAllFilters?: () => void;
  // Download props
  showDownload?: boolean;
  downloadFileName?: string;
  // FilterButton props
  showFilterButton?: boolean;
  filterOptions?: Array<{id: string; label: string; value: any}>;
  onFilterApply?: (selectedIds: string[]) => void;
  appliedFilters?: string[];
  filterSearchPlaceholder?: string;
  filterApplyLabel?: string;
  filterClearLabel?: string;
  // Version prop
  version?: string;
}

interface DefaultRowWrapperProps {
  children: ReactNode;
}

const DefaultRowWrapper: React.FC<DefaultRowWrapperProps> = ({ children }) =>
  children;



// Helper function to render priority badges
const renderPriorityBadge = (
  value: string | number | boolean | null | undefined
) => {
  const priority = String(value);
  let bgColor = "";
  let textColor = "";

  switch (priority.toLowerCase()) {
    case "high":
      bgColor = "bg-red-100 dark:bg-red-900/30";
      textColor = "text-red-800 dark:text-red-200";
      break;
    case "medium":
      bgColor = "bg-yellow-100 dark:bg-yellow-900/30";
      textColor = "text-yellow-800 dark:text-yellow-200";
      break;
    case "low":
      bgColor = "bg-green-100 dark:bg-green-900/30";
      textColor = "text-green-800 dark:text-green-200";
      break;
    default:
      bgColor = "bg-gray-100 dark:bg-gray-700";
      textColor = "text-gray-800 dark:text-gray-200";
  }

  return (
    <span
      className={`px-3 py-1 rounded-full text-xs font-medium ${bgColor} ${textColor}`}
    >
      {priority}
    </span>
  );
};

// Helper function to render status indicators with blinking dots
const renderStatusIndicator = (
  value: string | number | boolean | null | undefined,
  config?: {
    activeColor?: string;
    inactiveColor?: string;
  },
  isActive?: boolean
) => {
  const activeColor = config?.activeColor || "bg-green-500";
  const inactiveColor = config?.inactiveColor || "bg-red-500";

  return (
    <div className="flex items-center gap-2">
      {isActive && (
        <div className={`w-2 h-2 ${activeColor} rounded-full blink`}></div>
      )}
      {!isActive && (
        <div className={`w-2 h-2 ${inactiveColor} rounded-full`}></div>
      )}
      <span>{String(value)}</span>
    </div>
  );
};

// Helper function to get alignment classes
const getAlignmentClass = (align?: 'left' | 'center' | 'right') => {
  switch (align) {
    case 'center':
      return 'text-center';
    case 'right':
      return 'text-right';
    case 'left':
    default:
      return 'text-left';
  }
};

// Helper function to get spacing classes for columns
const getSpacingClass = (
  spacing?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | string,
  compact?: boolean | 'tight' | 'normal' | 'loose'
) => {
  // Compact prop takes precedence over spacing prop
  if (compact !== undefined) {
    const trimmedCompact = typeof compact === 'string' ? compact.trim() : compact;
    switch (trimmedCompact) {
      case true:
      case 'tight':
        return 'px-1 py-1'; // Very tight spacing for S.No, IDs, etc.
      case 'normal':
        return 'px-2 py-2'; // Normal compact spacing
      case 'loose':
        return 'px-2 py-2'; // Loose compact (reduced from px-3 to px-2)
      case false:
        return 'px-2 py-2'; // Default when compact is false (reduced)
      default:
        return 'px-1 py-1'; // Default compact
    }
  }

  // If custom string is provided (not one of the preset values), use it directly
  if (spacing && !['xs', 'sm', 'md', 'lg', 'xl'].includes(spacing)) {
    return spacing;
  }

  // Use preset spacing values
  switch (spacing) {
    case 'xs':
      return 'px-1 py-1';
    case 'sm':
      return 'px-2 py-2';
    case 'lg':
      return 'px-2 py-2';
    case 'xl':
      return 'px-4 py-4';
    case 'md':
    default:
      return 'px-2 py-2'; // Reduced default spacing from px-3 py-3 to px-2 py-2
  }
};

// Helper function to get icon size classes
const getIconSizeClass = (iconSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | string) => {
  // If custom string is provided (not one of the preset values), use it directly
  if (iconSize && !['xs', 'sm', 'md', 'lg', 'xl'].includes(iconSize)) {
    return iconSize;
  }

  // Use preset size values
  switch (iconSize) {
    case 'xs':
      return 'w-3 h-3';
    case 'sm':
      return 'w-4 h-4';
    case 'lg':
      return 'w-6 h-6';
    case 'xl':
      return 'w-8 h-8';
    case 'md':
    default:
      return 'w-4 h-4'; // Default size
  }
};

// Helper function to render column with icon
const renderColumnWithIcon = (
  value: string | number | boolean | null | undefined,
  column: Column
) => {
  const { icon, iconPosition = 'left', iconSize = 'md', iconClassName = '' } = column;
  
  if (!icon) {
    return value || "";
  }

  const iconSizeClass = getIconSizeClass(iconSize);
  const iconElement = (
    <img
      src={icon}
      alt=""
      className={`${iconSizeClass} ${iconClassName}`}
    />
  );

  const textElement = <span>{value || ""}</span>;

  return (
    <div className="flex items-center gap-2">
      {iconPosition === 'left' ? (
        <>
          {iconElement}
          {textElement}
        </>
      ) : (
        <>
          {textElement}
          {iconElement}
        </>
      )}
    </div>
  );
};

// Helper function to abbreviate text to first and last letter
const abbreviateText = (
  value: string | number | boolean | null | undefined,
  className?: string
) => {
  if (!value && value !== 0) {
    return "NA";
  }

  const text = String(value).trim();
  
  if (text.length === 0) {
    return "NA";
  }
  
  if (text.length === 1) {
    return (
      <span className={`font-semibold ${className || ''}`}>
        {text.toUpperCase()}
      </span>
    );
  }
  
  if (text.length === 2) {
    return (
      <span className={`font-semibold ${className || ''}`}>
        {text.toUpperCase()}
      </span>
    );
  }
  
  const firstLetter = text.charAt(0).toUpperCase();
  const lastLetter = text.charAt(text.length - 1).toUpperCase();
  
  return (
    <span className={`font-semibold ${className || ''}`}>
      {firstLetter}{lastLetter}
    </span>
  );
};

// Helper function to wrap values with custom className
const renderValueWithClassName = (
  value: string | number | boolean | null | undefined,
  valueClassName?: string
) => {
  if (!valueClassName) {
    return value || "";
  }
  
  return (
    <span className={valueClassName}>
      {value || ""}
    </span>
  );
};

const Table: React.FC<TableProps> = ({
  data,
  columns = [
    { key: "sNo", label: "S.No" },
    { key: "unitId", label: "Unit ID" },
    { key: "unitName", label: "Unit Name" },
    { key: "unitType", label: "Type" },
    { key: "sez", label: "SEZ" },
    { key: "status", label: "Status" },
    { key: "meterNumber", label: "Meter Number" },
    { key: "initialReading", label: "Initial Reading" },
    { key: "balance", label: "Balance" },
    { key: "possessionDate", label: "Possession Date" },
    { key: "mobileNumber", label: "Mobile Number" },
    { key: "emailAddress", label: "Email Address" },
  ],
  actions,
  sortable = true,
  searchable = true,
  pagination = true,
  rowsPerPageOptions = [5, 10, 15, 50],
  initialRowsPerPage,
  onRowClick,
  onEdit,
  onDelete,
  onView,
  onPayment,
  onInactive,
  loading = false,
  emptyMessage = "No data available",
  serverPagination,
  onPageChange,
  showSkeletonActionButtons = true,
  onSearch,
  text,
  showActions = true,
  selectable = false,
  selectedRows = [],
  onSelectionChange,
  rowWrapper = null,
  showHeader = false,
  headerTitle = "Data Table",
  dateRange = "",
  headerClassName = "h-18", 
  availableTimeRanges = [],
  selectedTimeRange = "Daily",
  onTimeRangeChange = () => {},
  timeRangeLabels = {}, 
  className, 
  enableHorizontalScroll = false, 
  minColumnWidth = 120,
  statusOptions = [],
  onStatusSubmit,
  statusDropdownPlaceholder = "Select Status",
  // Filter props
  showFilterDropdowns = false,
  statusFilterOptions = [],
  eventFilterOptions = [],
  customFilterOptions = [],
  onStatusFilterChange,
  onEventFilterChange,
  onCustomFilterChange,
  onClearAllFilters,
  // Download props
  showDownload = false,
  downloadFileName = "table-data",
  // FilterButton props
  showFilterButton = false,
  filterOptions = [],
  onFilterApply,
  appliedFilters = [],
  filterSearchPlaceholder = "Search in data",
  filterApplyLabel = "Apply",
  filterClearLabel = "Clear selected",
  // Version prop (version is loaded from backend via versionService.tsx, prop kept for potential future override)
  version: versionProp,
}) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "table-component";
    const versionManager = VersionManager.getInstance();
    
    // Use version prop if provided, otherwise get from VersionManager (with fallback)
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.2.0";
    
    // Register the version
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  // Debug log for horizontal scroll
  if (enableHorizontalScroll) {
  }
  
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc";
  }>({
    key: null,
    direction: "asc",
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(initialRowsPerPage || 10);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedRow, setSelectedRow] = useState<TableData | null>(null);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customRowsPerPage, setCustomRowsPerPage] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  
  // Filter state variables
  const [internalStatusFilter, setInternalStatusFilter] = useState("");
  const [internalEventFilter, setInternalEventFilter] = useState("");
  const [internalCustomFilter, setInternalCustomFilter] = useState<Record<string, string>>({});

  const RowWrapper = rowWrapper || DefaultRowWrapper;

  // Generate filter options from columns when showFilterButton is true
  const generatedFilterOptions = useMemo(() => {
    if (!showFilterButton) return [];
    return columns.map(column => ({
      id: column.key,
      label: column.label,
      value: column.key
    }));
  }, [columns, showFilterButton]);

  // Use provided filterOptions or generated ones
  const effectiveFilterOptions = filterOptions.length > 0 ? filterOptions : generatedFilterOptions;

  // Default onFilterApply handler if none provided
  const handleFilterApply = (selectedIds: string[]) => {
    if (onFilterApply) {
      onFilterApply(selectedIds);
    } else {
      // Default behavior: just log the selection
      console.log('Selected columns:', selectedIds);
    }
  };

  // Default to all columns selected if no filters applied and showFilterButton is true
  const defaultAppliedFilters = useMemo(() => {
    if (!showFilterButton) return [];
    return columns.map(column => column.key);
  }, [columns, showFilterButton]);

  // Use appliedFilters if provided, otherwise use default (all columns selected)
  const effectiveAppliedFilters = appliedFilters.length > 0 ? appliedFilters : defaultAppliedFilters;

  // Filter columns based on applied filters
  const filteredColumns = useMemo(() => {
    if (!showFilterButton || effectiveAppliedFilters.length === 0) {
      return columns;
    }
    return columns.filter(column => effectiveAppliedFilters.includes(column.key));
  }, [columns, effectiveAppliedFilters, showFilterButton]);

  const sortedData = [...data].sort((a, b) => {
    if (!sortConfig.key) return 0;

    const aValue = a[sortConfig.key];
    const bValue = b[sortConfig.key];

    if (aValue == null && bValue == null) return 0;
    if (aValue == null) return 1;
    if (bValue == null) return -1;

    if (typeof aValue === "number" && typeof bValue === "number") {
      return sortConfig.direction === "asc" ? aValue - bValue : bValue - aValue;
    }

    if (typeof aValue === "boolean" && typeof bValue === "boolean") {
      return sortConfig.direction === "asc"
        ? aValue === bValue
          ? 0
          : aValue
            ? -1
            : 1
        : aValue === bValue
          ? 0
          : aValue
            ? 1
            : -1;
    }

    const aString = String(aValue).toLowerCase();
    const bString = String(bValue).toLowerCase();

    const aDate = new Date(aString);
    const bDate = new Date(bString);

    if (!isNaN(aDate.getTime()) && !isNaN(bDate.getTime())) {
      return sortConfig.direction === "asc"
        ? aDate.getTime() - bDate.getTime()
        : bDate.getTime() - aDate.getTime();
    }

    return sortConfig.direction === "asc"
      ? aString.localeCompare(bString)
      : bString.localeCompare(aString);
  });

  const filteredData = sortedData.filter((item) => {
    // Search filter
    if (searchTerm) {
      const searchMatch = filteredColumns ? 
        filteredColumns.some((column) => {
          const value = item[column.key];
          return (
            value != null &&
            value.toString().toLowerCase().includes(searchTerm.toLowerCase())
          );
        }) :
        Object.values(item).some((value) =>
          value?.toString()?.toLowerCase()?.includes(searchTerm.toLowerCase())
        );
      
      if (!searchMatch) return false;
    }

    // Status filter
    if (internalStatusFilter && item.status !== internalStatusFilter) {
      return false;
    }

    // Event filter (assuming tamperTypeDesc field)
    if (internalEventFilter && item.tamperTypeDesc !== internalEventFilter) {
      return false;
    }

    // Custom filters
    if (internalCustomFilter) {
      for (const [key, value] of Object.entries(internalCustomFilter)) {
        if (value && item[key] !== value) {
          return false;
        }
      }
    }

    return true;
  });

  // Download handler - automatically exports currently displayed data
  const handleDownload = () => {
    // Get the data that's currently being displayed in the table
    const currentPageData = paginatedData;
    
    // Format the data for Excel export using column labels as headers
    const formattedData = formatTableDataForExport(currentPageData, filteredColumns);
    
    // Export to Excel
    exportToExcel(formattedData, { 
      fileName: downloadFileName, 
      sheetName: "Table Data" 
    });
  };

  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.ceil(filteredData.length / rowsPerPage);

  const paginatedData = serverPagination
    ? filteredData
    : filteredData.slice(
      (currentPage - 1) * rowsPerPage,
      currentPage * rowsPerPage
    );

  const stickyLeftOffsets = useMemo(() => {
    if (!enableHorizontalScroll) {
      return new Map<string, number>();
    }

    let currentLeft = selectable ? 48 : 0;
    const offsets = new Map<string, number>();

    filteredColumns.forEach((column) => {
      const keyLower = column.key?.toLowerCase?.() || '';
      const stickySide = column.sticky ?? (keyLower === 'sno' ? 'left' : undefined);

      if (stickySide !== 'left') {
        return;
      }

      const offset = column.stickyOffset ?? currentLeft;
      offsets.set(column.key, offset);

      const width =
        typeof column.width === 'number' && Number.isFinite(column.width)
          ? column.width
          : minColumnWidth;

      currentLeft = offset + width;
    });

    return offsets;
  }, [
    enableHorizontalScroll,
    filteredColumns,
    minColumnWidth,
    selectable,
  ]);

  const handleSort = (key: string) => {
    if (!sortable) return;

    setSortConfig((prevConfig) => ({
      key,
      direction:
        prevConfig.key === key && prevConfig.direction === "asc"
          ? "desc"
          : "asc",
    }));
  };

  const handleActionClick = (
    e: React.MouseEvent,
    action: (row: TableData) => void,
    row: TableData
  ) => {
    e.stopPropagation();
    if (action === onDelete) {
      setSelectedRow(row);
      setShowDeleteModal(true);
    } else {
      action(row);
    }
  };

  const handleConfirmDelete = () => {
    if (selectedRow && onDelete) {
      onDelete(selectedRow);
      setShowDeleteModal(false);
      setSelectedRow(null);
    }
  };

  const navigate = useNavigate();

  const defaultViewHandler = (row: TableData) => {
    const uid = row.uid || row.unitId || row.id || row.meterNumber;

    if (uid) {
      navigate(`/consumer-view/${uid}`);
    } else {
      alert(`Viewing: ${JSON.stringify(row, null, 2)}`);
    }
  };

  const renderActionButtons = (row: TableData) => {
    if (actions && showActions) {
      return (
        <div className="flex items-center gap-4">
          {actions.map((action, index) => (
            <span
              key={index}
              className="cursor-pointer border-2 border-primary-border hover:border-background-secondary hover:bg-transparent w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200"
              onClick={(e) => {
                e.stopPropagation();
                action.onClick(row);
              }}
              title={action.label}
            >
              <img src={action.icon} alt={action.label} className="w-4 h-4" />
            </span>
          ))}
        </div>
      );
    }

    // Always show view icon if showActions is true
    if (showActions) {
      return (
        <div className="flex items-center gap-4">
          {onPayment && (
            <span
              className="cursor-pointer border  border-primary-border  hover:bg-transparent w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200"
              onClick={(e) => handleActionClick(e, onPayment, row)}
              title="Payment"
            >
              <img src="icons/payment.svg" alt="Payment" className="w-4 h-4" />
            </span>
          )}
          <span
            className="cursor-pointer border  border-primary-border  hover:bg-transparent w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200"
            onClick={(e) => {
              e.stopPropagation();
              (onView || defaultViewHandler)(row);
            }}
            title="View"
          >
            <img
              src="icons/eye.svg"
              alt="View"
              className="w-4 h-4 text-colorNeutralDark"
            />
          </span>

          {onEdit && (
            <span
              className="cursor-pointer border  border-primary-border hover:bg-transparent w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200"
              onClick={(e) => handleActionClick(e, onEdit, row)}
              title="Edit"
            >
              <img src="icons/user-pen.svg" alt="Edit" className="w-4 h-4" />
            </span>
          )}
          {onDelete && (
            <span
              className="cursor-pointer  border  border-primary-border  hover:bg-transparent w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200"
              onClick={(e) => handleActionClick(e, onDelete, row)}
              title="Delete"
            >
              <img src="icons/delete.svg" alt="Delete" className="w-4 h-4" />
            </span>
          )}
          {onInactive && (
            <span
              className="cursor-pointer border  border-primary-border hover:bg-transparent w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200"
              onClick={(e) => handleActionClick(e, onInactive, row)}
              title="Inactive"
            >
              <img src="icons/user-inactive.svg" alt="Inactive" className="w-4 h-4 text-colorNeutralDark" />
            </span>
          )}
        </div>
      );
    }

    return null;
  };

  const handlePageChangeInternal = (
    newPage: number,
    newRowsPerPage: number = serverPagination
      ? serverPagination.limit
      : rowsPerPage
  ) => {
    if (serverPagination) {
      onPageChange?.(newPage, newRowsPerPage);
    } else {
      setCurrentPage(newPage);
      setRowsPerPage(newRowsPerPage);
    }
  };

  const debouncedSearch = useMemo(
    () =>
      debounce((value) => {
        if (serverPagination && onSearch) {
          onSearch(value);
        } else {
          setCurrentPage(1);
        }
      }, 300),
    [serverPagination, onSearch]
  );

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    debouncedSearch(value);
  };

  // Filter handlers
  const handleStatusFilterChange = (value: string) => {
    setInternalStatusFilter(value);
    setCurrentPage(1);
    onStatusFilterChange?.(value);
  };


  const handleEventFilterChange = (value: string) => {
    setInternalEventFilter(value);
    setCurrentPage(1);
    onEventFilterChange?.(value);
  };

  const handleCustomFilterChange = (key: string, value: string) => {
    setInternalCustomFilter(prev => ({
      ...prev,
      [key]: value
    }));
    setCurrentPage(1);
    onCustomFilterChange?.(key, value);
  };

  const handleClearAllFilters = () => {
    setInternalStatusFilter("");
    setInternalEventFilter("");
    setInternalCustomFilter({});
    setCurrentPage(1);
    onClearAllFilters?.();
  };

  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  const getActionCount = () => {
    if (actions && showActions) {
      return actions.length;
    }
    return [onView, onPayment, onEdit, onDelete, onInactive].filter(Boolean).length;
  };

  // const handleRowsPerPageChange = (
  //     e: React.ChangeEvent<HTMLSelectElement>
  // ) => {
  //     const value = e.target.value;
  //     if (value === 'Custom') {
  //         setShowCustomInput(true);
  //     } else {
  //         setShowCustomInput(false);
  //         const newLimit = Number(value);
  //         handlePageChangeInternal(1, newLimit);
  //     }
  // };

  const handleCustomRowsPerPageSubmit = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Enter" && customRowsPerPage) {
      const newLimit = Number(customRowsPerPage);
      if (newLimit > 0) {
        setShowCustomInput(false);
        handlePageChangeInternal(1, newLimit);
      }
    }
  };

  // Selection handlers
  const handleRowSelection = (rowId: string, isSelected: boolean) => {
    if (!onSelectionChange) return;

    const newSelectedRows = isSelected
      ? [...selectedRows, rowId]
      : selectedRows.filter((id) => id !== rowId);

    onSelectionChange(newSelectedRows);
  };

  const handleSelectAll = (isSelected: boolean) => {
    if (!onSelectionChange) return;

    const newSelectedRows = isSelected
      ? paginatedData.map((row) =>
        String(row.id || row.meterNo || row.unitId || row.ticketNumber || "")
      )
      : [];

    onSelectionChange(newSelectedRows);
  };

  // Status change handler
  const handleStatusSubmit = () => {
    if (selectedStatus && selectedRows.length > 0 && onStatusSubmit) {
      onStatusSubmit(selectedRows, selectedStatus);
      setSelectedStatus(""); // Reset status after submit
    }
  };

  // Check if status controls should be enabled
  const isStatusControlsEnabled = selectedRows.length > 0;

  const isAllSelected =
    paginatedData.length > 0 &&
    paginatedData.every((row) =>
      selectedRows.includes(
        String(row.id || row.meterNo || row.unitId || row.ticketNumber || "")
      )
    );

  const isIndeterminate =
    paginatedData.some((row) =>
      selectedRows.includes(
        String(row.id || row.meterNo || row.unitId || row.ticketNumber || "")
      )
    ) && !isAllSelected;

  // Table content component
  const tableContent = (
    <div className={`w-full flex flex-col gap-4 ${className || ""}`}>
      {/* Search and Filter Row */}
      <div className="flex  gap-4 items-center">
        {/* Search Input */}
        {searchable && (serverPagination ? serverPagination.totalCount > 5 : data.length > 5) && (
          <div className="relative flex-1 min-w-[300px]">
            <input
              type="text"
              placeholder="Search"
              value={searchTerm}
              onChange={handleSearch}
              className="w-full h-12 px-4 py-4 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border placeholder-dark-border dark:text-white dark:placeholder-white rounded-full font-manrope text-sm outline-none"
            />
            <span className="absolute right-2 top-2 bg-primary-lightest dark:bg-primary-dark rounded-full w-8 h-8 flex justify-center items-center">
              <img src="icons/search-icon.svg" alt="search" />
            </span>
          </div>
        )}

        {/* Filter Button */}
        {showFilterButton && (
          <div className="ml-auto">
            <FilterButton
              showFilterDropdown={true}
              filterOptions={effectiveFilterOptions}
              onApply={handleFilterApply}
              appliedFilters={effectiveAppliedFilters}
              tableData={data}
              searchPlaceholder={filterSearchPlaceholder}
              applyLabel={filterApplyLabel}
              clearLabel={filterClearLabel}
              variant="outline"
              size="md"
              className="whitespace-nowrap"
            />
          </div>
        )}

        {/* Filter Dropdowns */}
        {showFilterDropdowns && (
          <>
            {/* Status Filter */}
            {statusFilterOptions && statusFilterOptions.length > 0 && (
              <Dropdown
                name="statusFilter"
                options={statusFilterOptions}
                value={internalStatusFilter}
                onChange={(e) => handleStatusFilterChange(e.target.value as string)}
                placeholder="All Status"
                className="min-w-[150px]"
              />
            )}

            {/* Event Filter */}
            {eventFilterOptions && eventFilterOptions.length > 0 && (
              <Dropdown
                name="eventFilter"
                options={eventFilterOptions}
                value={internalEventFilter}
                onChange={(e) => handleEventFilterChange(e.target.value as string)}
                placeholder="All Event Types"
                className="min-w-[180px]"
              />
            )}

            {/* Custom Filters */}
            {customFilterOptions && customFilterOptions.map((filter: any) => (
              <Dropdown
                key={filter.key}
                name={filter.key}
                options={filter.options}
                value={internalCustomFilter[filter.key] || ""}
                onChange={(e) => handleCustomFilterChange(filter.key, e.target.value as string)}
                placeholder={`All ${filter.label}`}
                className="min-w-[150px]"
              />
            ))}

            {/* Clear All Filters Button */}
            {(internalStatusFilter || internalEventFilter || Object.values(internalCustomFilter).some(v => v)) && (
              <button
                onClick={handleClearAllFilters}
                className="px-4 py-2 text-sm text-red-600 hover:text-red-800 border border-red-300 hover:border-red-500 rounded-md transition-colors whitespace-nowrap"
              >
                Clear All Filters
              </button>
            )}
          </>
        )}
      </div>

      <div className="w-full overflow-x-auto" style={enableHorizontalScroll ? { maxWidth: '100%', minWidth: 0 } : {}}>
        <div
          className={`border border-primary-border dark:border-dark-border rounded-2xl ${enableHorizontalScroll ? '' : 'overflow-hidden'}`}
          style={enableHorizontalScroll ? { minWidth: 'max-content', position: 'relative' } : {}}
        >
          <table
            className="w-full bg-white dark:bg-primary-dark border-collapse"
            role="grid"
            aria-label={text || "Data Table"}
            style={enableHorizontalScroll ? {
              minWidth: 'max-content',
              width: 'max-content',
              tableLayout: 'fixed',
              position: 'relative',
              borderSpacing: 0,
              borderCollapse: 'collapse'
            } : {
              borderCollapse: 'collapse'
            }}
          >
            <thead className="dark:bg-primary-dark-light bg-background-secondary overflow-hidden">
              <tr className="font-manrope text-base font-normal w-full dark:text-white border-b border-primary-border dark:border-dark-border">
                {selectable && (
                  <th
                    scope="col"
                    className={`px-3 py-3 text-left text-base font-semibold w-12 relative ${
                      enableHorizontalScroll 
                        ? 'sticky left-0 z-[5] bg-background-secondary dark:bg-primary-dark-light shadow-lg' 
                        : ''
                    }`}
                    style={enableHorizontalScroll ? { 
                      width: '48px', 
                      minWidth: '48px'
                    } : { width: '48px', minWidth: '48px' }}
                  >
                    <div className="flex items-center">
                    <label className="flex items-center cursor-pointer">
                      <span className="relative flex items-center">
                        <input
                          type="checkbox"
                          checked={isAllSelected}
                          ref={(input) => {
                            if (input) input.indeterminate = isIndeterminate;
                          }}
                          onChange={(e) => handleSelectAll(e.target.checked)}
                          className="peer absolute opacity-0 w-5 h-5 cursor-pointer"
                        />
                        <span className="w-5 h-5 flex items-center border border-primary-border justify-center rounded peer-checked:bg-secondary">
                          {isAllSelected && (
                            <img
                              src="icons/LoginCheck.svg"
                              alt="Check"
                              className="w-3 h-3"
                            />
                          )}
                        </span>
                      </span>
                    </label>
                    </div>
                  </th>
                )}
                {filteredColumns.map((column) => {
                  const keyLower = column.key?.toLowerCase?.() || '';
                  const stickyOffset = stickyLeftOffsets.get(column.key);
                  const isStickyLeft = stickyOffset !== undefined || (enableHorizontalScroll && keyLower === 'sno');
                  
                  // Determine width for columns
                  const isSNoColumn = keyLower === 'sno' || keyLower === 's.no';
                  
                  // Calculate width based on label length for headers to prevent overflow
                  // More accurate calculation: account for font size (text-sm = ~14px), character width varies
                  const calculateHeaderWidth = (label: string, isSNo: boolean): number => {
                    if (isSNo) return 60; // Fixed width for S.No
                    if (column.width) return column.width; // Use explicit width if provided
                    
                    // Calculate based on label length with more accurate estimation
                    const labelLength = label.length;
                    // Average character width for text-sm (14px) font varies
                    // Using 7.5px for tighter, more accurate estimation - accounts for average char width
                    const charWidth = 7.5;
                    
                    // Get actual spacing class to calculate accurate padding
                    const spacingClass = getSpacingClass(column.spacing, column.compact);
                    
                    // Calculate actual padding based on spacing class
                    // px-1 = 4px each side = 8px total, px-2 = 8px each side = 16px total, px-3 = 12px each side = 24px total, px-4 = 16px each side = 32px total
                    let actualPadding = 16; // Default px-2 = 16px total
                    if (spacingClass.includes('px-1')) {
                      actualPadding = 8;
                    } else if (spacingClass.includes('px-2')) {
                      actualPadding = 16;
                    } else if (spacingClass.includes('px-3')) {
                      actualPadding = 24;
                    } else if (spacingClass.includes('px-4')) {
                      actualPadding = 32;
                    }
                    
                    // No extra border buffer needed (border-collapse handles this)
                    const sortIconSpace = sortable ? 18 : 0; // Space for sort icon and gap (minimal)
                    const calculatedWidth = (labelLength * charWidth) + actualPadding + sortIconSpace;
                    
                    // Add very minimal buffer for safety (3% buffer - extremely tight)
                    const bufferedWidth = calculatedWidth * 1.03;
                    
                    // For very short labels, ensure minimum readability
                    // For longer labels, use calculated width
                    // Always respect explicit minColumnWidth but ensure headers fit
                    const finalWidth = Math.ceil(bufferedWidth);
                    
                    // Use the larger of: calculated width, minColumnWidth, or 70px minimum (reduced from 80px)
                    return Math.max(finalWidth, Math.max(minColumnWidth, 70));
                  };
                  
                  const columnWidth = calculateHeaderWidth(column.label, isSNoColumn);

                  const headerStyle: CSSProperties = enableHorizontalScroll
                    ? {
                        minWidth: `${columnWidth}px`,
                        width: `${columnWidth}px`,
                      }
                    : isSNoColumn
                    ? {
                        maxWidth: '80px',
                        width: 'auto',
                      }
                    : {};

                  if (isStickyLeft) {
                    headerStyle.position = 'sticky';
                    headerStyle.left = stickyOffset ?? (selectable ? 48 : 0);
                    headerStyle.zIndex = 6;
                  }

                  const stickyHeaderClasses = isStickyLeft
                    ? 'sticky bg-background-secondary dark:bg-primary-dark-light shadow-lg'
                    : '';

                  // Auto-apply compact spacing and center alignment for S.No columns if not explicitly set
                  const spacing = isSNoColumn && !column.spacing && column.compact === undefined 
                    ? getSpacingClass(undefined, 'tight') 
                    : getSpacingClass(column.spacing, column.compact);
                  const alignment = isSNoColumn && !column.align 
                    ? getAlignmentClass('center') 
                    : getAlignmentClass(column.align);

                  return (
                    <th
                      key={column.key}
                      onClick={() => handleSort(column.key)}
                      scope="col"
                      className={`${spacing} ${alignment} font-base text-sm font-semibold cursor-pointer relative ${enableHorizontalScroll ? 'whitespace-nowrap' : 'w-auto'
                        } ${sortable ? "cursor-pointer" : ""} ${stickyHeaderClasses}`}
                      style={headerStyle}
                      aria-sort={
                        sortConfig.key === column.key
                          ? sortConfig.direction === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      {column.label}
                      {sortable && sortConfig.key === column.key && (
                        <span
                          className="ml-2 inline-flex items-center"
                          aria-hidden="true"
                        >
                          {sortConfig.direction === "asc" ? (
                            <img
                              src="icons/arrow-up.svg"
                              alt="ascending"
                              className="w-3 h-3"
                            />
                          ) : (
                            <img
                              src="icons/arrow-down.svg"
                              alt="descending"
                              className="w-3 h-3"
                            />
                          )}
                        </span>
                      )}
                    </th>
                  );
                })}
                {(showActions || onEdit || onDelete || onView || onPayment || onInactive) && (
                  <th
                    scope="col"
                    className={`px-3 py-3 text-left font-semibold relative ${
                      enableHorizontalScroll 
                        ? 'whitespace-nowrap sticky right-0 z-[7] bg-background-secondary dark:bg-primary-dark-light shadow-lg' 
                        : 'w-auto'
                    }`}
                    style={enableHorizontalScroll ? { 
                      minWidth: '100px', 
                      width: '100px'
                    } : {}}
                  >
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            {loading ? (
              <TableSkeleton
                columns={filteredColumns}
                rowCount={rowsPerPage}
                showSkeletonActionButtons={showSkeletonActionButtons}
                actionCount={getActionCount()}
              />
            ) : (
              <tbody className="font-manrope text-sm font-normal">
                {paginatedData.length > 0 ? (
                  paginatedData.map((row, index) => {
                    const rowContent = (
                      <tr
                        key={`row-${index}`}
                        onClick={() => onRowClick && onRowClick(row)}
                        className={`${index < paginatedData.length - 1
                            ? "border-b border-primary-border dark:border-dark-border"
                            : ""
                          } ${onRowClick ? "cursor-pointer hover:bg-background-secondary dark:hover:bg-primary-dark-light" : "hover:bg-background-secondary dark:hover:bg-primary-dark-light"
                          } group`}
                        role={onRowClick ? "button" : undefined}
                        tabIndex={onRowClick ? 0 : undefined}
                      >
                        {selectable && (
                          <td
                            className={`px-3 py-2 text-sm font-normal ${
                              enableHorizontalScroll 
                                ? 'sticky left-0 z-[4] bg-white dark:bg-gray-800 shadow-lg group-hover:bg-background-secondary group-hover:dark:bg-primary-dark-light' 
                                : ''
                            }`}
                            style={enableHorizontalScroll ? { 
                              width: '48px', 
                              minWidth: '48px'
                            } : { width: '48px', minWidth: '48px' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <label className="flex items-center cursor-pointer">
                              <span className="relative flex items-center">
                                <input
                                  type="checkbox"
                                  checked={selectedRows.includes(
                                    String(
                                      row.id ||
                                      row.meterNo ||
                                      row.unitId ||
                                      row.ticketNumber ||
                                      ""
                                    )
                                  )}
                                  onChange={(e) =>
                                    handleRowSelection(
                                      String(
                                        row.id ||
                                        row.meterNo ||
                                        row.unitId ||
                                        row.ticketNumber ||
                                        ""
                                      ),
                                      e.target.checked
                                    )
                                  }
                                  className="peer absolute opacity-0 w-5 h-5 cursor-pointer"
                                />
                                <span className="w-5 h-5 flex items-center border border-primary-border justify-center rounded peer-checked:bg-secondary">
                                  {selectedRows.includes(
                                    String(
                                      row.id ||
                                      row.meterNo ||
                                      row.unitId ||
                                      row.ticketNumber ||
                                      ""
                                    )
                                  ) && (
                                    <img
                                      src="icons/LoginCheck.svg"
                                      alt="Check"
                                      className="w-3 h-3"
                                    />
                                  )}
                                </span>
                              </span>
                            </label>
                          </td>
                        )}
                        {filteredColumns.map((column) => {
                          const keyLower = column.key?.toLowerCase?.() || '';
                          const stickyOffset = stickyLeftOffsets.get(column.key);
                          const isStickyLeft = stickyOffset !== undefined || (enableHorizontalScroll && keyLower === 'sno');
                          
                          // Determine width for columns - use same calculation as header for consistency
                          const isSNoColumn = keyLower === 'sno' || keyLower === 's.no';
                          
                          // Calculate width based on label length (same as header for consistency)
                          const calculateCellWidth = (label: string, isSNo: boolean): number => {
                            if (isSNo) return 60; // Fixed width for S.No
                            if (column.width) return column.width; // Use explicit width if provided
                            
                            // Use same calculation as header for consistency
                            const labelLength = label.length;
                            const charWidth = 7.5; // Match header calculation
                            
                            // Get actual spacing class to calculate accurate padding
                            const spacingClass = getSpacingClass(column.spacing, column.compact);
                            
                            // Calculate actual padding based on spacing class (same as header)
                            let actualPadding = 16; // Default px-2 = 16px total
                            if (spacingClass.includes('px-1')) {
                              actualPadding = 8;
                            } else if (spacingClass.includes('px-2')) {
                              actualPadding = 16;
                            } else if (spacingClass.includes('px-3')) {
                              actualPadding = 24;
                            } else if (spacingClass.includes('px-4')) {
                              actualPadding = 32;
                            }
                            
                            // No extra border buffer needed (border-collapse handles this)
                            const calculatedWidth = (labelLength * charWidth) + actualPadding;
                            
                            // Add very minimal buffer for safety (3% buffer - extremely tight)
                            const bufferedWidth = calculatedWidth * 1.03;
                            const finalWidth = Math.ceil(bufferedWidth);
                            
                            // Use the larger of: calculated width, minColumnWidth, or 70px minimum (reduced from 80px)
                            return Math.max(finalWidth, Math.max(minColumnWidth, 70));
                          };
                          
                          const columnWidth = calculateCellWidth(column.label, isSNoColumn);

                          const cellStyle: CSSProperties = enableHorizontalScroll
                            ? {
                                minWidth: `${columnWidth}px`,
                                width: `${columnWidth}px`,
                              }
                            : isSNoColumn
                            ? {
                                maxWidth: '80px',
                                width: 'auto',
                              }
                            : {};

                          if (isStickyLeft) {
                            cellStyle.position = 'sticky';
                            cellStyle.left = stickyOffset ?? (selectable ? 48 : 0);
                            cellStyle.zIndex = 5;
                          }

                          const stickyCellClasses = isStickyLeft
                            ? 'sticky bg-white dark:bg-gray-800 shadow-lg group-hover:bg-background-secondary group-hover:dark:bg-primary-dark-light'
                            : '';

                          // Auto-apply compact spacing and center alignment for S.No columns if not explicitly set
                          const cellSpacing = isSNoColumn && !column.spacing && column.compact === undefined 
                            ? getSpacingClass(undefined, 'tight') 
                            : getSpacingClass(column.spacing, column.compact);
                          const cellAlignment = isSNoColumn && !column.align 
                            ? getAlignmentClass('center') 
                            : getAlignmentClass(column.align);

                          return (
                            <td
                              key={column.key}
                              className={`${cellSpacing} text-sm font-normal dark:text-white ${cellAlignment} ${enableHorizontalScroll ? 'whitespace-nowrap' : 'w-auto'} ${stickyCellClasses} ${column.className || ''}`}
                              data-label={column.label}
                              style={cellStyle}
                            >
                              {column.key === "sNo"
                                ? renderValueWithClassName((currentPage - 1) * rowsPerPage + index + 1, column.valueClassName)
                                : column.render
                                  ? column.render(row[column.key], row)
                                  : column.priorityBadge
                                    ? renderPriorityBadge(row[column.key])
                                    : column.statusIndicator
                                      ? (() => {
                                          const cellValue = row[column.key];
                                          const displayValue = (cellValue && typeof cellValue === 'object' && 'value' in cellValue) 
                                            ? (cellValue as { value: string | number }).value 
                                            : cellValue;
                                          
                                          return renderStatusIndicator(
                                            displayValue, 
                                            column.statusIndicator, 
                                            column.isActive ? column.isActive(cellValue) : undefined
                                          );
                                        })()
                                      : column.autoDateFormat
                                        ? (() => {
                                            const value = row[column.key];
                                            if (typeof value === 'string' || typeof value === 'number') {
                                              return renderValueWithClassName(formatTableDate(value), column.valueClassName);
                                            }
                                            return renderValueWithClassName(value || "", column.valueClassName);
                                          })()
                                        : column.icon
                                          ? renderColumnWithIcon(row[column.key], column)
                                          : column.abbreviate
                                            ? abbreviateText(row[column.key], column.abbreviateClassName)
                                            : !row[column.key] &&
                                              row[column.key] !== 0 &&
                                              row[column.key] !== "0"
                                              ? renderValueWithClassName("NA", column.valueClassName)
                                              : renderValueWithClassName(row[column.key], column.valueClassName)}
                            </td>
                          );
                        })}
                        {(showActions ||
                          onEdit ||
                          onDelete ||
                          onView ||
                          onPayment ||
                          onInactive) && (
                          <td
                              className={`px-3 py-2 text-sm font-normal ${
                                enableHorizontalScroll 
                                  ? 'whitespace-nowrap sticky right-0 z-[7] bg-white dark:bg-gray-800 shadow-lg group-hover:bg-background-secondary group-hover:dark:bg-primary-dark-light' 
                                  : 'w-auto'
                              }`}
                            data-label="Actions"
                              style={enableHorizontalScroll ? { 
                                minWidth: '100px', 
                                width: '100px'
                              } : {}}
                          >
                            {renderActionButtons(row)}
                          </td>
                        )}
                      </tr>
                    );

                    return (
                      <RowWrapper
                        key={`wrapper-${index}`}
                        row={row}
                        index={index}
                        children={rowContent}
                      />
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={
                        filteredColumns.length +
                        (selectable ? 1 : 0) +
                        (showActions ||
                          onEdit ||
                          onDelete ||
                          onView ||
                          onPayment ||
                          onInactive
                          ? 1
                          : 0)
                      }
                      className="text-center"
                    >
                      <div
                        className="py-12 text-secondary rounded-2xl text-sm h-8 flex justify-center items-center capitalize dark:text-white"
                        role="status"
                      >
                        {emptyMessage}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {pagination && (serverPagination ? true : data.length >= 5) &&
        (loading ? (
          <div className="flex justify-between font-manrope">
            <div>
              <div className="w-20 h-8 rounded-lg skeleton-pulse" />
            </div>
            <div className="flex items-center gap-4">
              <div className="w-8 h-8 rounded-full skeleton-pulse" />
              {[1].map((_, i) => (
                <div key={i} className="w-8 h-8 rounded-lg skeleton-pulse" />
              ))}
              <div className="w-8 h-8 rounded-full skeleton-pulse" />
            </div>
          </div>
        ) : (
          (serverPagination
            ? serverPagination.totalCount > 0
            : data.length > 0) && (
            <div className="font-manrope flex flex-row sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex flex-row sm:flex-row items-center sm:items-center gap-4">
                <div className="w-40">
                  <Dropdown
                    name="rowsPerPage"
                    value={String(
                      serverPagination ? serverPagination.limit : rowsPerPage
                    )}
                    onChange={(e) => {
                      const newLimit = Number(e.target.value);
                      handlePageChangeInternal(1, newLimit);
                    }}
                    options={rowsPerPageOptions.map((option) => ({
                      value: String(option),
                      label: `${option} Per Page`,
                    }))}
                    placeholder="Select rows"
                    searchable={false}
                    className="text-sm min-h-[40px] whitespace-nowrap"
                  />
                </div>
                
                {/* Status Controls - Only show when selectable and statusOptions are provided */}
                {selectable && statusOptions.length > 0 && (
                  <>
                    <div className="w-40">
                      <Dropdown
                        name="statusSelect"
                        value={selectedStatus}
                        onChange={(e) => {
                          const value = e.target.value;
                          setSelectedStatus(Array.isArray(value) ? value[0] : value);
                        }}
                        options={statusOptions}
                        placeholder={statusDropdownPlaceholder}
                        searchable={false}
                        className={`text-sm min-h-[40px] whitespace-nowrap ${
                          !isStatusControlsEnabled ? 'opacity-50 pointer-events-none' : ''
                        }`}
                        disabled={!isStatusControlsEnabled}
                      />
                    </div>
                    <Button
                      label="Submit"
                      variant="primary"
                      onClick={handleStatusSubmit}
                      disabled={!isStatusControlsEnabled || !selectedStatus}
                      className={`whitespace-nowrap ${
                        !isStatusControlsEnabled || !selectedStatus 
                          ? 'opacity-50 cursor-not-allowed' 
                          : ''
                      }`}
                    />
                  </>
                )}
                
                {showCustomInput && (
                  <input
                    type="number"
                    value={customRowsPerPage}
                    onChange={(e) => setCustomRowsPerPage(e.target.value)}
                    onKeyDown={handleCustomRowsPerPageSubmit}
                    placeholder="Enter number"
                    min="1"
                    className="bg-white dark:bg-gray-800 border border-primary-border dark:border-gray-600 text-sm text-gray-700 dark:text-gray-200 px-3 py-2 rounded-full h-9 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-manrope"
                  />
                )}
                <span className="whitespace-nowrap text-sm font-normal text-[var(--color-secondary-300)] font-manrope">
                  Total:{" "}
                  {serverPagination ? serverPagination.totalCount : data.length}
                  {/* Show selected count when items are selected */}
                  {selectedRows.length > 0 && (
                    <span className="ml-2 text-primary font-medium">
                      | Selected: {selectedRows.length}
                    </span>
                  )}
                </span>
              </div>
              <div className="flex flex-row sm:flex-row items-center gap-2 sm:gap-4">
                <Button
                  label="Previous"
                  variant="outline"
                  className={`!bg-background-secondary dark:!bg-background-secondary border border-primary-border dark:border-dark-border transition-opacity duration-200 ${serverPagination
                      ? !serverPagination.hasPrevPage
                        ? 'opacity-50'
                        : 'opacity-100'
                      : currentPage === 1
                        ? 'opacity-50'
                        : 'opacity-100'
                    }`}
                  onClick={() =>
                    handlePageChangeInternal(
                      serverPagination
                        ? serverPagination.currentPage - 1
                        : currentPage - 1
                    )
                  }
                  disabled={
                    serverPagination
                      ? !serverPagination.hasPrevPage
                      : currentPage === 1
                  }
                />
                <span className="text-sm font-manrope text-secondary-300 text-center">
                  Page{" "}
                  {serverPagination
                    ? serverPagination.currentPage
                    : currentPage}{" "}
                  of {totalPages}
                </span>
                <Button
                  label="Next"
                  variant="outline"
                  className={` transition-opacity duration-200 ${serverPagination
                      ? !serverPagination.hasNextPage
                        ? 'opacity-50'
                        : 'opacity-100'
                      : currentPage === totalPages
                        ? 'opacity-50'
                        : 'opacity-100'
                    }`}
                  onClick={() =>
                    handlePageChangeInternal(
                      serverPagination
                        ? serverPagination.currentPage + 1
                        : currentPage + 1
                    )
                  }
                  disabled={
                    serverPagination
                      ? !serverPagination.hasNextPage
                      : currentPage === totalPages
                  }
                />
              </div>
            </div>
          )
        ))}

      {showDeleteModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-primary-lightest-900/50 backdrop-blur-sm">
          <div className="bg-white p-8 rounded-2xl w-[22%] flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <div className="text-lg font-semibold">Delete Confirmation</div>
              <span
                className="cursor-pointer w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200"
                onClick={() => setShowDeleteModal(false)}
              >
                <img src="icons/close.svg" alt="close" className="w-5 h-5" />
              </span>
            </div>
            <p>
              Are you sure you want to delete the selected {text}? This action
              cannot be undone.
            </p>
            <div className="flex gap-4">
              <Button
                label="Delete"
                onClick={handleConfirmDelete}
                variant="danger"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // If no header, return simple table
  if (!showHeader) {
    return tableContent;
  }

  // Return table with header
  return (
    <div
      className={`bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl font-manrope ${className || ""
        }`}
      style={{ fontFamily: "Manrope, sans-serif" }}
    >
      {/* Header Section */}
      <div
        className={`flex justify-between items-center gap-4 bg-background-secondary dark:bg-primary-dark-light rounded-t-3xl p-4 border-b border-b-primary-border  ${headerClassName || ""
          }`}
      >
        <div
          className="font-medium text-neutral-darker dark:text-surface font-manrope"
          style={{ fontFamily: "Manrope, sans-serif" }}
        >
          {headerTitle}
          {dateRange && (
            <span
              className="text-xs font-normal text-neutral-dark dark:text-surface ml-1 font-manrope"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              ({dateRange})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <TimeRangeSelector
            availableTimeRanges={availableTimeRanges}
            selectedTimeRange={selectedTimeRange}
            handleTimeRangeChange={onTimeRangeChange}
            timeRangeLabels={timeRangeLabels}
          />
          
          {/* Download Icon */}
          {showDownload && (
            <div className="relative group">
              <button
                className="w-8 h-8 rounded-full bg-white dark:bg-primary-dark flex justify-center items-center border border-primary-border dark:border-dark-border hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-all duration-300 hover:scale-110"
                onClick={handleDownload}
                aria-label="Download table data"
                type="button"
                title="Download Excel"
              >
                <img
                  alt="Download Excel"
                src="icons/excel-file.svg"
                  className="w-4 h-4 transition-all duration-300 [filter:var(--icon-color)]"
                />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div className="px-4 py-4">{tableContent}</div>
    </div>
  );
};

Table.propTypes = {
  data: PropTypes.arrayOf(PropTypes.object).isRequired,
  columns: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      render: PropTypes.func,
      priorityBadge: PropTypes.bool,
      align: PropTypes.oneOf(['left', 'center', 'right']),
      spacing: PropTypes.oneOfType([
        PropTypes.oneOf(['xs', 'sm', 'md', 'lg', 'xl']),
        PropTypes.string
      ]),
      compact: PropTypes.oneOfType([
        PropTypes.bool,
        PropTypes.oneOf(['tight', 'normal', 'loose'])
      ]),
      autoDateFormat: PropTypes.bool,
      icon: PropTypes.string,
      iconPosition: PropTypes.oneOf(['left', 'right']),
      iconSize: PropTypes.oneOfType([
        PropTypes.oneOf(['xs', 'sm', 'md', 'lg', 'xl']),
        PropTypes.string
      ]),
      iconClassName: PropTypes.string,
      abbreviate: PropTypes.bool,
      abbreviateClassName: PropTypes.string,
      className: PropTypes.string,
      valueClassName: PropTypes.string,
      sticky: PropTypes.oneOf(['left', 'right']),
      stickyOffset: PropTypes.number,
      width: PropTypes.number,
    })
  ),
  actions: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      onClick: PropTypes.func.isRequired,
      icon: PropTypes.string.isRequired,
    })
  ),
  sortable: PropTypes.bool,
  searchable: PropTypes.bool,
  pagination: PropTypes.bool,
  rowsPerPageOptions: PropTypes.arrayOf(PropTypes.number),
  initialRowsPerPage: PropTypes.number,
  onRowClick: PropTypes.func,
  onEdit: PropTypes.func,
  onDelete: PropTypes.func,
  onView: PropTypes.func,
  onPayment: PropTypes.func,
  onInactive: PropTypes.func,
  loading: PropTypes.bool,
  emptyMessage: PropTypes.string,
  serverPagination: PropTypes.shape({
    currentPage: PropTypes.number.isRequired,
    totalPages: PropTypes.number.isRequired,
    totalCount: PropTypes.number.isRequired,
    limit: PropTypes.number.isRequired,
    hasNextPage: PropTypes.bool.isRequired,
    hasPrevPage: PropTypes.bool.isRequired,
  }),
  onPageChange: PropTypes.func,
  showActions: PropTypes.bool,
  rowWrapper: PropTypes.func,
  text: PropTypes.string,
  // Title functionality props
  showHeader: PropTypes.bool,
  headerTitle: PropTypes.string,
  dateRange: PropTypes.string,
  headerClassName: PropTypes.string, // Custom className for header styling
  // Time range selector props
  availableTimeRanges: PropTypes.arrayOf(PropTypes.string),
  selectedTimeRange: PropTypes.string,
  onTimeRangeChange: PropTypes.func,
  timeRangeLabels: PropTypes.object, // New prop for customizable time range labels
  // Horizontal scroll props
  enableHorizontalScroll: PropTypes.bool,
  minColumnWidth: PropTypes.number,
  // Status change props
  statusOptions: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })),
  onStatusSubmit: PropTypes.func,
  statusDropdownPlaceholder: PropTypes.string,
  // Filter props
  showFilterDropdowns: PropTypes.bool,
  statusFilterOptions: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })),
  eventFilterOptions: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })),
  customFilterOptions: PropTypes.arrayOf(PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    options: PropTypes.arrayOf(PropTypes.shape({
      value: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
    })).isRequired,
  })),
  onStatusFilterChange: PropTypes.func,
  onEventFilterChange: PropTypes.func,
  onCustomFilterChange: PropTypes.func,
  onClearAllFilters: PropTypes.func,
  // Date formatting props
  autoDateFormat: PropTypes.bool,
  // Download props
  showDownload: PropTypes.bool,
  downloadFileName: PropTypes.string,
};

export default Table;