import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import VersionManager from '@/utils/VersionController';

interface CalendarProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string | null;
  name?: string;
  label?: string;
  selectionMode?: 'day' | 'month' | 'range' | 'month-range'; // Extended selection modes
  // Range-specific props
  startDate?: string;
  endDate?: string;
  onRangeChange?: (startDate: string, endDate: string) => void;
  version?: string;
}

const Calendar: React.FC<CalendarProps> = ({
  value,
  onChange,
  placeholder = 'Select Period',
  className = '',
  disabled = false,
  required = false,
  error = null,
  name = 'calendar',
  label,
  selectionMode = 'day',
  startDate,
  endDate,
  onRangeChange,
  version: versionProp,
}) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "calendar-component";
    const versionManager = VersionManager.getInstance();
    
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  const [isOpen, setIsOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(value ? new Date(value) : null);
  const [rangeStart, setRangeStart] = useState<Date | null>(startDate ? new Date(startDate) : null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(endDate ? new Date(endDate) : null);
  const [isSelectingEnd, setIsSelectingEnd] = useState(false);
  // Month range states
  const [monthRangeStart, setMonthRangeStart] = useState<Date | null>(
    startDate ? new Date(startDate + '-01') : null
  );
  const [monthRangeEnd, setMonthRangeEnd] = useState<Date | null>(
    endDate ? new Date(endDate + '-01') : null
  );
  const [isSelectingMonthEnd, setIsSelectingMonthEnd] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupPosition, setPopupPosition] = useState<{
    top: string;
    left: string;
    right?: string;
    bottom?: string;
  }>({ top: '0px', left: '0px' });

  // Close calendar when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const isClickInsideInput = calendarRef.current?.contains(target);
      const isClickInsidePopup = popupRef.current?.contains(target);
      
      // Only close if clicking outside both the input and the popup
      if (!isClickInsideInput && !isClickInsidePopup) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close calendar on Escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  // Calculate dynamic position when calendar opens
  useEffect(() => {
    if (isOpen && calendarRef.current) {
      const calculatePosition = () => {
        const inputRect = calendarRef.current!.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        // Estimated popup dimensions
        const popupWidth = 320;
        const popupHeight = 400;

        const spaceBelow = viewportHeight - inputRect.bottom;
        const spaceAbove = inputRect.top;
        const spaceRight = viewportWidth - inputRect.left;
        const spaceLeft = inputRect.right;

        const position: {
          top?: string;
          bottom?: string;
          left?: string;
          right?: string;
        } = {};

        // Vertical positioning (prefer above, then below)
        if (spaceAbove >= popupHeight || spaceAbove >= spaceBelow) {
          position.bottom = `${viewportHeight - inputRect.top - window.scrollY + 4}px`;
        } else {
          position.top = `${inputRect.bottom + window.scrollY + 4}px`;
        }

        // Horizontal positioning (prefer right-align, then left-align, then center)
        if (spaceLeft >= popupWidth) {
          position.right = `${viewportWidth - inputRect.right - window.scrollX}px`;
        } else if (spaceRight >= popupWidth) {
          position.left = `${inputRect.left + window.scrollX}px`;
        } else {
          // Center if neither side has enough space
          position.left = `${Math.max(10, (viewportWidth - popupWidth) / 2)}px`;
        }

        setPopupPosition(position as any);
      };

      // Calculate immediately with a small delay to ensure popup is rendered
      setTimeout(calculatePosition, 0);

      // Recalculate on scroll or resize
      const handleScroll = () => calculatePosition();
      const handleResize = () => calculatePosition();

      window.addEventListener('scroll', handleScroll, true);
      window.addEventListener('resize', handleResize);

      return () => {
        window.removeEventListener('scroll', handleScroll, true);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [isOpen]);

  // Get days in month
  const getDaysInMonth = (date: Date): number => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  // Get first day of month (0 = Sunday, 1 = Monday, etc.)
  const getFirstDayOfMonth = (date: Date): number => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  // Navigate to previous month
  const goToPreviousMonth = (): void => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  // Navigate to next month
  const goToNextMonth = (): void => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  // Handle date selection
  const handleDateSelect = (day: number): void => {
    const selectedDateObj = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);

    if (selectionMode === 'range') {
      if (!rangeStart || isSelectingEnd) {
        if (!rangeStart) {
          // Select start date
          setRangeStart(selectedDateObj);
          setRangeEnd(null);
          setIsSelectingEnd(true);
        } else {
          // Select end date
          const start = rangeStart;
          const end = selectedDateObj;

          // Ensure start is before end
          if (start <= end) {
            setRangeEnd(end);
            onRangeChange?.(start.toISOString().split('T')[0], end.toISOString().split('T')[0]);
          } else {
            setRangeStart(end);
            setRangeEnd(start);
            onRangeChange?.(end.toISOString().split('T')[0], start.toISOString().split('T')[0]);
          }
          setIsSelectingEnd(false);
          setIsOpen(false);
        }
      } else {
        // Reset and start new selection
        setRangeStart(selectedDateObj);
        setRangeEnd(null);
        setIsSelectingEnd(true);
      }
    } else {
      // Single date selection
      setSelectedDate(selectedDateObj);

      // Format date as YYYY-MM-DD for the input
      const formattedDate = selectedDateObj.toISOString().split('T')[0];

      // Create a synthetic event
      const syntheticEvent = {
        target: {
          name,
          value: formattedDate,
        },
      } as React.ChangeEvent<HTMLInputElement>;

      onChange(syntheticEvent);
      setIsOpen(false);
    }
  };

  // Handle year-month selection
  const handleMonthYearSelect = (year: number, month: number): void => {
    const selectedDateObj = new Date(year, month, 1);

    if (selectionMode === 'month-range') {
      if (!monthRangeStart || isSelectingMonthEnd) {
        if (!monthRangeStart) {
          // Select start month
          setMonthRangeStart(selectedDateObj);
          setMonthRangeEnd(null);
          setIsSelectingMonthEnd(true);
        } else {
          // Select end month
          const start = monthRangeStart;
          const end = selectedDateObj;

          // Ensure start is before end
          if (start <= end) {
            setMonthRangeEnd(end);
            onRangeChange?.(
              `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`,
              `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}`
            );
          } else {
            setMonthRangeStart(end);
            setMonthRangeEnd(start);
            onRangeChange?.(
              `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}`,
              `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`
            );
          }
          setIsSelectingMonthEnd(false);
          setIsOpen(false);
        }
      } else {
        // Reset and start new selection
        setMonthRangeStart(selectedDateObj);
        setMonthRangeEnd(null);
        setIsSelectingMonthEnd(true);
      }
    } else {
      // Single month selection
      setSelectedDate(selectedDateObj);
      setCurrentDate(selectedDateObj);

      // Format as YYYY-MM for month-only selection
      const formattedDate = `${year}-${String(month + 1).padStart(2, '0')}`;

      // Create a synthetic event
      const syntheticEvent = {
        target: {
          name,
          value: formattedDate,
      },
      } as React.ChangeEvent<HTMLInputElement>;

      onChange(syntheticEvent);
      setIsOpen(false);
    }
  };

  // Generate calendar days
  const generateCalendarDays = (): React.ReactNode[] => {
    const daysInMonth = getDaysInMonth(currentDate);
    const firstDay = getFirstDayOfMonth(currentDate);
    const days: React.ReactNode[] = [];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className='p-2' aria-hidden='true'></div>);
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const dayDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);

      const isSelected =
        selectionMode === 'range'
          ? false // Handle range selection separately
          : selectedDate &&
            selectedDate.getDate() === day &&
            selectedDate.getMonth() === currentDate.getMonth() &&
            selectedDate.getFullYear() === currentDate.getFullYear();

      const isRangeStart =
        selectionMode === 'range' &&
        rangeStart &&
        rangeStart.getDate() === day &&
        rangeStart.getMonth() === currentDate.getMonth() &&
        rangeStart.getFullYear() === currentDate.getFullYear();

      const isRangeEnd =
        selectionMode === 'range' &&
        rangeEnd &&
        rangeEnd.getDate() === day &&
        rangeEnd.getMonth() === currentDate.getMonth() &&
        rangeEnd.getFullYear() === currentDate.getFullYear();

      const isInRange =
        selectionMode === 'range' &&
        rangeStart &&
        rangeEnd &&
        dayDate >= rangeStart &&
        dayDate <= rangeEnd;

      const isToday =
        new Date().getDate() === day &&
        new Date().getMonth() === currentDate.getMonth() &&
        new Date().getFullYear() === currentDate.getFullYear();

      let dayClass =
        'p-2 text-sm text-center hover:bg-gray-100 transition-colors cursor-pointer focus:outline-none focus:ring-primary focus:ring-offset-1 ';

      if (selectionMode === 'range') {
        if (isRangeStart && isRangeEnd) {
          // Single day range
          dayClass += 'bg-primary text-white hover:bg-primary/90 rounded';
        } else if (isRangeStart) {
          dayClass += 'bg-primary text-white hover:bg-primary/90 rounded-l';
        } else if (isRangeEnd) {
          dayClass += 'bg-primary text-white hover:bg-primary/90 rounded-r';
        } else if (isInRange) {
          dayClass += 'bg-primary/20 text-primary';
        } else if (isToday) {
          dayClass += 'border border-primary text-primary rounded';
        } else {
          dayClass += 'text-gray-700 hover:text-gray-900 rounded';
        }
      } else {
        if (isSelected) {
          dayClass += 'bg-primary text-white hover:bg-primary/90 rounded';
        } else if (isToday) {
          dayClass += 'bg-primary text-white rounded';
        } else {
          dayClass += 'text-gray-700 hover:text-gray-900 rounded';
        }
      }

      days.push(
        <span
          key={day}
          onClick={() => handleDateSelect(day)}
          className={dayClass}
          aria-label={`Select ${day} ${currentDate.toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
          })}`}
          aria-pressed={Boolean(isSelected || isRangeStart || isRangeEnd)}
          role='button'
          tabIndex={0}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleDateSelect(day);
            }
          }}
        >
          {day}
        </span>
      );
    }

    return days;
  };

  // Format display value
  const formatDisplayValue = (): string => {
    if (selectionMode === 'month-range') {
      if (monthRangeStart && monthRangeEnd) {
        const startFormatted = monthRangeStart.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
        });
        const endFormatted = monthRangeEnd.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
        });
        return `${startFormatted} - ${endFormatted}`;
      } else if (monthRangeStart) {
        return (
          monthRangeStart.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
          }) + ' - ...'
        );
      }
      return '';
    } else if (selectionMode === 'range') {
      if (rangeStart && rangeEnd) {
        const startFormatted = rangeStart.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
        const endFormatted = rangeEnd.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
        return `${startFormatted} - ${endFormatted}`;
      } else if (rangeStart) {
        return (
          rangeStart.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }) + ' - ...'
        );
      }
      return '';
    } else if (selectedDate) {
      if (selectionMode === 'month') {
        return selectedDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
        });
      } else {
        return selectedDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
      }
    }
    return '';
  };

  const toggleCalendar = (): void => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const inputValue = e.target.value;

    let parsedDate: Date;

    if (selectionMode === 'month') {
      // For month mode, expect YYYY-MM format
      const monthMatch = inputValue.match(/^(\d{4})-(\d{2})$/);
      if (monthMatch) {
        const year = parseInt(monthMatch[1]);
        const month = parseInt(monthMatch[2]) - 1; // Month is 0-based
        parsedDate = new Date(year, month, 1);
      } else {
        // Try to parse as a regular date and extract year/month
        parsedDate = new Date(inputValue);
      }
    } else {
      // For day mode, parse normally
      parsedDate = new Date(inputValue);
    }

    if (!isNaN(parsedDate.getTime())) {
      // Valid date entered
      setSelectedDate(parsedDate);
      onChange(e);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleCalendar();
    }
  };

  // Generate year options for month-year selector
  const generateYearOptions = (): number[] => {
    const currentYear = new Date().getFullYear();
    const startYear = currentYear - 50;
    const endYear = currentYear + 10;
    const years: number[] = [];

    for (let year = startYear; year <= endYear; year++) {
      years.push(year);
    }

    return years;
  };

  // Generate month options
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label htmlFor={`${name}-input`} className='block text-sm font-medium text-primary mb-2'>
          {label}
          {required && <span className='text-red-500 ml-1'>*</span>}
        </label>
      )}
      <div className='relative w-full' ref={calendarRef}>
        <div className='relative w-full'>
          <input
            id={`${name}-input`}
            type='text'
            name={name}
            value={formatDisplayValue()}
            placeholder={placeholder}
            className={`w-full py-3 px-4 border border-primary-border dark:border-gray-600 rounded-full text-base dark:text-white placeholder-gray-500 dark:placeholder-gray-400 dark:bg-gray-800 ${
              error ? 'border-red-300 dark:border-red-400' : ''
            } ${
              disabled ? 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500' : ''
            } pr-14 focus:outline-none focus:ring-offset-1 focus:text-primary`}
            disabled={disabled}
            required={required}
            onChange={handleInputChange}
            aria-expanded={isOpen}
            aria-haspopup='true'
            aria-describedby={error ? `${name}-error` : undefined}
          />
          <div className='absolute inset-y-0 right-3 flex items-center'>
            <span
              className={`bg-primary rounded-full p-2 w-8 h-8 flex items-center justify-center cursor-pointer transition-all duration-200 focus:outline-none focus:ring-primary focus:ring-offset-1 ${
                isOpen ? 'border-0' : 'border border-primary'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={toggleCalendar}
              onKeyDown={handleKeyDown}
              role='button'
              tabIndex={0}
              aria-label='Toggle calendar'
              aria-expanded={isOpen}
            >
              <svg
                className='w-4 h-4 text-white'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
                aria-hidden='true'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z'
                />
              </svg>
            </span>
          </div>
        </div>

        {/* Calendar Popup - Dynamic positioning */}
        {isOpen &&
          createPortal(
            <div className='fixed inset-0 z-[9998] pointer-events-none'>
              <div
                className='fixed inset-0 z-[9997] pointer-events-auto'
                onClick={(e) => {
                  // Only close if clicking directly on the backdrop, not on children
                  if (e.target === e.currentTarget) {
                    setIsOpen(false);
                  }
                }}
              />
              <div
                ref={popupRef}
                className='absolute bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-[9999] min-w-[280px] pointer-events-auto max-w-sm'
                style={popupPosition}
                role='dialog'
                aria-modal='true'
                aria-label='Date picker'
                onClick={(e) => e.stopPropagation()}
              >
                {/* Calendar Header */}
                {selectionMode === 'day' && (
                  <div className='flex items-center justify-between p-4 border-b border-gray-200'>
                    <span
                      onClick={goToPreviousMonth}
                      className='p-1 hover:bg-gray-100 text-center rounded focus:outline-none focus:ring-primary focus:ring-offset-1 cursor-pointer'
                      aria-label='Previous month'
                      role='button'
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          goToPreviousMonth();
                        }
                      }}
                    >
                      <svg
                        className='w-5 h-5 text-gray-600'
                        fill='none'
                        stroke='currentColor'
                        viewBox='0 0 24 24'
                        aria-hidden='true'
                      >
                        <path
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          strokeWidth={2}
                          d='M15 19l-7-7 7-7'
                        />
                      </svg>
                    </span>
                    <h2 className='text-lg font-semibold text-gray-900'>
                      {currentDate.toLocaleDateString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </h2>
                    <span
                      onClick={goToNextMonth}
                      className='p-1 hover:bg-gray-100 text-center rounded focus:outline-none focus:ring-primary focus:ring-offset-1 cursor-pointer'
                      aria-label='Next month'
                      role='button'
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          goToNextMonth();
                        }
                      }}
                    >
                      <svg
                        className='w-5 h-5 text-gray-600'
                        fill='none'
                        stroke='currentColor'
                        viewBox='0 0 24 24'
                        aria-hidden='true'
                      >
                        <path
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          strokeWidth={2}
                          d='M9 5l7 7-7 7'
                        />
                      </svg>
                    </span>
                  </div>
                )}

                {/* Calendar Grid or Month-Year Selector */}
                <div className='p-4'>
                  {selectionMode === 'month' || selectionMode === 'month-range' ? (
                    // Month-Year Selector
                    <div className='space-y-4'>
                      {/* Year Selector */}
                      <div>
                        <label className='block text-sm font-medium text-primary mb-2'>Year</label>
                        <select
                          value={currentDate.getFullYear()}
                          onChange={e =>
                            setCurrentDate(
                              new Date(parseInt(e.target.value), currentDate.getMonth(), 1)
                            )
                          }
                          className='w-full p-2 border border-primary-border rounded-md focus:outline-none focus:ring-primary focus:border-primary'
                        >
                          {generateYearOptions().map(year => (
                            <option key={year} value={year}>
                              {year}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Month Selector */}
                      <div>
                        <label className='block text-sm font-medium text-primary mb-2'>Month</label>
                        <div className='grid grid-cols-3 gap-2'>
                          {monthNames.map((month, index) => {
                            const monthDate = new Date(currentDate.getFullYear(), index, 1);

                            let isSelected = false;
                            let isRangeStart = false;
                            let isRangeEnd = false;
                            let isInRange = false;

                            if (selectionMode === 'month-range') {
                              isRangeStart = Boolean(
                                monthRangeStart &&
                                  monthRangeStart.getMonth() === index &&
                                  monthRangeStart.getFullYear() === currentDate.getFullYear()
                              );

                              isRangeEnd = Boolean(
                                monthRangeEnd &&
                                  monthRangeEnd.getMonth() === index &&
                                  monthRangeEnd.getFullYear() === currentDate.getFullYear()
                              );

                              isInRange = Boolean(
                                monthRangeStart &&
                                  monthRangeEnd &&
                                  monthDate >= monthRangeStart &&
                                  monthDate <= monthRangeEnd
                              );
                            } else {
                              isSelected = Boolean(
                                selectedDate &&
                                  selectedDate.getMonth() === index &&
                                  selectedDate.getFullYear() === currentDate.getFullYear()
                              );
                            }

                            let monthClass =
                              'p-2 text-sm text-center transition-colors cursor-pointer focus:outline-none focus:ring-primary focus:ring-offset-1 ';

                            if (selectionMode === 'month-range') {
                              if (isRangeStart && isRangeEnd) {
                                // Single month range
                                monthClass += 'bg-primary text-white hover:bg-primary/90 rounded';
                              } else if (isRangeStart) {
                                monthClass += 'bg-primary text-white hover:bg-primary/90 rounded-l';
                              } else if (isRangeEnd) {
                                monthClass += 'bg-primary text-white hover:bg-primary/90 rounded-r';
                              } else if (isInRange) {
                                monthClass += 'bg-primary/20 text-primary';
                              } else {
                                monthClass +=
                                  'text-gray-700 hover:bg-gray-100 hover:text-gray-900 rounded';
                              }
                            } else {
                              if (isSelected) {
                                monthClass += 'bg-primary text-white hover:bg-primary/90 rounded';
                              } else {
                                monthClass +=
                                  'text-gray-700 hover:bg-gray-100 hover:text-gray-900 rounded';
                              }
                            }

                            return (
                              <span
                                key={month}
                                onClick={() =>
                                  handleMonthYearSelect(currentDate.getFullYear(), index)
                                }
                                className={monthClass}
                                aria-label={`Select ${month} ${currentDate.getFullYear()}`}
                                aria-pressed={Boolean(isSelected || isRangeStart || isRangeEnd)}
                                role='button'
                                tabIndex={0}
                                onKeyDown={e => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleMonthYearSelect(currentDate.getFullYear(), index);
                                  }
                                }}
                              >
                                {month.slice(0, 3)}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Day Selector (original calendar)
                    <>
                      {/* Days of Week Header */}
                      <div className='grid grid-cols-7 gap-1 mb-2'>
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                          <div
                            key={day}
                            className='p-2 text-center text-sm font-medium text-gray-500'
                          >
                            {day}
                          </div>
                        ))}
                      </div>

                      {/* Calendar Days */}
                      <div className='grid grid-cols-7 gap-1'>{generateCalendarDays()}</div>
                    </>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>

      {/* Error message */}
      {error && (
        <div
          id={`${name}-error`}
          className='mt-1 text-sm text-red-600 dark:text-red-400'
          role='alert'
        >
          {error}
        </div>
      )}
    </div>
  );
};

export default Calendar;
