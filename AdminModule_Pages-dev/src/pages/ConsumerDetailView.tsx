import { FILTER_STYLES } from '../contexts/FilterStyleContext';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Page from 'SuperAdmin/Page';
import BACKEND_URL from '../config';

type WidgetKey =
  | 'rPhaseVoltage'
  | 'yPhaseVoltage'
  | 'bPhaseVoltage'
  | 'rPhaseCurrent'
  | 'yPhaseCurrent'
  | 'bPhaseCurrent';
type PhaseType = 1 | 3;

const WIDGET_CONFIG: Record<
  WidgetKey,
  {
    title: string;
    subtitle1: string;
    icon: string;
    bg: string;
    iconClassName: string;
    width: string;
    height: string;
  }
> = {
  rPhaseVoltage: {
    title: 'R-Phase Voltage',
    subtitle1: 'Volts',
    icon: 'icons/r-phase-voltage.svg',
    bg: 'bg-danger',
    iconClassName: 'w-4 h-4',
    width: 'w-8',
    height: 'h-8',
  },
  yPhaseVoltage: {
    title: 'Y-Phase Voltage',
    subtitle1: 'Volts',
    icon: 'icons/y-phase-voltage.svg',
    bg: 'bg-warning-alt',
    iconClassName: 'w-4 h-4',
    width: 'w-8',
    height: 'h-8',
  },
  bPhaseVoltage: {
    title: 'B-Phase Voltage',
    subtitle1: 'Volts',
    icon: 'icons/b-phase-voltage.svg',
    bg: 'bg-primary',
    iconClassName: 'w-4 h-4',
    width: 'w-8',
    height: 'h-8',
  },
  rPhaseCurrent: {
    title: 'R-Phase Current',
    subtitle1: 'Amps',
    icon: 'icons/r-phase-current.svg',
    bg: 'bg-danger',
    iconClassName: 'w-4 h-4',
    width: 'w-8',
    height: 'h-8',
  },
  yPhaseCurrent: {
    title: 'Y-Phase Current',
    subtitle1: 'Amps',
    icon: 'icons/y-phase-current.svg',
    bg: 'bg-warning-alt',
    iconClassName: 'w-4 h-4',
    width: 'w-8',
    height: 'h-8',
  },
  bPhaseCurrent: {
    title: 'B-Phase Current',
    subtitle1: 'Amps',
    icon: 'icons/b-phase-current.svg',
    bg: 'bg-primary',
    iconClassName: 'w-5 h-5',
    width: 'w-8',
    height: 'h-8',
  },
};

const PHASE_WIDGET_MAP: Record<PhaseType, WidgetKey[]> = {
  1: ['rPhaseVoltage', 'rPhaseCurrent'],
  3: [
    'rPhaseVoltage',
    'yPhaseVoltage',
    'bPhaseVoltage',
    'rPhaseCurrent',
    'yPhaseCurrent',
    'bPhaseCurrent',
  ],
};

const generateWidgets = (consumer: any) => {
  let meterPhase = consumer?.meterPhase as PhaseType;

  if (!meterPhase) {
    const hasYPhaseVoltage =
      consumer?.yPhaseVoltage !== undefined &&
      consumer?.yPhaseVoltage !== null &&
      consumer?.yPhaseVoltage !== '' &&
      Number(consumer?.yPhaseVoltage) !== 0;
    const hasBPhaseVoltage =
      consumer?.bPhaseVoltage !== undefined &&
      consumer?.bPhaseVoltage !== null &&
      consumer?.bPhaseVoltage !== '' &&
      Number(consumer?.bPhaseVoltage) !== 0;
    const hasYPhaseCurrent =
      consumer?.yPhaseCurrent !== undefined &&
      consumer?.yPhaseCurrent !== null &&
      consumer?.yPhaseCurrent !== '' &&
      Number(consumer?.yPhaseCurrent) !== 0;
    const hasBPhaseCurrent =
      consumer?.bPhaseCurrent !== undefined &&
      consumer?.bPhaseCurrent !== null &&
      consumer?.bPhaseCurrent !== '' &&
      Number(consumer?.bPhaseCurrent) !== 0;

    if ((hasYPhaseVoltage && hasBPhaseVoltage) || (hasYPhaseCurrent && hasBPhaseCurrent)) {
      meterPhase = 3;
    } else {
      meterPhase = 1;
    }
  }

  const widgetKeys = PHASE_WIDGET_MAP[meterPhase] || PHASE_WIDGET_MAP[1];

  return widgetKeys.map((key: WidgetKey) => {
    const config = WIDGET_CONFIG[key];
    const value = consumer?.[key] || '';

    return {
      title: config.title,
      value,
      subtitle1: config.subtitle1,
      icon: config.icon,
      bg: config.bg,
      valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
      iconStyle: FILTER_STYLES.WHITE,
      iconClassName: config.iconClassName,
      width: config.width,
      height: config.height,
    };
  });
};

