import Page from '@/components/global/PageC';
import { Suspense, useState, useCallback, useEffect } from 'react';
import type { TableData } from '@/components/global/Table';
import BACKEND_URL from '@/config';

const dummyTableData = [
  {
    id: 1,
    sNo: 1,
    flatNo: 'A-101',
    resident: 'John Doe',
    month: 'January 2024',
    usage: '250 kWh',
    amount: '₹2,500',
    dueDate: '2024-02-15',
    status: 'Paid',
  },
  {
    id: 2,
    sNo: 2,
    flatNo: 'A-102',
    resident: 'Jane Smith',
    month: 'January 2024',
    usage: '180 kWh',
    amount: '₹1,800',
    dueDate: '2024-02-15',
    status: 'Pending',
  },
  {
    id: 3,
    sNo: 3,
    flatNo: 'A-103',
    resident: 'Bob Johnson',
    month: 'January 2024',
    usage: '320 kWh',
    amount: '₹3,200',
    dueDate: '2024-02-15',
    status: 'Overdue',
  },
  {
    id: 4,
    sNo: 4,
    flatNo: 'B-201',
    resident: 'Alice Williams',
    month: 'February 2024',
    usage: '290 kWh',
    amount: '₹2,900',
    dueDate: '2024-03-15',
    status: 'Paid',
  },
  {
    id: 5,
    sNo: 5,
    flatNo: 'B-202',
    resident: 'Charlie Brown',
    month: 'February 2024',
    usage: '210 kWh',
    amount: '₹2,100',
    dueDate: '2024-03-15',
    status: 'Pending',
  },
];

const tableColumns = [
  { key: 'sNo', label: 'S.No' },
  { key: 'flatNo', label: 'Flat No' },
  { key: 'resident', label: 'Resident' },
  { key: 'month', label: 'Month' },
  { key: 'usage', label: 'Usage' },
  { key: 'amount', label: 'Amount' },
  { key: 'dueDate', label: 'Due Date' },
  {
    key: 'status',
    label: 'Status',
  },
];
const billType = 'Maintenance';

