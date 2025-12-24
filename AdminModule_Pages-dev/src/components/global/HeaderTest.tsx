import { useState, useEffect, type ReactNode } from 'react';
import { useApp } from '@context/AppContext';
import Input from '@components/Form/Input';
import '@/styles/custom.css';
import NotificationSidebar from './NotificationSidebar';
import Cookies from 'js-cookie';
import { useLocation } from 'react-router-dom';

// Default header actions structure (without onClick handlers that need component state)
const defaultHeaderActions = [
  {
    icon: 'icons/user.svg',
    ariaLabel: 'User Profile',
    className: 'hover:bg-primary-lightest dark:hover:bg-primary-dark-light',
  },
  {
    icon: 'icons/bell.svg',
    ariaLabel: 'Notifications',
    className: 'hover:bg-primary-lightest dark:hover:bg-primary-dark-light',
    count: 2,
  },
  {
    icon: 'icons/settings.svg',
    ariaLabel: 'Settings',
    className: 'hover:bg-positive-light dark:hover:bg-positive',
  },
  {
    icon: 'icons/tariff.svg',
    ariaLabel: 'Tariff Management',
    className: 'hover:bg-primary-lightest dark:hover:bg-primary-dark-light',
  },
  {
    icon: 'icons/logout.svg',
    ariaLabel: 'Logout',
    className: 'hover:bg-danger-light dark:hover:bg-primary-dark',
  },
];

// Dummy tariff data for testing
const dummyTariffData = [
  {
    id: 1,
    name: 'Residential Basic',
    type: 'Residential',
    baseRate: 5.5,
    peakRate: 7.2,
    offPeakRate: 4.8,
    status: 'Active',
    effectiveDate: '2024-01-01',
    description: 'Basic residential electricity tariff',
  },
  {
    id: 2,
    name: 'Commercial Standard',
    type: 'Commercial',
    baseRate: 6.8,
    peakRate: 8.5,
    offPeakRate: 5.9,
    status: 'Active',
    effectiveDate: '2024-01-01',
    description: 'Standard commercial electricity tariff',
  },
  {
    id: 3,
    name: 'Industrial High Load',
    type: 'Industrial',
    baseRate: 4.9,
    peakRate: 6.2,
    offPeakRate: 3.8,
    status: 'Active',
    effectiveDate: '2024-01-01',
    description: 'High load industrial electricity tariff',
  },
  {
    id: 4,
    name: 'Agricultural Pump',
    type: 'Agricultural',
    baseRate: 3.2,
    peakRate: 4.5,
    offPeakRate: 2.8,
    status: 'Inactive',
    effectiveDate: '2023-06-01',
    description: 'Agricultural pump electricity tariff',
  },
];

interface HeaderAction {
  icon: string;
  onClick?: () => void;
  ariaLabel: string;
  className?: string;
  count?: number;
}

interface HeaderTestProps {
  title?: string;
  onSidebarToggle?: () => void;
  onSearch?: (query: string) => void;
  actions?: HeaderAction[];
  className?: string;
  searchPlaceholder?: string;
  searchEnabled?: boolean;
  sidebarToggleIcon?: string;
  leftContent?: ReactNode;
  centerContent?: ReactNode;
  rightContent?: ReactNode;

  // Modal functionality props
  modalContent?: ReactNode;
  modalTitle?: string;
  modalIcon?: string;
  modalAction?: HeaderAction;

  // Notification functionality props
  onFetchNotifications?: () => Promise<any[]>;
  onMarkNotificationAsRead?: (notificationId: string) => Promise<void>;
  onMarkAllNotificationsAsRead?: () => Promise<void>;
}

