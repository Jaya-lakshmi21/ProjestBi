import Input from '@components/Form/Input';
import { useApp } from '@context/AppContext';
import Cookies from 'js-cookie';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BACKEND_URL from '../../config';
import ColoredIcon from './ColoredIcon';
import NotificationSidebar from './NotificationSidebar';
// import StatusIndicator from './StatusIndicator';

// Extend Window interface for search timeout
declare global {
  interface Window {
    searchTimeout?: NodeJS.Timeout;
  }
}

interface HeaderAction {
  icon: string;
  alt: string;
  onClick?: () => void;
  ariaLabel: string;
  className?: string;
}

interface SearchResult {
  id?: string;
  name?: string; // Consumer Name
  consumerNumber?: string; // Consumer ID
  uid?: string; // UID
  idNumber?: string; // UID (AdminModule)
  meter?: string; // Meter Serial Number (from GMR backend)
  meters?: Array<{
    // Meter information
    serialNumber?: string; // Meter Serial Number
    meterNumber?: string;
  }>;
  [key: string]: any;
}

interface HeaderProps {
  title: string;
  onSidebarToggle?: () => void;
  onSearch?: (query: string) => void;
  onSearchSuggestions?: (query: string) => Promise<any[]>; // For autocomplete
  onSearchResultClick?: (result: any) => void; // For handling clicks
  actions?: HeaderAction[];
  secondaryLogo?: string;
  tariff?: boolean;
  notifications?: boolean;
  // API Configuration // true = show notifications, false = hide
  apiBaseUrl?: string;
  showTariff?: boolean;
  showNotifications?: boolean;
  showNotificationBell?: boolean;
  // Logout functionality props
  logoutRoute?: string;
  onFetchNotifications?: () => Promise<any[]>;
  onMarkNotificationAsRead?: (notificationId: string) => Promise<void>;
  onMarkAllNotificationsAsRead?: () => Promise<void>;
  // Tariff modal functionality props
  onFetchTariffData?: () => Promise<any[]>;
  onTariffDataError?: (error: any) => void;
  tariffModalType?: 'slab-wise' | 'rmd'; // 'slab-wise' = groups with slabs, 'rmd' = RMD charges view
  // Client profile props
  clientLogo?: {
    src: string;
    alt: string;
    title?: string;
  };
  clientStatus?: 'active' | 'inactive' | 'online' | 'offline';
  clientName?: string;
  clientType?: string;
  showProfileSettings?: boolean;
  showLogout?: boolean;
  appId?: string;
  searchPlaceholder?: string;
}

