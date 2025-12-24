import React, { useCallback, useState, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Residents: React.FC = () => {
  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [residentStats, setResidentStats] = useState<any>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [residentTableDataState, setResidentTableDataState] = useState<any[]>([]);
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
      const res = await fetch(`${BACKEND_URL}/residents/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setResidentStats(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Resident Stats:', err);
      setResidentStats(null);
    } finally {
      setIsStatsLoading(false);
    }
  };

  // Enhanced retry function for Table Data API
  const retryTableDataAPI = async () => {
    setIsTableLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/residents`);

      if (!res.ok) {
        throw new Error(`Table Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Table Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data && Array.isArray(data.data)) {
        setResidentTableDataState(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Resident Table Data:', err);
      setResidentTableDataState([]);
    } finally {
      setIsTableLoading(false);
    }
  };

  // Fetch Resident Stats
  useEffect(() => {
    const fetchResidentStats = async () => {
      setIsStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/residents/stats`);
        if (!response.ok) throw new Error('Failed to fetch resident stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch resident stats');

        if (result.data) {
          setResidentStats(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch resident stats');
        setResidentStats(null);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Resident Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Resident Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsStatsLoading(false);
      }
    };

    fetchResidentStats();
  }, []);

  // Fetch Resident Table Data
  useEffect(() => {
    const fetchResidentTableData = async () => {
      setIsTableLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/residents`);
        if (!response.ok) throw new Error('Failed to fetch resident table data');
        const result = await response.json();
        if (!result.success)
          throw new Error(result.message || 'Failed to fetch resident table data');

        if (result.data && Array.isArray(result.data)) {
          setResidentTableDataState(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch resident table data');
        setResidentTableDataState([]);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'table-data')) {
            return [
              ...prev,
              {
                id: 'table-data',
                name: 'Resident Table Data',
                retryFunction: retryTableDataAPI,
                errorMessage: 'Failed to load Resident Table Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTableLoading(false);
      }
    };

    fetchResidentTableData();
  }, []);

  const handleAddResident = useCallback(() => {
    setIsAddModalOpen(true);
  }, []);

  const handleAddResidentSubmit = useCallback((formData: Record<string, unknown>) => {
    console.log('Add resident payload', formData);
    setIsAddModalOpen(false);
  }, []);

  const residentTableColumns = [
    { key: 'name', label: 'Name' },
    { key: 'block', label: 'Block' },
    { key: 'flat', label: 'Flat' },
    { key: 'contact', label: 'Contact' },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role' },
    { key: 'subRole', label: 'Sub-Role' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-success',
        inactiveColor: 'bg-danger',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
    },
  ];

  const residentTableData = [
    {
      name: 'Aditi Sharma',
      block: 'Block A',
      flat: 'A-101',
      contact: '+91 98765 43210',
      email: 'aditi.sharma@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Rohan Patel',
      block: 'Block B',
      flat: 'B-208',
      contact: '+91 91234 56780',
      email: 'rohan.patel@example.com',
      role: 'Tenant',
      subRole: 'Family',
      status: 'In Progress',
    },
    {
      name: 'Saanvi Rao',
      block: 'Block C',
      flat: 'C-503',
      contact: '+91 99870 11223',
      email: 'saanvi.rao@example.com',
      role: 'Owner',
      subRole: 'Secondary',
      status: 'Inactive',
    },
    {
      name: 'Vikram Singh',
      block: 'Block A',
      flat: 'A-201',
      contact: '+91 98765 12340',
      email: 'vikram.singh@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Priya Mehta',
      block: 'Block A',
      flat: 'A-301',
      contact: '+91 91234 56789',
      email: 'priya.mehta@example.com',
      role: 'Tenant',
      subRole: 'Single',
      status: 'Active',
    },
    {
      name: 'Arjun Reddy',
      block: 'Block B',
      flat: 'B-101',
      contact: '+91 99876 54321',
      email: 'arjun.reddy@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Kavita Desai',
      block: 'Block B',
      flat: 'B-301',
      contact: '+91 98760 11223',
      email: 'kavita.desai@example.com',
      role: 'Owner',
      subRole: 'Secondary',
      status: 'Inactive',
    },
    {
      name: 'Rahul Iyer',
      block: 'Block C',
      flat: 'C-101',
      contact: '+91 91230 44556',
      email: 'rahul.iyer@example.com',
      role: 'Tenant',
      subRole: 'Family',
      status: 'In Progress',
    },
    {
      name: 'Anjali Nair',
      block: 'Block C',
      flat: 'C-201',
      contact: '+91 99870 22334',
      email: 'anjali.nair@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Mohit Agarwal',
      block: 'Block D',
      flat: 'D-101',
      contact: '+91 98765 33445',
      email: 'mohit.agarwal@example.com',
      role: 'Tenant',
      subRole: 'Single',
      status: 'Active',
    },
    {
      name: 'Divya Joshi',
      block: 'Block D',
      flat: 'D-202',
      contact: '+91 91234 77889',
      email: 'divya.joshi@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Siddharth Malhotra',
      block: 'Block D',
      flat: 'D-303',
      contact: '+91 99876 99001',
      email: 'siddharth.malhotra@example.com',
      role: 'Owner',
      subRole: 'Secondary',
      status: 'Inactive',
    },
    {
      name: 'Meera Chawla',
      block: 'Block E',
      flat: 'E-101',
      contact: '+91 98760 22334',
      email: 'meera.chawla@example.com',
      role: 'Tenant',
      subRole: 'Family',
      status: 'Active',
    },
    {
      name: 'Varun Kapoor',
      block: 'Block E',
      flat: 'E-205',
      contact: '+91 91230 55667',
      email: 'varun.kapoor@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Neha Gupta',
      block: 'Block F',
      flat: 'F-101',
      contact: '+91 99870 33445',
      email: 'neha.gupta@example.com',
      role: 'Tenant',
      subRole: 'Single',
      status: 'In Progress',
    },
    {
      name: 'Rajesh Kumar',
      block: 'Block F',
      flat: 'F-208',
      contact: '+91 98765 44556',
      email: 'rajesh.kumar@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Sunita Verma',
      block: 'Block F',
      flat: 'F-309',
      contact: '+91 91234 66778',
      email: 'sunita.verma@example.com',
      role: 'Owner',
      subRole: 'Secondary',
      status: 'Inactive',
    },
    {
      name: 'Amit Tiwari',
      block: 'Block G',
      flat: 'G-101',
      contact: '+91 99876 11223',
      email: 'amit.tiwari@example.com',
      role: 'Tenant',
      subRole: 'Family',
      status: 'Active',
    },
    {
      name: 'Pooja Shah',
      block: 'Block G',
      flat: 'G-211',
      contact: '+91 98760 33445',
      email: 'pooja.shah@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Nikhil Bhatia',
      block: 'Block H',
      flat: 'H-101',
      contact: '+91 91230 77889',
      email: 'nikhil.bhatia@example.com',
      role: 'Tenant',
      subRole: 'Single',
      status: 'In Progress',
    },
    {
      name: 'Shreya Menon',
      block: 'Block H',
      flat: 'H-213',
      contact: '+91 99870 44556',
      email: 'shreya.menon@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Karan Oberoi',
      block: 'Block I',
      flat: 'I-101',
      contact: '+91 98765 55667',
      email: 'karan.oberoi@example.com',
      role: 'Owner',
      subRole: 'Secondary',
      status: 'Inactive',
    },
    {
      name: 'Riya Banerjee',
      block: 'Block I',
      flat: 'I-215',
      contact: '+91 91234 88990',
      email: 'riya.banerjee@example.com',
      role: 'Tenant',
      subRole: 'Family',
      status: 'Active',
    },
    {
      name: 'Deepak Mishra',
      block: 'Block J',
      flat: 'J-101',
      contact: '+91 99876 22334',
      email: 'deepak.mishra@example.com',
      role: 'Owner',
      subRole: 'Primary',
      status: 'Active',
    },
    {
      name: 'Sneha Rao',
      block: 'Block J',
      flat: 'J-217',
      contact: '+91 98760 55667',
      email: 'sneha.rao@example.com',
      role: 'Tenant',
      subRole: 'Single',
      status: 'Active',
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
                      title: 'Residents',
                      backButtonText: 'Back to Dashboard',
                      onBackClick: () => window.history.back(),
                      buttonsLabel: 'Add Resident',
                      variant: 'primary',
                      onClick: handleAddResident,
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
            columns: 1,
          },
          components: [
            {
              name: 'Modal',
              props: {
                isOpen: isAddModalOpen,
                onClose: () => setIsAddModalOpen(false),
                title: 'Add Resident',
                size: '5xl',
                onSave: handleAddResidentSubmit,
                saveButtonLabel: 'Add Resident',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocks: [
                  {
                    type: 'form',
                    key: 'resident-details-form',
                    formId: 'add-resident-details-form',
                    className: 'mb-4',
                    fields: [
                      {
                        type: 'text' as const,
                        label: 'First Name',
                        name: 'firstName',
                        placeholder: 'Enter first name',
                        required: true,
                      },
                      {
                        type: 'text' as const,
                        label: 'Last Name',
                        name: 'lastName',
                        placeholder: 'Enter last name',
                        required: true,
                      },
                      {
                        type: 'dropdown' as const,
                        label: 'Sub-Role',
                        name: 'subRole',
                        placeholder: 'Select sub-role',
                        searchable: false,
                        options: [
                          { label: 'Primary', value: 'Primary' },
                          { label: 'Secondary', value: 'Secondary' },
                          { label: 'Single', value: 'Single' },
                          { label: 'Family', value: 'Family' },
                        ],
                        required: true,
                      },
                    ],
                    gridLayout: {
                      gridRows: 4,
                      gridColumns: 3,
                      gap: 'gap-4',
                      className: 'mb-4 ',
                    },
                  },
                  {
                    type: 'form',
                    key: 'resident-details-form',
                    formId: 'add-resident-details-form',
                    className: 'mb-4',
                    fields: [
                      {
                        type: 'email' as const,
                        label: 'Email Address',
                        name: 'email',
                        placeholder: 'name@example.com',
                        required: true,
                        colSpan: 2,
                      },
                      {
                        type: 'text' as const,
                        label: 'Mobile Number',
                        name: 'mobileNumber',
                        placeholder: '+91 00000 00000',
                        required: true,
                        colSpan: 2,
                      },
                    ],
                    gridLayout: {
                      gridRows: 4,
                      gridColumns: 4,
                      gap: 'gap-4',
                      className: 'mb-4 border-b-2 border-border pb-4 ',
                    },
                  },

                  {
                    type: 'pageC',
                    key: 'flat-assignment-header',
                    sections: [
                      {
                        layout: {
                          type: 'grid',
                          columns: 1,
                          className: 'mb-2',
                        },
                        components: [
                          {
                            name: 'PageHeader',
                            props: {
                              title: 'Flat Assignment',
                            },
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: 'form',
                    key: 'flat-assignment-form',
                    formId: 'add-resident-flat-form',
                    fields: [
                      {
                        type: 'dropdown' as const,
                        label: 'Block',
                        name: 'block',
                        placeholder: 'Select block',
                        searchable: false,
                        options: [
                          { label: 'Block A', value: 'A' },
                          { label: 'Block B', value: 'B' },
                          { label: 'Block C', value: 'C' },
                          { label: 'Block D', value: 'D' },
                        ],
                        required: true,
                      },
                      {
                        type: 'dropdown' as const,
                        label: 'Flat Number',
                        name: 'flatNumber',
                        placeholder: 'Select flat',
                        searchable: false,
                        options: [
                          { label: '101', value: '101' },
                          { label: '102', value: '102' },
                          { label: '201', value: '201' },
                          { label: '202', value: '202' },
                        ],
                        required: true,
                      },
                    ],
                    gridLayout: {
                      gridRows: 3,
                      gridColumns: 2,
                      gap: 'gap-4',
                    },
                  },
                ],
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
                title: 'Total Residents',
                value: residentStats?.totalResidents?.toString() || '0',
                icon: 'icons/user.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Active Status',
                value: residentStats?.activeResidents?.toString() || '0',
                icon: 'icons/Asset_managment.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Owners',
                value: residentStats?.owners?.toString() || '0',
                icon: 'icons/dashboard.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Tenants',
                value: residentStats?.tenants?.toString() || '0',
                icon: 'icons/customer-service.svg',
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
                data:
                  residentTableDataState.length > 0 ? residentTableDataState : residentTableData,
                isLoading: isTableLoading,
                columns: residentTableColumns,
                headerTitle: 'Residents Directory',
                searchContainerClassName:
                  'p-4 bg-background-secondary dark:bg-primary-dark-light rounded-3xl',
                showFilterDropdowns: true,
                customFilterOptions: [
                  {
                    key: 'block',
                    label: 'Block',
                    searchable: false,
                    options: [
                      { label: 'Block A', value: 'Block A' },
                      { label: 'Block B', value: 'Block B' },
                      { label: 'Block C', value: 'Block C' },
                      { label: 'Block D', value: 'Block D' },
                    ],
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    searchable: false,
                    options: [
                      { label: 'Active', value: 'Active' },
                      { label: 'Inactive', value: 'Inactive' },
                    ],
                  },
                ],
                showHeader: false,
                pagination: true,
                searchable: true,
                showDownload: true,
                downloadFileName: 'residents',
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

export default Residents;