const defaultProps: Partial<HeaderTestProps> = {
  title: 'Dashboard',
  searchPlaceholder: 'Search...',
  searchEnabled: true,
  sidebarToggleIcon: 'icons/arrow-left-from-arc.svg',
  className: '',

  // Default tariff modal for testing
  modalContent: (
    <div className='space-y-6'>
      <div className='border-b pb-4'>
        <h3 className='text-xl font-bold text-text-primary dark:text-white'>
          Electricity Tariff Management
        </h3>
        <p className='text-text-secondary dark:text-text-tertiary mt-2'>
          Manage electricity rates, slabs, and billing parameters
        </p>
      </div>

      {/* Tariff List */}
      <div className='space-y-4'>
        <div className='flex items-center justify-between'>
          <h4 className='text-lg font-semibold text-text-primary dark:text-white'>
            Current Tariffs
          </h4>
          <button className='bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-dark transition-colors'>
            Add New Tariff
          </button>
        </div>

        <div className='space-y-3'>
          {dummyTariffData.map(tariff => (
            <div
              key={tariff.id}
              className='border border-primary-border dark:border-dark-border rounded-lg p-4 hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors'
            >
              <div className='flex items-center justify-between mb-2'>
                <h5 className='font-semibold text-text-primary dark:text-white'>{tariff.name}</h5>
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                    tariff.status === 'Active'
                      ? 'bg-positive text-white'
                      : 'bg-text-secondary text-white'
                  }`}
                >
                  {tariff.status}
                </span>
              </div>
              <p className='text-sm text-text-secondary dark:text-text-tertiary mb-3'>
                {tariff.description}
              </p>
              <div className='grid grid-cols-3 gap-4 text-sm'>
                <div>
                  <span className='text-text-secondary dark:text-text-tertiary'>Base Rate:</span>
                  <span className='ml-2 font-medium text-text-primary dark:text-white'>
                    ₹{tariff.baseRate}/kWh
                  </span>
                </div>
                <div>
                  <span className='text-text-secondary dark:text-text-tertiary'>Peak Rate:</span>
                  <span className='ml-2 font-medium text-text-primary dark:text-white'>
                    ₹{tariff.peakRate}/kWh
                  </span>
                </div>
                <div>
                  <span className='text-text-secondary dark:text-text-tertiary'>Off-Peak:</span>
                  <span className='ml-2 font-medium text-text-primary dark:text-white'>
                    ₹{tariff.offPeakRate}/kWh
                  </span>
                </div>
              </div>
              <div className='flex items-center justify-between mt-3 pt-3 border-t border-primary-border dark:border-dark-border'>
                <span className='text-xs text-text-secondary dark:text-text-tertiary'>
                  Effective: {tariff.effectiveDate}
                </span>
                <div className='flex gap-2'>
                  <button className='text-primary hover:text-primary-dark text-sm font-medium'>
                    Edit
                  </button>
                  <button className='text-danger hover:text-danger-dark text-sm font-medium'>
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  ),
  modalTitle: 'Tariff Management',
  modalIcon: 'icons/tariff.svg',
  modalAction: {
    icon: 'icons/tariff.svg',
    ariaLabel: 'Open Tariff Settings',
    className: 'hover:bg-primary-lightest',
  },
};

const HeaderTest = ({
  onSearch,
  actions = defaultHeaderActions,
  className = defaultProps.className,
  searchPlaceholder = defaultProps.searchPlaceholder,
  searchEnabled = defaultProps.searchEnabled,
  sidebarToggleIcon = defaultProps.sidebarToggleIcon,
  leftContent,
  centerContent,
  rightContent,

  // Modal props with defaults
  modalContent = defaultProps.modalContent,
  modalTitle = defaultProps.modalTitle || 'Modal',
  modalIcon = defaultProps.modalIcon || 'icons/info.svg',
  modalAction = defaultProps.modalAction,

  // Notification props
  onFetchNotifications,
  onMarkNotificationAsRead,
  onMarkAllNotificationsAsRead,
}: HeaderTestProps) => {
  const { isSidebarCollapsed, toggleSidebar } = useApp();
  const location = useLocation();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  // Function to get dummy notifications (fallback data)
  const getDummyNotifications = () => [
    {
      id: '1',
      type: 'success',
      label: 'Welcome',
      title: 'Welcome!',
      dateTime: new Date().toLocaleString(),
      isUnread: true,
      isNew: true,
      redirectUrl: '/dashboard',
      message: 'Thanks for joining our platform.',
      category: 'System',
    },
    {
      id: '2',
      type: 'success',
      label: 'Update',
      title: 'Update Available',
      dateTime: new Date().toLocaleString(),
      isUnread: false,
      isNew: false,
      redirectUrl: '/updates',
      message: 'Version 2.0 is now live.',
      category: 'System',
    },
    {
      id: '3',
      type: 'ticket',
      label: 'Support',
      title: 'New Ticket Created',
      dateTime: new Date().toLocaleString(),
      isUnread: true,
      isNew: true,
      redirectUrl: '/tickets/123',
      message: 'A new support ticket has been created for your account.',
      category: 'Support',
    },
  ];

  // Fetch notifications when component mounts or when onFetchNotifications prop changes
  useEffect(() => {
    const fetchNotifications = async () => {
      if (onFetchNotifications) {
        try {
          const fetchedNotifications = await onFetchNotifications();
          setNotifications(fetchedNotifications);
        } catch (error) {
          console.error('Error fetching notifications:', error);
          // Fallback to dummy data if fetch fails
          setNotifications(getDummyNotifications());
        }
      } else {
        // Use dummy data if no fetch function provided
        setNotifications(getDummyNotifications());
      }
    };

    fetchNotifications();
  }, [onFetchNotifications]);

  // Handle notification actions
  const handleMarkAsRead = async (notificationId: string) => {
    if (onMarkNotificationAsRead) {
      try {
        await onMarkNotificationAsRead(notificationId);
        // Update local state
        setNotifications(prev =>
          prev.map(notif => (notif.id === notificationId ? { ...notif, isUnread: false } : notif))
        );
      } catch (error) {
        console.error('Error marking notification as read:', error);
      }
    } else {
      // Fallback: update local state only
      setNotifications(prev =>
        prev.map(notif => (notif.id === notificationId ? { ...notif, isUnread: false } : notif))
      );
    }
  };

  const handleMarkAllAsRead = async () => {
    if (onMarkAllNotificationsAsRead) {
      try {
        await onMarkAllNotificationsAsRead();
        // Update local state
        setNotifications(prev => prev.map(notif => ({ ...notif, isUnread: false })));
      } catch (error) {
        console.error('Error marking all notifications as read:', error);
      }
    } else {
      // Fallback: update local state only
      setNotifications(prev => prev.map(notif => ({ ...notif, isUnread: false })));
    }
  };

  // Add onClick handlers for all actions
  const actionsWithHandlers = actions.map(action => {
    if (action.ariaLabel === 'Notifications') {
      return {
        ...action,
        onClick: () => setIsNotifOpen(prev => !prev),
      };
    }
    if (action.ariaLabel === 'Tariff Management') {
      return {
        ...action,
        onClick: () => setIsModalOpen(true),
      };
    }
    if (action.ariaLabel === 'User Profile') {
      return {
        ...action,
        onClick: () => {},
      };
    }
    if (action.ariaLabel === 'Settings') {
      return {
        ...action,
        onClick: () => {},
      };
    }
    if (action.ariaLabel === 'Logout') {
      return {
        ...action,
        onClick: () => {
          // Clear all cookies
          const allCookies = Cookies.get();
          Object.keys(allCookies).forEach(cookieName => {
            Cookies.remove(cookieName);
          });

          // Clear all storage
          localStorage.clear();
          sessionStorage.clear();

          // Redirect to login page
          window.location.href = '/login';
        },
      };
    }
    return action;
  });

  // Add modal action if provided (as additional button)
  const allActions = modalAction
    ? [
        ...actionsWithHandlers,
        {
          ...modalAction,
          onClick: () => {
            setIsModalOpen(prev => !prev);
          },
        },
      ]
    : actionsWithHandlers;

  const getPageTitle = (): string => {
    switch (location.pathname) {
      case '/':
        return 'Dashboard';
      case '/super-admin':
        return 'Super Admin Dashboard';
      case '/apps':
        return 'Apps Management';
      case '/apps/pages':
        return 'Pages Module';
      case '/apps/media-library':
        return 'Media Library';
      case '/apps/applications':
        return 'Applications';
      case '/apps/branding':
        return 'Branding';
      case '/apps/domain-hosting':
        return 'Domain & Hosting';
      case '/apps/modules':
        return 'Modules';
      case '/all-tickets':
        return 'All Tickets';
      case '/tickets-filtered': {
        const urlParams = new URLSearchParams(window.location.search);
        const filter = urlParams.get('filter');
        switch (filter) {
          case 'high-priority':
            return 'High Priority Tickets';
          case 'open':
            return 'Open Tickets';
          case 'in-progress':
            return 'In Progress Tickets';
          case 'closed':
            return 'Closed Tickets';
          default:
            return 'All Tickets';
        }
      }
      case '/consumers':
        return 'Consumers';
      case '/users':
        return 'Users';
      case '/role-management':
        return 'Role Management';
      case '/bills/prepaid':
        return 'Prepaid Bills';
      case '/bills/postpaid':
        return 'Postpaid Bills';
      case '/profile':
        return 'Profile';
      default:
        return 'Dashboard';
    }
  };

  return (
    <header
      className={`border-b border-primary-border flex items-center justify-between px-6 py-4 dark:bg-primary-dark  dark:border-dark-border${className}`}
    >
      {/* Left section */}
      {leftContent ? (
        <div className='flex items-center'>{leftContent}</div>
      ) : (
        <nav className='flex items-center gap-4'>
          <figure
            className='p-2 bg-stat-icon-gradient w-8 h-8 rounded-full flex items-center justify-center hover:text-white cursor-pointer'
            onClick={toggleSidebar}
            aria-label='Toggle sidebar'
          >
            <img
              src={sidebarToggleIcon}
              alt=''
              className={`h-6 w-6 custom-filter ${isSidebarCollapsed ? 'rotate-180' : ''}`}
            />
          </figure>
          <h1 className='text-base text-text-primary dark:text-white'>{getPageTitle()}</h1>
        </nav>
      )}

      {/* Center section */}
      {centerContent ? (
        <div className='flex-1 flex items-center justify-center'>{centerContent}</div>
      ) : (
        searchEnabled && (
          <section
            className='flex-1 max-w-2xl mx-8 text-sm font-manrope font-normal'
            aria-label='Search section'
          >
            <Input
              onSearch={onSearch}
              placeholder={searchPlaceholder}
              className='text-sm font-manrope font-normal'
            />
          </section>
        )
      )}

      {/* Notification Sidebar */}
      <NotificationSidebar
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        notifications={notifications}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
      />

      {/* Modal Sidebar */}
      {modalContent && (
        <div
          className={`fixed top-0 right-0 h-full w-96 shadow-2xl transform transition-transform duration-300 ease-in-out z-50 border-l-2 border-primary-border rounded-l-3xl bg-transparent ${
            isModalOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className='flex flex-col h-full bg-white dark:bg-primary-dark'>
            {/* Modal Header */}
            <div className='flex items-center justify-between p-6 border-b border-primary-border dark:border-dark-border'>
              <div className='flex items-center gap-3'>
                <img src={modalIcon} alt='' className='w-5 h-5' />
                <h2 className='text-lg font-bold text-text-primary dark:text-white'>
                  {modalTitle}
                </h2>
              </div>
              <div
                onClick={() => setIsModalOpen(false)}
                className='p-2 hover:bg-primary-lightest dark:hover:bg-primary-dark-light rounded-full transition-colors duration-200 cursor-pointer'
                aria-label='Close modal'
              >
                <svg
                  width='16'
                  height='16'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  className='w-4 h-4 text-text-secondary'
                >
                  <line x1='18' y1='6' x2='6' y2='18'></line>
                  <line x1='6' y1='6' x2='18' y2='18'></line>
                </svg>
              </div>
            </div>

            {/* Modal Content */}
            <div className='flex-1 p-6 overflow-y-auto'>{modalContent}</div>
          </div>
        </div>
      )}

      {/* Right section */}
      {rightContent ? (
        <div className='flex items-center'>{rightContent}</div>
      ) : (
        <nav className='flex items-center gap-4' aria-label='User actions'>
          {allActions.map((action: HeaderAction, index: number) => (
            <figure
              key={index}
              className={`relative p-2 w-8 h-8 bg-primary-lightest dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 hover:bg-white hover:border-primary-border dark:hover:bg-white dark:hover:border-primary  ${action.className || ''}`}
              onClick={action.onClick}
              aria-label={action.ariaLabel}
            >
              <img src={action.icon} alt='' className='h-6 w-6' />
              {/* Count badge */}
              {action.count && action.count > 0 && (
                <span className='absolute -top-1 -right-1 bg-danger text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium min-w-[20px]'>
                  {action.count > 99 ? '99+' : action.count}
                </span>
              )}
            </figure>
          ))}
        </nav>
      )}
    </header>
  );
};

export default HeaderTest;
