import React, { useCallback, useEffect, useState } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const AdminActivityLog: React.FC = () => {
  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isLoading, setIsLoading] = useState(true);
  const [activityStats, setActivityStats] = useState<any>(null);
  const [recentActivitiesData, setRecentActivitiesData] = useState<any[]>([]);

  // Filter states
  const [societyFilter, setSocietyFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('');

  // Retry specific API function
  const retrySpecificAPI = useCallback(
    (apiId: string) => {
      const api = failedApis.find(a => a.id === apiId);
      if (api) {
        api.retryFunction();
      }
    },
    [failedApis]
  );

  // Dummy data for cards
  const cardData = {
    totalActivities: activityStats?.totalActivities || '12,450',
    criticalEvents: activityStats?.criticalEvents || '23',
    activeUsers: activityStats?.activeUsers || '187',
    societies: activityStats?.societies || '126',
  };

  // Dummy data for Recent Activities Table
  const recentActivitiesTableColumns = [
    {
      key: 'time',
      label: 'Time',
      autoDateFormat: true,
    },
    { key: 'user', label: 'User' },
    { key: 'action', label: 'Action' },
    { key: 'category', label: 'Category' },
    {
      key: 'severity',
      label: 'Severity',
      render: (value: string | number | boolean | null | undefined) => {
        const severity = String(value);
        let bgColor = '';
        let textColor = '';

        switch (severity.toLowerCase()) {
          case 'critical':
            bgColor = 'bg-red-100 dark:bg-red-900/30';
            textColor = 'text-red-800 dark:text-red-200';
            break;
          case 'warning':
            bgColor = 'bg-yellow-100 dark:bg-yellow-900/30';
            textColor = 'text-yellow-800 dark:text-yellow-200';
            break;
          case 'info':
            bgColor = 'bg-blue-100 dark:bg-blue-900/30';
            textColor = 'text-blue-800 dark:text-blue-200';
            break;
          default:
            bgColor = 'bg-gray-100 dark:bg-gray-700';
            textColor = 'text-gray-800 dark:text-gray-200';
        }

        return (
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${bgColor} ${textColor}`}>
            {severity}
          </span>
        );
      },
    },
    { key: 'society', label: 'Society' },
  ];

  const recentActivitiesTableData =
    recentActivitiesData.length > 0
      ? recentActivitiesData.map(item => ({
          time: item.timestamp || item.time || new Date().toISOString(),
          user: item.user || 'N/A',
          action: item.activity || item.action || 'N/A',
          category: item.category || 'System',
          severity: item.severity || 'Info',
          society: item.society || 'All',
        }))
      : [
          {
            time: new Date(Date.now() - 5 * 60000).toISOString(),
            user: 'Admin User',
            action: 'Revenue report generated',
            category: 'Reports',
            severity: 'Info',
            society: 'Skyline Residency',
          },
          {
            time: new Date(Date.now() - 15 * 60000).toISOString(),
            user: 'System Admin',
            action: 'New society added',
            category: 'Management',
            severity: 'Info',
            society: 'Green Valley',
          },
          {
            time: new Date(Date.now() - 30 * 60000).toISOString(),
            user: 'Admin User',
            action: 'Occupancy rate updated',
            category: 'Data',
            severity: 'Info',
            society: 'Lake View Homes',
          },
          {
            time: new Date(Date.now() - 45 * 60000).toISOString(),
            user: 'System',
            action: 'Critical event detected',
            category: 'Security',
            severity: 'Critical',
            society: 'Orchid Towers',
          },
          {
            time: new Date(Date.now() - 60 * 60000).toISOString(),
            user: 'Super Admin',
            action: 'User permissions updated',
            category: 'Access Control',
            severity: 'Warning',
            society: 'Palm Grove',
          },
          {
            time: new Date(Date.now() - 90 * 60000).toISOString(),
            user: 'Admin User',
            action: 'Data export completed',
            category: 'Reports',
            severity: 'Info',
            society: 'Green Meadows',
          },
          {
            time: new Date(Date.now() - 120 * 60000).toISOString(),
            user: 'System',
            action: 'System backup completed',
            category: 'System',
            severity: 'Info',
            society: 'All',
          },
          {
            time: new Date(Date.now() - 150 * 60000).toISOString(),
            user: 'Admin User',
            action: 'Analytics report generated',
            category: 'Reports',
            severity: 'Info',
            society: 'All',
          },
          {
            time: new Date(Date.now() - 180 * 60000).toISOString(),
            user: 'Security Guard',
            action: 'Visitor entry logged',
            category: 'Security',
            severity: 'Info',
            society: 'Ocean View',
          },
          {
            time: new Date(Date.now() - 210 * 60000).toISOString(),
            user: 'Billing Admin',
            action: 'Payment processed',
            category: 'Billing',
            severity: 'Info',
            society: 'Mountain Heights',
          },
          {
            time: new Date(Date.now() - 240 * 60000).toISOString(),
            user: 'System',
            action: 'Failed login attempt',
            category: 'Security',
            severity: 'Warning',
            society: 'Sunset Apartments',
          },
          {
            time: new Date(Date.now() - 270 * 60000).toISOString(),
            user: 'Maintenance Admin',
            action: 'Maintenance request created',
            category: 'Maintenance',
            severity: 'Info',
            society: 'Riverside Complex',
          },
        ];

  // Generate filter options from data
  const severityFilterOptions = [
    { value: 'Critical', label: 'Critical' },
    { value: 'Warning', label: 'Warning' },
    { value: 'Info', label: 'Info' },
  ];

  const societiesSet = new Set<string>();
  recentActivitiesTableData.forEach(activity => {
    if (activity.society) {
      societiesSet.add(activity.society);
    }
  });
  const societyFilterOptions = Array.from(societiesSet)
    .sort()
    .map(society => ({ value: society, label: society }));

  // Generate category filter options from data
  const categoriesSet = new Set<string>();
  recentActivitiesTableData.forEach(activity => {
    if (activity.category) {
      categoriesSet.add(activity.category);
    }
  });
  const categoryFilterOptions = Array.from(categoriesSet)
    .sort()
    .map(category => ({ value: category, label: category }));

  // Filter handlers
  const handleSocietyFilterChange = (value: string) => {
    setSocietyFilter(value);
  };

  const handleCategoryFilterChange = (value: string) => {
    setCategoryFilter(value);
  };

  const handleSeverityFilterChange = (value: string) => {
    setSeverityFilter(value);
  };

  const handleClearAllFilters = () => {
    setSocietyFilter('');
    setCategoryFilter('');
    setSeverityFilter('');
  };

  // Fetch Activity Stats
  useEffect(() => {
    const fetchActivityStats = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/superadmin/activity-log/stats`);
        if (!response.ok) throw new Error('Failed to fetch activity stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch activity stats');

        if (result.data) {
          setActivityStats(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'activity-stats'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch activity stats');
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'activity-stats')) {
            return [
              ...prev,
              {
                id: 'activity-stats',
                name: 'Activity Statistics',
                retryFunction: async () => {
                  setIsLoading(true);
                  try {
                    const res = await fetch(`${BACKEND_URL}/superadmin/activity-log/stats`);
                    if (!res.ok) throw new Error('Failed to fetch activity stats');
                    const data = await res.json();
                    if (data?.success && data?.data) {
                      setActivityStats(data.data);
                      setFailedApis(prev => prev.filter(api => api.id !== 'activity-stats'));
                    }
                  } catch (error) {
                    console.error('Error retrying activity stats:', error);
                  } finally {
                    setIsLoading(false);
                  }
                },
                errorMessage: 'Failed to load Activity Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchActivityStats();
  }, []);

  // Fetch Recent Activities
  useEffect(() => {
    const fetchRecentActivities = async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/superadmin/activity-log/recent`);
        if (!response.ok) throw new Error('Failed to fetch recent activities');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch recent activities');

        if (result.data && Array.isArray(result.data)) {
          setRecentActivitiesData(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'recent-activities'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch recent activities');
        setRecentActivitiesData([]);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'recent-activities')) {
            return [
              ...prev,
              {
                id: 'recent-activities',
                name: 'Recent Activities',
                retryFunction: async () => {
                  try {
                    const res = await fetch(`${BACKEND_URL}/superadmin/activity-log/recent`);
                    if (!res.ok) throw new Error('Failed to fetch recent activities');
                    const data = await res.json();
                    if (data?.success && data?.data && Array.isArray(data.data)) {
                      setRecentActivitiesData(data.data);
                      setFailedApis(prev => prev.filter(api => api.id !== 'recent-activities'));
                    }
                  } catch (error) {
                    console.error('Error retrying recent activities:', error);
                  }
                },
                errorMessage: 'Failed to load Recent Activities. Please try again.',
              },
            ];
          }
          return prev;
        });
      }
    };

    fetchRecentActivities();
  }, []);

  return (
    <Page
      sections={[
        // Error Section
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            rows: [
              {
                layout: 'column',
                columns: [
                  ...(failedApis.length > 0
                    ? [
                        {
                          name: 'Error',
                          props: {
                            visibleErrors: failedApis.map(api => api.errorMessage),
                            showRetry: true,
                            maxVisibleErrors: 3,
                            failedApis: failedApis,
                            onRetrySpecific: retrySpecificAPI,
                          },
                        },
                      ]
                    : []),
                  {
                    name: 'PageHeader',
                    props: {
                      title: 'Admin Activity Log',
                      onBackClick: () => window.history.back(),
                      backButtonText: 'Back to Dashboard',
                      buttons: [
                        {
                          label: 'Export Logs',
                          variant: 'primary',
                          onClick: () => {
                            console.log('Download');
                          },
                        },
                        {
                          label: 'Clear Logs',
                          variant: 'danger',
                          onClick: () => {
                            console.log('Download');
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        },
        // Cards Section
        {
          layout: {
            type: 'grid',
            columns: 4,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'Card',
              props: {
                title: 'Total Activities',
                value: cardData.totalActivities,
                icon: 'icons/dashboard.svg',
                loading: isLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Critical Events',
                value: cardData.criticalEvents,
                icon: 'icons/alert-triggered.svg',
                loading: isLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Active Users',
                value: cardData.activeUsers,
                icon: 'icons/user.svg',
                loading: isLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Societies',
                value: cardData.societies,
                icon: 'icons/Asset_managment.svg',
                loading: isLoading,
              },
            },
          ],
        },
        {
          layout: {
            type: 'grid',
            columns: 1,
          },
          components: [
            {
              name: 'Table',
              props: {
                data: recentActivitiesTableData,
                columns: recentActivitiesTableColumns,
                className: 'mb-4',
                showHeader: true,
                headerTitle: 'Recent Activities',
                searchContainerClassName:
                  'p-4 bg-background-secondary dark:bg-primary-dark-light rounded-3xl',
                dateRange: 'Last 24 hours',
                showDownload: true,
                downloadFileName: 'recent-activities',
                searchable: true,
                sortable: true,
                selectable: true,
                pagination: true,
                initialRowsPerPage: 10,
                loading: isLoading,
                emptyMessage: 'No recent activities found',
                text: 'Activity',
                showFilterDropdowns: true,
                customFilterOptions: [
                  {
                    key: 'category',
                    label: 'Category',
                    options: categoryFilterOptions,
                    searchable: false,
                  },
                  {
                    key: 'severity',
                    label: 'Severity',
                    options: severityFilterOptions,
                    searchable: false,
                  },
                  {
                    key: 'society',
                    label: 'Society',
                    options: societyFilterOptions,
                    searchable: false,
                  },
                ],
                statusFilter: severityFilter,
                customFilter: {
                  society: societyFilter,
                  category: categoryFilter,
                },
                onStatusFilterChange: handleSeverityFilterChange,
                onCustomFilterChange: (key: string, value: string) => {
                  if (key === 'society') {
                    handleSocietyFilterChange(value);
                  } else if (key === 'category') {
                    handleCategoryFilterChange(value);
                  }
                },
                onClearAllFilters: handleClearAllFilters,
              },
            },
          ],
        },
      ]}
    />
  );
};

export default AdminActivityLog;
