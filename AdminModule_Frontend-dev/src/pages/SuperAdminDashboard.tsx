import { useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import PageC from '@/components/global/PageC';
import { getSuperAdminDashboardStats, getAppUsage } from '@/api/dashboardApi';
import type { DashboardStats, AppUsageData } from '@/api/dashboardApi';
import { BACKEND_URL } from '@/config';
// @ts-ignore
import { debounce } from 'throttle-debounce';
// import { is } from 'zod/v4/locales';

// Dummy data for fallback
const dummyDashboardData: DashboardStats = {
  kpiCards: {
    totalSubApps: { value: '0', thisMonth: 0, percentageChange: '0' },
    activeUsers: { current: 0, last_month: 0, difference: 0, percentage_change: 0 },
    dailyLogins: { current: 0, last_month: 0, difference: 0, percentage_change: 0 },
    issues: { current: 0, last_month: 0, difference: 0, percentage_change: 0 },
  },
  charts: {
    dailyLoginTrends: [
      { used: 124, total: 350, name: 'TGNPDCL' },
      { used: 89, total: 250, name: 'GMR' },
      { used: 65, total: 180, name: 'Railway' },
      { used: 42, total: 120, name: 'Lkea' },
      { used: 38, total: 100, name: 'NTPC' },
    ] as any,
    appUsageDistribution: {
      xAxisData: ['TGNPDCL', 'GMR', 'Railway', 'Lkea', 'NTPC'],
      seriesData: [
        { name: 'Mobile', data: [0, 0, 0, 0, 0] },
        { name: 'Desktop', data: [0, 0, 0, 0, 0] },
        { name: 'Tab', data: [0, 0, 0, 0, 0] },
      ],
    },
  },
  recentApps: [],
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalApps: 0,
    appsPerPage: 6,
  },
};

