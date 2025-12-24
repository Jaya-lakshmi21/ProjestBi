import React, { useState, useEffect } from 'react';
import { formatTableDate } from '../../utils/dateFormat';

interface Notification {
  id: string;
  type: string;
  label: string;
  title: string;
  dateTime: string;
  isUnread: boolean;
  isNew: boolean;
  redirectUrl: string;
  message?: string;
  category: string;
}

interface NotificationSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Notification[];
  onNotificationClick?: (notification: Notification) => void;
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  className?: string;
}

const NotificationSidebar: React.FC<NotificationSidebarProps> = ({
  isOpen,
  onClose,
  notifications: propNotifications = [],
  onNotificationClick,
  onMarkAsRead,
  onMarkAllAsRead,
  className = '',
}) => {
  
  const [activeTab, setActiveTab] = useState<'Unread' | 'Tickets' | 'All'>('Unread');
  const [expandedNotifications, setExpandedNotifications] = useState<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<Notification[]>(propNotifications);

  // Update local state when prop changes
  useEffect(() => {
    setNotifications(propNotifications);
  }, [propNotifications]);

  // Filter notifications based on active tab
  const filteredNotifications = notifications.filter(notification => {
    if (activeTab === 'All') return true;
    if (activeTab === 'Unread') return notification.isUnread;
    if (activeTab === 'Tickets') return notification.type === 'ticket';
    return true;
  });

  // Group notifications by "Today" and "Older"
  const today = new Date().toDateString();
  const todayNotifications = filteredNotifications.filter(n => {
    const notificationDate = new Date(n.dateTime).toDateString();
    return notificationDate === today;
  });
  const olderNotifications = filteredNotifications.filter(n => {
    const notificationDate = new Date(n.dateTime).toDateString();
    return notificationDate !== today;
  });

  const unreadCount = notifications.filter(n => n.isUnread).length;
  const ticketsCount = notifications.filter(n => n.type === 'ticket').length;
  const totalCount = notifications.length;

  const handleTitleClick = async (notification: Notification, e: React.MouseEvent) => {
    e.stopPropagation();

    // Toggle expand/collapse for description
    setExpandedNotifications((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(notification.id)) {
        newSet.delete(notification.id);
      } else {
        newSet.add(notification.id);
      }
      return newSet;
    });

    // Handle redirect
    if (onNotificationClick) {
      onNotificationClick(notification);
    }

    // Mark as read if unread
    if (onMarkAsRead) {
      if (notification.isUnread) {
        try {
          await onMarkAsRead(notification.id);

          // ✅ UPDATE LOCAL STATE IMMEDIATELY
          setNotifications(prev =>
            prev.map(notif =>
              notif.id === notification.id ? { ...notif, isUnread: false, isNew: false } : notif
            )
          );
        } catch (error) {
          console.error('❌ [NOTIFICATION-SIDEBAR] Failed to mark as read:', error);
        }
      } else {
        console.log(' [NOTIFICATION-SIDEBAR] Notification already read, skipping');
      }
    } else {
      console.log('❌ [NOTIFICATION-SIDEBAR] onMarkAsRead prop not provided!');
    }
  };

  const handleTimestampClick = (notificationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNotifications(prev => {
      const newSet = new Set(prev);
      if (newSet.has(notificationId)) {
        newSet.delete(notificationId);
      } else {
        newSet.add(notificationId);
      }
      return newSet;
    });
  };

  const getCategoryDisplay = (category: string) => {
    return category.toLowerCase().replace(/\s+/g, '_');
  };

  const getTypeIcon = (type: string) => {
    const iconProps = {
      width: 16,
      height: 16,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "white",
      strokeWidth: 2,
      strokeLinecap: "round" as const,
      strokeLinejoin: "round" as const,
      className: "w-4 h-4"
    };

    switch (type) {
      case 'meter':
        return (
          <svg {...iconProps}>
            <path d="M12 2v20M2 12h20" />
            <circle cx="12" cy="12" r="4" />
            <path d="m12 8 4 4-4 4" />
          </svg>
        );
        
      case 'ticket':
        return (
          <svg {...iconProps}>
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
            <polyline points="14,2 14,8 20,8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10,9 9,9 8,9" />
          </svg>
        );
        
      case 'alert':
        return (
          <svg {...iconProps}>
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        );
        
      case 'success':
        return (
          <svg {...iconProps}>
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22,4 12,14.01 9,11.01" />
          </svg>
        );
        
      case 'warning':
        return (
          <svg {...iconProps}>
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        );
        
      case 'system':
        return (
          <svg {...iconProps}>
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
            <line x1="8" y1="21" x2="16" y2="21" />
            <line x1="12" y1="17" x2="12" y2="21" />
          </svg>
        );
        
      default:
        return (
          <svg {...iconProps}>
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        );
    }
  };


  const getTypeGradientClass = (type: string) => {
    switch (type) {
      case 'meter':
        return 'notification-icon-meter'; // Danger gradient for meter issues
      case 'ticket':
        return 'notification-icon-ticket'; // Primary gradient for tickets
      case 'alert':
        return 'notification-icon-alert'; // Danger gradient for alerts
      case 'success':
        return 'notification-icon-success'; // Success gradient
      case 'warning':
        return 'notification-icon-warning'; // Warning gradient
      case 'system':
        return 'notification-icon-system'; // Neutral gradient for system
      default:
        return 'notification-icon-default'; // Default primary gradient
    }
  };

  const renderNotificationGroup = (notifications: Notification[], title: string) => {
    if (notifications.length === 0) return null;

    return (
      <div className='mb-6'>
        <h4 className='text-sm font-semibold text-text-primary dark:text-white mb-3 px-4'>
          {title}
        </h4>
        <div className='space-y-0'>
          {notifications.map(notification => {
            const isExpanded = expandedNotifications.has(notification.id);
            return (
              <div
                key={notification.id}
                className='border-b border-primary-border dark:border-dark-border last:border-b-0'
              >
                <div className='px-6 py-4'>
                  <div className='flex items-start gap-3'>
                    {/* Type-based icon */}
                    <div className='flex-shrink-0'>
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shadow-lg ${getTypeGradientClass(notification.type)}`}
                      >
                        {getTypeIcon(notification.type)}
                      </div>
                    </div>

                    {/* Content */}
                    <div className='flex-1 min-w-0'>
                      <div className='flex items-start justify-between gap-2'>
                        <div className='flex-1'>
                          {/* Title - Clickable for redirect */}
                          <h5
                            className='text-lg font-medium text-text-primary dark:text-white mb-1 cursor-pointer hover:text-primary transition-colors duration-200'
                            onClick={e => handleTitleClick(notification, e)}
                          >
                            {notification.title}
                          </h5>

                          {/* Message area - Shows when expanded */}
                          {notification.message && isExpanded && (
                            <div className='mb-2'>
                              <p className='text-xs text-text-secondary dark:text-text-secondary'>
                                {notification.message}
                              </p>
                            </div>
                          )}

                          {/* Timestamp and category - Timestamp is clickable */}
                          <div className="flex items-center gap-2 text-xs text-text-secondary dark:text-text-secondary">
                            <span 
                              className="cursor-pointer hover:text-primary transition-colors duration-200"
                              onClick={e => handleTimestampClick(notification.id, e)}
                            >
                              {formatTableDate(notification.dateTime)}
                            </span>
                            <span>•</span>
                            <span className='text-text-secondary dark:text-text-secondary'>
                              {getCategoryDisplay(notification.category)}
                            </span>
                          </div>
                        </div>
                        {/* Red dot for unread */}
                        {notification.isUnread && (
                          <div className='w-2 h-2 bg-danger rounded-full flex-shrink-0 mt-1'></div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Backdrop with blur */}
      {isOpen && (
        <div
          className='fixed inset-0 backdrop-blur-sm z-[120] bg-black/20'
          onClick={onClose}
          style={{ display: isOpen ? 'block' : 'none' }}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed top-0 right-0 h-full w-96 shadow-2xl transform transition-transform duration-300 ease-in-out z-[130] rounded-l-3xl bg-transparent ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        } ${className}`}
        style={{ display: isOpen ? 'block' : 'none' }}
      >
        <div className='flex flex-col h-full bg-white dark:bg-primary-dark'>
          {/* Header */}
          <div className='flex items-center justify-between p-6 border-b border-primary-border dark:border-dark-border'>
            <h2 className='text-lg font-bold text-text-primary dark:text-white'>Notifications</h2>
            <div
              onClick={onClose}
              className='p-2 hover:bg-primary-lightest dark:hover:bg-primary-dark-light rounded-full transition-colors duration-200'
              aria-label='Close notifications'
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

          {/* Tabs */}
          <div className='px-6 py-4 border-b border-primary-border dark:border-dark-border'>
            <div className='flex space-x-1  p-1 border border-primary-border dark:border-dark-border rounded-3xl '>
              <span
                onClick={() => setActiveTab('Unread')}
                className={`flex-1 py-2 px-3 text-sm font-medium rounded-3xl transition-all duration-200 flex items-center justify-center gap-2 ${
                  activeTab === 'Unread'
                    ? 'bg-primary-lightest text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>Unread</span>
                {unreadCount > 0 && (
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full flex-shrink-0 min-w-[20px] ${
                      activeTab === 'Unread' ? 'bg-secondary text-primary' : 'bg-danger text-white'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </span>
              <span
                onClick={() => setActiveTab('Tickets')}
                className={`flex-1 py-2 px-3 text-sm font-medium rounded-3xl transition-all duration-200 flex items-center justify-center gap-2 ${
                  activeTab === 'Tickets'
                    ? 'bg-primary-lightest text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>Tickets</span>
                {ticketsCount > 0 && (
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full flex-shrink-0 min-w-[20px] ${
                      activeTab === 'Tickets' ? 'bg-secondary text-primary' : 'bg-danger text-white'
                    }`}
                  >
                    {ticketsCount}
                  </span>
                )}
              </span>
              <span
                onClick={() => setActiveTab('All')}
                className={`flex-1 py-2 px-3 text-sm font-medium rounded-3xl transition-all duration-200 flex items-center justify-center gap-2 ${
                  activeTab === 'All'
                    ? 'bg-primary-lightest text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>All</span>
                {totalCount > 0 && (
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full flex-shrink-0 min-w-[20px] ${
                      activeTab === 'All'
                        ? 'bg-secondary text-white'
                        : 'bg-text-secondary text-white'
                    }`}
                  >
                    {totalCount}
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Notifications List */}
          <div className='flex-1 overflow-y-auto'>
            {filteredNotifications.length === 0 ? (
              <div className='flex flex-col items-center justify-center h-full text-center px-6'>
                <div className='w-16 h-16 rounded-full flex items-center justify-center mb-4 bg-primary-lightest'>
                  <svg
                    width='24'
                    height='24'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    className='w-8 h-8 text-text-secondary'
                  >
                    <path d='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'></path>
                    <path d='M10.3 21a1.94 1.94 0 0 0 3.4 0'></path>
                  </svg>
                </div>

                <h3 className='text-lg font-semibold text-text-primary dark:text-white mb-2'>
                  No notifications
                </h3>
                <p className='text-sm text-text-secondary dark:text-text-secondary'>
                  {activeTab === 'All'
                    ? "You're all caught up!"
                    : `No ${activeTab.toLowerCase()} notifications`}
                </p>
              </div>
            ) : (
              <div>
                {/* Today's notifications */}
                {todayNotifications.length > 0 ? (
                  renderNotificationGroup(todayNotifications, 'Today')
                ) : (
                  <div className='px-4 py-6 text-center'>
                    <p className='text-sm text-text-secondary dark:text-text-secondary'>
                      No notifications today
                    </p>
                  </div>
                )}

                {/* Older notifications */}
                {renderNotificationGroup(olderNotifications, 'Older')}
              </div>
            )}
          </div>

          {/* Footer - Mark all as read button */}
          {filteredNotifications.length > 0 && unreadCount > 0 && (
            <div className='p-6 border-t border-primary-border dark:border-dark-border'>
              <button
                onClick={onMarkAllAsRead}
                className='w-full py-3 text-center text-sm font-medium bg-secondary text-white rounded-lg hover:bg-secondary/90 transition-colors duration-200'
              >
                Mark all as read
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default NotificationSidebar;
