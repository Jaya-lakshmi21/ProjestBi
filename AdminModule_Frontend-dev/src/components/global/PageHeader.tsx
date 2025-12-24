import React, { useState, useRef, useEffect } from 'react';
import Button from '@components/global/Button';
import PropTypes from 'prop-types';
import Calendar from '@components/global/Calendar';
import RangePickerComponent from '../RangePicker/RangePicker';

interface MenuItem {
  id: string;
  label: string;
  isDestructive?: boolean;
  link?: string;
}

interface ButtonConfig {
  id?: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'primarysmall' | 'danger' | 'warning';
  onClick?: () => void;
  disabled?: boolean;
}

interface CalendarConfig {
  id: string;
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string | null;
  name?: string;
  type?: 'single' | 'range' | 'month' | 'month-range'; // Picker type
  // Range-specific props
  startDate?: string;
  endDate?: string;
  onRangeChange?: (startDate: string, endDate: string) => void;
}

interface RangePickerConfig {
  onChange?: (dates: any, dateStrings: [string, string]) => void;
  defaultValue?: [any, any];
  dateFormat?: string;
  picker?: 'time' | 'date' | 'week' | 'month' | 'quarter' | 'year';
}

interface HeaderProps {
    title: string;
    subtitle?: string;
    buttonsLabel?: string; // Deprecated: use buttons array instead
    variant?:
        | "primary"
        | "secondary"
        | "outline"
        | "primarysmall"
        | "danger"
        | "warning";
    size?: string;
    buttons?: ButtonConfig[]; // New: supports multiple buttons
    buttonsPosition?: "left" | "right"; // Controls which side buttons appear (default: 'right')
    buttonsAlignment?: "start" | "center" | "end"; // Controls alignment within button group (default: 'start')
    menuItems?: MenuItem[];
    onMenuItemClick?: (itemId: string) => void;
    showMenu?: boolean;
    onClick?: () => void;
    showDropdown?: boolean;
    onBackClick?: () => void;
    headerContent?: React.ReactNode;
    rightImageSrc?: string;
    onRightImageClick?: () => void;
    backButtonText?: string;
    profileInitials?: string;
    showProfileInitials?: boolean;
    unitName?: string;
    editMode?: boolean;
    editedUnitName?: string;
    onUnitNameChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
    status?: string;
    verticalLayout?: boolean;
    datePickers?: CalendarConfig[];
    // New props for date management
    selectedDate?: string;
    onDateChange?: (date: string) => void;
    showDatePicker?: boolean;
    datePickerLabel?: string;
    datePickerPlaceholder?: string;
    datePickerClassName?: string;
    datePickerWidth?: string;
    showDatePickerLabel?: boolean;
    // RangePicker props
    rangePicker?: RangePickerConfig;
    showRangePicker?: boolean;
    autoDateFormat?: boolean; // new prop for automatic date formatting
}

