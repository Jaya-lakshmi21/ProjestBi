import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import type { TableData } from '@/components/global/Table';
import BACKEND_URL from '@/config';

const GateLogs: React.FC = () => {
  // State for filters
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedPersonType, setSelectedPersonType] = useState<string>('');
  const [searchValue, setSearchValue] = useState<string>('');

  // Enhanced API state management (same pattern as Electricity.tsx)
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // State for API data with smart fallbacks
  const [gateLogsStats, setGateLogsStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [isLogsLoading, setIsLogsLoading] = useState(true);

  // Enhanced card data with smart fallbacks and conditional rendering
  const cardData = [
    {
      title: 'Total Logs',
      value: gateLogsStats?.totalLogs || '0',
      icon: 'icons/dashboard.svg',
      subtitle1: gateLogsStats ? `Total gate entries` : 'Total gate entries',
      subtitle2: gateLogsStats ? 'All time' : 'All time',
    },
    {
      title: 'Active',
      value: gateLogsStats?.activeLogs || '0',
      icon: 'icons/user.svg',
      subtitle1: gateLogsStats ? `Active entries` : 'Active entries',
      subtitle2: gateLogsStats ? `${gateLogsStats.activePercentage || 0}% of total` : '0% of total',
    },
    {
      title: 'Completed',
      value: gateLogsStats?.completedLogs || '0',
      icon: 'icons/Asset_managment.svg',
      subtitle1: gateLogsStats ? `Completed entries` : 'Completed entries',
      subtitle2: gateLogsStats
        ? `${gateLogsStats.completedPercentage || 0}% of total`
        : '0% of total',
    },
    {
      title: 'Users',
      value: gateLogsStats?.userLogs || '0',
      icon: 'icons/user.svg',
      subtitle1: gateLogsStats ? `User entries` : 'User entries',
      subtitle2: gateLogsStats ? `${gateLogsStats.userPercentage || 0}% of total` : '0% of total',
    },
    {
      title: 'Visitors',
      value: gateLogsStats?.visitorLogs || '0',
      icon: 'icons/customer-service.svg',
      subtitle1: gateLogsStats ? `Visitor entries` : 'Visitor entries',
      subtitle2: gateLogsStats
        ? `${gateLogsStats.visitorPercentage || 0}% of total`
        : '0% of total',
    },
  ];

  // Dropdown options
  const statusOptions = [
    { value: '', label: 'All Status' },
    { value: 'active', label: 'Active' },
    { value: 'completed', label: 'Completed' },
    { value: 'pending', label: 'Pending' },
  ];

  const personTypeOptions = [
    { value: '', label: 'All Types' },
    { value: 'user', label: 'User' },
    { value: 'visitor', label: 'Visitor' },
  ];

  // Mock table data (fallback)
  const dummyTableData: TableData[] = [
    {
      id: '1',
      sNo: 1,
      logId: 'GL-2024-001',
      personName: 'John Doe',
      personType: 'User',
      gateName: 'Main Gate',
      entryTime: '2024-01-15T10:30:00',
      exitTime: '2024-01-15T18:45:00',
      status: 'Completed',
    },
    {
      id: '2',
      sNo: 2,
      logId: 'GL-2024-002',
      personName: 'Jane Smith',
      personType: 'Visitor',
      gateName: 'Service Gate',
      entryTime: '2024-01-15T14:20:00',
      exitTime: '',
      status: 'Active',
    },
    {
      id: '3',
      sNo: 3,
      logId: 'GL-2024-003',
      personName: 'Bob Johnson',
      personType: 'User',
      gateName: 'Main Gate',
      entryTime: '2024-01-15T09:15:00',
      exitTime: '2024-01-15T17:30:00',
      status: 'Completed',
    },
    {
      id: '4',
      sNo: 4,
      logId: 'GL-2024-004',
      personName: 'Alice Williams',
      personType: 'Visitor',
      gateName: 'Emergency Gate',
      entryTime: '2024-01-15T11:45:00',
      exitTime: '2024-01-15T15:20:00',
      status: 'Completed',
    },
  ];

  // State for table data
  const [tableData, setTableData] = useState<TableData[]>(dummyTableData);

  // State for selected rows
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  // Table columns
  const tableColumns = [
    {
      key: 'sNo',
      label: 'S.No',
      spacing: 'px-1 py-1',
      compact: 'tight',
    },
    {
      key: 'logId',
      label: 'Log ID',
    },
    {
      key: 'personName',
      label: 'Person Name',
    },
    {
      key: 'personType',
      label: 'Person Type',
      render: (value: string | number | boolean | null | undefined) => {
        const type = String(value);
        const typeColors: Record<string, string> = {
          User: 'bg-primary text-white',
          Visitor: 'bg-secondary text-white',
        };
        const colorClass = typeColors[type] || 'bg-text-secondary text-text-tertiary';
        return (
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${colorClass}`}>{type}</span>
        );
      },
    },
    {
      key: 'gateName',
      label: 'Gate Name',
    },
    {
      key: 'entryTime',
      label: 'Entry Time',
      autoDateFormat: true,
    },
    {
      key: 'exitTime',
      label: 'Exit Time',
      autoDateFormat: true,
      render: (value: string | number | boolean | null | undefined) => {
        if (!value || value === '') {
          return <span className='text-text-secondary'>-</span>;
        }
        return value;
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (value: string | number | boolean | null | undefined) => {
        const status = String(value);
        const statusColors: Record<string, string> = {
          Active: 'bg-warning text-warning-alt',
          Completed: 'bg-positive text-positive-alt',
          Pending: 'bg-secondary text-secondary',
        };
        const colorClass = statusColors[status] || 'bg-text-secondary text-text-tertiary';
        return (
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${colorClass}`}>
            {status}
          </span>
        );
      },
    },
  ];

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
    setStatsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/gate-logs/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      setGateLogsStats(data?.data || null);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
    } catch (err: any) {
      console.error('Error in Gate Logs Stats:', err);
      // Set null data on retry failure
      setGateLogsStats(null);
      // Keep the error in failedApis for retry
    } finally {
      setStatsLoading(false);
    }
  };

  // Enhanced retry function for Logs API
  const retryLogsAPI = async () => {
    setIsLogsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/gate-logs`);

      if (!res.ok) {
        throw new Error(`Logs API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Logs API returned non-JSON response');
      }

      const data = await res.json();
      const logsData = data?.data || dummyTableData;
      // Add sNo to each row if not present
      const logsWithSNo = Array.isArray(logsData)
        ? logsData.map((log: TableData, index: number) => ({
            ...log,
            sNo: log.sNo || index + 1,
          }))
        : dummyTableData;
      setTableData(logsWithSNo);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'logs'));
    } catch (err: any) {
      console.error('Error in Gate Logs Table:', err);
      // Set dummy data on retry failure
      setTableData(dummyTableData);
      // Keep the error in failedApis for retry
    } finally {
      setIsLogsLoading(false);
    }
  };

  // Fetch Gate Logs Stats
  useEffect(() => {
    const fetchGateLogsStats = async () => {
      setStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/gate-logs/stats`);
        if (!response.ok) throw new Error('Failed to fetch gate logs stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch gate logs stats');
        setGateLogsStats(result.data);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch gate logs stats');
        setGateLogsStats(null);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Gate Logs Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Gate Logs Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setStatsLoading(false);
      }
    };

    fetchGateLogsStats();
  }, []);

  // Fetch Gate Logs Table Data
  useEffect(() => {
    const fetchGateLogs = async () => {
      setIsLogsLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/gate-logs`);

        if (!res.ok) {
          throw new Error(`Logs API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Logs API returned non-JSON response');
        }

        const data = await res.json();
        const logsData = data?.data || dummyTableData;
        // Add sNo to each row if not present
        const logsWithSNo = Array.isArray(logsData)
          ? logsData.map((log: TableData, index: number) => ({
              ...log,
              sNo: log.sNo || index + 1,
            }))
          : dummyTableData;
        setTableData(logsWithSNo);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'logs'));
      } catch (err: any) {
        console.error('Error in Gate Logs Table:', err);

        // Set dummy data from fallback
        setTableData(dummyTableData);

        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'logs')) {
            return [
              ...prev,
              {
                id: 'logs',
                name: 'Gate Logs Data',
                retryFunction: retryLogsAPI,
                errorMessage: 'Failed to load Gate Logs Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsLogsLoading(false);
      }
    };

    fetchGateLogs();
  }, []);

  // Handlers
  const handleFetchLatestData = useCallback(() => {
    // Retry all failed APIs
    failedApis.forEach(api => {
      api.retryFunction();
    });
  }, [failedApis]);

  const handleStatusChange = useCallback(
    (e: { target: { name: string; value: string | string[] } }) => {
      setSelectedStatus(Array.isArray(e.target.value) ? e.target.value[0] : e.target.value);
    },
    []
  );

  const handlePersonTypeChange = useCallback(
    (e: { target: { name: string; value: string | string[] } }) => {
      setSelectedPersonType(Array.isArray(e.target.value) ? e.target.value[0] : e.target.value);
    },
    []
  );

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchValue(e.target.value);
  }, []);

  // Handle selection change
  const handleSelectionChange = useCallback((selectedIds: string[]) => {
    setSelectedRows(selectedIds);
  }, []);

  return (
    <Page
      sections={[
        // PageHeader Section (with Error component inside, like Electricity.tsx)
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
                      title: 'Gate Logs',
                      subtitle: 'View and manage all gate entry and exit logs',
                      buttons: [
                        {
                          id: 'fetch-latest',
                          label: 'Refresh',
                          variant: 'primary',
                          onClick: handleFetchLatestData,
                        },
                      ],
                      buttonsPosition: 'right',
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
            columns: 5,
            gap: 'gap-4',
          },
          components: cardData.map(card => ({
            name: 'Card',
            props: {
              ...card,
              bg: 'bg-stat-icon-gradient',
              loading: statsLoading,
            },
          })),
        },
        // Filters Section
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            className: 'w-full p-4 bg-background-secondary rounded-3xl',
            rows: [
              {
                layout: 'row',
                columns: [
                  {
                    name: 'ModalHeader',
                    props: {
                      title: 'Filters',
                      icon: 'icons/dashboard.svg',
                      iconBackground: 'bg-stat-icon-gradient',
                      className: 'mb-2 gap-2',
                    },
                  },
                ],
              },
              {
                layout: 'grid',
                gridColumns: 3,
                columns: [
                  {
                    name: 'Search',
                    props: {
                      value: searchValue,
                      label: 'Search',
                      labelIcon: 'icons/search.svg',
                      onChange: handleSearchChange,
                      placeholder: 'Search by log ID, person name, or gate name...',
                      name: 'search',
                      showShortcut: false,
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'status',
                      value: selectedStatus,
                      onChange: handleStatusChange,
                      options: statusOptions,
                      label: 'Status',
                      placeholder: 'Select Status',
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'personType',
                      value: selectedPersonType,
                      onChange: handlePersonTypeChange,
                      options: personTypeOptions,
                      label: 'Person Type',
                      placeholder: 'Select Person Type',
                      className: 'w-full',
                    },
                  },
                ],
              },
              {
                layout: 'row',
                gridColumns: 3,
                columns: [
                  {
                    name: 'Form',
                    props: {
                      name: 'fromDate',
                      label: 'From Date',
                      type: 'date',
                      className: 'w-full justify-center items-center',
                      inputs: [
                        {
                          name: 'fromDate',
                          label: 'From Date',
                          type: 'date',
                          className: 'w-full',
                        },
                        {
                          name: 'toDate',
                          label: 'To Date',
                          type: 'date',
                          className: 'w-full',
                        },
                        {
                          name: 'toDate',
                          label: 'To Date',
                          type: 'choosetime',
                          className: 'w-full mt-0.5',
                        },
                        {
                          name: 'personType',
                          label: 'Person Type',
                          type: 'choosetime',
                          className: 'w-full mt-0.5',
                          options: personTypeOptions,
                        },
                      ],
                      gridLayout: {
                        gridRows: 1,
                        gridColumns: 4,
                      },
                    },
                  },
                ],
              },
            ],
          },
        },
        // Table Section
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            rows: [
              {
                layout: 'row',
                columns: [
                  {
                    name: 'Table',
                    props: {
                      data: tableData,
                      columns: tableColumns,
                      showHeader: true,
                      className: 'mb-4',
                      headerTitle: `Gate Logs ${gateLogsStats?.totalLogs || 0}`,
                      searchable: true, // We have a separate search component
                      selectable: true,
                      selectedRows: selectedRows,
                      onSelectionChange: handleSelectionChange,
                      pagination: true,
                      initialRowsPerPage: 10,
                      isLoading: isLogsLoading,
                    },
                  },
                ],
              },
            ],
          },
        },
      ]}
    />
  );
};

export default GateLogs;