const ConsumerDetailView: React.FC = () => {
  const { consumerId, consumerNumber } = useParams<{
    consumerId?: string;
    consumerNumber?: string;
  }>();
  const navigate = useNavigate();
  const [searchParams, _setSearchParams] = useSearchParams();

  const currentId = consumerNumber || consumerId;
  const isFetchingRef = useRef(false);

  const [consumer, setConsumer] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [selectedTimeRange, setSelectedTimeRange] = useState<'Daily' | 'Monthly'>('Daily');

  const formatDailyEnergyData = (chartData: any) => {
    if (!chartData || !chartData.daily) {
      return {
        xAxisData: [],
        seriesData: [
          {
            name: 'Energy Consumption',
            data: [],
            clickableData: [],
          },
        ],
        seriesColors: ['#163b7c', 'rgb(223, 244, 227)'],
        dateRange: 'No data available',
      };
    }

    const daily = chartData.daily;

    const clickableData = (daily.originalDates || daily.xAxisData).map(
      (date: string, index: number) => ({
        date: date,
        value: daily.seriesData[0].data[index] || 0,
        seriesName: 'Energy Consumption',
        timeRange: 'Daily',
      })
    );

    return {
      xAxisData: daily.xAxisData || [],
      seriesData: [
        {
          name: 'Energy Consumption',
          data: daily.seriesData[0].data || [],
          clickableData: clickableData,
        },
      ],
      seriesColors: ['#163b7c', 'rgb(223, 244, 227)'],
      dateRange: daily.dateRange || 'No data available',
    };
  };

  const formatMonthlyEnergyData = (chartData: any) => {
    if (!chartData || !chartData.monthly) {
      return {
        xAxisData: [],
        seriesData: [
          {
            name: 'Energy Consumption',
            data: [],
            clickableData: [],
          },
        ],
        seriesColors: ['#163b7c', 'rgb(223, 244, 227)'],
        dateRange: 'No data available',
      };
    }

    const monthly = chartData.monthly;

    const formattedXAxisData = monthly.xAxisData;
    const clickableData = monthly.xAxisData.map((monthKey: string, index: number) => ({
      date: monthKey,
      value: monthly.seriesData[0].data[index] || 0,
      seriesName: 'Energy Consumption',
      timeRange: 'Daily',
    }));

    return {
      xAxisData: formattedXAxisData,
      seriesData: [
        {
          name: 'Energy Consumption',
          data: monthly.seriesData[0].data || [],
          clickableData: clickableData,
        },
      ],
      seriesColors: ['#163b7c', 'rgb(223, 244, 227)'],
      dateRange: monthly.dateRange || 'No data available',
    };
  };

  const [consumerStats, setConsumerStats] = useState<any[]>(generateWidgets({ meterPhase: 3 }));
  const [consumerInfoRow1, setConsumerInfoRow1] = useState<any[]>([]);
  const [consumerInfoRow2, setConsumerInfoRow2] = useState<any[]>([]);
  const [billDetailsRow, setBillDetailsRow] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [consumptionSummaryCards, setConsumptionSummaryCards] = useState<any[]>([
    {
      title: 'Monthly Consumption (kVAh)',
      value: '',
      subtitle1: 'Last Month: ',
      icon: 'icons/electric.svg',
      bg: 'bg-stat-icon-gradient',
      valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
      iconStyle: 'BRAND_GREEN',
    },
    {
      title: 'Daily Consumption (kVAh)',
      value: '',
      subtitle1: 'Yesterday: ',
      icon: 'icons/coins.svg',
      bg: 'bg-stat-icon-gradient',
      valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
      iconStyle: 'BRAND_GREEN',
    },
    {
      title: 'Total Outstanding (Rs.)',
      value: '',
      subtitle1: 'Last Month: ',
      icon: 'icons/search.svg',
      bg: 'bg-stat-icon-gradient',
      valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
      iconStyle: 'BRAND_GREEN',
    },
    {
      title: 'Bill Status',
      value: '',
      subtitle1: 'Due Date: ',
      icon: 'icons/bills2.svg',
      bg: 'bg-stat-icon-gradient',
      valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
      iconStyle: 'BRAND_GREEN',
    },
  ]);
  const [currentChartData, setCurrentChartData] = useState<any>({});
  const [firstChartData, setFirstChartData] = useState<any>({});
  const [_billingPieData, setBillingPieData] = useState<any[]>([]);
  const [_meterReadingsData, setMeterReadingsData] = useState<any[]>([]);
  const [_paymentHistoryData, setPaymentHistoryData] = useState<any[]>([]);
  const [_alertsData, setAlertsData] = useState<any[]>([]);
  const [_alertsPagination, setAlertsPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalCount: 0,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [billingHistoryData, setBillingHistoryData] = useState<any[]>([]);
  const [billingHistoryPagination, setBillingHistoryPagination] = useState<any>(null);

  const [billingHistoryToggle, setBillingHistoryToggle] = useState<'Current Bill' | 'History'>(
    'Current Bill'
  );

  const [selectedBarData, setSelectedBarData] = useState<any>(null);
  const [modalLineChartData, setModalLineChartData] = useState<any>({
    data: [],
    xAxisData: [],
    rawData: [],
  });
  const [modalLoading, setModalLoading] = useState(false);
  const [selectedPointData, setSelectedPointData] = useState<any>(null);
  const [selectedDataType, setSelectedDataType] = useState<string>('kvaImport');
  const retrySpecificAPI = (apiId: string) => {
    const api = failedApis.find((a) => a.id === apiId);
    if (api) {
      api.retryFunction();
    }
  };
  useEffect(() => {
    if (consumer && failedApis.length === 0) {
      setConsumerStats(generateWidgets(consumer));
      setConsumerInfoRow1([
        {
          title: 'Consumer No',
          value: consumer.consumerNumber,
        },
        {
          title: 'Unique ID',
          value: consumer.uniqueIdentificationNo,
        },
        {
          title: 'Meter SL No',
          value: consumer.meterSerialNumber,
          statusIndicator: true,
        },
        {
          title: 'Occupancy Status',
          value: consumer.occupancyStatus,
          onClick: handleOccupancyStatusClick,
          clickable: true,
          className: 'hover:text-primary ',
          valueIcon: 'icons/arrow-left.svg',
          valueIconPosition: 'right',
          valueIconClassName: 'h-5 w-5 bg-danger rotate-180 rounded-full',
          valueClassName: 'font-semibold text-text-secondary bg-white custom-shadow rounded-md',
        },
      ]);

      setConsumerInfoRow2([
        {
          title: 'Permanent Address',
          value: consumer.permanentAddress,
        },
        {
          title: 'Billing Address',
          value: consumer.billingAddress,
        },
        { title: 'Mobile No', value: `+91 ${consumer.mobileNo}` },
        { title: 'Email ID', value: consumer.emailId },
      ]);

      setBillDetailsRow([
        {
          title: 'Billing Month',
          value: consumer.billingMonth,
        },
        { title: 'Bill Period', value: consumer.billPeriod },
        { title: 'Due Date', value: consumer.dueDate },
      ]);

      setConsumptionSummaryCards([
        {
          title: 'Monthly Consumption (kVAh)',
          value: consumer.monthlyConsumption || '0',
          subtitle1: `Last Month: ${consumer.lastMonthConsumption || '0'}`,
          icon: 'icons/electric.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
        {
          title: 'Daily Consumption (kVAh)',
          value: consumer.dailyConsumption || '0',
          subtitle1: `Yesterday: ${consumer.yesterdayConsumption || '0'}`,
          icon: 'icons/coins.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
        {
          title: 'Total Outstanding (Rs.)',
          value: consumer.totalOutstanding || '0',
          subtitle1: `Last Month: ${consumer.lastMonthOutstanding || '0'}`,
          icon: 'icons/search.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
        {
          title: 'Bill Status',
          value: consumer.billStatus || '0',
          subtitle1: `Due Date: ${consumer.dueDate || '0'}`,
          icon: 'icons/bills2.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
      ]);

      setBillingPieData(consumer?.billingDistribution || []);
      setMeterReadingsData(consumer?.meterReadings || []);
      setPaymentHistoryData(consumer?.paymentHistory || []);
      setAlertsData(consumer?.alerts || []);
      setAlertsPagination(
        consumer?.alertsPagination || {
          currentPage: 1,
          totalPages: 1,
          totalCount: 0,
          limit: 10,
          hasNextPage: false,
          hasPrevPage: false,
        }
      );

      fetchBillingHistoryData(consumer.id);
    } else {
      setConsumerStats(generateWidgets({ meterPhase: 3, isLoading: true }));

      setConsumerInfoRow1([
        { title: 'Consumer No', value: '' },
        { title: 'Unique ID', value: '' },
        { title: 'Meter SL No', value: '', statusIndicator: true },
        {
          title: 'Occupancy Status',
          value: '',
          onClick: handleOccupancyStatusClick,
          clickable: true,
          className: 'hover:text-primary',
        },
      ]);

      setConsumerInfoRow2([
        { title: 'Permanent Address', value: '' },
        { title: 'Billing Address', value: '' },
        { title: 'Mobile No', value: '' },
        { title: 'Email ID', value: '' },
      ]);

      setBillDetailsRow([
        { title: 'Billing Month', value: '' },
        { title: 'Bill Period', value: '' },
        { title: 'Due Date', value: '' },
      ]);

      setConsumptionSummaryCards([
        {
          title: 'Monthly Consumption (kVAh)',
          value: '',
          subtitle1: 'Last Month: ',
          icon: 'icons/electric.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
        {
          title: 'Daily Consumption (kWh)',
          value: '',
          subtitle1: 'Yesterday: ',
          icon: 'icons/coins.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
        {
          title: 'Total Outstanding (Rs.)',
          value: '',
          subtitle1: 'Last Month: ',
          icon: 'icons/search.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
        {
          title: 'Bill Status',
          value: '',
          subtitle1: 'Due Date: ',
          icon: 'icons/bills2.svg',
          bg: 'bg-stat-icon-gradient',
          valueFontSize: 'text-lg lg:text-xl md:text-lg sm:text-base',
          iconStyle: 'BRAND_GREEN',
        },
      ]);

      setBillingPieData([]);
      setMeterReadingsData([]);
      setPaymentHistoryData([]);
      setAlertsData([]);
      setBillingHistoryData([]);
    }

    const chartData = consumer && failedApis.length === 0 ? consumer.chartData : null;
    const dailyData = formatDailyEnergyData(chartData);
    const monthlyData = formatMonthlyEnergyData(chartData);

    setFirstChartData(dailyData);
    setCurrentChartData(monthlyData);
  }, [consumer, failedApis.length]);

  const handleOccupancyStatusClick = () => {
    const meterSerialNumber = consumer?.meterSerialNumber;
    const consumerNumber = consumer?.consumerNumber;

    if (!meterSerialNumber) {
      return;
    }
    if (consumerNumber) {
      navigate(`/occupancy-status/${meterSerialNumber}?consumerNumber=${consumerNumber}`);
    } else {
      navigate(`/occupancy-status/${meterSerialNumber}`);
    }
  };

  const handleBillingHistoryToggle = (timeRange: string) => {
    setBillingHistoryToggle(timeRange as 'Current Bill' | 'History');
  };

  const handleBillingHistoryPageChange = (page: number) => {
    if (consumer?.id) {
      fetchBillingHistoryData(consumer.id, page, 10);
    }
  };

  const handleBillingHistoryPageSizeChange = (pageSize: number) => {
    if (consumer?.id) {
      fetchBillingHistoryData(consumer.id, 1, pageSize);
    }
  };

  const billingHistoryColumns = [
    { key: 'sno', label: 'S.No' },
    { key: 'billMonth', label: 'Billing Month' },
    { key: 'invoiceNo', label: 'Invoice No' },
    { key: 'billDate', label: 'Bill From Date' },
    { key: 'toDate', label: 'Bill To Date' },
    { key: 'dueDate', label: 'Due Date' },
    { key: 'noOfUnits', label: 'No. of Units' },
    {
      key: 'totalBill',
      label: 'Total Bill (₹)',
      render: (value: any) => {
        if (!value || value === 0) return '₹0';
        return `₹${parseFloat(value).toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;
      },
    },
  ];

  const menuItems = [{ id: 'refresh', label: 'Edit', icon: 'icons/Edit.svg' }];

  const handleBackClick = () => {
    navigate('/consumers');
  };

  const handleEditClick = () => {};

  const handleChartDownload = () => {};

  const formatDateForAPI = (dateStr: string): string => {
    if (dateStr.includes('-') && dateStr.length === 10) {
      return dateStr;
    }

    if (
      dateStr.includes('th,') ||
      dateStr.includes('st,') ||
      dateStr.includes('nd,') ||
      dateStr.includes('rd,')
    ) {
      try {
        const parts = dateStr.split(' ');
        if (parts.length >= 2) {
          const monthName = parts[0];
          const dayWithSuffix = parts[1];
          const day = dayWithSuffix.replace(/\D/g, '');
          const currentYear = new Date().getFullYear();
          const monthMap: { [key: string]: string } = {
            Jan: '01',
            Feb: '02',
            Mar: '03',
            Apr: '04',
            May: '05',
            Jun: '06',
            Jul: '07',
            Aug: '08',
            Sep: '09',
            Oct: '10',
            Nov: '11',
            Dec: '12',
          };
          const month = monthMap[monthName];
          if (month && day) {
            const formattedDate = `${currentYear}-${month}-${day.padStart(2, '0')}`;
            return formattedDate;
          }
        }
      } catch (error) {}
    }

    try {
      const date = new Date(dateStr);
      if (!isNaN(date.getTime()) && date.getFullYear() > 2020) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const formattedDate = `${year}-${month}-${day}`;
        return formattedDate;
      }
    } catch (error) {}

    const currentYear = new Date().getFullYear();
    const monthMap: { [key: string]: string } = {
      Jan: '01',
      Feb: '02',
      Mar: '03',
      Apr: '04',
      May: '05',
      Jun: '06',
      Jul: '07',
      Aug: '08',
      Sep: '09',
      Oct: '10',
      Nov: '11',
      Dec: '12',
    };

    const parts = dateStr.split(' ');
    if (parts.length === 2) {
      const day = parts[0].padStart(2, '0');
      const month = monthMap[parts[1]];
      if (month) {
        const formattedDate = `${currentYear}-${month}-${day}`;
        return formattedDate;
      }
    }

    return dateStr;
  };

  const fetchHourlyConsumption = async (date: string, meterId: number) => {
    setModalLoading(true);
    try {
      const formattedDate = formatDateForAPI(date);
      const endpoint = `${BACKEND_URL}/lsdata/consumption?meterId=${meterId}&startDate=${formattedDate}&endDate=${formattedDate}`;

      const response = await fetch(endpoint, {
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.status !== 'success' || !result.data || result.data.length === 0) {
        const dateObj = new Date(formattedDate);
        const startDate = new Date(dateObj);
        startDate.setDate(dateObj.getDate() - 7);

        const startDateStr = startDate.toISOString().split('T')[0];
        const endDateStr = formattedDate;

        const fallbackEndpoint = `${BACKEND_URL}/lsdata/consumption?meterId=${meterId}&startDate=${startDateStr}&endDate=${endDateStr}`;

        const fallbackResponse = await fetch(fallbackEndpoint, {
          credentials: 'include',
        });

        if (!fallbackResponse.ok) {
          throw new Error(`HTTP error! status: ${fallbackResponse.status}`);
        }

        let result = await fallbackResponse.json();

        if (
          (result.status !== 'success' || !result.data || result.data.length === 0) &&
          meterId !== 13
        ) {
          const meter13Endpoint = `${BACKEND_URL}/lsdata/consumption?meterId=13&startDate=${formattedDate}&endDate=${formattedDate}`;
          const meter13Response = await fetch(meter13Endpoint, {
            credentials: 'include',
          });
          if (meter13Response.ok) {
            result = await meter13Response.json();
          }
        }
      }

      if (result.status !== 'success') {
        throw new Error(result.message || 'Failed to fetch hourly consumption data');
      }

      if (result.data && Array.isArray(result.data)) {
        const generateTimeSlots = () => {
          const timeSlots = [];
          for (let hour = 0; hour < 24; hour++) {
            for (let minute = 0; minute < 60; minute += 15) {
              const time = new Date();
              time.setHours(hour, minute, 0, 0);
              const timeString = time.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
              });
              timeSlots.push(timeString);
            }
          }
          return timeSlots;
        };

        const allTimeSlots = generateTimeSlots();

        const dataMap = new Map();
        result.data.forEach((item: any) => {
          const dateTimeStr = item.timestamp || item.dateTime;

          const timeMatch = dateTimeStr.match(/(\d{1,2}):(\d{2}):(\d{2})\s?(AM|PM)/i);

          if (timeMatch) {
            let hour = timeMatch[1].padStart(2, '0');
            const minute = timeMatch[2];
            const second = timeMatch[3];
            const ampm = timeMatch[4].toUpperCase();
            const timeKey = `${hour}:${minute}:${second} ${ampm}`;
            const processedItem = {
              consumption: item.energies?.kvaImport || item.consumption || 0,
              voltage: item.voltage || null,
              current: item.current || null,
              energies: item.energies || null,
            };
            dataMap.set(timeKey, processedItem);
          }
        });

        const data = allTimeSlots.map((timeSlot) => dataMap.get(timeSlot)?.consumption || 0);
        const xAxisData = allTimeSlots;

        const rawData = allTimeSlots.map((timeSlot) => dataMap.get(timeSlot) || null);

        const transformedData = {
          data,
          xAxisData,
          rawData,
        };
        setModalLineChartData(transformedData);
      } else {
        setModalLineChartData({ data: [], xAxisData: [], rawData: [] });
      }
    } catch (err: any) {
      setModalLineChartData({ data: [], xAxisData: [] });
    } finally {
      setModalLoading(false);
    }
  };

  // Unused function - commented out
  // const _handleBarClick = (data: {
  //     date: string;
  //     value: number;
  //     seriesName: string;
  //     timeRange: string;
  // }) => {
  //     setSelectedBarData(data);
  //     setIsModalOpen(true);
  //
  //     if (consumer?.meterId) {
  //         fetchHourlyConsumption(data.date, consumer.meterId);
  //     } else {
  //         setModalLineChartData({ data: [], xAxisData: [] });
  //     }
  // };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedBarData(null);
    setModalLineChartData({ data: [], xAxisData: [], rawData: [] });
    setModalLoading(false);
    setSelectedPointData(null);
    setSelectedDataType('kvaImport');
  };

  const handlePreviousDay = () => {
    if (!selectedBarData || !consumer?.meterId) return;
    const dateStr = selectedBarData.date;
    let currentDate: Date;

    if (dateStr.includes(',')) {
      const parts = dateStr.split(' ');
      const month = parts[0];
      const day = parts[1].replace(/\D/g, '');
      const currentYear = new Date().getFullYear();
      currentDate = new Date(`${month} ${day}, ${currentYear}`);
    } else {
      const currentYear = new Date().getFullYear();
      currentDate = new Date(`${dateStr} ${currentYear}`);
    }

    currentDate.setDate(currentDate.getDate() - 1);

    const day = currentDate.getDate();
    const month = currentDate.toLocaleDateString('en-US', { month: 'short' });
    const newDateStr = `${day} ${month}`;

    setSelectedBarData({
      ...selectedBarData,
      date: newDateStr,
    });

    fetchHourlyConsumption(newDateStr, consumer.meterId);
  };

  const handleNextDay = () => {
    if (!selectedBarData || !consumer?.meterId) return;
    const dateStr = selectedBarData.date;
    let currentDate: Date;

    if (dateStr.includes(',')) {
      const parts = dateStr.split(' ');
      const month = parts[0];
      const day = parts[1].replace(/\D/g, '');
      const currentYear = new Date().getFullYear();
      currentDate = new Date(`${month} ${day}, ${currentYear}`);
    } else {
      const currentYear = new Date().getFullYear();
      currentDate = new Date(`${dateStr} ${currentYear}`);
    }

    currentDate.setDate(currentDate.getDate() + 1);

    const day = currentDate.getDate();
    const month = currentDate.toLocaleDateString('en-US', { month: 'short' });
    const newDateStr = `${day} ${month}`;

    setSelectedBarData({
      ...selectedBarData,
      date: newDateStr,
    });

    fetchHourlyConsumption(newDateStr, consumer.meterId);
  };

  const handleDataTypeChange = (dataType: string) => {
    setSelectedDataType(dataType);
    setSelectedPointData(null);
  };

  const handleLineChartPointClick = (dataIndex: number) => {
    if (modalLineChartData.rawData && modalLineChartData.rawData[dataIndex]) {
      setSelectedPointData({
        time: modalLineChartData.xAxisData[dataIndex],
        ...modalLineChartData.rawData[dataIndex],
      });
    }
  };

  const getChartDataByType = (rawData: any[], dataType: string) => {
    if (!rawData || rawData.length === 0) {
      return {
        data: [],
        seriesData: [],
        yAxisLabel: '',
        tooltipLabel: '',
      };
    }

    let seriesData: any[] = [];
    let yAxisLabel = '';
    let tooltipLabel = '';

    switch (dataType) {
      case 'kvaImport':
        seriesData = [
          {
            name: 'kVA Import',
            data: rawData.map((item) => item?.energies?.kvaImport || 0),
            color: '#2563eb',
          },
        ];
        yAxisLabel = 'kVAh';
        tooltipLabel = 'kVA Import';
        break;

      case 'kwImport':
        seriesData = [
          {
            name: 'kW Import',
            data: rawData.map((item) => item?.energies?.kwImport || 0),
            color: '#16a34a',
          },
        ];
        yAxisLabel = 'kWh';
        tooltipLabel = 'kW Import';
        break;

      case 'voltage':
        seriesData = [
          {
            name: 'R-Phase Voltage',
            data: rawData.map((item) => item?.voltage?.r || 0),
            color: '#dc2626',
          },
          {
            name: 'Y-Phase Voltage',
            data: rawData.map((item) => item?.voltage?.y || 0),
            color: '#eab308',
          },
          {
            name: 'B-Phase Voltage',
            data: rawData.map((item) => item?.voltage?.b || 0),
            color: '#2563eb',
          },
        ];
        yAxisLabel = 'V';
        tooltipLabel = 'Voltage';
        break;

      case 'current':
        seriesData = [
          {
            name: 'R-Phase Current',
            data: rawData.map((item) => item?.current?.r || 0),
            color: '#dc2626',
          },
          {
            name: 'Y-Phase Current',
            data: rawData.map((item) => item?.current?.y || 0),
            color: '#eab308',
          },
          {
            name: 'B-Phase Current',
            data: rawData.map((item) => item?.current?.b || 0),
            color: '#2563eb',
          },
        ];
        yAxisLabel = 'A';
        tooltipLabel = 'Current';
        break;

      default:
        seriesData = [
          {
            name: 'kVA Import',
            data: rawData.map((item) => item?.energies?.kvaImport || 0),
            color: '#2563eb',
          },
        ];
        yAxisLabel = 'kVAh';
        tooltipLabel = 'kVA Import';
    }

    return {
      data: seriesData[0].data,
      seriesData,
      yAxisLabel,
      tooltipLabel,
    };
  };

  const handleTimeRangeChange = (timeRange: string) => {
    setSelectedTimeRange(timeRange as 'Daily' | 'Monthly');
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  const fetchBillingHistoryData = async (consumerId: number, page = 1, limit = 10) => {
    try {
      const response = await fetch(
        `${BACKEND_URL}/billing/consumer/${consumerId}?page=${page}&limit=${limit}`,
        {
          credentials: 'include',
        }
      );
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const result = await response.json();
      if (result.status !== 'success') {
        throw new Error(
          result.meta?.message || result.error?.message || 'Failed to fetch billing history data'
        );
      }
      setBillingHistoryData(result.data || []);
      setBillingHistoryPagination(result.meta?.pagination || null);
    } catch (err: any) {
      setBillingHistoryData([]);
      setBillingHistoryPagination(null);
    }
  };

  const fetchConsumerData = async (alertsPage = 1, alertsLimit = 10, alertsSearch = '') => {
    if (!currentId) {
      setFailedApis([
        {
          id: 'consumer',
          name: 'Consumer Data',
          retryFunction: fetchConsumerData,
          errorMessage: 'No consumer ID provided. Please try again.',
        },
      ]);
      setLoading(false);
      return;
    }

    if (isFetchingRef.current) {
      return;
    }

    isFetchingRef.current = true;
    setLoading(true);
    setFailedApis([]);

    try {
      const params = new URLSearchParams();
      if (alertsPage > 1) params.append('alertsPage', alertsPage.toString());
      if (alertsLimit !== 10) params.append('alertsLimit', alertsLimit.toString());
      if (alertsSearch.trim()) params.append('alertsSearch', alertsSearch.trim());

      const endpoint = `${BACKEND_URL}/consumers/${currentId}${
        params.toString() ? '?' + params.toString() : ''
      }`;

      const response = await fetch(endpoint, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const result = await response.json();
      if (result.status !== 'success') {
        throw new Error(
          result.meta?.message || result.error?.message || 'Failed to fetch consumer data'
        );
      }
      setConsumer(result.data);
    } catch (err: any) {
      setConsumer(null);
      setFailedApis([
        {
          id: 'consumer',
          name: 'Consumer Data',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Consumer Data. Please try again.',
        },
        {
          id: 'billing',
          name: 'Billing Data',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Billing Data. Please try again.',
        },
        {
          id: 'consumption',
          name: 'Consumption Data',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Consumption Data. Please try again.',
        },
        {
          id: 'meterReadings',
          name: 'Meter Readings',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Meter Readings. Please try again.',
        },
        {
          id: 'paymentHistory',
          name: 'Payment History',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Payment History. Please try again.',
        },
        {
          id: 'alerts',
          name: 'Alerts Data',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Alerts Data. Please try again.',
        },
        {
          id: 'chartData',
          name: 'Chart Data',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Chart Data. Please try again.',
        },
        {
          id: 'statistics',
          name: 'Statistics',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Statistics. Please try again.',
        },
        {
          id: 'occupancyStatus',
          name: 'Occupancy Status',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Occupancy Status. Please try again.',
        },
        {
          id: 'realTimeData',
          name: 'Real-time Data',
          retryFunction: () => fetchConsumerData(alertsPage, alertsLimit, alertsSearch),
          errorMessage: 'Failed to load Real-time Data. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  };

  const urlParams = useMemo(
    () => ({
      alertsPage: parseInt(searchParams.get('alertsPage') || '1'),
      alertsLimit: parseInt(searchParams.get('alertsLimit') || '10'),
      alertsSearch: searchParams.get('alertsSearch') || '',
    }),
    [searchParams]
  );

  useEffect(() => {
    if (currentId) {
      fetchConsumerData(urlParams.alertsPage, urlParams.alertsLimit, urlParams.alertsSearch);
    }
  }, [currentId, urlParams.alertsPage, urlParams.alertsLimit, urlParams.alertsSearch]);

  useEffect(() => {
    if (billingHistoryToggle === 'History' && consumer?.id) {
      fetchBillingHistoryData(consumer.id, 1, 10);
    }
  }, [billingHistoryToggle, consumer?.id]);

  return (
    <Page
      sections={[
        ...(failedApis.length > 0
          ? [
              {
                layout: {
                  type: 'column' as const,
                  gap: 'gap-4',
                },
                components: [
                  {
                    name: 'Error',
                    props: {
                      visibleErrors: failedApis.map((api) => api.errorMessage),
                      showRetry: true,
                      maxVisibleErrors: 3,
                      failedApis: failedApis,
                      onRetrySpecific: retrySpecificAPI,
                    },
                  },
                ],
              },
            ]
          : []),
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
          },
          components: [
            {
              name: 'PageHeader',
              props: {
                title: consumer ? consumer.name : 'Consumer Details',
                menuItems: menuItems,
                showMenu: false,
                showDropdown: true,
                variant: 'primary',
                onClick: handleEditClick,
                onBackClick: handleBackClick,
                backButtonText: 'Back to Consumers',
              },
            },
          ],
        },
        {
          layout: {
            type: 'grid',
            columns: 2,
            className: 'border border-primary-border rounded-3xl p-4 ',
            rows: [
              {
                layout: 'row',
                className: 'justify-between w-full',
                span: { col: 2, row: 1 },
                columns: [
                  {
                    name: 'SectionHeader',
                    props: {
                      title: 'Consumer Details',
                      titleVariant: 'primary-dark',
                      titleWeight: 'normal',
                      titleSize: 'md',
                      titleAlign: 'left',
                      layout: 'horizontal',
                      gap: 'gap-4',
                      className: 'w-full',
                    },
                  },
                ],
              },
              {
                layout: 'row' as const,
                className: 'border border-primary-border rounded-3xl p-4 bg-background-secondary',
                span: { col: 2, row: 1 },
                columns: [
                  {
                    name: 'PageInformation',
                    props: {
                      gridColumns: 4,
                      loading: loading || !consumer || failedApis.length > 0,
                      skeletonColor: 'bg-primary/10',
                      rows: [
                        {
                          layout: 'row',
                          className: 'justify-between w-full',
                          span: { col: 4, row: 1 },
                          skeletonColor: 'bg-primary/10',
                          items: consumerInfoRow1.map((item) => ({
                            title: item.title,
                            value: item.value,
                            align: 'start',
                            gap: 'gap-1',
                            statusIndicator: item.statusIndicator,
                            onClick: item.onClick,
                            clickable: item.clickable,
                            className: item.className,
                            valueIcon: item.valueIcon,
                            valueIconPosition: item.valueIconPosition,
                            valueIconClassName: item.valueIconClassName,
                            valueClassName: item.valueClassName,
                          })),
                        },
                      ],
                    },
                  },
                ],
              },
              {
                layout: 'row' as const,
                className: 'justify-between w-full px-4',
                span: { col: 2, row: 1 },
                columns: [
                  {
                    name: 'PageInformation',
                    props: {
                      loading: loading || !consumer || failedApis.length > 0,
                      skeletonColor: 'bg-primary/10',
                      gridColumns: 4,
                      rows: [
                        {
                          layout: 'row',
                          className: 'justify-between w-full',
                          span: { col: 4, row: 1 },

                          items: consumerInfoRow2.map((item) => ({
                            title: item.title,
                            value: item.value,
                            align: 'start',
                            gap: 'gap-1',
                          })),
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        },
        {
          layout: {
            type: 'grid' as const,
            columns: 1,
            className:
              'w-full p-4 border border-primary-border rounded-3xl bg-background-secondary',
            rows: [
              {
                layout: 'row' as const,
                className: 'justify-between w-full',
                span: { col: 1, row: 1 },
                columns: [
                  {
                    name: 'SectionHeader',
                    props: {
                      title: 'Instantaneous Data',
                      titleLevel: 2,
                      titleSize: 'md',
                      titleVariant: 'primary-dark',
                      titleWeight: 'normal',
                      titleAlign: 'left',
                      className: 'w-full',
                      rightComponent: {
                        name: 'LastComm',
                        props: {
                          label: 'Last Communication',
                          value: consumer?.readingDate || '',
                        },
                      },
                    },
                    span: { col: 1, row: 1 },
                  },
                ],
              },
              {
                layout: 'grid' as const,
                gridColumns: consumerStats.length <= 2 ? 2 : 3,
                className: 'w-full gap-4',
                columns: consumerStats.map((stat) => ({
                  name: 'Card',
                  props: {
                    title: stat.title,
                    value: stat.value,
                    subtitle1: stat.subtitle1,
                    icon: stat.icon,
                    bg: stat.bg || 'bg-stat-icon-gradient',
                    valueFontSize:
                      stat.valueFontSize || 'text-lg lg:text-xl md:text-lg sm:text-base',
                    iconStyle: stat.iconStyle || 'BRAND_GREEN',
                    iconClassName: stat.iconClassName,
                    width: stat.width,
                    height: stat.height,
                    loading: loading,
                  },
                  span: { col: 1, row: 1 },
                })),
              },
            ],
          },
        },
        {
          layout: {
            type: 'grid' as const,
            className: '',
            columns: 1,
          },
          components: [
            {
              name: 'BarChart',
              props: {
                xAxisData:
                  selectedTimeRange === 'Daily'
                    ? firstChartData.xAxisData
                    : currentChartData.xAxisData,
                seriesData:
                  selectedTimeRange === 'Daily'
                    ? firstChartData.seriesData
                    : currentChartData.seriesData,
                seriesColors:
                  selectedTimeRange === 'Daily'
                    ? firstChartData.seriesColors
                    : currentChartData.seriesColors,
                dateRange:
                  selectedTimeRange === 'Daily'
                    ? firstChartData.dateRange
                    : currentChartData.dateRange,
                height: 300,
                showLegendInteractions: true,
                showHeader: true,
                headerTitle: `${selectedTimeRange} Energy Consumption`,
                prependTimeRangeInTitle: false,
                availableTimeRanges: ['Daily', 'Monthly'],
                initialTimeRange: selectedTimeRange,
                onTimeRangeChange: handleTimeRangeChange,
                showDownloadButton: true,
                onDownload: () => handleChartDownload(),
                isLoading: loading,
              },
            },
          ],
        },
        {
          layout: {
            type: 'column',
            gap: 'gap-0',
          },
          components: [
            {
              name: 'Modal',
              props: {
                isOpen: isModalOpen,
                onClose: handleModalClose,
                title: selectedBarData ? (
                  <div className="flex items-center justify-between w-full gap-4">
                    <button
                      onClick={handlePreviousDay}
                      className="p-2 rounded-lg hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors group"
                      aria-label="Previous day"
                      type="button"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-5 w-5 text-neutral-dark dark:text-surface group-hover:text-primary"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                    <span className="flex-1 text-center font-semibold text-lg">
                      15-Minute Energy Consumption - {selectedBarData.date}
                    </span>
                    <button
                      onClick={handleNextDay}
                      className="p-2 rounded-lg hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors group"
                      aria-label="Next day"
                      type="button"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-5 w-5 text-neutral-dark dark:text-surface group-hover:text-primary"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  </div>
                ) : (
                  '15-Minute Energy Consumption'
                ),
                size: '6xl',
                showCloseIcon: true,
                backdropClosable: true,
                centered: true,
                showPageC: true,
                pageCSections: isModalOpen
                  ? [
                      {
                        layout: {
                          type: 'column' as const,
                          gap: 'gap-2',
                          className: 'w-full',
                        },
                        components: [
                          {
                            name: 'SectionHeader',
                            props: {
                              title: 'Select Data Type',
                              titleVariant: 'primary-dark',
                              titleWeight: 'semibold',
                              titleSize: 'sm',
                              titleAlign: 'left',
                            },
                          },
                          {
                            name: 'TimeRangeSelector',
                            props: {
                              availableTimeRanges: [
                                'kVA Import',
                                'kW Import',
                                'Voltage',
                                'Current',
                              ],
                              selectedTimeRange:
                                selectedDataType === 'kvaImport'
                                  ? 'kVA Import'
                                  : selectedDataType === 'kwImport'
                                  ? 'kW Import'
                                  : selectedDataType === 'voltage'
                                  ? 'Voltage'
                                  : 'Current',
                              handleTimeRangeChange: (range: string) => {
                                const typeMap: Record<string, string> = {
                                  'kVA Import': 'kvaImport',
                                  'kW Import': 'kwImport',
                                  Voltage: 'voltage',
                                  Current: 'current',
                                };
                                handleDataTypeChange(typeMap[range]);
                              },
                              className: 'w-full',
                            },
                          },
                        ],
                      },
                      {
                        layout: {
                          type: 'column' as const,
                          gap: 'gap-4',
                          className: 'w-full',
                        },
                        components: [
                          {
                            name: 'LineChart',
                            props: (() => {
                              const computedData = getChartDataByType(
                                modalLineChartData.rawData || [],
                                selectedDataType
                              );
                              return {
                                data: computedData.data || [],
                                xAxisData: modalLineChartData.xAxisData || [],
                                seriesData: computedData.seriesData || [],
                                yAxisLabel: computedData.yAxisLabel || 'kVAh',
                                tooltipLabel: computedData.tooltipLabel || 'kVA Import',
                                height: 400,
                                showHeader: false,
                                isLoading: modalLoading,
                                showTooltipTimestamp: true,
                                showXAxisLabel: true,
                                timeFormat: '15min',
                                isTimeFormat: true,
                                timeInterval: 15,
                                onPointClick: handleLineChartPointClick,
                                showLegend:
                                  selectedDataType === 'voltage' || selectedDataType === 'current',
                                forceShowLegend: true,
                              };
                            })(),
                          },
                        ],
                      },
                      ...(selectedPointData
                        ? [
                            {
                              layout: {
                                type: 'column' as const,
                                gap: 'gap-4',
                                className:
                                  'w-full border border-primary-border rounded-2xl p-4 bg-background-secondary',
                              },
                              components: [
                                {
                                  name: 'SectionHeader',
                                  props: {
                                    title: `Detailed Data - ${selectedPointData.time}`,
                                    titleVariant: 'primary-dark',
                                    titleWeight: 'semibold',
                                    titleSize: 'md',
                                    titleAlign: 'left',
                                  },
                                },
                                {
                                  name: 'PageInformation',
                                  props: {
                                    gridColumns: 3,
                                    rows: [
                                      {
                                        layout: 'row',
                                        className: 'justify-between w-full gap-4',
                                        span: {
                                          col: 3,
                                          row: 1,
                                        },
                                        items: [
                                          {
                                            title: 'R-Phase Voltage',
                                            value: selectedPointData?.voltage?.r || '',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                          {
                                            title: 'Y-Phase Voltage',
                                            value: selectedPointData?.voltage?.y || '',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                          {
                                            title: 'B-Phase Voltage',
                                            value: selectedPointData?.voltage?.b || '',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                        ],
                                      },
                                      {
                                        layout: 'row',
                                        className: 'justify-between w-full gap-4',
                                        span: {
                                          col: 3,
                                          row: 1,
                                        },
                                        items: [
                                          {
                                            title: 'R-Phase Current',
                                            value: selectedPointData?.current?.r || '',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                          {
                                            title: 'Y-Phase Current',
                                            value: selectedPointData?.current?.y || '',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                          {
                                            title: 'B-Phase Current',
                                            value: selectedPointData?.current?.b || '',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                        ],
                                      },
                                      {
                                        layout: 'row',
                                        className: 'justify-between w-full gap-4',
                                        span: {
                                          col: 3,
                                          row: 1,
                                        },
                                        items: [
                                          {
                                            title: 'kVA Import',
                                            value: selectedPointData?.energies?.kvaImport || '0',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                          {
                                            title: 'kW Import',
                                            value: selectedPointData?.energies?.kwImport || '0',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                          {
                                            title: 'Consumption',
                                            value: selectedPointData?.consumption || '0',
                                            align: 'start',
                                            gap: 'gap-1',
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                },
                              ],
                            },
                          ]
                        : []),
                    ]
                  : [],
              },
            },
          ],
        },
        {
          layout: {
            type: 'grid',
            columns: 2,
            className: 'border border-primary-border rounded-3xl p-4 ',
            rows: [
              {
                layout: 'row',
                className: 'justify-between w-full',
                span: { col: 1, row: 1 },
                columns: [
                  {
                    name: 'SectionHeader',
                    span: { col: 1, row: 2 },
                    props: {
                      title: 'Billing & History',
                      titleVariant: 'primary-dark',
                      titleWeight: 'normal',
                      titleSize: 'md',
                      titleAlign: 'left',
                      layout: 'vertical',
                      gap: 'gap-4',
                      className: 'w-full',
                    },
                  },
                ],
              },
              {
                layout: 'row' as const,
                className: 'justify-end w-full',
                span: { col: 1, row: 1 },
                columns: [
                  {
                    name: 'TimeRangeSelector',
                    span: { col: 1, row: 2 },
                    props: {
                      availableTimeRanges: ['Current Bill', 'History'],
                      selectedTimeRange: billingHistoryToggle,
                      handleTimeRangeChange: handleBillingHistoryToggle,
                      className: 'w-full',
                      width: 'w-full',
                    },
                  },
                ],
              },
              ...(billingHistoryToggle === 'Current Bill'
                ? [
                    {
                      layout: 'row' as const,
                      className: 'justify-between w-full',
                      span: { col: 2, row: 1 },
                      columns: consumptionSummaryCards.map((item) => ({
                        name: 'Card',
                        props: {
                          title: item.title,
                          value: item.value,
                          subtitle1: item.subtitle1,
                          icon: item.icon,
                          width: 2,
                          height: 2,
                          bg: item.bg,
                          valueFontSize: item.valueFontSize,
                          iconStyle: item.iconStyle,
                          className: 'bg-background-secondary border border-primary-border',
                          loading: loading,
                        },
                      })),
                    },
                  ]
                : []),
              ...(billingHistoryToggle === 'History'
                ? [
                    {
                      layout: 'column' as const,
                      className: '',
                      span: { col: 2, row: 1 },
                      columns: [
                        {
                          name: 'Table',
                          props: {
                            data: billingHistoryData,
                            columns: billingHistoryColumns,
                            showHeader: true,
                            headerTitle: 'Billing History',
                            showActions: false,
                            searchable: true,
                            pagination: true,
                            availableTimeRanges: [],
                            initialRowsPerPage: 10,
                            emptyMessage: 'No billing history found',
                            loading: loading,
                            currentPage: billingHistoryPagination?.currentPage || 1,
                            totalPages: billingHistoryPagination?.totalPages || 1,
                            totalCount: billingHistoryPagination?.totalCount || 0,
                            pageSize: billingHistoryPagination?.limit || 10,
                            onPageChange: handleBillingHistoryPageChange,
                            onPageSizeChange: handleBillingHistoryPageSizeChange,
                          },
                          span: { col: 1, row: 1 },
                        },
                      ],
                    },
                  ]
                : []),
              ...(billingHistoryToggle === 'Current Bill'
                ? [
                    {
                      layout: 'row' as const,
                      className:
                        'border border-primary-border rounded-3xl p-4 bg-background-secondary',
                      span: { col: 2, row: 1 },
                      columns: [
                        {
                          name: 'PageInformation',
                          props: {
                            gridColumns: 3,
                            loading: loading || !consumer || failedApis.length > 0,
                            skeletonColor: 'bg-primary/10',
                            rows: [
                              {
                                layout: 'row',
                                className: 'justify-between w-full',
                                span: {
                                  col: 3,
                                  row: 1,
                                },
                                items: billDetailsRow.map((item) => ({
                                  title: item.title,
                                  value: item.value,
                                  align: 'start',
                                  gap: 'gap-1',
                                })),
                              },
                            ],
                          },
                        },
                      ],
                    },
                  ]
                : []),
            ],
          },
        },
      ]}
    />
  );
};

export default ConsumerDetailView;
