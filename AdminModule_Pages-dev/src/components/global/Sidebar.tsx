import '@/styles/custom.css';
import { forceLightMode, useApp } from '@context/AppContext';
import { Squircle } from '@squircle-js/react';
import Cookies from 'js-cookie';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Button from './Button';
import ColoredIcon from './ColoredIcon';

interface SubMenuItem {
  title: string;
  link?: string;
  icon?: string;
  count?: number;
  hasSubmenu?: boolean;
  submenu?: SubMenuItem[];
}

interface MenuItem {
  title: string;
  icon: string;
  link?: string;
  hasSubmenu?: boolean;
  submenu?: SubMenuItem[];
  count?: number;
}

interface MenuCategory {
  category: string;
  items: MenuItem[];
}

interface SidebarProps {
  isCollapsed: boolean;
  currentPath?: string;
  onToggleTariff?: (value: boolean) => void; // new

  onNavigate?: (path: string) => void;
  menus?: MenuCategory[];
  appDownload?: {
    enabled: boolean;
    title: string;
    subtitle: string;
    buttonText: string;
    backgroundImage: string;
    downloadUrl: string;
    logo: {
      src: string;
      alt: string;
    };
  };
  clientLogo?: {
    src: string;
    alt: string;
    title: string;
  };
  footer?: {
    showShareButton: boolean;
  };
  showThemeToggle?: boolean;
  showAppDownload?: boolean;
  showClientLogo?: boolean;
  className?: string;
  onThemeToggle?: () => void;
  onShareClick?: () => void;
  onLogout?: () => void;
  // Theme control props for sub-apps
  disableThemeToggle?: boolean; // Disable theme toggle functionality
  forceThemeState?: boolean; // Force a specific theme state (true = dark, false = light)
  enableSubAppThemeBridge?: boolean; // Enable theme communication with parent app
  tokenName?: string; // Name of the token cookie/localStorage item
  // App identification for isolated sidebar state
  appId?: string; // Unique identifier for the app (e.g., "admin", "gmr", "tgnpdcl")
  showBills?: boolean; // Control visibility of Bills section
}

const defaultMenus: MenuCategory[] = [
  // {
  //   category: "GMR & Support",
  //   items: [
  //     {
  //       title: "Dashboard",
  //       icon: "icons/dashboard.svg",
  //       link: "/consumer-dashboard",
  //     },
  //     {
  //       title: "Consumer Detail View",
  //       icon: "icons/dashboard.svg",
  //       link: "/consumer-detail-view",
  //     },
  //     {
  //       title: "Consumers",
  //       icon: "icons/consumers.svg",
  //       link: "/consumers",
  //     },
  //     {
  //       title: "Tickets",
  //       icon: "icons/customer-service.svg",
  //       link: "/tickets",
  //     },
  //     {
  //       title: "All Tickets",
  //       icon: "icons/customer-service.svg",
  //       link: "/all-tickets",
  //     },
  //   ],
  // },
  {
    category: 'GENERAL',
    items: [
      {
        title: 'Dashboard',
        icon: 'icons/dashboard.svg',
        link: '/superadmin',
      },

      // {
      //   title: "DTR Dashboard",
      //   icon: "icons/dashboard.svg",
      //   link: "/dtr-dashboard",
      // },
      //   {
      //     title: "DG Dashboard",
      //     icon: "icons/dashboard.svg",
      //     link: "/dg-dashboard",
      //   },
      //   {
      //     title: "Data Logger Dashboard",
      //     icon: "icons/dashboard.svg",
      //     link: "/data-logger",
      //   },
      {
        title: 'Applications',
        icon: 'icons/Asset_managment.svg',
        link: '/applications',
      },
      {
        title: 'Modules',
        icon: 'icons/dashboard.svg',
        link: '/modules',
      },
      {
        title: 'Users',
        icon: 'icons/user.svg',
        link: '/users',
      },
      {
        title: 'Tickets',
        icon: 'icons/customer-service.svg',
        link: '/tickets',
      },
      {
        title: 'Device Maintenance',
        icon: 'icons/Asset_managment.svg',
        hasSubmenu: true,
        submenu: [
          {
            title: 'Meters',
            link: '/maintenance-application/meters',
          },
          {
            title: 'Modems',
            link: '/maintenance-application/modems',
          },
        ],
      },
      // {
      //   title: 'Node Chart Test',
      //   icon: 'icons/dashboard.svg',
      //   link: '/nodechart-test',
      // },
    ],
  },
  // {
  //   category: 'DTR',
  //   items: [
  //     {
  //       title: 'Add Consumer',
  //       icon: 'icons/meter_alert.svg',
  //       link: '/add-consumer',
  //     },
  //   ],
  // },
  // {
  //   category: 'Common Modules',
  //   items: [
  //     {
  //       title: 'Asset Managment',
  //       icon: 'icons/Asset_managment.svg',
  //       link: '/asset-managment',
  //     },
  //     {
  //       title: 'Application Setup',
  //       icon: 'icons/apps-icon.svg',
  //       link: '/apps',
  //     },
  //     {
  //       title: 'Role',
  //       icon: 'icons/Asset_managment.svg',
  //       link: '/role-managment',
  //     },
  //     {
  //       title: 'Useranagment',
  //       icon: 'icons/user_managment.svg',
  //       link: '/user',
  //       hasSubmenu: true,
  //       submenu: [
  //         {
  //           title: 'Users',
  //           icon: 'icons/dashboard.svg',
  //           link: '/users',
  //         },
  //         {
  //           title: 'Role Management',
  //           icon: 'icons/dashboard.svg',
  //           link: '/role-management',
  //         },
  //       ],
  //     },
  //     {
  //       title: 'Meter Management',
  //       icon: 'icons/meter_managment.svg',
  //       link: '/meter',
  //       hasSubmenu: true,
  //       submenu: [
  //         {
  //           title: 'Meter List',
  //           icon: 'icons/dashboard.svg',
  //           link: '/meters',
  //         },
  //         {
  //           title: 'Data Logger',
  //           icon: 'icons/dashboard.svg',
  //           link: '/data-logger',
  //         },
  //       ],
  //     },
  //     // {
  //     //   title: "Bills",
  //     //   icon: "icons/meter_managment.svg",
  //     //   link: "/meter",
  //     //   hasSubmenu: true,
  //     //   submenu: [
  //     //     {
  //     //       title: "Prepaid",
  //     //       icon: "icons/dashboard.svg",
  //     //       link: "/prepaid",
  //     //     },
  //     //     {
  //     //       title: "PostPaid",
  //     //       icon: "icons/dashboard.svg",
  //     //       link: "/postpaid",
  //     //     },
  //     //   ],
  //     // },
  //   ],
  // },
];

