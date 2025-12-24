import React, { useCallback, useEffect, useState } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

// Mock/fallback data
const dummyOccupancyMix = [
  { value: 8, name: 'Residents inside' },
  { value: 4, name: 'Staff inside' },
  { value: 15, name: "Today's visitors" },
  { value: 6, name: 'Vendors' },
];

const dummyVisitorTrend = {
  xAxisData: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  seriesData: [
    {
      name: 'Visitors',
      data: [12, 14, 9, 15, 17, 13, 11],
    },
    {
      name: 'Deliveries',
      data: [6, 4, 5, 7, 6, 8, 5],
    },
  ],
  seriesColors: ['var(--color-primary)', 'var(--color-secondary)'],
};

const dummyActivityEntries = [
  {
    id: 1,
    description: 'Visitor Rahul S. checked in to Block A - Flat 102',
    timestamp: new Date().toISOString(),
    status: 'In progress',
    subText: 'Security verified entry via QR code',
  },
  {
    id: 2,
    description: 'Maintenance request opened for lift malfunction',
    timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    status: 'Open',
    subText: 'Reported by Block B, Flat 208',
  },
  {
    id: 3,
    description: 'Payment reminder sent for April maintenance',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    status: 'Resolved',
    subText: 'Auto reminder email sent to 23 residents',
  },
  {
    id: 4,
    description: 'Complaint escalated - Water leakage Block C',
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    status: 'Escalated',
    subText: 'Assigned to Facilities Team',
  },
];

const dummyCardData = {
  totalFlats: '14',
  todayVisitors: '15',
  pendingPayments: '₹1,24,500',
  openComplaints: '4',
};