const SuperAdminDashboard: React.FC = () => {
  const navigate = useNavigate();

  // State for API data
  const [dashboardData, setDashboardData] = useState<DashboardStats>(dummyDashboardData);

  // State for app usage data
  const [appUsageData, setAppUsageData] = useState<AppUsageData | null>(null);

  // Loading states
  const [isDashboardLoading, setIsDashboardLoading] = useState(true);
  const [_isAppUsageLoading, setIsAppUsageLoading] = useState(true);

  // State for tracking failed APIs
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [appsPerPage] = useState(6);
  const [searchValue, setSearchValue] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [dgSets, setDgSets] = useState<any[]>([]);
  const [isDgLoading, setIsDgLoading] = useState(true);

  console.log(searchValue, isSearching);

  // Generic API fetch helper with error handling
  const fetchWithErrorHandling = useCallback(
    async <T,>(
      apiCall: () => Promise<T>,
      setData: (data: T) => void,
      setLoading: (loading: boolean) => void,
      apiId: string,
      apiName: string,
      retryFunction: () => Promise<void>,
      fallbackData: T
    ) => {
      setLoading(true);
      try {
        const data = await apiCall();
        setData(data);
        setFailedApis(prev => prev.filter(api => api.id !== apiId));
      } catch (err: any) {
        console.error(`Error in ${apiName}:`, err);
        setData(fallbackData);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === apiId)) {
            return [
              ...prev,
              {
                id: apiId,
                name: apiName,
                retryFunction,
                errorMessage: `Failed to load ${apiName}. Please try again.`,
              },
            ];
          }
          return prev;
        });
      } finally {
        setTimeout(() => setLoading(false), 1000);
      }
    },
    []
  );

  // Retry functions - using refs to avoid circular dependencies
  const retryDashboardAPI = useCallback(async () => {
    await fetchWithErrorHandling(
      () => getSuperAdminDashboardStats(currentPage, appsPerPage),
      setDashboardData,
      setIsDashboardLoading,
      'dashboard',
      'Dashboard Data',
      retryDashboardAPI,
      dummyDashboardData
    );
  }, [currentPage, appsPerPage, fetchWithErrorHandling]);

  const retryAppUsageAPI = useCallback(async () => {
    await fetchWithErrorHandling(
      getAppUsage,
      data => setAppUsageData(data),
      setIsAppUsageLoading,
      'appUsage',
      'App Usage Data',
      retryAppUsageAPI,
      { xAxisData: [], seriesData: [] } as AppUsageData
    );
  }, [fetchWithErrorHandling]);

  // Retry specific API
  const retrySpecificAPI = (apiId: string) => {
    const api = failedApis.find(a => a.id === apiId);
    if (api) {
      api.retryFunction();
    }
  };

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce(300, (searchTerm: string) => {
      setIsSearching(true);
      setSearchValue(searchTerm);
      setCurrentPage(1); // Reset to first page when searching
      // Reset searching state after a short delay
      setTimeout(() => setIsSearching(false), 100);
    }),
    []
  );

  // Fetch dashboard data from backend
  useEffect(() => {
    fetchWithErrorHandling(
      () => getSuperAdminDashboardStats(currentPage, appsPerPage),
      setDashboardData,
      setIsDashboardLoading,
      'dashboard',
      'Dashboard Data',
      retryDashboardAPI,
      dummyDashboardData
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, appsPerPage]);

  // Fetch app usage data from backend
  useEffect(() => {
    fetchWithErrorHandling(
      getAppUsage,
      data => setAppUsageData(data),
      setIsAppUsageLoading,
      'appUsage',
      'App Usage Data',
      retryAppUsageAPI,
      { xAxisData: [], seriesData: [] } as AppUsageData
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup debounced function on unmount
  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  // KPI Cards Data - Using real data from backend
  const kpiCards = [
    {
      title: 'Total Sub-Apps',
      value: dashboardData?.kpiCards?.totalSubApps?.value || '0',
      icon: 'icons/apps-add.svg',
      showTrend: true,
      comparisonValue: parseFloat(dashboardData?.kpiCards?.totalSubApps?.percentageChange || '0'),
      subtitle1: `${dashboardData?.kpiCards?.totalSubApps?.thisMonth || 0} created this month`,
      subtitle2: `${dashboardData?.kpiCards?.totalSubApps?.percentageChange || 0}% from last month`,
      onValueClick: () => navigate('/sub-apps'),
      bg: 'bg-stat-icon-gradient',
      loading: isDashboardLoading,
    },
    {
      title: 'Active Sub-Apps Users',
      value: dashboardData?.kpiCards?.activeUsers?.current?.toString() || '0',
      icon: 'icons/active-users.svg',
      showTrend: true,
      comparisonValue: dashboardData?.kpiCards?.activeUsers?.percentage_change || 0,
      subtitle1: 'Across all applications',
      subtitle2: `${dashboardData?.kpiCards?.activeUsers?.percentage_change || 0}% from last month`,
      onValueClick: () => navigate('/active-users'),
      bg: 'bg-stat-icon-gradient',
      loading: isDashboardLoading,
    },
    {
      title: 'Daily Logins',
      value: dashboardData?.kpiCards?.dailyLogins?.current?.toString() || '0',
      icon: 'icons/daily-logins.svg',
      showTrend: true,
      comparisonValue: dashboardData?.kpiCards?.dailyLogins?.percentage_change || 0,
      subtitle1: 'Last 24 hours',
      subtitle2: `${dashboardData?.kpiCards?.dailyLogins?.percentage_change || 0}% from last month`,
      onValueClick: () => navigate('/daily-logins'),
      bg: 'bg-stat-icon-gradient',
      loading: isDashboardLoading,
    },
    {
      title: 'Active Tickets',
      value: dashboardData?.kpiCards?.issues?.current?.toString() || '0',
      icon: 'icons/alert-triggered.svg',
      showTrend: true,
      comparisonValue: dashboardData?.kpiCards?.issues?.percentage_change || 0,
      subtitle1: 'Needs attention',
      subtitle2: `${dashboardData?.kpiCards?.issues?.percentage_change || 0}% from last month`,
      onValueClick: () => navigate('/issues'),
      bg: 'bg-stat-icon-gradient',
      loading: isDashboardLoading,
    },
  ];

  const dailyLoginTrendsRawData = dashboardData?.charts?.dailyLoginTrends || [
    { used: 124, total: 350, name: 'TGNPDCL' },
    { used: 89, total: 250, name: 'GMR' },
    { used: 65, total: 180, name: 'Railway' },
    { used: 42, total: 120, name: 'Lkea' },
    { used: 38, total: 100, name: 'NTPC' },
  ];

  // Transform to pie chart format: use 'used' as value for percentage, display only the name
  const dailyLoginTrendsData = dailyLoginTrendsRawData.map((item: any) => {
    // If data comes from backend in old format (with value), use it directly
    if (item.value !== undefined) {
      return item;
    }
    // Otherwise, use just the name and use 'used' for value
    return {
      value: item.used || 0,
      name: item.name,
    };
  });

  // App Usage Distribution Data for Bar Chart - Using real data from dedicated API
  const appUsageChartData = {
    xAxisData: appUsageData?.xAxisData || ['TGNPDCL', 'GMR', 'Railway', 'Lkea', 'NTPC'],
    seriesData: appUsageData?.seriesData || [
      {
        name: 'Mobile',
        data: [100, 80, 70, 50, 40],
      },
      {
        name: 'Tablet',
        data: [30, 20, 20, 10, 10],
      },
      {
        name: 'App',
        data: [320, 220, 190, 120, 100],
      },
    ],
    seriesColors: [
      '#163B7C', // Blue for Mobile
      '#55b56c', // Green for Desktop
      '#EAB308', // Yellow for Tab
      '#163B7C', // Blue for Mobile
      '#EAB308', // Yellow for Tablet
      '#55b56c', // Green for App
    ],
  };

  // Recent Apps Data - Using real data from backend
  // const recentApps = dashboardData?.recentApps || [];
  // const pagination = dashboardData?.pagination;

  // Filter apps based on search term
  // const filteredApps = recentApps.filter((app: any) => {
  //   if (!searchValue.trim()) return true;

  //   const searchTerms = searchValue.toLowerCase().trim().split(/\s+/);
  //   const appData = [
  //     app.appName || '',
  //     app.company || '',
  //     app.category || '',
  //     app.subdomain || '',
  //     app.status || '',
  //   ]
  //     .join(' ')
  //     .toLowerCase();

  //   return searchTerms.every(term => appData.includes(term));
  // });

  // Pagination handlers
  // const handlePreviousPage = () => {
  //   if (currentPage > 1) {
  //     setCurrentPage(currentPage - 1);
  //   }
  // };

  // const handleNextPage = () => {
  //   if (pagination && currentPage < pagination.totalPages) {
  //     setCurrentPage(currentPage + 1);
  //   }
  // };

  // // Search handler with debouncing
  // const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  //   const newValue = e.target.value;
  //   setDisplaySearchValue(newValue); // Update UI immediately
  //   debouncedSearch(newValue); // Debounce the actual search
  // };

  // Fetch ALL SUB APPS → Show as DGCards
  const fetchDgSets = async () => {
    try {
      setIsDgLoading(true);

      const response = await fetch(`${BACKEND_URL}/apps/sub-apps/data`);
      if (!response.ok) throw new Error('Failed to fetch DG sets');

      const json = await response.json();
      const data = json.data;

      const formatted = data.map((item: any) => ({
        logoSrc: item.project.logo ?? null,
        title: item.project.project_name,
        subtitle: item.project.project_code,

        totalMeters: item.meters.total_meters,
        nonCommunicatingMeters: item.meters.non_communicating,
        meterHealthPercent: item.meters.meter_health_score,
        meterHealthStatus: item.meters.meter_health_status_text,

        totalUptime: item.server_details.total_uptime_hours,
        totalDownTime: item.server_details.total_downtime_hours,
        errorLogs: item.server_details.error_logs,
        warnings: item.server_details.warnings,

        loadingTime: `${item.performance.loading_time_sec}s`,
        databaseSize: `${item.performance.database_size_gb} GB`,
        requestCount: item.performance.total_requests.toLocaleString(),
        externalApis: item.performance.external_api_count,

        modulesUsedPlaceholder: 'Modules Used',
        modules: item.modules.list.map((m: string) => ({
          name: m,
          version: '1.0.0',
        })),

        moduleTableData: item.modules.list.map((m: string, index: number) => ({
          id: `${m}-${index}`,
          sNo: index + 1,
          moduleName: m,
          moduleVersion: '1.0.0',
        })),

        onQuickAction: () => window.open(item.project.project_code, '_blank'),
      }));

      setDgSets(formatted);
    } catch (error) {
      console.error('DG Sets Error:', error);
      setDgSets([]);
    } finally {
      setTimeout(() => setIsDgLoading(false), 300);
    }
  };

  // Load DG Sets data on component mount
  useEffect(() => {
    fetchDgSets();
  }, []);

  return (
    <div className=''>
      <PageC
        sections={[
          // Error Section - Above PageHeader
          ...(failedApis.length > 0
            ? [
                {
                  layout: {
                    type: 'column' as const,
                    gap: 'gap-4',
                    rows: [
                      {
                        layout: 'column' as const,
                        columns: [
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
                        ],
                      },
                    ],
                  },
                },
              ]
            : []),
          // Header section
          {
            layout: {
              type: 'grid' as const,
              columns: 1,
              className: 'P-4 bg:background-secondary',
            },
            components: [
              {
                name: 'PageHeader',
                props: {
                  title: 'Super Admin Dashboard',
                  buttonsLabel: 'Create New App',
                  variant: 'primary',
                  onClick: () => navigate('/apps'),
                  showMenu: true,
                  showDropdown: true,
                  menuItems: [
                    { id: 'create-project', label: 'Create Project' },
                    { id: 'export', label: 'Export Report' },
                  ],
                  onMenuItemClick: (itemId: string) => {
                    switch (itemId) {
                      case 'create-project':
                        navigate('/apps');
                        break;
                      case 'export':
                        // Export functionality
                        break;
                    }
                  },
                },
              },
            ],
          },
          // Main Statistics Cards
          {
            layout: {
              type: 'grid',
              columns: 4,
              gap: 'gap-4',
              className:
                'grid grid-cols-1 xxs:grid-cols-1 xs:grid-cols-1 sm:grid-cols-1 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-4 gap-2 sm:gap-4 p-2 sm:p-4 bg-background-secondary rounded-3xl bg:squircle' ,
            },
            components: [
              ...kpiCards.map(card => ({
                name: 'Card',
                props: {
                  title: card.title,
                  value: card.value,
                  icon: card.icon,
                  subtitle1: card.subtitle1,
                  subtitle2: card.subtitle2,  
                  showTrend: card.showTrend,
                  comparisonValue: card.comparisonValue,
                  onValueClick: card.onValueClick,
                  bg: card.bg,
                  loading: card.loading,
                },
              })),
            ],
          },
          // Charts Section - Daily Login Trends and App Usage Distribution
          {
            layout: {
              type: 'grid',
              columns: 2,
              gap: 'gap-6',
              className:
                'w-full grid grid-cols-1 2xl:grid-cols-2 xl:grid-cols-1 lg:grid-cols-1 md:grid-cols-1 sm:grid-cols-1 xs:grid-cols-1 xxs:grid-cols-1 gap-2 sm:gap-4 p-2 sm:p-4',
              rows: [
                {
                  layout: 'column',
                  gap: 'gap-1',
                  className:
                    'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl col-span-1',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        title: 'Daily Login Trends',
                        subtitle: 'User login activity across all sub-applications',
                        className: 'border-none rounded-t-3xl',
                      },
                    },
                    {
                      name: 'PieChart',
                      props: {
                        data: dailyLoginTrendsData,
                        height: 300,
                        showNoDataMessage: false,
                        showHeader: false,
                        showDownloadButton: true,
                        className: 'p-6',
                        showStatsSection: true,
                        title: '',
                        onClick: (segmentName?: string) => {
                          if (segmentName) {
                            navigate(`/sub-apps/${segmentName.toLowerCase().replace(/\s+/g, '-')}`);
                          }
                        },
                        isLoading: isDashboardLoading,
                      },
                    },
                  ],
                },
                {
                  layout: 'column',
                  gap: 'gap-1',
                  className:
                    'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl col-span-1',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        title: 'App Usage Distribution',
                        subtitle: 'Device sessions (Mobile, Desktop, Tab) by sub-application',
                        className: 'border-none rounded-t-3xl',
                      },
                    },
                    {
                      name: 'BarChart',
                      props: {
                        xAxisData: appUsageChartData.xAxisData,
                        seriesData: appUsageChartData.seriesData,
                        seriesColors: appUsageChartData.seriesColors,
                        height: '350px',
                        showHeader: false,
                        showDownloadButton: true,
                        showViewToggle: true,
                        viewToggleOptions: ['Graph', 'Table'],
                        showTableView: true,
                        ariaLabel: 'App usage distribution chart',
                        yAxisMax: 500,
                        yAxisStep: 100,
                        customTooltipFormatter: () => '', // Disable tooltip
                        onDownload: () => {
                          // Download functionality
                        },
                        isLoading: isDashboardLoading,
                      },
                    },
                  ],
                },
              ],
            },
          },
          // SubApp Panel Section
          // {
          //   layout: {
          //     type: 'grid',
          //     columns: 1,
          //     gap: 'gap-3',
          //     className:
          //       'w-full border border-primary-border dark:border-dark-border rounded-3xl p-3',
          //     rows: [
          //       // Search Bar
          //       {
          //         layout: 'row',
          //         gap: 'gap-4',
          //         className: 'flex items-center justify-between mb-4',
          //         columns: [
          //           {
          //             name: 'Search',
          //             props: {
          //               value: displaySearchValue, // Use display value for immediate UI updates
          //               onChange: handleSearchChange,
          //               placeholder: 'Search apps by name, company, category...',
          //               className: 'flex-1 w-full',
          //               showShortcut: false,
          //               results: [],
          //               isLoading: isSearching,
          //               disabled: false,
          //               required: false,
          //               error: null,
          //               name: 'search',
          //             },
          //           },
          //         ],
          //       },
          //       // Apps Grid
          //       {
          //         layout: 'grid',
          //         gap: 'gap-6',
          //         gridColumns: 2,
          //         className: 'p-3 w-full',
          //         columns:
          //           filteredApps.length > 0
          //             ? filteredApps.map((app: any) => ({
          //                 name: 'ApplicationCard',
          //                 props: {
          //                   ...app,
          //                   isClickable: true,
          //                   onCardClick: () => {
          //                     if (app.subdomain) {
          //                       window.open(`https://${app.subdomain}`, '_blank');
          //                     } else if (app.onViewDetails) {
          //                       app.onViewDetails();
          //                     }
          //                   },
          //                 },
          //               }))
          //             : [
          //                 {
          //                   name: 'Holder',
          //                   props: {
          //                     title: 'No matching apps found',
          //                     subtitle: searchValue
          //                       ? `No apps match "${searchValue}"`
          //                       : 'No apps available',
          //                     className: 'col-span-2 text-center py-8',
          //                   },
          //                 },
          //               ],
          //       },
          //       // Pagination Controls - Only show when not searching and results exist
          //       ...(searchValue.trim() === '' && filteredApps.length > 0
          //         ? [
          //             {
          //               layout: 'row' as const,
          //               gap: 'gap-4' as const,
          //               className: 'flex justify-center items-center mt-4',
          //               columns: [
          //                 {
          //                   name: 'Button',
          //                   props: {
          //                     variant: 'primary',
          //                     onClick: handlePreviousPage,
          //                     disabled: currentPage <= 1,
          //                     children: '← Previous',
          //                     className: 'px-4 py-2',
          //                   },
          //                 },
          //                 {
          //                   name: 'Button',
          //                   props: {
          //                     variant: 'primary',
          //                     onClick: handleNextPage,
          //                     disabled: !pagination || currentPage >= pagination.totalPages,
          //                     children: 'Next →',
          //                     className: 'px-4 py-2',
          //                   },
          //                 },
          //               ],
          //             },
          //           ]
          //         : []),
          //     ],
          //   },
          // },
          // DG Sets Section
          {
            layout: {
              type: 'grid',
              columns: 1,
              gap: 'gap-3',
              className: 'w-full rounded-3xl p-3',
              rows: [
                // {
                //   layout: 'row',
                //   gap: 'gap-4',
                //   className: 'flex items-center justify-between mb-4',
                //   columns: [
                //     {
                //       name: 'Holder',
                //       props: {
                //         title: 'DG Sets Overview',
                //         subtitle: 'Real-time monitoring of diesel generator sets',
                //         className: 'border-none',
                //       },
                //     },
                //   ],
                // },
                {
                  layout: 'grid',
                  gap: 'gap-6',
                  gridColumns: 2,
                  className: 'w-full',
                  columns: isDgLoading
                    ? [
                        {
                          name: 'Holder',
                          props: {
                            title: 'Loading DG Sets...',
                            subtitle: 'Please wait while we fetch the data',
                            className: 'col-span-2 text-center py-8',
                          },
                        },
                      ]
                    : dgSets.length > 0
                      ? dgSets.map((dg: any) => ({
                          name: 'DGCard',
                          props: {
                            logoSrc: dg.logoSrc,
                            title: dg.title?.toUpperCase(),
                            // subtitle: dg.subtitle,
                            totalMeters: dg.totalMeters,
                            nonCommunicatingMeters: dg.nonCommunicatingMeters,
                            meterHealthPercent: dg.meterHealthPercent,
                            meterHealthStatus: dg.meterHealthStatus,
                            totalUptime: dg.totalUptime,
                            totalDownTime: dg.totalDownTime,
                            errorLogs: dg.errorLogs,
                            warnings: dg.warnings,
                            loadingTime: dg.loadingTime,
                            databaseSize: dg.databaseSize,
                            requestCount: dg.requestCount,
                            externalApis: dg.externalApis,
                            modulesUsedPlaceholder: dg.modulesUsedPlaceholder,
                            modules: dg.modules,
                            onQuickAction: dg.onQuickAction,
                            moduleTableData: dg.moduleTableData,
                          },
                        }))
                      : [
                          {
                            name: 'Holder',
                            props: {
                              title: 'No DG Sets Available',
                              subtitle: 'DG sets data will appear here when available',
                              className: 'col-span-2 text-center py-8',
                            },
                          },
                        ],
                },
              ],
            },
          },
          // Component Versions Section
          {
            layout: {
              type: 'grid',
              columns: 1,
              gap: 'gap-3',
              className: 'w-full rounded-3xl p-3',
            },
            components: [
              // {
              //   name: 'Holder',
              //   props: {
              //     title: 'Component Versions',
              //     subtitle: 'Current versions of all registered components',
              //     className: 'border-none rounded-t-3xl',
              //   },
              // },
              {
                name: 'Table',
                props: {
                  data: [],
                  columns: [
                    { key: 'name', label: 'Component Name' },
                    { key: 'version', label: 'Version' },
                  ],
                  showHeader: false,
                  pagination: false,
                  searchable: false,
                  sortable: false,
                  showActions: false,
                  className: 'border-none',
                },
              },
            ],
          },
        ]}
      />
    </div>
  );
};

export default SuperAdminDashboard;
