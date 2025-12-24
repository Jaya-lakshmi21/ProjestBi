import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Units: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isUnitsLoading, setIsUnitsLoading] = useState(true);

  const handleAddUnit = () => {
    setIsAddModalOpen(true);
  };

  const handleAddUnitSubmit = (formData: Record<string, unknown>) => {
    console.log('Add unit payload', formData);
    setIsAddModalOpen(false);
  };

  const handleEdit = (row: any) => {
    console.log('Edit unit', row);
  };

  const handleDelete = (row: any) => {
    console.log('Delete unit', row);
  };

  const handleView = (row: any) => {
    console.log('View unit', row);
  };

  const unitTableColumns = [
    { key: 'unitNo', label: 'Unit No' },
    { key: 'block', label: 'Block' },
    { key: 'floor', label: 'Floor' },
    { key: 'type', label: 'Type' },
    { key: 'area', label: 'Area (Sqft)' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-positive',
        inactiveColor: 'bg-secondary',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Occupied',
    },
    {
      key: 'active',
      label: 'Active',
      statusIndicator: {
        activeColor: 'bg-positive',
        inactiveColor: 'bg-secondary',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
    },
  ];

  const dummyUnitTableData = [
    {
      id: '1',
      unitNo: 'U-101',
      block: 'Block A',
      floor: '1st',
      type: 'Office',
      area: 1200,
      status: 'Occupied',
      active: 'Active',
    },
    {
      id: '2',
      unitNo: 'U-102',
      block: 'Block A',
      floor: '1st',
      type: 'Shop',
      area: 800,
      status: 'Vacant',
      active: 'Active',
    },
    {
      id: '3',
      unitNo: 'U-201',
      block: 'Block B',
      floor: '2nd',
      type: 'Office',
      area: 1500,
      status: 'Occupied',
      active: 'Active',
    },
    {
      id: '4',
      unitNo: 'U-202',
      block: 'Block B',
      floor: '2nd',
      type: 'Restaurant',
      area: 2000,
      status: 'Occupied',
      active: 'Active',
    },
    {
      id: '5',
      unitNo: 'U-301',
      block: 'Block C',
      floor: '3rd',
      type: 'Office',
      area: 1800,
      status: 'Vacant',
      active: 'Inactive',
    },
    {
      id: '6',
      unitNo: 'U-302',
      block: 'Block C',
      floor: '3rd',
      type: 'Shop',
      area: 600,
      status: 'Occupied',
      active: 'Active',
    },
  ];

  const [unitTableData, setUnitTableData] = useState(dummyUnitTableData);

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

  // Enhanced retry function for Units API
  const retryUnitsAPI = async () => {
    setIsUnitsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/commercial/units`);

      if (!res.ok) {
        throw new Error(`Units API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Units API returned non-JSON response');
      }

      const data = await res.json();
      const unitsData = data?.data || dummyUnitTableData;
      setUnitTableData(unitsData);

      setFailedApis(prev => prev.filter(api => api.id !== 'units'));
    } catch (err: any) {
      console.error('Error in Units Table:', err);
      setUnitTableData(dummyUnitTableData);
    } finally {
      setIsUnitsLoading(false);
    }
  };

  // Fetch Units Table Data
  useEffect(() => {
    const fetchUnits = async () => {
      setIsUnitsLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/commercial/units`);

        if (!res.ok) {
          throw new Error(`Units API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Units API returned non-JSON response');
        }

        const data = await res.json();
        const unitsData = data?.data || dummyUnitTableData;
        setUnitTableData(unitsData);
        setFailedApis(prev => prev.filter(api => api.id !== 'units'));
      } catch (err: any) {
        console.error('Error in Units Table:', err);
        setUnitTableData(dummyUnitTableData);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'units')) {
            return [
              ...prev,
              {
                id: 'units',
                name: 'Units Data',
                retryFunction: retryUnitsAPI,
                errorMessage: 'Failed to load Units Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsUnitsLoading(false);
      }
    };

    fetchUnits();
  }, []);

  const addUnitFormFields = [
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
      row: 1,
      colSpan: 1,
    },
    {
      type: 'text' as const,
      label: 'Unit Number*',
      name: 'unitNumber',
      placeholder: 'Enter unit number',
      required: true,
      row: 1,
      colSpan: 1,
    },
    {
      type: 'text' as const,
      label: 'Floor Number*',
      name: 'floorNumber',
      placeholder: 'Enter floor number',
      required: true,
      row: 2,
      colSpan: 1,
    },
    {
      type: 'number' as const,
      label: 'Area (Sqft)*',
      name: 'area',
      placeholder: 'Enter area in square feet',
      required: true,
      row: 2,
      colSpan: 1,
    },
    {
      type: 'dropdown' as const,
      label: 'Unit Type*',
      name: 'unitType',
      placeholder: 'Select unit type',
      options: [
        { label: 'Office', value: 'Office' },
        { label: 'Shop', value: 'Shop' },
        { label: 'Restaurant', value: 'Restaurant' },
        { label: 'Warehouse', value: 'Warehouse' },
        { label: 'Showroom', value: 'Showroom' },
        { label: 'Clinic', value: 'Clinic' },
      ],
      required: true,
      row: 3,
      colSpan: 1,
    },
    {
      type: 'dropdown' as const,
      label: 'Status*',
      name: 'status',
      placeholder: 'Select status',
      options: [
        { label: 'Occupied', value: 'Occupied' },
        { label: 'Vacant', value: 'Vacant' },
        { label: 'Reserved', value: 'Reserved' },
      ],
      required: true,
      row: 3,
      colSpan: 1,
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
                      title: 'Commercial Units',
                      subtitle: 'Manage commercial units and their details',
                      buttonsLabel: 'Add Commercial Unit',
                      variant: 'primary',
                      onClick: handleAddUnit,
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
            columns: 3,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'Card',
              props: {
                title: 'Total Units',
                value: '6',
                icon: 'icons/Asset_managment.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Occupied',
                value: '4',
                icon: 'icons/user.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Vacant',
                value: '2',
                icon: 'icons/dashboard.svg',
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
                data: unitTableData,
                columns: unitTableColumns,
                showHeader: false,
                headerTitle: 'Commercial Units',
                dateRange: 'Updated today',
                showDownload: true,
                downloadFileName: 'commercial-units',
                searchable: true,
                selectable: true,
                pagination: true,
                initialRowsPerPage: 10,
                showActions: true,
                onEdit: handleEdit,
                onDelete: handleDelete,
                onView: handleView,
                isLoading: isUnitsLoading,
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
                onClose: () => setIsAddModalOpen(false),
                title: 'Add Commercial Unit',
                size: '4xl',
                onSave: handleAddUnitSubmit,
                saveButtonLabel: 'Create Unit',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'form',
                    key: 'add-unit-form',
                    formId: 'add-unit-form',
                    fields: addUnitFormFields,
                    gridLayout: {
                      gridRows: 3,
                      gridColumns: 3,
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

export default Units;
