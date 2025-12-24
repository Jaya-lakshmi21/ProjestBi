import { lazy } from 'react';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
const Page = lazy(() => import('SuperAdmin/Page'));
// Define TableData type locally since we're using federated components
interface TableData {
  [key: string]: string | number | boolean | null | undefined;
}
import BACKEND_URL from '../config';

// Simple API functions for meters
const getMeters = async () => {
  const response = await fetch(`${BACKEND_URL}/meters`);
  return response.json();
};

const getMetersStats = async () => {
  const response = await fetch(`${BACKEND_URL}/meters/stats`);
  return response.json();
};

const MetersList: React.FC = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [mapping, setMapping] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Meter cards data - Empty initially, will show skeleton while loading
  const [meterCards, setMeterCards] = useState([
    {
      title: 'Total Meters',
      value: '0',
      icon: 'icons/meter.svg',
      subtitle1: '',
      subtitle2: '',
    },
    {
      title: 'Meter Makes',
      value: '0',
      icon: 'icons/meter-make.svg',
      subtitle1: '',
      subtitle2: '',
    },
    {
      title: 'Mapped Meters',
      value: '0',
      icon: 'icons/mapped-meter.svg',
      subtitle1: '',
      subtitle2: '',
    },
    {
      title: 'Connection Type',
      value: '0',
      icon: 'icons/connection-type.svg',
      subtitle1: '',
      subtitle2: '',
    },
  ]);

  // Table data
  const [tableData, setTableData] = useState<TableData[]>([]);

  // Fetch data from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch stats and meters data
        const [statsData, metersData] = await Promise.all([getMetersStats(), getMeters()]);

        // Update meter cards with stats data
        if (statsData.success) {
          const stats = statsData.data;

          // Get meter makes count from the makes array
          const meterMakesCount = stats.makes ? stats.makes.length : 0;

          // Get connection types from the object
          const connectionTypesValue = stats.connectionTypes
            ? Object.keys(stats.connectionTypes).join(', ')
            : 'Mixed';

          setMeterCards([
            {
              title: 'Total Meters',
              value: String(stats.totalMeters || 0),
              icon: '/icons/meter.svg',
              subtitle1: `${stats.totalMeters || 0} Total`,
              subtitle2: 'Meters Available',
            },
            {
              title: 'Meter Makes',
              value: String(meterMakesCount),
              icon: '/icons/meter-make.svg',
              subtitle1: 'Unique Makes',
              subtitle2: 'Available',
            },
            {
              title: 'Mapped Meters',
              value: String(stats.totalMeters || 0),
              icon: '/icons/mapped-meter.svg',
              subtitle1: 'All Meters',
              subtitle2: 'Mapped',
            },
            {
              title: 'Connection Type',
              value: connectionTypesValue,
              icon: '/icons/connection-type.svg',
              subtitle1: 'Connection Types',
              subtitle2: 'Available',
            },
          ]);
        }

        // Process table data
        if (metersData.success && metersData.data) {
          const processedData = metersData.data.map((meter: any, _index: number) => ({
            slNo: meter.sNo,
            meterSlNo: meter.meterSerialNumber,
            modemSlNo: meter.modemSerialNumber,
            meterType: meter.meterType,
            meterMake: meter.meterMake,
            consumerName: meter.consumerName,
            location: meter.location,
            installationDate: meter.installationDate
              ? new Date(meter.installationDate).toLocaleDateString()
              : '',
            status: meter.status || 'Active',
          }));

          setTableData(processedData);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        setError('Failed to fetch data. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  const tableColumns = [
    { key: 'slNo', label: 'Sl No' },
    { key: 'meterSlNo', label: 'Meter SI No' },
    { key: 'modemSlNo', label: 'Modem SI No' },
    { key: 'meterType', label: 'Meter Type' },
    { key: 'meterMake', label: 'Meter Make' },
    { key: 'consumerName', label: 'Consumer Name' },
    { key: 'location', label: 'Location' },
    { key: 'installationDate', label: 'Installation Date' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {},
      isActive: (value: string | number | boolean | null | undefined) =>
        String(value).toLowerCase() === 'active',
    },
  ];

  const tableActions = [
    {
      label: 'View',
      icon: 'icons/eye.svg',
      onClick: (row: TableData) => navigate(`/meter-details/${row.meterSlNo}`),
    },
  ];

  // Filter options
  const statusOptions = [
    { value: '', label: 'Filter By Status' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'In-Active' },
  ];
  const typeOptions = [
    { value: '', label: 'Filter By Meter Types' },
    { value: 'prepaid', label: 'Prepaid' },
    { value: 'postpaid', label: 'Postpaid' },
  ];
  const mappingOptions = [
    { value: '', label: 'Filter By Mapping' },
    { value: 'mapped', label: 'Mapped' },
    { value: 'unmapped', label: 'Unmapped' },
  ];

  const handleFilterChange = (e: { target: { name: string; value: string } }) => {
    const { name, value } = e.target;
    if (name === 'status') setStatus(value);
    if (name === 'type') setType(value);
    if (name === 'mapping') setMapping(value);
  };

  const handleRetry = () => {
    setError(null);
    window.location.reload();
  };

  const handleExportData = () => {
    import('xlsx').then((XLSX) => {
      const workbook = XLSX.utils.book_new();

      // 1. Meter Statistics Cards
      const meterStatsExportData = meterCards.map((card) => ({
        Metric: card.title,
        Value: card.value || '0',
        Subtitle1: card.subtitle1 || '',
        Subtitle2: card.subtitle2 || '',
      }));

      // 2. Meters Table Data
      const metersTableExportData = tableData.map((meter, index) => ({
        'S.No': meter.slNo || index + 1,
        'Meter Serial No': meter.meterSlNo || '0',
        'Modem Serial No': meter.modemSlNo || '0',
        'Meter Type': meter.meterType || 'N/A',
        'Meter Make': meter.meterMake || 'N/A',
        'Consumer Name': meter.consumerName || 'N/A',
        Location: meter.location || 'N/A',
        'Installation Date': meter.installationDate || '0',
        Status: meter.status || 'N/A',
      }));

      // Create sheets with auto-sizing
      const meterStatsSheet = XLSX.utils.json_to_sheet(meterStatsExportData);
      const metersTableSheet = XLSX.utils.json_to_sheet(metersTableExportData);

      // Auto-size columns for better readability
      const setAutoWidth = (worksheet: any) => {
        const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
        const colWidths: any[] = [];

        for (let C = range.s.c; C <= range.e.c; ++C) {
          let maxWidth = 10;
          for (let R = range.s.r; R <= range.e.r; ++R) {
            const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
            const cell = worksheet[cellAddress];
            if (cell && cell.v) {
              const cellLength = cell.v.toString().length;
              maxWidth = Math.max(maxWidth, cellLength);
            }
          }
          colWidths[C] = { wch: Math.min(maxWidth + 2, 50) }; // Max width 50
        }
        worksheet['!cols'] = colWidths;
      };

      // Apply auto-width to all sheets
      [meterStatsSheet, metersTableSheet].forEach((sheet) => setAutoWidth(sheet));

      // Append sheets to workbook
      XLSX.utils.book_append_sheet(workbook, meterStatsSheet, 'Meter Statistics');
      XLSX.utils.book_append_sheet(workbook, metersTableSheet, 'Meters List');

      const excelBuffer = XLSX.write(workbook, {
        bookType: 'xlsx',
        type: 'array',
      });

      const blob = new Blob([excelBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'meters-list.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    });
  };

  return (
    <Page
      sections={[
        // Error section
        ...(error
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
                      visibleErrors: [error],
                      onRetry: handleRetry,
                      showRetry: true,
                      maxVisibleErrors: 1,
                    },
                  },
                ],
              },
            ]
          : []),
        // Header section
        {
          layout: {
            type: 'row' as const,
          },
          components: [
            {
              name: 'PageHeader',
              props: {
                title: 'Meters List',
                onBackClick: () => window.history.back(),
                backButtonText: 'Back to Dashboard',
                buttonsLabel: 'Export',
                variant: 'primary',
                onClick: () => handleExportData(),
                showMenu: true,
                showDropdown: true,
                menuItems: [
                  { id: 'all', label: 'All Meters' },
                  { id: 'active', label: 'Active' },
                  { id: 'inactive', label: 'Inactive' },
                  { id: 'prepaid', label: 'Prepaid' },
                  { id: 'postpaid', label: 'Postpaid' },
                  { id: 'mapped', label: 'Mapped' },
                  { id: 'unmapped', label: 'Unmapped' },
                  { id: 'export', label: 'Export' },
                ],
                onMenuItemClick: (itemId: string) => {
                  console.log(`Filter by: ${itemId}`);
                  if (itemId === 'active' || itemId === 'inactive') {
                    setStatus(itemId);
                  } else if (itemId === 'prepaid' || itemId === 'postpaid') {
                    setType(itemId);
                  } else if (itemId === 'mapped' || itemId === 'unmapped') {
                    setMapping(itemId);
                  } else if (itemId === 'export') {
                    handleExportData();
                  } else if (itemId === 'all') {
                    setStatus('');
                    setType('');
                    setMapping('');
                  }
                },
              },
            },
          ],
        },
        // Overview Cards section
        {
          layout: {
            type: 'grid' as const,
            columns: 4,
            gap: 'gap-4',
          },
          components: meterCards.map((card) => ({
            name: 'Card',
            props: {
              title: card.title,
              value: card.value,
              icon: card.icon,
              subtitle1: card.subtitle1,
              subtitle2: card.subtitle2,
              bg: 'bg-stat-icon-gradient',
              loading: isLoading,
            },
          })),
        },
        // Filters section
        {
          layout: {
            type: 'grid' as const,
            columns: 3,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'Dropdown',
              props: {
                name: 'status',
                value: status,
                onChange: handleFilterChange,
                options: statusOptions,
                className: 'w-full',
              },
            },
            {
              name: 'Dropdown',
              props: {
                name: 'type',
                value: type,
                onChange: handleFilterChange,
                options: typeOptions,
                className: 'w-full',
              },
            },
            {
              name: 'Dropdown',
              props: {
                name: 'mapping',
                value: mapping,
                onChange: handleFilterChange,
                options: mappingOptions,
                className: 'w-full',
              },
            },
          ],
        },
        // Table section
        {
          layout: {
            type: 'column' as const,
            className: 'w-full',
          },
          components: [
            {
              name: 'Table',
              props: {
                data: tableData,
                columns: tableColumns,
                actions: tableActions,
                showActions: true,
                searchable: true,
                pagination: true,
                initialRowsPerPage: 10,
                emptyMessage: 'No data available',
                className: 'w-full',
                loading: isLoading,
              },
            },
          ],
        },
      ]}
    />
  );
};

export default MetersList;
