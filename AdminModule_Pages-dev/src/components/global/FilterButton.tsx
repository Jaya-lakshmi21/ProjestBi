import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface FilterOption {
  id: string;
  label: string;
  value: any;
}

interface TableData {
  [key: string]: string | number | boolean | null | undefined;
}

interface FilterButtonProps {
    onClick?: () => void;
    disabled?: boolean;
    variant?: "default" | "primary" | "secondary" | "outline";
    size?: "sm" | "md" | "lg";
    className?: string;
    children?: React.ReactNode;
    showIcon?: boolean;
    iconSrc?: string;
    label?: string;
    active?: boolean;
    // Filter dropdown props - only these are needed
    showFilterDropdown?: boolean;
    filterOptions?: FilterOption[];
    onApply?: (selectedIds: string[]) => void;
    appliedFilters?: string[]; // Currently applied filters (to show persistent selection)
    tableData?: TableData[]; // Table data for searching actual values
    searchPlaceholder?: string;
    applyLabel?: string;
    clearLabel?: string;
    autoDateFormat?: boolean; // new prop for automatic date formatting
}

const FilterButton: React.FC<FilterButtonProps> = ({
  onClick,
  disabled = false,
  variant = 'default',
  size = 'md',
  className = '',
  showIcon = true,
  iconSrc = 'icons/filter.svg',
  label = 'Filter',
  active = false,
  // Filter dropdown props - simplified
  showFilterDropdown = false,
  filterOptions = [],
  onApply,
  appliedFilters = [],
  tableData = [],
  searchPlaceholder = 'Search in data',
  applyLabel = 'Apply',
  clearLabel = 'Clear selected',
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [localSelectedFilters, setLocalSelectedFilters] = useState<string[]>([]);
  const [dropdownStyles, setDropdownStyles] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const baseClasses =
    'inline-flex items-center justify-center gap-2 rounded-full font-manrope font-medium transition-all duration-200 focus:outline-none ';

  const variantClasses = {
    default: `bg-white dark:bg-primary-dark text-neutral-darker dark:text-white border border-primary-border dark:border-dark-border hover:bg-background-secondary dark:hover:bg-primary-dark-light ${
      active ? 'bg-background-secondary dark:bg-primary-dark-light' : ''
    }`,
    primary: 'bg-secondary border border-secondary text-white hover:bg-secondary-dark',
    secondary:
      'bg-background-secondary dark:bg-primary-dark-light border border-primary-border dark:border-dark-border text-neutral-darker dark:text-white hover:bg-primary-50 dark:hover:bg-primary-dark ',
    outline:
      'bg-transparent border border-primary-border dark:border-dark-border text-neutral-darker dark:text-white hover:bg-background-secondary dark:hover:bg-primary-dark-light ',
  };

  const sizeClasses = {
    sm: 'px-3 py-2 text-xs gap-1.5 h-10',
    md: 'px-4 py-3 text-sm gap-2 h-12',
    lg: 'px-5 py-3 text-base gap-2.5 h-14',
  };

  // Icon size classes
  const iconSizeClasses = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-4 h-4',
  };

  // Disabled classes
  const disabledClasses = disabled
    ? 'opacity-50 cursor-not-allowed hover:bg-current'
    : 'cursor-pointer';

  const buttonClasses =
    `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${disabledClasses} ${className}`.trim();

  // Handle dropdown outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync local filters with applied filters when dropdown opens
  useEffect(() => {
    if (isDropdownOpen) {
      // Load the currently applied filters when opening
      setLocalSelectedFilters(appliedFilters);
    } else {
      // Reset search when closing
      setSearchTerm('');
    }
  }, [isDropdownOpen, appliedFilters]);

  // Recalculate position on window resize and scroll
  useEffect(() => {
    if (isDropdownOpen) {
      const handleResize = () => {
        calculateDropdownPosition();
      };

      const handleScroll = () => {
        calculateDropdownPosition();
      };

      window.addEventListener('resize', handleResize);
      window.addEventListener('scroll', handleScroll, true);
      return () => {
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('scroll', handleScroll, true);
      };
    }
  }, [isDropdownOpen]);

  // Calculate optimal dropdown position to avoid going off-screen
  const calculateDropdownPosition = () => {
    if (!buttonRef.current) return;

    const buttonRect = buttonRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.scrollY || window.pageYOffset;
    const dropdownWidth = 320; // minWidth from dropdown
    const dropdownHeight = 400; // approximate max height
    const safeMargin = 16;

    // Calculate vertical position (top or bottom)
    const spaceBelow = viewportHeight - buttonRect.bottom;
    const spaceAbove = buttonRect.top;
    const shouldOpenUpwards =
      spaceBelow < dropdownHeight + safeMargin && spaceAbove > dropdownHeight + safeMargin;
    const vertical = shouldOpenUpwards ? 'top' : 'bottom';

    let top = shouldOpenUpwards
      ? buttonRect.top + scrollY - dropdownHeight - safeMargin / 2
      : buttonRect.bottom + scrollY + safeMargin / 2;

    // Calculate horizontal position (left or right)
    const spaceRight = viewportWidth - buttonRect.right;
    const spaceLeft = buttonRect.left;
    let left = buttonRect.left + scrollX;

    if (spaceRight < dropdownWidth && spaceLeft > dropdownWidth) {
      left = buttonRect.right + scrollX - dropdownWidth;
    }

    // Clamp inside viewport margins
    const minLeft = scrollX + safeMargin;
    const maxLeft = scrollX + viewportWidth - dropdownWidth - safeMargin;
    left = Math.min(Math.max(left, minLeft), Math.max(minLeft, maxLeft));

    const maxDropdownHeight = viewportHeight - safeMargin * 2;
    if (vertical === 'top') {
      top = Math.max(top, scrollY + safeMargin);
    } else {
      const maxTop = scrollY + viewportHeight - Math.min(dropdownHeight, maxDropdownHeight) - safeMargin;
      top = Math.min(top, maxTop);
    }

    setDropdownStyles({ top, left });
  };

  const handleButtonClick = () => {
    if (showFilterDropdown) {
      if (!isDropdownOpen) {
        // Calculate position before opening
        calculateDropdownPosition();
      }
      setIsDropdownOpen(!isDropdownOpen);
    }
    onClick?.();
  };

  const handleFilterToggle = (filterId: string) => {
    const newSelectedFilters = localSelectedFilters.includes(filterId)
      ? localSelectedFilters.filter(id => id !== filterId)
      : [...localSelectedFilters, filterId];

    setLocalSelectedFilters(newSelectedFilters);
  };

  const handleApply = () => {
    onApply?.(localSelectedFilters);
    setIsDropdownOpen(false);
    // Don't reset - let the appliedFilters prop control the state
  };

  const handleClearSelected = () => {
    setLocalSelectedFilters([]);
  };

  // Search through table data to find matching values
  const getFilteredOptions = () => {
    if (!searchTerm.trim()) {
      return filterOptions;
    }

    const searchLower = searchTerm.toLowerCase();

    // Get unique values from table data for each column
    const optionsWithData = filterOptions.map(option => {
      const columnValues = tableData
        .map(row => row[option.id])
        .filter(value => value !== null && value !== undefined)
        .map(value => String(value).toLowerCase())
        .filter(value => value.includes(searchLower));

      return {
        ...option,
        hasMatchingData: columnValues.length > 0,
      };
    });

    // Return options that either match by label OR have matching data
    return optionsWithData.filter(
      option => option.label.toLowerCase().includes(searchLower) || option.hasMatchingData
    );
  };

  const filteredOptions = getFilteredOptions();

  return (
    <div className='relative'>
      <button
        ref={buttonRef}
        type='button'
        onClick={handleButtonClick}
        disabled={disabled}
        className={buttonClasses}
        aria-label={label}
        style={{ fontFamily: 'Manrope, sans-serif' }}
      >
        {showIcon && <img src={iconSrc} alt='Filter' className={iconSizeClasses[size]} />}
        {appliedFilters.length > 0 && (
          <span className='ml-1 bg-secondary text-white text-xs rounded-full px-2 py-0.5 min-w-[20px] h-5 flex items-center justify-center'>
            {appliedFilters.length}
          </span>
        )}
      </button>

      {/* Filter Dropdown */}
      {showFilterDropdown &&
        isDropdownOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            className='fixed w-80 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-xl shadow-lg z-[9999]'
            style={{
              minWidth: '320px',
              maxWidth: '320px',
              top: dropdownStyles.top,
              left: dropdownStyles.left,
            }}
          >
            {/* Search Input */}
            <div className='p-3 border-b border-primary-border dark:border-dark-border'>
              <div className='relative'>
                <input
                  type='text'
                  placeholder={searchPlaceholder}
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className='w-full px-4 py-2 pr-10 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg text-sm text-neutral-darker dark:text-white placeholder-neutral dark:placeholder-neutral focus:outline-none focus:ring-2 focus:ring-primary'
                />
                <div className='absolute right-3 top-2.5'>
                  <img src='icons/search-icon.svg' alt='Search' className='w-4 h-4 text-neutral' />
                </div>
              </div>
            </div>

            {/* Filter Options List */}
            <div className='max-h-60 overflow-y-auto'>
              {filteredOptions.length > 0 ? (
                filteredOptions.map(option => (
                  <div
                    key={option.id}
                    className={`px-4 py-3 cursor-pointer border-b border-primary-border dark:border-dark-border last:border-b-0 hover:bg-primary-lightest dark:hover:bg-primary-dark-light ${
                      localSelectedFilters.includes(option.id)
                        ? 'bg-primary-lightest dark:bg-primary-dark-light'
                        : ''
                    }`}
                    onClick={() => handleFilterToggle(option.id)}
                  >
                    <div className='flex items-center gap-3'>
                      <div className='relative'>
                        <input
                          type='checkbox'
                          checked={localSelectedFilters.includes(option.id)}
                          onChange={() => handleFilterToggle(option.id)}
                          className='w-4 h-4 text-secondary bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded focus:ring-secondary focus:ring-2'
                        />
                        {localSelectedFilters.includes(option.id) && (
                          <div className='absolute inset-0 flex items-center justify-center'>
                            <svg
                              className='w-3 h-3 text-white'
                              fill='currentColor'
                              viewBox='0 0 20 20'
                            >
                              <path
                                fillRule='evenodd'
                                d='M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z'
                                clipRule='evenodd'
                              />
                            </svg>
                          </div>
                        )}
                      </div>
                      <span className='text-sm font-medium text-neutral-darker dark:text-white'>
                        {option.label}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className='px-4 py-3 text-sm text-neutral dark:text-neutral'>
                  No options found
                </div>
              )}
            </div>

            {/* Actions */}
            <div className='p-3 border-t border-primary-border dark:border-dark-border'>
              <button
                onClick={handleApply}
                className='w-full bg-secondary text-white py-2 px-4 rounded-lg font-medium hover:bg-secondary-dark transition-colors'
              >
                {applyLabel}
              </button>
              {localSelectedFilters.length > 0 && (
                <div className='flex justify-between items-center mt-3'>
                  <span className='text-sm text-neutral-darker dark:text-neutral'>
                    Selected: {localSelectedFilters.length}
                  </span>
                  <button
                    onClick={handleClearSelected}
                    className='text-sm text-secondary hover:text-secondary-dark font-medium'
                  >
                    {clearLabel}
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

FilterButton.propTypes = {
  onClick: PropTypes.func,
  disabled: PropTypes.bool,
  variant: PropTypes.oneOf(['default', 'primary', 'secondary', 'outline']),
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
  className: PropTypes.string,
  children: PropTypes.node,
  showIcon: PropTypes.bool,
  iconSrc: PropTypes.string,
  label: PropTypes.string,
  active: PropTypes.bool,
  // Filter dropdown props - simplified
  showFilterDropdown: PropTypes.bool,
  filterOptions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      value: PropTypes.any,
    })
  ),
  onApply: PropTypes.func,
  appliedFilters: PropTypes.arrayOf(PropTypes.string),
  tableData: PropTypes.arrayOf(PropTypes.object),
  searchPlaceholder: PropTypes.string,
  applyLabel: PropTypes.string,
  clearLabel: PropTypes.string,
};

export default FilterButton;
