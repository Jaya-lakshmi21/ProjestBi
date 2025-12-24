import { FILTER_STYLES } from "@/contexts/FilterStyleContext";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Page from "SuperAdmin/Page";
import BACKEND_URL from "../config";

// Type definitions
type WidgetKey =
    | "rPhaseVoltage"
    | "yPhaseVoltage"
    | "bPhaseVoltage"
    | "rPhaseCurrent"
    | "yPhaseCurrent"
    | "bPhaseCurrent";
type PhaseType = 1 | 3;

// Widget configuration constants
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
        title: "R-Phase Voltage",
        subtitle1: "Volts",
        icon: "icons/r-phase-voltage.svg",
        bg: "bg-danger",
        iconClassName: "w-4 h-4",
        width: "w-8",
        height: "h-8",
    },
    yPhaseVoltage: {
        title: "Y-Phase Voltage",
        subtitle1: "Volts",
        icon: "icons/r-phase-current.svg",
        bg: "bg-warning-alt",
        iconClassName: "w-4 h-4",
        width: "w-8",
        height: "h-8",
    },
    bPhaseVoltage: {
        title: "B-Phase Voltage",
        subtitle1: "Volts",
        icon: "icons/r-phase-current.svg",
        bg: "bg-primary",
        iconClassName: "w-4 h-4",
        width: "w-8",
        height: "h-8",
    },
    rPhaseCurrent: {
        title: "R-Phase Current",
        subtitle1: "Amps",
        icon: "icons/r-phase-current.svg",
        bg: "bg-danger",
        iconClassName: "w-4 h-4",
        width: "w-8",
        height: "h-8",
    },
    yPhaseCurrent: {
        title: "Y-Phase Current",
        subtitle1: "Amps",
        icon: "icons/r-phase-current.svg",
        bg: "bg-warning-alt",
        iconClassName: "w-4 h-4",
        width: "w-8",
        height: "h-8",
    },
    bPhaseCurrent: {
        title: "B-Phase Current",
        subtitle1: "Amps",
        icon: "icons/r-phase-current.svg",
        bg: "bg-primary",
        iconClassName: "w-4 h-4",
        width: "w-8",
        height: "h-8",
    },
};

// Phase-based widget mapping
const PHASE_WIDGET_MAP: Record<PhaseType, WidgetKey[]> = {
    1: ["rPhaseVoltage", "rPhaseCurrent"],
    3: [
        "rPhaseVoltage",
        "yPhaseVoltage",
        "bPhaseVoltage",
        "rPhaseCurrent",
        "yPhaseCurrent",
        "bPhaseCurrent",
    ],
};

// Utility function to generate widgets based on phase and user data
const generateWidgets = (user: any, isFallback = false) => {
    const meterPhase = (user?.meterPhase || 1) as PhaseType;
    const widgetKeys = PHASE_WIDGET_MAP[meterPhase] || PHASE_WIDGET_MAP[3]; // Default to 3-phase

    return widgetKeys.map((key: WidgetKey) => {
        const config = WIDGET_CONFIG[key];
        const value = isFallback ? "0" : user?.[key] || "N/A";

        return {
            title: config.title,
            value,
            subtitle1: config.subtitle1,
            icon: config.icon,
            bg: config.bg,
            valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
            iconStyle: FILTER_STYLES.WHITE,
            iconClassName: config.iconClassName,
            width: config.width,
            height: config.height,
        };
    });
};

