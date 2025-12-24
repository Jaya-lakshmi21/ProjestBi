import React, { useState, useEffect, useCallback } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Visitors: React.FC = () => {
  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [visitorStats, setVisitorStats] = useState<any>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [visitorTableDataState, setVisitorTableDataState] = useState<any[]>([]);
  const [isTableLoading, setIsTableLoading] = useState(true);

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
    setIsStatsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/visitors/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setVisitorStats(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Visitor Stats:', err);
      setVisitorStats(null);
    } finally {
      setIsStatsLoading(false);
    }
  };

  // Enhanced retry function for Table Data API
  const retryTableDataAPI = async () => {
    setIsTableLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/visitors`);

      if (!res.ok) {
        throw new Error(`Table Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Table Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data && Array.isArray(data.data)) {
        setVisitorTableDataState(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Visitor Table Data:', err);
      setVisitorTableDataState([]);
    } finally {
      setIsTableLoading(false);
    }
  };

  // Fetch Visitor Stats
  useEffect(() => {
    const fetchVisitorStats = async () => {
      setIsStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/visitors/stats`);
        if (!response.ok) throw new Error('Failed to fetch visitor stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch visitor stats');

        if (result.data) {
          setVisitorStats(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch visitor stats');
        setVisitorStats(null);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Visitor Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Visitor Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsStatsLoading(false);
      }
    };

    fetchVisitorStats();
  }, []);

  // Fetch Visitor Table Data
  useEffect(() => {
    const fetchVisitorTableData = async () => {
      setIsTableLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/visitors`);
        if (!response.ok) throw new Error('Failed to fetch visitor table data');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch visitor table data');

        if (result.data && Array.isArray(result.data)) {
          setVisitorTableDataState(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch visitor table data');
        setVisitorTableDataState([]);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'table-data')) {
            return [
              ...prev,
              {
                id: 'table-data',
                name: 'Visitor Table Data',
                retryFunction: retryTableDataAPI,
                errorMessage: 'Failed to load Visitor Table Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTableLoading(false);
      }
    };

    fetchVisitorTableData();
  }, []);

  // Initialize with fallback data if state is empty and not loading
  useEffect(() => {
    if (visitorTableDataState.length === 0 && !isTableLoading) {
      setVisitorTableDataState(visitorData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTableLoading]);

  const visitorColumns = [
    { key: 'name', label: 'Visitor Name' },
    { key: 'purpose', label: 'Purpose' },
    { key: 'block', label: 'Block' },
    { key: 'flat', label: 'Flat' },
    { key: 'checkIn', label: 'Check-In Time' },
    { key: 'checkOut', label: 'Check-Out Time' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-success',
        inactiveColor: 'bg-danger',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Checked In',
    },
  ];

  const visitorData = [
      {
        name: 'Rahul Sharma',
        purpose: 'Delivery',
        block: 'Block A',
        flat: 'A-102',
        checkIn: '10:05 AM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Neha Kapoor',
        purpose: 'Guest',
        block: 'Block B',
        flat: 'B-210',
        checkIn: '09:20 AM',
        checkOut: '11:10 AM',
        status: 'Checked Out',
      },
      {
        name: 'Sameer Khan',
        purpose: 'Maintenance',
        block: 'Block C',
        flat: 'C-305',
        checkIn: '08:45 AM',
        checkOut: '10:30 AM',
        status: 'Checked Out',
      },
      {
        name: 'Amit Patel',
        purpose: 'Guest',
        block: 'Block A',
        flat: 'A-201',
        checkIn: '11:15 AM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Priya Mehta',
        purpose: 'Delivery',
        block: 'Block A',
        flat: 'A-301',
        checkIn: '09:30 AM',
        checkOut: '09:45 AM',
        status: 'Checked Out',
      },
      {
        name: 'Vikram Singh',
        purpose: 'Service',
        block: 'Block B',
        flat: 'B-101',
        checkIn: '08:00 AM',
        checkOut: '10:00 AM',
        status: 'Checked Out',
      },
      {
        name: 'Kavita Desai',
        purpose: 'Guest',
        block: 'Block B',
        flat: 'B-301',
        checkIn: '02:20 PM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Arjun Reddy',
        purpose: 'Maintenance',
        block: 'Block C',
        flat: 'C-101',
        checkIn: '07:30 AM',
        checkOut: '09:15 AM',
        status: 'Checked Out',
      },
      {
        name: 'Rahul Iyer',
        purpose: 'Delivery',
        block: 'Block C',
        flat: 'C-201',
        checkIn: '12:10 PM',
        checkOut: '12:25 PM',
        status: 'Checked Out',
      },
      {
        name: 'Anjali Nair',
        purpose: 'Guest',
        block: 'Block D',
        flat: 'D-101',
        checkIn: '03:45 PM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Mohit Agarwal',
        purpose: 'Service',
        block: 'Block D',
        flat: 'D-202',
        checkIn: '10:40 AM',
        checkOut: '12:20 PM',
        status: 'Checked Out',
      },
      {
        name: 'Divya Joshi',
        purpose: 'Delivery',
        block: 'Block D',
        flat: 'D-303',
        checkIn: '01:15 PM',
        checkOut: '01:30 PM',
        status: 'Checked Out',
      },
      {
        name: 'Siddharth Malhotra',
        purpose: 'Guest',
        block: 'Block E',
        flat: 'E-101',
        checkIn: '04:00 PM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Meera Chawla',
        purpose: 'Maintenance',
        block: 'Block E',
        flat: 'E-205',
        checkIn: '08:20 AM',
        checkOut: '10:50 AM',
        status: 'Checked Out',
      },
      {
        name: 'Varun Kapoor',
        purpose: 'Guest',
        block: 'Block F',
        flat: 'F-101',
        checkIn: '05:30 PM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Neha Gupta',
        purpose: 'Delivery',
        block: 'Block F',
        flat: 'F-208',
        checkIn: '11:50 AM',
        checkOut: '12:05 PM',
        status: 'Checked Out',
      },
      {
        name: 'Rajesh Kumar',
        purpose: 'Service',
        block: 'Block F',
        flat: 'F-309',
        checkIn: '09:00 AM',
        checkOut: '11:30 AM',
        status: 'Checked Out',
      },
      {
        name: 'Sunita Verma',
        purpose: 'Guest',
        block: 'Block G',
        flat: 'G-101',
        checkIn: '06:15 PM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Amit Tiwari',
        purpose: 'Maintenance',
        block: 'Block G',
        flat: 'G-211',
        checkIn: '07:45 AM',
        checkOut: '09:30 AM',
        status: 'Checked Out',
      },
      {
        name: 'Pooja Shah',
        purpose: 'Delivery',
        block: 'Block H',
        flat: 'H-101',
        checkIn: '02:40 PM',
        checkOut: '02:55 PM',
        status: 'Checked Out',
      },
      {
        name: 'Nikhil Bhatia',
        purpose: 'Guest',
        block: 'Block H',
        flat: 'H-213',
        checkIn: '07:00 PM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Shreya Menon',
        purpose: 'Service',
        block: 'Block I',
        flat: 'I-101',
        checkIn: '10:20 AM',
        checkOut: '01:00 PM',
        status: 'Checked Out',
      },
      {
        name: 'Karan Oberoi',
        purpose: 'Guest',
        block: 'Block I',
        flat: 'I-215',
        checkIn: '08:00 PM',
        checkOut: '—',
        status: 'Checked In',
      },
      {
        name: 'Riya Banerjee',
        purpose: 'Delivery',
        block: 'Block J',
        flat: 'J-101',
        checkIn: '03:20 PM',
        checkOut: '03:35 PM',
        status: 'Checked Out',
      },
      {
        name: 'Deepak Mishra',
        purpose: 'Maintenance',
        block: 'Block J',
        flat: 'J-217',
        checkIn: '08:30 AM',
        checkOut: '10:15 AM',
        status: 'Checked Out',
      },
    ];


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
                      title: 'Visitors',
                      backButtonText: 'Back to Dashboard',
                      onBackClick: () => window.history.back(),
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
          components: [
            {
              name: 'Card',
              props: {
                title: 'Total Visitors',
                value: visitorStats?.totalVisitors?.toString() || '0',
                icon: 'icons/user.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Active Now',
                value: visitorStats?.activeNow?.toString() || '0',
                icon: 'icons/dashboard.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Checked In',
                value: visitorStats?.checkedIn?.toString() || '0',
                icon: 'icons/Asset_managment.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Checked Out',
                value: visitorStats?.checkedOut?.toString() || '0',
                icon: 'icons/alert-triggered.svg',
                loading: isStatsLoading,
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
              name: 'Table',
              props: {
                data: visitorTableDataState.length > 0 ? visitorTableDataState : visitorData,
                isLoading: isTableLoading,
                columns: visitorColumns,
                headerTitle: 'Visitor Log',
                showHeader: false,
                pagination: true,
                searchable: true,
                showDownload: true,
                downloadFileName: 'visitors',
                selectable: true,
                initialRowsPerPage: 5,
              },
            },
          ],
        },
      ]}
    />
  );
};

export default Visitors;