const statusFilterOptions = [
  { value: 'Paid', label: 'Paid' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Overdue', label: 'Overdue' },
];

const monthFilterOptions = [
  { value: 'January 2024', label: 'January 2024' },
  { value: 'February 2024', label: 'February 2024' },
  { value: 'March 2024', label: 'March 2024' },
  { value: 'April 2024', label: 'April 2024' },
  { value: 'May 2024', label: 'May 2024' },
  { value: 'June 2024', label: 'June 2024' },
];

export default function Billing() {
  const [tableData, setTableData] = useState<TableData[]>(dummyTableData);
  const [filteredData, setFilteredData] = useState<TableData[]>(dummyTableData);
  const [statusFilter, setStatusFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [selectedUserForReminder, setSelectedUserForReminder] = useState<{
    name: string;
    email: string;
    id: string;
  } | null>(null);

  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [billingStats, setBillingStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [isBillsLoading, setIsBillsLoading] = useState(true);

  const billingCardData = [
    {
      title: 'Total Bills',
      value: billingStats?.totalBills || '₹125,000',
      icon: 'icons/bills.svg',
      subtitle1: billingStats ? `Total bills` : 'Generated this month',
      subtitle2: billingStats ? `All time` : 'vs. ₹110,000 Last Month',
    },
    {
      title: 'Collected',
      value: billingStats?.collectedAmount || '₹95,000',
      icon: 'icons/paid.svg',
      subtitle1: billingStats ? `From ${billingStats.collectedBills || 0} bills` : 'From 45 bills',
      subtitle2: billingStats
        ? `${billingStats.collectionRate || 0}% collection rate`
        : '76% collection rate',
    },
    {
      title: 'Pending',
      value: billingStats?.pendingAmount || '₹20,000',
      icon: 'icons/wallet.svg',
      subtitle1: billingStats ? `From ${billingStats.pendingBills || 0} bills` : 'From 15 bills',
      subtitle2: billingStats ? `Due in ${billingStats.dueDays || 0} days` : 'Due in 5 days',
    },
    {
      title: 'Overdue',
      value: billingStats?.overdueAmount || '₹10,000',
      icon: 'icons/credit-issued.svg',
      subtitle1: billingStats ? `From ${billingStats.overdueBills || 0} bills` : 'From 8 bills',
      subtitle2: billingStats
        ? `Average ${billingStats.avgOverdueDays || 0} days late`
        : 'Average 12 days late',
    },
  ];

  const barChartData = {
    xAxisData: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    seriesData: [
      {
        name: 'Bills',
        data: [120, 200, 150, 80, 70, 110],
      },
      {
        name: 'Collections',
        data: [100, 180, 140, 70, 60, 100],
      },
    ],
    seriesColors: ['var(--color-primary)', '#55b56c'],
  };

  const pieChartData = [
    { value: 45, name: 'Paid' },
    { value: 30, name: 'Pending' },
    { value: 25, name: 'Overdue' },
  ];

  const handleCustomFilterChange = (key: string, value: string) => {
    if (key === 'status') {
      setStatusFilter(value);
    } else if (key === 'month') {
      setMonthFilter(value);
    }

    let filtered = [...tableData];
    const newStatusFilter = key === 'status' ? value : statusFilter;
    const newMonthFilter = key === 'month' ? value : monthFilter;

    if (newStatusFilter) {
      filtered = filtered.filter(item => item.status === newStatusFilter);
    }

    if (newMonthFilter) {
      filtered = filtered.filter(item => item.month === newMonthFilter);
    }

    filtered = filtered.map((item, index) => ({
      ...item,
      sNo: index + 1,
    }));

    setFilteredData(filtered);
  };

  const handleClearAllFilters = () => {
    setStatusFilter('');
    setMonthFilter('');
    setFilteredData(tableData);
  };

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
      const res = await fetch(`${BACKEND_URL}/residential-billing/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      setBillingStats(data?.data || null);

      setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
    } catch (err: any) {
      setBillingStats(null);
    } finally {
      setStatsLoading(false);
    }
  };

  const retryBillsAPI = async () => {
    setIsBillsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/residential-billing/bills`);

      if (!res.ok) {
        throw new Error(`Bills API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Bills API returned non-JSON response');
      }

      const data = await res.json();
      const billsData = data?.data || dummyTableData;
      const billsWithSNo: TableData[] = Array.isArray(billsData)
        ? billsData.map((bill: any, index: number) => ({
            ...bill,
            sNo: bill.sNo || index + 1,
          }))
        : dummyTableData;
      setTableData(billsWithSNo);
      setFilteredData(billsWithSNo);

      setFailedApis(prev => prev.filter(api => api.id !== 'bills'));
    } catch (err: any) {
      setTableData(dummyTableData);
      setFilteredData(dummyTableData);
    } finally {
      setIsBillsLoading(false);
    }
  };



  useEffect(() => {
    const fetchBillingStats = async () => {
      setStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/residential-billing/stats`);
        if (!response.ok) throw new Error('Failed to fetch billing stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch billing stats');
        setBillingStats(result.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } catch (err) {
        setBillingStats(null);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Billing Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Billing Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setStatsLoading(false);
      }
    };

    fetchBillingStats();
  }, []);

  useEffect(() => {
    const fetchBills = async () => {
      setIsBillsLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/residential-billing/bills`);

        if (!res.ok) {
          throw new Error(`Bills API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Bills API returned non-JSON response');
        }

        const data = await res.json();
        const billsData = data?.data || dummyTableData;
        const billsWithSNo: TableData[] = Array.isArray(billsData)
          ? billsData.map((bill: any, index: number) => ({
              ...bill,
              sNo: bill.sNo || index + 1,
            }))
          : dummyTableData;
        setTableData(billsWithSNo);
        setFilteredData(billsWithSNo);
        setFailedApis(prev => prev.filter(api => api.id !== 'bills'));
      } catch (err: any) {
        setTableData(dummyTableData);
        setFilteredData(dummyTableData);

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

  const handleSelectionChange = (selectedIds: string[]) => {
    setSelectedRows(selectedIds);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
  };

  const handleView = () => {};

  const handleEdit = () => {};

  const handleSendReminder = (row: any) => {
    // Extract user info from the row
    setSelectedUserForReminder({
      name: row.resident || 'User',
      email: row.email || `${row.resident?.toLowerCase().replace(/\s+/g, '.')}@example.com`,
      id: row.id?.toString() || row.flatNo || 'N/A',
    });
    setIsReminderModalOpen(true);
  };

  const handleReminderModalClose = () => {
    setIsReminderModalOpen(false);
    setSelectedUserForReminder(null);
  };

  const handleSendReminderSubmit = async () => {
    if (!selectedUserForReminder) return;

    try {
      // TODO: Replace with actual API call
      // await fetch(`${BACKEND_URL}/residential-billing/send-reminder`, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ userId: selectedUserForReminder.id }),
      // });

      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));

      // The modal will automatically show success state
    } catch (error) {
      console.error('Error sending reminder:', error);
      throw error; // Re-throw to let modal handle error state
    }
  };

  const tableActions = [
    {
      label: 'View',
      onClick: handleView,
      icon: 'icons/eye.svg',
    },
    {
      label: 'Edit',
      onClick: handleEdit,
      icon: 'icons/user-pen.svg',
    },
    {
      label: 'Send Reminder',
      onClick: handleSendReminder,
      icon: 'icons/notification.svg',
    },
  ];

  const headerButtons = [
    {
      label: 'Export CSV',
      variant: 'primary' as const,
      onClick: () => {},
    },
    {
      label: 'Export PDF',
      variant: 'outline' as const,
      onClick: () => {},
    },
    {
      label: 'Generate New Bill',
      variant: 'secondary' as const,
      onClick: () => {
        setIsModalOpen(true);
      },
    },
  ];

  const customFilterOptions = [
    {
      key: 'status',
      label: 'Status',
      options: statusFilterOptions,
      searchable: false,
      placeholder: 'Select Status',
    },
    {
      key: 'month',
      label: 'Month',
      options: monthFilterOptions,
      searchable: false,
      placeholder: 'Select Month',
    },
  ];

  return (
    <Suspense fallback={<div>Loading...</div>}>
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
                        title: 'Billing & Payments',
                        subtitle: 'Manage monthly bills and track payments',
                        buttons: headerButtons,
                        buttonsPosition: 'right',
                        buttonsAlignment: 'end',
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
              className: 'p-4 bg-background-secondary rounded-3xl',
            },
            components: [
              {
                name: 'SectionHeader',
                props: {
                  title: 'Billing & Payments',
                  rightComponent: {
                    name: 'TimeRangeSelector',
                    props: {
                      availableTimeRanges: ['Daily', 'Monthly'],
                      selectedTimeRange: 'Monthly',
                      handleTimeRangeChange: () => {},
                      timeRangeLabels: {},
                    },
                  },
                },
                span: {
                  col: 4,
                  row: 1,
                },
              },
              ...billingCardData.map(card => ({
                name: 'Card',
                props: {
                  ...card,
                  bg: 'bg-stat-icon-gradient',
                  loading: statsLoading,
                },
              })),
            ],
          },
          {
            layout: {
              type: 'column',
              columns: 1,
              gap: 'gap-4',
              className: 'p-4 bg-background-secondary rounded-3xl',
            },
            components: [
              {
                name: 'ModalTabs',
                props: {
                  tabs: [
                    { label: 'Maintenance', value: 'Maintenance' },
                    { label: 'Electricity', value: 'Electricity' },
                    { label: 'Water', value: 'Water' },
                    { label: 'Gas', value: 'Gas' },
                  ],
                  defaultTab: 0,
                  onTabChange: () => {},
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
                  title: 'Total Maintenance',
                  value: '₹50,000',
                  icon: 'icons/maintenance.svg',
                  subtitle1: 'This month',
                  subtitle2: 'vs. ₹45,000 Last Month',
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Collected',
                  value: '₹40,000',
                  icon: 'icons/paid.svg',
                  subtitle1: 'From 38 payments',
                  subtitle2: '80% collection rate',
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Pending',
                  value: '₹8,000',
                  icon: 'icons/wallet.svg',
                  subtitle1: 'From 6 payments',
                  subtitle2: 'Due in 3 days',
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Overdue',
                  value: '₹2,000',
                  icon: 'icons/credit-issued.svg',
                  subtitle1: 'From 2 payments',
                  subtitle2: 'Average 8 days late',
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
                name: 'BarChart',
                props: {
                  xAxisData: barChartData.xAxisData,
                  seriesData: barChartData.seriesData,
                  seriesColors: barChartData.seriesColors,
                  height: '400px',
                  showHeader: true,
                  headerTitle: 'Billing Overview',
                  showDownloadButton: true,
                  showLegendInteractions: true,
                },
              },
              {
                name: 'PieRadiusChart',
                props: {
                  data: pieChartData,
                  height: 400,
                  showHeader: true,
                  headerTitle: 'Payment Status Distribution',
                  showDownloadButton: true,
                  showNoDataMessage: true,
                },
              },
            ],
          },

          {
            layout: {
              type: 'grid',
              columns: 1,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'Table',
                props: {
                  data: filteredData,
                  columns: tableColumns,
                  className: 'mb-4',
                  actions: tableActions,
                  showActions: true,
                  showHeader: true,
                  headerTitle: 'Maintenance Bills',
                  searchContainerClassName:
                    'p-4 bg-background-secondary dark:bg-primary-dark-light rounded-3xl',

                  searchable: true,
                  sortable: true,
                  pagination: true,
                  rowsPerPageOptions: [5, 10, 25, 50],
                  initialRowsPerPage: 10,
                  selectable: true,
                  selectedRows: selectedRows,
                  onSelectionChange: handleSelectionChange,
                  showFilterDropdowns: true,
                  customFilterOptions: customFilterOptions,
                  onCustomFilterChange: handleCustomFilterChange,
                  onClearAllFilters: handleClearAllFilters,
                  emptyMessage: 'No billing data available',
                  isLoading: isBillsLoading,
                },
              },
            ],
          },
          {
            layout: {
              type: 'column',
              columns: 1,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'Modal',
                props: {
                  isOpen: isModalOpen,
                  onClose: handleModalClose,
                  title: 'Generate Bill',
                  size: '3xl',
                  showCloseIcon: true,
                  backdropClosable: true,
                  centered: true,
                  showPageC: true,
                  showFooter: true,
                  showConfirmButton: true,
                  showFooterCancelButton: true,
                  confirmButtonLabel: 'Generate Bill',
                  contentBlocks: [
                    {
                      type: 'pageC',
                      key: 'bill-configuration',
                      sections: [
                        {
                          layout: {
                            type: 'grid',
                            columns: 1,
                          },
                          components: [
                            {
                              name: 'ModalHeader',
                              props: {
                                title: 'Bill Configuration',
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
                              name: 'Form',
                              props: {
                                formId: 'bill-configuration-form',
                                showBackground: false,
                                showBorder: false,
                                padding: 'p-0',
                                inputs: [
                                  {
                                    type: 'dropdown',
                                    label: 'Bill Type *',
                                    name: 'flatNo',
                                    searchable: false,
                                    options: [
                                      {
                                        label: 'Flat 1',
                                        value: 'flat1',
                                      },
                                    ],
                                    required: true,
                                  },
                                  {
                                    type: 'dropdown',
                                    label: 'Select Month *',
                                    name: 'month',
                                    searchable: false,
                                    options: [
                                      {
                                        label: 'January',
                                        value: 'january',
                                      },
                                    ],
                                    required: true,
                                  },
                                  {
                                    type: 'text',
                                    label: 'Amount *',
                                    name: 'amount',
                                    placeholder: 'Enter Amount',
                                    required: true,
                                  },
                                  {
                                    type: 'calendar',
                                    label: 'Due Date *',
                                    name: 'dueDate',
                                    placeholder: 'Select Due Date',
                                    required: true,
                                  },
                                  {
                                    type: 'dropdown',
                                    label: 'Flat Selection',
                                    name: 'paymentMethod',
                                    searchable: false,
                                    options: [
                                      {
                                        label: 'Block A Only',
                                        value: 'blockA',
                                      },
                                      {
                                        label: 'Block B Only',
                                        value: 'blockB',
                                      },
                                      {
                                        label: 'Block C Only',
                                        value: 'blockC',
                                      },
                                      {
                                        label: 'Custom Selection',
                                        value: 'custom',
                                      },
                                    ],
                                    colSpan: 2,
                                  },
                                  {
                                    type: 'checkbox' as const,
                                    label: 'Apply to all occupied flats*',
                                    name: 'sendReminder',
                                    required: true,
                                  },
                                ],
                                gridLayout: {
                                  gridRows: 1,
                                  gridColumns: 2,
                                  gap: 'gap-4',
                                },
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
                              name: 'InstructionBox',
                              props: {
                                title: `Bill Type: ${billType}`,
                                className: {
                                  container:
                                    'bg-background-secondary rounded-3xl p-4 border border-primary-border text-primary dark:text-white',
                                },
                                infoItems: [
                                  { key: 'Usage Info', value: 'Standard maintenance charges' },
                                  { key: 'Due Date', value: '12/18/2025' },
                                  { key: 'Flats', value: 'All occupied flats' },
                                ],
                              },
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          },
          {
            layout: {
              type: 'column',
              columns: 1,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'SendReminderModal',
                props: {
                  isOpen: isReminderModalOpen,
                  onClose: handleReminderModalClose,
                  userInfo: selectedUserForReminder
                    ? {
                        name: selectedUserForReminder.name,
                        email: selectedUserForReminder.email,
                        id: selectedUserForReminder.id,
                      }
                    : undefined,
                  messagePreview: selectedUserForReminder
                    ? `Hi ${selectedUserForReminder.name.split(' ')[0]}, this is a friendly reminder about your pending bill payment. Please complete it at your earliest convenience.`
                    : 'Hi, this is a friendly reminder about your pending action. Please complete it at your earliest convenience.',
                  onSendReminder: handleSendReminderSubmit,
                  successRecipientName: selectedUserForReminder?.name,
                },
              },
            ],
          },
        ]}
      />
    </Suspense>
  );
}
