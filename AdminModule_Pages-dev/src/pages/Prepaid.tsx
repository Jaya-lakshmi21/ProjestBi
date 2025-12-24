import { lazy } from 'react';
import React, { useState, Suspense, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
const Page = lazy(() => import('SuperAdmin/Page'));
import BACKEND_URL from '../config';
    const dummyTableData = [
    {
        sNo: 1,
        consumer: 'Airborne General Store',
        transactionId: 'TXN12345',
        amount: '₹1,000.00',
        date: '2025-07-05',
        status: 'Success',
    },
    {
        sNo: 2,
        consumer: 'Neo Travels',
        transactionId: 'TXN12346',
        amount: '₹2,000.00',
        date: '2025-07-05',
        status: 'Success',
    },
    {
        sNo: 3,
        consumer: 'Dormitory',
        transactionId: 'TXN12347',
        amount: '₹500.00',
        date: '2025-07-05',
        status: 'Failed',
    },
    {
        sNo: 4,
        consumer: 'Mobikins',
        transactionId: 'TXN12348',
        amount: '₹1,500.00',
        date: '2025-07-05',
        status: 'Success',
    },
];

const tableColumns = [
    { key: 'sNo', label: 'S.No' },
    { key: 'consumer', label: 'Consumer' },
    { key: 'transactionId', label: 'Transaction ID' },
    { key: 'amount', label: 'Amount' },
    { key: 'date', label: 'Date' },
    {
        key: 'status',
        label: 'Status',
        render: (value: string) => (
            <span
                className={`px-2 py-1 rounded-full text-xs font-medium ${
                    value === 'Success'
                        ? 'bg-positive-light text-positive'
                        : 'bg-danger-light text-danger'
                }`}>
                {value}
            </span>
        ),
    },
];

export default function Prepaid() {
    const navigate = useNavigate();
    const [selectedTimeRange, setSelectedTimeRange] = useState('Daily');
    
    // Enhanced API state management (same pattern as Users page)
    const [failedApis, setFailedApis] = useState<
        Array<{
            id: string;
            name: string;
            retryFunction: () => Promise<void>;
            errorMessage: string;
        }>
    >([]);

    // ⬇ State for API data with smart fallbacks
    const [prepaidStats, setPrepaidStats] = useState<any>(null);
    const [statsLoading, setStatsLoading] = useState(true);
    
    // Enhanced card data with smart fallbacks and conditional rendering
    const cardData = [
        {
            title: 'Cummulative Current Balance',
            value: prepaidStats?.cumulativeBalance || "0",
            icon: 'icons/wallet.svg',
            subtitle1: prepaidStats ? `Across ${prepaidStats.totalConsumers || 0} Consumers` : 'N/A Consumers',
        },
        {
            title: 'Low Balance Consumers',
            value: prepaidStats?.lowBalanceConsumers || "0",
            icon: 'icons/low-balance.svg',
            subtitle1: prepaidStats ? `Consumers Below ₹${prepaidStats.lowBalanceThreshold || 100}` : 'Consumers Below ₹100',
        },
        {
            title: 'Adhoc Credit Issued',
            value: prepaidStats?.adhocCreditIssued || "0",
            icon: 'icons/credit-issued.svg',
            subtitle1: prepaidStats ? `₹${prepaidStats.adhocCreditIssued || 0} Issued to ${prepaidStats.adhocCreditConsumers || 0} Consumers` : '₹0 Issued to 0 Consumers',
        },
        {
            title: 'Adhoc Credit Recovered',
            value: prepaidStats?.adhocCreditRecovered || "0",
            icon: 'icons/credit-recovered.svg',
            subtitle1: prepaidStats ? `₹${prepaidStats.adhocCreditRemaining || 0} Remaining` : '₹0 Remaining',
        },
    ];

    // Enhanced recharge data with smart fallbacks and conditional rendering
    const rechargeData = [
        {
            title: 'Total Recharge Collection',
            value: prepaidStats?.totalRechargeCollection || "0",
            icon: 'icons/total-recharge-collection.svg',
            subtitle1: prepaidStats ? `vs. ₹${prepaidStats.previousRechargeCollection || 0} Yesterday` : 'vs. ₹0 Yesterday',
            subtitle2: prepaidStats ? `${prepaidStats.totalRecharges || 0} Recharges Processed` : '0 Recharges Processed',
            showTrend: prepaidStats ? true : false,
            comparisonValue: prepaidStats?.rechargeComparison || 0,
            previousValue: prepaidStats ? `vs. ₹${prepaidStats.previousRechargeCollection || 0} Yesterday` : 'vs. ₹0 Yesterday',
        },
        {
            title: 'Total Units Consumed',
            value: prepaidStats?.totalUnitsConsumed || "0",
            icon: 'icons/units-consumed.svg',
            subtitle1: prepaidStats ? `vs. ${prepaidStats.previousUnitsConsumed || 0} kWh Yesterday` : 'vs. 0 kWh Yesterday',
            subtitle2: prepaidStats ? `Consumed from ${prepaidStats.totalMeters || 0} Meters` : 'Consumed from 0 Meters',
            showTrend: prepaidStats ? true : false,
            comparisonValue: prepaidStats?.unitsComparison || 0,
            previousValue: prepaidStats ? `vs. ${prepaidStats.previousUnitsConsumed || 0} kWh Yesterday` : 'vs. 0 kWh Yesterday',
        },
        {
            title: 'Total Amount Deducted',
            value: prepaidStats?.totalAmountDeducted || "0",
            icon: 'icons/amount-deducted.svg',
            subtitle1: prepaidStats ? `vs. ₹${prepaidStats.previousAmountDeducted || 0} Yesterday` : 'vs. ₹0 Yesterday',
            subtitle2: prepaidStats ? `Deducted from ${prepaidStats.totalConsumers || 0} Consumers` : 'Deducted from 0 Consumers',
            showTrend: prepaidStats ? true : false,
            comparisonValue: prepaidStats?.amountComparison || 0,
            previousValue: prepaidStats ? `vs. ₹${prepaidStats.previousAmountDeducted || 0} Yesterday` : 'vs. ₹0 Yesterday',
        },
        {
            title: 'No.of Transactions',
            value: prepaidStats?.totalTransactions || "0",
            icon: 'icons/transactions.svg',
            subtitle1: prepaidStats ? `vs. ${prepaidStats.previousTransactions || 0} Yesterday` : 'vs. 0 Yesterday',
            subtitle2: prepaidStats ? `Transactions From ${prepaidStats.totalConsumers || 0} Consumers` : 'Transactions From 0 Consumers',
            showTrend: prepaidStats ? true : false,
            comparisonValue: prepaidStats?.transactionsComparison || 0,
            previousValue: prepaidStats ? `vs. ${prepaidStats.previousTransactions || 0} Yesterday` : 'vs. 0 Yesterday',
        },
        {
            title: 'Alerts Triggered',
            value: prepaidStats?.alertsTriggered || "0",
            icon: 'icons/alert-triggered.svg',
            subtitle1: prepaidStats ? `vs. ${prepaidStats.previousAlerts || 0} Yesterday` : 'vs. 0 Yesterday',
            subtitle2: prepaidStats ? `${prepaidStats.alertsTriggered || 0} sent Today` : '0 sent Today',
            showTrend: prepaidStats ? true : false,
            comparisonValue: prepaidStats?.alertsComparison || 0,
            previousValue: prepaidStats ? `vs. ${prepaidStats.previousAlerts || 0} Yesterday` : 'vs. 0 Yesterday',
        },
        {
            title: 'Auto Triggered Disconnects',
            value: prepaidStats?.autoDisconnects || "0",
            icon: 'icons/disconnect.svg',
            subtitle1: prepaidStats ? `vs. ${prepaidStats.previousDisconnects || 0} Yesterday` : 'vs. 0 Yesterday',
            subtitle2: prepaidStats ? `${prepaidStats.autoDisconnects || 0} Consumers Today` : '0 Consumers Today',
            showTrend: prepaidStats ? true : false,
            comparisonValue: prepaidStats?.disconnectsComparison || 0,
            previousValue: prepaidStats ? `vs. ${prepaidStats.previousDisconnects || 0} Yesterday` : 'vs. 0 Yesterday',
        },
    ];

    // ⬇ State for API data
    const [tableData, setTableData] = useState(dummyTableData);

    // Retry specific API function
    const retrySpecificAPI = (apiId: string) => {
        const api = failedApis.find((a) => a.id === apiId);
        if (api) {
            api.retryFunction();
        }
    };

    // Fetch Prepaid Stats (combines all data)
    useEffect(() => {
        const fetchPrepaidStats = async () => {
            setStatsLoading(true);
            try {
                const response = await fetch(`${BACKEND_URL}/prepaid/stats`, {
                  credentials: 'include'
                });
                if (!response.ok) throw new Error('Failed to fetch prepaid stats');
                const result = await response.json();
                if (!result.success)
                    throw new Error(result.message || 'Failed to fetch prepaid stats');
                setPrepaidStats(result.data);
                console.log('Prepaid stats:', result.data);
                // Remove from failed APIs if successful
                setFailedApis((prev) => prev.filter((api) => api.id !== "stats"));
            } catch (err) {
                console.error(err instanceof Error ? err.message : 'Failed to fetch prepaid stats');
                setPrepaidStats(null);
                // Add to failed APIs
                setFailedApis((prev) => {
                    if (!prev.find((api) => api.id === "stats")) {
                        return [
                            ...prev,
                            {
                                id: "stats",
                                name: "Prepaid Statistics",
                                retryFunction: fetchPrepaidStats,
                                errorMessage: "Failed to load Prepaid Statistics. Please try again.",
                            },
                        ];
                    }
                    return prev;
                });
            } finally {
                setStatsLoading(false);
            }
        };
        fetchPrepaidStats();
    }, []);

    // Fetch Transactions Table Data
    useEffect(() => {
        const fetchTable = async () => {
            try {
                const res = await fetch(`${BACKEND_URL}/prepaid/transactions`, {
                  credentials: 'include'
                });
                if (!res.ok) throw new Error("Failed to fetch transactions");
                const json = await res.json();
                setTableData(json?.data || dummyTableData);
                // Remove from failed APIs if successful
                setFailedApis((prev) => prev.filter((api) => api.id !== "transactions"));
            } catch (error) {
                console.error(error);
                // Fallback to dummy data with "N/A" values
                setTableData([
                    {
                        sNo: 0,
                        consumer: "N/A",
                        transactionId: "N/A",
                        amount: "N/A",
                        date: "N/A",
                        status: "N/A",
                    }
                ]);
                // Add to failed APIs
                setFailedApis((prev) => {
                    if (!prev.find((api) => api.id === "transactions")) {
                        return [
                            ...prev,
                            {
                                id: "transactions",
                                name: "Prepaid Transactions",
                                retryFunction: () => fetchTable(),
                                errorMessage: "Failed to load Prepaid Transactions. Please try again.",
                            },
                        ];
                    }
                    return prev;
                });
            }
        };
        fetchTable();
    }, []);

    const handleTimeRangeChange = (range: string) => {
        setSelectedTimeRange(range);
        console.log('Time range changed to:', range);
    };

    const handleFilterChange = (filter: string) => {
        console.log('Filter changed to:', filter);
    };

    const handleGenerateReport = () => {
        console.log('Generating prepaid report...');
    };

    const handleViewTransaction = (row: any) => {
        console.log('Viewing transaction:', row.transactionId);
    };

    const handleDownloadTransaction = (row: any) => {
        console.log('Downloading transaction:', row.transactionId);
    };

    const handleShareTransaction = (row: any) => {
        console.log('Sharing transaction:', row.transactionId);
    };

    return (
        <Suspense fallback={<div>Loading...</div>}>
            <Page
                sections={[
                    // Error Section (show when there are failed APIs)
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
                                                        visibleErrors: failedApis.map(
                                                            (api) => api.errorMessage
                                                        ),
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
                    // Page Header Section
                    {
                        layout: {
                            type: 'column',
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'column',
                                    columns: [
                                        {
                                            name: 'PageHeader',
                                            props: {
                                                title: 'Prepaid Overview',
                                                onBackClick: () =>
                                                    navigate('/dashboard'),
                                                backButtonText:
                                                    'Back to Dashboard',
                                                buttonsLabel: 'Generate Report',
                                                variant: 'primary',
                                                onClick: handleGenerateReport,
                                                showMenu: false,
                                                showDropdown: true,
                                                menuItems: [
                                                    {
                                                        id: 'all',
                                                        label: 'All Transactions',
                                                    },
                                                    {
                                                        id: 'success',
                                                        label: 'Success',
                                                    },
                                                   
                                                ],
                                                onMenuItemClick:
                                                    handleFilterChange,
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    },
                    // Overview Cards Section
                    {
                        layout: {
                            type: 'column',
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'grid',
                                    gridColumns: 4,
                                    gap: 'gap-4',
                                    columns: cardData.map((card) => ({
                                        name: 'Card',
                                        props: { ...card, bg: "bg-stat-icon-gradient", loading: statsLoading },
                                    })),
                                },
                            ],
                        },
                    },
                    // Recharge & Usage Section
                    {
                        layout: {
                            type: 'column',
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'row',
                                    className: 'items-center justify-between',
                                    columns: [
                                        {
                                            name: 'Heading',
                                            props: {
                                                className:
                                                    'text-lg font-semibold',
                                                children:
                                                    'Recharge & Usage (Today)',
                                            },
                                        },
                                        {
                                            name: 'TimeRangeSelector',
                                            props: {
                                                availableTimeRanges: [
                                                    'Daily',
                                                    'Monthly',
                                                ],
                                                selectedTimeRange:
                                                    selectedTimeRange,
                                                handleTimeRangeChange:
                                                    handleTimeRangeChange,
                                            },
                                        },
                                    ],
                                },
                                {
                                    layout: 'grid',
                                    gridColumns: 4,
                                    gap: 'gap-4',
                                    columns: rechargeData.map((card) => ({
                                        name: 'Card',
                                        props: { ...card, bg: "bg-stat-icon-gradient", loading: statsLoading },
                                    })),
                                },
                            ],
                        },
                    },
                    //Dropdown and calendar section
                    {
                        layout: {
                            type: 'column',
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'row',  
                                    columns: [
                                        {
                                            name: 'Dropdown',
                                            props: {
                                                options: [
                                                    { label: 'Select Amount Range', value: '' },
                                                    { label: '0 – 33.3k', value: '0-33.3k' },
                                                    { label: '33.3k – 66.6k', value: '33.3k-66.6k' },
                                                    { label: '66.6k – 100k', value: '66.6k-100k' },
                                                ],
                                                placeholder: 'Select Amount Range',
                                            },
                                        },
                                        {
                                            name: 'Calendar',
                                            props: {
                                                value: '',
                                                onChange: (e: React.ChangeEvent<HTMLInputElement>) => console.log('Search:', e.target.value),
                                                selectionMode:"month",
                                            },
                                        },
                                        {
                                            name: 'Dropdown',
                                            props: {
                                                options: [
                                                    { label: 'Select Payment Status', value: '' },
                                                    { label: 'Paid', value: 'paid' },
                                                    { label: 'Pending', value: 'pending' },
                                                    { label: 'Overdue', value: 'overdue' },
                                                ],
                                                placeholder: 'Select Payment Status',
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    },
                    // Search Section
                    {
                        layout: {
                            type: 'column',
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'row',
                                    columns: [
                                        {
                                            name: 'Search',
                                            props: {
                                                value: '',
                                                onChange: (
                                                    e: React.ChangeEvent<HTMLInputElement>
                                                ) =>
                                                    console.log(
                                                        'Search:',
                                                        e.target.value
                                                    ),
                                                placeholder:
                                                    'Search transactions by consumer name, transaction ID, or amount...',
                                                className: 'w-full',
                                                showShortcut: true,
                                                isLoading: false,
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    },
                    // Transactions Table Section
                    {
                        layout: {
                            type: 'column',
                            gap: 'gap-4',   
                            rows: [
                                {
                                    layout: 'grid',
                                    gridColumns: 1,
                                    className:'pb-4',
                                    columns: [
                                        {
                                            name: 'Table',
                                            props: {
                                                data: tableData,
                                                columns: tableColumns,
                                                actions: [
                                                    {
                                                        label: 'View',
                                                        icon: 'icons/eye.svg',
                                                        onClick:
                                                            handleViewTransaction,
                                                    },
                                                    {
                                                        label: 'Download',
                                                        icon: 'icons/download.svg',
                                                        onClick:
                                                            handleDownloadTransaction,
                                                    },
                                                    {
                                                        label: 'Share',
                                                        icon: 'icons/share.svg',
                                                        onClick:
                                                            handleShareTransaction,
                                                    },
                                                ],
                                                showActions: true,
                                                searchable: true, // Disable table search since we have dedicated search component
                                                pagination: true,
                                                rowsPerPageOptions: [
                                                    5, 10, 15, 25,
                                                ],
                                                initialRowsPerPage: 10,
                                                emptyMessage:
                                                    'No transactions found',
                                                showHeader: true,
                                                headerTitle:
                                                    'Recent Transactions',
                                                dateRange:
                                                    'Jan 2024 - Dec 2024',
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    },
                ]}
            />
        </Suspense>
    );
}