const UserDashboard: React.FC = () => {
    const navigate = useNavigate();

    // Get username from localStorage (set during login) to use as UID for consumer lookup
    const userData = localStorage.getItem("gmr_auth_user");
    const parsedUser = userData ? JSON.parse(userData) : null;
    const currentId = parsedUser?.username; // Use username as UID for consumer lookup

    // State for consumer data (using same naming as ConsumerDetailView)
    const [consumer, setConsumer] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // Enhanced API state management (same pattern as other pages)
    const [failedApis, setFailedApis] = useState<
        Array<{
            id: string;
            name: string;
            retryFunction: () => Promise<void>;
            errorMessage: string;
        }>
    >([]);

    // Function to format daily energy data from backend
    const formatDailyEnergyData = (chartData: any) => {
        if (!chartData || !chartData.daily) {
            return {
                xAxisData: [],
                seriesData: [
                    {
                        name: "Energy Consumption",
                        data: [],
                        clickableData: [],
                    },
                ],
                seriesColors: ["#163b7c", "rgb(223, 244, 227)"],
                dateRange: "No data available",
            };
        }

        const daily = chartData.daily;

        // Use original dates for clickable data (full date format for navigation)
        const clickableData = (daily.originalDates || daily.xAxisData).map(
            (date: string, index: number) => ({
                date: date,
                value: daily.seriesData[0].data[index] || 0,
                seriesName: "Energy Consumption",
                timeRange: "Daily",
            })
        );

        return {
            xAxisData: daily.xAxisData || [],
            seriesData: [
                {
                    name: "Energy Consumption",
                    data: daily.seriesData[0].data || [],
                    clickableData: clickableData,
                },
            ],
            seriesColors: ["#163b7c", "rgb(223, 244, 227)"],
            dateRange: daily.dateRange || "No data available", // Keep for title display
        };
    };

    // Function to format monthly energy data from backend
    const formatMonthlyEnergyData = (chartData: any) => {
        if (!chartData || !chartData.monthly) {
            return {
                xAxisData: [],
                seriesData: [
                    {
                        name: "Energy Consumption",
                        data: [],
                        clickableData: [],
                    },
                ],
                seriesColors: ["#163b7c", "rgb(223, 244, 227)"],
                dateRange: "No data available",
            };
        }

        const monthly = chartData.monthly;

        // Convert YYYY-MM format to "Month YYYY" format for display
        const formatMonthName = (monthKey: string) => {
            const [year, month] = monthKey.split("-");
            const date = new Date(parseInt(year), parseInt(month) - 1, 1);
            return date.toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
            });
        };

        const formattedXAxisData = monthly.xAxisData.map((monthKey: string) =>
            formatMonthName(monthKey)
        );
        const clickableData = monthly.xAxisData.map(
            (monthKey: string, index: number) => ({
                date: monthKey, // Keep original format for navigation
                value: monthly.seriesData[0].data[index] || 0,
                seriesName: "Energy Consumption",
                timeRange: "Monthly",
            })
        );

        return {
            xAxisData: formattedXAxisData,
            seriesData: [
                {
                    name: "Energy Consumption",
                    data: monthly.seriesData[0].data || [],
                    clickableData: clickableData,
                },
            ],
            seriesColors: ["#163b7c", "rgb(223, 244, 227)"],
            dateRange: monthly.dateRange || "No data available",
        };
    };

    // State for computed data (using useState like other pages)
    const [userStats, setUserStats] = useState<any[]>([]);
    const [userInfoRow1, setUserInfoRow1] = useState<any[]>([]);
    const [userInfoRow2, setUserInfoRow2] = useState<any[]>([]);
    const [billDetailsRow, setBillDetailsRow] = useState<any[]>([]);
    const [consumptionSummaryCards, setConsumptionSummaryCards] = useState<
        any[]
    >([]);
    const [currentChartData, setCurrentChartData] = useState<any>({});
    const [firstChartData, setFirstChartData] = useState<any>({});
    const [_billingPieData, setBillingPieData] = useState<any[]>([]);
    const [meterReadingsData, setMeterReadingsData] = useState<any[]>([]);
    const [paymentHistoryData, setPaymentHistoryData] = useState<any[]>([]);
    const [alertsData, setAlertsData] = useState<any[]>([]);

    // Debug alertsData changes
    useEffect(() => {
        console.log("Debug - alertsData updated:", alertsData);
        console.log("Debug - alertsColumns:", alertsColumns);
    }, [alertsData]);
    const [billingHistoryData, setBillingHistoryData] = useState<any[]>([]);
    const [billingHistoryPagination, setBillingHistoryPagination] =
        useState<any>(null);

    // State for billing history toggle
    const [billingHistoryToggle, setBillingHistoryToggle] = useState<
        "Current Bill" | "History"
    >("Current Bill");

    // Retry specific API function
    const retrySpecificAPI = (apiId: string) => {
        const api = failedApis.find((a) => a.id === apiId);
        if (api) {
            api.retryFunction();
        }
    };

    // Update computed data when consumer data changes
    useEffect(() => {
        if (consumer && failedApis.length === 0) {
            // Generate widgets based on meter phase
            setUserStats(generateWidgets(consumer, false));

            // Update Consumer Info Row 1
            setUserInfoRow1([
                {
                    title: "Consumer Number",
                    value: consumer.consumerNumber || "N/A",
                },
                {
                    title: "Unique Identification No",
                    value: consumer.uniqueIdentificationNo || "N/A",
                },
                {
                    title: "Meter Serial Number",
                    value: consumer.meterSerialNumber || "N/A",
                    statusIndicator: true,
                },
                {
                    title: "Occupancy Status",
                    value: consumer.occupancyStatus || "N/A",
                    // onClick: handleOccupancyStatusClick,
                    //clickable: true,
                    className: "hover:text-primary",
                },
            ]);

            // Update Consumer Info Row 2
            setUserInfoRow2([
                {
                    title: "Permanent Address",
                    value: consumer.permanentAddress || "N/A",
                },
                {
                    title: "Billing Address",
                    value: consumer.billingAddress || "N/A",
                },
                { title: "Mobile No", value: `+91 ${consumer.mobileNo}` },
                { title: "Email ID", value: consumer.emailId || "N/A" },
            ]);

            // Update Bill Details Row
            setBillDetailsRow([
                {
                    title: "Billing Month",
                    value: consumer.billingMonth || "N/A",
                },
                { title: "Bill Period", value: consumer.billPeriod || "N/A" },
                { title: "Due Date", value: consumer.dueDate || "N/A" },
            ]);

            // Update Consumption Summary Cards
            setConsumptionSummaryCards([
                {
                    title: "Monthly Consumption (kWh)",
                    value: consumer.monthlyConsumption || "0",
                    subtitle1: `Last Month: ${
                        consumer.lastMonthConsumption || "0"
                    }`,
                    icon: "icons/electric.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
                {
                    title: "Daily Consumption (kWh)",
                    value: consumer.dailyConsumption || "0",
                    subtitle1: `Yesterday: ${
                        consumer.yesterdayConsumption || "0"
                    }`,
                    icon: "icons/coins.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
                {
                    title: "Total Outstanding (Rs.)",
                    value: consumer.totalOutstanding || "0",
                    subtitle1: `Last Month: ${
                        consumer.lastMonthOutstanding || "0"
                    }`,
                    icon: "icons/search.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
                {
                    title: "Bill Status",
                    value: consumer.billStatus || "0",
                    subtitle1: `Due Date: ${consumer.dueDate || "0"}`,
                    icon: "icons/bills2.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
            ]);

            // Update other data
            setBillingPieData(consumer?.billingDistribution || []);
            setMeterReadingsData(consumer?.meterReadings || []);
            setPaymentHistoryData(consumer?.paymentHistory || []);
            setAlertsData(consumer?.alerts || []);

            // Fetch billing history data from bills table
            fetchBillingHistoryData(consumer.id);
        } else {
            // Set fallback data when there are errors or no consumer data
            setUserStats(generateWidgets(consumer, true));

            setUserInfoRow1([
                { title: "Consumer Number", value: "N/A" },
                { title: "Unique Identification No", value: "N/A" },
                {
                    title: "Meter Serial Number",
                    value: "N/A",
                    statusIndicator: true,
                },
                {
                    title: "Occupancy Status",
                    value: "N/A",
                    // onClick: handleOccupancyStatusClick,
                    //clickable: true,
                    className: "hover:text-primary",
                },
            ]);

            setUserInfoRow2([
                { title: "Permanent Address", value: "N/A" },
                { title: "Billing Address", value: "N/A" },
                { title: "Mobile No", value: "N/A" },
                { title: "Email ID", value: "N/A" },
            ]);

            setBillDetailsRow([
                { title: "Billing Month", value: "N/A" },
                { title: "Bill Period", value: "N/A" },
                { title: "Due Date", value: "N/A" },
            ]);

            setConsumptionSummaryCards([
                {
                    title: "Monthly Consumption (kWh)",
                    value: "0",
                    subtitle1: "Last Month: N/A",
                    icon: "icons/electric.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
                {
                    title: "Daily Consumption (kWh)",
                    value: "0",
                    subtitle1: "Yesterday: N/A",
                    icon: "icons/coins.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
                {
                    title: "Total Outstanding (Rs.)",
                    value: "0",
                    subtitle1: "Last Month: N/A",
                    icon: "icons/search.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
                {
                    title: "Bill Status",
                    value: "0",
                    subtitle1: "Due Date: N/A",
                    icon: "icons/bills2.svg",
                    bg: "bg-stat-icon-gradient",
                    valueFontSize: "text-lg lg:text-xl md:text-lg sm:text-base",
                    iconStyle: "BRAND_GREEN",
                },
            ]);

            setBillingPieData([]);
            setMeterReadingsData([]);
            setPaymentHistoryData([]);
            setAlertsData([]);
            setBillingHistoryData([]);
        }

        // Set chart data once - use backend data if available, otherwise fallback
        const chartData =
            consumer && failedApis.length === 0 ? consumer.chartData : null;
        const dailyData = formatDailyEnergyData(chartData);
        const monthlyData = formatMonthlyEnergyData(chartData);

        setFirstChartData(dailyData);
        setCurrentChartData(monthlyData);
    }, [consumer, failedApis.length]);

    // Handler for billing history toggle
    const handleBillingHistoryToggle = (timeRange: string) => {
        setBillingHistoryToggle(timeRange as "Current Bill" | "History");
    };

    // Handler for billing history pagination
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

    const meterReadingsColumns = [
        { key: "sno", label: "S.No" },
        { key: "uid", label: "UID" },
        { key: "meterSerialNo", label: "Meter Serial No" },
        { key: "consumerNumber", label: "Unit Number" },
        { key: "unitName", label: "Unit Name" },
        { key: "createdOn", label: "Created On" },
    ];

    const paymentHistoryColumns = [
        { key: "sno", label: "S.No" },
        { key: "transactionId", label: "Transaction ID" },
        { key: "creditAmount", label: "Paid Amount" },
        { key: "paymentMode", label: "Payment Mode" },
        { key: "paymentDate", label: "Payment Date" },
    ];

    const billingHistoryColumns = [
        { key: "sno", label: "S.No" },
        { key: "billMonth", label: "Billing Month" },
        { key: "invoiceNo", label: "Invoice No" },
        { key: "billDate", label: "Bill From Date" },
        { key: "toDate", label: "Bill To Date" },
        { key: "dueDate", label: "Due Date" },
        {
            key: "paidStatus",
            label: "Paid Status",
            render: (value: string) => (
                <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                        value === "Paid"
                            ? "bg-positive-light text-positive"
                            : value === "Unpaid"
                            ? "bg-warning-light text-warning"
                            : value === "Overdue"
                            ? "bg-danger-light text-danger"
                            : "bg-gray-light text-gray"
                    }`}
                >
                    {value}
                </span>
            ),
        },
        { key: "noOfUnits", label: "No. of Units" },
        {
            key: "totalBill",
            label: "Total Bill (₹)",
            render: (value: any) => {
                if (!value || value === 0) return "₹0";
                return `₹${parseFloat(value).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                })}`;
            },
        },
    ];

    const alertsColumns = [
        {
            key: "sno",
            label: "S.No",
        },
        { key: "meterNumber", label: "Meter SI No" },
        //  { key: "consumerNumber", label: "Consumer Number" },
        {
            key: "occurredOn",
            label: "Event Date Time",
        },
        {
            key: "resolvedOn",
            label: "Event Restored DateTime",
            render: (value: any) => {
                // Show the datetime exactly as provided by the backend/DB without any timezone conversion
                if (value == null) return "N/A";
                if (typeof value === "string") return value;
                try {
                    const date =
                        value instanceof Date ? value : new Date(value);
                    if (isNaN(date.getTime())) return String(value);
                    const pad = (n: number) => String(n).padStart(2, "0");
                    const yyyy = date.getFullYear();
                    const MM = pad(date.getMonth() + 1);
                    const dd = pad(date.getDate());
                    const HH = pad(date.getHours());
                    const mm = pad(date.getMinutes());
                    const ss = pad(date.getSeconds());
                    // Format without applying any explicit timezone (uses the date object as-is)
                    return `${yyyy}-${MM}-${dd} ${HH}:${mm}:${ss}`;
                } catch (_e) {
                    return String(value);
                }
            },
        },
        {
            key: "tamperTypeDesc",
            label: "Event Description",
            render: (value: any) => {
                if (value == null) return "N/A";
                return value; // Now using the dynamic description from backend
            },
        },
        {
            key: "status",
            label: "Status",
            render: (value: any) => {
                if (value == null) return "N/A";

                const isActive = value === "Active";
                return (
                    <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                            isActive
                                ? "bg-red-100 text-red-700"
                                : "bg-green-100 text-green-700"
                        }`}
                    >
                        {value}
                    </span>
                );
            },
        },
        {
            key: "duration",
            label: "Duration",
            render: (value: any) => {
                if (!value || value === "N/A") return "N/A";
                const isOngoing = value.includes("(ongoing)");
                return (
                    <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                            isOngoing
                                ? "bg-warning-light text-warning"
                                : "bg-gray-100 text-gray-700"
                        }`}
                    >
                        {value}
                    </span>
                );
            },
        },
    ];

    // Menu items for PageHeader
    const menuItems = [
        { id: "refresh", label: "Edit", icon: "icons/Edit.svg" },
    ];

    // const handleBackClick = () => {
    //   navigate("/");
    // };

    const handleEditClick = () => {
        // Add edit logic here
    };

    const handleChartDownload = () => {
        // Add chart download logic here
    };

    // const handleViewBill = (bill: any) => {
    //   // Add view bill logic here
    // };

    // const handlePayBill = (bill: any) => {
    //   // Add pay bill logic here
    // };

    // const handleDownloadBill = (bill: any) => {
    //   // Add download bill logic here
    // };

    // Handle bar chart click
    const handleBarClick = (data: {
        date: string;
        value: number;
        seriesName: string;
        timeRange: string;
    }) => {
        console.log("🔍 [DEBUG] UserDashboard chart click data:", data);

        // Parse the date from the chart data
        let chartDate;

        try {
            // Handle different date formats from the backend
            if (data.date.includes("-") && data.date.length === 10) {
                // Handle YYYY-MM-DD format (ISO date)
                chartDate = new Date(data.date);
            } else if (data.date.includes("/")) {
                // Handle DD/MM/YYYY format
                const [day, month, year] = data.date.split("/");
                chartDate = new Date(
                    parseInt(year),
                    parseInt(month) - 1,
                    parseInt(day)
                );
            } else if (data.date.includes(" ") && /\d{4}/.test(data.date)) {
                // Handle "MMM YYYY" format like "Aug 2025" for monthly data
                chartDate = new Date(data.date);
            } else if (data.date.includes(" ") && !/\d{4}/.test(data.date)) {
                // Handle "DD MMM" format like "21 Aug" for daily data
                const currentYear = new Date().getFullYear();
                chartDate = new Date(`${data.date} ${currentYear}`);
            } else if (data.date.match(/^\d{2}-\d{2}-\d{4}$/)) {
                // Handle DD-MM-YYYY format
                const [day, month, year] = data.date.split("-");
                chartDate = new Date(
                    parseInt(year),
                    parseInt(month) - 1,
                    parseInt(day)
                );
            } else {
                // Try to parse as is
                chartDate = new Date(data.date);
            }

            // If the date is invalid, try alternative parsing methods
            if (isNaN(chartDate.getTime())) {
                // Try to match patterns like "21 Aug", "Aug 21", "21-08", etc.
                const dayMonthMatch = data.date.match(
                    /(\d{1,2})[-\s]([A-Za-z]{3}|\d{1,2})/
                );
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
                        chartDate = new Date(
                            currentYear,
                            monthNum,
                            parseInt(day)
                        );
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
                            chartDate = new Date(
                                currentYear,
                                monthNum,
                                parseInt(dayMatch[1])
                            );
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

        // Format the date for the URL
        const formatDateForURL = (date: Date): string => {
            const day = date.getDate().toString().padStart(2, "0");
            const month = (date.getMonth() + 1).toString().padStart(2, "0");
            const year = date.getFullYear().toString();
            return `${day}-${month}-${year}`;
        };

        const formattedDate = formatDateForURL(chartDate);

        console.log(
            "🔍 [DEBUG] UserDashboard navigation URL:",
            `/consumers-by-date?date=${encodeURIComponent(
                formattedDate
            )}&timeRange=${encodeURIComponent(
                data.timeRange || "Daily"
            )}&seriesName=${encodeURIComponent(
                data.seriesName || "Energy Consumption"
            )}`
        );

        navigate(
            `/consumers-by-date?date=${encodeURIComponent(
                formattedDate
            )}&timeRange=${encodeURIComponent(
                data.timeRange || "Daily"
            )}&seriesName=${encodeURIComponent(
                data.seriesName || "Energy Consumption"
            )}`
        );
    };

    // Initial loading state with timeout
    useEffect(() => {
        const timer = setTimeout(() => {
            setLoading(false);
        }, 3000); // 3 seconds initial loading

        return () => clearTimeout(timer);
    }, []);

    const fetchBillingHistoryData = async (
        userId: number,
        page = 1,
        limit = 10
    ) => {
        try {
            const response = await fetch(
                `${BACKEND_URL}/billing/consumer/${userId}?page=${page}&limit=${limit}`,
                {
                    credentials: "include",
                }
            );
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const result = await response.json();
            if (!result.success) {
                throw new Error(
                    result.message || "Failed to fetch billing history data"
                );
            }
            setBillingHistoryData(result.data || []);
            setBillingHistoryPagination(result.pagination || null);
        } catch (err: any) {
            console.error("Error fetching billing history data:", err);
            setBillingHistoryData([]);
            setBillingHistoryPagination(null);
        }
    };

    const fetchConsumerData = async () => {
        if (!currentId) {
            setFailedApis([
                {
                    id: "consumer",
                    name: "Consumer Data",
                    retryFunction: fetchConsumerData,
                    errorMessage: "No username found. Please login again.",
                },
            ]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setFailedApis([]);

        try {
            // Use the correct API endpoint structure
            const endpoint = `${BACKEND_URL}/consumers/${currentId}`;
            console.log(
                "UserDashboard - Fetching consumer data with username:",
                currentId
            );
            console.log("UserDashboard - Endpoint:", endpoint);

            const response = await fetch(endpoint, {
                credentials: "include",
            });
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const result = await response.json();
            if (!result.success) {
                throw new Error(
                    result.message || "Failed to fetch consumer data"
                );
            }
            setConsumer(result.data);
        } catch (err: any) {
            console.error("Error fetching consumer data:", err);
            setConsumer(null);
            // Add to failed APIs
            setFailedApis([
                {
                    id: "consumer",
                    name: "Consumer Data",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Consumer Data. Please try again.",
                },
                {
                    id: "billing",
                    name: "Billing Data",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Billing Data. Please try again.",
                },
                {
                    id: "consumption",
                    name: "Consumption Data",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Consumption Data. Please try again.",
                },
                {
                    id: "meterReadings",
                    name: "Meter Readings",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Meter Readings. Please try again.",
                },
                {
                    id: "paymentHistory",
                    name: "Payment History",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Payment History. Please try again.",
                },
                {
                    id: "alerts",
                    name: "Alerts Data",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Alerts Data. Please try again.",
                },
                {
                    id: "chartData",
                    name: "Chart Data",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Chart Data. Please try again.",
                },
                {
                    id: "statistics",
                    name: "Statistics",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Statistics. Please try again.",
                },
                {
                    id: "occupancyStatus",
                    name: "Occupancy Status",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Occupancy Status. Please try again.",
                },
                {
                    id: "realTimeData",
                    name: "Real-time Data",
                    retryFunction: fetchConsumerData,
                    errorMessage:
                        "Failed to load Real-time Data. Please try again.",
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchConsumerData();
    }, [currentId]);

    // Fetch billing history data when toggle changes to "History"
    useEffect(() => {
        if (billingHistoryToggle === "History" && consumer?.id) {
            fetchBillingHistoryData(consumer.id, 1, 10);
        }
    }, [billingHistoryToggle, consumer?.id]);

    return (
        <Page
            sections={[
                // Error Section (show when there are failed APIs)
                ...(failedApis.length > 0
                    ? [
                          {
                              layout: {
                                  type: "column" as const,
                                  gap: "gap-4",
                              },
                              components: [
                                  {
                                      name: "Error",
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
                      ]
                    : []),
                // Header Section
                {
                    layout: {
                        type: "column",
                        gap: "gap-4",
                    },
                    components: [
                        {
                            name: "PageHeader",
                            props: {
                                title: consumer
                                    ? consumer.name
                                    : "Consumer Details",
                                menuItems: menuItems,
                                showMenu: true,
                                showDropdown: true,
                                // buttonsLabel: "Recharge",
                                variant: "primary",
                                onClick: handleEditClick,
                                // onBackClick: handleBackClick,
                                // backButtonText: "Back to Dashboard",
                            },
                        },
                    ],
                },

                // User Information Section
                {
                    layout: {
                        type: "grid",
                        columns: 2,
                        className:
                            "border border-primary-border rounded-3xl p-4 ",
                        rows: [
                            {
                                layout: "row",
                                className: "justify-between w-full",
                                span: { col: 2, row: 1 },
                                columns: [
                                    {
                                        name: "SectionHeader",
                                        props: {
                                            title: "User Details",
                                            titleVariant: "primary-dark",
                                            titleWeight: "normal",
                                            titleSize: "md",
                                            titleAlign: "left",
                                            layout: "horizontal",
                                            gap: "gap-4",
                                            className: "w-full",
                                        },
                                    },
                                ],
                            },
                            // First Row - Basic User Information
                            {
                                layout: "row" as const,
                                className:
                                    "border border-primary-border rounded-3xl p-4 bg-background-secondary",
                                span: { col: 2, row: 1 },
                                columns: [
                                    {
                                        name: "PageInformation",
                                        props: {
                                            gridColumns: 4,
                                            rows: [
                                                {
                                                    layout: "row",
                                                    className:
                                                        "justify-between w-full",
                                                    span: { col: 4, row: 1 },
                                                    items: userInfoRow1.map(
                                                        (item) => ({
                                                            title: item.title,
                                                            value: item.value,
                                                            align: "start",
                                                            gap: "gap-1",
                                                            statusIndicator:
                                                                item.statusIndicator,
                                                            onClick:
                                                                item.onClick,
                                                            clickable:
                                                                item.clickable,
                                                            className:
                                                                item.className,
                                                        })
                                                    ),
                                                },
                                            ],
                                        },
                                    },
                                ],
                            },

                            // Second Row - Contact and Department Information
                            {
                                layout: "row" as const,
                                className: "justify-between w-full pl-4",
                                span: { col: 2, row: 1 },
                                columns: [
                                    {
                                        name: "PageInformation",
                                        props: {
                                            gridColumns: 4,
                                            rows: [
                                                {
                                                    layout: "row",
                                                    className:
                                                        "justify-between w-full",
                                                    span: { col: 4, row: 1 },
                                                    items: userInfoRow2.map(
                                                        (item) => ({
                                                            title: item.title,
                                                            value: item.value,
                                                            align: "start",
                                                            gap: "gap-1",
                                                        })
                                                    ),
                                                },
                                            ],
                                        },
                                    },
                                ],
                            },
                        ],
                    },
                },
                // User Statistics Cards Section
                {
                    layout: {
                        type: "grid" as const,
                        columns: 1,
                        className:
                            "w-full p-4 border border-primary-border rounded-3xl bg-background-secondary",
                        rows: [
                            {
                                layout: "row" as const,
                                className: "justify-between w-full",
                                span: { col: 1, row: 1 },
                                columns: [
                                    {
                                        name: "SectionHeader",
                                        props: {
                                            title: "Instantaneous Data",
                                            titleLevel: 2,
                                            titleSize: "md",
                                            titleVariant: "primary-dark",
                                            titleWeight: "normal",
                                            titleAlign: "left",
                                            className: "w-full",
                                            rightComponent: {
                                                name: "LastComm",
                                                props: {
                                                    label: "Last Comm",
                                                    value:
                                                        consumer?.readingDate ||
                                                        "No data available",
                                                },
                                            },
                                        },
                                        span: { col: 1, row: 1 },
                                    },
                                ],
                            },
                            {
                                layout: "grid" as const,
                                gridColumns: userStats.length <= 2 ? 2 : 3, // Dynamic grid columns based on widget count
                                className: "w-full gap-4",
                                columns: userStats.map((stat) => ({
                                    name: "Card",
                                    props: {
                                        title: stat.title,
                                        value: stat.value,
                                        subtitle1: stat.subtitle1,
                                        icon: stat.icon,
                                        bg: stat.bg || "bg-stat-icon-gradient",
                                        valueFontSize:
                                            stat.valueFontSize ||
                                            "text-lg lg:text-xl md:text-lg sm:text-base",
                                        iconStyle:
                                            stat.iconStyle || "BRAND_GREEN",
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
                // User Performance and Billing Section (2-column grid like DTRDashboard)
                {
                    layout: {
                        type: "row",
                        // columns: 1,
                        gap: "gap-6",
                        className: "w-full",
                        rows: [
                            // {
                            //   layout: "column",
                            //   gap: "gap-1",
                            //   className: "bg-white border border-primary-border rounded-3xl  col-span-1",
                            //   columns: [
                            //     {
                            //       name: "Holder",
                            //       props: {
                            //         title: "Billing Distribution",
                            //         subtitle: "Overview of bill statuses",
                            //         className: "border-none rounded-t-3xl text-center",
                            //       },
                            //     },
                            //     {
                            //       name: "PieChart",
                            //       props: {
                            //         data: billingPieData,
                            //         height: 300,
                            //         showLegendInteractions: true,
                            //         showHeader: false,
                            //         className: "px-2 flex justify-center",
                            //         showDownloadButton: true,

                            //         onDownload: () => handleChartDownload(),
                            //         isLoading: loading,
                            //       },
                            //     },
                            //   ],
                            // },
                            {
                                layout: "column" as const,
                                gap: "gap-0",
                                className: "w-full",
                                columns: [
                                    {
                                        name: "BarChart",
                                        props: {
                                            xAxisData: firstChartData.xAxisData,
                                            seriesData:
                                                firstChartData.seriesData,
                                            seriesColors:
                                                firstChartData.seriesColors,
                                            dateRange: firstChartData.dateRange, // Backend date range
                                            height: 300,
                                            showLegendInteractions: true,
                                            showHeader: true,
                                            headerTitle: `Daily Energy Consumption`,
                                            prependTimeRangeInTitle: false,
                                            availableTimeRanges: [], // Remove toggle options
                                            showDownloadButton: true,
                                            onDownload: () =>
                                                handleChartDownload(),
                                            onBarClick: handleBarClick,
                                            isLoading: loading,
                                        },
                                    },
                                ],
                            },
                        ],
                    },
                },

                // Daily Consumption Chart and Tables Section
                {
                    layout: {
                        type: "column" as const,
                        className: "",
                    },
                    components: [
                        // Monthly Energy Consumption Chart (1 row)
                        {
                            name: "BarChart",
                            props: {
                                xAxisData: currentChartData.xAxisData,
                                seriesData: currentChartData.seriesData,
                                seriesColors: currentChartData.seriesColors,
                                dateRange: currentChartData.dateRange, // Backend date range
                                height: 300,
                                showLegendInteractions: true,
                                showHeader: true,
                                headerTitle: `Monthly Energy Consumption`,
                                prependTimeRangeInTitle: false,
                                availableTimeRanges: [], // Remove toggle options
                                initialTimeRange: "Monthly",
                                onTimeRangeChange: () => {}, // No-op since we removed toggle
                                showDownloadButton: true,
                                onDownload: () => handleChartDownload(),
                                onBarClick: handleBarClick,
                                isLoading: loading,
                            },
                        },
                    ],
                },

                // Current Bill Details and Consumption Summary Section
                {
                    layout: {
                        type: "grid",
                        columns: 2,
                        className:
                            "border border-primary-border rounded-3xl p-4 ",
                        rows: [
                            {
                                layout: "row",
                                className: "justify-between w-full",
                                span: { col: 2, row: 1 },
                                columns: [
                                    {
                                        name: "SectionHeader",
                                        span: { col: 1, row: 2 },
                                        props: {
                                            title: "Billing & History",
                                            titleVariant: "primary-dark",
                                            titleWeight: "normal",
                                            titleSize: "md",
                                            titleAlign: "left",
                                            layout: "vertical",
                                            gap: "gap-4",
                                            className: "w-full",
                                        },
                                    },
                                ],
                            },
                            {
                                layout: "row" as const,
                                className: "justify-between w-full",
                                span: { col: 2, row: 1 },
                                columns: [
                                    {
                                        name: "TimeRangeSelector",
                                        span: { col: 1, row: 2 },
                                        props: {
                                            availableTimeRanges: [
                                                "Current Bill",
                                                "History",
                                            ],
                                            selectedTimeRange:
                                                billingHistoryToggle,
                                            handleTimeRangeChange:
                                                handleBillingHistoryToggle,
                                            className: "w-full",
                                            width: "w-full",
                                        },
                                    },
                                ],
                            },
                            // Show billing history table only when "History" is selected
                            ...(billingHistoryToggle === "History"
                                ? [
                                      {
                                          layout: "column" as const,
                                          className: "",
                                          span: { col: 2, row: 1 },
                                          columns: [
                                              {
                                                  name: "Table",
                                                  props: {
                                                      data: billingHistoryData,
                                                      columns:
                                                          billingHistoryColumns,
                                                      showHeader: true,
                                                      headerTitle:
                                                          "Billing History",
                                                      showActions: false,
                                                      searchable: true,
                                                      pagination: true,
                                                      availableTimeRanges: [],
                                                      initialRowsPerPage: 10,
                                                      emptyMessage:
                                                          "No billing history found",
                                                      loading: loading,
                                                      // Pagination props
                                                      currentPage:
                                                          billingHistoryPagination?.currentPage ||
                                                          1,
                                                      totalPages:
                                                          billingHistoryPagination?.totalPages ||
                                                          1,
                                                      totalCount:
                                                          billingHistoryPagination?.totalCount ||
                                                          0,
                                                      pageSize:
                                                          billingHistoryPagination?.limit ||
                                                          10,
                                                      onPageChange:
                                                          handleBillingHistoryPageChange,
                                                      onPageSizeChange:
                                                          handleBillingHistoryPageSizeChange,
                                                  },
                                                  span: { col: 1, row: 1 },
                                              },
                                          ],
                                      },
                                  ]
                                : []),
                            // Show Current Bill Details and Consumption Summary only when "Current Bill" is selected
                            ...(billingHistoryToggle === "Current Bill"
                                ? [
                                      {
                                          layout: "row" as const,
                                          className: "justify-between w-full",
                                          span: { col: 2, row: 1 },
                                          columns: [
                                              {
                                                  name: "SectionHeader",
                                                  span: { col: 1, row: 2 },
                                                  props: {
                                                      title: "Current Bill Details",
                                                      titleVariant:
                                                          "primary-dark",
                                                      titleWeight: "normal",
                                                      titleSize: "md",
                                                      titleAlign: "left",
                                                      layout: "horizontal" as const,
                                                      gap: "gap-4",
                                                      className: "w-full",
                                                  },
                                              },
                                          ],
                                      },
                                      // Billing Dates Information
                                      {
                                          layout: "row" as const,
                                          className:
                                              "border border-primary-border rounded-3xl p-4 bg-background-secondary",
                                          span: { col: 2, row: 1 },
                                          columns: [
                                              {
                                                  name: "PageInformation",
                                                  props: {
                                                      gridColumns: 3,
                                                      rows: [
                                                          {
                                                              layout: "row",
                                                              className:
                                                                  "justify-between w-full",
                                                              span: {
                                                                  col: 3,
                                                                  row: 1,
                                                              },
                                                              items: billDetailsRow.map(
                                                                  (item) => ({
                                                                      title: item.title,
                                                                      value: item.value,
                                                                      align: "start",
                                                                      gap: "gap-1",
                                                                  })
                                                              ),
                                                          },
                                                      ],
                                                  },
                                              },
                                          ],
                                      },
                                      {
                                          layout: "row" as const,
                                          className:
                                              "justify-between w-full mt-4",
                                          span: { col: 2, row: 1 },
                                          columns: [
                                              {
                                                  name: "SectionHeader",
                                                  props: {
                                                      title: "Consumption Summary",
                                                      titleVariant:
                                                          "primary-dark",
                                                      titleWeight: "normal",
                                                      titleSize: "md",
                                                      titleAlign: "left",
                                                      layout: "horizontal" as const,
                                                      gap: "gap-4",
                                                      className: "w-full",
                                                  },
                                              },
                                          ],
                                      },
                                      // Consumption Summary Cards
                                      {
                                          layout: "row" as const,
                                          className: "justify-between w-full",
                                          span: { col: 2, row: 1 },
                                          columns: consumptionSummaryCards.map(
                                              (item) => ({
                                                  name: "Card",
                                                  props: {
                                                      title: item.title,
                                                      value: item.value,
                                                      subtitle1: item.subtitle1,
                                                      icon: item.icon,
                                                      width: 2,
                                                      height: 2,

                                                      bg: item.bg,
                                                      valueFontSize:
                                                          item.valueFontSize,
                                                      iconStyle: item.iconStyle,
                                                      className:
                                                          "bg-background-secondary border border-primary-border",
                                                      loading: loading,
                                                  },
                                              })
                                          ),
                                      },
                                  ]
                                : []),
                        ],
                    },
                },

                // Unit History Table Section
                {
                    layout: {
                        type: "grid" as const,
                        className: "",
                        columns: 1,
                    },
                    components: [
                        {
                            name: "Table",
                            props: {
                                data: meterReadingsData,
                                columns: meterReadingsColumns,
                                showHeader: true,
                                headerTitle: "Unit History",
                                showActions: false,
                                searchable: true,
                                pagination: true,
                                availableTimeRanges: [],
                                initialRowsPerPage: 3,
                                emptyMessage: "No unit history found",
                                loading: loading,
                            },
                        },
                    ],
                },
                // Transaction History Table Section
                {
                    layout: {
                        type: "grid" as const,
                        className: "",
                        columns: 1,
                    },
                    components: [
                        {
                            name: "Table",
                            props: {
                                data: paymentHistoryData,
                                columns: paymentHistoryColumns,
                                showHeader: true,
                                headerTitle: "Transaction History",
                                showActions: false,
                                searchable: true,
                                pagination: true,
                                availableTimeRanges: [],
                                initialRowsPerPage: 3,
                                emptyMessage: "No payment records found",
                                loading: loading,
                            },
                        },
                    ],
                },
                // Events Table Section
                {
                    layout: {
                        type: "grid" as const,
                        className: "pb-4",
                        columns: 1,
                    },
                    components: [
                        {
                            name: "Table",
                            props: {
                                data: alertsData,
                                columns: alertsColumns,
                                showHeader: true,
                                headerTitle: "Events",
                                showActions: false,
                                searchable: true,
                                pagination: true,
                                availableTimeRanges: [],
                                initialRowsPerPage: 3,
                                emptyMessage: "No alerts found",
                                loading: loading,
                            },
                        },
                    ],
                },
            ]}
        />
    );
};

export default UserDashboard;