const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  buttonsLabel,
  variant,
  buttons = [],
  buttonsPosition = 'right',
  buttonsAlignment = 'start',
  menuItems = [],
  onMenuItemClick,
  showMenu,
  onClick,
  showDropdown = true,
  onBackClick,
  headerContent,
  rightImageSrc,
  onRightImageClick,
  backButtonText,
  profileInitials,
  showProfileInitials = false,
  unitName,
  editMode,
  editedUnitName,
  onUnitNameChange,
  status,
  verticalLayout = false,
  datePickers = [],
  // New props for date management
  selectedDate,
  onDateChange,
  showDatePicker = false,
  datePickerLabel = 'Select Date',
  datePickerPlaceholder = 'Choose a date',
  datePickerClassName,
  datePickerWidth = 'w-40',
  showDatePickerLabel = true,
  // RangePicker props
  rangePicker,
  showRangePicker = false,
}) => {
  const [showEditMenu, setShowEditMenu] = useState(false);
  const [editMenuPosition, setEditMenuPosition] = useState({ x: 0, y: 0 });
  const editMenuRef = useRef<HTMLDivElement>(null);
  const dropdownIconRef = useRef<HTMLSpanElement>(null);

  const handleMenuClick = (e: React.MouseEvent<HTMLSpanElement>) => {
    const menuIconRect = e.currentTarget.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Calculate menu dimensions (approximate)
    const menuWidth = 150; // min-w-[150px] from className
    const menuHeight = menuItems.length * 48 + 16; // Approximate height based on items

    // Position menu so its right edge aligns with the right edge of the icon
    let x = menuIconRect.right - menuWidth;
    let y = menuIconRect.bottom + 5;

    // Adjust horizontal position if menu would go off-screen to the left
    if (x < 10) {
      x = 10; // Minimum margin from left edge
    }

    // Adjust vertical position if menu would go off-screen below
    if (y + menuHeight > viewportHeight) {
      y = menuIconRect.top - menuHeight - 5; // Position above the icon
    }

    // Final check to ensure menu stays within viewport
    x = Math.max(10, Math.min(x, viewportWidth - menuWidth - 10));
    y = Math.max(10, Math.min(y, viewportHeight - menuHeight - 10));

    setEditMenuPosition({ x, y });
    setShowEditMenu(true);
  };

  const handleMenuItemClickWithLink = (item: MenuItem) => {
    if (item.link) {
      window.location.href = item.link;
    } else if (onMenuItemClick) {
      onMenuItemClick(item.id);
    }
    setShowEditMenu(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        editMenuRef.current &&
        !editMenuRef.current.contains(event.target as Node) &&
        dropdownIconRef.current &&
        !dropdownIconRef.current.contains(event.target as Node)
      ) {
        setShowEditMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const getStatusBadgeClasses = (status: string | undefined) => {
    const baseClasses = 'px-4 py-1.5 rounded-full text-sm font-medium';
    switch (status?.toLowerCase()) {
      case 'approved':
        return `${baseClasses} bg-secondary text-secondary`;
      case 'pending':
        return `${baseClasses} bg-warning text-warning-alt`;
      case 'rejected':
        return `${baseClasses} bg-danger text-danger-alt`;
      case 'cancelled':
        return `${baseClasses} bg-danger text-danger-alt`;
      case 'active':
        return `${baseClasses} bg-positive text-positive-alt`;
      case 'prepaid':
        return `${baseClasses} bg-positive text-positive-alt`;
      case 'postpaid':
        return `${baseClasses} bg-warning text-warning-alt`;
      default:
        return `${baseClasses} bg-text-secondary dark:text-text-tertiary`;
    }
  };

  const getButtonsAlignmentClasses = () => {
    switch (buttonsAlignment) {
      case 'center':
        return 'justify-center';
      case 'end':
        return 'justify-end';
      default:
        return 'justify-start';
    }
  };

  // Render buttons component
  const renderButtons = () => {
    if (buttons.length > 0) {
      return (
        <div className={`flex items-center gap-2 ${getButtonsAlignmentClasses()}`}>
          {buttons.map((button, index) => (
            <Button
              key={button.id || `button-${index}`}
              label={button.label}
              variant={button.variant || 'primary'}
              onClick={button.onClick}
              disabled={button.disabled}
            />
          ))}
        </div>
      );
    }

    // Single button support (backward compatibility)
    if (buttonsLabel) {
      return <Button label={buttonsLabel} variant={variant} onClick={onClick} />;
    }

    return null;
  };

  return (
    <div className='flex justify-between items-center w-full'>
      <div className='flex flex-col-reverse items-start justify-center gap-2 text-base'>
        {onBackClick && (
          <div
            className='flex flex-row items-center gap-2 justify-center rounded-lg cursor-pointer'
            onClick={onBackClick}
          >
            <span className='flex items-center justify-center w-8 h-5 bg-background-secondary dark:bg-primary-dark-light rounded-lg cursor-pointer transition-all'>
              <img src='icons/arrow-back.svg' alt='back' className='w-4 h-4 filter dark:invert' />
            </span>
            <span className='text-xs text-text-secondary dark:text-text-tertiary font-medium'>
              {backButtonText || `Back to ${title}`}
            </span>
          </div>
        )}
        {showProfileInitials && (
          <div>
            <div className='w-10 h-10 bg-primary text-white rounded-full flex items-center justify-center font-semibold'>
              {profileInitials || 'UN'}
            </div>
          </div>
        )}
        {unitName && (
          <div className='flex flex-col gap-2'>
            <h1 className='text-base font-semibold text-text-primary dark:text-white m-0'>
              {editMode ? (
                <input
                  type='text'
                  name='UnitName'
                  value={editedUnitName || ''}
                  onChange={onUnitNameChange}
                  className='bg-transparent border-none outline-none text-xl font-black text-text-primary dark:text-white'
                />
              ) : (
                unitName
              )}
            </h1>
            {status && (
              <div className='flex items-center'>
                <span className={getStatusBadgeClasses(status)}>{status}</span>
              </div>
            )}
          </div>
        )}
        <h1 className='text-xl font-black text-text-primary dark:text-white m-0'>{title}</h1>
        {subtitle && (
          <p className='text-sm text-text-secondary dark:text-text-tertiary m-0'>{subtitle}</p>
        )}
        {/* Render buttons on left side if buttonsPosition is 'left' */}
        {buttonsPosition === 'left' && renderButtons()}
      </div>

      <div
        className={`flex items-center gap-4 header-right ${
          editMode
            ? 'bg-background-secondary dark:bg-primary-dark-light p-2 px-4 rounded-lg border border-primary-border dark:border-dark-border transition-all duration-300'
            : ''
        } ${verticalLayout ? 'flex-col-reverse items-end gap-2' : ''}`}
      >
        {datePickers.length > 0 && (
          <div className='flex items-center gap-3'>
            {datePickers.map(datePicker => {
              const pickerType = datePicker.type || 'single';
              const baseWidth =
                pickerType === 'range'
                  ? 'w-64'
                  : pickerType === 'month-range'
                    ? 'w-56'
                    : pickerType === 'month'
                      ? 'w-40'
                      : 'w-32';

              return (
                <Calendar
                  key={datePicker.id}
                  value={datePicker.value}
                  onChange={datePicker.onChange}
                  placeholder={
                    datePicker.placeholder ||
                    (pickerType === 'range'
                      ? 'Select date range'
                      : pickerType === 'month-range'
                        ? 'Select month range'
                        : pickerType === 'month'
                          ? 'Select month'
                          : 'Select date')
                  }
                  className={datePicker.className || baseWidth}
                  disabled={datePicker.disabled}
                  required={datePicker.required}
                  error={datePicker.error}
                  name={datePicker.name || datePicker.id}
                  label={datePicker.label}
                  selectionMode={pickerType === 'single' ? 'day' : pickerType}
                  startDate={datePicker.startDate}
                  endDate={datePicker.endDate}
                  onRangeChange={datePicker.onRangeChange}
                />
              );
            })}
          </div>
        )}
        {showDatePicker && (
          <div className='flex items-center gap-3'>
            <Calendar
              value={selectedDate || ''}
              onChange={e => onDateChange?.(e.target.value)}
              placeholder={datePickerPlaceholder}
              className={datePickerClassName || datePickerWidth}
              label={showDatePickerLabel ? datePickerLabel : undefined}
              name='headerDatePicker'
            />
          </div>
        )}
        {showRangePicker && rangePicker && (
          <div className='flex items-center gap-3'>
            <RangePickerComponent
              onChange={rangePicker.onChange}
              defaultValue={rangePicker.defaultValue}
              dateFormat={rangePicker.dateFormat}
              picker={rangePicker.picker}
            />
          </div>
        )}
        {headerContent && (
          <span className='text-sm text-text-secondary dark:text-text-tertiary inline-flex items-center'>
            {headerContent}
          </span>
        )}
        {rightImageSrc && (
          <div
            className='flex items-center flex-row-reverse gap-2 cursor-pointer rounded-lg transition-all duration-300 px-4'
            onClick={onRightImageClick}
          >
            <span className='relative bg-background-secondary dark:bg-primary-dark-light rounded-full p-2 h-10 w-10 flex items-center justify-center cursor-pointer transition-all duration-300 border border-primary-border dark:border-dark-border hover:border-2 hover:border-primary-border dark:hover:border-dark-border hover:bg-white dark:hover:bg-primary-dark-light'>
              <img
                src={rightImageSrc}
                alt='refresh'
                className='h-4 w-4 filter dark:invert transition-filter duration-300 hover:brightness-110'
              />
            </span>
            <span className='text-base text-text-secondary dark:text-text-tertiary font-bold'>
              Refresh
            </span>
          </div>
        )}
        {/* Render buttons on right side if buttonsPosition is 'right' */}
        {buttonsPosition === 'right' && renderButtons()}

        {showMenu && showDropdown && (
          <span
            className='flex items-center justify-center w-6 h-6 bg-background-secondary dark:bg-primary-dark-light rounded-lg shadow-md cursor-pointer'
            ref={dropdownIconRef}
            onClick={handleMenuClick}
            title='Filter Menu'
          >
            <img src='icons/menu-dots.svg' alt='dropdown' className='w-3 h-3 filter dark:invert' />
          </span>
        )}
      </div>
      {showEditMenu && showMenu && showDropdown && (
        <div
          className='fixed bg-background-secondary  dark:bg-primary-lightest shadow-lg rounded-2xl min-w-[150px] z-50 p-2 flex flex-col animate-fadeIn'
          style={{
            left: editMenuPosition.x,
            top: editMenuPosition.y,
          }}
          ref={editMenuRef}
        >
          {menuItems.map(item => (
            <div
              key={item.id}
              className='px-5 py-3 text-sm cursor-pointer flex items-center gap-3 font-medium dark:text-primary hover:bg-primary hover:text-white rounded-lg active:bg-primary active:text-white'
              onClick={() => handleMenuItemClickWithLink(item)}
            >
              {item.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

Header.propTypes = {
  title: PropTypes.string.isRequired,
  buttonsLabel: PropTypes.string,
  variant: PropTypes.string,
  size: PropTypes.string,
  buttons: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      label: PropTypes.string.isRequired,
      variant: PropTypes.oneOf([
        'primary',
        'secondary',
        'outline',
        'primarysmall',
        'danger',
        'warning',
      ]),
      onClick: PropTypes.func,
      disabled: PropTypes.bool,
    })
  ),
  buttonsPosition: PropTypes.oneOf(['left', 'right']),
  buttonsAlignment: PropTypes.oneOf(['start', 'center', 'end']),
  showMenu: PropTypes.bool,
  showDropdown: PropTypes.bool,
  menuItems: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      isDestructive: PropTypes.bool,
      link: PropTypes.string,
    })
  ),
  onMenuItemClick: PropTypes.func,
  onClick: PropTypes.func,
  onBackClick: PropTypes.func,
  headerContent: PropTypes.node,
  rightImageSrc: PropTypes.string,
  onRightImageClick: PropTypes.func,
  backButtonText: PropTypes.string,
  profileInitials: PropTypes.string,
  showProfileInitials: PropTypes.bool,
  unitName: PropTypes.string,
  editMode: PropTypes.bool,
  editedUnitName: PropTypes.string,
  onUnitNameChange: PropTypes.func,
  status: PropTypes.string,
  verticalLayout: PropTypes.bool,
  datePickers: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      value: PropTypes.string.isRequired,
      onChange: PropTypes.func.isRequired,
      placeholder: PropTypes.string,
      className: PropTypes.string,
      disabled: PropTypes.bool,
      required: PropTypes.bool,
      error: PropTypes.string,
      name: PropTypes.string,
      type: PropTypes.oneOf(['single', 'range', 'month', 'month-range']),
      startDate: PropTypes.string,
      endDate: PropTypes.string,
      onRangeChange: PropTypes.func,
    })
  ),
  // New PropTypes for date management
  selectedDate: PropTypes.string,
  onDateChange: PropTypes.func,
  showDatePicker: PropTypes.bool,
  datePickerLabel: PropTypes.string,
  datePickerPlaceholder: PropTypes.string,
  datePickerClassName: PropTypes.string,
  datePickerWidth: PropTypes.string,
  showDatePickerLabel: PropTypes.bool,
};

export default Header;
