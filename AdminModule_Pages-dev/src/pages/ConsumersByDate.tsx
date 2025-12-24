import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Page from 'SuperAdmin/Page';
import BACKEND_URL from '../config';

interface ConsumerData {
  id: string;
  consumerNumber: string;
  name: string;
  consumption: number;
  address: string;
  status: string;
  meterNumber: string;
}

const ConsumersByDate: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const date = searchParams.get('date') || '';
  const timeRange = searchParams.get('timeRange') || 'Daily';
  const seriesName = searchParams.get('seriesName') || 'Consumption';
  const consumptionValue = searchParams.get('consumptionValue') || '';

  const [consumers, setConsumers] = useState<ConsumerData[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch consumers data for the specific date
  useEffect(() => {
    const fetchConsumersByDate = async () => {
      setLoading(true);

      try {
        const response = await fetch(
          `${BACKEND_URL}/consumers/by-date?date=${date}&timeRange=${timeRange}&seriesName=${seriesName}&consumptionValue=${consumptionValue}`
        );

        if (!response.ok) {
          throw new Error('Failed to fetch consumers data');
        }

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.message || 'Failed to fetch consumers data');
        }

        setConsumers(Array.isArray(result.data) ? result.data : []);
      } catch (err: any) {
        console.error('Error fetching consumers by date:', err);
        // Set dummy data for demonstration
        setConsumers([
          {
            id: '1',
            consumerNumber: 'CON001',
            name: 'John Doe',
            consumption: 45.2,
            address: '123 Main St, City',
            status: 'Active',
            meterNumber: 'MTR001',
          },
          {
            id: '2',
            consumerNumber: 'CON002',
            name: 'Jane Smith',
            consumption: 38.7,
            address: '456 Oak Ave, City',
            status: 'Active',
            meterNumber: 'MTR002',
          },
          {
            id: '3',
            consumerNumber: 'CON003',
            name: 'Bob Johnson',
            consumption: 52.1,
            address: '789 Pine Rd, City',
            status: 'Active',
            meterNumber: 'MTR003',
          },
        ]);
      } finally {
        setLoading(false);
      }
    };

    if (date) {
      fetchConsumersByDate();
    }
  }, [date, timeRange, seriesName, consumptionValue]);

  // Use consumers directly since Table component will handle search
  const filteredConsumers = consumers || [];

  const handleConsumerClick = (consumer: ConsumerData) => {
    navigate(`/consumers/${consumer.consumerNumber}`);
  };

  const handleBackClick = () => {
    navigate(-1);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'Unknown Date';
    try {
      // Handle MM-YYYY format (e.g., "08-2025")
      if (dateStr.includes('-') && dateStr.split('-').length === 2) {
        const [month, year] = dateStr.split('-');
        const date = new Date(parseInt(year), parseInt(month) - 1, 1);
        return date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
        });
      }
      // Handle other date formats
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) {
        return dateStr; // Return original string if invalid
      }
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Page
      sections={[
        // Header Section
        {
          layout: {
            type: 'column' as const,
            gap: 'gap-4',
            rows: [
              {
                layout: 'column' as const,
                columns: [
                  {
                    name: 'PageHeader',
                    props: {
                      title: `Consumers - ${formatDate(date)}${
                        consumptionValue ? ` (${consumptionValue} kWh)` : ''
                      }`,
                      onBackClick: handleBackClick,
                      backButtonText: 'Back to Dashboard',
                    },
                  },
                ],
              },
            ],
          },
        },
        // Consumers Table Section
        {
          layout: {
            type: 'column' as const,
            gap: 'gap-4',
            rows: [
              {
                layout: 'column' as const,
                columns: [
                  {
                    name: 'Table',
                    props: {
                      data: loading ? [] : filteredConsumers,
                      columns: [
                        {
                          key: 'name',
                          label: 'Name',
                          sortable: true,
                        },
                        {
                          key: 'consumption',
                          label: `Consumption (kWh)`,
                          sortable: true,
                          render: (value: number) => value.toFixed(2),
                        },
                        {
                          key: 'kvahConsumption',
                          label: 'Consumption (KVAh)',
                          sortable: true,
                          render: (value: number) => (value ? value.toFixed(2) : 'N/A'),
                        },
                        {
                          key: 'meterNumber',
                          label: 'Meter Number',
                          sortable: true,
                        },
                        {
                          key: 'lastCommunicationDate',
                          label: 'Last Communication Date',
                          sortable: true,
                        },
                      ],
                      loading: loading,
                      searchable: true,
                      sortable: true,
                      pagination: true,
                      showHeader: true,
                      showActions: false,
                      onRowClick: handleConsumerClick,
                      text: 'Consumers List',
                      emptyMessage: 'No consumers found for this date',
                      className: 'w-full',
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

export default ConsumersByDate;
