import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Gates: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingGate, setEditingGate] = useState<any>(null);

  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isGatesLoading, setIsGatesLoading] = useState(true);

  const handleAddGate = () => {
    setEditingGate(null);
    setIsAddModalOpen(true);
  };

  const handleAddGateSubmit = (formData: Record<string, unknown>) => {
    console.log('Add gate payload', formData);
    setIsAddModalOpen(false);
    setEditingGate(null);
  };

  const handleEditGate = (row: any) => {
    setEditingGate(row);
    setIsEditModalOpen(true);
  };

  const handleEditGateSubmit = (formData: Record<string, unknown>) => {
    console.log('Edit gate payload', formData);
    console.log('Editing gate ID:', editingGate?.id);
    // Update the gate in the table data
    if (editingGate?.id) {
      setGateTableData(prevData =>
        prevData.map(gate => (gate.id === editingGate.id ? { ...gate, ...formData } : gate))
      );
    }
    setIsEditModalOpen(false);
    setEditingGate(null);
  };

  const gateTableColumns = [
    { key: 'gateName', label: 'Gate Name' },
    { key: 'gateNumber', label: 'Gate Number' },
    { key: 'location', label: 'Location' },
    { key: 'societyType', label: 'Society Type' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-positive',
        inactiveColor: 'bg-secondary',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
    },
    {
      key: 'created',
      label: 'Created',
      autoDateFormat: true,
    },
  ];

  const dummyGateTableData = [
    {
      id: '1',
      gateName: 'Main Gate',
      gateNumber: 'G001',
      location: 'North Entrance',
      societyType: 'Commercial',
      status: 'Active',
      created: '2024-01-15T10:30:00',
    },
    {
      id: '2',
      gateName: 'Service Gate',
      gateNumber: 'G002',
      location: 'East Side',
      societyType: 'Commercial',
      status: 'Active',
      created: '2024-01-16T14:20:00',
    },
    {
      id: '3',
      gateName: 'Emergency Gate',
      gateNumber: 'G003',
      location: 'South Entrance',
      societyType: 'Commercial',
      status: 'Inactive',
      created: '2024-01-17T09:15:00',
    },
    {
      id: '4',
      gateName: 'Parking Gate',
      gateNumber: 'G004',
      location: 'West Side',
      societyType: 'Commercial',
      status: 'Active',
      created: '2024-01-18T11:45:00',
    },
    {
      id: '5',
      gateName: 'VIP Gate',
      gateNumber: 'G005',
      location: 'North-West Corner',
      societyType: 'Commercial',
      status: 'Active',
      created: '2024-01-19T16:30:00',
    },
  ];

  const [gateTableData, setGateTableData] = useState(dummyGateTableData);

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

  // Enhanced retry function for Gates API
  const retryGatesAPI = async () => {
    setIsGatesLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/commercial/gates`);

      if (!res.ok) {
        throw new Error(`Gates API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Gates API returned non-JSON response');
      }

      const data = await res.json();
      const gatesData = data?.data || dummyGateTableData;
      setGateTableData(gatesData);

      setFailedApis(prev => prev.filter(api => api.id !== 'gates'));
    } catch (err: any) {
      console.error('Error in Gates Table:', err);
      setGateTableData(dummyGateTableData);
    } finally {
      setIsGatesLoading(false);
    }
  };

  // Fetch Gates Table Data
  useEffect(() => {
    const fetchGates = async () => {
      setIsGatesLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/commercial/gates`);

        if (!res.ok) {
          throw new Error(`Gates API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Gates API returned non-JSON response');
        }

        const data = await res.json();
        const gatesData = data?.data || dummyGateTableData;
        setGateTableData(gatesData);
        setFailedApis(prev => prev.filter(api => api.id !== 'gates'));
      } catch (err: any) {
        console.error('Error in Gates Table:', err);
        setGateTableData(dummyGateTableData);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'gates')) {
            return [
              ...prev,
              {
                id: 'gates',
                name: 'Gates Data',
                retryFunction: retryGatesAPI,
                errorMessage: 'Failed to load Gates Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsGatesLoading(false);
      }
    };

    fetchGates();
  }, []);

  const addGateFormFields = [
    {
      type: 'text' as const,
      label: 'Gate Name*',
      name: 'gateName',
      placeholder: 'Enter gate name',
      required: true,
      row: 1,
      colSpan: 1,
    },
    {
      type: 'text' as const,
      label: 'Gate Number*',
      name: 'gateNumber',
      placeholder: 'Enter gate number',
      required: true,
      row: 1,
      colSpan: 2,
    },
    {
      type: 'textarea' as const,
      label: 'Location*',
      name: 'location',
      placeholder: 'Enter gate location',
      required: true,
      row: 2,
      colSpan: 2,
    },
    {
      type: 'dropdown' as const,
      label: 'Society Type*',
      name: 'societyType',
      placeholder: 'Select society type',
      options: [
        { label: 'Commercial', value: 'Commercial' },
        { label: 'Residential', value: 'Residential' },
      ],
      required: true,
      row: 3,
      colSpan: 2,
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
                      title: 'Commercial Gates',
                      subtitle: 'Manage commercial gates and their details',
                      buttonsLabel: 'Add Gate',
                      variant: 'primary',
                      onClick: handleAddGate,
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
              name: 'Table',
              props: {
                data: gateTableData,
                columns: gateTableColumns,
                showHeader: false,
                headerTitle: 'Gates',
                dateRange: 'Updated today',
                showDownload: true,
                downloadFileName: 'commercial-gates',
                onEdit: handleEditGate,
                searchable: true,
                selectable: true,
                pagination: true,
                initialRowsPerPage: 10,
                loading: isGatesLoading,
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
                onClose: () => {
                  setIsAddModalOpen(false);
                  setEditingGate(null);
                },
                title: 'Add New Gate',
                size: '3xl',
                onSave: handleAddGateSubmit,
                saveButtonLabel: 'Add Gate',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'form',
                    key: 'add-gate-form',
                    formId: 'add-gate-form',
                    fields: addGateFormFields,
                    gridLayout: {
                      gridRows: 3,
                      gridColumns: 1,
                      gap: 'gap-4',
                    },
                  },
                ],
              },
            },
            {
              name: 'Modal',
              props: {
                isOpen: isEditModalOpen,
                onClose: () => {
                  setIsEditModalOpen(false);
                  setEditingGate(null);
                },
                title: `Edit Gate - ${editingGate?.gateName || 'N/A'}`,
                size: '3xl',
                onSave: handleEditGateSubmit,
                saveButtonLabel: 'Update Gate',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'form',
                    key: 'edit-gate-form',
                    formId: 'edit-gate-form',
                    fields: addGateFormFields,
                    initialData: editingGate
                      ? {
                          gateName: editingGate.gateName || '',
                          gateNumber: editingGate.gateNumber || '',
                          location: editingGate.location || '',
                          societyType: editingGate.societyType || '',
                        }
                      : undefined,
                    gridLayout: {
                      gridRows: 3,
                      gridColumns: 1,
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

export default Gates;
