import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/apiUtils';
const Page = lazy(() => import('SuperAdmin/Page'));

const createDummyConsumptionBillingData = (navigate: ReturnType<typeof useNavigate>) => [
  {
    id: 1,
    title: 'Electricity Usage (kVAh)',
    value: '0',
    icon: 'icons/plug-alt.svg',
    subtitle1: '0 Active Consumption',
    subtitle2: '0 In-Active Consumption',
    onValueClick: () => {
      navigate('/consumers');
    },
    showTrend: true,
    comparisonValue: 0,
    previousValue: 'vs. 0 kVAh Yesterday',
    infoContent: undefined as string | undefined,
  },
  {
    id: 2,
    title: 'Electricity Charges',
    value: '0',
    icon: 'icons/rupee.svg',
    subtitle1: '0 kVAh Average Billing',
    subtitle2: '0 kVAh Average Billing',
    showTrend: true,
    onValueClick: () => {
      navigate('/consumers');
    },
    comparisonValue: 0,
    previousValue: 'vs. ₹0 Yesterday',
    infoContent: undefined as string | undefined,
  },
];

const dummyMeterStatusData = [
  { value: 17, name: 'Communicatingunicating' },
  { value: 1, name: 'Non-Communicatingunicating' },
];

const generateDailyData = () => {
  const dates = [];
  const data = [];
  const now = new Date();

  for (let i = 29; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(now.getDate() - i);
    dates.push(date.toISOString().split('T')[0]);

    // Generate realistic KVA data with some variation
    const baseValue = 60000 + Math.random() * 20000;
    data.push(Math.round(baseValue));
  }

  return { dates, data };
};

const generateMonthlyData = () => {
  const dates = [];
  const data = [];
  const now = new Date();

  for (let i = 11; i >= 0; i--) {
    const date = new Date(now);
    date.setMonth(now.getMonth() - i);
    dates.push(
      date.toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    );

    const baseValue = 1800000 + Math.random() * 600000; // Monthly totals
    data.push(Math.round(baseValue));
  }

  return { dates, data };
};

const dailyData = generateDailyData();
const monthlyData = generateMonthlyData();
const dummyConsumptionAnalyticsData = {
  daily: {
    xAxisData: dailyData.dates,
    seriesData: [
      {
        name: 'Daily kWh',
        data: dailyData.data,
        clickableData: dailyData.dates.map((date: string, index: number) => ({
          date: date,
          value: dailyData.data[index] || 0,
          seriesName: 'Daily kWh',
          timeRange: 'Daily',
        })),
      },
    ],
  },
  monthly: {
    xAxisData: monthlyData.dates,
    seriesData: [
      {
        name: 'Monthly kWh',
        data: monthlyData.data,
        clickableData: monthlyData.dates.map((date: string, index: number) => ({
          date: date,
          value: monthlyData.data[index] || 0,
          seriesName: 'Monthly kWh',
          timeRange: 'Monthly',
        })),
      },
    ],
  },
  seriesColors: [
    '#163b7c', // Primary blue
    '#55b56c', // Secondary green
  ],
};

