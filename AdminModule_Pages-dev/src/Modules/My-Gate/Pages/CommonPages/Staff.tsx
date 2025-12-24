import React, { useCallback, useState, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Staff: React.FC = () => {
  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [fetchedStaffData, setFetchedStaffData] = useState<any[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(true);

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

  // Enhanced retry function for Staff Data API
  const retryStaffDataAPI = async () => {
    setIsDataLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/staff`);

      if (!res.ok) {
        throw new Error(`Staff Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Staff Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setFetchedStaffData(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'staff-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Staff Data:', err);
      setFetchedStaffData([]);
      // Keep the error in failedApis for retry
    } finally {
      setIsDataLoading(false);
    }
  };

  // Fetch Staff Data
  useEffect(() => {
    const fetchStaffData = async () => {
      setIsDataLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/staff`);
        if (!response.ok) throw new Error('Failed to fetch staff data');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch staff data');

        if (result.data && Array.isArray(result.data)) {
          setFetchedStaffData(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'staff-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch staff data');
        setFetchedStaffData([]);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'staff-data')) {
            return [
              ...prev,
              {
                id: 'staff-data',
                name: 'Staff Data',
                retryFunction: retryStaffDataAPI,
                errorMessage: 'Failed to load Staff Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsDataLoading(false);
      }
    };

    fetchStaffData();
  }, []);

  const handleAddStaff = useCallback(() => {
    setIsAddStaffModalOpen(true);
  }, []);

  const handleAddStaffSubmit = useCallback((formData: Record<string, unknown>) => {
    console.log('Add staff payload', formData);
    setIsAddStaffModalOpen(false);
  }, []);

  const staffColumns = [
    { key: 'name', label: 'Staff Name' },
    { key: 'role', label: 'Role' },
    { key: 'contact', label: 'Contact' },
    { key: 'assignment', label: 'Assignment' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-success',
        inactiveColor: 'bg-danger',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'On Duty',
    },
  ];

  const staffData = [
      {
        name: 'Suresh N',
        role: 'Security',
        contact: '+91 98765 12345',
        assignment: 'Society Level',
        status: 'On Duty',
      },
      {
        name: 'Leela K',
        role: 'Housekeeping',
        contact: '+91 98760 44551',
        assignment: 'Tower Level - Tower A',
        status: 'Off Duty',
      },
      {
        name: 'Ravi P',
        role: 'Maintenance',
        contact: '+91 99888 77665',
        assignment: 'Block Level - Block B',
        status: 'On Duty',
      },
      {
        name: 'Mohan R',
        role: 'Security',
        contact: '+91 98765 22334',
        assignment: 'Society Level',
        status: 'On Duty',
      },
      {
        name: 'Kamala S',
        role: 'Housekeeping',
        contact: '+91 91234 55667',
        assignment: 'Tower Level - Tower B',
        status: 'On Duty',
      },
      {
        name: 'Rajesh T',
        role: 'Maintenance',
        contact: '+91 99876 11223',
        assignment: 'Block Level - Block C',
        status: 'On Duty',
      },
      {
        name: 'Lakshmi M',
        role: 'Housekeeping',
        contact: '+91 98760 33445',
        assignment: 'Society Level',
        status: 'On Duty',
      },
      {
        name: 'Kumar V',
        role: 'Security',
        contact: '+91 91230 44556',
        assignment: 'Tower Level - Tower C',
        status: 'On Duty',
      },
      {
        name: 'Geetha P',
        role: 'Housekeeping',
        contact: '+91 99870 22334',
        assignment: 'Block Level - Block A',
        status: 'Off Duty',
      },
      {
        name: 'Venkatesh K',
        role: 'Maintenance',
        contact: '+91 98765 44556',
        assignment: 'Society Level',
        status: 'On Duty',
      },
      {
        name: 'Padma R',
        role: 'Housekeeping',
        contact: '+91 91234 66778',
        assignment: 'Tower Level - Tower D',
        status: 'Off Duty',
      },
      {
        name: 'Srinivas N',
        role: 'Security',
        contact: '+91 99876 33445',
        assignment: 'Block Level - Block D',
        status: 'On Duty',
      },
      {
        name: 'Radha K',
        role: 'Housekeeping',
        contact: '+91 98760 55667',
        assignment: 'Society Level',
        status: 'Off Duty',
      },
      {
        name: 'Gopal M',
        role: 'Maintenance',
        contact: '+91 91230 77889',
        assignment: 'Tower Level - Tower E',
        status: 'On Duty',
      },
      {
        name: 'Sarala D',
        role: 'Housekeeping',
        contact: '+91 99870 44556',
        assignment: 'Block Level - Block E',
        status: 'On Duty',
      },
      {
        name: 'Nagesh B',
        role: 'Security',
        contact: '+91 98765 66778',
        assignment: 'Society Level',
        status: 'Off Duty',
      },
      {
        name: 'Meera L',
        role: 'Housekeeping',
        contact: '+91 91234 88990',
        assignment: 'Tower Level - Tower F',
        status: 'On Duty',
      },
      {
        name: 'Prakash H',
        role: 'Maintenance',
        contact: '+91 99876 55667',
        assignment: 'Block Level - Block F',
        status: 'Off Duty',
      },
      {
        name: 'Vijaya S',
        role: 'Housekeeping',
        contact: '+91 98760 77889',
        assignment: 'Society Level',
        status: 'On Duty',
      },
      {
        name: 'Ramesh A',
        role: 'Security',
        contact: '+91 91230 99001',
        assignment: 'Tower Level - Tower G',
        status: 'Off Duty',
      },
      {
        name: 'Sushila Y',
        role: 'Housekeeping',
        contact: '+91 99870 66778',
        assignment: 'Block Level - Block G',
        status: 'On Duty',
      },
      {
        name: 'Murthy C',
        role: 'Maintenance',
        contact: '+91 98765 88990',
        assignment: 'Society Level',
        status: 'On Duty',
      },
      {
        name: 'Latha G',
        role: 'Housekeeping',
        contact: '+91 91234 00112',
        assignment: 'Tower Level - Tower H',
        status: 'Off Duty',
      },
      {
        name: 'Narayana J',
        role: 'Security',
        contact: '+91 99876 77889',
        assignment: 'Block Level - Block H',
        status: 'On Duty',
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
                      title: 'Staff',
                      backButtonText: 'Back to Dashboard',
                      onBackClick: () => window.history.back(),
                      buttonsLabel: 'Add Staff',
                      variant: 'primary',
                      onClick: handleAddStaff,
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
                isOpen: isAddStaffModalOpen,
                onClose: () => setIsAddStaffModalOpen(false),
                title: 'Add New Staff Member',
                size: '3xl',
                onSave: handleAddStaffSubmit,
                saveButtonLabel: 'Add Staff',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocks: [
                  {
                    type: 'form',
                    key: 'staff-account-form',
                    formId: 'add-staff-form',
                    fields: [
                      {
                        type: 'label' as const,
                        name: 'account-info-label',
                        label: 'Account Information',
                        colSpan: 2,
                        row: 1,
                        labelClassName: 'items-start text-lg font-semibold text-text-primary',
                      },
                      {
                        type: 'text' as const,
                        label: 'Username *',
                        name: 'username',
                        placeholder: 'Enter username',
                        required: true,
                        row: 2,
                        col: 1,
                      },
                      {
                        type: 'email' as const,
                        label: 'Email *',
                        name: 'email',
                        placeholder: 'email@example.com',
                        required: true,
                        row: 2,
                        col: 2,
                      },
                      {
                        type: 'password' as const,
                        label: 'Password *',
                        name: 'password',
                        placeholder: 'Enter password (min 6 characters)',
                        required: true,
                        showPasswordToggle: true,
                        row: 3,
                        col: 1,
                      },
                      {
                        type: 'password' as const,
                        label: 'Confirm Password *',
                        name: 'confirmPassword',
                        placeholder: 'Confirm password',
                        required: true,
                        showPasswordToggle: true,
                        row: 3,
                        col: 2,
                      },

                      {
                        type: 'label' as const,
                        name: 'personal-info-label',
                        label: 'Personal Information',
                        colSpan: 2,
                        row: 4,
                        labelClassName:
                          'items-start text-lg font-semibold text-text-primary mt-6 w-full',
                      },
                      {
                        type: 'text' as const,
                        label: 'First Name *',
                        name: 'firstName',
                        placeholder: 'Enter first name',
                        required: true,
                        row: 5,
                        col: 1,
                      },
                      {
                        type: 'text' as const,
                        label: 'Last Name *',
                        name: 'lastName',
                        placeholder: 'Enter last name',
                        required: true,
                        row: 5,
                        col: 2,
                      },
                      {
                        type: 'text' as const,
                        label: 'Mobile Number',
                        name: 'mobileNumber',
                        placeholder: 'Enter 10-digit mobile number',
                        row: 6,
                        colSpan: 2,
                      },
                      {
                        type: 'label' as const,
                        name: 'role-info-label',
                        label: 'Role Information',
                        colSpan: 2,
                        row: 7,
                        labelClassName: 'items-start text-lg font-semibold text-text-primary mt-6',
                      },
                      {
                        type: 'dropdown' as const,
                        label: 'Role *',
                        name: 'role',
                        placeholder: 'Select role',
                        searchable: false,
                        options: [
                          { label: 'Security', value: 'Security' },
                          { label: 'Housekeeping', value: 'Housekeeping' },
                          { label: 'Maintenance', value: 'Maintenance' },
                          { label: 'Administration', value: 'Administration' },
                        ],
                        required: true,
                        row: 8,
                        col: 1,
                      },
                      {
                        type: 'dropdown' as const,
                        label: 'Assignment Scope *',
                        name: 'assignmentScope',
                        placeholder: 'Society Level',
                        searchable: false,
                        options: [
                          { label: 'Society Level', value: 'Society Level' },
                          { label: 'Tower Level', value: 'Tower Level' },
                          { label: 'Block Level', value: 'Block Level' },
                        ],
                        required: true,
                        row: 8,
                        col: 1,
                      },
                      {
                        type: 'text' as const,
                        label: 'Specialization',
                        name: 'specialization',
                        placeholder: 'Enter specialization (optional)',
                        row: 9,
                        colSpan: 2,
                      },
                    ],
                    gridLayout: {
                      gridRows: 9,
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
            columns: 1,
          },
          components: [
            {
              name: 'Table',
              props: {
                data: fetchedStaffData.length > 0 ? fetchedStaffData : staffData,
                columns: staffColumns,
                headerTitle: 'Staff Directory',
                showHeader: false,
                pagination: true,
                searchable: true,
                showDownload: true,
                downloadFileName: 'staff',
                selectable: true,
                initialRowsPerPage: 5,
                isLoading: isDataLoading,
              },
            },
          ],
        },
      ]}
    />
  );
};

export default Staff;
