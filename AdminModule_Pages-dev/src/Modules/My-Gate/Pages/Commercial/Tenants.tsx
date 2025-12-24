import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Tenants: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<any>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isTenantsLoading, setIsTenantsLoading] = useState(true);

  const handleAddTenant = () => {
    setSelectedTenant(null);
    setIsEditMode(false);
    setIsAddModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    setSelectedTenant(null);
    setIsEditMode(false);
  };

  const handleAddTenantSubmit = (formData: Record<string, unknown>) => {
    if (isEditMode && selectedTenant) {
      console.log('Update tenant payload', { id: selectedTenant.id, ...formData });
      // Update the tenant in the table data
      if (selectedTenant?.id) {
        // Map form data back to table format
        const updatedTenant = {
          ...selectedTenant,
          name: `${formData.firstName || ''} ${formData.lastName || ''}`.trim(),
          email: formData.email || '',
          contact: formData.mobileNumber || '',
          block: formData.block || '',
          unit: formData.unitNumber || '',
          // Keep existing status if not provided in form
          status: formData.status || selectedTenant.status,
        };

        setTenantTableData(prevData =>
          prevData.map(tenant => (tenant.id === selectedTenant.id ? updatedTenant : tenant))
        );
      }
    } else {
      console.log('Add tenant payload', formData);
      // TODO: Add API call to create tenant
    }
    handleCloseModal();
  };

  const handleEdit = (row: any) => {
    setSelectedTenant(row);
    setIsEditMode(true);
    setIsAddModalOpen(true);
  };

  const handleDelete = (row: any) => {
    console.log('Delete tenant', row);
  };

  const handleView = (row: any) => {
    console.log('View tenant', row);
  };

  const tenantTableColumns = [
    { key: 'sino', label: 'SINO' },
    { key: 'name', label: 'Name' },
    { key: 'block', label: 'Block' },
    { key: 'unit', label: 'Unit' },
    { key: 'contact', label: 'Contact' },
    { key: 'email', label: 'Email' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-positive',
        inactiveColor: 'bg-secondary',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
    },
  ];

  const dummyTenantTableData = [
    {
      id: '1',
      sino: '1',
      name: 'John Smith',
      block: 'Block A',
      unit: 'U-101',
      contact: '+91 98765 43210',
      email: 'john.smith@example.com',
      status: 'Active',
    },
    {
      id: '2',
      sino: '2',
      name: 'Sarah Johnson',
      block: 'Block A',
      unit: 'U-102',
      contact: '+91 98765 43211',
      email: 'sarah.johnson@example.com',
      status: 'Active',
    },
    {
      id: '3',
      sino: '3',
      name: 'Michael Brown',
      block: 'Block B',
      unit: 'U-201',
      contact: '+91 98765 43212',
      email: 'michael.brown@example.com',
      status: 'Active',
    },
    {
      id: '4',
      sino: '4',
      name: 'Emily Davis',
      block: 'Block B',
      unit: 'U-202',
      contact: '+91 98765 43213',
      email: 'emily.davis@example.com',
      status: 'Inactive',
    },
    {
      id: '5',
      sino: '5',
      name: 'David Wilson',
      block: 'Block C',
      unit: 'U-301',
      contact: '+91 98765 43214',
      email: 'david.wilson@example.com',
      status: 'Active',
    },
    {
      id: '6',
      sino: '6',
      name: 'Lisa Anderson',
      block: 'Block C',
      unit: 'U-302',
      contact: '+91 98765 43215',
      email: 'lisa.anderson@example.com',
      status: 'Active',
    },
  ];

  const [tenantTableData, setTenantTableData] = useState(dummyTenantTableData);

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

  // Enhanced retry function for Tenants API
  const retryTenantsAPI = async () => {
    setIsTenantsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/commercial/tenants`);

      if (!res.ok) {
        throw new Error(`Tenants API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Tenants API returned non-JSON response');
      }

      const data = await res.json();
      const tenantsData = data?.data || dummyTenantTableData;
      setTenantTableData(tenantsData);

      setFailedApis(prev => prev.filter(api => api.id !== 'tenants'));
    } catch (err: any) {
      console.error('Error in Tenants Table:', err);
      setTenantTableData(dummyTenantTableData);
    } finally {
      setIsTenantsLoading(false);
    }
  };

  // Fetch Tenants Table Data
  useEffect(() => {
    const fetchTenants = async () => {
      setIsTenantsLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/commercial/tenants`);

        if (!res.ok) {
          throw new Error(`Tenants API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Tenants API returned non-JSON response');
        }

        const data = await res.json();
        const tenantsData = data?.data || dummyTenantTableData;
        setTenantTableData(tenantsData);
        setFailedApis(prev => prev.filter(api => api.id !== 'tenants'));
      } catch (err: any) {
        console.error('Error in Tenants Table:', err);
        setTenantTableData(dummyTenantTableData);
        setFailedApis(prev => {
          if (!prev.find(api => api.id !== 'tenants')) {
            return [
              ...prev,
              {
                id: 'tenants',
                name: 'Tenants Data',
                retryFunction: retryTenantsAPI,
                errorMessage: 'Failed to load Tenants Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTenantsLoading(false);
      }
    };

    fetchTenants();
  }, []);

  const addTenantFormFields = [
    {
      type: 'text' as const,
      label: 'First Name*',
      name: 'firstName',
      placeholder: 'Enter first name',
      required: true,
      row: 1,
      colSpan: 1,
    },
    {
      type: 'text' as const,
      label: 'Last Name*',
      name: 'lastName',
      placeholder: 'Enter last name',
      required: true,
      row: 1,
      colSpan: 1,
    },
    {
      type: 'email' as const,
      label: 'Email Address*',
      name: 'email',
      placeholder: 'Enter email address',
      required: true,
      row: 2,
      colSpan: 1,
    },
    {
      type: 'tel' as const,
      label: 'Mobile Number*',
      name: 'mobileNumber',
      placeholder: 'Enter mobile number',
      required: true,
      row: 2,
      colSpan: 1,
    },
    {
      type: 'label' as const,
      name: 'Unit Assignment',
      label: 'Unit Assignment',
      colSpan: 2,
      row: 3,
      labelClassName: 'items-start text-lg font-semibold text-text-primary mt-6 w-full',
    },
    {
      type: 'dropdown' as const,
      label: 'Block*',
      name: 'block',
      placeholder: 'Select block',
      options: [
        { label: 'Block A', value: 'Block A' },
        { label: 'Block B', value: 'Block B' },
        { label: 'Block C', value: 'Block C' },
        { label: 'Block D', value: 'Block D' },
        { label: 'Block E', value: 'Block E' },
      ],
      required: true,
      row: 3,
      colSpan: 1,
    },
    {
      type: 'dropdown' as const,
      label: 'Unit Number*',
      name: 'unitNumber',
      placeholder: 'Select unit number',
      options: [
        { label: 'U-101', value: 'U-101' },
        { label: 'U-102', value: 'U-102' },
        { label: 'U-201', value: 'U-201' },
        { label: 'U-202', value: 'U-202' },
        { label: 'U-301', value: 'U-301' },
        { label: 'U-302', value: 'U-302' },
      ],
      required: true,
      row: 3,
      colSpan: 1,
    },
    {
      type: 'chosenfile' as const,
      label: 'Document Upload (Optional)',
      name: 'document',
      accept:
        '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      description: 'Supported formats: PDF, DOC, DOCX (Max size: 10MB)',
      required: false,
      row: 4,
      colSpan: 2,
    },
  ];

  // Map tenant data to form initial data
  const getFormInitialData = (tenant: any) => {
    if (!tenant) return undefined;

    // Split name into first and last name
    const nameParts = tenant.name?.split(' ') || [];
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    return {
      firstName,
      lastName,
      email: tenant.email || '',
      mobileNumber: tenant.contact || '',
      block: tenant.block || '',
      unitNumber: tenant.unit || '',
      document: undefined, // File uploads are typically not pre-filled
    };
  };

  // Calculate stats from table data
  const totalTenants = tenantTableData.length;
  const activeTenants = tenantTableData.filter(tenant => tenant.status === 'Active').length;
  const assignedUnits = tenantTableData.filter(tenant => tenant.unit).length;
  const inactiveTenants = tenantTableData.filter(tenant => tenant.status === 'Inactive').length;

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
                      title: 'Commercial Tenants',
                      subtitle: 'Manage commercial tenants and their assignments',
                      buttonsLabel: 'Add Commercial Tenant',
                      variant: 'primary',
                      onClick: handleAddTenant,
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
                title: 'Total Tenants',
                value: totalTenants.toString(),
                icon: 'icons/user.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Active',
                value: activeTenants.toString(),
                icon: 'icons/Asset_managment.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Assigned Units',
                value: assignedUnits.toString(),
                icon: 'icons/dashboard.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Inactive',
                value: inactiveTenants.toString(),
                icon: 'icons/customer-service.svg',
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
                data: tenantTableData,
                columns: tenantTableColumns,
                showHeader: false,
                headerTitle: 'Commercial Tenants',
                dateRange: 'Updated today',
                showDownload: true,
                downloadFileName: 'commercial-tenants',
                searchable: true,
                searchContainerClassName: 'p-4 bg-background-secondary rounded-3xl',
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
                      { label: 'Block E', value: 'Block E' },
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
                onFilterApply: (selectedIds: string[]) => {
                  console.log('Selected IDs:', selectedIds);
                  setTenantTableData(prevData =>
                    prevData.filter(tenant => selectedIds.includes(tenant.id))
                  );
                },
                selectable: true,
                pagination: true,
                initialRowsPerPage: 10,
                showActions: true,
                onEdit: handleEdit,
                onDelete: handleDelete,
                onView: handleView,
                loading: isTenantsLoading,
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
              name: 'Modal',
              props: {
                isOpen: isAddModalOpen,
                onClose: handleCloseModal,
                title: isEditMode ? 'Edit Commercial Tenant' : 'Add Commercial Tenant',
                size: '4xl',
                onSave: handleAddTenantSubmit,
                saveButtonLabel: isEditMode ? 'Update Tenant' : 'Create Tenant',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'form',
                    key: isEditMode ? 'edit-tenant-form' : 'add-tenant-form',
                    formId: isEditMode ? 'edit-tenant-form' : 'add-tenant-form',
                    fields: addTenantFormFields,
                    initialData: getFormInitialData(selectedTenant),
                    gridLayout: {
                      gridRows: 4,
                      gridColumns: 2,
                      gap: 'gap-4',
                    },
                  },
                ],
              },
            },
          ],
        },
      ]}
    />
  );
};

export default Tenants;