const defaultProps: Partial<Omit<SidebarProps, 'isCollapsed' | 'onThemeToggle'>> = {
  // appDownload: {
  //   enabled: true,
  //   title: "Download our Mobile App",
  //   subtitle: "Get easy in another way",
  //   buttonText: "Download App",
  //   backgroundImage: "images/download-app.svg",
  //   downloadUrl: "https://your-app-download-url.com",
  //   logo: {
  //     src: "images/changed-logo.svg",
  //     alt: "App Logo",
  //   },
  // },
  // clientLogo: {
  //   src: 'images/bi-logo.png',
  //   alt: 'Client Logo',
  //   title: 'Client Info',
  // },
  showAppDownload: false,
  onLogout: () => {
    const allCookies = Cookies.get();
    Object.keys(allCookies).forEach((cookieName) => {
      Cookies.remove(cookieName);
    });

    localStorage.clear();
    sessionStorage.clear();
    window.location.href = '/auth/logout';
  },
};

const Sidebar = ({
  currentPath,
  onNavigate,
  menus = defaultMenus,
  appDownload = defaultProps.appDownload,
  clientLogo = defaultProps.clientLogo,
  footer = defaultProps.footer,
  showThemeToggle = true,
  showAppDownload = true,
  showClientLogo = true,
  className = '',
  onLogout = defaultProps.onLogout,
  onThemeToggle,
  onShareClick,
  // Theme control props for sub-apps
  disableThemeToggle = false,
  forceThemeState,
  enableSubAppThemeBridge = false,
  tokenName = '',
  // App identification
  appId = 'default',
  showBills = false, // Default to false - Bills section hidden by default
}: Omit<SidebarProps, 'isCollapsed'>) => {
  const { isDarkMode: contextIsDarkMode } = useApp();

  // App-specific sidebar state (independent per app)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      const storageKey = `sidebarCollapsed_${appId}`;
      const savedState = localStorage.getItem(storageKey);
      const result = savedState ? JSON.parse(savedState) : false;
      return result;
    } catch (error) {
      console.warn('Error reading app-specific sidebar state in Sidebar:', error);
      return false;
    }
  });

  // Force re-render when state changes
  const [, _forceUpdate] = useState({});
  const triggerUpdate = () => _forceUpdate({});

  // Listen for sidebar toggle events specific to this app
  useEffect(() => {
    const handleSidebarToggle = (event: CustomEvent) => {
      const eventAppId = event.detail?.appId;

      // Only update if the event is for this specific app
      if (eventAppId === appId) {
        const storageKey = `sidebarCollapsed_${appId}`;
        const savedState = localStorage.getItem(storageKey);
        const newState = savedState ? JSON.parse(savedState) : false;

        setIsSidebarCollapsed(newState);
        // Force re-render to ensure UI updates
        triggerUpdate();
      }
    };

    window.addEventListener('sidebarToggled' as any, handleSidebarToggle);

    return () => {
      window.removeEventListener('sidebarToggled' as any, handleSidebarToggle);
    };
  }, [appId, isSidebarCollapsed]);

  // Backup: Listen to localStorage changes directly
  useEffect(() => {
    const storageKey = `sidebarCollapsed_${appId}`;

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === storageKey) {
        const newState = e.newValue ? JSON.parse(e.newValue) : false;
        setIsSidebarCollapsed(newState);
        triggerUpdate();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [appId]);

  // Sub-app theme state management
  const [subAppThemeState, setSubAppThemeState] = useState<boolean>(() => {
    if (enableSubAppThemeBridge) {
      const savedTheme = localStorage.getItem('theme');
      return savedTheme === 'dark' || (!savedTheme && false);
    }
    return false;
  });

  // Use forced theme state if provided, sub-app state if bridge enabled, otherwise use context
  const isDarkMode = enableSubAppThemeBridge
    ? subAppThemeState
    : forceThemeState !== undefined
      ? forceThemeState
      : contextIsDarkMode;
  // Theme bridge handler for sub-apps
  const handleSubAppThemeToggle = () => {
    if (!enableSubAppThemeBridge) return;

    const newThemeState = !subAppThemeState;
    setSubAppThemeState(newThemeState);

    // Update DOM
    const html = document.documentElement;
    if (newThemeState) {
      html.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      html.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }

    // Communicate with parent app via postMessage
    try {
      window.parent?.postMessage(
        {
          type: 'THEME_CHANGE',
          payload: {
            isDarkMode: newThemeState,
            theme: newThemeState ? 'dark' : 'light',
          },
        },
        '*'
      );
    } catch (error) {
      console.log('Parent communication not available:', error);
    }

    // Dispatch custom event for other components
    window.dispatchEvent(
      new CustomEvent('themeChanged', {
        detail: { isDarkMode: newThemeState },
      })
    );
  };

  // Listen for theme changes from parent app
  useEffect(() => {
    if (!enableSubAppThemeBridge) return;

    const handleParentMessage = (event: MessageEvent) => {
      if (event.data?.type === 'THEME_UPDATE') {
        const { isDarkMode: parentThemeState } = event.data.payload;
        setSubAppThemeState(parentThemeState);

        // Update DOM to match parent
        const html = document.documentElement;
        if (parentThemeState) {
          html.classList.add('dark');
          localStorage.setItem('theme', 'dark');
        } else {
          html.classList.remove('dark');
          localStorage.setItem('theme', 'light');
        }
      }
    };

    // Listen for storage changes (in case parent updates localStorage directly)
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === 'theme') {
        const newThemeState = event.newValue === 'dark';
        setSubAppThemeState(newThemeState);

        const html = document.documentElement;
        if (newThemeState) {
          html.classList.add('dark');
        } else {
          html.classList.remove('dark');
        }
      }
    };

    window.addEventListener('message', handleParentMessage);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('message', handleParentMessage);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [enableSubAppThemeBridge]);

  // Initialize theme on mount for sub-apps
  useEffect(() => {
    if (!enableSubAppThemeBridge) return;

    const html = document.documentElement;
    if (subAppThemeState) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, []);

  // Force light mode for sub-apps on mount
  useEffect(() => {
    if (enableSubAppThemeBridge) {
      // Force light mode for sub-apps
      forceLightMode();
    }
  }, [enableSubAppThemeBridge]);

  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({});
  const [filteredMenus, setFilteredMenus] = useState<MenuCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [, forceUpdate] = useState({});

  // Listen for custom events from fallback context
  useEffect(() => {
    const handleThemeChange = () => {
      forceUpdate({});
    };

    const handleSidebarToggle = () => {
      forceUpdate({});
    };

    window.addEventListener('themeChanged', handleThemeChange);
    window.addEventListener('sidebarToggled', handleSidebarToggle);

    return () => {
      window.removeEventListener('themeChanged', handleThemeChange);
      window.removeEventListener('sidebarToggled', handleSidebarToggle);
    };
  }, []);

  // Get user permissions from JWT token (only once on mount)
  useEffect(() => {
    setIsLoading(true);
    const token = Cookies.get(tokenName) || localStorage.getItem(tokenName);
    if (token) {
      try {
        // Decode JWT token to get permissions
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map(function (c) {
              return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            })
            .join('')
        );
        const decodedToken = JSON.parse(jsonPayload);
        const permissions = decodedToken.permissions || [];
        setUserPermissions(permissions);
      } catch (error) {
        setUserPermissions([]);
      }
    } else {
      setUserPermissions([]);
    }
    setIsLoading(false);
  }, [tokenName]); // Empty dependency array - only run once on mount

  // Filter menus based on stored permissions
  useEffect(() => {
    if (isLoading) return; // Don't filter while loading

    const buildGroupedMenusFromPermissions = (perms: string[]): MenuCategory[] => {
      const items: MenuItem[] = [];

      const hasDTR = perms.includes('dtr_dashboard');
      const hasConsumerDashboard = perms.includes('consumer_dashboard');
      const hasBoth = hasDTR && hasConsumerDashboard;

      if (hasBoth) {
        // Both permissions: Show Dashboard submenu with both dashboards
        const dashboardChildren: SubMenuItem[] = [];
        dashboardChildren.push({
          title: 'DTR Dashboard',
          link: '/dtr-dashboard',
        });
        dashboardChildren.push({
          title: 'Consumer Dashboard',
          link: '/consumer-dashboard',
        });

        items.push({
          title: 'Dashboard',
          icon: 'icons/dashboard.svg',
          hasSubmenu: true,
          submenu: dashboardChildren,
        });

        // 2. Consumers
        if (perms.includes('consumer')) {
          items.push({
            title: 'Consumers',
            icon: 'icons/consumers.svg',
            link: '/consumers',
          });
        }

        // 3. Bills
        if (showBills) {
          const billsChildren: SubMenuItem[] = [
            {
              title: 'Prepaid',
              link: '/bills/prepaid',
            },
            {
              title: 'Postpaid',
              link: '/bills/postpaid',
            },
          ];
          items.push({
            title: 'Bills',
            icon: 'icons/bills.svg',
            hasSubmenu: true,
            submenu: billsChildren,
          });
        }

        // 4. Tickets
        if (perms.includes('tickets')) {
          items.push({
            title: 'Tickets',
            icon: 'icons/customer-service.svg',
            link: '/tickets',
          });
        }

        // 5. Asset Management
        if (perms.includes('asset_management')) {
          items.push({
            title: 'Asset Management',
            icon: 'icons/Asset_managment.svg',
            link: '/asset-management',
          });
        }

        // 6. Events
        items.push({
          title: 'Events',
          icon: 'icons/alert.svg',
          link: '/meter-alert',
        });

        // 7. User Management
        const userChildren: SubMenuItem[] = [];
        if (perms.includes('users') || perms.includes('user_management_default')) {
          userChildren.push({ title: 'Users', link: '/users' });
        }
        if (perms.includes('role_management')) {
          userChildren.push({
            title: 'Role Management',
            link: '/role-management',
          });
        }
        if (userChildren.length > 0) {
          items.push({
            title: 'User Management',
            icon: 'icons/user_managment.svg',
            hasSubmenu: true,
            submenu: userChildren,
          });
        }
      } else if (hasDTR) {
        // Only DTR Dashboard: Show DTR flow
        items.push({
          title: 'DTR Dashboard',
          icon: 'icons/dashboard.svg',
          link: '/dtr-dashboard',
        });

        // RTC page (visible when user has 'rtc' permission)
        if (perms.includes('rtc')) {
          items.push({
            title: 'Meter RTC',
            icon: 'icons/rtc.svg',
            link: '/rtc',
          });
        }

        if (perms.includes('asset_management')) {
          items.push({
            title: 'Asset Management',
            icon: 'icons/Asset_managment.svg',
            link: '/asset-management',
          });
        }

        items.push({
          title: 'Events',
          icon: 'icons/alert.svg',
          link: '/meter-alert',
        });

        if (perms.includes('tamper_alerts')) {
          items.push({
            title: 'Tamper Alerts',
            icon: 'icons/alert.svg',
            link: '/tamper-alerts',
          });
        }

        if (perms.includes('load_survey')) {
          items.push({
            title: 'Load Survey',
            icon: 'icons/loadSurvey.svg',
            link: '/load-survey',
          });
        }

        if (perms.includes('instantaneous')) {
          items.push({
            title: 'Instantaneous',
            icon: 'icons/instantaneous.svg',
            link: '/instantaneous',
          });
        }

        if (perms.includes('billing_data')) {
          items.push({
            title: 'Billing Data',
            icon: 'icons/billing.svg',
            link: '/billing-data',
          });
        }

        if (perms.includes('tickets')) {
          items.push({
            title: 'Tickets',
            icon: 'icons/customer-service.svg',
            link: '/tickets',
          });
        }

        const userChildren: SubMenuItem[] = [];
        if (perms.includes('users') || perms.includes('user_management_default')) {
          userChildren.push({ title: 'Users', link: '/users' });
        }
        if (perms.includes('role_management')) {
          userChildren.push({
            title: 'Role Management',
            link: '/role-management',
          });
        }
        if (userChildren.length > 0) {
          items.push({
            title: 'User Management',
            icon: 'icons/user_managment.svg',
            hasSubmenu: true,
            submenu: userChildren,
          });
        }
      } else {
        // Only Consumer Dashboard or neither: Show Consumer flow
        // 1. Consumer Dashboard
        if (hasConsumerDashboard) {
          items.push({
            title: 'Dashboard',
            icon: 'icons/dashboard.svg',
            link: '/consumer-dashboard',
          });
        }

        // 2. Consumers
        if (perms.includes('consumer')) {
          items.push({
            title: 'Consumers',
            icon: 'icons/consumers.svg',
            link: '/consumers',
          });
        }

        // 3. Bills
        if (showBills) {
          const billsChildren: SubMenuItem[] = [
            {
              title: 'Prepaid',
              link: '/bills/prepaid',
            },
            {
              title: 'Postpaid',
              link: '/bills/postpaid',
            },
          ];
          items.push({
            title: 'Bills',
            icon: 'icons/bills.svg',
            hasSubmenu: true,
            submenu: billsChildren,
          });
        }
        // Note: When showBills is false, Bills section is not displayed even if permissions allow it
        // RTC page (visible when user has 'rtc' permission)
        if (perms.includes('rtc')) {
          items.push({
            title: 'Meter RTC',
            icon: 'icons/rtc.svg',
            link: '/rtc',
          });
        }

        // Tamper Alerts
        if (perms.includes('tamper_alerts')) {
          items.push({
            title: 'Tamper Alerts',
            icon: 'icons/eventAlert.svg',
            link: '/tamper-alerts',
          });
        }

        // Load Survey
        if (perms.includes('load_survey')) {
          items.push({
            title: 'Load Survey',
            icon: 'icons/loadSurvey.svg',
            link: '/load-survey',
          });
        }

        // Instantaneous
        if (perms.includes('instantaneous')) {
          items.push({
            title: 'Instantaneous',
            icon: 'icons/instantaneous.svg',
            link: '/instantaneous',
          });
        }

        // Billing Data
        if (perms.includes('billing_data')) {
          items.push({
            title: 'Billing Data',
            icon: 'icons/billing.svg',
            link: '/billing-data',
          });
        }

        // 4. Tickets
        if (perms.includes('tickets')) {
          items.push({
            title: 'Tickets',
            icon: 'icons/customer-service.svg',
            link: '/tickets',
          });
        }

        if (perms.includes('asset_management')) {
          items.push({
            title: 'Asset Management',
            icon: 'icons/Asset_managment.svg',
            link: '/asset-management',
          });
        }
        // 5. Meter Management
        // const meterChildren: SubMenuItem[] = [];
        // if (perms.includes("meter_list")) meterChildren.push({ title: "Meter List", link: "/meters" });
        // if (perms.includes("data_logger_master")) meterChildren.push({ title: "Data Logger", link: "/data-logger" });
        // if (meterChildren.length > 0 || perms.includes("meter_management") || perms.includes("asset_management")) {
        //   items.push({
        //     title: "Meter Management",
        //     icon: "icons/meter_managment.svg",
        //     hasSubmenu: true,
        //     submenu: meterChildren,
        //   });
        // }

        // 6. User Management
        const userChildren: SubMenuItem[] = [];
        if (perms.includes('users') || perms.includes('user_management_default')) {
          userChildren.push({ title: 'Users', link: '/users' });
        }
        if (perms.includes('role_management')) {
          userChildren.push({
            title: 'Role Management',
            link: '/role-management',
          });
        }
        if (userChildren.length > 0) {
          items.push({
            title: 'User Management',
            icon: 'icons/user_managment.svg',
            hasSubmenu: true,
            submenu: userChildren,
          });
        }
      }

      // Deduplicate by title just in case
      const seen: Record<string, boolean> = {};
      const deduped = items.filter((it) => (seen[it.title] ? false : (seen[it.title] = true)));

      return deduped.length ? [{ category: 'GENERAL', items: deduped }] : [];
    };

    if (userPermissions && userPermissions.length > 0) {
      const built = buildGroupedMenusFromPermissions(userPermissions);
      setFilteredMenus(built);
    } else {
      // Filter default menus based on showBills prop
      let menusToUse = menus;
      if (!showBills) {
        menusToUse = menus
          .map((category) => ({
            ...category,
            items: category.items.filter((item) => item.title !== 'Bills'),
          }))
          .filter((category) => category.items.length > 0);
      } else {
        // Add Bills section to default menus if showBills is true and it doesn't exist
        const hasBills = menus.some((category) =>
          category.items.some((item) => item.title === 'Bills')
        );
        if (!hasBills) {
          menusToUse = [...menus];
          // Find GENERAL category or create it
          const generalIndex = menusToUse.findIndex((cat) => cat.category === 'GENERAL');
          if (generalIndex >= 0) {
            menusToUse[generalIndex] = {
              ...menusToUse[generalIndex],
              items: [
                ...menusToUse[generalIndex].items,
                {
                  title: 'Bills',
                  icon: 'icons/bills.svg',
                  hasSubmenu: true,
                  submenu: [
                    {
                      title: 'Prepaid',
                      link: '/bills/prepaid',
                    },
                    {
                      title: 'Postpaid',
                      link: '/bills/postpaid',
                    },
                  ],
                },
              ],
            };
          } else {
            menusToUse.push({
              category: 'GENERAL',
              items: [
                {
                  title: 'Bills',
                  icon: 'icons/bills.svg',
                  hasSubmenu: true,
                  submenu: [
                    {
                      title: 'Prepaid',
                      link: '/bills/prepaid',
                    },
                    {
                      title: 'Postpaid',
                      link: '/bills/postpaid',
                    },
                  ],
                },
              ],
            });
          }
        }
      }
      setFilteredMenus(menusToUse);
    }
  }, [userPermissions, menus, isLoading, showBills]);

  // Utility function to clear permissions (can be called on logout)
  const clearPermissions = () => {
    setUserPermissions([]);
    setFilteredMenus([]);
  };

  // Expose clearPermissions function globally for logout scenarios
  if (typeof window !== 'undefined') {
    (window as any).clearSidebarPermissions = clearPermissions;
  }

  // Debug: log permissions, loading and incoming menus
  useEffect(() => {
    // Debug logging removed
  }, [isLoading, userPermissions, menus]);

  // Debug: log filtered menus whenever computed
  useEffect(() => {
    // Debug logging removed
  }, [filteredMenus]);

  // Debug: log current path when it changes
  useEffect(() => {
    try {
      // Current location for debugging (intentionally unused)
      // const _loc = useLocation();
    } catch {
      // useLocation failed - silently handle
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPath]);

  // Use currentPath prop if provided, otherwise fallback to useLocation for standalone usage
  let pathname = currentPath;
  try {
    const location = useLocation();
    if (!pathname) pathname = location.pathname;
  } catch {
    // useLocation failed, use currentPath or default to '/'
    pathname = currentPath || '/';
  }

  // Memoize the first available link to avoid recalculating on every render
  const firstAvailableLink = useMemo((): string | null => {
    if (filteredMenus.length === 0 || isLoading) return null;

    for (const category of filteredMenus) {
      for (const item of category.items) {
        if (item.link) {
          return item.link;
        }
        if (item.submenu && item.submenu.length > 0) {
          const firstSubmenuLink = item.submenu.find((sub) => sub.link)?.link;
          if (firstSubmenuLink) return firstSubmenuLink;
        }
      }
    }
    return null;
  }, [filteredMenus, isLoading]);

  // Memoize the active match check to avoid unnecessary recalculations
  const hasActiveMatch = useMemo(() => {
    if (filteredMenus.length === 0) return false;
    return filteredMenus.some((category) =>
      category.items.some(
        (item) =>
          item.link === pathname ||
          (item.submenu && item.submenu.some((sub) => sub.link === pathname))
      )
    );
  }, [filteredMenus, pathname]);

  // Determine if we should use default selection (only for visual styling)
  const shouldUseDefault = !hasActiveMatch && !isLoading && (pathname === '/' || pathname === '');

  // Calculate effective pathname for styling only - no navigation
  const effectivePathname = shouldUseDefault && firstAvailableLink ? firstAvailableLink : pathname;

  const toggleSubmenu = (menuTitle: string) => {
    setExpandedMenus((prev) => ({
      ...prev,
      [menuTitle]: !prev[menuTitle],
    }));
  };

  return (
    <div
      key={`sidebar-${appId}-${isSidebarCollapsed}`} // Force re-render when state changes
      className={`flex-shrink-0 transition-[width] duration-300 ease-in-out ${
        isSidebarCollapsed ? 'w-20' : 'w-72'
      }`}
    >
      <nav
        className={`h-screen flex flex-col justify-between items-center w-full bg-background-secondary dark:bg-primary-dark-light border-t-0 border-r border-r-primary-border relative dark:border-dark-border ${className}`}
        aria-label="Main navigation"
      >
        <div className="flex flex-col w-full h-fit overflow-hidden overflow-y-auto scrollbar-hide">
          <header
            className={` dark:bg-primary-dark flex justify-center border-b border-b-primary-border dark:border-dark-border items-center ${
              isSidebarCollapsed ? 'bg-primary px-4' : 'bg-white px-10'
            } py-6`}
          >
            <span
              onClick={() => onNavigate?.('/')}
              className="cursor-pointer hover:opacity-80 transition-opacity duration-200"
              aria-label="Go to home page"
            >
              <img
                src={
                  isSidebarCollapsed
                    ? isDarkMode
                      ? 'images/bi-white-logo.svg'
                      : 'images/changed-logo.svg'
                    : isDarkMode
                      ? 'images/bi-white-logo.svg'
                      : 'images/bi-blue-logo.svg'
                }
                alt="Company Logo"
                className={`md:block ${isSidebarCollapsed ? 'w-8' : 'w-[170px]'}`}
              />
            </span>
          </header>
          <main className="flex p-4 flex-col w-full md:block dark:bg-primary-dark-light">
            {isLoading ? (
              // Loading skeleton
              <div className="space-y-4">
                <div className="animate-pulse">
                  <div className="h-4 bg-background-secondary dark:bg-primary-dark-light rounded w-3/4 mb-2"></div>
                  <div className="space-y-2">
                    <div className="h-8 bg-background-secondary dark:bg-primary-dark-light rounded"></div>
                    <div className="h-8 bg-background-secondary dark:bg-primary-dark-light rounded"></div>
                    <div className="h-8 bg-background-secondary dark:bg-primary-dark-light rounded"></div>
                  </div>
                </div>
                <div className="animate-pulse">
                  <div className="h-4 bg-background-secondary dark:bg-primary-dark-light rounded w-1/2 mb-2"></div>
                  <div className="space-y-2">
                    <div className="h-8 bg-background-secondary dark:bg-primary-dark-light rounded"></div>
                    <div className="h-8 bg-background-secondary dark:bg-primary-dark-light rounded"></div>
                  </div>
                </div>
              </div>
            ) : (
              filteredMenus.map((category, categoryIndex) => (
                <section
                  key={categoryIndex}
                  className="flex flex-col w-full"
                  aria-label={category.category}
                >
                  {!isSidebarCollapsed && (
                    <h2 className="px-4 py-2 text-sm font-semibold uppercase text-text-secondary dark:text-white">
                      {category.category}
                    </h2>
                  )}
                  <ul className="list-none p-0 m-0 gap-1 flex flex-col">
                    {category.items.map((menuItem, itemIndex) => (
                      <li key={itemIndex}>
                        {menuItem.hasSubmenu ? (
                          <div className="relative w-full">
                            <div
                              style={{
                                filter:
                                  effectivePathname === menuItem.link
                                    ? 'drop-shadow(0px 2px 2px var(--color-shadow-primary))'
                                    : 'none',
                              }}
                              className="mb-1"
                            >
                              <Squircle
                                cornerRadius={10}
                                cornerSmoothing={1}
                                onClick={() => toggleSubmenu(menuItem.title)}
                                className={`flex items-center gap-4 py-3 px-4 text-sm cursor-pointer w-full text-left ${
                                  effectivePathname === menuItem.link
                                    ? 'text-primary bg-white dark:bg-brand-blue dark:text-white text-sm font-bold hover:font-semibold'
                                    : 'text-main hover:bg-white hover:text-primary hover:font-semibold dark:text-white dark:hover:bg-primary-dark-light dark:hover:text-white text-sm font-normal'
                                }`}
                                aria-expanded={expandedMenus[menuItem.title]}
                                aria-controls={`submenu-${menuItem.title}`}
                              >
                                <span className="w-6 h-6 flex items-center justify-center">
                                  <img
                                    src={menuItem.icon}
                                    alt=""
                                    className={`w-6 h-6 icon-dark-filter transition-all duration-200 ${
                                      effectivePathname === menuItem.link
                                        ? 'icon-filter'
                                        : 'group-hover:icon-filter'
                                    }`}
                                    aria-hidden="true"
                                  />
                                </span>
                                {!isSidebarCollapsed && (
                                  <div className="flex items-center justify-between w-full gap-2">
                                    <span>{menuItem.title}</span>
                                    <span
                                      className={`transition-transform ${
                                        expandedMenus[menuItem.title] ? 'rotate-180' : ''
                                      }`}
                                    >
                                      <ColoredIcon
                                        src="icons/arrow-down.svg"
                                        alt=""
                                        className="w-3 h-3"
                                        aria-hidden="true"
                                      />
                                    </span>
                                  </div>
                                )}
                              </Squircle>
                            </div>
                            {!isSidebarCollapsed && (
                              <ul
                                id={`submenu-${menuItem.title}`}
                                className={`relative flex flex-col overflow-hidden transition-all duration-300 ease-in-out pl-0 ${
                                  expandedMenus[menuItem.title]
                                    ? 'max-h-[500px] opacity-100'
                                    : 'max-h-0 opacity-0'
                                }`}
                              >
                                {/* Vertical line for submenu */}
                                <span
                                  className="absolute left-6 top-0 w-0.5 bg-text-secondary dark:bg-dark-border z-0"
                                  style={{
                                    height: `${(menuItem.submenu?.length || 0) * 45 - 24}px`,
                                  }}
                                ></span>
                                {menuItem.submenu?.map((subItem, subIndex) => (
                                  <li key={subIndex} className="relative">
                                    {/* Horizontal line for each submenu item */}
                                    <span className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-0.5 bg-text-secondary dark:bg-dark-border z-20"></span>
                                    <span
                                      onClick={() => subItem.link && onNavigate?.(subItem.link)}
                                      className={`block ml-4 mr-4 py-3 px-8 pl-8 rounded-lg transition-all duration-200 w-full text-left text-sm cursor-pointer relative z-10 ${
                                        effectivePathname === subItem.link
                                          ? 'bg-[linear-gradient(to_right,transparent_0_10%,white_8%_100%)] !important  text-primary shadow font-bold'
                                          : 'text-text-secondary hover:text-primary font-normal'
                                      }`}
                                      role="button"
                                      tabIndex={0}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          subItem.link && onNavigate?.(subItem.link);
                                        }
                                      }}
                                    >
                                      {subItem.title}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ) : (
                          <div
                            style={{
                              filter:
                                effectivePathname === menuItem.link
                                  ? 'drop-shadow(0px 2px 2px var(--color-shadow-primary))'
                                  : 'none',
                            }}
                          >
                            <Squircle
                              onClick={() => {
                                if (menuItem.title === 'Logout' && onLogout) {
                                  onLogout();
                                } else if (menuItem.link) {
                                  onNavigate?.(menuItem.link);
                                }
                              }}
                              cornerRadius={10}
                              cornerSmoothing={1}
                              className={`flex items-center gap-4 py-3 px-4 text-sm cursor-pointer group w-full text-left ${
                                effectivePathname === menuItem.link
                                  ? 'text-primary bg-white dark:bg-primary dark:text-white font-bold'
                                  : 'text-main hover:bg-white hover:text-primary hover:font-semibold dark:text-white dark:hover:bg-primary-dark-light dark:hover:text-white font-normal'
                              }`}
                            >
                              <span className="w-6 h-6 flex items-center justify-center">
                                <img
                                  src={menuItem.icon}
                                  alt=""
                                  className={`w-6 h-6 icon-dark-filter transition-all duration-200 ${
                                    effectivePathname === menuItem.link ? 'icon-filter' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </span>
                              {!isSidebarCollapsed && (
                                <div
                                  className={`flex items-center justify-between w-full gap-2 ${
                                    effectivePathname === menuItem.link
                                      ? 'font-bold'
                                      : 'font-normal hover:font-semibold'
                                  }`}
                                >
                                  <span>{menuItem.title}</span>
                                  {menuItem.count && (
                                    <span
                                      className={`w-7 h-7 rounded-full text-xs text-white font-bold flex justify-center group-hover:bg-brand items-center ${
                                        effectivePathname === menuItem.link
                                          ? 'bg-primary dark:bg-secondary'
                                          : 'bg-primary dark:bg-secondary'
                                      }`}
                                    >
                                      {menuItem.count}
                                    </span>
                                  )}
                                </div>
                              )}
                            </Squircle>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </main>
        </div>
        <footer className="flex flex-col w-full justify-between gap-5 h-fit p-4 dark:bg-primary-dark-light">
          {!isSidebarCollapsed ? (
            <>
              {showAppDownload && appDownload?.enabled && (
                <section className="rounded-lg bg-[url('/images/download-app.svg')] bg-cover bg-center flex flex-col items-center justify-center p-6 gap-4">
                  <div className="flex items-center justify-between w-full">
                    <span className="w-10 h-10 bg-primary rounded-full transition-all duration-300 flex justify-center items-center">
                      <img
                        src={appDownload.logo.src}
                        alt={appDownload.logo.alt}
                        className="w-5 h-5"
                        aria-hidden="true"
                      />
                    </span>

                    <span className="bg-secondary text-white text-xs font-medium rounded-lg px-2 py-1">
                      New
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-white text-2xl font-bold">{appDownload.title}</h3>
                    <p className="text-white text-sm font-semibold">{appDownload.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      label={appDownload.buttonText}
                      variant="primary"
                      onClick={() => {
                        window.open(appDownload.downloadUrl, '_blank');
                      }}
                    />
                    {footer?.showShareButton && (
                      <span
                        className="w-10 h-10 flex items-center justify-center bg-white rounded-full p-2 cursor-pointer transition-colors duration-300 hover:bg-primary-lightest"
                        aria-label="Share app"
                        onClick={onShareClick}
                      >
                        <ColoredIcon
                          src="icons/share.svg"
                          alt=""
                          className="w-5 h-5"
                          aria-hidden="true"
                        />
                      </span>
                    )}
                  </div>
                </section>
              )}

              {/* Client Logo Section */}
              {showClientLogo && clientLogo && (
                <section className="rounded-lg  dark:bg-primary-dark  rounded-3xl  h-full flex flex-col items-center justify-center p-4 gap-3 h-12 ">
                  <div className="flex items-center justify-center w-[6.5rem] h-[6.5rem] rounded-full bg-white border border-primary-border dark:border-dark-border p-2 overflow-hidden">
                    <img
                      src={clientLogo.src}
                      alt={clientLogo.alt}
                      className="w-full h-full object-contain"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-md font-medium text-text-secondary dark:text-text-tertiary">
                    {clientLogo.title}
                  </p>
                </section>
              )}

              <div className="flex items-center justify-between w-full">
                <p className="text-xs text-text-secondary dark:text-text-tertiary">
                  © {new Date().getFullYear()} Bestinfra Pvt. Ltd.
                </p>

                {showThemeToggle && (
                  <div
                    className={`w-10 h-10 border border-primary-border dark:border-dark-border rounded-full flex justify-center items-center ${
                      disableThemeToggle ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    }`}
                    aria-label="Toggle dark mode"
                    onClick={
                      disableThemeToggle
                        ? undefined
                        : enableSubAppThemeBridge
                          ? handleSubAppThemeToggle
                          : onThemeToggle
                    }
                  >
                    <img
                      className="w-5 h-5"
                      src={`${isDarkMode ? 'icons/sun.svg' : 'icons/moon.svg'}`}
                      alt=""
                      aria-hidden="true"
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-4 gap-4 w-full">
              <span className="w-10 h-10 bg-transparent p-2 rounded-full">
                <ColoredIcon
                  src="icons/andriod-app.svg"
                  alt=""
                  className="w-full h-full"
                  aria-hidden="true"
                />
              </span>

              {/* Client Logo Section for Collapsed State */}
              {showClientLogo && clientLogo && (
                <div className="flex flex-col items-center gap-2">
                  <span className="w-8 h-8 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg flex items-center justify-center">
                    <img
                      src={clientLogo.src}
                      alt={clientLogo.alt}
                      className="w-5 h-5 object-contain"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              )}

              {showThemeToggle && (
                <div
                  className={`w-10 h-10 border border-primary-border dark:border-dark-border rounded-full flex justify-center items-center ${
                    disableThemeToggle ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                  }`}
                  aria-label="Toggle dark mode"
                  onClick={
                    disableThemeToggle
                      ? undefined
                      : enableSubAppThemeBridge
                        ? handleSubAppThemeToggle
                        : onThemeToggle
                  }
                >
                  <img
                    className="w-5 h-5"
                    src={`${isDarkMode ? 'icons/sun.svg' : 'icons/moon.svg'}`}
                    alt=""
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>
          )}
        </footer>
      </nav>
    </div>
  );
};

// Utility function for main app to listen to sub-app theme changes
export const setupSubAppThemeListener = (onThemeChange: (isDarkMode: boolean) => void) => {
  const handleMessage = (event: MessageEvent) => {
    if (event.data?.type === 'THEME_CHANGE') {
      const { isDarkMode } = event.data.payload;
      onThemeChange(isDarkMode);
    }
  };

  window.addEventListener('message', handleMessage);

  return () => {
    window.removeEventListener('message', handleMessage);
  };
};

// Utility function for main app to send theme updates to sub-apps
export const notifySubAppsThemeChange = (isDarkMode: boolean) => {
  // Get all iframes (sub-apps)
  const iframes = document.querySelectorAll('iframe');

  iframes.forEach((iframe) => {
    try {
      iframe.contentWindow?.postMessage(
        {
          type: 'THEME_UPDATE',
          payload: {
            isDarkMode,
            theme: isDarkMode ? 'dark' : 'light',
          },
        },
        '*'
      );
    } catch (error) {
      console.log('Could not communicate with iframe:', error);
    }
  });
};

export default Sidebar;