function Header({
  title,
  onSidebarToggle,
  actions,
  onSearchSuggestions,
  onSearchResultClick,
  tariff = true,
  apiBaseUrl,
  logoutRoute = '/login',
  onFetchNotifications,
  onMarkNotificationAsRead,
  onMarkAllNotificationsAsRead,
  onFetchTariffData,
  onTariffDataError,
  tariffModalType = 'slab-wise', // Default to slab-wise for backward compatibility
  clientLogo = {
    src: 'images/gmr-logo.png',
    alt: 'Client Logo',
    title: 'Client Information',
  },
  // clientStatus = 'active',
  // clientName = 'GMR GROUP',
  // clientType = 'Client',
  showProfileSettings = false,
  showLogout = true,
  appId = 'default',
  searchPlaceholder = 'Search by UID, Meter Sl No, Consumer Name',
  showNotificationBell = true,
}: HeaderProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      const storageKey = `sidebarCollapsed_${appId}`;
      const savedState = localStorage.getItem(storageKey);
      return savedState ? JSON.parse(savedState) : false;
    } catch (error) {
      console.warn('Error reading app-specific sidebar state:', error);
      return false;
    }
  });

  useEffect(() => {
    const handleSidebarToggle = (event: CustomEvent) => {
      const eventAppId = event.detail?.appId;

      if (eventAppId === appId) {
        const storageKey = `sidebarCollapsed_${appId}`;
        const savedState = localStorage.getItem(storageKey);
        const newState = savedState ? JSON.parse(savedState) : false;

        setIsSidebarCollapsed(newState);
      }
    };

    window.addEventListener('sidebarToggled' as any, handleSidebarToggle);

    return () => {
      window.removeEventListener('sidebarToggled' as any, handleSidebarToggle);
    };
  }, [appId, isSidebarCollapsed]);
  const [, setIsFullScreen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isTariffModalOpen, setIsTariffModalOpen] = useState(false);
  const [tariffData, setTariffData] = useState<any[]>([]);
  // ✅ ADDED: State for selected slab
  const [selectedSlab, setSelectedSlab] = useState<{ groupName: string; slab: any } | null>(null);
  const [loading, setLoading] = useState(false);

  // Global search state
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const navigate = useNavigate();

  // Global search functionality
  const fetchSearchSuggestions = async (query: string) => {
    if (!query || query.trim().length < 2) {
      // Changed from 3 to 2 characters
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    try {
      // ✅ Use custom search function if provided
      if (onSearchSuggestions) {
        const results = await onSearchSuggestions(query.trim());
        setSearchResults(results);
      } else {
        // Fallback to default consumer search
        const params = new URLSearchParams();
        params.append('search', query.trim());
        params.append('limit', '5');

        const apiUrl = apiBaseUrl || BACKEND_URL || 'http://localhost:3000/api';
        const response = await fetch(`${apiUrl}/consumers?${params.toString()}`);
        const data = await response.json();

        if (data.success) {
          const results = data.data || [];
          const transformedResults = results.map((item: any) => ({
            id: item['S.No']?.toString(),
            consumerNumber: item['Consumer Number'],
            uid: item['UID'],
            name: item['Consumer Name'],
            meter: item['Meter SI No'],
            ...item,
          }));

          setSearchResults(transformedResults);
        } else {
          setSearchResults([]);
        }
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleGlobalSearch = (query: string) => {
    // Clear previous timeout if exists
    if (window.searchTimeout) {
      clearTimeout(window.searchTimeout);
    }

    // Debounce search
    window.searchTimeout = setTimeout(() => {
      fetchSearchSuggestions(query);
    }, 300);
  };

  const handleSearchResultClick = (result: SearchResult) => {
    // ✅ Use custom click handler if provided
    if (onSearchResultClick) {
      onSearchResultClick(result);
    } else {
      // Fallback to default consumer navigation
      if (result.consumerNumber) {
        navigate(`/consumers/${result.consumerNumber}`);
      } else if (result['Consumer Number']) {
        navigate(`/consumers/${result['Consumer Number']}`);
      }
    }

    // Clear search
    setSearchResults([]);
  };

  // Function to map database notification structure to expected format
  const mapNotificationData = (dbNotification: any) => {
    return {
      id: dbNotification.id.toString(),
      type: mapNotificationType(dbNotification.type),
      label: getNotificationLabel(dbNotification.type),
      title: dbNotification.title,
      dateTime: dbNotification.created_at,
      isUnread: !dbNotification.is_read,
      isNew: !dbNotification.is_read && isRecentNotification(dbNotification.created_at),
      redirectUrl: dbNotification.redirect_url || '/dashboard',
      message: dbNotification.message,
      category: getNotificationCategory(dbNotification.type),
      severity: dbNotification.severity || 'NORMAL',
      meta: dbNotification.meta || {},
    };
  };

  // Map notification type to display type
  const mapNotificationType = (type: string) => {
    switch (type) {
      case 'METER_ABNORMALITY':
        return 'warning';
      case 'TICKET':
        return 'ticket';
      case 'BILLING':
        return 'success';
      case 'SYSTEM':
        return 'success';
      default:
        return 'info';
    }
  };

  // Get notification label based on type
  const getNotificationLabel = (type: string) => {
    switch (type) {
      case 'METER_ABNORMALITY':
        return 'Meter Alert';
      case 'TICKET':
        return 'Support';
      case 'BILLING':
        return 'Billing';
      case 'SYSTEM':
        return 'System';
      default:
        return 'Notification';
    }
  };

  // Get notification category
  const getNotificationCategory = (type: string) => {
    switch (type) {
      case 'METER_ABNORMALITY':
        return 'Meter';
      case 'TICKET':
        return 'Support';
      case 'BILLING':
        return 'Billing';
      case 'SYSTEM':
        return 'System';
      default:
        return 'General';
    }
  };

  // Check if notification is recent (within last 24 hours)
  const isRecentNotification = (createdAt: string) => {
    const notificationDate = new Date(createdAt);
    const now = new Date();
    const diffInHours = (now.getTime() - notificationDate.getTime()) / (1000 * 60 * 60);
    return diffInHours <= 24;
  };

  // Fetch notifications when component mounts or when onFetchNotifications prop changes
  useEffect(() => {
    if (!showNotificationBell) {
      setNotifications([]);
      return;
    }

    const fetchNotifications = async () => {
      if (onFetchNotifications) {
        try {
          const fetchedNotifications = await onFetchNotifications();
          const mappedNotifications = fetchedNotifications.map(mapNotificationData);
          setNotifications(mappedNotifications);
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
  }, [onFetchNotifications, showNotificationBell]);

  // Fetch tariff data when modal opens
  const fetchTariffData = async () => {
    if (onFetchTariffData) {
      setLoading(true);
      try {
        const data = await onFetchTariffData();

        // Validate that data is an array
        if (Array.isArray(data)) {
          setTariffData(data);
        } else {
          // If data is not an array, wrap it in an array
          setTariffData(Array.isArray(data) ? data : [data]);
        }
      } catch (error) {
        // Call error handler if provided
        if (onTariffDataError) {
          onTariffDataError(error);
        }
        // Fallback to dummy data if fetch fails
        setTariffData(getDummyTariffData());
      } finally {
        setLoading(false);
      }
    } else {
      // Use dummy data if no fetch function provided
      setTariffData(getDummyTariffData());
    }
  };

  // Dummy tariff data for fallback
  const getDummyTariffData = () => [
    {
      id: 1,
      name: 'Tariff 1',
      slabs: [
        {
          range: '0-120',
          rate: 7.15,
        },
        {
          range: '121-200',
          rate: 8.2225,
        },
        {
          range: '201+',
          rate: 8.58,
        },
      ],
      minDemand: 80,
      maxDemand: 1000,
    },
  ];

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullScreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullScreen(false);
      }
    }
  };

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

  // Handle notification actions
  const handleMarkAsRead = async (notificationId: string) => {
    if (onMarkNotificationAsRead) {
      try {
        await onMarkNotificationAsRead(notificationId);
        // Update local state
        setNotifications(prev =>
          prev.map(notif =>
            notif.id === notificationId ? { ...notif, isUnread: false, isNew: false } : notif
          )
        );
      } catch (error) {
        console.error('Error marking notification as read:', error);
      }
    } else {
      // Fallback: update local state only
      setNotifications(prev =>
        prev.map(notif =>
          notif.id === notificationId ? { ...notif, isUnread: false, isNew: false } : notif
        )
      );
    }
  };

  const handleMarkAllAsRead = async () => {
    if (onMarkAllNotificationsAsRead) {
      try {
        await onMarkAllNotificationsAsRead();
        // Update local state
        setNotifications(prev =>
          prev.map(notif => ({
            ...notif,
            isUnread: false,
            isNew: false,
          }))
        );
      } catch (error) {
        console.error('Error marking all notifications as read:', error);
      }
    } else {
      // Fallback: update local state only
      setNotifications(prev =>
        prev.map(notif => ({
          ...notif,
          isUnread: false,
          isNew: false,
        }))
      );
    }
  };

  const tariffModalContentSlabWise = () => (
    <div className='space-y-6'>
      {loading ? (
        <div className='flex items-center justify-center py-8'>
          <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-primary'></div>
          <span className='ml-2 text-primary'>Loading tariff data...</span>
        </div>
      ) : Array.isArray(tariffData) && tariffData.length > 0 ? (
        <div className='space-y-4'>
          {tariffData.map((group, groupIndex) => (
            <div
              key={group?.id || groupIndex}
              className='bg-primary-lightest/5 dark:bg-primary-dark/10 rounded-lg border border-primary-border dark:border-dark-border overflow-hidden shadow-sm'
            >
              {/* Group Header */}
              <div className='bg-primary-lightest/20 dark:bg-primary-dark/20 border-b border-primary-border dark:border-dark-border p-4'>
                <div className='flex items-center justify-between'>
                  <div className='flex items-center gap-3'>
                    <div className='p-2 bg-primary/10 rounded-lg'>
                      <ColoredIcon src='icons/tax-alt.svg' alt='Tariff' className='h-4 w-4' />
                    </div>
                    <div>
                      <h4 className='font-semibold text-primary-dark dark:text-white text-lg'>
                        {group?.name || `Group ${groupIndex + 1}`}
                      </h4>
                      <p className='text-sm text-text-secondary dark:text-text-tertiary'>
                        {group?.category || 'N/A'} • {group?.type || 'N/A'}
                      </p>
                    </div>
                  </div>
                  <div className='text-right'>
                    {selectedSlab?.groupName === group.name && selectedSlab?.slab ? (
                      <>
                        <p className='text-xs text-text-secondary dark:text-text-tertiary'>
                          Rate per Unit
                        </p>
                        <p className='font-semibold text-primary-dark dark:text-white'>
                          ₹ {selectedSlab.slab.rate?.toFixed(2) || '0.00'}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className='text-xs text-text-secondary dark:text-text-tertiary'>
                          Base Rate
                        </p>
                        <p className='font-semibold text-primary-dark dark:text-white'>
                          ₹ {group?.base_unit_rate?.toFixed(2) || '0.00'}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className='p-4'>
                <h5 className='text-sm font-semibold text-primary-dark dark:text-white mb-3'>
                  Tariff Slabs
                </h5>
                <div className='flex flex-wrap gap-2'>
                  {Array.isArray(group?.slabs) && group.slabs.length > 0 ? (
                    group.slabs.map((slab: any, slabIndex: number) => {
                      const isSelected =
                        selectedSlab?.groupName === group.name &&
                        selectedSlab?.slab?.slabId === slab.slabId;
                      return (
                        <button
                          key={slab.slabId || slabIndex}
                          onClick={() => {
                            setSelectedSlab({
                              groupName: group.name,
                              slab: slab,
                            });
                          }}
                          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 border ${
                            isSelected
                              ? 'bg-primary text-white border-primary shadow-md scale-105'
                              : 'bg-primary-lightest dark:bg-primary-dark-light border-primary-border dark:border-dark-border text-primary-dark dark:text-white hover:bg-primary-lightest/80 dark:hover:bg-primary-dark/80'
                          }`}
                        >
                          {slab.range}
                        </button>
                      );
                    })
                  ) : (
                    <span className='text-sm text-text-secondary dark:text-text-tertiary'>
                      No slabs available
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className='text-center py-8'>
          <p className='text-text-secondary dark:text-text-tertiary'>No tariff data available</p>
        </div>
      )}

      {/* Disclaimer */}
      <div className='text-sm text-text-secondary dark:text-text-tertiary italic'>
        *Taxes are applicable and subjected to change from time to time.
      </div>
    </div>
  );

  const tariffModalContentRMD = () => (
    <div className='space-y-6'>
      {loading ? (
        // Loader
        <div className='flex items-center justify-center py-8'>
          <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-primary'></div>
          <span className='ml-2 text-primary'>Loading tariff data...</span>
        </div>
      ) : Array.isArray(tariffData) && tariffData.length > 0 ? (
        <div className='bg-primary-lightest/5 dark:bg-primary-dark/10 rounded-lg border border-primary-border dark:border-dark-border overflow-hidden shadow-sm'>
          {/* Table Header */}
          <div className='bg-primary-lightest/20 dark:bg-primary-dark/20 border-b border-primary-border dark:border-dark-border'>
            <div className='grid grid-cols-12 gap-4 p-4 font-semibold text-primary-dark dark:text-white text-sm'>
              <div className='col-span-3'>Client Category</div>
              <div className='col-span-2 text-center'>Category</div>
              <div className='col-span-2 text-center'>Standard Unit Rate</div>
              <div className='col-span-2 text-center'>Elec. Duty</div>
              <div className='col-span-3 text-center'>Unit Rate (Standard + Elec. Duty)</div>
            </div>
          </div>

          {/* Table Rows */}
          <div className='divide-y divide-primary-border dark:divide-dark-border'>
            {tariffData.map((tariff, index) => (
              <div
                key={tariff?.id || index}
                className='grid grid-cols-12 gap-4 p-4 hover:bg-primary-lightest/10 dark:hover:bg-primary-dark/20 transition-colors'
              >
                <div className='col-span-3 flex items-center'>
                  <div className='flex items-center gap-3'>
                    <div className='p-2 bg-primary/10 rounded-lg'>
                      <ColoredIcon src='icons/tax-alt.svg' alt='Tariff' className='h-4 w-4' />
                    </div>
                    <div>
                      <h4 className='font-semibold text-primary-dark dark:text-white'>
                        {tariff?.name || `Tariff ${index + 1}`}
                      </h4>
                    </div>
                  </div>
                </div>

                <div className='col-span-2 flex items-center justify-center'>
                  <span className='bg-primary-lightest dark:bg-primary-dark text-primary-dark dark:text-white font-medium px-3 py-1 rounded-full text-sm'>
                    {tariff?.category || 'N/A'}
                  </span>
                </div>

                <div className='col-span-2 flex items-center justify-center'>
                  <span className='bg-primary-lightest dark:bg-primary-dark text-primary-dark dark:text-white font-medium px-3 py-1 rounded-full text-sm'>
                    ₹ {tariff?.slabs?.[0]?.rate?.toFixed(2) || '0.00'}
                  </span>
                </div>

                <div className='col-span-2 flex items-center justify-center'>
                  <span className='bg-primary-lightest dark:bg-primary-dark text-primary-dark dark:text-white font-medium px-3 py-1 rounded-full text-sm'>
                    ₹ 0.06
                  </span>
                </div>

                <div className='col-span-3 flex items-center justify-center'>
                  <span className='bg-primary text-white font-bold px-4 py-2 rounded-lg text-base'>
                    ₹ {((tariff?.slabs?.[0]?.rate || 0) + 0.06).toFixed(2)} /unit
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        // No Data
        <div className='text-center py-8'>
          <p className='text-text-secondary dark:text-text-tertiary'>No tariff data available</p>
        </div>
      )}

      {/* HARDCODED RMD Charges Information */}
      <div className='bg-primary-lightest/5 dark:bg-primary-dark/10 rounded-lg overflow-hidden'>
        <div className='space-y-4'>
          <div className='bg-white dark:bg-primary-dark rounded-xl border border-primary-border dark:border-dark-border shadow-sm hover:shadow-md transition-all duration-200'>
            {/* Headings */}
            <div className='grid grid-cols-1 md:grid-cols-3 gap-4 p-4 border-b border-primary-border dark:border-dark-border'>
              <div className='text-xs font-bold text-primary dark:text-text-tertiary uppercase tracking-wide'>
                RMD over Contracted Demand
              </div>
              <div className='text-xs font-bold text-primary dark:text-text-tertiary uppercase tracking-wide'>
                Demand Charges on Excess Demand
              </div>
              <div className='text-xs font-bold text-primary dark:text-text-tertiary uppercase tracking-wide'>
                Energy Charges on Full Energy
              </div>
            </div>

            {/* Row 1 */}
            <div className='grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-primary-border dark:border-dark-border p-4'>
              <div className='text-lg font-semibold text-primary-dark dark:text-white'>
                100 to 120%
              </div>
              <div className='bg-primary-lightest w-fit dark:bg-primary-dark text-primary-dark dark:text-white font-medium px-3 py-2 rounded-full text-sm'>
                2 times normal charge
              </div>
              <div className='bg-positive text-white font-medium px-3 py-2 rounded-full w-fit text-sm'>
                Normal Charge
              </div>
            </div>

            {/* Row 2 */}
            <div className='grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-primary-border dark:border-dark-border p-4'>
              <div className='text-lg font-semibold text-primary-dark dark:text-white'>
                Above 120% and Upto 200%
              </div>
              <div className='bg-primary-lightest w-fit dark:bg-primary-dark text-primary-dark dark:text-white font-medium px-3 py-2 rounded-full text-sm'>
                2 times normal charge
              </div>
              <div className='bg-warning text-white font-medium px-3 py-2 rounded-full w-fit text-sm'>
                1.15 times normal Charge
              </div>
            </div>

            {/* Row 3 */}
            <div className='grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-primary-border dark:border-dark-border p-4'>
              <div className='text-lg font-semibold text-primary-dark dark:text-white'>
                More than 200%
              </div>
              <div className='bg-primary-lightest w-fit dark:bg-primary-dark text-primary-dark dark:text-white font-medium px-3 py-2 rounded-full text-sm'>
                2 times normal charge
              </div>
              <div className='bg-danger text-white font-medium px-3 py-2 rounded-full w-fit text-sm'>
                1.20 times normal charge
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className='text-sm  dark:text-text-tertiary'>
        *Calculate your total electricity charges using the formula:{' '}
        <span className='text-primary'>Total = Demand Charges + Energy Charges + IMC Charges</span>
      </div>
    </div>
  );

  const tariffModalContent = () => {
    if (tariffModalType === 'rmd') {
      return tariffModalContentRMD();
    }
    return tariffModalContentSlabWise();
  };

  //Tariff Modal Content end
  const demoActions: HeaderAction[] = [
    ...(tariff != false
      ? [
          {
            icon: 'icons/tax-alt.svg',
            alt: 'Tariff icon',
            onClick: () => {
              setIsTariffModalOpen(true);
              fetchTariffData();
            },
            ariaLabel: 'Tariff Details',
          },
        ]
      : []),

    {
      icon: 'icons/full_screening.svg',
      alt: 'Maximize icon',
      onClick: toggleFullScreen,
      ariaLabel: 'Toggle full screen',
    },
  ];

  // Handle sidebar toggle - app-specific (each app has independent state)
  const handleSidebarToggle = () => {
    try {
      // Toggle app-specific sidebar state
      const storageKey = `sidebarCollapsed_${appId}`;
      const currentState = localStorage.getItem(storageKey);
      const newState = !(currentState ? JSON.parse(currentState) : false);

      // Save to localStorage with app-specific key
      localStorage.setItem(storageKey, JSON.stringify(newState));

      // Update local state
      setIsSidebarCollapsed(newState);

      // Dispatch app-specific event (only affects this app)
      window.dispatchEvent(
        new CustomEvent('sidebarToggled', {
          detail: { collapsed: newState, appId: appId },
        })
      );

      // Also call prop callback if provided (for backwards compatibility)
      if (onSidebarToggle) {
        onSidebarToggle();
      }
    } catch (error) {
      console.error('Error toggling sidebar:', error);
    }
  };

  return (
    <header className='border-b border-primary-border dark:bg-primary-dark dark:border-dark-border flex items-center justify-between px-6 py-4'>
      <nav className='flex items-center gap-4'>
        <figure
          className='p-2 bg-stat-icon-gradient  w-8 h-8 rounded-full flex items-center justify-center hover:text-white cursor-pointer'
          onClick={handleSidebarToggle}
          aria-label='Toggle sidebar'
        >
          <ColoredIcon
            src='icons/arrow-left-from-arc.svg'
            alt='Collapse Sidebar'
            className={`h-6 w-6 ${isSidebarCollapsed ? 'rotate-180' : ''}`}
            lightModeColor='#55b56c'
            darkModeColor='#ffffff'
          />
        </figure>
        <h1 className='text-base text-primary-dark dark:text-white'>{title}</h1>
      </nav>
      <section className='flex-1 max-w-2xl mx-8' aria-label='Search section'>
        <Input
          onSearch={handleGlobalSearch}
          searchResults={searchResults}
          onResultClick={handleSearchResultClick}
          isLoading={isSearching}
          placeholder={searchPlaceholder}
        />
      </section>
      {/* User actions */}
      <nav className='flex items-center gap-4' aria-label='User actions'>
        {(actions || demoActions).map((action, index) => (
          <figure
            key={index}
            className={`p-2 w-8 h-8 bg-primary-lightest dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 hover:bg-white  dark:hover:bg-white dark:hover:border-primary ${
              action.className || ''
            }`}
            onClick={action.onClick}
            aria-label={action.ariaLabel}
          >
            <ColoredIcon src={action.icon} alt={action.alt} className='h-6 w-6' />
          </figure>
        ))}
        {showNotificationBell && (
          <NotificationBell
            onToggle={() => setIsNotifOpen(prev => !prev)}
            unreadCount={notifications.filter(n => n.isUnread).length}
          />
        )}
        <UserProfile
          logoutRoute={logoutRoute}
          clientLogo={clientLogo}
          // clientStatus={clientStatus}
          // clientName={clientName}
          // clientType={clientType}
          showProfileSettings={showProfileSettings}
          showLogout={showLogout}
        />
      </nav>

      {/* Notification Sidebar */}
      {showNotificationBell && (
        <NotificationSidebar
          isOpen={isNotifOpen}
          onClose={() => setIsNotifOpen(false)}
          notifications={notifications}
          onMarkAsRead={handleMarkAsRead}
          onMarkAllAsRead={handleMarkAllAsRead}
        />
      )}

      {/* ✅ UPDATED: Tariff Modal with reset selectedSlab on close */}
      {tariff && isTariffModalOpen && (
        <div
          className='fixed inset-0 backdrop-blur-md bg-white/30 dark:bg-black/30 flex items-center justify-center z-[150] transition-all duration-300'
          onClick={() => {
            setIsTariffModalOpen(false);
            setSelectedSlab(null); // ✅ Reset selected slab when closing
          }}
        >
          <div
            className='bg-white dark:bg-primary-dark rounded-3xl shadow-2xl max-w-6xl w-full mx-4 max-h-[85vh] overflow-hidden transform transition-all duration-300 z-[160]'
            onClick={e => e.stopPropagation()}
          >
            {/* Enhanced Modal Header */}
            <div className='bg-gradient-to-r from-primary/5 to-primary/10 border-b border-primary-border dark:border-dark-border p-6'>
              <div className='flex items-center justify-between'>
                <div className='flex items-center gap-3'>
                  <div className='p-2  rounded-lg shadow-sm'>
                    <ColoredIcon src='icons/tax-alt.svg' alt='Tariff' className='h-5 w-5' />
                  </div>
                  <div>
                    <h2 className='text-2xl font-bold text-primary-dark dark:text-white'>
                      Tariff Details
                    </h2>
                  </div>
                </div>
                <div className='flex items-center gap-2'>
                  <button
                    onClick={() => {
                      setIsTariffModalOpen(false);
                      setSelectedSlab(null); // ✅ Reset selected slab when closing
                    }}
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
                  </button>
                </div>
              </div>
            </div>

            {/* Enhanced Modal Content */}
            <div className='p-6 overflow-y-auto max-h-[calc(85vh-140px)] scrollbar-hide'>
              {tariffModalContent()}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

// Notification component
function NotificationBell({
  onToggle,
  unreadCount,
}: {
  onToggle: () => void;
  unreadCount: number;
}) {
  return (
    <div className='relative'>
      <figure
        onClick={onToggle}
        className='p-2 bg-primary-lightest dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-full flex items-center justify-center hover:bg-white dark:hover:bg-white dark:hover:border-primary transition-all duration-200 cursor-pointer relative'
        aria-label='Notifications'
      >
        <ColoredIcon src='icons/bell.svg' alt='Notifications' className='h-4 w-4' />
        {unreadCount > 0 && (
          <span className='absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-medium min-w-[20px] h-5 px-1.5 py-0.5 shadow-sm'>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </figure>
    </div>
  );
}

//Profile dropdown component
function UserProfile({
  logoutRoute = '/login',
  clientLogo = {
    src: '',
    alt: 'Client Logo',
    title: 'Client Information',
  },
  // clientStatus = 'active',
  clientName = 'GMR GROUP',
  // clientType = 'Client',
  showProfileSettings = true, // Default: show profile menu
  showLogout = true, // Default: show logout
}: {
  logoutRoute?: string;
  clientLogo?: {
    src: string;
    alt: string;
    title?: string;
  };
  clientStatus?: 'active' | 'inactive' | 'online' | 'offline';
  clientName?: string;
  clientType?: string;
  showProfileSettings?: boolean;
  showLogout?: boolean;
}) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { isDarkMode, toggleTheme } = useApp();
  const navigate = useNavigate();

  const handleLogout = () => {
    // Clear all cookies
    const allCookies = Cookies.get();
    Object.keys(allCookies).forEach(cookieName => {
      Cookies.remove(cookieName);
    });

    // Clear all storage
    localStorage.clear();
    sessionStorage.clear();

    // Redirect to custom logout route or default
    window.location.href = logoutRoute;
  };

  const toggleDarkMode = () => {
    toggleTheme();
  };

  const handleProfileClick = () => {
    setIsProfileOpen(!isProfileOpen);
  };

  const handleMyProfile = () => {
    // Navigate to default profile page
    navigate('/profile');
    setIsProfileOpen(false);
  };

  const handleSettings = () => {
    // Navigate to default settings page
    navigate('/settings');
    setIsProfileOpen(false);
  };

  // If showProfileSettings is false and showLogout is true, show only logout button
  if (!showProfileSettings && showLogout) {
    return (
      <figure
        onClick={handleLogout}
        className='p-2 flex bg-primary-lightest dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-full flex items-center justify-center items-center justify-center hover:bg-white dark:hover:bg-white dark:hover:border-primary transition-all duration-200 cursor-pointer'
        aria-label='Logout'
      >
        <ColoredIcon src='icons/logout.svg' alt='Logout' className='cursor-pointer w-4 h-4' />
      </figure>
    );
  }

  // If showLogout is false and showProfileSettings is false, show nothing
  if (!showProfileSettings && !showLogout) {
    return null;
  }

  // Default: Show profile settings menu (when showProfileSettings is true)
  return (
    <div className='relative'>
      {/* Profile Icon */}
      <figure
        onClick={handleProfileClick}
        className='w-10 h-10 bg-BackgroundSecondary border border-primary-border dark:border-dark-border rounded-full flex items-center justify-center hover:bg-white dark:hover:bg-primary-dark  duration-200 cursor-pointer overflow-hidden p-2'
        aria-label='Profile'
      >
        <img
          src={clientLogo?.src || 'images/gmr-logo.png'}
          alt={clientLogo?.alt || 'Profile'}
          className='w-full h-full object-contain'
          onError={e => {
            console.error('Image failed to load:', clientLogo?.src);
            e.currentTarget.src = 'images/gmr-logo.png';
          }}
        />
      </figure>

      {/* Profile Dropdown */}
      {isProfileOpen && (
        <div className='absolute right-0 top-full mt-2 w-80 bg-background-secondary dark:bg-primary-dark rounded-xl shadow-lg border border-primary-border dark:border-dark-border z-[140] hover:shadow-xl transition-all duration-300'>
          {/* Header Section */}
          <div className='text-center p-6 border-b border-primary-border dark:border-dark-border hover:bg-gray-50 dark:hover:bg-primary-dark-light transition-colors duration-200'>
            <div className='flex justify-center mb-3'>
              <div className='flex items-center justify-center w-16 h-16 rounded-full bg-white border border-primary-border dark:border-dark-border p-2 overflow-hidden hover:scale-105 transition-transform duration-200'>
                <img
                  src={clientLogo?.src || 'images/gmr-logo.png'}
                  alt={clientLogo?.alt || 'Client Logo'}
                  className='w-full h-full object-contain'
                  onError={e => {
                    console.error('Modal image failed to load:', clientLogo?.src);
                    e.currentTarget.src = 'images/gmr-logo.png';
                  }}
                />
              </div>
            </div>
            <h3 className='font-bold text-lg text-primary-dark dark:text-white mb-1'>
              {clientName}
            </h3>
            {/* <div className='flex items-center justify-center gap-2'> */}
            {/* <StatusIndicator */}
            {/* // status={clientStatus}
                // color={clientStatus === 'active' || clientStatus === 'online' ? 'green' : 'red'}
                // size='sm'
                // blinking={true}
              // /> */}
            {/* <p className='text-sm text-gray-500 dark:text-gray-400'>{clientType}</p> */}
            {/* </div> */}
          </div>

          {/* Menu Items */}
          <div className='py-2'>
            {/* My Profile */}
            <div
              onClick={handleMyProfile}
              className='flex items-center gap-3 px-4 py-3 hover:bg-white dark:hover:bg-primary cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-sm rounded-lg mx-2'
            >
              <div className='p-2 '>
                <ColoredIcon src='icons/user-profile.svg' alt='My Profile' className='h-4 w-4' />
              </div>
              <span className='text-primary-dark text-sm dark:text-white font-medium'>
                My Profile
              </span>
            </div>

            {/* Settings */}
            <div
              onClick={handleSettings}
              className='flex items-center gap-3 px-4 py-3 hover:bg-white dark:hover:bg-primary cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-sm rounded-lg mx-2'
            >
              <div className='p-2 '>
                <ColoredIcon src='icons/settings.svg' alt='Settings' className='h-4 w-4' />
              </div>
              <span className='text-primary-dark text-sm dark:text-white font-medium'>
                Settings
              </span>
            </div>

            {/* Switch to Dark */}
            <div className='flex items-center justify-between px-4 py-3 hover:bg-white dark:hover:bg-primary transition-all duration-200 hover:scale-[1.02] hover:shadow-sm rounded-lg mx-2'>
              <div className='flex items-center gap-3'>
                <div className='p-2 '>
                  <ColoredIcon src='icons/moon.svg' alt='Dark Mode' className='h-4 w-4' />
                </div>
                <span className='text-primary-dark text-sm dark:text-white font-medium'>
                  Switch to Dark
                </span>
              </div>
              <div
                onClick={toggleDarkMode}
                className={`relative w-10 h-6 rounded-full transition-colors duration-200 cursor-pointer
        ${isDarkMode ? 'bg-primary' : 'bg-gray-300'}`}
              >
                <div
                  className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 ${
                    isDarkMode ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </div>
            </div>

            {/* Log Out - Only show if showLogout is true */}
            {showLogout && (
              <div
                onClick={handleLogout}
                className='flex items-center gap-3 px-4 py-3 hover:bg-white dark:hover:bg-primary cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-sm rounded-lg mx-2'
              >
                <div className='p-2 bg-primary-lightest/20 dark:bg-primary-dark/20 rounded-lg hover:bg-red-100 dark:hover:bg-red-800/30 transition-colors duration-200'>
                  <ColoredIcon src='icons/logout.svg' alt='Log Out' className='h-4 w-4' />
                </div>
                <span className='text-primary-dark dark:text-white text-sm font-medium hover:text-red-600 dark:hover:text-red-400 transition-colors duration-200'>
                  Log Out
                </span>
              </div>
            )}
          </div>

          {/* Footer Section */}
          <div className='border-t border-primary-border dark:border-dark-border px-4 py-3 hover:bg-gray-50 dark:hover:bg-primary-dark-light transition-colors duration-200'>
            <div className='flex justify-center gap-4 text-sm'>
              <a
                href='#'
                className='text-gray-500 dark:text-gray-400 hover:text-primary transition-all duration-200 hover:underline hover:scale-105'
              >
                Privacy Policy
              </a>
              <span className='text-gray-300 dark:text-gray-600'>-</span>
              <a
                href='#'
                className='text-gray-500 dark:text-gray-400 hover:text-primary transition-all duration-200 hover:underline hover:scale-105'
              >
                Terms of Service
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Backdrop to close dropdown */}
      {isProfileOpen && (
        <div className='fixed inset-0 z-[130]' onClick={() => setIsProfileOpen(false)} />
      )}
    </div>
  );
}

export default Header;
