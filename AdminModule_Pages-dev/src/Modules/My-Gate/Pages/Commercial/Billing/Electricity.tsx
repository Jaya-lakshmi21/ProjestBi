import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import type { TableData } from '@/components/global/Table';
import BACKEND_URL from '@/config';

const Electricity: React.FC = () => {
  // State for filters
  const [selectedBlock, setSelectedBlock] = useState<string>('');
  const [selectedUnit, setSelectedUnit] = useState<string>('');
  const [fromMonth, setFromMonth] = useState<string>('');
  const [toMonth, setToMonth] = useState<string>('');
  const [searchValue, setSearchValue] = useState<string>('');

  // Enhanced API state management (same pattern as Postpaid.tsx)
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // State for API data with smart fallbacks
  const [electricityStats, setElectricityStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [isBillsLoading, setIsBillsLoading] = useState(true);

  // Enhanced card data with smart fallbacks and conditional rendering
  const cardData = [
    {
      title: 'Total Bills',
      value: electricityStats?.totalBills || '0',
      icon: 'icons/bills.svg',
      subtitle1: electricityStats ? `Total electricity bills` : 'Total electricity bills',
      subtitle2: electricityStats ? 'All time' : 'All time',
    },
    {
      title: 'Paid',
      value: electricityStats?.paidBills || '0',
      icon: 'icons/paid.svg',
      subtitle1: electricityStats ? `Paid bills` : 'Paid bills',
      subtitle2: electricityStats
        ? `${electricityStats.paidPercentage || 0}% of total`
        : '0% of total',
    },
    {
      title: 'Pending',
      value: electricityStats?.pendingBills || '0',
      icon: 'icons/pending-payments.svg',
      subtitle1: electricityStats ? `Pending bills` : 'Pending bills',
      subtitle2: electricityStats
        ? `${electricityStats.pendingPercentage || 0}% of total`
        : '0% of total',
    },
    {
      title: 'Outstanding',
      value: electricityStats?.outstandingAmount || '₹0',
      icon: 'icons/due-payment.svg',
      subtitle1: electricityStats ? `Outstanding amount` : 'Outstanding amount',
      subtitle2: electricityStats
        ? `From ${electricityStats.pendingBills || 0} pending bills`
        : 'From 0 pending bills',
    },
  ];

  // Mock dropdown options
  const blockOptions = [
    { value: 'block-a', label: 'Block A' },
    { value: 'block-b', label: 'Block B' },
    { value: 'block-c', label: 'Block C' },
    { value: 'block-d', label: 'Block D' },
  ];

  const unitOptions = [
    { value: 'unit-101', label: 'Unit 101' },
    { value: 'unit-102', label: 'Unit 102' },
    { value: 'unit-201', label: 'Unit 201' },
    { value: 'unit-202', label: 'Unit 202' },
  ];

  // Mock table data (fallback)
  const dummyTableData: TableData[] = [
    {
      id: '1',
      sNo: 1,
      billNumber: 'EL-2024-001',
      unit: 'Unit 101',
      consumerName: 'John Doe',
      period: 'Jan 2024',
      dueDate: '2024-02-15',
      amount: '₹5,000',
      paid: '₹5,000',
      outstanding: '₹0',
      status: 'Paid',
    },
    {
      id: '2',
      sNo: 2,
      billNumber: 'EL-2024-002',
      unit: 'Unit 102',
      consumerName: 'Jane Smith',
      period: 'Jan 2024',
      dueDate: '2024-02-15',
      amount: '₹7,500',
      paid: '₹0',
      outstanding: '₹7,500',
      status: 'Pending',
    },
    {
      id: '3',
      sNo: 3,
      billNumber: 'EL-2024-003',
      unit: 'Unit 201',
      consumerName: 'Bob Johnson',
      period: 'Jan 2024',
      dueDate: '2024-02-10',
      amount: '₹6,200',
      paid: '₹3,000',
      outstanding: '₹3,200',
      status: 'Partial',
    },
    {
      id: '4',
      sNo: 4,
      billNumber: 'EL-2024-004',
      unit: 'Unit 202',
      consumerName: 'Alice Williams',
      period: 'Feb 2024',
      dueDate: '2024-03-15',
      amount: '₹8,000',
      paid: '₹8,000',
      outstanding: '₹0',
      status: 'Paid',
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
      key: 'billNumber',
      label: 'Bill Number',
    },
    {
      key: 'unit',
      label: 'Unit',
    },
    {
      key: 'consumerName',
      label: 'Consumer Name',
    },
    {
      key: 'period',
      label: 'Period',
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      autoDateFormat: true,
    },
    {
      key: 'amount',
      label: 'Amount',
    },
    {
      key: 'paid',
      label: 'Paid',
    },
    {
      key: 'outstanding',
      label: 'Outstanding',
    },
    {
      key: 'status',
      label: 'Status',
      render: (value: string | number | boolean | null | undefined) => {
        const status = String(value);
        const statusColors: Record<string, string> = {
          Paid: 'bg-positive text-positive-alt',
          Pending: 'bg-warning text-warning-alt',
          Partial: 'bg-secondary text-secondary',
          Overdue: 'bg-danger text-danger-alt',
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
      const res = await fetch(`${BACKEND_URL}/electricity-billing/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      setElectricityStats(data?.data || null);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
    } catch (err: any) {
      console.error('Error in Electricity Stats:', err);
      // Set null data on retry failure
      setElectricityStats(null);
      // Keep the error in failedApis for retry
    } finally {
      setStatsLoading(false);
    }
  };

  // Enhanced retry function for Bills API
  const retryBillsAPI = async () => {
    setIsBillsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/electricity-billing/bills`);

      if (!res.ok) {
        throw new Error(`Bills API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Bills API returned non-JSON response');
      }

      const data = await res.json();
      const billsData = data?.data || dummyTableData;
      // Add sNo to each row if not present
      const billsWithSNo = Array.isArray(billsData)
        ? billsData.map((bill: TableData, index: number) => ({
            ...bill,
            sNo: bill.sNo || index + 1,
          }))
        : dummyTableData;
      setTableData(billsWithSNo);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'bills'));
    } catch (err: any) {
      console.error('Error in Bills Table:', err);
      // Set dummy data on retry failure
      setTableData(dummyTableData);
      // Keep the error in failedApis for retry
    } finally {
      setIsBillsLoading(false);
    }
  };

  // Fetch Electricity Stats
  useEffect(() => {
    const fetchElectricityStats = async () => {
      setStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/electricity-billing/stats`);
        if (!response.ok) throw new Error('Failed to fetch electricity stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch electricity stats');
        setElectricityStats(result.data);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch electricity stats');
        setElectricityStats(null);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Electricity Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Electricity Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setStatsLoading(false);
      }
    };

    fetchElectricityStats();
  }, []);

  // Fetch Bills Table Data
  useEffect(() => {
    const fetchBills = async () => {
      setIsBillsLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/electricity-billing/bills`);

        if (!res.ok) {
          throw new Error(`Bills API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Bills API returned non-JSON response');
        }

        const data = await res.json();
        const billsData = data?.data || dummyTableData;
        // Add sNo to each row if not present
        const billsWithSNo = Array.isArray(billsData)
          ? billsData.map((bill: TableData, index: number) => ({
              ...bill,
              sNo: bill.sNo || index + 1,
            }))
          : dummyTableData;
        setTableData(billsWithSNo);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'bills'));
      } catch (err: any) {
        console.error('Error in Bills Table:', err);

        // Set dummy data from fallback
        setTableData(dummyTableData);

        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'bills')) {
            return [
              ...prev,
              {
                id: 'bills',
                name: 'Bill Data',
                retryFunction: retryBillsAPI,
                errorMessage: 'Failed to load Bills Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsBillsLoading(false);
      }
    };

    fetchBills();
  }, []);

  // Handlers
  const handleFetchLatestData = useCallback(() => {
    // Retry all failed APIs
    failedApis.forEach(api => {
      api.retryFunction();
    });
  }, [failedApis]);

  const handleBlockChange = useCallback(
    (e: { target: { name: string; value: string | string[] } }) => {
      setSelectedBlock(Array.isArray(e.target.value) ? e.target.value[0] : e.target.value);
    },
    []
  );

  const handleUnitChange = useCallback(
    (e: { target: { name: string; value: string | string[] } }) => {
      setSelectedUnit(Array.isArray(e.target.value) ? e.target.value[0] : e.target.value);
    },
    []
  );

  const handleFromMonthChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFromMonth(e.target.value);
  }, []);

  const handleToMonthChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setToMonth(e.target.value);
  }, []);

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
        // PageHeader Section (with Error component inside, like Postpaid.tsx)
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
                      title: 'Electricity Billing',
                      subtitle: 'Manage electricity billing data and payments for commercial units',
                      buttons: [
                        {
                          id: 'fetch-latest',
                          label: 'Fetch Latest Data',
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
            columns: 4,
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
        // Search and Filters Section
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
                    name: 'Search',
                    props: {
                      value: searchValue,
                      onChange: handleSearchChange,
                      placeholder: 'Search by bill number, unit, or consumer name...',
                      name: 'search',
                      showShortcut: false,
                    },
                  },
                ],
              },
              {
                layout: 'row',
                columns: [
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'block',
                      value: selectedBlock,
                      onChange: handleBlockChange,
                      options: blockOptions,
                      label: 'Block',
                      placeholder: 'Select Block',
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'unit',
                      value: selectedUnit,
                      onChange: handleUnitChange,
                      options: unitOptions,
                      label: 'Units',
                      placeholder: 'Select Unit',
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Calendar',
                    props: {
                      name: 'fromMonth',
                      value: fromMonth,
                      onChange: handleFromMonthChange,
                      label: 'From Month',
                      placeholder: 'Select From Month',
                      selectionMode: 'month',
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Calendar',
                    props: {
                      name: 'toMonth',
                      value: toMonth,
                      onChange: handleToMonthChange,
                      label: 'To Month',
                      placeholder: 'Select To Month',
                      selectionMode: 'month',
                      className: 'w-full',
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
                      searchable: true, // We have a separate search component
                      selectable: true,
                      selectedRows: selectedRows,
                      onSelectionChange: handleSelectionChange,
                      pagination: true,
                      initialRowsPerPage: 10,
                      isLoading: isBillsLoading,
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

export default Electricity;
