import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from '@components/global/Sidebar';
import Header from '@components/global/Header';
import { useApp } from '@context/AppContext';
// import Cookies from 'js-cookie';

interface MainLayoutProps {
  children?: React.ReactNode;
  footer?: {
    companyName: string;
    showShareButton: boolean;
  };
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
  showThemeToggle?: boolean;
  showAppDownload?: boolean;

  // API Configuration
  apiBaseUrl?: string;

  // Notification functionality props
  onFetchNotifications?: () => Promise<any[]>;
  onMarkNotificationAsRead?: (notificationId: string) => Promise<void>;
  onMarkAllNotificationsAsRead?: () => Promise<void>;
}

const MainLayout: React.FC<MainLayoutProps> = ({
  appDownload,
  showThemeToggle = true,
  showAppDownload = true,

  // API Configuration
  apiBaseUrl,

  // Notification props
  onFetchNotifications,
  onMarkNotificationAsRead,
  onMarkAllNotificationsAsRead,
}) => {
  const { toggleTheme, toggleSidebar } = useApp();
  const navigate = useNavigate();
  const [, forceUpdate] = useState({});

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

  // Function to get page title based on current route
  // const getPageTitle = () => {
  //     switch (location.pathname) {
  //         case '/':
  //             return 'Dashboard';
  //         case '/super-admin':
  //             return 'Super Admin Dashboard';
  //         case '/apps':
  //             return 'Apps Management';
  //         case '/apps/pages':
  //             return 'Pages Module';
  //         case '/apps/media-library':
  //             return 'Media Library';
  //         case '/apps/applications':
  //             return 'Applications';
  //         case '/apps/branding':
  //             return 'Branding';
  //         case '/apps/domain-hosting':
  //             return 'Domain & Hosting';
  //         case '/apps/modules':
  //             return 'Modules';
  //         case '/all-tickets':
  //             return 'All Tickets';
  //         case '/tickets-filtered':
  //             // Get the filter from URL to show appropriate title
  //             const urlParams = new URLSearchParams(window.location.search);
  //             const filter = urlParams.get('filter');
  //             switch (filter) {
  //                 case 'high-priority':
  //                     return 'High Priority Tickets';
  //                 case 'open':
  //                     return 'Open Tickets';
  //                 case 'in-progress':
  //                     return 'In Progress Tickets';
  //                 case 'closed':
  //                     return 'Closed Tickets';
  //                 default:
  //                     return 'All Tickets';
  //             }
  //         case '/consumers':
  //             return 'Consumers';
  //         case '/users':
  //             return 'Users';
  //         case '/role-management':
  //             return 'Role Management';
  //         case '/occupancy-status':
  //             return 'Occupancy Status';
  //         case '/bills/prepaid':
  //             return 'Prepaid Bills';
  //         case '/bills/postpaid':
  //             return 'Postpaid Bills';
  //         case '/profile':
  //             return 'Profile';
  //         default:
  //             return 'Dashboard';
  //     }
  // };

  // Navigation handler for sidebar
  const handleNavigate = (path: string) => {
    navigate(path);
  };

  const handleShareClick = () => {
    if (!appDownload) return;

    if (navigator.share) {
      navigator.share({
        title: 'Download our Mobile App',
        text: 'Check out our mobile app!',
        url: appDownload.downloadUrl,
      });
    } else {
      navigator.clipboard.writeText(appDownload.downloadUrl);
      alert('Download link copied to clipboard!');
    }
  };
  const [showTariff, setShowTariff] = useState(false);

  return (
    <div className='flex h-screen bg-white overflow-x-hidden'>
      <Sidebar
        onNavigate={handleNavigate}
        footer={{ showShareButton: true }}
        appDownload={appDownload}
        showThemeToggle={showThemeToggle}
        onThemeToggle={toggleTheme}
        onShareClick={handleShareClick}
        showAppDownload={showAppDownload}
        // Pass setter to Sidebar
        onToggleTariff={setShowTariff}
        // ⭐ IMPORTANT: Must match Header's appId
        appId='admin'
      />
      <div className='flex flex-col flex-1 min-w-0'>
        {/* Pass notification props and API URL to Header */}
        <Header
          title='Dashboard'
          onSidebarToggle={toggleSidebar}
          apiBaseUrl={apiBaseUrl}
          onFetchNotifications={onFetchNotifications}
          onMarkNotificationAsRead={onMarkNotificationAsRead}
          onMarkAllNotificationsAsRead={onMarkAllNotificationsAsRead}
          // Pass state to Header
          tariff={showTariff}
          // ⭐ IMPORTANT: Must match Sidebar's appId
          appId='admin'
        />
        <main className='flex-1 px-6 py-4 bg-white overflow-x-hidden overflow-y-auto dark:bg-primary-dark hide-scrollbar-y'>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