const ConsumerDashboard: React.FC = () => {
  const navigate = useNavigate();

  // Helper function to format date as DD-MM-YYYY
  const formatDateToDDMMYYYY = (date: Date): string => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear().toString();
    return `${day}-${month}-${year}`;
  };

  // Unified navigation function for all widgets - completely dynamic
  const handleWidgetClick = (
    dataType: string,
    consumption?: number,
    useYesterdayDate: boolean = false
  ) => {
    // Use dynamic dates from dashboard data
    let startDate, endDate;

    // Add consumption if provided (for chart clicks)
    let consumptionParam = '';
    if (consumption !== undefined) {
      consumptionParam = `&consumption=${consumption}`;
    }

    // Determine dates based on time range and data type
    if (widgetsTimeRange === 'Daily') {
      if (useYesterdayDate && apiData?.dailyStats?.yesterdayDate) {
        // For consumption widgets, use yesterday's date from API
        const yesterdayDate = new Date(apiData.dailyStats.yesterdayDate);
        startDate = formatDateToDDMMYYYY(yesterdayDate);
        endDate = formatDateToDDMMYYYY(yesterdayDate);
      } else {
        // For consumer count widgets, use current date to match dashboard display
        const today = new Date();
        startDate = formatDateToDDMMYYYY(today);
        endDate = formatDateToDDMMYYYY(today);
      }
    } else if (widgetsTimeRange === 'Monthly') {
      if (apiData?.monthlyStats?.currentMonth) {
        // Use current month range for monthly view
        const monthStr = apiData.monthlyStats.currentMonth; // "08-2025"
        const [month, year] = monthStr.split('-');
        const firstDay = new Date(parseInt(year), parseInt(month) - 1, 1);
        const lastDay = new Date(parseInt(year), parseInt(month), 0);
        startDate = formatDateToDDMMYYYY(firstDay);
        endDate = formatDateToDDMMYYYY(lastDay);
      } else {
        // Fallback to current month
        const today = new Date();
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
        const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        startDate = formatDateToDDMMYYYY(firstDay);
        endDate = formatDateToDDMMYYYY(lastDay);
      }
    } else {
      // Fallback to current date
      const today = new Date();
      startDate = formatDateToDDMMYYYY(today);
      endDate = formatDateToDDMMYYYY(today);
    }

    // Build final URL with dynamic format - NO meterIds in URL
    const finalUrl = `/individual-detail?data=${dataType}&startDate=${startDate}&endDate=${endDate}${consumptionParam}&page=1&limit=10`;
    navigate(finalUrl);
  };

  // Individual click handlers using unified function - completely dynamic
  // Consumer count widgets use current date to match dashboard display
  const handleTotalConsumersClick = () => handleWidgetClick('all-consumers');
  const handleHighUsageClick = () => handleWidgetClick('high-usage');

  // Consumption widgets use yesterday's date for consumption data
  const handleElectricityUsageClick = () => handleWidgetClick('electricity-usage', undefined, true);
  const handleMonthlyElectricityUsageClick = () =>
    handleWidgetClick('monthly-consumption-details', undefined, true);

  // Electricity Charges widget - no click functionality needed

  // Enhanced API state management (same pattern as other pages)
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // State for API data with smart fallbacks
  const [consumerStats, setConsumerStats] = useState<any>(null);
  const [consumptionBilling, setConsumptionBilling] = useState<any>(null);
  const [highUsageConsumers, setHighUsageConsumers] = useState<any>(null);
  const [highUsageConsumersPagination, setHighUsageConsumersPagination] = useState<any>(null);
  const [_currentSearchTerm, setCurrentSearchTerm] = useState<string>('');
  const [isHighUsageLoading, setIsHighUsageLoading] = useState<boolean>(false);
  const [consumptionChart, setConsumptionChart] = useState<any>(null);
  const [meterStatus, setMeterStatus] = useState<any>(null);

  // State for computed card data (using useState like other pages)
  const [consumerStatsData, setConsumerStatsData] = useState([
    {
      id: 1,
      title: 'Total Consumers',
      value: '0',
      icon: 'icons/consumers.svg',
      subtitle1: '0 Communicating',
      subtitle2: '0 Non-Communicating',
      onValueClick: handleTotalConsumersClick,
    },
    {
      id: 2,
      title: 'High-Usage Consumers',
      value: '0',
      icon: 'icons/heavy-user.svg',
      subtitle1: '0 kVAh Avg Consumption',
      subtitle2: 'Exceeding Max Demand',
      onValueClick: handleHighUsageClick,
      infoContent: 'Consumers exceeding maximum demand threshold based on consumption patterns.',
    },
  ]);
  const [consumptionBillingData, setConsumptionBillingData] = useState(() =>
    createDummyConsumptionBillingData(navigate)
  );
  // Time range state for consumption billing cards

  // Store API data for both daily and monthly
  const [apiData, setApiData] = useState<any>(null);

  // Helper function to calculate percentage change
  const calculatePercentageChange = (current: number, previous: number): number => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Number((((current - previous) / previous) * 100).toFixed(2));
  };

  // Helper function to format date for display
  const formatDisplayDate = (daysBack: number = 1): string => {
    const date = new Date();
    date.setDate(date.getDate() - daysBack);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Helper function to format API date (YYYY-MM-DD) to display format
  const formatApiDate = (apiDate: string): string => {
    if (!apiDate) return '';
    const date = new Date(apiDate);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Helper function to format API month (MM-YYYY) to display format
  const formatApiMonth = (apiMonth: string): string => {
    if (!apiMonth) return '';
    const [month, year] = apiMonth.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
  };

  // Helper function to get previous period date based on time range
  const getPreviousPeriodDate = (): string => {
    if (widgetsTimeRange === 'Daily') {
      // Use API date if available, otherwise fallback to calculated date
      if (consumptionBilling?.dayBeforeYesterdayDate) {
        return formatApiDate(consumptionBilling.dayBeforeYesterdayDate);
      }
      return formatDisplayDate(2); // Day before yesterday
    } else {
      // Monthly - use API month if available, otherwise fallback to calculated month
      if (consumptionBilling?.previousMonth) {
        return formatApiMonth(consumptionBilling.previousMonth);
      }
      const date = new Date();
      date.setMonth(date.getMonth() - 1);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      });
    }
  };

  // TimeRangeSelector state for Consumption & Billing widgets (independent)
  const [widgetsTimeRange, setWidgetsTimeRange] = useState<'Daily' | 'Monthly'>('Daily');

  // Reset state for PieRadiusChart
  const [resetPieChart, _setResetPieChart] = useState(false);

  // Reset function for PieRadiusChart
  // const resetPieChartState = useCallback(() => {
  //     setResetPieChart(true);
  //     // Reset the flag after a short delay
  //     setTimeout(() => setResetPieChart(false), 100);
  // }, []);

  // Chart-specific time range change handler (independent from widgets)
  const handleChartTimeRangeChange = useCallback((range: string) => {
    console.log('Chart time range changed to:', range);
    // This only affects the chart, not the widgets
    // The BarChart component will handle switching between daily and monthly data internally
  }, []);

  // Normalize meter status data for charts (API or fallback)
  const meterStatusChartData = useMemo(() => {
    const source =
      meterStatus && Array.isArray(meterStatus) && meterStatus.length > 0
        ? meterStatus
        : dummyMeterStatusData;

    // Try to map to { value, name } ensuring standard names
    return source.map((item: any) => {
      // Support various API shapes
      const value =
        typeof item.value === 'number'
          ? item.value
          : typeof item.count === 'number'
            ? item.count
            : typeof item.total === 'number'
              ? item.total
              : 0;

      let name: string = item.name || item.status || item.label || '';
      // Standardize labels
      const lower = String(name).toLowerCase();
      if (lower.includes('communicating') && !lower.includes('non')) {
        name = 'Communicating';
      } else if (lower.includes('non') && lower.includes('communicating')) {
        name = 'Non-Communicating';
      }

      return { value, name };
    });
  }, [meterStatus]);

  // Widgets time range change handler (independent from chart)
  const handleWidgetsTimeRangeChange = useCallback((range: string) => {
    console.log('Widgets time range changed to:', range);
    setWidgetsTimeRange(range as 'Daily' | 'Monthly');
    // This only affects the widgets display, not the chart
  }, []);

  // Loading states
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [isBillingLoading, setIsBillingLoading] = useState(true);
  const [isChartLoading, setIsChartLoading] = useState(true);
  const [isMeterStatusLoading, setIsMeterStatusLoading] = useState(true);

  // Filter states for table

  // Retry specific API function
  const retrySpecificAPI = (apiId: string) => {
    const api = failedApis.find((a) => a.id === apiId);
    if (api) {
      api.retryFunction();
    }
  };

  useEffect(() => {
    if (consumerStats) {
      setConsumerStatsData([
        {
          id: 1,
          title: 'Total Consumers',
          value: consumerStats.totalConsumers || '0',
          icon: 'icons/consumers.svg',
          subtitle1: `${consumerStats.activeConsumers || '0'} Communicating`,
          subtitle2: `${consumerStats.inactiveConsumers || '0'} Non-Communicating`,
          onValueClick: handleTotalConsumersClick,
        },
        {
          id: 2,
          title: 'High-Usage Consumers',
          value: consumerStats.highUsageConsumers || '0',
          icon: 'icons/heavy-user.svg',
          subtitle1: `Exceeding Max Demand`,

          subtitle2: '',
          onValueClick: handleHighUsageClick,
          infoContent:
            'Consumers exceeding maximum demand threshold based on consumption patterns.',
        },
      ]);
    } else {
      // When no API data, use dummy data with navigation functions
      setConsumerStatsData([
        {
          id: 1,
          title: 'Total Consumers',
          value: '0',
          icon: 'icons/consumers.svg',
          subtitle1: '0 Communicating',
          subtitle2: '0 Non-Communicating',
          onValueClick: handleTotalConsumersClick,
        },
        {
          id: 2,
          title: 'High-Usage Consumers',
          value: '0',
          icon: 'icons/heavy-user.svg',
          subtitle1: 'Exceeding Max Demand',
          subtitle2: '',
          onValueClick: handleHighUsageClick,
          infoContent:
            'Consumers exceeding maximum demand threshold based on consumption patterns.',
        },
      ]);
    }
  }, [consumerStats]);

  useEffect(() => {
    if (consumptionBilling) {
      setConsumptionBillingData([
        {
          id: 1,
          title: 'Electricity Usage (kVAh)',
          value: consumptionBilling.totalConsumption || '0',
          icon: 'icons/plug-alt.svg',
          subtitle1: `${consumptionBilling.previousConsumption || '0'} kVAh`,
          subtitle2: getPreviousPeriodDate(),
          onValueClick:
            widgetsTimeRange === 'Daily'
              ? handleElectricityUsageClick
              : handleMonthlyElectricityUsageClick,
          showTrend: true,
          comparisonValue: consumptionBilling.consumptionComparison || 0,
          previousValue: `vs. ${consumptionBilling.previousConsumption || '0'} kVAh ${widgetsTimeRange === 'Daily'
              ? consumptionBilling.dayBeforeYesterdayDate
                ? formatApiDate(consumptionBilling.dayBeforeYesterdayDate)
                : 'Yesterday'
              : consumptionBilling.previousMonth
                ? formatApiMonth(consumptionBilling.previousMonth)
                : 'Previous Month'
            }`,
          infoContent: undefined as string | undefined,
        },
        {
          id: 2,
          title: 'Electricity Charges (Tentative)', //this is  reflect
          value: consumptionBilling.totalBilling || '0',
          icon: 'icons/rupee.svg',
          subtitle1: `${consumptionBilling.previousBilling || '0'}`,
          // subtitle1: `${apiData.dailyStats.dayBeforeYesterdayTotalRevenue}`,
          subtitle2: getPreviousPeriodDate(),
          onValueClick: () => {
            navigate('/indepth-details/');
          },
          showTrend: true,
          comparisonValue: consumptionBilling.billingComparison || 0,
          previousValue: `vs. ${consumptionBilling.previousBilling || '0'} ${widgetsTimeRange === 'Daily'
              ? consumptionBilling.dayBeforeYesterdayDate
                ? formatApiDate(consumptionBilling.dayBeforeYesterdayDate)
                : 'Yesterday'
              : consumptionBilling.previousMonth
                ? formatApiMonth(consumptionBilling.previousMonth)
                : 'Previous Month'
            }`,
          infoContent: 'Demand, Energy, and IMC Charges as per standard tariff included.',
        },
      ]);
    } else {
      setConsumptionBillingData(createDummyConsumptionBillingData(navigate));
    }
  }, [consumptionBilling, navigate]);

  // Update consumption billing data when API data or time range changes
  useEffect(() => {
    if (apiData) {
      console.log('This 1st step', apiData);
      const { consumerStats, dailyStats, monthlyStats } = apiData;
      console.log(apiData);

      // Widgets show data based on selected time range
      const mappedConsumptionBilling =
        widgetsTimeRange === 'Daily'
          ? {
            totalConsumption: parseFloat(dailyStats?.yesterdayConsumption || '0').toLocaleString(
              'en-IN'
            ),
            activeConsumption: consumerStats?.activeConsumers || '0',
            inactiveConsumption: consumerStats?.inactiveConsumers || '0',
            consumptionComparison: calculatePercentageChange(
              parseFloat(dailyStats?.yesterdayConsumption || '0'),
              parseFloat(dailyStats?.dayBeforeYesterdayConsumption || '0')
            ),
            previousConsumption: parseFloat(
              dailyStats?.dayBeforeYesterdayConsumption || '0'
            ).toLocaleString('en-IN'),
            totalBilling: parseFloat(dailyStats?.yesterdayTotalRevenue || '0').toLocaleString(
              'en-IN',
              {
                style: 'currency',
                currency: 'INR',
                minimumFractionDigits: 2,
              }
            ),
            averageBilling: consumerStats?.averageConsumption || '0',
            totalAmount: parseFloat(dailyStats?.yesterdayTotalRevenue || '0').toLocaleString(
              'en-IN',
              {
                style: 'currency',
                currency: 'INR',
                minimumFractionDigits: 2,
              }
            ),
            billingComparison: calculatePercentageChange(
              parseFloat(dailyStats?.yesterdayTotalRevenue || '0'),
              parseFloat(dailyStats?.dayBeforeYesterdayTotalRevenue || '0')
            ),
            previousBilling: parseFloat(
              dailyStats?.dayBeforeYesterdayTotalRevenue || '0'
            ).toLocaleString('en-IN', {
              style: 'currency',
              currency: 'INR',
              minimumFractionDigits: 2,
            }),
            // Add date information from API
            yesterdayDate: dailyStats?.yesterdayDate,
            dayBeforeYesterdayDate: dailyStats?.dayBeforeYesterdayDate,
          }
          : {
            // Monthly data
            totalConsumption: parseFloat(
              monthlyStats?.currentMonthConsumption || '0'
            ).toLocaleString('en-IN'),
            activeConsumption: consumerStats?.activeConsumers || '0',
            inactiveConsumption: consumerStats?.inactiveConsumers || '0',
            consumptionComparison: calculatePercentageChange(
              parseFloat(monthlyStats?.currentMonthConsumption || '0'),
              parseFloat(monthlyStats?.previousMonthConsumption || '0')
            ),
            previousConsumption: parseFloat(
              monthlyStats?.previousMonthConsumption || '0'
            ).toLocaleString('en-IN'),
            totalBilling: parseFloat(
              monthlyStats?.currentMonthTotalRevenue || '0'
            ).toLocaleString('en-IN', {
              style: 'currency',
              currency: 'INR',
              minimumFractionDigits: 2,
            }),
            averageBilling: consumerStats?.averageConsumption || '0',
            totalAmount: parseFloat(monthlyStats?.currentMonthTotalRevenue || '0').toLocaleString(
              'en-IN',
              {
                style: 'currency',
                currency: 'INR',
                minimumFractionDigits: 2,
              }
            ),
            billingComparison: calculatePercentageChange(
              parseFloat(monthlyStats?.currentMonthTotalRevenue || '0'),
              parseFloat(monthlyStats?.previousMonthTotalRevenue || '0')
            ),
            previousBilling: parseFloat(
              monthlyStats?.previousMonthTotalRevenue || '0'
            ).toLocaleString('en-IN', {
              style: 'currency',
              currency: 'INR',
              minimumFractionDigits: 2,
            }),
            // Add month information from API
            currentMonth: monthlyStats?.currentMonth,
            previousMonth: monthlyStats?.previousMonth,
          };

      setConsumptionBilling(mappedConsumptionBilling);
    }
  }, [apiData, widgetsTimeRange, navigate]);

  // Fetch Dashboard Widgets Data (First route: /)
  useEffect(() => {
    const fetchWidgets = async () => {
      setIsStatsLoading(true);
      setIsBillingLoading(true);
      try {
        const result = await apiClient.get('/dashboard');

        if (result.status === 'success' || result.success) {
          const data = result.data || result;
          setApiData(data);
          setConsumerStats(data?.consumerStats);
          setFailedApis((prev) => prev.filter((api) => api.id !== 'widgets'));
        } else {
          throw new Error(
            result.meta?.message ||
            result.error?.message ||
            result.message ||
            'Failed to fetch dashboard widgets'
          );
        }
      } catch (err: any) {
        console.error('Error fetching dashboard widgets:', err);
        setConsumerStats(null);
        setConsumptionBilling(null);
        // Add to failed APIs
        setFailedApis((prev) => {
          if (!prev.find((api) => api.id === 'widgets')) {
            return [
              ...prev,
              {
                id: 'widgets',
                name: 'Dashboard Widgets',
                retryFunction: fetchWidgets,
                errorMessage: 'Failed to load Dashboard Widgets Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setTimeout(() => {
          setIsStatsLoading(false);
          setIsBillingLoading(false);
        }, 1000);
      }
    };

    fetchWidgets();
  }, []);

  // Fetch High Usage Consumers (initial load with 5 items per page)
  useEffect(() => {
    const fetchHighUsageConsumers = async () => {
      try {
        setIsHighUsageLoading(true);
        // Get today's date in DD-MM-YYYY format
        const today = new Date();
        const startDate = formatDateToDDMMYYYY(today);
        const endDate = formatDateToDDMMYYYY(today);

        const result = await apiClient.get(
          `/dashboard/widget-data?data=high-usage&startDate=${startDate}&endDate=${endDate}&page=1&limit=5&top=50`
        );

        if (result.status === 'success' || result.success) {
          const data = result.data || result;
          const dataArray = Array.isArray(data) ? data : data?.data || [];

          setHighUsageConsumers(dataArray);
          setHighUsageConsumersPagination(result.meta?.pagination || result.pagination);
        } else {
          throw new Error(
            result.meta?.message ||
              result.error?.message ||
              result.message ||
              'Failed to fetch high usage consumers'
          );
        }
      } catch (err) {
        console.error('Error fetching high usage consumers:', err);
        setHighUsageConsumers(null);
      } finally {
        setIsHighUsageLoading(false);
      }
    };
    fetchHighUsageConsumers();
  }, []);

  // Handle table pagination
  const handlePageChange = async (
    page: number,
    limit: number = highUsageConsumersPagination?.limit || 5
  ) => {
    try {
      setIsHighUsageLoading(true);
      // Get today's date in DD-MM-YYYY format
      const today = new Date();
      const startDate = formatDateToDDMMYYYY(today);
      const endDate = formatDateToDDMMYYYY(today);

      const result = await apiClient.get(
        `/dashboard/widget-data?data=high-usage&startDate=${startDate}&endDate=${endDate}&page=${page}&limit=${limit}&top=50`
      );

      if (result.status === 'success' || result.success) {
        const data = result.data || result;
        const dataArray = Array.isArray(data) ? data : data?.data || [];

        setHighUsageConsumers(dataArray);
        setHighUsageConsumersPagination(result.meta?.pagination || result.pagination);
      } else {
        throw new Error(
          result.meta?.message ||
            result.error?.message ||
            result.message ||
            'Failed to fetch high usage consumers'
        );
      }
    } catch (err) {
      console.error('Error fetching paginated high usage consumers:', err);
    } finally {
      setIsHighUsageLoading(false);
    }
  };

  // Handle table search
  const handleSearch = async (searchTerm: string) => {
    try {
      setIsHighUsageLoading(true);
      // Store the search term
      setCurrentSearchTerm(searchTerm);

      // Get today's date in DD-MM-YYYY format
      const today = new Date();
      const startDate = formatDateToDDMMYYYY(today);
      const endDate = formatDateToDDMMYYYY(today);

      const result = await apiClient.get(
        `/dashboard/widget-data?data=high-usage&startDate=${startDate}&endDate=${endDate}&page=1&limit=5&top=50&search=${encodeURIComponent(
          searchTerm
        )}`
      );

      if (result.status === 'success' || result.success) {
        const data = result.data || result;
        const dataArray = Array.isArray(data) ? data : data?.data || [];

        setHighUsageConsumers(dataArray);
        setHighUsageConsumersPagination(result.meta?.pagination || result.pagination);
      } else {
        throw new Error(
          result.meta?.message ||
            result.error?.message ||
            result.message ||
            'Failed to search high usage consumers'
        );
      }
    } catch (err) {
      console.error('Error searching high usage consumers:', err);
    } finally {
      setIsHighUsageLoading(false);
    }
  };

  // Handle clearing search
  const handleClearSearch = async () => {
    try {
      setIsHighUsageLoading(true);
      setCurrentSearchTerm('');

      // Get today's date in DD-MM-YYYY format
      const today = new Date();
      const startDate = formatDateToDDMMYYYY(today);
      const endDate = formatDateToDDMMYYYY(today);

      const result = await apiClient.get(
        `/dashboard/widget-data?data=high-usage&startDate=${startDate}&endDate=${endDate}&page=1&limit=5&top=50`
      );

      if (result.status === 'success' || result.success) {
        const data = result.data || result;
        const dataArray = Array.isArray(data) ? data : data?.data || [];

        setHighUsageConsumers(dataArray);
        setHighUsageConsumersPagination(result.meta?.pagination || result.pagination);
      } else {
        throw new Error(
          result.meta?.message ||
            result.error?.message ||
            result.message ||
            'Failed to fetch high usage consumers'
        );
      }
    } catch (err) {
      console.error('Error clearing search:', err);
    } finally {
      setIsHighUsageLoading(false);
    }
  };

  // Fetch Meter Status
  useEffect(() => {
    const fetchMeterStatus = async () => {
      setIsMeterStatusLoading(true);
      try {
        const result = await apiClient.get('/consumers/meter-status');

        if (result.status === 'success' || result.success) {
          setMeterStatus(result.data || result);
        } else {
          throw new Error(
            result.meta?.message ||
            result.error?.message ||
            result.message ||
            'Failed to fetch meter status'
          );
        }
      } catch (err) {
        console.error('Error fetching meter status:', err);
        setMeterStatus(null);
      } finally {
        setTimeout(() => {
          setIsMeterStatusLoading(false);
        }, 1000);
      }
    };
    fetchMeterStatus();
  }, []);

  // Removed Overdue Consumers fetch for now

  // Fetch Chart Data (Second route: /graph-analytics)
  useEffect(() => {
    const fetchChart = async () => {
      setIsChartLoading(true);
      try {
        const result = await apiClient.get('/dashboard/graph-analytics');

        if (result.status === 'success' || result.success) {
          const data = result.data || result;
          const transformedData = {
            daily: data.daily || {
              xAxisData: [],
              seriesData: [{ name: 'Daily kWh', data: [] }],
            },
            monthly: data.monthly || {
              xAxisData: [],
              seriesData: [{ name: 'Monthly kWh', data: [] }],
            },
            seriesColors: data.seriesColors || ['#3B82F6', '#10B981'],
          };

          // Helper to drop today's bar from daily data
          const removeTodayFromDaily = (dailyData: {
            xAxisData: string[];
            seriesData: Array<{
              name: string;
              data?: number[];
              clickableData?: Array<{ date: string; value: number; seriesName: string; timeRange: string }>;
            }>;
          }) => {
            if (!dailyData?.xAxisData?.length || !dailyData.seriesData?.length) {
              return dailyData;
            }

            const normalizeLabel = (val: string) =>
              (val || '').replace(',', '').trim().toLowerCase();

            const todayLabel = normalizeLabel(
              new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
            );

            const removeIndex = dailyData.xAxisData.findIndex(
              (label) => normalizeLabel(label) === todayLabel
            );

            if (removeIndex === -1) {
              return dailyData;
            }

            const filteredXAxis = dailyData.xAxisData.filter((_, idx) => idx !== removeIndex);
            const filteredSeries = dailyData.seriesData.map((series) => ({
              ...series,
              data: series.data?.filter((_, idx) => idx !== removeIndex),
              clickableData: series.clickableData?.filter((_, idx) => idx !== removeIndex),
            }));

            return {
              ...dailyData,
              xAxisData: filteredXAxis,
              seriesData: filteredSeries,
            };
          };

          transformedData.daily = removeTodayFromDaily(transformedData.daily);

          // Add clickableData for chart interactions
          if (transformedData.daily.xAxisData && transformedData.daily.seriesData[0]) {
            transformedData.daily.seriesData[0].clickableData = transformedData.daily.xAxisData.map(
              (date: string, index: number) => ({
                date: date,
                value: transformedData.daily.seriesData[0].data[index] || 0,
                seriesName: 'Daily kWh',
                timeRange: 'Daily',
              })
            );
          }

          if (transformedData.monthly.xAxisData && transformedData.monthly.seriesData[0]) {
            transformedData.monthly.seriesData[0].clickableData =
              transformedData.monthly.xAxisData.map((date: string, index: number) => ({
                date: date,
                value: transformedData.monthly.seriesData[0].data[index] || 0,
                seriesName: 'Monthly kWh',
                timeRange: 'Monthly',
              }));
          }

          setConsumptionChart(transformedData);
          // Remove from failed APIs if successful
          setFailedApis((prev) => prev.filter((api) => api.id !== 'chart'));
        } else {
          throw new Error(
            result.meta?.message ||
            result.error?.message ||
            result.message ||
            'Failed to fetch graph analytics'
          );
        }
      } catch (err: any) {
        console.error('Error fetching graph analytics:', err);
        setConsumptionChart(null);
        // Add to failed APIs
        setFailedApis((prev) => {
          if (!prev.find((api) => api.id === 'chart')) {
            return [
              ...prev,
              {
                id: 'chart',
                name: 'Chart Data',
                retryFunction: fetchChart,
                errorMessage: 'Failed to load Chart Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setTimeout(() => {
          setIsChartLoading(false);
        }, 1000);
      }
    };

    fetchChart();
  }, []);

  // Removed overdueConsumersColumns for now

  const [highUsageConsumersColumns] = useState([
    {
      key: 'S.No',
      label: 'S.No',
      showIcon: true,
      compact: 'tight',
    },
    {
      key: 'UID',
      label: 'UID',
      showIcon: true,
      iconPath: 'icons/user.svg',
      iconPosition: 'left',
      compact: 'normal',
    },
    {
      key: 'Consumer Name',
      label: 'Consumer Name',
      showIcon: true,
      iconPath: 'icons/user.svg',
      iconPosition: 'left',
      compact: 'normal',
    },
    {
      key: 'Meter SI No',
      label: 'Meter Number',
      showIcon: true,
      compact: 'normal',
    },
    {
      key: 'Location',
      label: 'Location',
      showIcon: true,
      iconPath: 'icons/location.svg',
      iconPosition: 'left',
      compact: 'normal',
    },
    {
      key: 'Consumption(kVAh)',
      label: 'Consumption',
      showIcon: true,
      iconPath: 'icons/energy.svg',
      iconPosition: 'left',
      align: 'right',
      compact: 'normal',
      render: (value: any) => {
        if (!value && value !== 0) return 'N/A';
        return typeof value === 'number' ? value.toFixed(3) : value;
      },
    },
  ]);

  // Chart download handler
  // const handleChartDownload = () => {
  //     exportChartData(consumptionAnalyticsData.xAxisData, 'consumption-analytics-data');
  // };

  // Handle bar chart click
  const handleBarClick = useCallback(
    (data: { date: string; value: number; seriesName: string; timeRange: string }) => {
      console.log('🔍 [DEBUG] Chart click data:', data);

      // Determine data type based on time range
      const dataType =
        data.timeRange === 'Monthly' ? 'chart-monthly-consumption' : 'chart-daily-consumption';

      // Parse the chart date to the format we need
      let chartDate;

      try {
        // Handle different date formats from the chart data
        if (data.date.includes('-') && data.date.length === 10) {
          // Handle YYYY-MM-DD format (ISO date)
          chartDate = new Date(data.date);
        } else if (data.date.includes('/')) {
          // Handle DD/MM/YYYY format
          const [day, month, year] = data.date.split('/');
          chartDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        } else if (data.date.includes(' ') && /\d{4}/.test(data.date)) {
          // Handle "MMM YYYY" format like "Aug 2025" for monthly data
          chartDate = new Date(data.date);
        } else if (data.date.includes(' ') && !/\d{4}/.test(data.date)) {
          // Handle "DD MMM" format like "21 Aug" for daily data
          const currentYear = new Date().getFullYear();
          chartDate = new Date(`${data.date} ${currentYear}`);
        } else if (data.date.match(/^\d{2}-\d{2}-\d{4}$/)) {
          // Handle DD-MM-YYYY format
          const [day, month, year] = data.date.split('-');
          chartDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        } else {
          // Try to parse as is
          chartDate = new Date(data.date);
        }

        // If the date is invalid, try alternative parsing methods
        if (isNaN(chartDate.getTime())) {
          // Try to match patterns like "21 Aug", "Aug 21", "21-08", etc.
          const dayMonthMatch = data.date.match(/(\d{1,2})[-\s]([A-Za-z]{3}|\d{1,2})/);
          if (dayMonthMatch) {
            const [, day, monthOrName] = dayMonthMatch;
            const currentYear = new Date().getFullYear();

            const monthMap: { [key: string]: number } = {
              Jan: 0,
              Feb: 1,
              Mar: 2,
              Apr: 3,
              May: 4,
              Jun: 5,
              Jul: 6,
              Aug: 7,
              Sep: 8,
              Oct: 9,
              Nov: 10,
              Dec: 11,
            };

            let monthNum;
            if (isNaN(parseInt(monthOrName))) {
              monthNum = monthMap[monthOrName];
            } else {
              monthNum = parseInt(monthOrName) - 1;
            }

            if (monthNum !== undefined) {
              chartDate = new Date(currentYear, monthNum, parseInt(day));
            }
          }

          // If still invalid, try to extract month and day separately
          if (isNaN(chartDate.getTime())) {
            const currentYear = new Date().getFullYear();
            const dayMatch = data.date.match(/(\d{1,2})/);
            const monthMatch = data.date.match(/([A-Za-z]{3})/);

            if (dayMatch && monthMatch) {
              const monthMap: { [key: string]: number } = {
                Jan: 0,
                Feb: 1,
                Mar: 2,
                Apr: 3,
                May: 4,
                Jun: 5,
                Jul: 6,
                Aug: 7,
                Sep: 8,
                Oct: 9,
                Nov: 10,
                Dec: 11,
              };
              const monthNum = monthMap[monthMatch[1]];
              if (monthNum !== undefined) {
                chartDate = new Date(currentYear, monthNum, parseInt(dayMatch[1]));
              }
            }

            // Last resort: use current date
            if (isNaN(chartDate.getTime())) {
              chartDate = new Date();
            }
          }
        }
      } catch (error) {
        // Use current date as fallback to ensure navigation still works
        chartDate = new Date();
      }

      // For monthly charts, we need to override the date logic to use the chart's specific month
      if (data.timeRange === 'Monthly') {
        // Use the specific month from the chart data
        const monthStart = new Date(chartDate.getFullYear(), chartDate.getMonth(), 1);
        const monthEnd = new Date(chartDate.getFullYear(), chartDate.getMonth() + 1, 0);

        // Navigate directly with the chart's specific month range
        const startDate = formatDateToDDMMYYYY(monthStart);
        const endDate = formatDateToDDMMYYYY(monthEnd);

        const finalUrl = `/individual-detail?data=${dataType}&startDate=${startDate}&endDate=${endDate}&consumption=${data.value}&page=1&limit=10`;
        console.log('🔍 [DEBUG] Monthly navigation URL:', finalUrl);
        navigate(finalUrl);
      } else {
        // For daily charts, use the specific date
        const startDate = formatDateToDDMMYYYY(chartDate);
        const endDate = formatDateToDDMMYYYY(chartDate);

        // Navigate directly with the chart's specific date
        const finalUrl = `/individual-detail?data=${dataType}&startDate=${startDate}&endDate=${endDate}&consumption=${data.value}&page=1&limit=10`;
        console.log('🔍 [DEBUG] Daily navigation URL:', finalUrl);
        navigate(finalUrl);
      }
    },
    [navigate]
  );
  const chartProps = useMemo(
    () => ({
      dailyData: consumptionChart?.daily || dummyConsumptionAnalyticsData.daily,
      monthlyData: consumptionChart?.monthly || dummyConsumptionAnalyticsData.monthly,

      seriesColors: ['#163b7c', '#55b56c'], // Force brand colors
      height: 400,
      showHeader: true,
      headerTitle: 'Energy Consumption (kVAh)',
      showDownloadButton: true,
      showViewToggle: true,
      viewToggleOptions: ['Graph', 'Table'],
      availableTimeRanges: ['Daily', 'Monthly'],
      initialTimeRange: 'Daily',
      onTimeRangeChange: handleChartTimeRangeChange,
      showTableView: true,
      ariaLabel: 'Energy consumption chart showing daily and monthly data in kWh',
      yAxisMax: 3000000,
      yAxisStep: 500000,
      yAxisUnit: 'kVAh',
      onDownload: '',
      searchable: false,
      onBarClick: handleBarClick,
      isLoading: isChartLoading,
      emphasis: {
        focus: 'series',
        itemStyle: {
          color: 'var(--color-secondary)', // Brand green on hover
          opacity: 1,
          shadowBlur: 10,
          shadowColor: 'rgba(85, 181, 108, 0.5)',
        },
      },
    }),
    [consumptionChart, handleChartTimeRangeChange, handleBarClick, isChartLoading]
  );

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <div className="sticky top-0 ">
        <Page
          sections={[
            ...(failedApis.length > 0
              ? [
                {
                  layout: {
                    type: 'column' as const,
                    gap: 'gap-4',
                    className: '',
                    rows: [
                      {
                        layout: 'column' as const,
                        columns: [
                          {
                            name: 'Error',
                            props: {
                              visibleErrors: failedApis.map((api) => api.errorMessage),
                              showRetry: true,
                              maxVisibleErrors: 4,
                              failedApis: failedApis,
                              onRetrySpecific: retrySpecificAPI,
                            },
                          },
                        ],
                      },
                    ],
                  },
                },
              ]
              : []),
            {
              layout: {
                type: 'grid',
                gap: 'gap-4',
                columns: 4,
                rows: [
                  {
                    layout: 'grid',
                    gap: 'gap-4',
                    gridColumns: 2,
                    span: { col: 2, row: 1 },
                    className: 'border border-primary-border rounded-3xl p-4 bg-primary-lightest',
                    columns: [
                      {
                        name: 'SectionHeader',
                        props: {
                          title: `Consumer Statistics (${new Date().toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })})`,
                          titleLevel: 2,
                          titleSize: 'md',
                          titleVariant: 'colorPrimaryDark',
                          titleWeight: 'normal',
                          titleAlign: 'left',
                        },
                        span: { col: 2, row: 1 },
                      },
                      ...consumerStatsData.map((card) => ({
                        name: 'Card',
                        props: {
                          title: card.title,
                          value: card.value,
                          icon: card.icon,
                          subtitle1: card.subtitle1,
                          subtitle2: card.subtitle2,
                          onValueClick: card.onValueClick,
                          bg: 'bg-stat-icon-gradient',
                          loading: isStatsLoading,
                          className:
                            card.onValueClick != null
                              ? 'cursor-pointer hover:shadow-lg transition-shadow duration-200'
                              : '',
                          onClick: card.onValueClick,
                          infoContent: card.infoContent,
                        },
                        span: {
                          col: 1 as const,
                          row: 1 as const,
                        },
                      })),
                    ],
                  },
                  {
                    layout: 'grid',
                    gap: 'gap-4',
                    gridColumns: 2,
                    span: { col: 2, row: 1 },
                    className:
                      'border border-primary-border rounded-3xl p-4 bg-background-secondary',
                    columns: [
                      {
                        name: 'SectionHeader',
                        props: {
                          title: `Consumption & Billing (${widgetsTimeRange === 'Daily'
                              ? consumptionBilling?.yesterdayDate
                                ? formatApiDate(consumptionBilling.yesterdayDate)
                                : formatDisplayDate(1)
                              : consumptionBilling?.currentMonth
                                ? formatApiMonth(consumptionBilling.currentMonth)
                                : new Date().toLocaleDateString('en-US', {
                                  month: 'short',
                                  year: 'numeric',
                                })
                            })`,
                          titleLevel: 2,
                          titleSize: 'md',
                          titleVariant: 'colorPrimaryDark',
                          titleWeight: 'normal',
                          titleAlign: 'left',
                          rightComponent: {
                            name: 'TimeRangeSelector',
                            props: {
                              availableTimeRanges: ['Daily', 'Monthly'],
                              selectedTimeRange: widgetsTimeRange,
                              handleTimeRangeChange: handleWidgetsTimeRangeChange,
                              timeRangeLabels: {},
                            },
                          },
                          layout: 'horizontal',
                          gap: 'gap-4',
                        },
                        span: { col: 2, row: 1 },
                      },
                      ...consumptionBillingData.map((card) => ({
                        name: 'Card',
                        props: {
                          title: card.title,
                          value: card.value,
                          icon: card.icon,
                          subtitle1: card.subtitle1,
                          subtitle2: card.subtitle2,
                          onValueClick: card.onValueClick,
                          bg: 'bg-stat-icon-gradient',
                          showTrend: card.showTrend,
                          comparisonValue: card.comparisonValue,
                          loading: isBillingLoading,
                          className:
                            card.onValueClick != null
                              ? 'cursor-pointer hover:shadow-lg transition-shadow duration-200'
                              : '',
                          onClick: card.onValueClick,
                          infoContent: card.infoContent,
                        },
                        span: {
                          col: 1 as const,
                          row: 1 as const,
                        },
                      })),
                    ],
                  },
                ],
              },
            },
            {
              layout: {
                type: 'column',
                gap: 'gap-4',
                className: '',
                rows: [
                  {
                    layout: 'column',
                    gap: 'gap-1',
                    columns: [
                      {
                        name: 'BarChart',
                        props: chartProps,
                      },
                    ],
                  },
                ],
              },
            },
            {
              layout: {
                type: 'grid',
                columns: 5,
                gap: 'gap-4',
                className: '',
                rows: [
                  {
                    layout: 'column',
                    gap: 'gap-1',
                    span: {
                      col: 2 as const,
                      row: 1 as const,
                    },
                    columns: [
                      {
                        name: 'PieRadiusChart',
                        props: {
                          data: meterStatusChartData,
                          height: 408,
                          showNoDataMessage: false,
                          showDownloadButton: true,
                          showHeader: true,
                          headerTitle: 'Meters Status',
                          innerRadius: '40%',
                          outerRadius: '70%',
                          borderRadius: 10,
                          borderColor: '#fff',
                          borderWidth: 2,
                          showLegend: true,
                          legendPosition: 'top',
                          showLabel: false,
                          emphasisLabelSize: 20, // Smaller emphasis size
                          emphasisLabelWeight: 'bold',
                          enableHover: true,
                          // Tooltip should show label and value on two lines
                          tooltipFormatter: '{b}<br/>{c}',
                          // Center label configuration
                          showCenterLabel: true,
                          centerLabelFontSize: 24,
                          centerLabelSubtextFontSize: 12,
                          // Default center label (shows total when not hovering/clicking)
                          centerLabelFormatter: (data: any[]) => {
                            const total = (data || []).reduce(
                              (sum, d: any) => sum + (d?.value || 0),
                              0
                            );
                            return {
                              text: String(total),
                              subtext: 'Total Meters',
                            };
                          },
                          // Hover center label (shows individual values while hovering)
                          showHoverCenterLabel: true,
                          hoverTimeout: 2000, // 2 seconds
                          hoverCenterLabelFormatter: (hoveredData: any) => {
                            if (!hoveredData) return { text: '', subtext: '' };
                            return {
                              text: String(hoveredData.value),
                              subtext: hoveredData.name,
                            };
                          },
                          // Click center label (shows individual values when clicked)
                          clickCenterLabelFormatter: (clickedData: any) => {
                            if (!clickedData) return { text: '', subtext: '' };
                            return {
                              text: String(clickedData.value),
                              subtext: clickedData.name,
                            };
                          },
                          onClick: (segmentName?: string) => {
                            if (segmentName === 'Communicating') {
                              handleWidgetClick('communicating');
                            } else if (segmentName === 'Non-Communicating') {
                              handleWidgetClick('non-communicating');
                            } else {
                              handleWidgetClick('all-consumers');
                            }
                          },
                          resetClickedData: resetPieChart,
                          isLoading: isMeterStatusLoading,
                        },
                      },
                    ],
                  },
                  {
                    layout: 'column',
                    gap: 'gap-1',
                    span: {
                      col: 3 as const,
                      row: 1 as const,
                    },
                    columns: [
                      {
                        name: 'Table',
                        props: {
                          data: highUsageConsumers || [],
                          columns: highUsageConsumersColumns,
                          loading: isHighUsageLoading,
                          searchable: true,
                          showDownload: true,
                          downloadFileName: 'high-usage-consumers',
                          pagination: true,
                          pageSize:
                            highUsageConsumersPagination?.limit || 5,
                          initialRowsPerPage:
                            highUsageConsumersPagination?.limit || 5,
                          rowsPerPageOptions: [5, 10, 50],
                          itemsPerPage:
                            highUsageConsumersPagination?.limit || 5,
                          availableTimeRanges: [],
                          showHeader: true,
                          headerTitle: 'High Usage Consumers',
                          height: 330,
                          showActions: true,
                          onView: (row: any) => {
                            const consumerNumber = row['Consumer Number'] || row.consumerNumber;
                            const uid = row.UID || row.uid;
                            if (consumerNumber) {
                              navigate(`/consumers/${consumerNumber}`);
                            } else if (uid) {
                              navigate(`/consumers/${uid}`);
                            }
                          },
                          onRowClick: (row: any) => {
                            const consumerNumber = row['Consumer Number'] || row.consumerNumber;
                            const uid = row.UID || row.uid;
                            if (consumerNumber) {
                              navigate(`/consumers/${consumerNumber}`);
                            } else if (uid) {
                              navigate(`/consumers/${uid}`);
                            }
                          },
                          onPageChange: handlePageChange,
                          onSearch: handleSearch,
                          onClearSearch: handleClearSearch,
                          serverPagination: highUsageConsumersPagination,
                        },
                      },
                    ],
                  },
                ],
              },
            },
          ]}
        />
      </div>
    </Suspense>
  );
};

export default ConsumerDashboard;
