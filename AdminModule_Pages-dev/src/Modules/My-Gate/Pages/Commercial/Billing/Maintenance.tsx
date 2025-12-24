import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import type { TableData } from '@/components/global/Table';
import BACKEND_URL from '@/config';

const Maintenance: React.FC = () => {
  const [selectedBlock, setSelectedBlock] = useState<string>('');
  const [selectedUnit, setSelectedUnit] = useState<string>('');
  const [fromMonth, setFromMonth] = useState<string>('');
  const [toMonth, setToMonth] = useState<string>('');
  const [searchValue, setSearchValue] = useState<string>('');

  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [maintenanceStats, setMaintenanceStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [isBillsLoading, setIsBillsLoading] = useState(true);

  const cardData = [
    {
      title: 'Total Bills',
      value: maintenanceStats?.totalBills || '0',
      icon: 'icons/bills.svg',
      subtitle1: maintenanceStats ? `Total maintenance bills` : 'Total maintenance bills',
      subtitle2: maintenanceStats ? 'All time' : 'All time',
    },
    {
      title: 'Paid',
      value: maintenanceStats?.paidBills || '0',
      icon: 'icons/paid.svg',
      subtitle1: maintenanceStats ? `Paid bills` : 'Paid bills',
      subtitle2: maintenanceStats
        ? `${maintenanceStats.paidPercentage || 0}% of total`
        : '0% of total',
    },
    {
      title: 'Pending',
      value: maintenanceStats?.pendingBills || '0',
      icon: 'icons/pending-payments.svg',
      subtitle1: maintenanceStats ? `Pending bills` : 'Pending bills',
      subtitle2: maintenanceStats
        ? `${maintenanceStats.pendingPercentage || 0}% of total`
        : '0% of total',
    },
    {
      title: 'Outstanding',
      value: maintenanceStats?.outstandingAmount || '₹0',
      icon: 'icons/due-payment.svg',
      subtitle1: maintenanceStats ? `Outstanding amount` : 'Outstanding amount',
      subtitle2: maintenanceStats
        ? `From ${maintenanceStats.pendingBills || 0} pending bills`
        : 'From 0 pending bills',
    },
  ];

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

  const dummyTableData: TableData[] = [
    {
      id: '1',
      sNo: 1,
      billNumber: 'MT-2024-001',
      unit: 'Unit 101',
      consumerName: 'John Doe',
      period: 'Jan 2024',
      dueDate: '2024-02-15',
      amount: '₹10,000',
      paid: '₹10,000',
      outstanding: '₹0',
      status: 'Paid',
    },
    {
      id: '2',
      sNo: 2,
      billNumber: 'MT-2024-002',
      unit: 'Unit 102',
      consumerName: 'Jane Smith',
      period: 'Jan 2024',
      dueDate: '2024-02-15',
      amount: '₹12,500',
      paid: '₹0',
      outstanding: '₹12,500',
      status: 'Pending',
    },
    {
      id: '3',
      sNo: 3,
      billNumber: 'MT-2024-003',
      unit: 'Unit 201',
      consumerName: 'Bob Johnson',
      period: 'Jan 2024',
      dueDate: '2024-02-10',
      amount: '₹15,000',
      paid: '₹7,500',
      outstanding: '₹7,500',
      status: 'Partial',
    },
    {
      id: '4',
      sNo: 4,
      billNumber: 'MT-2024-004',
      unit: 'Unit 202',
      consumerName: 'Alice Williams',
      period: 'Feb 2024',
      dueDate: '2024-03-15',
      amount: '₹11,000',
      paid: '₹11,000',
      outstanding: '₹0',
      status: 'Paid',
    },
  ];

  const [tableData, setTableData] = useState<TableData[]>(dummyTableData);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  const tableColumns = [
    { key: 'sNo', label: 'S.No', spacing: 'px-1 py-1', compact: 'tight' },
    { key: 'billNumber', label: 'Bill Number' },
    { key: 'unit', label: 'Unit' },
    { key: 'consumerName', label: 'Consumer Name' },
    { key: 'period', label: 'Period' },
    { key: 'dueDate', label: 'Due Date', autoDateFormat: true },
    { key: 'amount', label: 'Amount' },
    { key: 'paid', label: 'Paid' },
    { key: 'outstanding', label: 'Outstanding' },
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

  const retrySpecificAPI = useCallback(
    (apiId: string) => {
      const api = failedApis.find(a => a.id === apiId);
      if (api) {
        api.retryFunction();
      }
    },
    [failedApis]
  );

  const retryStatsAPI = async () => {
    setStatsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/maintenance-billing/stats`);
      if (!res.ok) throw new Error(`Stats API failed with status ${res.status}`);
      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }
      const data = await res.json();
      setMaintenanceStats(data?.data || null);
      setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
    } catch (err: any) {
      console.error('Error in Maintenance Stats:', err);
      setMaintenanceStats(null);
    } finally {
      setStatsLoading(false);
    }
  };

  const retryBillsAPI = async () => {
    setIsBillsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/maintenance-billing/bills`);
      if (!res.ok) throw new Error(`Bills API failed with status ${res.status}`);
      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Bills API returned non-JSON response');
      }
      const data = await res.json();
      const billsData = data?.data || dummyTableData;
      const billsWithSNo = Array.isArray(billsData)
        ? billsData.map((bill: TableData, index: number) => ({
            ...bill,
            sNo: bill.sNo || index + 1,
          }))
        : dummyTableData;
      setTableData(billsWithSNo);
      setFailedApis(prev => prev.filter(api => api.id !== 'bills'));
    } catch (err: any) {
      console.error('Error in Bills Table:', err);
      setTableData(dummyTableData);
    } finally {
      setIsBillsLoading(false);
    }
  };

  useEffect(() => {
    const fetchMaintenanceStats = async () => {
      setStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/maintenance-billing/stats`);
        if (!response.ok) throw new Error('Failed to fetch maintenance stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch maintenance stats');
        setMaintenanceStats(result.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch maintenance stats');
        setMaintenanceStats(null);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Maintenance Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Maintenance Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setStatsLoading(false);
      }
    };
    fetchMaintenanceStats();
  }, []);

  useEffect(() => {
    const fetchBills = async () => {
      setIsBillsLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/maintenance-billing/bills`);
        if (!res.ok) throw new Error(`Bills API failed with status ${res.status}`);
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Bills API returned non-JSON response');
        }
        const data = await res.json();
        const billsData = data?.data || dummyTableData;
        const billsWithSNo = Array.isArray(billsData)
          ? billsData.map((bill: TableData, index: number) => ({
              ...bill,
              sNo: bill.sNo || index + 1,
            }))
          : dummyTableData;
        setTableData(billsWithSNo);
        setFailedApis(prev => prev.filter(api => api.id !== 'bills'));
      } catch (err: any) {
        console.error('Error in Bills Table:', err);
        setTableData(dummyTableData);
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

  const handleFetchLatestData = useCallback(() => {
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

  const handleSelectionChange = useCallback((selectedIds: string[]) => {
    setSelectedRows(selectedIds);
  }, []);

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
                      title: 'Maintenance Billing',
                      subtitle: 'Manage maintenance billing data and payments for commercial units',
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
                      searchable: true,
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

export default Maintenance;
