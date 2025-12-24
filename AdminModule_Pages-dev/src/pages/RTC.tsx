import React, { lazy, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BACKEND_URL from "../config";

const PageC = lazy(() => import("SuperAdmin/Page"));

const RTC: React.FC = () => {
    const navigate = useNavigate();
    const [tableData, setTableData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);
    const [limit, setLimit] = useState(10);

    useEffect(() => {
        const fetchLatestReadings = async () => {
            setLoading(true);
            try {
                const url = `${BACKEND_URL}/meters/latest-readings?page=${currentPage}&limit=${limit}`;
                const response = await fetch(url, { credentials: "include" });

                if (!response.ok) return;

                const data = await response.json();

                if (data.success && data.data) {
                    setTableData(data.data || []);
                    setTotalPages(data.pagination?.totalPages || 1);
                    setTotalRecords(data.pagination?.totalRecords || 0);
                }
            } catch (error) {
                console.error("Error fetching latest readings:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchLatestReadings();
    }, [currentPage, limit]);

    const handlePageChange = (page: number, newLimit: number) => {
        setCurrentPage(page);
        setLimit(newLimit);
    };

    const meterReadingsColumns = [
        {
            key: "sNo",
            label: "S.No",
            align: "center" as const,
            spacing: "px-2",
        },
        { key: "meterNumber", label: "Meter Number", spacing: "px-2" },
        { key: "consumerName", label: "Consumer Name", spacing: "px-2" },
        {
            key: "voltages",
            label: "Voltages (R/Y/B)",
            render: (value: any) => {
                if (!value) return "N/A";
                const vR = value.voltageR?.toFixed(2) || "0";
                const vY = value.voltageY?.toFixed(2) || "0";
                const vB = value.voltageB?.toFixed(2) || "0";
                return `${vR} / ${vY} / ${vB} V`;
            },
        },
        {
            key: "currents",
            label: "Currents (R/Y/B)",
            render: (value: any) => {
                if (!value) return "N/A";
                const cR = value.currentR?.toFixed(2) || "0";
                const cY = value.currentY?.toFixed(2) || "0";
                const cB = value.currentB?.toFixed(2) || "0";
                return `${cR} / ${cY} / ${cB} A`;
            },
        },
        {
            key: "power",
            label: "Power (kW/kVA)",
            render: (value: any) => {
                if (!value) return "N/A";
                const kw = value.kW?.toFixed(2) || "0";
                const kva = value.kVA?.toFixed(2) || "0";
                return `${kw} / ${kva}`;
            },
        },
        {
            key: "meterDateTime",
            label: "Meter DateTime",
            spacing: "px-2",
            autoDateTimeFormat: true,
        },
        {
            key: "lastCommunicationDate",
            label: "Last Communication",
            spacing: "px-2",
        },
        {
            key: "rtcDrift",
            label: "RTC Drift",
            render: (value: any) => {
                if (!value) return "N/A";
                const status = value.status || "Unknown";
                const timeDiff = value.timeDiff || "0";

                const statusColors: { [key: string]: string } = {
                    OK: "bg-positive-light text-positive",
                    WARNING: "bg-warning-light text-warning",
                    CRITICAL: "bg-danger-light text-danger",
                };

                return (
                    <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                            statusColors[status] || "bg-gray-100 text-gray-700"
                        }`}
                    >
                        {status} ({timeDiff})
                    </span>
                );
            },
        },
    ];

    return (
        <PageC
            sections={[
                {
                    layout: {
                        type: "column",
                        gap: "gap-6",
                        className: "",
                        rows: [
                            {
                                layout: "row",
                                columns: [
                                    {
                                        name: "PageHeader",
                                        props: {
                                            title: "RTC Meter Readings",
                                            onBackClick: () =>
                                                navigate("/dashboard"),
                                            backButtonText: "Back to Dashboard",
                                            showMenu: false,
                                            showDropdown: false,
                                        },
                                    },
                                ],
                            },
                            {
                                layout: "row",
                                columns: [
                                    {
                                        name: "Table",
                                        props: {
                                            data: tableData,
                                            columns: meterReadingsColumns,
                                            loading: loading,
                                            searchable: true,
                                            sortable: true,
                                            pagination: true,
                                            showActions: false,
                                            headerTitle:
                                                "Latest Meter Readings",
                                            dateRange: "",
                                            text: "Latest Meter Readings Table",
                                            className: "w-full",
                                            emptyMessage:
                                                "No meter readings available",
                                            serverPagination: {
                                                currentPage: currentPage,
                                                totalPages: totalPages,
                                                totalCount: totalRecords,
                                                limit: limit,
                                                hasNextPage:
                                                    currentPage < totalPages,
                                                hasPrevPage: currentPage > 1,
                                            },
                                            onPageChange: handlePageChange,
                                            initialRowsPerPage: 10,
                                            rowsPerPageOptions: [
                                                10, 25, 50, 100,
                                            ],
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

export default RTC;
