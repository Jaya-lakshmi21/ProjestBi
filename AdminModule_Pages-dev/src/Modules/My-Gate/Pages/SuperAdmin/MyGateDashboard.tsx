import React, { useState, useEffect, useCallback } from 'react';
import Page from '@/components/global/PageC';
import { BACKEND_URL } from '@/config';

interface MyGateDashboardStats {
  totalSocieties: number;
  totalBlocks: number;
  totalUnits: number;
  activeSocieties: number;
  totalAdmins: number;
}

interface ActivityLogEntry {
  id: string | number;
  description: string;
  timestamp: string;
  status?: string;
  subText?: string;
  author?: string;
  autoDateFormat?: boolean;
}

// Dummy data for dashboard stats
const DUMMY_DASHBOARD_STATS: MyGateDashboardStats = {
  totalSocieties: 45,
  totalBlocks: 320,
  totalUnits: 2840,
  activeSocieties: 38,
  totalAdmins: 127,
};

// Dummy data for activity log
const DUMMY_ACTIVITY_LOG: ActivityLogEntry[] = [
  {
    id: 1,
    description: 'New society "Green Valley" added to the system',
    timestamp: new Date(Date.now() - 5 * 60000).toISOString(),
    status: 'success',
    subText: 'Society ID: SOC-2024-001',
    author: 'Admin User',
    autoDateFormat: true,
  },
  {
    id: 2,
    description: 'Block "Tower A" created in "Sunset Residency"',
    timestamp: new Date(Date.now() - 15 * 60000).toISOString(),
    status: 'info',
    subText: 'Block contains 24 units',
    author: 'System Admin',
    autoDateFormat: true,
  },
  {
    id: 3,
    description: 'Admin user "john.doe@example.com" registered',
    timestamp: new Date(Date.now() - 30 * 60000).toISOString(),
    status: 'success',
    subText: 'Role: Society Admin',
    author: 'Super Admin',
    autoDateFormat: true,
  },
  {
    id: 4,
    description: 'Unit "A-101" assigned to resident',
    timestamp: new Date(Date.now() - 45 * 60000).toISOString(),
    status: 'info',
    subText: 'Resident: Rajesh Kumar',
    author: 'Admin User',
    autoDateFormat: true,
  },
  {
    id: 5,
    description: 'Society "Ocean View" status updated to Active',
    timestamp: new Date(Date.now() - 60 * 60000).toISOString(),
    status: 'success',
    subText: 'Previously: Inactive',
    author: 'System Admin',
    autoDateFormat: true,
  },
  {
    id: 6,
    description: 'Bulk units import completed',
    timestamp: new Date(Date.now() - 90 * 60000).toISOString(),
    status: 'success',
    subText: '150 units imported successfully',
    author: 'Admin User',
    autoDateFormat: true,
  },
  {
    id: 7,
    description: 'Admin permissions updated for "Green Valley"',
    timestamp: new Date(Date.now() - 120 * 60000).toISOString(),
    status: 'info',
    subText: 'Permissions: Full Access',
    author: 'Super Admin',
    autoDateFormat: true,
  },
  {
    id: 8,
    description: 'New block "Tower B" added to "Sunset Residency"',
    timestamp: new Date(Date.now() - 150 * 60000).toISOString(),
    status: 'success',
    subText: 'Block contains 32 units',
    author: 'Admin User',
    autoDateFormat: true,
  },
  {
    id: 9,
    description: 'Resident data synchronized for "Ocean View"',
    timestamp: new Date(Date.now() - 180 * 60000).toISOString(),
    status: 'success',
    subText: '245 residents synchronized',
    author: 'System',
    autoDateFormat: true,
  },
  {
    id: 10,
    description: 'Admin user login from new device',
    timestamp: new Date(Date.now() - 210 * 60000).toISOString(),
    status: 'warning',
    subText: 'IP: 192.168.1.100',
    author: 'Security System',
    autoDateFormat: true,
  },
];

