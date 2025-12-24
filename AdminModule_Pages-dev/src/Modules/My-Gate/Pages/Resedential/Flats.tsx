import React, { useCallback, useState, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Flats: React.FC = () => {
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
  const [flatStats, setFlatStats] = useState<any>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [flatTableDataState, setFlatTableDataState] = useState<any[]>([]);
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
      const res = await fetch(`${BACKEND_URL}/flats/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setFlatStats(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Flat Stats:', err);
      setFlatStats(null);
    } finally {
      setIsStatsLoading(false);
    }
  };

  // Enhanced retry function for Table Data API
  const retryTableDataAPI = async () => {
    setIsTableLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/flats`);

      if (!res.ok) {
        throw new Error(`Table Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Table Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data && Array.isArray(data.data)) {
        setFlatTableDataState(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Flat Table Data:', err);
      setFlatTableDataState([]);
    } finally {
      setIsTableLoading(false);
    }
  };

  // Fetch Flat Stats
  useEffect(() => {
    const fetchFlatStats = async () => {
      setIsStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/flats/stats`);
        if (!response.ok) throw new Error('Failed to fetch flat stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch flat stats');

        if (result.data) {
          setFlatStats(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch flat stats');
        setFlatStats(null);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Flat Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Flat Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsStatsLoading(false);
      }
    };

    fetchFlatStats();
  }, []);

  // Fetch Flat Table Data
  useEffect(() => {
    const fetchFlatTableData = async () => {
      setIsTableLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/flats`);
        if (!response.ok) throw new Error('Failed to fetch flat table data');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch flat table data');

        if (result.data && Array.isArray(result.data)) {
          setFlatTableDataState(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch flat table data');
        setFlatTableDataState([]);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'table-data')) {
            return [
              ...prev,
              {
                id: 'table-data',
                name: 'Flat Table Data',
                retryFunction: retryTableDataAPI,
                errorMessage: 'Failed to load Flat Table Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTableLoading(false);
      }
    };

    fetchFlatTableData();
  }, []);

  // Initialize with fallback data if state is empty
  useEffect(() => {
    if (flatTableDataState.length === 0 && !isTableLoading) {
      setFlatTableDataState(flatTableData);
    }
  }, [isTableLoading]);

  const handleAddFlat = useCallback(() => {
    setActiveStatusValue(false);
    setIsAddModalOpen(true);
  }, []);

  const handleActiveStatusChange = useCallback((value: boolean) => {
    setActiveStatusValue(value);
  }, []);

  const handleAddFlatSubmit = useCallback((formData: Record<string, unknown>) => {
    if (formData.activeStatus !== undefined) {
      formData.activeStatus = formData.activeStatus ? 0 : 1;
    }
    console.log('Add flat payload', formData);
    setIsAddModalOpen(false);
    setActiveStatusValue(false);
  }, []);

  const flatTableColumns = [
    { key: 'flatNo', label: 'Flat No' },
    { key: 'block', label: 'Block' },
    { key: 'floor', label: 'Floor' },
    { key: 'type', label: 'Type' },
    { key: 'area', label: 'Area (Sqft)' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-success',
        inactiveColor: 'bg-danger',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Occupied',
    },
    {
      key: 'active',
      label: 'Active',
      statusIndicator: {
        activeColor: 'bg-success',
        inactiveColor: 'bg-danger',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
    },
  ];

  const flatTableData = [
    {
      flatNo: 'A-101',
      block: 'Block A',
      floor: '1st',
      type: '3 BHK',
      area: 1650,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'A-102',
      block: 'Block A',
      floor: '1st',
      type: '2 BHK',
      area: 1350,
      status: 'Vacant',
      active: 'Inactive',
    },
    {
      flatNo: 'B-208',
      block: 'Block B',
      floor: '2nd',
      type: 'Duplex',
      area: 2100,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'C-503',
      block: 'Block C',
      floor: '5th',
      type: 'Studio',
      area: 780,
      status: 'Reserved',
      active: 'Inactive',
    },
    {
      flatNo: 'A-201',
      block: 'Block A',
      floor: '2nd',
      type: '2 BHK',
      area: 1400,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'A-301',
      block: 'Block A',
      floor: '3rd',
      type: '3 BHK',
      area: 1700,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'A-401',
      block: 'Block A',
      floor: '4th',
      type: '4 BHK',
      area: 2200,
      status: 'Vacant',
      active: 'Active',
    },
    {
      flatNo: 'A-501',
      block: 'Block A',
      floor: '5th',
      type: '2 BHK',
      area: 1300,
      status: 'Reserved',
      active: 'Inactive',
    },
    {
      flatNo: 'B-101',
      block: 'Block B',
      floor: '1st',
      type: '1 BHK',
      area: 950,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'B-301',
      block: 'Block B',
      floor: '3rd',
      type: '3 BHK',
      area: 1800,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'B-401',
      block: 'Block B',
      floor: '4th',
      type: 'Duplex',
      area: 2400,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'B-502',
      block: 'Block B',
      floor: '5th',
      type: '2 BHK',
      area: 1450,
      status: 'Vacant',
      active: 'Inactive',
    },
    {
      flatNo: 'C-101',
      block: 'Block C',
      floor: '1st',
      type: 'Studio',
      area: 650,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'C-201',
      block: 'Block C',
      floor: '2nd',
      type: '1 BHK',
      area: 900,
      status: 'Vacant',
      active: 'Inactive',
    },
    {
      flatNo: 'C-301',
      block: 'Block C',
      floor: '3rd',
      type: '2 BHK',
      area: 1250,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'C-401',
      block: 'Block C',
      floor: '4th',
      type: '3 BHK',
      area: 1600,
      status: 'Reserved',
      active: 'Inactive',
    },
    {
      flatNo: 'C-601',
      block: 'Block C',
      floor: '6th',
      type: 'Studio',
      area: 720,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'D-101',
      block: 'Block D',
      floor: '1st',
      type: '2 BHK',
      area: 1380,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'D-202',
      block: 'Block D',
      floor: '2nd',
      type: '3 BHK',
      area: 1750,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'D-303',
      block: 'Block D',
      floor: '3rd',
      type: '4 BHK',
      area: 2300,
      status: 'Vacant',
      active: 'Active',
    },
    {
      flatNo: 'D-404',
      block: 'Block D',
      floor: '4th',
      type: 'Penthouse',
      area: 3500,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'E-101',
      block: 'Block E',
      floor: '1st',
      type: '1 BHK',
      area: 880,
      status: 'Vacant',
      active: 'Inactive',
    },
    {
      flatNo: 'E-205',
      block: 'Block E',
      floor: '2nd',
      type: '2 BHK',
      area: 1420,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'E-306',
      block: 'Block E',
      floor: '3rd',
      type: '3 BHK',
      area: 1680,
      status: 'Reserved',
      active: 'Inactive',
    },
    {
      flatNo: 'E-407',
      block: 'Block E',
      floor: '4th',
      type: 'Duplex',
      area: 2600,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'F-101',
      block: 'Block F',
      floor: '1st',
      type: 'Studio',
      area: 700,
      status: 'Occupied',
      active: 'Active',
    },
    {
      flatNo: 'F-208',
      block: 'Block F',
      floor: '2nd',
      type: '1 BHK',
      area: 920,
      status: 'Vacant',
      active: 'Inactive',
    },
    {
      flatNo: 'F-309',
      block: 'Block F',
      floor: '3rd',
      type: '2 BHK',
      area: 1320,
      status: 'Occupied',
      active: 'Active',
    },
  ];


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
                      title: 'Flats Management',
                      backButtonText: 'Back to Dashboard',
                      onBackClick: () => window.history.back(),
                      buttonsLabel: 'Add Flat',
                      variant: 'primary',
                      onClick: handleAddFlat,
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
                title: 'Add New Flat',
                size: '4xl',
                showForm: true,
                showPageC: false,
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
                          subtitle: 'Create a new flat entry',
                          className: 'mt-0',
                        },
                      },
                    ],
                  },
                ],
                formFields: [
                  {
                    type: 'dropdown' as const,
                    label: 'Block',
                    name: 'block',
                    placeholder: 'Select block',
                    searchable: false,
                    options: [
                      { label: 'Block A', value: 'Block A' },
                      { label: 'Block B', value: 'Block B' },
                      { label: 'Block C', value: 'Block C' },
                      { label: 'Block D', value: 'Block D' },
                      { label: 'Block E', value: 'Block E' },
                    ],
                    required: true,
                  },
                  {
                    type: 'text' as const,
                    label: 'Flat Number',
                    name: 'flatNumber',
                    placeholder: 'e.g., A-101',
                    required: true,
                  },

                  {
                    type: 'text' as const,
                    label: 'Floor Number',
                    name: 'floor',
                    placeholder: 'e.g., 5th',
                    required: true,
                  },

                  {
                    type: 'number' as const,
                    label: 'Area (Sqft)',
                    name: 'area',
                    placeholder: 'Enter total area',
                    required: true,
                  },
                  {
                    type: 'dropdown' as const,
                    label: 'Flat Type',
                    name: 'flatType',
                    placeholder: 'Select flat type',
                    searchable: false,
                    options: [
                      { label: '1 BHK', value: '1 BHK' },
                      { label: '2 BHK', value: '2 BHK' },
                      { label: '3 BHK', value: '3 BHK' },
                      { label: '4 BHK', value: '4 BHK' },
                      { label: 'Duplex', value: 'Duplex' },
                      { label: 'Studio', value: 'Studio' },
                      { label: 'Penthouse', value: 'Penthouse' },
                    ],
                    required: true,
                  },
                  {
                    type: 'dropdown' as const,
                    label: 'Status',
                    searchable: false,
                    name: 'occupancyStatus',
                    placeholder: 'Select status',
                    options: [
                      { label: 'Occupied', value: 'Occupied' },
                      { label: 'Vacant', value: 'Vacant' },
                      { label: 'Reserved', value: 'Reserved' },
                    ],
                    required: true,
                  },
                  {
                    row: 3,
                    colSpan: 3,
                    type: 'switch' as const,
                    label: 'Active Status',
                    name: 'activeStatus',
                    description: activeStatusValue
                      ? 'The flat is enabled and visible to residents and staff.'
                      : 'The flat remains hidden and cannot be used in the system.',
                    required: true,
                    defaultValue: false,
                    onChange: (value: boolean) => {
                      handleActiveStatusChange(value);
                    },
                  },
                ],
                onSave: handleAddFlatSubmit,
                saveButtonLabel: 'Create Flat',
                cancelButtonLabel: 'Cancel',
                gridLayout: {
                  gridRows: 4,
                  gridColumns: 3,
                  gap: 'gap-4',
                },
              },
            },
          ],
        },
        {
          layout: {
            type: 'grid',
            columns: 3,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'Card',
              props: {
                title: 'Total Flats',
                value: flatStats?.totalFlats?.toString() || '0',
                icon: 'icons/Asset_managment.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Occupied',
                value: flatStats?.occupiedFlats?.toString() || '0',
                icon: 'icons/user.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Vacant',
                value: flatStats?.vacantFlats?.toString() || '0',
                icon: 'icons/dashboard.svg',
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
                data: flatTableDataState.length > 0 ? flatTableDataState : flatTableData,
                isLoading: isTableLoading,
                columns: flatTableColumns,
                searchContainerClassName:
                  'p-4 bg-background-secondary dark:bg-primary-dark-light rounded-3xl',
                showFilterDropdowns: true,
                customFilterOptions: [
                  {
                    key: 'block',
                    label: 'Block',
                    searchable: false,
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    searchable: false,
                    options: [
                      { label: 'Active', value: 'Active' },
                      { label: 'Inactive', value: 'Inactive' },
                    ],
                  },
                ],
                headerTitle: 'Flats',
                showHeader: false,
                pagination: true,
                searchable: true,
                showDownload: true,
                downloadFileName: 'flats',
                minColumnWidth: 140,
                selectable: true,
                initialRowsPerPage: 5,
              },
            },
          ],
        },
      ]}
    />
  );
};

export default Flats;