const ResidentialDashboard: React.FC = () => {
  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // State for API data with smart fallbacks
  const [occupancyMix, setOccupancyMix] = useState(dummyOccupancyMix);
  const [visitorTrend, setVisitorTrend] = useState(dummyVisitorTrend);
  const [activityEntries, setActivityEntries] = useState(dummyActivityEntries);
  const [cardData, setCardData] = useState(dummyCardData);

  // Loading states
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [isOccupancyLoading, setIsOccupancyLoading] = useState(true);
  const [isVisitorTrendLoading, setIsVisitorTrendLoading] = useState(true);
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
    setIsStatsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/residential/dashboard/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setCardData({
          totalFlats: data.data.totalFlats || dummyCardData.totalFlats,
          todayVisitors: data.data.todayVisitors || dummyCardData.todayVisitors,
          pendingPayments: data.data.pendingPayments || dummyCardData.pendingPayments,
          openComplaints: data.data.openComplaints || dummyCardData.openComplaints,
        });
        // Remove from failed APIs on success
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Dashboard Stats:', err);
      setCardData(dummyCardData);
      // Keep the error in failedApis for retry
    } finally {
      setIsStatsLoading(false);
    }
  };

  // Enhanced retry function for Occupancy API
  const retryOccupancyAPI = async () => {
    setIsOccupancyLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/residential/dashboard/occupancy`);

      if (!res.ok) {
        throw new Error(`Occupancy API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Occupancy API returned non-JSON response');
      }

      const data = await res.json();
      const occupancyData = data?.data || dummyOccupancyMix;
      setOccupancyMix(Array.isArray(occupancyData) ? occupancyData : dummyOccupancyMix);
      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'occupancy'));
    } catch (err: any) {
      console.error('Error in Occupancy Data:', err);
      setOccupancyMix(dummyOccupancyMix);
      // Keep the error in failedApis for retry
    } finally {
      setIsOccupancyLoading(false);
    }
  };

  // Enhanced retry function for Visitor Trend API
  const retryVisitorTrendAPI = async () => {
    setIsVisitorTrendLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/residential/dashboard/visitor-trend`);

      if (!res.ok) {
        throw new Error(`Visitor Trend API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Visitor Trend API returned non-JSON response');
      }

      const data = await res.json();
      const trendData = data?.data || dummyVisitorTrend;
      setVisitorTrend(trendData);
      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'visitor-trend'));
    } catch (err: any) {
      console.error('Error in Visitor Trend Data:', err);
      setVisitorTrend(dummyVisitorTrend);
      // Keep the error in failedApis for retry
    } finally {
      setIsVisitorTrendLoading(false);
    }
  };

  // Enhanced retry function for Activity Log API
  const retryActivityLogAPI = async () => {
    setIsActivityLogLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/residential/dashboard/activity-log`);

      if (!res.ok) {
        throw new Error(`Activity Log API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Activity Log API returned non-JSON response');
      }

      const data = await res.json();
      const activityData = data?.data || dummyActivityEntries;
      setActivityEntries(Array.isArray(activityData) ? activityData : dummyActivityEntries);
      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'activity-log'));
    } catch (err: any) {
      console.error('Error in Activity Log Data:', err);
      setActivityEntries(dummyActivityEntries);
      // Keep the error in failedApis for retry
    } finally {
      setIsActivityLogLoading(false);
    }
  };

  // Fetch Dashboard Stats
  useEffect(() => {
    const fetchDashboardStats = async () => {
      setIsStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/residential/dashboard/stats`);
        if (!response.ok) throw new Error('Failed to fetch dashboard stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch dashboard stats');

        if (result.data) {
          setCardData({
            totalFlats: result.data.totalFlats || dummyCardData.totalFlats,
            todayVisitors: result.data.todayVisitors || dummyCardData.todayVisitors,
            pendingPayments: result.data.pendingPayments || dummyCardData.pendingPayments,
            openComplaints: result.data.openComplaints || dummyCardData.openComplaints,
          });
          // Remove from failed APIs if successful
          setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch dashboard stats');
        setCardData(dummyCardData);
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
        setIsStatsLoading(false);
      }
    };

    fetchDashboardStats();
  }, []);

  // Fetch Occupancy Data
  useEffect(() => {
    const fetchOccupancy = async () => {
      setIsOccupancyLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/residential/dashboard/occupancy`);

        if (!res.ok) {
          throw new Error(`Occupancy API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Occupancy API returned non-JSON response');
        }

        const data = await res.json();
        const occupancyData = data?.data || dummyOccupancyMix;
        setOccupancyMix(Array.isArray(occupancyData) ? occupancyData : dummyOccupancyMix);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'occupancy'));
      } catch (err: any) {
        console.error('Error in Occupancy Data:', err);
        setOccupancyMix(dummyOccupancyMix);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'occupancy')) {
            return [
              ...prev,
              {
                id: 'occupancy',
                name: 'Occupancy Mix',
                retryFunction: retryOccupancyAPI,
                errorMessage: 'Failed to load Occupancy Mix. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsOccupancyLoading(false);
      }
    };

    fetchOccupancy();
  }, []);

  // Fetch Visitor Trend Data
  useEffect(() => {
    const fetchVisitorTrend = async () => {
      setIsVisitorTrendLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/residential/dashboard/visitor-trend`);

        if (!res.ok) {
          throw new Error(`Visitor Trend API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Visitor Trend API returned non-JSON response');
        }

        const data = await res.json();
        const trendData = data?.data || dummyVisitorTrend;
        setVisitorTrend(trendData);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'visitor-trend'));
      } catch (err: any) {
        console.error('Error in Visitor Trend Data:', err);
        setVisitorTrend(dummyVisitorTrend);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'visitor-trend')) {
            return [
              ...prev,
              {
                id: 'visitor-trend',
                name: 'Visitor Trend',
                retryFunction: retryVisitorTrendAPI,
                errorMessage: 'Failed to load Visitor Trend. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsVisitorTrendLoading(false);
      }
    };

    fetchVisitorTrend();
  }, []);

  // Fetch Activity Log Data
  useEffect(() => {
    const fetchActivityLog = async () => {
      setIsActivityLogLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/residential/dashboard/activity-log`);

        if (!res.ok) {
          throw new Error(`Activity Log API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Activity Log API returned non-JSON response');
        }

        const data = await res.json();
        const activityData = data?.data || dummyActivityEntries;
        setActivityEntries(Array.isArray(activityData) ? activityData : dummyActivityEntries);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'activity-log'));
      } catch (err: any) {
        console.error('Error in Activity Log Data:', err);
        setActivityEntries(dummyActivityEntries);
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
    };

    fetchActivityLog();
  }, []);

  // Handlers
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
        // Error Section (with Error component inside, like Electricity.tsx)
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            rows: [
              {
                layout: 'column',
                columns: [
                  // Show stacked error effect when there are failed APIs
                  ...(failedApis.length > 0
                    ? [
                        {
                          name: 'Error',
                          props: {
                            visibleErrors: failedApis.map(api => api.errorMessage),
                            showRetry: true,
                            maxVisibleErrors: 3, // Show max 3 errors at once
                            failedApis: failedApis, // Pass all failed APIs for individual retry
                            onRetrySpecific: retrySpecificAPI, // Pass the retry function
                          },
                        },
                      ]
                    : []),
                  {
                    name: 'PageHeader',
                    props: {
                      title: 'Residential Dashboard',
                      variant: 'primary',
                      onClick: handleRefresh,
                      showMenu: false,
                      buttonsLabel: 'Generate Report',
                    },
                  },
                ],
              },
            ],
          },
        },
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
                title: 'Total Flats',
                value: cardData.totalFlats,
                icon: 'icons/Asset_managment.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: "Today's Visitors",
                value: cardData.todayVisitors,
                icon: 'icons/customer-service.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Pending Payments',
                value: cardData.pendingPayments,
                icon: 'icons/bills.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Open Complaints',
                value: cardData.openComplaints,
                icon: 'icons/alert-triggered.svg',
                loading: isStatsLoading,
              },
            },
          ],
        },
        {
          layout: {
            type: 'grid',
            columns: 2,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'PieRadiusChart',
              props: {
                title: 'Occupancy Mix',
                data: occupancyMix,
                height: 370,
                showHeader: true,
                headerTitle: 'Distribution of residents, staff, visitors and vendors',
                ariaLabel: 'Distribution of residents, staff, visitors and vendors',
                isLoading: isOccupancyLoading,
              },
            },
            {
              name: 'BarChart',
              props: {
                title: 'Daily Visitor Trend',
                xAxisData: visitorTrend.xAxisData,
                seriesData: visitorTrend.seriesData,
                seriesColors: visitorTrend.seriesColors,
                height: 360,
                showLegendInteractions: true,
                showHeader: true,
                headerTitle: 'Daily breakdown of visitors and deliveries',
                ariaLabel: 'Daily breakdown of visitors and deliveries',
                isLoading: isVisitorTrendLoading,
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
              name: 'ActivityLog',
              props: {
                title: 'Activity Log',
                entries: activityEntries,
                maxHeight: 'h-92',
                showScrollbar: true,
                className: 'mb-4',
                isLoading: isActivityLogLoading,
              },
            },
          ],
        },
      ]}
    />
  );
};

export default ResidentialDashboard;