const MyGateDashboard: React.FC = () => {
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
  const [dashboardStats, setDashboardStats] = useState<MyGateDashboardStats>(DUMMY_DASHBOARD_STATS);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>(DUMMY_ACTIVITY_LOG);
  const [isActivityLogLoading, setIsActivityLogLoading] = useState(true);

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

  // Enhanced retry function for Stats API
  const retryStatsAPI = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/mygate/dashboard/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setDashboardStats(data.data);
        // Remove from failed APIs on success
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Dashboard Stats:', err);
      setDashboardStats(DUMMY_DASHBOARD_STATS);
      // Keep the error in failedApis for retry
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDashboardStats = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/mygate/dashboard/stats`);
      if (!response.ok) throw new Error('Failed to fetch dashboard stats');
      const result = await response.json();
      if (!result.success) throw new Error(result.message || 'Failed to fetch dashboard stats');

      if (result.data) {
        setDashboardStats(result.data);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('No data received');
      }
    } catch (err) {
      console.error(err instanceof Error ? err.message : 'Failed to fetch dashboard stats');
      setDashboardStats(DUMMY_DASHBOARD_STATS);
      // Add to failed APIs
      setFailedApis(prev => {
        if (!prev.find(api => api.id === 'stats')) {
          return [
            ...prev,
            {
              id: 'stats',
              name: 'Dashboard Statistics',
              retryFunction: retryStatsAPI,
              errorMessage: 'Failed to load Dashboard Statistics. Please try again.',
            },
          ];
        }
        return prev;
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Enhanced retry function for Activity Log API
  const retryActivityLogAPI = async () => {
    setIsActivityLogLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/mygate/activity-log?limit=50`);

      if (!res.ok) {
        throw new Error(`Activity Log API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Activity Log API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setActivityLog(data.data);
        // Remove from failed APIs on success
        setFailedApis(prev => prev.filter(api => api.id !== 'activity-log'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Activity Log:', err);
      setActivityLog(DUMMY_ACTIVITY_LOG);
      // Keep the error in failedApis for retry
    } finally {
      setIsActivityLogLoading(false);
    }
  };

  const fetchActivityLog = useCallback(async () => {
    setIsActivityLogLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/mygate/activity-log?limit=50`);
      if (!response.ok) throw new Error('Failed to fetch activity log');
      const result = await response.json();
      if (!result.success) throw new Error(result.message || 'Failed to fetch activity log');

      if (result.data) {
        setActivityLog(result.data);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'activity-log'));
      } else {
        throw new Error('No data received');
      }
    } catch (err) {
      console.error(err instanceof Error ? err.message : 'Failed to fetch activity log');
      setActivityLog(DUMMY_ACTIVITY_LOG);
      // Add to failed APIs
      setFailedApis(prev => {
        if (!prev.find(api => api.id === 'activity-log')) {
          return [
            ...prev,
            {
              id: 'activity-log',
              name: 'Activity Log',
              retryFunction: retryActivityLogAPI,
              errorMessage: 'Failed to load Activity Log. Please try again.',
            },
          ];
        }
        return prev;
      });
    } finally {
      setIsActivityLogLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardStats();
    fetchActivityLog();
  }, [fetchDashboardStats, fetchActivityLog]);

  const handleFetchLatestData = useCallback(() => {
    // Retry all failed APIs
    failedApis.forEach(api => {
      api.retryFunction();
    });
  }, [failedApis]);

  const handleRefresh = useCallback(() => {
    handleFetchLatestData();
  }, [handleFetchLatestData]);

  return (
    <Page
      sections={[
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
                      title: 'MyGate Dashboard',
                      variant: 'primary',
                      onClick: handleRefresh,
                      showMenu: false,
                    },
                  },
                ],
              },
            ],
          },
        },
        {
          layout: {
            type: 'grid' as const,
            columns: 5,
            gap: 'gap-4',
            className: '',
            rows: [
              {
                layout: 'grid',
                gap: 'gap-2',
                gridColumns: 3,
                span: { col: 3, row: 1 },
                className: 'border border-primary-border rounded-3xl p-4   bg-background-secondary',
                columns: [
                  {
                    name: 'SectionHeader',
                    props: {
                      title: 'Society Management',
                      titleLevel: 2,
                      titleSize: 'md',
                      titleVariant: 'colorPrimaryDark',
                      titleWeight: 'medium',
                      titleAlign: 'left',
                    },
                    span: { col: 3, row: 1 },
                  },
                  {
                    name: 'Card',
                    props: {
                      title: 'Total Blocks',
                      value: isLoading ? '...' : dashboardStats.totalBlocks.toString(),
                    },
                    span: { col: 1, row: 1 },
                  },
                  {
                    name: 'Card',
                    props: {
                      title: 'Total Units',
                      value: isLoading ? '...' : dashboardStats.totalUnits.toString(),
                    },
                  },
                  {
                    name: 'Card',
                    props: {
                      title: 'Active Societies',
                      value: isLoading ? '...' : '0',
                    },
                    span: { col: 1, row: 1 },
                  },
                ],
              },
              {
                layout: 'grid',
                gap: 'gap-2',
                gridColumns: 2,
                span: { col: 2, row: 1 },
                className: 'border border-primary-border rounded-3xl p-4 bg-background-secondary',
                columns: [
                  {
                    name: 'SectionHeader',
                    span: { col: 2, row: 1 },
                    props: {
                      title: 'Visitor Management',
                      titleLevel: 2,
                      titleSize: 'md',
                      titleVariant: 'colorPrimaryDark',
                      titleWeight: 'medium',
                      titleAlign: 'left',
                    },
                  },
                  {
                    name: 'Card',
                    props: {
                      title: 'Total Societies',
                      value: isLoading ? '...' : '0',
                    },
                  },
                  {
                    name: 'Card',
                    props: {
                      title: 'Total Admin',
                      value: isLoading ? '...' : '0',
                    },
                  },
                ],
              },
            ],
          },
        },

        {
          layout: {
            type: 'grid' as const,
            columns: 1,
            gap: 'gap-4',
            className: '',
          },
          components: [
            {
              name: 'ActivityLog',
              props: {
                title: 'Recent Activity',
                entries: activityLog,
                loading: isActivityLogLoading,
                maxHeight: 'h-140',
                showScrollbar: true,
                showDownload: true,
                downloadFileName: 'mygate-activity-log',
              },
            },
          ],
        },
      ]}
    />
  );
};

export default MyGateDashboard;
