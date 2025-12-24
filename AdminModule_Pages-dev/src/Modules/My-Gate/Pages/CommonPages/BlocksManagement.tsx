import React, { useCallback, useState, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const blockTableColumns = [
  { key: 'name', label: 'Block Name' },
  { key: 'description', label: 'Description' },
  { key: 'totalFlats', label: 'Total Flats', align: 'right' as const },
  { key: 'occupied', label: 'Occupied', align: 'right' as const },

  {
    key: 'createdOn',
    label: 'Created',
    autoDateFormat: true,
  },
  {
    key: 'activeStatus',
    label: 'Active Status & Actions',
  },
  {
    key: 'status',
    label: 'Status',
    statusIndicator: {
      activeColor: 'bg-success',
      inactiveColor: 'bg-danger',
    },
    isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
  },
];

const blockTableData = [
  {
    name: 'Block A',
    description: 'Premium towers near north gate',
    totalFlats: 120,
    occupied: 98,
    status: 'Active',
    createdOn: '2024-11-01T09:30:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block B',
    description: 'Garden facing residences',
    totalFlats: 90,
    occupied: 75,
    status: 'Maintenance',
    createdOn: '2024-10-18T11:00:00Z',
    activeStatus: 'Disabled',
  },
  {
    name: 'Block C',
    description: 'Compact towers for bachelors',
    totalFlats: 60,
    occupied: 42,
    status: 'Active',
    createdOn: '2024-09-05T15:45:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block D',
    description: 'Luxury apartments with sea view',
    totalFlats: 150,
    occupied: 145,
    status: 'Active',
    createdOn: '2024-08-20T10:15:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block E',
    description: 'Family-friendly units with playground',
    totalFlats: 80,
    occupied: 65,
    status: 'Active',
    createdOn: '2024-07-12T14:20:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block F',
    description: 'Eco-friendly building with solar panels',
    totalFlats: 100,
    occupied: 88,
    status: 'Active',
    createdOn: '2024-06-25T08:45:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block G',
    description: 'Under renovation - temporary closure',
    totalFlats: 70,
    occupied: 12,
    status: 'Maintenance',
    createdOn: '2024-05-30T16:30:00Z',
    activeStatus: 'Disabled',
  },
  {
    name: 'Block H',
    description: 'Modern design with smart home features',
    totalFlats: 110,
    occupied: 95,
    status: 'Active',
    createdOn: '2024-04-15T11:00:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block I',
    description: 'Budget-friendly housing units',
    totalFlats: 95,
    occupied: 78,
    status: 'Active',
    createdOn: '2024-03-22T09:15:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block J',
    description: 'Penthouse suites and premium units',
    totalFlats: 45,
    occupied: 40,
    status: 'Active',
    createdOn: '2024-02-10T13:45:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block K',
    description: 'Student accommodation block',
    totalFlats: 200,
    occupied: 185,
    status: 'Active',
    createdOn: '2024-01-18T10:30:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block L',
    description: 'Senior living community',
    totalFlats: 55,
    occupied: 48,
    status: 'Active',
    createdOn: '2023-12-05T15:20:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block M',
    description: 'Mixed-use commercial and residential',
    totalFlats: 130,
    occupied: 105,
    status: 'Active',
    createdOn: '2023-11-20T12:00:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block N',
    description: 'New construction - recently completed',
    totalFlats: 85,
    occupied: 25,
    status: 'Active',
    createdOn: '2023-10-28T14:10:00Z',
    activeStatus: 'Enabled',
  },
  {
    name: 'Block O',
    description: 'Heritage building restoration project',
    totalFlats: 40,
    occupied: 15,
    status: 'Maintenance',
    createdOn: '2023-09-14T09:50:00Z',
    activeStatus: 'Disabled',
  },
];

const BlocksManagement: React.FC = () => {
  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeStatusValue, setActiveStatusValue] = useState<boolean>(false);
  const [blockStats, setBlockStats] = useState<any>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [tableData, setTableData] = useState<any[]>([]);
  const [isTableLoading, setIsTableLoading] = useState(true);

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
      const res = await fetch(`${BACKEND_URL}/blocks/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setBlockStats(data.data);
        // Remove from failed APIs on success
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Block Stats:', err);
      setBlockStats(null);
      // Keep the error in failedApis for retry
    } finally {
      setIsStatsLoading(false);
    }
  };

  // Enhanced retry function for Table Data API
  const retryTableDataAPI = async () => {
    setIsTableLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/blocks`);

      if (!res.ok) {
        throw new Error(`Table Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Table Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data && Array.isArray(data.data)) {
        setTableData(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Block Table Data:', err);
      setTableData([]);
      // Keep the error in failedApis for retry
    } finally {
      setIsTableLoading(false);
    }
  };

  // Fetch Block Stats
  useEffect(() => {
    const fetchBlockStats = async () => {
      setIsStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/blocks/stats`);
        if (!response.ok) throw new Error('Failed to fetch block stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch block stats');

        if (result.data) {
          setBlockStats(result.data);
          // Remove from failed APIs if successful
          setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch block stats');
        setBlockStats(null);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Block Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Block Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsStatsLoading(false);
      }
    };

    fetchBlockStats();
  }, []);

  // Fetch Block Table Data
  useEffect(() => {
    const fetchBlockTableData = async () => {
      setIsTableLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/blocks`);
        if (!response.ok) throw new Error('Failed to fetch block table data');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch block table data');

        if (result.data && Array.isArray(result.data)) {
          setTableData(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch block table data');
        setTableData([]);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'table-data')) {
            return [
              ...prev,
              {
                id: 'table-data',
                name: 'Block Table Data',
                retryFunction: retryTableDataAPI,
                errorMessage: 'Failed to load Block Table Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTableLoading(false);
      }
    };

    fetchBlockTableData();
  }, []);

  // Initialize with fallback data if state is empty and not loading
  useEffect(() => {
    if (tableData.length === 0 && !isTableLoading) {
      setTableData(blockTableData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTableLoading]);

  const handleAddBlock = useCallback(() => {
    setActiveStatusValue(false);
    setIsAddModalOpen(true);
  }, []);

  const handleActiveStatusChange = useCallback((value: boolean) => {
    setActiveStatusValue(value);
  }, []);

  const handleAddBlockSubmit = useCallback((formData: Record<string, unknown>) => {
    // Transform activeStatus: true -> 0, false -> 1
    if (formData.activeStatus !== undefined) {
      formData.activeStatus = formData.activeStatus ? 0 : 1;
    }
    console.log('Add block payload', formData);
    setIsAddModalOpen(false);
    setActiveStatusValue(false);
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
                      title: 'Blocks Management',
                      backButtonText: 'Back to Dashboard',
                      onBackClick: () => window.history.back(),
                      buttonsLabel: 'Add Block',
                      variant: 'primary',
                      onClick: handleAddBlock,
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
            columns: 1,
          },
          components: [
            {
              name: 'Modal',
              props: {
                isOpen: isAddModalOpen,
                onClose: () => setIsAddModalOpen(false),
                title: 'Add Block',
                size: '2xl',
                showForm: true,
                showPageC: true,
                pageCSections: [
                  {
                    layout: {
                      type: 'grid',
                      columns: 1,
                    },
                    components: [
                      {
                        name: 'PageHeader',
                        props: {
                          subtitle: 'Create a new block for society',
                          className: 'mt-0',
                        },
                      },
                    ],
                  },
                ],
                formFields: [
                  {
                    type: 'text' as const,
                    label: 'Block Name*',
                    name: 'blockName',
                    placeholder: 'Enter block name',
                    required: true,
                  },
                  {
                    type: 'textarea' as const,
                    label: 'Description*',
                    name: 'description',
                    placeholder: 'Enter block description',
                    required: true,
                  },
                  {
                    type: 'switch' as const,
                    label: 'Active Status',
                    name: 'activeStatus',
                    description: activeStatusValue
                      ? 'The block is enabled and visible to residents and staff.'
                      : 'The block remains hidden and cannot be used in the system.',
                    required: true,
                    defaultValue: false,
                    onChange: (value: boolean) => {
                      handleActiveStatusChange(value);
                    },
                  },
                ],
                onSave: handleAddBlockSubmit,
                saveButtonLabel: 'Create Block',
                cancelButtonLabel: 'Cancel',
                gridLayout: {
                  gridRows: 1,
                  gridColumns: 1,
                  gap: 'gap-4',
                },
              },
            },
          ],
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
                title: 'Total Blocks',
                value: blockStats?.totalBlocks?.toString() || '0',
                icon: 'icons/dashboard.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Active Blocks',
                value: blockStats?.activeBlocks?.toString() || '0',
                icon: 'icons/user.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Total Flats',
                value: blockStats?.totalFlats?.toString() || '0',
                icon: 'icons/Asset_managment.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Occupied Flats',
                value: blockStats?.occupiedFlats?.toString() || '0',
                icon: 'icons/alert-triggered.svg',
                loading: isStatsLoading,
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
                data: tableData,
                columns: blockTableColumns,
                headerTitle: 'Block Overview',
                showHeader: false,
                showFilters: true,
                showFilterDropdowns: true,
                customFilterOptions: [
                  {
                    type: 'dropdown',
                    label: 'Block Name',
                    name: 'blockName',
                    options: [
                      { value: 'active', label: 'Active' },
                      { value: 'inactive', label: 'Inactive' },
                    ],
                  },
                ],
                pagination: true,
                initialRowsPerPage: 5,
                showDownload: true,
                downloadFileName: 'blocks',
                searchable: true,
                selectable: true,
                isLoading: isTableLoading,
              },
            },
          ],
        },
      ]}
    />
  );
};

export default BlocksManagement;
